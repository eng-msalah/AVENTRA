/**
 * Expiry semantics for hotel prices, hotels and rate sheets.
 *
 * `expiresAt` is a date-only `YYYY-MM-DD` string meaning "valid through the
 * end of that day". Comparing plain date strings against today's local
 * calendar date avoids any timezone/time-of-day pitfalls: only a day strictly
 * before today is expired.
 */

/** Today's local calendar date as `YYYY-MM-DD`. */
export function todayIso(): string {
  const now = new Date();
  return [
    String(now.getFullYear()),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
}

export function isExpired(expiresAt?: string | null): boolean {
  if (typeof expiresAt !== 'string' || !expiresAt) return false;
  const day = expiresAt.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  return day < todayIso();
}