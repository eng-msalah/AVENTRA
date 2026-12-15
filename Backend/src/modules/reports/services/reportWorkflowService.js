import { ownershipContext } from '../../../http/middleware/ownership.js';
import { toObjectId } from '../../../database/helpers.js';
import { resolveCurrencyContext } from '../../finance/services/exchangeRates.js';
import { ReportDataService } from '../../stats/services/reportDataService.js';
import { ValidationError } from '../../../errors/AppError.js';

const REPORT_TITLES = {
  en: { employee: 'Employee Report', client: 'Client Report', default: 'Report' },
  ar: { employee: 'تقرير موظف', client: 'تقرير عميل', default: 'تقرير' },
};

function normalizeType(type) {
  return type || 'daily';
}

function normalizeLang(lang) {
  return lang || 'en';
}

function streamsFor(serviceType) {
  return serviceType && serviceType !== 'all' ? [serviceType] : null;
}

function selfMatchFor(scope) {
  if (scope.isAdmin) return null;
  if (!scope.selfEmployee) return { _id: { $exists: false } };
  return {
    $or: [
      { bookedById: toObjectId(String(scope.selfEmployee._id)) },
      { secondEmployeeId: toObjectId(String(scope.selfEmployee._id)) },
    ],
  };
}

function reportTitleFor(lang, type) {
  const titles = REPORT_TITLES[lang] || REPORT_TITLES.en;
  return titles[type] || titles.default;
}

function buildFootnote(date) {
  return `Generated on ${date.toLocaleDateString('en-US', { day: '2-digit', month: 'long', year: 'numeric' })} · Computer Generated Document`;
}

function legacyPeriodLabel(dateFrom, dateTo, lang) {
  if (dateFrom && dateTo) return `${dateFrom} – ${dateTo}`;
  if (dateFrom) return lang === 'ar' ? `من ${dateFrom}` : `From ${dateFrom}`;
  if (dateTo) return lang === 'ar' ? `حتى ${dateTo}` : `Until ${dateTo}`;
  return lang === 'ar' ? 'كل الفترة' : 'All Time';
}

function resolveRequestedDates(input, lang, explicitDateRange) {
  const { periodMode, date, month, year } = input;

  if (!explicitDateRange) {
    const { dateFrom, dateTo } = ReportDataService.resolvePeriod({ periodMode, date, month, year });
    return {
      dateFrom,
      dateTo,
      periodLabel: ReportDataService.buildPeriodLabel({ periodMode, date, month, year }, lang),
      dateRangeLabel: [dateFrom, dateTo].filter(Boolean).join(' – ')
        || ReportDataService.buildPeriodLabel({ periodMode, date, month, year }, lang),
    };
  }

  let dateFrom = input.dateFrom;
  let dateTo = input.dateTo;

  if (
    !dateFrom
    && !dateTo
    && (periodMode || month != null || year != null || date)
  ) {
    const resolved = ReportDataService.resolvePeriod({ periodMode, date, month, year });
    dateFrom = resolved.dateFrom;
    dateTo = resolved.dateTo;
  }

  const periodLabel = legacyPeriodLabel(dateFrom, dateTo, lang);

  return {
    dateFrom,
    dateTo,
    periodLabel,
    dateRangeLabel: [dateFrom, dateTo].filter(Boolean).join(' – ') || periodLabel,
  };
}

async function resolveSubject({ type, employeeId, employeeName, clientId, clientName, scope, companyId }) {
  let resolvedEmployeeName = employeeName;

  if (type === 'employee') {
    if (!scope.isAdmin && scope.selfEmployee) {
      resolvedEmployeeName = scope.selfEmployee.fullName;
    } else if (!scope.isAdmin) {
      resolvedEmployeeName = null;
    }
  }

  if (type === 'employee' && employeeId && !resolvedEmployeeName && scope.isAdmin) {
    resolvedEmployeeName = await ReportDataService.resolveEmployeeName(employeeId, companyId);
  }

  let resolvedClientName = clientName;
  const resolvedClientId = clientId;

  if (type === 'client' && clientId && !clientName) {
    resolvedClientName = await ReportDataService.resolveClientName(clientId, companyId);
  }

  return { resolvedEmployeeName, resolvedClientId, resolvedClientName };
}

function assertSubject(type, subject) {
  if (type === 'employee' && !subject.resolvedEmployeeName) {
    throw new ValidationError('Employee name is required');
  }
  if (type === 'client' && !subject.resolvedClientId && !subject.resolvedClientName) {
    throw new ValidationError('Client ID or name is required');
  }
}

async function fetchReportData({ type, subject, dates, lang, streams, scope, ccx }) {
  switch (type) {
    case 'employee':
      return ReportDataService.fetchEmployeeReport(
        subject.resolvedEmployeeName,
        dates.dateFrom,
        dates.dateTo,
        lang,
        streams,
        selfMatchFor(scope) || undefined,
        scope.tenant,
        ccx,
      );
    case 'client':
      return ReportDataService.fetchClientReport(
        subject.resolvedClientId,
        subject.resolvedClientName,
        dates.dateFrom,
        dates.dateTo,
        lang,
        streams,
        scope.extraMatch,
        ccx,
      );
    case 'monthly':
    case 'daily':
    default:
      return ReportDataService.fetchDailyOrMonthly(
        dates.dateFrom,
        dates.dateTo,
        lang,
        dates.periodLabel,
        streams,
        scope.extraMatch,
        ccx,
      );
  }
}

export class ReportWorkflowService {
  static async prepare(auth, input = {}, { explicitDateRange = false } = {}) {
    const type = normalizeType(input.type);
    const lang = normalizeLang(input.lang);
    const { agency, tenantBaseCurrency, rateSnapshot } = await ReportDataService.tenantContextForRequest(auth);
    const scope = ReportDataService.requesterScope(await ownershipContext({ auth }));
    const ccx = resolveCurrencyContext({
      snapshot: rateSnapshot,
      tenantBaseCurrency,
      clientBaseCurrency: input.baseCurrency,
      clientRates: input.rates,
    });
    const dates = resolveRequestedDates(input, lang, explicitDateRange);
    const subject = await resolveSubject({
      type,
      employeeId: input.employeeId,
      employeeName: input.employeeName,
      clientId: input.clientId,
      clientName: input.clientName,
      scope,
      companyId: auth?.companyId,
    });

    assertSubject(type, subject);

    const reportData = await fetchReportData({
      type,
      subject,
      dates,
      lang,
      streams: streamsFor(input.serviceType),
      scope,
      ccx,
    });
    const generatedAt = new Date();

    return {
      type,
      lang,
      agency,
      reportNo: `RPT-${Date.now()}`,
      reportTitle: reportTitleFor(lang, type),
      clientName: type === 'client'
        ? (subject.resolvedClientName || subject.resolvedClientId)
        : (agency.name || ''),
      periodLabel: dates.periodLabel,
      dateRangeLabel: dates.dateRangeLabel,
      currency: ccx,
      reportData,
      approvedBy: input.approvedBy || auth?.name || agency.name || '',
      generatedBy: agency.name || '',
      generatedAt,
      footnote: buildFootnote(generatedAt),
    };
  }

  static toDataPayload(prepared) {
    const { reportData } = prepared;

    return {
      agency: prepared.agency,
      lang: prepared.lang,
      reportNo: prepared.reportNo,
      reportTitle: prepared.reportTitle,
      clientName: prepared.clientName,
      period: prepared.periodLabel,
      periodDateRange: prepared.dateRangeLabel,
      baseCurrency: prepared.currency.base,
      rateSource: prepared.currency.rateSource,
      ratesVersion: prepared.currency.ratesVersion,
      ratesValidated: prepared.currency.ratesValidated,
      periodDetails: reportData.periodDetails,
      approvedBy: prepared.approvedBy,
      groups: reportData.groups,
      totals: reportData.totals,
      notesTitle: reportData.notesTitle,
      notes: reportData.notes,
      generatedBy: prepared.generatedBy,
      footnote: prepared.footnote,
    };
  }

  static toPdfOptions(prepared) {
    const flat = ReportDataService.flattenGroups(prepared.reportData);

    return {
      agency: prepared.agency,
      date: prepared.generatedAt,
      reportNo: prepared.reportNo,
      clientName: prepared.clientName,
      period: prepared.reportData.periodLabel,
      periodDetails: prepared.reportData.periodDetails,
      lang: prepared.lang,
      approvedBy: prepared.approvedBy,
      headers: flat.headers,
      rows: flat.rows,
      alignEndColumns: flat.alignEndColumns,
      totals: prepared.reportData.totals,
      notesTitle: prepared.reportData.notesTitle,
      notes: prepared.reportData.notes,
      generatedBy: prepared.generatedBy,
      footnote: prepared.footnote,
    };
  }
}

export default ReportWorkflowService;
