import type { Booking } from '@/shared/types';

/**
 * View-model for the Dashboard overview screen.
 *
 * Pure constants and helpers extracted verbatim from
 * `pages/dashboard/DashboardPage.tsx`. React-free so the route page keeps only
 * state/effects/JSX.
 */

export const ROWS_PER_PAGE = 4;
export const AVATAR_CLASSES = [
  'bg-primary/20 text-primary',
  'bg-secondary/20 text-secondary',
  'bg-tertiary-fixed/20 text-tertiary-fixed',
  'bg-surface-container-highest text-on-surface-variant',
];

export const PAYMENT_STYLES = {
  paid: { labelKey: 'dashboard.console.fullyPaid', status: 'bg-secondary/15 text-secondary border-secondary/20', dot: 'bg-secondary' },
  partial: { labelKey: 'dashboard.console.partiallyPaid', status: 'bg-primary/15 text-primary border-primary/20', dot: 'bg-primary' },
  unpaid: { labelKey: 'table.unpaid', status: 'bg-tertiary-fixed/15 text-tertiary-fixed border-tertiary-fixed/20', dot: 'bg-tertiary-fixed' },
} as const;

export type Translate = (key: string) => string;

export function formatMoney(amount: number | null, currency: string, unavailable: string): string {
  if (amount === null) return unavailable;
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 2 }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

export function formatDate(value: string): string {
  const [year, month, day] = value.split('-').map(Number);
  const date = year && month && day ? new Date(year, month - 1, day) : new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(undefined, { month: 'short', day: '2-digit', year: 'numeric' }).format(date);
}

export function stayNights(checkIn: string, checkOut: string): number {
  const start = Date.parse(`${checkIn}T00:00:00Z`);
  const end = Date.parse(`${checkOut}T00:00:00Z`);
  return Number.isFinite(start) && Number.isFinite(end) ? Math.max(0, Math.round((end - start) / 86_400_000)) : 0;
}

export function relativeTime(value: string, t: Translate): string {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return t('dashboard.console.timeRecently');
  const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60_000));
  if (minutes < 60) return t('dashboard.console.timeMinutes').replace('{count}', String(minutes));
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t('dashboard.console.timeHours').replace('{count}', String(hours));
  return t('dashboard.console.timeDays').replace('{count}', String(Math.floor(hours / 24)));
}

export function sparklinePath(values: number[]): { line: string; area: string; lastY: number } {
  const max = Math.max(1, ...values);
  const points = values.map((value, index) => ({
    x: values.length > 1 ? (160 * index) / (values.length - 1) : 80,
    y: 22 - (value / max) * 19,
  }));
  const line = points.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x},${point.y}`).join(' ');
  return { line, area: `${line} L160,28 L0,28 Z`, lastY: points[points.length - 1]?.y ?? 22 };
}

export function buildFilteredBookings(
  bookings: Booking[],
  channelFilter: string,
  propertyFilter: string,
): Booking[] {
  return bookings.filter((booking) =>
    (channelFilter === 'all' || (booking.bookingSource?.trim() || 'Unspecified') === channelFilter) &&
    (propertyFilter === 'all' || (booking.hotelName?.trim() || 'Unspecified') === propertyFilter),
  );
}

export function buildTotalPages(filteredCount: number): number {
  return Math.max(1, Math.ceil(filteredCount / ROWS_PER_PAGE));
}

export function buildPagedBookings(filteredBookings: Booking[], page: number): Booking[] {
  return filteredBookings.slice((page - 1) * ROWS_PER_PAGE, page * ROWS_PER_PAGE);
}
