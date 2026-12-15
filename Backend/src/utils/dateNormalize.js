import { normalizeDate as normalizeSharedDate } from '../../../shared/validation/dateNormalize.js';

export function normalizeCheckIn(raw) {
  const normalized = normalizeSharedDate(raw);
  return normalized === null ? raw || null : normalized;
}

/** Alias used by the notifications REST route. */
export const normalizeDate = normalizeCheckIn;
