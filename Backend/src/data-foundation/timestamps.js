/**
 * DB-003: server-authoritative audit timestamps.
 *
 * Business documents carry `createdAt` / `updatedAt` as ISO-8601 STRINGS. That
 * wire/storage format is deliberately unchanged so the offline-first web layer
 * (which sorts with `localeCompare` and types them as `string`) and BOOKING-002
 * (which compares `stored.updatedAt` as a string and issues
 * `{ updatedAt: { $gt: base } }` queries) keep working untouched.
 *
 * What DOES change is ownership. They used to be whatever the client last sent;
 * the server now owns them on every accepted write:
 *
 *   updatedAt  always overwritten with the server clock, on insert and update.
 *   createdAt  INSERT: a valid client value is honoured (offline-first keeps the
 *              record's true creation instant), else the server clock is used.
 *              UPDATE: never changed — a client-supplied value is ignored.
 *
 * The insert-vs-update split is expressed as `$set.updatedAt` +
 * `$setOnInsert.createdAt`, so a single `findOneAndUpdate`/`bulkWrite` op is
 * correct for both branches with no extra read. Callers merge the returned
 * fragments into their update after stripping any client-supplied timestamps
 * (done here by mutating `plain`).
 */

/** True for a parseable ISO-8601 timestamp string (the app's wire format). */
export function isValidIsoTimestamp(value) {
  return typeof value === 'string' && value !== '' && !Number.isNaN(Date.parse(value));
}

/** The server clock as an ISO-8601 string; accepts a shared Date/ISO stamp. */
export function serverNow(value = null) {
  if (typeof value === 'string') return value;
  if (value instanceof Date) return value.toISOString();
  return new Date().toISOString();
}

/**
 * Removes any client-supplied `createdAt`/`updatedAt` from `plain` (mutated in
 * place) and returns the server-owned `$set` / `$setOnInsert` fragments for the
 * caller to merge into its update.
 *
 * @param {object} plain        the `$set` payload about to be written
 * @param {string|Date|null} [now]  shared server timestamp (one per sync push)
 * @returns {{ now: string, set: object, setOnInsert: object }}
 */
export function takeServerTimestamps(plain, now = null) {
  const stamp = serverNow(now);
  const clientCreatedAt = plain && isValidIsoTimestamp(plain.createdAt) ? plain.createdAt : null;
  if (plain && typeof plain === 'object') {
    delete plain.createdAt;
    delete plain.updatedAt;
  }
  return {
    now: stamp,
    set: { updatedAt: stamp },
    setOnInsert: { createdAt: clientCreatedAt || stamp },
  };
}

export default { isValidIsoTimestamp, serverNow, takeServerTimestamps };
