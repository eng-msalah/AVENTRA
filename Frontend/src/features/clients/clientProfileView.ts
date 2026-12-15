import type { ClientProfile } from '@/shared/utils/clientProfile';
import type { ProfileKind } from '@/features/clients/components/ClientProfileWidgets';
import type { CurrencyCode, Excursion } from '@/shared/types';
import type { RateMap } from '@/shared/utils/finance/currency';
import { bookingTotals } from '@/shared/utils/finance/bookingTotals';
import { transferTotals } from '@/shared/utils/finance/transferTotals';
import { excursionTotals } from '@/shared/utils/finance/excursionTotals';
import { flightTotals } from '@/shared/utils/finance/flightTotals';

/**
 * View-model for the ClientProfile screen.
 *
 * Pure constants, types and derived-data builders extracted verbatim from
 * `pages/clientProfile/ClientProfilePage.tsx`. React-free so the route page keeps only
 * state/effects/JSX.
 */

export const ROWS_PER_PAGE = 4;

export type RecordFilter = 'all' | ProfileKind;
export type RecordSort = 'recent' | 'oldest' | 'value';
export type ChartRange = '3m' | '6m' | '1y' | 'all';

export const STREAM_COLORS = {
  booking: '#3198dc',
  flight: '#7bd0ff',
  transfer: '#4fdbc8',
  excursion: '#ffb4ab',
} as const;

export const KIND_ICON: Record<ProfileKind, string> = {
  booking: 'hotel',
  flight: 'flight_takeoff',
  transfer: 'directions_car',
  excursion: 'explore',
};

export const KIND_TONE: Record<ProfileKind, string> = {
  booking: 'primary',
  flight: 'tertiary',
  transfer: 'secondary',
  excursion: 'neutral',
};

export const KIND_TYPE_KEY: Record<ProfileKind, string> = {
  booking: 'clientProfile.type.hotel',
  flight: 'clientProfile.type.flight',
  transfer: 'clientProfile.type.transfer',
  excursion: 'clientProfile.type.excursion',
};

export const KIND_AMOUNT_KEY: Record<ProfileKind, string> = {
  booking: 'clientProfile.netInvoice',
  flight: 'clientProfile.contractTotal',
  transfer: 'clientProfile.directCharge',
  excursion: 'clientProfile.finalSettlement',
};

export interface ProfileTotals {
  charged: number;
  paid: number;
  remaining: number;
  bookingCharged: number;
  transferCharged: number;
  excursionCharged: number;
  flightCharged: number;
}

export function buildProfileTotals(
  client: ClientProfile,
  base: CurrencyCode,
  rates: RateMap,
): ProfileTotals {
  let charged = 0;
  let paid = 0;
  let remaining = 0;
  let bookingCharged = 0;
  let transferCharged = 0;
  let excursionCharged = 0;
  let flightCharged = 0;
  for (const b of client.bookings) {
    const tt = bookingTotals(b, base, rates);
    charged += tt.totalBase;
    paid += tt.paidBase;
    remaining += tt.remainingBase;
    bookingCharged += tt.totalBase;
  }
  for (const tr of client.transfers) {
    const tt = transferTotals(tr, base, rates);
    charged += tt.priceBase;
    paid += tt.paidBase;
    remaining += tt.remainingBase;
    transferCharged += tt.priceBase;
  }
  for (const e of client.excursions) {
    const tt = excursionTotals(e, base, rates);
    charged += tt.priceBase;
    paid += tt.paidBase;
    remaining += tt.remainingBase;
    excursionCharged += tt.priceBase;
  }
  for (const f of client.flights) {
    const tt = flightTotals(f, base, rates);
    charged += tt.priceBase;
    paid += tt.paidBase;
    remaining += tt.remainingBase;
    flightCharged += tt.priceBase;
  }
  return {
    charged,
    paid,
    remaining,
    bookingCharged,
    transferCharged,
    excursionCharged,
    flightCharged,
  };
}

export interface ProfileRecordMeta {
  id: string;
  kind: ProfileKind;
  amountBase: number;
}

export function buildProfileRecordsMeta(
  client: ClientProfile,
  base: CurrencyCode,
  rates: RateMap,
): ProfileRecordMeta[] {
  const list: ProfileRecordMeta[] = [];
  for (const b of client.bookings) {
    list.push({ id: b._id, kind: 'booking', amountBase: bookingTotals(b, base, rates).totalBase });
  }
  for (const tr of client.transfers) {
    list.push({ id: tr._id, kind: 'transfer', amountBase: transferTotals(tr, base, rates).priceBase });
  }
  for (const e of client.excursions) {
    list.push({ id: e._id, kind: 'excursion', amountBase: excursionTotals(e, base, rates).priceBase });
  }
  for (const f of client.flights) {
    list.push({ id: f._id, kind: 'flight', amountBase: flightTotals(f, base, rates).priceBase });
  }
  return list;
}

export interface MonthlyBucket {
  key: string;
  label: string;
  value: number;
}

interface SpendActivity {
  /** Service date (check-in / trip / departure / transfer) or createdAt fallback. */
  date: string;
  /** Charged amount converted to the base currency. */
  value: number;
}

function monthKey(value: string | undefined): string | null {
  if (!value) return null;
  const key = value.slice(0, 7);
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(key) ? key : null;
}

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function excursionServiceDate(e: Excursion): string {
  if (e.trips?.length) {
    return e.trips[0].tripDate || e.tripDate || e.createdAt;
  }
  return e.tripDate || e.createdAt;
}

/**
 * Monthly spend trajectory for the Client Profile chart. Buckets each record
 * by the date the service actually happens (check-in, transfer date, first
 * excursion stop, flight departure) so the chart reflects the client's real
 * booking activity rather than the day the row was entered into the system.
 * Falls back to `createdAt` when a service date is missing.
 */
export function buildProfileMonthly(
  client: ClientProfile | undefined,
  base: CurrencyCode,
  rates: RateMap,
  lang: string,
  chartRange: ChartRange,
): MonthlyBucket[] {
  const now = new Date();
  const activity: SpendActivity[] = [];
  if (client) {
    for (const b of client.bookings) {
      activity.push({ date: b.checkIn || b.createdAt, value: bookingTotals(b, base, rates).totalBase });
    }
    for (const tr of client.transfers) {
      if (tr.origin === 'complimentary_pickup') continue;
      activity.push({ date: tr.date || tr.createdAt, value: transferTotals(tr, base, rates).priceBase });
    }
    for (const e of client.excursions) {
      activity.push({ date: excursionServiceDate(e), value: excursionTotals(e, base, rates).priceBase });
    }
    for (const f of client.flights) {
      activity.push({ date: f.departureDate || f.createdAt, value: flightTotals(f, base, rates).priceBase });
    }
  }

  const activityDates = activity
    .map((entry) => Date.parse(entry.date))
    .filter(Number.isFinite);
  const firstDate = activityDates.length
    ? startOfMonth(new Date(Math.min(...activityDates)))
    : new Date(now.getFullYear(), now.getMonth() - 11, 1);
  const lastDate = activityDates.length
    ? startOfMonth(new Date(Math.max(...activityDates)))
    : startOfMonth(now);
  const currentMonth = startOfMonth(now);
  const endDate = lastDate > currentMonth ? lastDate : currentMonth;
  const rangeMonths = chartRange === '3m' ? 3 : chartRange === '6m' ? 6 : 12;
  const startDate = chartRange === 'all'
    ? firstDate
    : new Date(endDate.getFullYear(), endDate.getMonth() - rangeMonths + 1, 1);

  const buckets: MonthlyBucket[] = [];
  for (let d = startDate; d <= endDate; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d
      .toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { month: 'short' })
      .toUpperCase();
    buckets.push({ key, label, value: 0 });
  }
  if (!client) return buckets;
  const index = new Map(buckets.map((b, i) => [b.key, i]));
  for (const entry of activity) {
    const key = monthKey(entry.date);
    if (!key) continue;
    const i = index.get(key);
    if (i !== undefined) buckets[i].value += entry.value;
  }
  return buckets;
}

export interface BookingMetrics {
  averageNet: number;
  averageLeadDays: number | null;
  cancellationRate: number;
}

export function buildBookingMetrics(
  client: ClientProfile | undefined,
  bookingCharged: number,
): BookingMetrics {
  if (!client || client.bookings.length === 0) {
    return { averageNet: 0, averageLeadDays: null as number | null, cancellationRate: 0 };
  }
  let leadDayTotal = 0;
  let leadDayCount = 0;
  let cancelledCount = 0;
  for (const booking of client.bookings) {
    const createdAt = Date.parse(booking.createdAt);
    const checkIn = Date.parse(`${booking.checkIn}T00:00:00`);
    if (Number.isFinite(createdAt) && Number.isFinite(checkIn) && checkIn >= createdAt) {
      leadDayTotal += Math.round((checkIn - createdAt) / 86_400_000);
      leadDayCount += 1;
    }
    if (booking.stayStatus === 'Cancelled') cancelledCount += 1;
  }
  return {
    averageNet: bookingCharged / client.bookings.length,
    averageLeadDays: leadDayCount ? leadDayTotal / leadDayCount : null,
    cancellationRate: (cancelledCount / client.bookings.length) * 100,
  };
}

export interface ProfileChart {
  width: number;
  top: number;
  bottom: number;
  max: number;
  points: { x: number; y: number; value: number; label: string }[];
  line: string;
  area: string;
  peak: number;
}

export function buildProfileChart(monthly: MonthlyBucket[]): ProfileChart {
  const width = 700;
  const top = 30;
  const bottom = 160;
  const max = Math.max(1, ...monthly.map((m) => m.value));
  const n = monthly.length;
  const points = monthly.map((m, i) => {
    const x = n <= 1 ? 0 : (i / (n - 1)) * width;
    const y = bottom - (m.value / max) * (bottom - top);
    return { x, y, value: m.value, label: m.label };
  });
  const line = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const area = `0,${bottom} ${line} ${width},${bottom}`;
  let peak = 0;
  for (let i = 1; i < points.length; i += 1) {
    if (points[i].value > points[peak].value) peak = i;
  }
  return { width, top, bottom, max, points, line, area, peak };
}
