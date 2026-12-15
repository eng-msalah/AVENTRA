import Client from '../modules/clients/models/Client.js';
import { toObjectId, isObjectIdHex } from '../database/helpers.js';

/**
 * Client phone uniqueness primitives, scoped to a single tenant (TENANT-002).
 *
 * A client phone is unique PER COMPANY (the model in ensureIndexes.js declares
 * `uq_clients_companyId_phoneNormalized` over { companyId, phoneNormalized }),
 * never globally: the same number legitimately belongs to different clients in
 * different agencies.
 *
 * DB-005: the client write paths no longer call this module directly. Both the
 * REST CRUD router (app.js `uniqueEntity: 'clients'`) and the whole-state sync
 * (modules/sync/routes/stateRoutes.js) now go through the single cross-entity
 * registry (data-foundation/uniqueness.js), which composes
 * `normalizeClientPhone` from here.
 * `findClientPhoneConflict` remains as the low-level, tenant-scoped lookup.
 */

/** Normalises a stored `phoneNormalized` value: trims; blanks for non-strings. */
export function normalizeClientPhone(value) {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Finds a client in the SAME company that already uses one of `phones`,
 * ignoring the ids in `excludeIds` (the documents currently being written).
 *
 * The query is always filtered by companyId, so a coincidental number in
 * another tenant is neither treated as a conflict nor ever read — its name can
 * never leak back to the caller.
 *
 * @param {{ companyId: string, phones: string[], excludeIds?: string[] }} args
 * @returns {Promise<object | null>} the conflicting same-tenant client, or null
 */
export async function findClientPhoneConflict({ companyId, phones, excludeIds = [] }) {
  if (!companyId || !isObjectIdHex(companyId)) {
    // Fail closed: without a tenant there is no scope in which uniqueness can
    // be proven, and an unscoped query would read other tenants' records.
    throw new Error('a valid companyId is required for the client phone uniqueness check');
  }
  const wanted = [...new Set((phones || []).map(normalizeClientPhone).filter(Boolean))];
  if (wanted.length === 0) return null;

  const filter = {
    companyId: toObjectId(companyId),
    phoneNormalized: { $in: wanted },
  };
  const excluded = [...new Set((excludeIds || []).map(String).filter((id) => id && isObjectIdHex(id)))];
  if (excluded.length > 0) {
    filter._id = { $nin: excluded.map(toObjectId) };
  }
  return Client.findOne(filter).lean();
}
