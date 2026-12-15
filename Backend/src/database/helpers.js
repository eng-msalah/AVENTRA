import mongoose from 'mongoose';

/**
 * Configures a Mongoose schema so documents persist exactly as the frontend
 * sends them (unknown/extra fields pass through) and serialize back to the
 * same JSON shape the app expects: `_id` as a 24-char hex string, no `__v`.
 *
 * `includeId: false` is used by the singleton collections (settings,
 * savedValues) whose frontend shape has no `_id` field at all.
 *
 * API-001: for a tenant-scoped document collection (one with a `companyId`
 * and its own `_id`), a compound `{ companyId: 1, _id: 1 }` index is
 * registered so a paginated list (filter by tenant, ordered by `_id`) is
 * served straight from the index instead of an in-memory sort.
 * `listOwnerField` additionally indexes the salesperson ownership filter used
 * by the scoped collections (`{ companyId, <ownerField>, _id }`). Singleton
 * collections (`includeId: false`) are skipped — they are keyed by a unique
 * companyId and are never listed.
 */
export function configureSchema(schema, { includeId = true, listOwnerField = null } = {}) {
  if (includeId && schema.path('companyId')) {
    schema.index({ companyId: 1, _id: 1 });
    if (listOwnerField && schema.path(listOwnerField)) {
      schema.index({ companyId: 1, [listOwnerField]: 1, _id: 1 });
    }
  }
  schema.set('versionKey', false);
  schema.set('strict', false);
  schema.set('timestamps', false);
  schema.set('toJSON', {
    virtuals: false,
    versionKey: false,
    transform(doc, ret) {
      if (ret && ret._id && typeof ret._id.toString === 'function') {
        ret._id = ret._id.toString();
      }
      if (ret && '__v' in ret) delete ret.__v;
      if (!includeId) delete ret._id;
      return ret;
    },
  });
  schema.set('toObject', schema.get('toJSON'));
  return schema;
}

/** True for 24-char lowercase-hex MongoDB ObjectId strings. */
export function isObjectIdHex(value) {
  return typeof value === 'string' && /^[0-9a-f]{24}$/.test(value);
}

/** Casts a 24-char hex string to a Mongo ObjectId, or null when invalid. */
export function toObjectId(value) {
  if (!isObjectIdHex(value)) return null;
  try {
    return new mongoose.Types.ObjectId(value);
  } catch {
    return null;
  }
}

/**
 * Deep-copies an arbitrary value (used to strip Mongo objects when reading a
 * document as a plain JS object for insertMany-style verbatim persistence).
 */
export function toPlain(value) {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map(toPlain);
  if (value instanceof mongoose.Types.ObjectId) return value.toString();
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object') {
    const out = {};
    for (const key of Object.keys(value)) out[key] = toPlain(value[key]);
    return out;
  }
  return value;
}
