/**
 * Mongo-compatible document ids.
 *
 * Every persisted document (Booking, Transfer, Car, Provider, Excursion,
 * Airline, Flight, Client, ...) uses a 24-character hex string `_id` shaped
 * like a real MongoDB ObjectId:
 *
 *     [8 hex chars of Unix seconds][16 hex chars of random]
 *
 * This is the same "timestamp + random" layout real ObjectIds use, so a future
 * migration can import these ids directly into MongoDB (ObjectId.isValid)
 * without remapping. Collision probability is negligible for an office-sized
 * dataset, and each id encodes its creation time for free.
 */

const HEX_DIGITS = '0123456789abcdef';

/** Returns true when the value looks like a valid Mongo ObjectId (24 hex chars). */
export function isObjectId(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{24}$/.test(value);
}

/** Generates a new Mongo-ObjectId-compatible 24-char hex string. */
export function generateObjectId(): string {
  const seconds = Math.floor(Date.now() / 1000).toString(16).padStart(8, '0');
  let random = '';
  for (let i = 0; i < 16; i += 1) {
    random += HEX_DIGITS[Math.floor(Math.random() * 16)];
  }
  return (seconds + random).toLowerCase();
}

/** FNV-1a-ish 32-bit hash salted per usage so repeated passes differ. */
function hash32(seed: string, salt: number): number {
  let h = (0x811c9dc5 ^ salt) >>> 0;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/** 4 hex chars from a salted hash of the seed. */
function hex4(seed: string, salt: number): string {
  return (hash32(seed, salt) & 0xffff).toString(16).padStart(4, '0');
}

/**
 * Fully deterministic ObjectId-compatible id derived from any seed string.
 * Because it depends only on the seed, the same legacy `id` (or client phone)
 * always maps to the same `_id` — which is what makes the migration idempotent
 * AND keeps cross-references (e.g. a Transfer's `linkedBookingId`) consistent
 * when every record is converted in the same pass.
 */
export function stableObjectId(seed: string): string {
  return [1, 2, 3, 4, 5, 6].map((s) => hex4(seed, s)).join('').toLowerCase();
}

/**
 * Coerces any identifier to a valid Mongo-style `_id` (stable for valid ids).
 * Deterministic for any seed, so legacy ids convert once and then stay stable
 * across reloads and across the frontend + backend migration passes.
 */
export function toObjectId(value: unknown): string {
  if (isObjectId(value)) return value;
  const seed = typeof value === 'string' ? value : '';
  if (seed) return stableObjectId(seed);
  // No seed at all: fall back to a fresh random id (only used when a record
  // genuinely has no identifier to base one on).
  return generateObjectId();
}
