/**
 * Explicit schema validation for write paths that cannot rely on Mongoose's
 * `runValidators` option (DB-001).
 *
 * `Model.bulkWrite()` NEVER runs schema validators — it only casts — so every
 * bulk-write path (the whole-state sync in modules/sync/routes/stateRoutes.js) would otherwise
 * persist out-of-enum strings, out-of-range numbers, empty required fields and
 * uncastable values with no complaint. This module validates the exact `$set`
 * payload of one update BEFORE the write happens.
 *
 * Semantics deliberately match `runValidators: true` on findOneAndUpdate so
 * every write path enforces the same rules (verified against Mongoose 8):
 *
 *   - only the paths PRESENT in the payload are validated, so a partial update
 *     never fails on a required field it does not touch (legacy documents stay
 *     writable — the migration reports those instead);
 *   - `Model.validate(obj, paths)` casts while validating, so a castable value
 *     ("5" for a Number) passes and gets cast by the write, while an
 *     uncastable one ("abc") is rejected as a field-level error instead of
 *     being silently dropped by bulkWrite;
 *   - unknown/extra keys pass through untouched — the models are declared
 *     `strict: false` on purpose (offline-first pass-through fields).
 *
 * Failures throw `UpdateValidationError` (HTTP 400, field-level `details`)
 * before any write is issued, so an invalid batch can never partially persist.
 */

/**
 * Field-level validation failure for a pre-write check. Rendered by the
 * caller's error path as `400 { ok:false, code:'VALIDATION_ERROR', error,
 * errors:[{ field, message, index? }] }` — the same shape central error
 * handling produces for Mongoose ValidationError (FIN-001/DB-001).
 */
export class UpdateValidationError extends Error {
  constructor(message, details = []) {
    super(message);
    this.name = 'UpdateValidationError';
    this.status = 400;
    this.code = 'VALIDATION_ERROR';
    this.details = details;
    this.isOperational = true;
  }
}

/**
 * True for Mongoose schema-validation failures (ValidationError / CastError).
 * These are caller-facing 400s, so service catch blocks must re-throw them
 * instead of wrapping them in an opaque 500 (DB-001). The app's own
 * AppError-based ValidationError keeps `name === 'Error'`, so it never matches
 * here by accident.
 */
export function isSchemaValidationError(err) {
  return err?.name === 'ValidationError' || err?.name === 'CastError';
}

/**
 * Validates one update payload (`plain` — the object about to be `$set`)
 * against `Model`'s schema and returns the field-level problems.
 *
 * @param {import('mongoose').Model} Model
 * @param {Record<string, any>} plain  the exact payload about to be written
 * @param {number | null} [index]      position of the document in the batch
 * @returns {Promise<Array<{ field: string, message: string, index?: number }>>}
 */
export async function schemaIssues(Model, plain, index = null) {
  const paths = plain && typeof plain === 'object' ? Object.keys(plain) : [];
  if (paths.length === 0) return [];
  try {
    await Model.validate(plain, paths);
    return [];
  } catch (err) {
    if (err?.name === 'CastError') {
      return [{ field: err.path || '(root)', message: err.message, ...(index === null ? {} : { index }) }];
    }
    if (err?.name !== 'ValidationError') throw err;
    return Object.values(err.errors || {}).map((e) => ({
      field: e.path || '(root)',
      message: e.message,
      ...(index === null ? {} : { index }),
    }));
  }
}

/**
 * Throws `UpdateValidationError` when `plain` violates `Model`'s schema.
 * Call this BEFORE issuing the write.
 *
 * @param {import('mongoose').Model} Model
 * @param {Record<string, any>} plain
 * @param {{ index?: number | null }} [options] batch position for the error details
 */
export async function assertValidUpdate(Model, plain, { index = null } = {}) {
  const issues = await schemaIssues(Model, plain, index);
  if (issues.length > 0) {
    throw new UpdateValidationError('Invalid payload', issues);
  }
}

export default { UpdateValidationError, schemaIssues, assertValidUpdate, isSchemaValidationError };
