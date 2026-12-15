import type { Booking, BookingFilters, BookingTotals, StayStatus } from '@/shared/types';
import { formatNumber } from '@/shared/utils/format';

/**
 * FRONTEND-001: view-model for the Bookings screen.
 *
 * Pure constants, option tables and helpers that used to live at the top of
 * `pages/bookings/BookingsPage.tsx`. Extracted verbatim so the page component (and the
 * presenters in `features/bookings/components`) can share them without pulling
 * React into a module that only needs plain values.
 */

export const EMPTY_FILTERS: BookingFilters = {
  search: '',
  bookedBy: '',
  hotel: '',
  currency: '',
  bookingSource: '',
  stayStatus: '',
  mealPlan: '',
  dateFrom: '',
  dateTo: '',
};

export const PAGE_SIZE = 6;

export type StatusTab = 'all' | 'paid' | 'partial' | 'unpaid';
export const STATUS_TABS: { value: StatusTab; labelKey: string }[] = [
  { value: 'all', labelKey: 'bookings.allStatuses' },
  { value: 'paid', labelKey: 'table.paidFull' },
  { value: 'partial', labelKey: 'table.paidPartial' },
  { value: 'unpaid', labelKey: 'table.unpaid' },
];

export type SortSel = 'latest' | 'checkIn' | 'totalBase' | 'clientName';
export const SORT_OPTIONS: { value: SortSel; labelKey: string }[] = [
  { value: 'latest', labelKey: 'bookings.sortLatest' },
  { value: 'checkIn', labelKey: 'table.checkIn' },
  { value: 'totalBase', labelKey: 'table.totalAmount' },
  { value: 'clientName', labelKey: 'table.client' },
];

export const STAY_LABELS: Record<StayStatus, string> = {
  Scheduled: 'stayStatus.scheduled',
  'Checked In': 'stayStatus.checkedIn',
  Cancelled: 'stayStatus.cancelled',
  'No Show': 'stayStatus.noShow',
};

export const STAY_DOT_COLORS: Record<StayStatus, string> = {
  Scheduled: 'var(--c-outline)',
  'Checked In': 'var(--c-secondary)',
  Cancelled: 'var(--c-error)',
  'No Show': 'var(--c-amber)',
};

export const DECO_ICONS = [
  'flight_takeoff',
  'diamond',
  'pool',
  'luggage',
  'family_restroom',
  'beach_access',
  'villa',
  'apartment',
  'domain',
  'hotel',
];

export const ALLOC_MONEY_COLORS = ['#93ccff', '#cce5ff', '#4fdbc8', '#7bd0ff', '#f59e0b'];
export const ALLOC_STATUS_COLORS = ['#4fdbc8', '#ffb4ab'];
export const ALLOC_STAY_COLORS = ['#93ccff', '#4fdbc8', '#7bd0ff'];

export function nightsBetween(checkIn: string, checkOut: string): number {
  const a = new Date(`${checkIn}T00:00:00`);
  const b = new Date(`${checkOut}T00:00:00`);
  const ms = b.getTime() - a.getTime();
  return Number.isFinite(ms) ? Math.max(0, Math.round(ms / 86400000)) : 0;
}

/** ISO-3166 alpha-2 code → regional-indicator flag emoji ('' when invalid). */
export function flagFromCode(code: string): string {
  const cp = code.toUpperCase().trim();
  if (!/^[A-Z]{2}$/.test(cp)) return '';
  return String.fromCodePoint(...[...cp].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65));
}

export function paymentStatus(b: Booking, totals: BookingTotals): 'paid' | 'partial' | 'unpaid' {
  if (b.amountPaid <= 0.001) return 'unpaid';
  if (totals.remaining <= 0.001) return 'paid';
  return 'partial';
}

export interface AnalyticsRow {
  name: string;
  value: number;
}

export function percentOf(value: number, total: number): string {
  return total > 0.001 ? formatNumber((value / total) * 100, 0) : '0';
}
