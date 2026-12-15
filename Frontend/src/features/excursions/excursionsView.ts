import type { Excursion, ExcursionSortKey, ExcursionProvider, SortDirection } from '@/shared/types';
import type { CurrencyCode } from '@/shared/types';
import type { RateMap } from '@/shared/utils/finance/currency';
import { excursionTotals } from '@/shared/utils/finance/excursionTotals';
import { getExcursionTrips } from '@/shared/utils/finance/excursionTrips';

/**
 * View-model for the Excursions screen.
 *
 * Pure constants, types and derived-data builders extracted verbatim from
 * `pages/excursions/ExcursionsPage.tsx`. React-free so the route page keeps only
 * state/effects/JSX.
 */

export type FilterKey = 'all' | 'upcoming' | 'today' | 'unpaid' | 'archived';
export type StatusKind = 'archived' | 'completed' | 'today' | 'scheduled' | 'unpaid';
export type ToneKey = 'p' | 's' | 't' | 'pf';

export const PAGE_SIZE = 6;
export const TONES: ToneKey[] = ['p', 't', 's', 'pf'];

export function initials(name: string): string {
  const trimmed = name.trim();
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toLocaleUpperCase();
  const latin = trimmed.replace(/[^A-Za-z0-9]/g, '');
  return (latin || trimmed).slice(0, 3).toLocaleUpperCase() || '—';
}

export function buildProviderNameMap(providers: ExcursionProvider[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const p of providers) map.set(p._id, p.providerName);
  return map;
}

export function buildFirstTripDate(excursions: Excursion[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const e of excursions) map.set(e._id, getExcursionTrips(e)[0]?.tripDate ?? '');
  return map;
}

export function buildUnpaidIds(active: Excursion[], base: CurrencyCode, rates: RateMap): Set<string> {
  const set = new Set<string>();
  for (const e of active) if (excursionTotals(e, base, rates).remaining > 0.001) set.add(e._id);
  return set;
}

export interface ProviderLoad {
  id: string;
  name: string;
  revenue: number;
  pax: number;
  count: number;
}

export interface ExcursionAnalytics {
  revenue: number;
  costs: number;
  profit: number;
  margin: number | null;
  pax: number;
  avgPax: number;
  paidBase: number;
  outstandingBase: number;
  collection: number | null;
  linked: number;
  fromInquiry: number;
  providerLoads: ProviderLoad[];
  maxProviderRevenue: number;
  totalProviderRevenue: number;
  upcoming: Excursion[];
  maxUpcomingPax: number;
}

export function buildExcursionAnalytics(
  active: Excursion[],
  base: CurrencyCode,
  rates: RateMap,
  firstTripDate: Map<string, string>,
  providerName: Map<string, string>,
  today: string,
): ExcursionAnalytics {
  let revenue = 0;
  let costs = 0;
  let pax = 0;
  let paidBase = 0;
  let outstandingBase = 0;
  let linked = 0;
  let fromInquiry = 0;

  const providerMap = new Map<string, { revenue: number; pax: number; count: number }>();

  for (const e of active) {
    const tt = excursionTotals(e, base, rates);
    revenue += tt.priceBase;
    costs += tt.costBase;
    pax += e.guests || 0;
    paidBase += tt.paidBase;
    outstandingBase += tt.remainingBase;
    if (e.linkedBookingId) linked += 1;
    if (e.convertedInquiryId) fromInquiry += 1;

    let row = providerMap.get(e.providerId);
    if (!row) {
      row = { revenue: 0, pax: 0, count: 0 };
      providerMap.set(e.providerId, row);
    }
    row.revenue += tt.priceBase;
    row.pax += e.guests || 0;
    row.count += 1;
  }

  const profit = revenue - costs;
  const margin = revenue > 0.001 ? (profit / revenue) * 100 : null;
  const collection = revenue > 0.001 ? (paidBase / revenue) * 100 : null;
  const avgPax = active.length > 0 ? pax / active.length : 0;

  const providerLoads = [...providerMap.entries()]
    .map(([id, row]) => ({
      id,
      name: providerName.get(id) ?? '—',
      revenue: row.revenue,
      pax: row.pax,
      count: row.count,
    }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);
  const maxProviderRevenue = providerLoads.reduce((m, r) => Math.max(m, r.revenue), 0);
  const totalProviderRevenue = [...providerMap.values()].reduce((s, r) => s + r.revenue, 0);

  const sortUpcoming = (a: Excursion, b: Excursion) =>
    (firstTripDate.get(a._id) ?? '').localeCompare(firstTripDate.get(b._id) ?? '');
  const upcoming = active
    .filter((e) => {
      const d = firstTripDate.get(e._id);
      return d && d >= today;
    })
    .sort(sortUpcoming);
  const maxUpcomingPax = upcoming.reduce((m, e) => Math.max(m, e.guests || 0), 0);

  return {
    revenue,
    costs,
    profit,
    margin,
    pax,
    avgPax,
    paidBase,
    outstandingBase,
    collection,
    linked,
    fromInquiry,
    providerLoads,
    maxProviderRevenue,
    totalProviderRevenue,
    upcoming,
    maxUpcomingPax,
  };
}

export function buildProviderHubs(
  active: Excursion[],
  providerName: Map<string, string>,
): { id: string; label: string; count: number }[] {
  const map = new Map<string, number>();
  for (const e of active) map.set(e.providerId, (map.get(e.providerId) ?? 0) + 1);
  return [...map.entries()]
    .map(([id, count]) => ({ id, label: providerName.get(id) ?? '—', count }))
    .sort((a, b) => b.count - a.count);
}

export function buildTripTypeHubs(active: Excursion[]): { label: string; count: number }[] {
  const map = new Map<string, number>();
  for (const e of active) {
    for (const tr of getExcursionTrips(e)) {
      map.set(tr.tripType, (map.get(tr.tripType) ?? 0) + 1);
    }
  }
  return [...map.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);
}

export function buildExcursionCounts(
  excursions: Excursion[],
  lists: { upcoming: Excursion[]; today: Excursion[]; unpaid: Excursion[] },
  archivedCount: number,
): Record<FilterKey, number> {
  return {
    all: excursions.length,
    upcoming: lists.upcoming.length,
    today: lists.today.length,
    unpaid: lists.unpaid.length,
    archived: archivedCount,
  };
}

export function buildSortedExcursions(
  excursions: Excursion[],
  filter: FilterKey,
  opts: {
    providerFilter: string;
    tripTypeFilter: string;
    search: string;
    sortKey: ExcursionSortKey;
    sortDir: SortDirection;
  },
  base: CurrencyCode,
  rates: RateMap,
  lists: { upcoming: Excursion[]; today: Excursion[]; unpaid: Excursion[] },
  firstTripDate: Map<string, string>,
  providerName: Map<string, string>,
): Excursion[] {
  let list = excursions;
  if (filter === 'upcoming') list = lists.upcoming;
  else if (filter === 'today') list = lists.today;
  else if (filter === 'unpaid') list = lists.unpaid;
  else if (filter === 'archived') list = excursions.filter((e) => e.archived);

  if (opts.providerFilter) list = list.filter((e) => e.providerId === opts.providerFilter);
  if (opts.tripTypeFilter) {
    list = list.filter((e) => getExcursionTrips(e).some((tr) => tr.tripType === opts.tripTypeFilter));
  }

  const q = opts.search.trim().toLowerCase();
  if (q) {
    list = list.filter((e) => {
      const hay = [
        e.clientName,
        e.clientPhone ?? '',
        e.excursionNumber ?? '',
        e.bookedBy ?? '',
        e.hotelName ?? '',
        providerName.get(e.providerId) ?? '',
        getExcursionTrips(e).map((tr) => tr.tripType).join(' '),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }

  const multiplier = opts.sortDir === 'asc' ? 1 : -1;
  const withTotals = list.map((e) => ({ e, tt: excursionTotals(e, base, rates) }));
  withTotals.sort((a, z) => {
    let cmp = 0;
    switch (opts.sortKey) {
      case 'clientName':
        cmp = a.e.clientName.localeCompare(z.e.clientName);
        break;
      case 'tripDate':
        cmp = (firstTripDate.get(a.e._id) ?? '').localeCompare(firstTripDate.get(z.e._id) ?? '');
        break;
      case 'priceBase':
        cmp = a.tt.priceBase - z.tt.priceBase;
        break;
      case 'remainingBase':
        cmp = a.tt.remainingBase - z.tt.remainingBase;
        break;
      default:
        cmp = (a.e.createdAt ?? '').localeCompare(z.e.createdAt ?? '');
    }
    return cmp * multiplier;
  });
  return withTotals.map((x) => x.e);
}
