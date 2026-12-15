import type { Airline, CurrencyCode, Flight } from '@/shared/types';
import type { RateMap } from '@/shared/utils/finance/currency';
import { flightTotals } from '@/shared/utils/finance/flightTotals';
import { todayISO } from '@/shared/utils/format';

/**
 * View-model for the Airlines screen.
 *
 * Pure constants and helpers that used to live at the top of
 * `pages/airlines/AirlinesPage.tsx`, plus the two derived-data builders (per-airline
 * rollup and the analytics summary) whose bodies were the page's `useMemo`
 * callbacks. Extracted verbatim so the route page stays a thin shell; the
 * computations are unchanged.
 */

export type FilterKey = 'all' | 'active' | 'archived' | 'unlinked';

export interface AirlineStat {
  flights: number;
  pax: number;
  revenue: number;
  profit: number;
  topRoute: { from: string; to: string; count: number } | null;
}

export function initials(name: string): string {
  const trimmed = name.trim();
  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toLocaleUpperCase();
  const latin = trimmed.replace(/[^A-Za-z0-9]/g, '');
  return (latin || trimmed).slice(0, 3).toLocaleUpperCase() || '—';
}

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

/* Per-airline rollup: flights, passengers, revenue/profit (base) and top route. */
export function buildPerAirline(
  activeFlights: Flight[],
  base: CurrencyCode,
  rates: RateMap,
): Map<string, AirlineStat> {
  const map = new Map<string, AirlineStat & { routes: Map<string, number> }>();
  for (const f of activeFlights) {
    let entry = map.get(f.airlineId);
    if (!entry) {
      entry = { flights: 0, pax: 0, revenue: 0, profit: 0, topRoute: null, routes: new Map() };
      map.set(f.airlineId, entry);
    }
    const ft = flightTotals(f, base, rates);
    entry.flights += 1;
    entry.pax += f.passengers || 0;
    entry.revenue += ft.priceBase;
    entry.profit += ft.profitBase;
    const key = `${f.from}\u0000${f.to}`;
    entry.routes.set(key, (entry.routes.get(key) ?? 0) + 1);
  }
  const out = new Map<string, AirlineStat>();
  for (const [id, e] of map) {
    let topRoute: AirlineStat['topRoute'] = null;
    for (const [key, count] of e.routes) {
      if (!topRoute || count > topRoute.count) {
        const [from, to] = key.split('\u0000');
        topRoute = { from, to, count };
      }
    }
    out.set(id, { flights: e.flights, pax: e.pax, revenue: e.revenue, profit: e.profit, topRoute });
  }
  return out;
}

export interface AirlinesAnalytics {
  activeAirlines: number;
  archivedCount: number;
  totalFlights: number;
  totalPassengers: number;
  monthRevenue: number;
  monthFlights: number;
  trend: { up: boolean; pct: number } | null;
  topCarrier: { name: string; share: number } | null;
  routes: { from: string; to: string; pax: number; carriers: Set<string> }[];
  maxRoutePax: number;
  totalRoutePax: number;
  upcoming: Flight[];
  maxUpcomingPax: number;
  unlinkedCount: number;
}

export function buildAirlinesAnalytics(
  airlines: Airline[],
  activeFlights: Flight[],
  perAirline: Map<string, AirlineStat>,
  base: CurrencyCode,
  rates: RateMap,
): AirlinesAnalytics {
  const activeAirlines = airlines.filter((a) => !a.archived).length;
  const archivedCount = airlines.length - activeAirlines;

  const nowKey = todayISO().slice(0, 7);
  const now = new Date();
  const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevKey = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

  let totalPassengers = 0;
  let monthRevenue = 0;
  let monthFlights = 0;
  let prevRevenue = 0;
  const byCarrier = new Map<string, number>();
  const routeMap = new Map<string, { from: string; to: string; pax: number; carriers: Set<string> }>();

  for (const f of activeFlights) {
    totalPassengers += f.passengers || 0;
    byCarrier.set(f.airlineId, (byCarrier.get(f.airlineId) ?? 0) + (f.passengers || 0));
    const mk = f.createdAt ? f.createdAt.slice(0, 7) : '';
    const ft = flightTotals(f, base, rates);
    if (mk === nowKey) {
      monthRevenue += ft.priceBase;
      monthFlights += 1;
    } else if (mk === prevKey) {
      prevRevenue += ft.priceBase;
    }
    const rk = `${f.from}\u0000${f.to}`;
    let route = routeMap.get(rk);
    if (!route) {
      route = { from: f.from, to: f.to, pax: 0, carriers: new Set() };
      routeMap.set(rk, route);
    }
    route.pax += f.passengers || 0;
    route.carriers.add(f.airlineId);
  }

  let topCarrier: { name: string; share: number } | null = null;
  if (totalPassengers > 0) {
    let bestId = '';
    let bestPax = 0;
    for (const [id, pax] of byCarrier) {
      if (pax > bestPax) {
        bestPax = pax;
        bestId = id;
      }
    }
    const name = airlines.find((a) => a._id === bestId)?.airlineName;
    if (name) topCarrier = { name, share: (bestPax / totalPassengers) * 100 };
  }

  const trend =
    prevRevenue > 0.001
      ? { up: monthRevenue >= prevRevenue, pct: Math.abs((monthRevenue - prevRevenue) / prevRevenue) * 100 }
      : null;

  const routes = [...routeMap.values()].sort((a, b) => b.pax - a.pax).slice(0, 4);
  const maxRoutePax = routes.reduce((m, r) => Math.max(m, r.pax), 0);
  const totalRoutePax = [...routeMap.values()].reduce((s, r) => s + r.pax, 0);

  const upcoming = activeFlights
    .filter((f) => f.departureDate && f.departureDate >= todayISO())
    .sort((a, b) =>
      `${a.departureDate}${a.departureTime}`.localeCompare(`${b.departureDate}${b.departureTime}`),
    );
  const maxUpcomingPax = upcoming.reduce((m, f) => Math.max(m, f.passengers || 0), 0);

  const unlinkedCount = airlines.filter(
    (a) => !a.archived && (perAirline.get(a._id)?.flights ?? 0) === 0,
  ).length;

  return {
    activeAirlines,
    archivedCount,
    totalFlights: activeFlights.length,
    totalPassengers,
    monthRevenue,
    monthFlights,
    trend,
    topCarrier,
    routes,
    maxRoutePax,
    totalRoutePax,
    upcoming,
    maxUpcomingPax,
    unlinkedCount,
  };
}
