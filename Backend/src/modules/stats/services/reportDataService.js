import { buildDateFilter, buildPeriodLabel, resolvePeriod } from './reportDatePeriod.js';
import { moneyBase, pickupCostForBooking, toBase } from '../../../utils/money.js';
import { requesterScope, resolveClientName, resolveEmployeeName, tenantContextForRequest } from './reportContext.js';
import { fetchBookings, fetchExcursions, fetchFlights, fetchTransfers, transferCostMap } from './reportStreams.js';
import { buildGroup, flattenGroups } from './reportGroups.js';
import { fetchDailyOrMonthly } from './dailyMonthlyReport.js';
import { fetchEmployeeReport } from './employeeReport.js';
import { fetchClientReport } from './clientReport.js';

export class ReportDataService {
  static buildDateFilter(dateFrom, dateTo, field, isTimestamp = false) {
    return buildDateFilter(dateFrom, dateTo, field, isTimestamp);
  }

  static resolvePeriod(params) {
    return resolvePeriod(params);
  }

  static buildPeriodLabel(params, lang) {
    return buildPeriodLabel(params, lang);
  }

  static toBase(amount, currency, base, rates) {
    return toBase(amount, currency, base, rates);
  }

  static pickupCostForBooking(b, base, rates) {
    return pickupCostForBooking(b, base, rates);
  }

  static moneyBase(n, base) {
    return moneyBase(n, base);
  }

  static requesterScope(ctx) {
    return requesterScope(ctx);
  }

  static tenantContextForRequest(auth) {
    return tenantContextForRequest(auth);
  }

  static resolveEmployeeName(employeeId, companyId) {
    return resolveEmployeeName(employeeId, companyId);
  }

  static resolveClientName(clientId, companyId) {
    return resolveClientName(clientId, companyId);
  }

  static fetchBookings(dateFrom, dateTo, extraMatch = {}) {
    return fetchBookings(dateFrom, dateTo, extraMatch);
  }

  static fetchTransfers(dateFrom, dateTo, extraMatch = {}) {
    return fetchTransfers(dateFrom, dateTo, extraMatch);
  }

  static fetchExcursions(dateFrom, dateTo, extraMatch = {}) {
    return fetchExcursions(dateFrom, dateTo, extraMatch);
  }

  static fetchFlights(dateFrom, dateTo, extraMatch = {}) {
    return fetchFlights(dateFrom, dateTo, extraMatch);
  }

  static transferCostMap(transfers, dateFrom, dateTo, ccx) {
    return transferCostMap(transfers, dateFrom, dateTo, ccx);
  }

  static buildGroup(key, lang, rawRows) {
    return buildGroup(key, lang, rawRows);
  }

  static flattenGroups(reportData) {
    return flattenGroups(reportData);
  }

  static fetchDailyOrMonthly(dateFrom, dateTo, lang, periodLabel, streams, extraMatch = {}, ccx = { base: 'USD', rates: {} }) {
    return fetchDailyOrMonthly(dateFrom, dateTo, lang, periodLabel, streams, extraMatch, ccx);
  }

  static fetchEmployeeReport(employeeName, dateFrom, dateTo, lang, streams, selfMatch = null, tenantMatch = { _id: { $exists: false } }, ccx = { base: 'USD', rates: {} }) {
    return fetchEmployeeReport(employeeName, dateFrom, dateTo, lang, streams, selfMatch, tenantMatch, ccx);
  }

  static fetchClientReport(clientId, clientName, dateFrom, dateTo, lang, streams, extraMatch = {}, ccx = { base: 'USD', rates: {} }) {
    return fetchClientReport(clientId, clientName, dateFrom, dateTo, lang, streams, extraMatch, ccx);
  }
}

export default ReportDataService;
