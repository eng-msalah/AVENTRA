import { toObjectId, isObjectIdHex } from '../database/helpers.js';
import Hotel from '../modules/hotels/models/Hotel.js';
import City from '../modules/cities/models/City.js';
import Airline from '../modules/airlines/models/Airline.js';
import Provider from '../modules/providers/models/Provider.js';
import Client from '../modules/clients/models/Client.js';
import { normalizeClientPhone } from './phoneUniqueness.js';

/**
 * THE single source of truth for tenant-scoped entity uniqueness (DB-005).
 *
 * Both write paths — the generic REST router (data-foundation/crudRoutes.js, via
 * the `uniqueEntity` option) and the whole-state sync
 * (modules/sync/routes/stateRoutes.js) — call into
 * this module, so the two can never drift apart. Each entry maps a slice key to
 * how its identity is derived (`keyOf`), how a conflicting document is
 * described to the user (`describe`/`messages`), and the UNIQUE index that
 * backstops the inevitable check-then-write race (`indexName`, owned and
 * created by data-foundation/ensureIndexes.js, which cross-checks against this
 * map).
 *
 * Name-keyed entities compare on slug-normalised values (trim + collapse
 * whitespace + lowercase) so "Grand  Nile Hotel" and "grand nile hotel" collide;
 * clients compare on their normalised phone (data-foundation/phoneUniqueness.js).
 */

export function slugifyName(value) {
  return typeof value === 'string'
    ? value.trim().replace(/\s+/g, ' ').toLowerCase()
    : '';
}

/** Deterministic uniqueness key for one document (joined slug fields). */
export function entityKeyOf(doc, keyFields) {
  return keyFields
    .map((f) => slugifyName(doc && typeof doc === 'object' ? doc[f] : ''))
    .join('|');
}

function describeKey(keyFields, doc) {
  const parts = keyFields
    .map((f) => {
      const v = doc && typeof doc === 'object' ? doc[f] : undefined;
      return typeof v === 'string' && v.trim() ? v.trim() : undefined;
    })
    .filter(Boolean);
  return parts.length ? parts.join(' / ') : '(blank)';
}

/** Human-facing messages shared by every slug-keyed (name) entity. */
function nameMessages(label) {
  return {
    batch: ({ describe }) =>
      `Two ${label}s in this batch share the same identity: "${describe}".`,
    conflict: ({ describe }) =>
      `A ${label} with this identity already exists: "${describe}". Rename it or reuse the existing record.`,
  };
}

/** Builds a registry entry for an entity whose identity is a set of name fields. */
function nameEntity({ model, label, keyFields, indexName }) {
  return {
    model,
    label,
    keyFields,
    indexName,
    selectFields: [...keyFields, '_id'],
    keyOf: (doc) => entityKeyOf(doc, keyFields),
    describe: (doc) => describeKey(keyFields, doc),
    messages: nameMessages(label),
  };
}

/**
 * Slice key -> uniqueness config. Add an entity here (and its matching UNIQUE
 * index in data-foundation/ensureIndexes.js) and BOTH write paths enforce it.
 */
export const ENTITY_CONFIG = {
  hotels: nameEntity({
    model: Hotel,
    label: 'hotel',
    keyFields: ['hotelName', 'city'],
    indexName: 'uq_hotels_companyId_name_city',
  }),
  cities: nameEntity({
    model: City,
    label: 'city',
    keyFields: ['nameEn'],
    indexName: 'uq_cities_companyId_nameEn',
  }),
  airlines: nameEntity({
    model: Airline,
    label: 'airline',
    keyFields: ['airlineName'],
    indexName: 'uq_airlines_companyId_name',
  }),
  providers: nameEntity({
    model: Provider,
    label: 'provider',
    keyFields: ['providerName'],
    indexName: 'uq_providers_companyId_name',
  }),
  clients: {
    model: Client,
    label: 'client',
    indexName: 'uq_clients_companyId_phoneNormalized',
    // Include fullName so the conflict message can name the existing record.
    selectFields: ['phoneNormalized', 'fullName', '_id'],
    keyOf: (doc) => normalizeClientPhone(doc && doc.phoneNormalized),
    describe: (doc) => {
      const name = doc && typeof doc.fullName === 'string' ? doc.fullName.trim() : '';
      return name || '(this client)';
    },
    // Preserved verbatim from TENANT-002 — the client-facing app matches these.
    messages: {
      batch: () => 'Phone number conflict: two clients share the same phone.',
      conflict: ({ existing }) =>
        `Phone number conflict: "${existing.fullName}" already uses this phone.`,
    },
  },
};

/** Shared lookup data (name-keyed, admin-written reference entities). */
export const REFERENCE_ENTITY_KEYS = ['hotels', 'cities', 'airlines', 'providers'];

/** Every slice key that must stay unique within a tenant. */
export const UNIQUE_ENTITY_KEYS = [...REFERENCE_ENTITY_KEYS, 'clients'];

/**
 * Throws a 409-flavored Error when the incoming batch would create duplicate
 * entities (in-batch collision, or a collision with an existing in-tenant
 * record that is not this same _id). Returns `null` when clean.
 *
 * Fails closed (403) when the request carries no valid tenant scope: without a
 * company there is no scope in which uniqueness can be proven, and an unscoped
 * query would read — and could echo — other tenants' records.
 */
export async function assertNoEntityDuplicates(sliceKey, docs, companyId) {
  const cfg = ENTITY_CONFIG[sliceKey];
  if (!cfg || !Array.isArray(docs) || docs.length === 0) return null;

  if (!companyId || !isObjectIdHex(String(companyId))) {
    const err = new Error('No company scope on this session');
    err.status = 403;
    throw err;
  }

  const { model, keyOf, describe, messages } = cfg;
  const cid = toObjectId(companyId);

  const existing = await model
    .find({ companyId: cid })
    .select(cfg.selectFields.join(' '))
    .lean();
  const dbOwnerByKey = new Map();
  for (const e of existing) {
    const key = keyOf(e);
    if (key && !dbOwnerByKey.has(key)) dbOwnerByKey.set(key, String(e._id));
  }

  const batchByKey = new Map();
  for (const d of docs) {
    if (!d || typeof d !== 'object') continue;
    const key = keyOf(d);
    if (!key) continue; // blank identity — nothing to prove unique yet
    const describeText = describe(d);
    const idStr = d._id ? String(d._id) : '';
    const batchOwner = batchByKey.get(key);
    if (batchOwner !== undefined && batchOwner !== idStr) {
      const err = new Error(messages.batch({ doc: d, describe: describeText }));
      err.status = 409;
      throw err;
    }
    if (!batchByKey.has(key)) batchByKey.set(key, idStr);
    const dbOwner = dbOwnerByKey.get(key);
    if (dbOwner && dbOwner !== idStr) {
      const existingDoc = existing.find((e) => String(e._id) === dbOwner);
      const err = new Error(
        messages.conflict({ doc: d, existing: existingDoc, describe: describeText }),
      );
      err.status = 409;
      throw err;
    }
  }

  return null;
}
