import mongoose from 'mongoose';
import { logger } from '../../../utils/logger.js';
import { withSession } from '../../../data-foundation/transactionSupport.js';
import { takeServerTimestamps } from '../../../data-foundation/timestamps.js';

/**
 * BOOKING-002: per-record optimistic concurrency for the whole-state sync.
 *
 * The old guard compared ONE company-wide `updatedAt` string and either
 * rejected the entire push or (with `force`) overwrote everything. Two devices
 * editing different records therefore clobbered each other, and `force` could
 * silently drop a newer record.
 *
 * The server now owns each record's `updatedAt` (stamped with the server clock
 * on every accepted write). A push carries the client's `lastSeenServerAt`
 * base; a record is a CONFLICT only when its content actually changed since the
 * client's last sync AND the stored copy is strictly newer than that base.
 * Different records are classified independently, so concurrent edits to
 * different records all survive.
 *
 * The comparison ignores `updatedAt` (and any server-only fields absent from
 * the incoming record) and mirrors the `$set` write semantics: only the keys
 * the client sends are compared, so a record the client did not touch is a
 * no-op and never bumps its version (no churn, no spurious conflicts).
 */

const VOLATILE_TOP_FIELDS = new Set(['_id', 'updatedAt']);

/** Canonicalizes a value for comparison (ObjectId -> hex, Date -> ISO, missing -> null). */
function canon(value) {
  if (value === undefined || value === null) return null;
  if (value instanceof mongoose.Types.ObjectId) return value.toString();
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(canon);
  if (typeof value === 'object') {
    const out = {};
    for (const key of Object.keys(value)) out[key] = canon(value[key]);
    return out;
  }
  return value;
}

/**
 * Deep equality where a missing object key is equivalent to an explicit null
 * (so a schema default of `null` never looks like a client change). Arrays are
 * order-sensitive; objects are key-order-insensitive.
 */
export function valueEquals(a, b) {
  const ca = canon(a);
  const cb = canon(b);
  if (ca === null || cb === null) return ca === cb;
  if (Array.isArray(ca) || Array.isArray(cb)) {
    if (!Array.isArray(ca) || !Array.isArray(cb) || ca.length !== cb.length) return false;
    for (let i = 0; i < ca.length; i++) {
      if (!valueEquals(ca[i], cb[i])) return false;
    }
    return true;
  }
  if (typeof ca === 'object' && typeof cb === 'object') {
    const keys = new Set([...Object.keys(ca), ...Object.keys(cb)]);
    for (const key of keys) {
      if (!valueEquals(ca[key], cb[key])) return false;
    }
    return true;
  }
  return ca === cb;
}

/**
 * True when applying `$set: plain` over `stored` would leave the record
 * unchanged. Only the top-level keys the client sends are compared (stored-only
 * keys are untouched by `$set`), while nested values compare strictly.
 */
export function recordEquals(plain, stored) {
  for (const key of Object.keys(plain)) {
    if (VOLATILE_TOP_FIELDS.has(key)) continue;
    if (!valueEquals(plain[key], stored ? stored[key] : undefined)) return false;
  }
  return true;
}

function makeOp(id, plain, cid, serverNow) {
  // DB-003: `updatedAt` stays server-stamped (as BOOKING-002 always did); a
  // valid client `createdAt` is moved to `$setOnInsert` so it only applies when
  // this op takes the insert branch and is ignored on update.
  const ts = takeServerTimestamps(plain, serverNow);
  const set = { ...plain, ...ts.set };
  delete set._id;
  return {
    updateOne: {
      filter: { _id: new mongoose.Types.ObjectId(id), companyId: cid },
      update: { $set: set, $setOnInsert: { ...ts.setOnInsert } },
      upsert: true,
    },
  };
}

/**
 * Classifies incoming records against their stored copies.
 *
 * `candidates`: `[{ id: string, plain: object, doc?: unknown }]` already
 * normalized by the caller (no `_id`, `companyId` stamped, ownership fields set)
 * and schema-validated.
 *
 * Returns `{ applyOps, applyMeta, conflicts, overwritten, noopIds, createdIds }`
 * where `applyOps[i]`/`applyMeta[i]` are index-aligned (`applyMeta[i].doc` lets
 * the caller report genuinely inserted documents after the bulkWrite).
 */
export async function classifyIncoming(model, cid, candidates, opts = {}) {
  const { lastSeenServerAt = null, resolve = null, session = null, serverNow, storedById = null } = opts;
  const base = typeof lastSeenServerAt === 'string' && lastSeenServerAt ? lastSeenServerAt : null;

  let map = storedById;
  if (!map) {
    const ids = candidates.map((c) => new mongoose.Types.ObjectId(c.id));
    const storedDocs = ids.length
      ? await withSession(model.find({ _id: { $in: ids }, companyId: cid }).lean(), session)
      : [];
    map = new Map(storedDocs.map((d) => [String(d._id), d]));
  }

  const applyOps = [];
  const applyMeta = [];
  const conflicts = [];
  const overwritten = [];
  const noopIds = [];
  const createdIds = [];

  for (const cand of candidates) {
    const stored = map.get(cand.id);
    if (!stored) {
      createdIds.push(cand.id);
      applyOps.push(makeOp(cand.id, cand.plain, cid, serverNow));
      applyMeta.push({ id: cand.id, doc: cand.doc });
      continue;
    }
    if (recordEquals(cand.plain, stored)) {
      noopIds.push(cand.id);
      continue;
    }
    const serverVersion = typeof stored.updatedAt === 'string' ? stored.updatedAt : null;
    const storedIsNewer = Boolean(serverVersion) && (!base || serverVersion > base);
    if (storedIsNewer) {
      const resolved =
        resolve && resolve[cand.id] != null && String(resolve[cand.id]) === String(serverVersion);
      if (!resolved) {
        conflicts.push({ id: cand.id, serverUpdatedAt: serverVersion });
        continue;
      }
      overwritten.push({ id: cand.id, serverUpdatedAt: serverVersion });
    }
    applyOps.push(makeOp(cand.id, cand.plain, cid, serverNow));
    applyMeta.push({ id: cand.id, doc: cand.doc });
  }

  return { applyOps, applyMeta, conflicts, overwritten, noopIds, createdIds };
}

/**
 * Deletes the records missing from the incoming batch, but only those the
 * client could legitimately remove: `allowDelete` must be set AND the record
 * must not be newer than the client's base. A record another device created or
 * updated after the client's last sync is preserved (its absence is a stale
 * view, not a deliberate delete) and counted in `protectedCount`.
 */
export async function deleteMissingProtected(model, baseFilter, opts = {}) {
  const { allowDelete = false, slice = model.modelName, session = null, lastSeenServerAt = null, protectedOut = null } = opts;
  if (!allowDelete) {
    const wouldDelete = await withSession(model.countDocuments(baseFilter), session);
    if (wouldDelete > 0) {
      logger.warn(
        `[state] ${slice}: suppressed destructive replace - ${wouldDelete} ` +
          `${model.modelName} doc(s) would be deleted, but allowDelete was not set`,
      );
    }
    return 0;
  }

  const base = typeof lastSeenServerAt === 'string' && lastSeenServerAt ? lastSeenServerAt : null;
  let filter = baseFilter;
  if (base) {
    const protectedFilter = { ...baseFilter, updatedAt: { $gt: base } };
    const protectedDocs = await withSession(
      model.find(protectedFilter).select('_id updatedAt').lean(),
      session,
    );
    if (protectedOut && protectedDocs.length) protectedOut.count += protectedDocs.length;
    filter = {
      ...baseFilter,
      $or: [{ updatedAt: { $lte: base } }, { updatedAt: { $exists: false } }, { updatedAt: null }],
    };
  }

  const { deletedCount = 0 } = await withSession(model.deleteMany(filter), session);
  return deletedCount;
}

export default { valueEquals, recordEquals, classifyIncoming, deleteMissingProtected };
