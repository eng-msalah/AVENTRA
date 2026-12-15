import type { Excursion, ExcursionProvider, CurrencyCode } from '@/shared/types';
import { excursionTotals } from '@/shared/utils/finance/excursionTotals';
import type { RateMap } from '@/shared/utils/finance/currency';

/**
 * View-model for the Providers (excursion suppliers) screen.
 *
 * Pure types, constants, helpers and derived-data builders that used to live
 * at the top of `pages/providers/ProvidersPage.tsx`. Bodies are moved verbatim so the
 * route page keeps behaviour identical and only wires state/JSX.
 */

/* ── Types ──────────────────────────────────────────────────────── */
export type FilterKey = 'all' | 'active' | 'unlinked' | 'archived';
export type SortKey = 'revenue' | 'excursions' | 'guests' | 'name';

export interface ProviderAgg {
  provider: ExcursionProvider;
  count: number;
  guests: number;
  revenue: number;
  cost: number;
  profit: number;
  margin: number | null;
  manifests: { name: string; count: number }[];
}

/* ── Small helpers ──────────────────────────────────────────────── */
export const PAGE_SIZE = 6;

export const ICONS = ['storefront', 'sailing', 'terrain', 'directions_boat', 'wb_twilight', 'cabin', 'local_taxi', 'tour', 'attractions', 'groups'];
export const TONES = ['p', 's', 't', 'pf'];

export function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function providerRef(id: string): string {
  return `PV-${id.slice(-5).toUpperCase()}`;
}

export function truncate(s: string, max = 120): string {
  const clean = s.replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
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

/* ── Derived data ───────────────────────────────────────────────── */
export function buildProviderRows(
  providers: ExcursionProvider[],
  validExcursions: Excursion[],
  base: CurrencyCode,
  rates: RateMap,
): ProviderAgg[] {
  const byProvider = new Map<string, Excursion[]>();
  for (const e of validExcursions) {
    const arr = byProvider.get(e.providerId);
    if (arr) arr.push(e);
    else byProvider.set(e.providerId, [e]);
  }
  return providers.map((p) => {
    const list = byProvider.get(p._id) ?? [];
    let revenue = 0;
    let cost = 0;
    let guests = 0;
    const manifestMap = new Map<string, number>();
    for (const e of list) {
      const tt = excursionTotals(e, base, rates);
      revenue += tt.priceBase;
      cost += tt.costBase;
      guests += e.guests || 0;
      const key = e.tripType || '—';
      manifestMap.set(key, (manifestMap.get(key) ?? 0) + 1);
    }
    const profit = revenue - cost;
    const manifests = [...manifestMap.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name, count]) => ({ name, count }));
    return {
      provider: p,
      count: list.length,
      guests,
      revenue,
      cost,
      profit,
      margin: revenue > 0.001 ? (profit / revenue) * 100 : null,
      manifests,
    };
  });
}

export function buildProviderAnalytics(
  validExcursions: Excursion[],
  base: CurrencyCode,
  rates: RateMap,
  today: string,
) {
  let revenue = 0;
  let cost = 0;
  let guests = 0;
  let paidBase = 0;
  let outstandingBase = 0;
  let unpaidCount = 0;
  const demandMap = new Map<string, number>();
  for (const e of validExcursions) {
    const tt = excursionTotals(e, base, rates);
    revenue += tt.priceBase;
    cost += tt.costBase;
    guests += e.guests || 0;
    paidBase += tt.paidBase;
    outstandingBase += tt.remainingBase;
    if (tt.remaining > 0.001) unpaidCount += 1;
    const key = e.tripType || '—';
    demandMap.set(key, (demandMap.get(key) ?? 0) + (e.guests || 0));
  }
  const profit = revenue - cost;
  const demand = [...demandMap.entries()]
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 4);
  const maxDemand = demand.reduce((m, d) => Math.max(m, d.value), 0);
  const upcoming = validExcursions
    .filter((e) => e.tripDate && e.tripDate >= today)
    .sort((a, b) => `${a.tripDate} ${a.tripTime}`.localeCompare(`${b.tripDate} ${b.tripTime}`))
    .slice(0, 3);
  const past = validExcursions.filter((e) => e.tripDate && e.tripDate < today);
  const dueBase = past.reduce((s, e) => s + excursionTotals(e, base, rates).costBase, 0);
  return {
    revenue,
    profit,
    margin: revenue > 0.001 ? (profit / revenue) * 100 : null,
    guests,
    paidBase,
    outstandingBase,
    collection: revenue > 0.001 ? (paidBase / revenue) * 100 : null,
    unpaidCount,
    demand,
    maxDemand,
    upcoming,
    pastCount: past.length,
    dueBase,
  };
}

export function buildTopRevenueId(rows: ProviderAgg[]): string | null {
  let best: { id: string; rev: number } | null = null;
  for (const r of rows) {
    if (r.provider.archived || r.revenue <= 0.001) continue;
    if (!best || r.revenue > best.rev) best = { id: r.provider._id, rev: r.revenue };
  }
  return best?.id ?? null;
}

export type ProviderAnalytics = ReturnType<typeof buildProviderAnalytics>;
