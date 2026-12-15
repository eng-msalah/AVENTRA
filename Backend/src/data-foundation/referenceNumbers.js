import { toObjectId } from '../database/helpers.js';

/**
 * Server-side reference-number handling. EVERY numbered collection — bookings,
 * transfers, excursions, flights — uses ONE format: a random 10-digit number
 * with no leading zeros (e.g. "9302489861"), identical to the booking number.
 *
 * The frontend still pre-assigns references locally (so offline-created records
 * always carry one), but the SERVER is authoritative: whenever a pushed batch
 * contains a missing number, an in-batch duplication, or a number that another
 * document already owns within the tenant, the colliding record is renumbered
 * to a fresh number. A per-tenant unique index (created at boot) is the atomic
 * backstop that turns any missed collision into a 409 instead of a duplicate.
 *
 * For the state-sync path the "used" pool spans ALL number-bearing collections
 * of the tenant, so a renumbered transfer can never take a booking's number.
 */

/** sliceKey -> { field, kind } for every numbered collection. */
export const NUMBER_FIELDS = {
  bookings: { field: 'bookingNumber', kind: 'booking' },
  transfers: { field: 'transferNumber', kind: 'transfer' },
  excursions: { field: 'excursionNumber', kind: 'excursion' },
  flights: { field: 'flightNumber', kind: 'flight' },
};

/** Trimmed number, or '' when missing/blank. */
function numberValueOf(doc, field) {
  const raw = doc && typeof doc === 'object' ? doc[field] : undefined;
  return typeof raw === 'string' ? raw.trim() : '';
}

/** Random 10-digit reference, regenerated until not in `used`. */
function randomReference(used) {
  let ref;
  do {
    ref = String(Math.floor(1000000000 + Math.random() * 9000000000));
  } while (used.has(ref));
  used.add(ref);
  return ref;
}

/**
 * Reconciles one collection's numbers for a pushed batch and returns the
 * server-authoritative numbers.
 *
 * Rules:
 *   - A record with a MISSING/blank number gets a fresh 10-digit reference.
 *   - Two in-batch records claiming the same number: the later one is
 *     renumbered (first claimant keeps it).
 *   - An incoming number already owned by a DIFFERENT DB record (not the same
 *     _id) is renumbered — covers staff merges over foreign records and stale
 *     local state from a second device.
 *   - Records keeping their existing number are written back trimmed; blank
 *     numbers never reach the DB (the partial unique index would otherwise
 *     trap '' as a value).
 *
 * `seedUsed` (optional) pre-populates the "already taken" pool — the state-sync
 * path passes a tenant-wide set spanning every numbered collection so numbers
 * stay unique across the whole agency.
 *
 * Mutates `docs` in place. Resolves to an id -> number map for the records
 * the server changed, so the caller can report it to the client.
 */
export async function reconcileNumbers(model, docs, cfg, companyId, seedUsed) {
  const renumbered = {};
  if (!model || !Array.isArray(docs) || docs.length === 0) return renumbered;
  const { field } = cfg;
  const cid = toObjectId(companyId);

  /** Existing tenant rows that own a number, keyed by number -> _id string. */
  const existingOwner = new Map();
  const existing = await model
    .find({ companyId: cid })
    .select(`_id ${field}`)
    .lean();
  for (const e of existing) {
    const n = numberValueOf(e, field);
    if (n) existingOwner.set(n, String(e._id));
  }

  const used = new Set(seedUsed ? [...seedUsed] : []);
  for (const n of existingOwner.keys()) used.add(n);

  const inBatchOwner = new Map(); // number -> _id string (first claimant)
  for (const [i, d] of docs.entries()) {
    if (!d || typeof d !== 'object') continue;
    const n = numberValueOf(d, field);
    if (n && !inBatchOwner.has(n)) inBatchOwner.set(n, String(d._id ?? `#new${i}`));
  }

  for (const d of docs) {
    if (!d || typeof d !== 'object') continue;
    const idStr = d._id ? String(d._id) : '';
    const n = numberValueOf(d, field);
    if (n) {
      const sameDocOwns =
        existingOwner.get(n) === idStr ||
        (inBatchOwner.get(n) === idStr && !existingOwner.has(n));
      const firstInBatch = inBatchOwner.get(n) === idStr;
      const dbOwnedByOther = existingOwner.has(n) && existingOwner.get(n) !== idStr;
      if (sameDocOwns || (firstInBatch && !dbOwnedByOther)) {
        d[field] = n;
        used.add(n);
        continue;
      }
    }
    d[field] = randomReference(used);
    if (idStr) renumbered[idStr] = d[field];
  }

  return renumbered;
}

/** Tenant-wide "already used" pool across every numbered collection. */
async function collectTenantReferenceNumbers(models, companyId) {
  const cid = toObjectId(companyId);
  const used = new Set();
  for (const sliceKey of Object.keys(NUMBER_FIELDS)) {
    const { field } = NUMBER_FIELDS[sliceKey];
    const rows = await models[sliceKey]
      .find({ companyId: cid })
      .select(field)
      .lean();
    for (const e of rows) {
      const n = numberValueOf(e, field);
      if (n) used.add(n);
    }
  }
  return used;
}

/**
 * Runs reconciliation across every numbered slice present in the payload,
 * sharing ONE tenant-wide used pool so numbers never collide between kinds.
 * Resolves to an aggregate renumbered map:
 * { bookings: {id: num}, transfers: {...}, ... }
 */
export async function reconcilePayloadNumbers(slices, models, companyId) {
  const result = {};
  if (!slices || typeof slices !== 'object') return result;
  const used = await collectTenantReferenceNumbers(models, companyId);

  for (const sliceKey of Object.keys(NUMBER_FIELDS)) {
    const docs = slices[sliceKey];
    if (!Array.isArray(docs) || docs.length === 0) continue;
    const cfg = NUMBER_FIELDS[sliceKey];
    const renumbered = await reconcileNumbers(models[sliceKey], docs, cfg, companyId, used);
    if (Object.keys(renumbered).length > 0) result[sliceKey] = renumbered;
  }
  return result;
}