import type { Booking, Hotel, SortDirection, TouristCity } from '@/shared/types';
import type { Language } from '@/shared/i18n';
import type { CurrencyCode } from '@/shared/types';
import type { RateMap } from '@/shared/utils/finance/currency';
import { isExpired } from '@/shared/utils/auth/expiry';
import { cityLabel } from '@/shared/utils/geo/egyptCities';
import { lowestRoomPrice } from '@/shared/utils/finance/roomPricing';
import { convertAmount } from '@/shared/utils/finance/currency';

/**
 * View-model for the Hotels screen.
 *
 * Pure constants, types and derived-data builders extracted verbatim from
 * `pages/hotels/HotelsPage.tsx`. React-free so the route page keeps only
 * state/effects/JSX.
 */

export type FilterKey = 'all' | 'active' | 'expired' | 'archived';
export type StatusKind = 'active' | 'expired' | 'archived';
export type ToneKey = 'p' | 's' | 't' | 'pf';
export type HotelSortKey = 'createdAt' | 'hotelName' | 'city' | 'roomTypes' | 'bookings';

export const PAGE_SIZE = 6;
export const TONES: ToneKey[] = ['p', 's', 't', 'pf'];

export const RADAR_POS: { top?: string; right?: string; bottom?: string; left?: string }[] = [
  { top: '35%', right: '28%' },
  { top: '62%', right: '34%' },
  { top: '30%', left: '32%' },
  { bottom: '20%', left: '46%' },
];
export const RADAR_TONES = ['error', 'secondary', 'primary', 'tertiary'] as const;

/** 3-letter operations code from a place name ("Sharm El Sheikh" → "SES"). */
export function acronym(name: string): string {
  const words = name.replace(/[^A-Za-z ]/g, ' ').trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return words.slice(0, 3).map((w) => w[0]).join('').toLocaleUpperCase();
  return (words[0] ?? 'CITY').slice(0, 3).toLocaleUpperCase();
}

/** Deterministic property code, e.g. "CAI-104". */
export function propertyCode(hotel: Hotel): string {
  const src = hotel.city || hotel.hotelName || '';
  const prefix = acronym(src) || 'HTL';
  return `${prefix}-${hotel._id.slice(-3).toLocaleUpperCase()}`;
}

export function hotelLowestRate(hotel: Hotel): { cost: number; costCurrency: Hotel['roomTypes'][number]['costCurrency'] } | null {
  let best: { cost: number; costCurrency: Hotel['roomTypes'][number]['costCurrency'] } | null = null;
  for (const rt of hotel.roomTypes ?? []) {
    const p = lowestRoomPrice(rt);
    if (p && (!best || p.cost < best.cost)) best = p;
  }
  return best;
}

export function hotelStatus(h: Hotel): StatusKind {
  return h.archived ? 'archived' : isExpired(h.expiresAt) ? 'expired' : 'active';
}

export function buildBookingCountByHotel(bookings: Booking[], hotels: Hotel[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const b of bookings) {
    for (const h of hotels) {
      if (b.hotelId === h._id || b.hotelName === h.hotelName) {
        map.set(h._id, (map.get(h._id) ?? 0) + 1);
      }
    }
  }
  return map;
}

export interface HotelAnalytics {
  linked: number;
  totalRoomTypes: number;
  totalPhotos: number;
  totalRateSheets: number;
  totalCostBase: number;
  totalRevenueBase: number;
  costKnown: boolean;
  profitBase: number | null;
  margin: number | null;
  arrivalsToday: Booking[];
  upcomingArrivals: Booking[];
  guestsToday: number;
  roomsToday: number;
  cityDistribution: { city: string; count: number }[];
}

export function buildHotelAnalytics(
  hotels: Hotel[],
  bookings: Booking[],
  active: Hotel[],
  base: CurrencyCode,
  rates: RateMap,
  today: string,
): HotelAnalytics {
  const linked = hotels.filter((h) =>
    bookings.some((b) => b.hotelId === h._id || b.hotelName === h.hotelName),
  ).length;

  let totalRoomTypes = 0;
  let totalPhotos = 0;
  let totalRateSheets = 0;
  const cityMap = new Map<string, number>();

  for (const h of hotels) {
    totalRoomTypes += h.roomTypes?.length ?? 0;
    totalPhotos += h.photos?.length ?? 0;
    totalRateSheets += h.rateSheets?.length ?? 0;
    if (!h.archived && h.city) {
      cityMap.set(h.city, (cityMap.get(h.city) ?? 0) + 1);
    }
  }

  const activeIds = new Set(active.map((h) => h._id));
  const activeNames = new Set(active.map((h) => h.hotelName));
  const linkedToActive = (b: Booking) =>
    (b.hotelId != null && activeIds.has(b.hotelId)) || activeNames.has(b.hotelName);

  let totalCostBase = 0;
  let totalRevenueBase = 0;
  let costKnown = false;
  let revenueKnown = false;
  for (const b of bookings) {
    const c = convertAmount(b.hotelCost, b.hotelCostCurrency, base, rates);
    const r = convertAmount(b.totalAmount, b.totalCurrency, base, rates);
    if (c !== null) {
      totalCostBase += c;
      costKnown = true;
    }
    if (r !== null) {
      totalRevenueBase += r;
      revenueKnown = true;
    }
  }

  const arrivalsToday = bookings.filter((b) => b.checkIn === today && linkedToActive(b));
  const upcomingArrivals = bookings
    .filter((b) => b.checkIn > today && linkedToActive(b))
    .sort((a, b) => a.checkIn.localeCompare(b.checkIn));

  const guestsToday = arrivalsToday.reduce((s, b) => s + (b.guests || 0), 0);
  const roomsToday = arrivalsToday.reduce((s, b) => s + (b.rooms || 0), 0);

  const cityDistribution = [...cityMap.entries()]
    .map(([city, count]) => ({ city, count }))
    .sort((a, b) => b.count - a.count);

  const profitBase = revenueKnown && costKnown ? totalRevenueBase - totalCostBase : null;
  const margin =
    profitBase !== null && totalRevenueBase > 0.001
      ? (profitBase / totalRevenueBase) * 100
      : null;

  return {
    linked,
    totalRoomTypes,
    totalPhotos,
    totalRateSheets,
    totalCostBase,
    totalRevenueBase,
    costKnown,
    profitBase,
    margin,
    arrivalsToday,
    upcomingArrivals,
    guestsToday,
    roomsToday,
    cityDistribution,
  };
}

export function buildCityHubs(
  cityDistribution: { city: string; count: number }[],
  lang: Language,
  cities: TouristCity[],
): { id: string; label: string; count: number }[] {
  return cityDistribution
    .filter((c) => c.city)
    .slice(0, 8)
    .map((c) => ({ id: c.city, label: cityLabel(c.city, lang, cities), count: c.count }));
}

export function buildHotelCounts(
  hotels: Hotel[],
  active: Hotel[],
  expired: Hotel[],
  archivedCount: number,
): Record<FilterKey, number> {
  return {
    all: hotels.length,
    active: active.length,
    expired: expired.length,
    archived: archivedCount,
  };
}

export function buildSortedHotels(
  hotels: Hotel[],
  filter: FilterKey,
  cityFilter: string,
  search: string,
  sortKey: HotelSortKey,
  sortDir: SortDirection,
  lists: { active: Hotel[]; expired: Hotel[]; archived: Hotel[] },
  bookingCountByHotel: Map<string, number>,
): Hotel[] {
  let list = hotels;
  if (filter === 'active') list = lists.active;
  else if (filter === 'expired') list = lists.expired;
  else if (filter === 'archived') list = lists.archived;

  if (cityFilter) list = list.filter((h) => (h.city ?? '') === cityFilter);

  const q = search.trim().toLowerCase();
  if (q) {
    list = list.filter((h) => {
      const hay = [
        h.hotelName,
        h.city ?? '',
        h.contactPerson ?? '',
        h.phone ?? '',
        (h.emails ?? []).map((e) => `${e.label} ${e.address}`).join(' '),
        (h.roomTypes ?? []).map((rt) => rt.name).join(' '),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }

  const multiplier = sortDir === 'asc' ? 1 : -1;
  const copy = [...list];
  copy.sort((a, b) => {
    let cmp = 0;
    switch (sortKey) {
      case 'hotelName':
        cmp = a.hotelName.localeCompare(b.hotelName);
        break;
      case 'city':
        cmp = (a.city ?? '').localeCompare(b.city ?? '');
        break;
      case 'roomTypes':
        cmp = (a.roomTypes?.length ?? 0) - (b.roomTypes?.length ?? 0);
        break;
      case 'bookings':
        cmp = (bookingCountByHotel.get(a._id) ?? 0) - (bookingCountByHotel.get(b._id) ?? 0);
        break;
      default:
        cmp = (a.createdAt ?? '').localeCompare(b.createdAt ?? '');
    }
    return cmp * multiplier;
  });
  return copy;
}
