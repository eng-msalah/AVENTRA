import { normalizeCheckIn } from '../../../utils/dateNormalize.js';
import { toYmd, addDays } from './checkInReminderDates.js';

/**
 * True when a raw checkIn value normalizes to EXACTLY 2 days from today —
 * the only remaining notification rule ("client arriving in 2 days").
 */
export function isWithinReminderWindow(checkInRaw) {
  const normalized = normalizeCheckIn(checkInRaw);
  if (!normalized) return false;
  const now = new Date();
  const target = toYmd(addDays(now, 2));
  return normalized === target;
}
