import type { StayStatus } from '@/shared/types';

export const STAY_STATUSES: StayStatus[] = [
  'Scheduled',
  'Checked In',
  'Cancelled',
  'No Show',
];

export function isStayStatus(value: unknown): value is StayStatus {
  return typeof value === 'string' && (STAY_STATUSES as string[]).includes(value);
}

/** Safe fallback for legacy bookings that predate the field (default Scheduled). */
export function normalizeStayStatus(value: unknown): StayStatus {
  return isStayStatus(value) ? value : 'Scheduled';
}