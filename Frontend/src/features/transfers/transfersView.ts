import type {
  Car,
  CurrencyCode,
  Transfer,
  TransferFilters,
  TransferSortKey,
  SortDirection,
} from '@/shared/types';
import type { Language } from '@/shared/i18n';
import type { RateMap } from '@/shared/utils/finance/currency';
import { transferTotals, transferRevenueBase } from '@/shared/utils/finance/transferTotals';
import { fleetTotals } from '@/shared/utils/finance/carTotals';
import { convertAmount } from '@/shared/utils/finance/currency';
import { monthLabel, round2 } from '@/shared/utils/format';

/**
 * View-model for the Transfers screen.
 *
 * Pure constants, types and derived-data builders extracted verbatim from
 * `pages/transfers/TransfersPage.tsx`. React-free so the route page keeps only
 * state/effects/JSX.
 */

export const PAGE_SIZE = 8;
export const TONES = ['p', 's', 't', 'pf'] as const;
export type Tone = (typeof TONES)[number];

export function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function carOf(tr: Transfer, cars: Car[]): Car | undefined {
  return cars.find((c) => c._id === tr.carId);
}

export function resolveDriver(tr: Transfer, cars: Car[]): string {
  return tr.driverName || carOf(tr, cars)?.driverName || '';
}

export type PayStatus = 'paid' | 'partial' | 'unpaid';

export function statusOf(totals: { remaining: number; paidBase: number }): PayStatus {
  if (totals.remaining <= 0.001) return 'paid';
  if (totals.paidBase > 0.001) return 'partial';
  return 'unpaid';
}

export function buildSpark(values: number[], w = 112, h = 24) {
  if (values.length === 0) return { line: '', x: 0, y: 0, w, h };
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const range = max - min || 1;
  const n = values.length;
  const pad = 3;
  const pts = values.map((v, i) => ({
    x: n > 1 ? (w * i) / (n - 1) : w / 2,
    y: pad + (h - pad * 2) * (1 - (v - min) / range),
  }));
  const line = pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ');
  const last = pts[pts.length - 1];
  return { line, x: last.x, y: last.y, w, h };
}

export const EMPTY_FILTERS: TransferFilters = {
  search: '',
  serviceType: '',
  currency: '',
  carId: '',
  driver: '',
  dateFrom: '',
  dateTo: '',
};

export const SORT_OPTIONS: { value: TransferSortKey; labelKey: string }[] = [
  { value: 'createdAt', labelKey: 'filters.sortCreated' },
  { value: 'clientName', labelKey: 'table.client' },
  { value: 'driverName', labelKey: 'table.driver' },
  { value: 'date', labelKey: 'transfer.date' },
  { value: 'priceBase', labelKey: 'transfer.price' },
  { value: 'remainingBase', labelKey: 'table.remaining' },
];

export const STATUS_LABEL_KEY: Record<PayStatus, string> = {
  paid: 'table.paidFull',
  partial: 'table.paidPartial',
  unpaid: 'table.unpaid',
};

export function buildCurrencyOptions(transfers: Transfer[]): string[] {
  return [...new Set(transfers.map((tr) => tr.currency))].sort();
}

export function buildCarOptions(cars: Car[]): { id: string; label: string }[] {
  return cars.map((c) => ({
    id: c._id,
    label: [c.carType, c.plateNumber ?? '', c.driverName ?? ''].filter(Boolean).join(' · '),
  }));
}

export function buildDriverOptions(transfers: Transfer[], cars: Car[]): string[] {
  return [
    ...new Set(
      transfers
        .map((tr) => tr.driverName)
        .concat(cars.map((c) => c.driverName))
        .filter((n): n is string => !!n),
    ),
  ].sort();
}

export function buildFilteredTransfers(
  transfers: Transfer[],
  filters: TransferFilters,
  cars: Car[],
  showArchived: boolean,
): Transfer[] {
  let list = transfers;
  if (!showArchived) list = list.filter((tr) => !tr.archived);
  const q = filters.search.trim().toLowerCase();
  if (q) {
    list = list.filter(
      (tr) =>
        tr.clientName.toLowerCase().includes(q) ||
        (tr.clientPhone ?? '').toLowerCase().includes(q) ||
        (tr.transferNumber ?? '').toLowerCase().includes(q) ||
        tr.from.toLowerCase().includes(q) ||
        tr.to.toLowerCase().includes(q) ||
        tr.carType.toLowerCase().includes(q) ||
        (tr.driverName ?? '').toLowerCase().includes(q) ||
        (tr.driverPhone ?? '').toLowerCase().includes(q) ||
        tr.serviceDescription.toLowerCase().includes(q),
    );
  }
  if (filters.serviceType) list = list.filter((tr) => tr.serviceType === filters.serviceType);
  if (filters.currency) list = list.filter((tr) => tr.currency === filters.currency);
  if (filters.carId) list = list.filter((tr) => tr.carId === filters.carId);
  if (filters.driver) {
    list = list.filter((tr) => {
      const car = cars.find((c) => c._id === tr.carId);
      return (tr.driverName || car?.driverName || '') === filters.driver;
    });
  }
  if (filters.dateFrom) list = list.filter((tr) => tr.date >= filters.dateFrom);
  if (filters.dateTo) list = list.filter((tr) => tr.date <= filters.dateTo);
  return list;
}

export function buildSortedTransfers(
  filtered: Transfer[],
  sortKey: TransferSortKey,
  sortDir: SortDirection,
  base: CurrencyCode,
  rates: RateMap,
): Transfer[] {
  const multiplier = sortDir === 'asc' ? 1 : -1;
  const withTotals = filtered.map((tr) => ({ tr, t: transferTotals(tr, base, rates) }));
  withTotals.sort((a, z) => {
    let cmp = 0;
    switch (sortKey) {
      case 'clientName':
        cmp = a.tr.clientName.localeCompare(z.tr.clientName);
        break;
      case 'driverName':
        cmp = (a.tr.driverName ?? '').localeCompare(z.tr.driverName ?? '');
        break;
      case 'date':
        cmp = a.tr.date.localeCompare(z.tr.date);
        break;
      case 'priceBase':
        cmp = a.t.priceBase - z.t.priceBase;
        break;
      case 'remainingBase':
        cmp = a.t.remainingBase - z.t.remainingBase;
        break;
      default:
        cmp = a.tr.createdAt.localeCompare(z.tr.createdAt);
    }
    return cmp * multiplier;
  });
  return withTotals.map((x) => x.tr);
}

export interface TransferMonthlyBucket {
  key: string;
  label: string;
  total: number;
}

export interface TransferByCarRow {
  name: string;
  value: number;
}

export interface TransferTopDriver {
  name: string;
  trips: number;
  revenue: number;
}

export interface TransferCostRow {
  type: string;
  value: number;
}

export interface TransferAnalytics {
  count: number;
  revenue: number;
  paidBase: number;
  remainingBase: number;
  profit: number;
  costsBase: number;
  collectionRate: number | null;
  vip: number;
  vipShare: number | null;
  regular: number;
  paidCount: number;
  partialCount: number;
  unpaidCount: number;
  totalCars: number;
  activeCars: number;
  archivedCars: number;
  engagedCars: number;
  idleCars: number;
  monthly: TransferMonthlyBucket[];
  trend: { up: boolean; pct: number } | null;
  byCar: TransferByCarRow[];
  topDrivers: TransferTopDriver[];
  costTotal: number;
  costEntries: number;
  costs: TransferCostRow[];
}

export function buildTransferAnalytics(
  transfers: Transfer[],
  cars: Car[],
  base: CurrencyCode,
  rates: RateMap,
  lang: Language,
  t: (key: string) => string,
): TransferAnalytics {
  const active = transfers.filter((tr) => !tr.archived);

  let revenue = 0;
  let paidBase = 0;
  let remainingBase = 0;
  let vip = 0;
  let paidCount = 0;
  let partialCount = 0;
  let unpaidCount = 0;
  const engaged = new Set<string>();

  for (const tr of active) {
    const tot = transferTotals(tr, base, rates);
    revenue += transferRevenueBase(tr, base, rates);
    paidBase += tot.paidBase;
    remainingBase += tot.remainingBase;
    if (tr.serviceType === 'VIP') vip += 1;
    const s = statusOf(tot);
    if (s === 'paid') paidCount += 1;
    else if (s === 'partial') partialCount += 1;
    else unpaidCount += 1;
    if (tr.carId) engaged.add(tr.carId);
  }
  revenue = round2(revenue);
  paidBase = round2(paidBase);
  remainingBase = round2(remainingBase);

  const activeCars = cars.filter((c) => !c.archived);
  const totalCars = cars.length;
  const archivedCars = totalCars - activeCars.length;
  const engagedCars = activeCars.filter((c) => engaged.has(c._id)).length;
  const idleCars = activeCars.length - engagedCars;

  const fleet = fleetTotals(cars, active, base, rates);
  const profit = round2(revenue - fleet.costsBase);
  const collectionRate = revenue > 0.001 ? (paidBase / revenue) * 100 : null;
  const vipShare = active.length > 0 ? (vip / active.length) * 100 : null;

  const now = new Date();
  const monthly: TransferMonthlyBucket[] = [];
  for (let i = 11; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    monthly.push({ key, label: monthLabel(key, lang), total: 0 });
  }
  for (const tr of active) {
    if (!tr.createdAt) continue;
    const cell = monthly.find((b) => b.key === tr.createdAt.slice(0, 7));
    if (cell) cell.total = round2(cell.total + transferRevenueBase(tr, base, rates));
  }
  let trend: { up: boolean; pct: number } | null = null;
  if (monthly.length >= 2) {
    const prev = monthly[monthly.length - 2].total;
    const last = monthly[monthly.length - 1].total;
    if (prev > 0.001) {
      const pct = ((last - prev) / prev) * 100;
      trend = { up: pct >= 0, pct: Math.abs(pct) };
    }
  }

  const byCarMap = new Map<string, number>();
  for (const tr of active) {
    byCarMap.set(tr.carId, (byCarMap.get(tr.carId) ?? 0) + transferRevenueBase(tr, base, rates));
  }
  const byCar = [...byCarMap.entries()]
    .map(([id, value]) => {
      const car = cars.find((c) => c._id === id);
      return {
        name: car ? [car.carType, car.plateNumber].filter(Boolean).join(' · ') : t('transfers.ops.noCar'),
        value: round2(value),
      };
    })
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);

  const driverMap = new Map<string, { trips: number; revenue: number }>();
  for (const tr of active) {
    const name = resolveDriver(tr, cars) || t('transfers.ops.unassigned');
    const cell = driverMap.get(name) ?? { trips: 0, revenue: 0 };
    cell.trips += 1;
    cell.revenue += transferRevenueBase(tr, base, rates);
    driverMap.set(name, cell);
  }
  const topDrivers = [...driverMap.entries()]
    .map(([name, v]) => ({ name, trips: v.trips, revenue: round2(v.revenue) }))
    .sort((a, b) => b.trips - a.trips || b.revenue - a.revenue)
    .slice(0, 4);

  const costTypes = ['fuel', 'wash', 'toll', 'parking', 'maintenance', 'other'] as const;
  const costByType = new Map<string, number>();
  let costTotal = 0;
  let costEntries = 0;
  for (const car of activeCars) {
    for (const cost of car.operationalCosts ?? []) {
      const amount = convertAmount(cost.amount, cost.currency, base, rates) ?? 0;
      costTotal += amount;
      costEntries += 1;
      costByType.set(cost.type, (costByType.get(cost.type) ?? 0) + amount);
    }
  }
  const costs = [
    ...costTypes
      .map((type) => ({ type, value: round2(costByType.get(type) ?? 0) }))
      .filter((c) => c.value > 0.001),
  ].sort((a, b) => b.value - a.value);

  return {
    count: active.length,
    revenue,
    paidBase,
    remainingBase,
    profit,
    costsBase: round2(fleet.costsBase),
    collectionRate,
    vip,
    vipShare,
    regular: active.length - vip,
    paidCount,
    partialCount,
    unpaidCount,
    totalCars,
    activeCars: activeCars.length,
    archivedCars,
    engagedCars,
    idleCars,
    monthly,
    trend,
    byCar,
    topDrivers,
    costTotal: round2(costTotal),
    costEntries,
    costs,
  };
}
