import { z } from 'zod';
import { moneyFieldErrors } from '../../finance/services/moneyValidation.js';

/**
 * Booking write-payload schema validation (API-005).
 *
 * The generic CRUD router and the whole-state sync used to accept any shape and
 * rely entirely on Mongoose casting (crud) or on bulkWrite, which skips schema
 * validators (state). That let malformed payloads reach the DB in ways neither
 * `runValidators` nor the money guard catch:
 *
 *   - a bare primitive / array element POSTed to a batch endpoint is coerced by
 *     `pickWritableFields` into `{}` and silently creates an EMPTY record (a
 *     POST body of `[1,2,3]` created three blank bookings);
 *   - scalar fields were auto-cast across types (`clientName: 123` persisted as
 *     the string `"123"`) instead of being rejected.
 *
 * This module is the single, shared booking rule used by BOTH write paths so
 * they cannot drift apart. It validates a raw incoming document and returns the
 * same `{ field, message }[]` shape the rest of the API uses (FIN-001/DB-001):
 *
 *   - non-objects (null, primitives, arrays) are rejected outright;
 *   - on CREATE (`requireRequired`) `clientName`/`hotelName` must be present,
 *     non-empty strings — matching the model's `required: true`;
 *   - when present, string fields must actually be strings (numbers are no
 *     longer silently stringified);
 *   - numeric fields (`guests`, `rooms`, `numberOfChildren`, `childrenAges`)
 *     accept numbers or numeric strings, anything else is rejected;
 *   - the enum fields (`stayStatus`, `profitSplitMode`) must be a declared value;
 *   - monetary fields keep FIN-001's rules (reused verbatim);
 *   - unknown/extra fields pass through untouched — models are `strict: false`
 *     on purpose (offline-first pass-through), and API-002 strips undeclared
 *     fields before the write anyway.
 *
 * Partial writes (`PATCH`, and the `PUT`/state merge paths) only validate the
 * paths the client actually sent, so a partial update never fails on a required
 * field it does not touch — exactly like `runValidators` on update.
 */

/** Lifecycle values declared on the Booking model (kept in sync manually). */
export const STAY_STATUS_VALUES = ['Scheduled', 'Checked In', 'Cancelled', 'No Show'];

/** Profit-split modes declared on the Booking model. */
export const PROFIT_SPLIT_MODE_VALUES = ['single', 'equal', 'manual'];

/** Coerces non-empty numeric strings to numbers, leaving everything else as-is. */
function coerceNumber(value) {
  return typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
}

const numberValue = z.preprocess(
  coerceNumber,
  z
    .number({ invalid_type_error: 'must be a number' })
    .finite('must be a finite number'),
);

const nameValue = z
  .string({ invalid_type_error: 'must be a string' })
  .trim()
  .min(1, 'is required');

function buildSchema({ requireRequired }) {
  const name = requireRequired ? nameValue : nameValue.optional();
  return z
    .object({
      clientName: name,
      hotelName: name,
      guests: numberValue.optional(),
      rooms: numberValue.optional(),
      numberOfChildren: numberValue.optional(),
      childrenAges: z.array(numberValue).optional(),
      stayStatus: z.enum(STAY_STATUS_VALUES).optional(),
      profitSplitMode: z.enum(PROFIT_SPLIT_MODE_VALUES).optional(),
    })
    .passthrough();
}

/** CREATE rule: `clientName`/`hotelName` are required (matches the model). */
export const bookingCreateSchema = buildSchema({ requireRequired: true });

/** UPDATE rule: every field is optional; present fields are still type-checked. */
export const bookingUpdateSchema = buildSchema({ requireRequired: false });

/**
 * Validates a raw booking write payload and returns `{ field, message }[]`, or
 * `null` when the payload is acceptable.
 *
 * @param {*} doc  the raw client-supplied document (any type)
 * @param {{ requireRequired?: boolean }} [options]  `true` for CREATE (POST)
 * @returns {Array<{ field: string, message: string }> | null}
 */
export function bookingErrors(doc, { requireRequired = false } = {}) {
  if (doc === null || typeof doc !== 'object' || Array.isArray(doc)) {
    return [{ field: '(root)', message: 'must be an object' }];
  }
  const schema = requireRequired ? bookingCreateSchema : bookingUpdateSchema;
  const result = schema.safeParse(doc);
  const issues = result.success
    ? []
    : result.error.issues.map((issue) => ({
        field: issue.path.join('.') || '(root)',
        message: issue.message,
      }));
  const money = moneyFieldErrors(doc) || [];
  const all = [...issues, ...money];
  return all.length > 0 ? all : null;
}

export default { bookingErrors, bookingCreateSchema, bookingUpdateSchema };
