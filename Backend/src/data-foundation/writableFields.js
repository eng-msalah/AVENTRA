import { z } from 'zod';

/**
 * Per-collection write allowlist for the CRUD layer (API-002).
 *
 * Every CRUD write goes through `$set: <request body>` and the Mongoose
 * schemas are declared with `strict: false` (see models/helpers.js), so
 * anything a client sends is persisted — including fields the app never
 * declares, and internal fields the server should own. This module is the
 * single place that answers "which fields of <collection> may a request body
 * touch?".
 *
 * The writable set is DERIVED from the model's own schema (so a schema change
 * is picked up automatically) plus a small, audited list of pass-through
 * fields the frontend persists but the schema does not declare (OFFLINE-FIRST
 * legacy shapes; see the audit note below). Everything else — including
 * `companyId` and the account/credential fields — is dropped before `$set`.
 *
 * What is deliberately STILL writable, and why:
 *   - `createdAt` / `updatedAt`  The app is offline-first: mongoose
 *     `timestamps` is disabled and the client sends these values (validation.ts
 *     `existing?.createdAt ?? now`). They stay in the allowlist so the record's
 *     true offline creation instant is never dropped before the server sees it.
 *     DB-003 then makes the SERVER authoritative (data-foundation/timestamps.js):
 *     `updatedAt` is always re-stamped and `createdAt` only survives on the
 *     insert branch, so accepting them here can no longer let a client forge or
 *     rewrite an audit timestamp. The genuinely dangerous part of mass
 *     assignment is the UNDECLARED field below.
 *   - `bookedById` / `createdById` (owner fields)  Admins legitimately
 *     reassign records to other staff (BookingForm's owner picker is
 *     admin-only); salesperson spoofing is blocked separately by
 *     stampOwnership() in crud.js, which forces the owner to self.
 *   - reference numbers (`bookingNumber`, ...)  The client proposes one and
 *     data-foundation/referenceNumbers.js reconciles collisions server-side.
 *   - `archived`  A real client-writable flag (soft delete / restore).
 *
 * Audit trail for EXTRA_WRITABLE (frontend field persisted but absent from the
 * Mongoose schema; a schema-only allowlist would silently drop it):
 *   bookings: mealPlan, convertedInquiryId
 *   transfers/excursions/flights: convertedInquiryId
 *   cars/providers/airlines/hotels: defaultCountryCode
 */

/** Never accepted from a request body, whatever the collection. */
const ALWAYS_DENY = new Set(['_id', '__v', 'companyId', 'passwordHash', 'sessionVersion', 'reminderSent']);

/**
 * Per-collection extras that are server-managed even though the model
 * declares them. Employees double as login accounts, so `role`/`active` are
 * owned by the /api/auth routes (see the CRUD wiring in app.js: credential
 * fields are stripped from CRUD writes) — not by a client payload.
 */
const EXTRA_DENY = {
  employees: ['role', 'active'],
};

/** Audited frontend pass-through fields that the schema does not declare. */
const EXTRA_WRITABLE = {
  bookings: ['mealPlan', 'convertedInquiryId'],
  transfers: ['convertedInquiryId'],
  excursions: ['convertedInquiryId'],
  flights: ['convertedInquiryId'],
  cars: ['defaultCountryCode'],
  providers: ['defaultCountryCode'],
  airlines: ['defaultCountryCode'],
  hotels: ['defaultCountryCode'],
};

/** collectionName -> { fields, schema }. Built once per router. */
const cache = new Map();

function buildFor(model, collectionName) {
  const cached = cache.get(collectionName);
  if (cached) return cached;

  const declared = Object.keys(model?.schema?.obj || {});
  const extras = EXTRA_WRITABLE[collectionName] || [];
  const denyExtras = new Set(EXTRA_DENY[collectionName] || []);
  const fields = [...new Set([...declared, ...extras])]
    .filter((f) => !ALWAYS_DENY.has(f) && !denyExtras.has(f));

  // z.object() STRIPS keys that are not in the shape, which is exactly the
  // allowlist semantics we need. Every allowed key is OPTIONAL: a write only
  // sends a subset of a model's fields, and Zod 4 requires object keys to be
  // present unless marked optional (a bare `z.any()` still rejects a missing
  // key with `expected nonoptional`).
  const shape = Object.fromEntries(fields.map((f) => [f, z.any().optional()]));
  const schema = z.object(shape);

  const built = { fields, schema };
  cache.set(collectionName, built);
  return built;
}

/** The allowlisted top-level field names for a collection (diagnostics/tests). */
export function writableFieldsFor(model, collectionName) {
  return buildFor(model, collectionName).fields;
}

/**
 * Returns `plain` reduced to the collection's writable fields. Unknown keys
 * are dropped; values are passed through untouched (no coercion or validation
 * here — that is the router's `validateInput` job). Never throws.
 */
export function pickWritableFields(plain, model, collectionName) {
  if (!plain || typeof plain !== 'object' || Array.isArray(plain)) return {};
  const { schema } = buildFor(model, collectionName);
  const result = schema.safeParse(plain);
  return result.success ? result.data : {};
}
