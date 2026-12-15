import { toObjectId } from '../../../database/helpers.js';
import Employee from '../../employees/models/Employee.js';
import Client from '../../clients/models/Client.js';
import Settings from '../../settings/models/Settings.js';
import { getServerRates } from '../../finance/services/exchangeRates.js';

/**
 * Ownership scope for reports. Every query is first restricted to the
 * requester's COMPANY; admins then see everything within it, while
 * salespersons are auto-scoped to their own data (bookedById = own Employee
 * id) across every report type — the server enforces this regardless of what
 * the client asks for. A salesperson without a linked Employee record gets an
 * empty result.
 */
export function requesterScope(ctx) {
  // Fail closed when the session carries no company scope.
  const tenant = ctx.companyId
    ? { companyId: toObjectId(ctx.companyId) }
    : { _id: { $exists: false } };
  if (ctx.isAdmin) {
    return { isAdmin: true, extraMatch: tenant, tenant, selfEmployee: ctx.employee };
  }
  const extraMatch = ctx.employeeId
    ? { ...tenant, bookedById: toObjectId(ctx.employeeId) }
    : { ...tenant, _id: { $exists: false } };
  return { isAdmin: false, extraMatch, tenant, selfEmployee: ctx.employee };
}

/**
 * Resolves the request's server-side tenant context in a single Settings read:
 * the branding (`agency`), the tenant's stored base currency, and the
 * authoritative exchange-rate snapshot (FIN-002). Reports no longer trust the
 * client for the rate set — the client's currency/rates are only inputs to
 * `resolveCurrencyContext`.
 */
export async function tenantContextForRequest(auth) {
  const cid = auth?.companyId;
  const settings = cid
    ? await Settings.findOne({ companyId: toObjectId(cid) }).lean()
    : null;
  return {
    agency: settings?.agency || { name: '' },
    tenantBaseCurrency: settings?.baseCurrency || null,
    rateSnapshot: await getServerRates(),
  };
}

export async function resolveEmployeeName(employeeId, companyId) {
  if (!companyId) return employeeId;
  const employee = await Employee.findOne({
    _id: employeeId,
    companyId: toObjectId(companyId),
  }).lean();
  return employee?.fullName || employeeId;
}

export async function resolveClientName(clientId, companyId) {
  if (!companyId) return clientId;
  const client = await Client.findOne({
    _id: clientId,
    companyId: toObjectId(companyId),
  }).lean();
  return client?.fullName || clientId;
}
