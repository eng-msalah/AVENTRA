import type { Booking, CurrencyCode, Hotel, HotelStats, HotelStatsRange } from '@/shared/types';
import type { Language } from '@/shared/i18n';
import type { RateMap } from '@/shared/utils/finance/currency';
import { convertAmount } from '@/shared/utils/finance/currency';
import { formatDate, monthLabel } from '@/shared/utils/format';
import { currentRoomPrice } from '@/shared/utils/finance/roomPricing';

/**
 * View-model for the HotelProfile screen.
 *
 * Pure constants, types and derived-data builders extracted verbatim from
 * `pages/hotelProfile/HotelProfilePage.tsx`. React-free so the route page keeps only
 * state/effects/JSX.
 */

export const RANGES: HotelStatsRange[] = ['daily', 'weekly', 'monthly', 'yearly'];

export const RANGE_LABEL_KEYS: Record<HotelStatsRange, string> = {
  daily: 'hotelProfile.rangeDaily',
  weekly: 'hotelProfile.rangeWeekly',
  monthly: 'hotelProfile.rangeMonthly',
  yearly: 'hotelProfile.rangeYearly',
};

export type DockTab = 'rooms' | 'chart' | 'bookings' | 'rates';

export function acronym(input: string, fallback = 'PROP'): string {
  const words = input.split(/[\s\-_/]+/).filter(Boolean);
  let out = words
    .map((w) => w[0] ?? '')
    .join('')
    .replace(/[^A-Za-z0-9\u0600-\u06FF]/g, '')
    .toUpperCase();
  if (out.length < 2) out = input.replace(/[^A-Za-z0-9\u0600-\u06FF]/g, '').toUpperCase();
  return (out || fallback).slice(0, 3);
}

export function propertyCode(hotel: Hotel, cityName: string): string {
  const prefix = acronym(cityName || hotel.hotelName);
  return `${prefix}-${hotel._id.slice(-4).toUpperCase()}`;
}

export function initialsOf(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w.charAt(0).toUpperCase())
      .join('') || '—'
  );
}

export function chartLabelFor(range: HotelStatsRange, key: string, lang: Language): string {
  if (range === 'monthly') return monthLabel(key, lang);
  if (range === 'yearly') return key;
  return formatDate(key);
}

export function buildRevenueBase(
  stats: HotelStats | undefined,
  base: CurrencyCode,
  rates: RateMap,
): number {
  let sum = 0;
  for (const [cur, amt] of Object.entries(stats?.revenueByCurrency ?? {})) {
    sum += convertAmount(amt, cur as CurrencyCode, base, rates) ?? 0;
  }
  return sum;
}

export function buildCollectedBase(
  stats: HotelStats | undefined,
  base: CurrencyCode,
  rates: RateMap,
): number {
  let sum = 0;
  for (const [cur, amt] of Object.entries(stats?.paidByCurrency ?? {})) {
    sum += convertAmount(amt, cur as CurrencyCode, base, rates) ?? 0;
  }
  return sum;
}

export function buildChartData(
  stats: HotelStats | undefined,
  range: HotelStatsRange,
  lang: Language,
): { label: string; count: number }[] {
  return (stats?.overTime ?? []).map((p) => ({
    label: chartLabelFor(range, p.key, lang),
    count: p.count,
  }));
}

export function buildLinkedBookings(
  hotel: Hotel | undefined,
  allBookings: Booking[],
): Booking[] {
  return hotel
    ? allBookings.filter((b) => b.hotelId === hotel._id || b.hotelName === hotel.hotelName)
    : [];
}

export interface HotelRateStats {
  avg: number;
  lowest: number | null;
  count: number;
  mealPlans: number;
}

export function buildRateStats(
  hotel: Hotel | undefined,
  base: CurrencyCode,
  rates: RateMap,
): HotelRateStats {
  if (!hotel) return { avg: 0, lowest: null as number | null, count: 0, mealPlans: 0 };
  let sum = 0;
  let n = 0;
  let low: number | null = null;
  const meals = new Set<string>();
  for (const rt of hotel.roomTypes) {
    const p = currentRoomPrice(rt) ?? { cost: rt.cost, costCurrency: rt.costCurrency };
    if (rt.mealPlan) meals.add(rt.mealPlan.trim().toLowerCase());
    const conv = convertAmount(p.cost, p.costCurrency, base, rates);
    if (conv == null) continue;
    sum += conv;
    n += 1;
    if (low == null || conv < low) low = conv;
  }
  return { avg: n ? sum / n : 0, lowest: low, count: hotel.roomTypes.length, mealPlans: meals.size };
}
