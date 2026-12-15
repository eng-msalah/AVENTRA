/**
 * Centralized reference-number generation for every service record that has a
 * user-facing number — bookings, car transfers, excursions and flight records.
 * All kinds share ONE format: a random 10-digit number with no leading zeros
 * (e.g. "9302489861"), identical to the booking number.
 *
 * Uniqueness is per-agency. The caller passes the existing numbers — ideally
 * across ALL kinds — so a generated value never collides with a live booking,
 * transfer, excursion or flight number. The server-side reconcile plus the
 * per-tenant unique index is the atomic backstop for cloud-synced agencies.
 */

export type ReferenceKind = 'booking' | 'transfer' | 'excursion' | 'flight';

/**
 * Random 10-digit reference (no leading zeros), regenerated until it is not
 * among the given numbers — so a live number never repeats within the agency.
 */
export function randomReference(existingNumbers: string[]): string {
  const used = new Set(
    existingNumbers
      .filter((n): n is string => typeof n === 'string')
      .map((n) => String(n).trim())
      .filter((n) => /^\d{10}$/.test(n)),
  );
  let candidate = '';
  do {
    candidate = String(Math.floor(1000000000 + Math.random() * 9000000000));
  } while (used.has(candidate));
  return candidate;
}

/**
 * Generates the next unused 10-digit reference for the given kind. Every kind
 * shares the booking-number format; pass the existing numbers (ideally across
 * all kinds) so the result never collides within the agency.
 */
export function generateReferenceNumber(
  _kind: ReferenceKind,
  existingNumbers: string[],
): string {
  return randomReference(existingNumbers);
}