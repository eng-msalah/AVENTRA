import type {
  AgencyReport,
  ManagedCompany,
  ManagedSubscription,
} from '@/features/superadmin/superAdminRequests';
import { round2 } from '@/shared/utils/format';
import { writeXlsxWorkbook, xlsxFilename, type SheetSpec } from '@/shared/utils/documents/excel';

export const OVERVIEW_EXPORT_BASENAME = 'platform-overview';

export const OVERVIEW_RANGE_DAYS: Record<string, number> = {
  'ov.fToday': 1,
  'ov.f7': 7,
  'ov.f30': 30,
  'ov.f12': 365,
};

export interface OverviewExportInput {
  report: AgencyReport | null;
  companies: ManagedCompany[];
  subs: ManagedSubscription[];
  base: string;
  range: string;
  rangeLabel: string;
  now?: Date;
}

export type OverviewExportResult = { status: 'exported' } | { status: 'empty' };

interface ActivityRow {
  ts: number;
  event: string;
  details: string;
}

function buildActivity(input: OverviewExportInput, now: Date): ActivityRow[] {
  const rows: ActivityRow[] = [];

  for (const company of input.companies) {
    if (!company.createdAt) continue;
    const ts = new Date(company.createdAt).getTime();
    if (!Number.isFinite(ts)) continue;
    rows.push({
      ts,
      event: 'Agency onboarded',
      details: [
        company.name,
        company.adminEmail || '—',
        `${company.userCount ?? 0} users`,
      ].join(' | '),
    });
  }

  for (const sub of input.subs) {
    for (const renewal of sub.renewals ?? []) {
      if (!renewal.renewedAt) continue;
      const ts = new Date(renewal.renewedAt).getTime();
      if (!Number.isFinite(ts)) continue;
      rows.push({
        ts,
        event: 'Subscription renewed',
        details: [
          sub.companyName,
          renewal.amount != null
            ? `${renewal.amount} ${sub.currency ?? input.base}`
            : '—',
          renewal.paymentReference || '—',
        ].join(' | '),
      });
    }
  }

  const days = OVERVIEW_RANGE_DAYS[input.range] ?? OVERVIEW_RANGE_DAYS['ov.f30'];
  const cutoff = now.getTime() - days * 86_400_000;
  return rows.filter((row) => row.ts >= cutoff).sort((a, b) => b.ts - a.ts);
}

function buildSummaryRows(input: OverviewExportInput, now: Date): (string | number)[][] {
  const report = input.report!;
  const activeCompanies = input.companies.filter((company) => company.active).length;
  const totalUsers = input.companies.reduce((sum, company) => sum + (company.userCount ?? 0), 0);
  const subscribed = input.subs.filter((sub) => sub.status !== 'none');
  const activeSubs = input.subs.filter((sub) => sub.status === 'active');
  const contractValue = activeSubs.reduce((sum, sub) => sum + (sub.price ?? 0), 0);
  const renewalCount = input.subs.reduce((sum, sub) => sum + (sub.renewals?.length ?? 0), 0);
  const noPlanCount = input.subs.filter((sub) => sub.status === 'none').length;
  const expiredCount = input.subs.filter((sub) => sub.status === 'expired').length;
  const unpaidCount = input.subs.filter(
    (sub) => sub.paymentStatus === 'unpaid' || sub.paymentStatus === 'partial',
  ).length;

  return [
    ['Metric', 'Value'],
    ['Generated (UTC)', now.toISOString()],
    ['Selected range', input.rangeLabel],
    ['Base currency', input.base],
    ['Agencies', input.companies.length || report.agencyCount || 0],
    ['Active agencies', activeCompanies],
    ['Total users', totalUsers],
    ['Employees', report.employeeCount],
    ['Clients', report.clientCount],
    ['Bookings', report.bookingCount],
    ['Transfers', report.transferCount],
    ['Excursions', report.excursionCount],
    ['Flights', report.flightCount],
    ['Total revenue', round2(report.totalRevenue)],
    ['Total cost', round2(report.totalCost)],
    ['Total profit', round2(report.totalProfit)],
    ['Profit margin %', round2(report.profitMargin)],
    ['Collected', round2(report.totalPaid)],
    ['Outstanding', round2(report.totalRemaining)],
    ['Active contract value', round2(contractValue)],
    ['Renewals', renewalCount],
    ['Subscribed agencies', subscribed.length],
    ['No-plan agencies', noPlanCount],
    ['Expired subscriptions', expiredCount],
    ['Unpaid / partial subscriptions', unpaidCount],
  ];
}

function reportHasData(input: OverviewExportInput, activity: ActivityRow[]): boolean {
  const report = input.report;
  if (!report) return false;
  const counts = [
    report.bookingCount,
    report.transferCount,
    report.excursionCount,
    report.flightCount,
    report.employeeCount,
    report.clientCount,
    report.totalRevenue,
    report.totalCost,
    report.totalProfit,
    report.totalPaid,
    report.totalRemaining,
  ];
  return (
    counts.some((value) => Number(value) !== 0) ||
    input.companies.length > 0 ||
    input.subs.length > 0 ||
    (report.perAgency?.length ?? 0) > 0 ||
    (report.monthTrend ?? []).some((point) => point.revenue !== 0) ||
    activity.length > 0
  );
}

export function buildOverviewExportSheets(
  input: OverviewExportInput,
  now = input.now ?? new Date(),
): SheetSpec[] {
  const report = input.report!;
  const agencies = [...(report.perAgency ?? [])].sort(
    (a, b) => b.totalRevenue - a.totalRevenue,
  );
  const trend = report.monthTrend ?? [];
  const activity = buildActivity(input, now);

  return [
    {
      name: 'Summary',
      rows: buildSummaryRows(input, now),
      moneyCols: [],
      cols: [{ wch: 32 }, { wch: 28 }],
    },
    {
      name: 'Agencies',
      rows: [
        [
          'Agency ID',
          'Agency',
          'Bookings',
          'Transfers',
          'Excursions',
          'Flights',
          'Clients',
          `Revenue (${input.base})`,
          `Cost (${input.base})`,
          `Profit (${input.base})`,
          'Margin %',
          `Paid (${input.base})`,
        ],
        ...agencies.map((agency) => [
          agency.companyId ?? '',
          agency.name,
          agency.bookingCount,
          agency.transferCount,
          agency.excursionCount,
          agency.flightCount,
          agency.clientCount ?? 0,
          round2(agency.totalRevenue),
          round2(agency.totalCost),
          round2(agency.totalProfit),
          round2(agency.margin),
          round2(agency.paid ?? 0),
        ]),
      ],
      moneyCols: [7, 8, 9, 11],
      cols: [
        { wch: 26 }, { wch: 28 }, { wch: 10 }, { wch: 10 }, { wch: 10 },
        { wch: 10 }, { wch: 10 }, { wch: 18 }, { wch: 16 }, { wch: 16 },
        { wch: 10 }, { wch: 16 },
      ],
    },
    {
      name: 'Monthly Trend',
      rows: [
        ['Month', `Revenue (${input.base})`, 'Agencies'],
        ...trend.map((point) => [
          point.key,
          round2(point.revenue),
          input.companies.filter(
            (company) => company.createdAt && company.createdAt.slice(0, 7) <= point.key,
          ).length,
        ]),
      ],
      moneyCols: [1],
      cols: [{ wch: 12 }, { wch: 18 }, { wch: 10 }],
    },
    {
      name: 'Activity',
      rows: [
        ['Timestamp', 'Event', 'Details'],
        ...activity.map((row) => [
          new Date(row.ts).toISOString(),
          row.event,
          row.details,
        ]),
      ],
      moneyCols: [],
      cols: [{ wch: 24 }, { wch: 24 }, { wch: 56 }],
    },
    {
      name: 'Subscriptions',
      rows: [
        [
          'Agency',
          'Plan',
          'Status',
          'Payment status',
          'Currency',
          'Price',
          'User limit',
          'Renewals',
          'Subscribed at',
          'Expires at',
        ],
        ...input.subs.map((sub) => [
          sub.companyName,
          sub.plan ?? '',
          sub.status,
          sub.paymentStatus ?? '',
          sub.currency ?? '',
          sub.price ?? 0,
          sub.userLimit,
          sub.renewals?.length ?? 0,
          sub.subscribedAt ?? '',
          sub.expiresAt ?? '',
        ]),
      ],
      moneyCols: [5],
      cols: [
        { wch: 28 }, { wch: 16 }, { wch: 12 }, { wch: 14 }, { wch: 10 },
        { wch: 12 }, { wch: 10 }, { wch: 10 }, { wch: 24 }, { wch: 24 },
      ],
    },
  ];
}

export async function exportOverviewToExcel(
  input: OverviewExportInput,
): Promise<OverviewExportResult> {
  if (!input.report) return { status: 'empty' };

  const now = input.now ?? new Date();
  const activity = buildActivity(input, now);
  if (!reportHasData(input, activity)) return { status: 'empty' };

  const sheets = buildOverviewExportSheets(input, now);
  await writeXlsxWorkbook(sheets, OVERVIEW_EXPORT_BASENAME);
  return { status: 'exported' };
}

/** Filename produced by the shared workbook writer (exposed for verification). */
export function overviewExportFilename(now = new Date()): string {
  return xlsxFilename(OVERVIEW_EXPORT_BASENAME, now);
}
