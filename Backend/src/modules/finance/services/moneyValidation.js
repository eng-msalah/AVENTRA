import { z } from 'zod';

/**
 * Monetary-value validation layer for write endpoints (FIN-001).
 *
 * Financial integrity used to depend entirely on the client: negatives, NaN,
 * null and string-coerced values could all be persisted because every write
 * path uses `$set` without runValidators (crud.js) or bulkWrite, which skips
 * validators entirely (modules/sync/routes/stateRoutes.js). This module is the single, shared rule
 * used by both write paths so they can never drift apart.
 *
 * A monetary value must be a finite number >= 0. Numeric strings are coerced
 * (the app often round-trips form strings), while `undefined`/`null` mean "not
 * set" and are allowed. Anything else (non-numeric string, boolean, object,
 * array, NaN) is rejected with a field-level message.
 */

/** Coerces non-empty numeric strings to numbers, leaving everything else as-is. */
function coerceNumber(value) {
  return typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
}

const moneyValue = z.preprocess(
  coerceNumber,
  z
    .number({ invalid_type_error: 'must be a number' })
    .finite('must be a finite number')
    .min(0, 'must not be negative'),
);

/** Booking monetary fields guarded by FIN-001. */
export const BOOKING_MONEY_FIELDS = [
  'totalAmount', 'hotelCost', 'amountPaid', 'transportationCost',
  'visaCost', 'otherCost', 'clientPaid', 'commission',
];

/**
 * Returns `[{ field, message }]` for every invalid monetary field on `doc`, or
 * `null` when all supplied amounts are valid. `doc` may be any object (extra
 * fields are ignored).
 *
 * @param {object} doc
 * @param {string[]} [fields]
 * @returns {Array<{ field: string, message: string }> | null}
 */
export function moneyFieldErrors(doc, fields = BOOKING_MONEY_FIELDS) {
  if (!doc || typeof doc !== 'object') return null;
  const shape = {};
  for (const field of fields) shape[field] = moneyValue.optional().nullable();
  const result = z.object(shape).passthrough().safeParse(doc);
  if (result.success) return null;
  return result.error.issues.map((issue) => ({
    field: issue.path.join('.') || '(root)',
    message: issue.message,
  }));
}
