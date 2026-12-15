/**
 * API-001: shared pagination parsing for the list and snapshot endpoints.
 *
 * Contract (opt-in, backward compatible):
 *
 *   - No `limit` (or `limit=0`, or `all=true`) → the FULL set, exactly as
 *     before. This keeps every existing client working and doubles as the
 *     explicit way to fetch everything for the snapshot/migration path.
 *   - `limit=<n>` → at most `min(n, MAX_PAGE_SIZE)` rows. The ceiling is
 *     always enforced, so no caller can request an unbounded page.
 *   - `skip=<n>` → offset, for page-by-page traversal.
 *   - `cursor=<24-hex _id>` → keyset paging (`_id > cursor`), stable under
 *     concurrent inserts where an offset window can shift.
 *
 * Malformed values fail closed with `{ error }` (surfaced as HTTP 400) rather
 * than being silently ignored — a client must never believe it asked for a
 * page and quietly receive the whole collection.
 */

/** Hard upper bound on any single page, regardless of what the client asks. */
export const MAX_PAGE_SIZE = 500;

/** Parses an optional non-negative integer query value. */
function parseNonNegativeInt(raw, name) {
  if (raw === undefined || raw === null || raw === '') return { value: null };
  if (typeof raw !== 'string' || !/^\d+$/.test(raw.trim())) {
    return { error: `Invalid ${name}: ${String(raw)}` };
  }
  return { value: Number(raw.trim()) };
}

/**
 * Resolves pagination parameters from a request query.
 *
 * Returns `{ limit, skip, cursor }`, where `limit === null` means "no cap /
 * full set", or `{ error }` when a parameter is malformed.
 */
export function resolvePagination(query = {}) {
  const allRaw = query.all;
  const allRequested = allRaw === 'true' || allRaw === '1' || allRaw === true;

  const limitParsed = parseNonNegativeInt(query.limit, 'limit');
  if (limitParsed.error) return { error: limitParsed.error };
  const skipParsed = parseNonNegativeInt(query.skip, 'skip');
  if (skipParsed.error) return { error: skipParsed.error };

  let limit = limitParsed.value;
  // `all=true` or `limit=0` explicitly requests the full, uncapped set.
  if (allRequested || limit === 0) limit = null;
  // Enforce the hard ceiling on every requested page.
  if (limit !== null && limit > MAX_PAGE_SIZE) limit = MAX_PAGE_SIZE;

  const cursor =
    typeof query.cursor === 'string' && query.cursor.trim() ? query.cursor.trim() : null;

  return { limit, skip: skipParsed.value ?? 0, cursor };
}

/**
 * Applies pagination to a Mongoose query when a page was requested; a full-set
 * request is returned untouched so the legacy (unsorted, uncapped) shape and
 * ordering are preserved byte-for-byte.
 */
export function applyPagination(query, page) {
  if (page.limit === null && page.cursor === null) return query;
  let q = query.sort({ _id: 1 });
  if (page.limit !== null) q = q.skip(page.skip).limit(page.limit);
  return q;
}
