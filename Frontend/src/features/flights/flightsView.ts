import type { Airline, Flight } from '@/shared/types';
import type { CurrencyCode } from '@/shared/types';
import type { RateMap } from '@/shared/utils/finance/currency';
import { flightTotals } from '@/shared/utils/finance/flightTotals';

/**
 * View-model for the Flights screen.
 *
 * Pure constants, types and derived-data builders extracted verbatim from
 * `pages/flights/FlightsPage.tsx`. React-free so the route page keeps only
 * state/effects/JSX.
 */

export type FilterKey = 'all' | 'upcoming' | 'today' | 'unpaid' | 'archived';
export type StatusKind = 'archived' | 'completed' | 'today' | 'scheduled' | 'unpaid';

export interface RouteRow {
  from: string;
  to: string;
  pax: number;
  revenue: number;
  carriers: number;
}

export const PAGE_SIZE = 6;

export function csvCell(v: unknown): string {
  const s = String(v ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function downloadText(text: string, filename: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function daysUntil(iso: string): number | null {
  if (!iso) return null;
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.round((d.getTime() - now.getTime()) / 86400000);
}

export function buildAirlineNameMap(airlines: Airline[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const a of airlines) map.set(a._id, a.airlineName);
  return map;
}

export function buildUnpaidIds(active: Flight[], base: CurrencyCode, rates: RateMap): Set<string> {
  const set = new Set<string>();
  for (const f of active) if (flightTotals(f, base, rates).remaining > 0.001) set.add(f._id);
  return set;
}

export interface FlightAnalytics {
  revenue: number;
  costs: number;
  profit: number;
  margin: number | null;
  seats: number;
  paidBase: number;
  outstandingBase: number;
  collection: number | null;
  yieldPerSeat: number;
  avgPax: number;
  roundTrip: number;
  roundTripPct: number | null;
  routes: RouteRow[];
  maxRoutePax: number;
  totalRoutePax: number;
  nextDeparture: Flight | null;
  linked: number;
  fromInquiry: number;
}

export function buildFlightAnalytics(
  active: Flight[],
  base: CurrencyCode,
  rates: RateMap,
  today: string,
): FlightAnalytics {
  let revenue = 0;
  let costs = 0;
  let seats = 0;
  let paidBase = 0;
  let outstandingBase = 0;
  let roundTrip = 0;
  let linked = 0;
  let fromInquiry = 0;

  const routeMap = new Map<string, { from: string; to: string; pax: number; revenue: number; carriers: Set<string> }>();

  for (const f of active) {
    const tt = flightTotals(f, base, rates);
    revenue += tt.priceBase;
    costs += tt.costBase;
    seats += f.passengers || 0;
    paidBase += tt.paidBase;
    outstandingBase += tt.remainingBase;
    if (f.flightType === 'round-trip') roundTrip += 1;
    if (f.linkedBookingId) linked += 1;
    if (f.convertedInquiryId) fromInquiry += 1;

    const rk = `${f.from}\u0000${f.to}`;
    let route = routeMap.get(rk);
    if (!route) {
      route = { from: f.from, to: f.to, pax: 0, revenue: 0, carriers: new Set() };
      routeMap.set(rk, route);
    }
    route.pax += f.passengers || 0;
    route.revenue += tt.priceBase;
    route.carriers.add(f.airlineId);
  }

  const profit = revenue - costs;
  const margin = revenue > 0.001 ? (profit / revenue) * 100 : null;
  const collection = revenue > 0.001 ? (paidBase / revenue) * 100 : null;
  const yieldPerSeat = seats > 0 ? revenue / seats : 0;
  const avgPax = active.length > 0 ? seats / active.length : 0;
  const roundTripPct = active.length > 0 ? (roundTrip / active.length) * 100 : null;

  const routes: RouteRow[] = [...routeMap.values()]
    .map((r) => ({ from: r.from, to: r.to, pax: r.pax, revenue: r.revenue, carriers: r.carriers.size }))
    .sort((a, b) => b.pax - a.pax)
    .slice(0, 4);
  const maxRoutePax = routes.reduce((m, r) => Math.max(m, r.pax), 0);
  const totalRoutePax = [...routeMap.values()].reduce((s, r) => s + r.pax, 0);

  const sortUpcoming = (a: Flight, b: Flight) =>
    `${a.departureDate} ${a.departureTime}`.localeCompare(`${b.departureDate} ${b.departureTime}`);
  const nextDeparture =
    active
      .filter((f) => f.departureDate && f.departureDate >= today)
      .sort(sortUpcoming)[0] ?? null;

  return {
    revenue,
    costs,
    profit,
    margin,
    seats,
    paidBase,
    outstandingBase,
    collection,
    yieldPerSeat,
    avgPax,
    roundTrip,
    roundTripPct,
    routes,
    maxRoutePax,
    totalRoutePax,
    nextDeparture,
    linked,
    fromInquiry,
  };
}

export function buildFilteredFlights(
  flights: Flight[],
  filter: FilterKey,
  search: string,
  lists: { upcoming: Flight[]; today: Flight[]; unpaid: Flight[] },
  airlineName: Map<string, string>,
): Flight[] {
  let list = flights;
  if (filter === 'upcoming') list = lists.upcoming;
  else if (filter === 'today') list = lists.today;
  else if (filter === 'unpaid') list = lists.unpaid;
  else if (filter === 'archived') list = flights.filter((f) => f.archived);

  const q = search.trim().toLowerCase();
  if (q) {
    list = list.filter((f) => {
      const hay = [
        f.clientName,
        f.clientPhone ?? '',
        f.flightNumber ?? '',
        f.pnr ?? '',
        f.flightCode ?? '',
        f.from,
        f.to,
        f.bookedBy ?? '',
        airlineName.get(f.airlineId) ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }

  return [...list].sort((a, b) =>
    `${a.departureDate} ${a.departureTime}`.localeCompare(`${b.departureDate} ${b.departureTime}`),
  );
}

export function buildFlightCounts(
  flights: Flight[],
  lists: { upcoming: Flight[]; today: Flight[]; unpaid: Flight[] },
  archivedCount: number,
): Record<FilterKey, number> {
  return {
    all: flights.length,
    upcoming: lists.upcoming.length,
    today: lists.today.length,
    unpaid: lists.unpaid.length,
    archived: archivedCount,
  };
}
