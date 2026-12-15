import type { Booking, CurrencyCode, Employee, EmployeeStats, EmployeeStatsRange } from '@/shared/types';
import type { Language } from '@/shared/i18n';
import type { RateMap } from '@/shared/utils/finance/currency';
import { convertAmount } from '@/shared/utils/finance/currency';
import { bookingTotals } from '@/shared/utils/finance/bookingTotals';
import { bookingProfitSplit } from '@/shared/utils/finance/bookingSplit';
import { formatDate, monthLabel } from '@/shared/utils/format';

/**
 * View-model for the EmployeeProfile screen.
 *
 * Pure constants, types and derived-data builders extracted verbatim from
 * `pages/employeeProfile/EmployeeProfilePage.tsx`. React-free so the route page keeps only
 * state/effects/JSX.
 */

export const RANGES: EmployeeStatsRange[] = ['daily', 'weekly', 'monthly', 'yearly'];

export const RANGE_LABEL_KEYS: Record<EmployeeStatsRange, string> = {
  daily: 'employeeProfile.rangeDaily',
  weekly: 'employeeProfile.rangeWeekly',
  monthly: 'employeeProfile.rangeMonthly',
  yearly: 'employeeProfile.rangeYearly',
};

export const AVATAR_TONES = ['p', 's', 't'];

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

export function employeeRef(id: string): string {
  return `ST-${id.slice(-4).toUpperCase()}`;
}

export function chartLabelFor(range: EmployeeStatsRange, key: string, lang: Language): string {
  if (range === 'monthly') return monthLabel(key, lang);
  if (range === 'yearly') return key;
  return formatDate(key);
}

export interface Trajectory {
  line: string;
  area: string;
  last: { x: number; y: number };
}

export function buildTrajectory(values: number[]): Trajectory | null {
  const w = 760;
  const h = 220;
  const top = 24;
  const bottom = 40;
  const n = values.length;
  if (n === 0) return null;
  const min = Math.min(...values, 0);
  const max = Math.max(...values);
  const range = max - min || 1;
  const pts = values.map((v, i) => ({
    x: n > 1 ? 40 + (680 * i) / (n - 1) : w / 2,
    y: top + (h - top - bottom) * (1 - (v - min) / range),
  }));
  const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const last = pts[pts.length - 1];
  const area = `${line} L ${last.x.toFixed(1)} ${h - bottom} L ${pts[0].x.toFixed(1)} ${h - bottom} Z`;
  return { line, area, last };
}

export function buildRevenueBase(
  stats: EmployeeStats | undefined,
  base: CurrencyCode,
  rates: RateMap,
): number {
  let sum = 0;
  for (const [cur, amt] of Object.entries(stats?.revenueByCurrency ?? {})) {
    sum += convertAmount(amt, cur, base, rates) ?? 0;
  }
  return sum;
}

export function buildCollectedBase(
  stats: EmployeeStats | undefined,
  base: CurrencyCode,
  rates: RateMap,
): number {
  let sum = 0;
  for (const [cur, amt] of Object.entries(stats?.paidByCurrency ?? {})) {
    sum += convertAmount(amt, cur, base, rates) ?? 0;
  }
  return sum;
}

export function buildEmployeeBookings(
  bookings: Booking[],
  employee: Employee | undefined,
): Booking[] {
  if (!employee) return [];
  return bookings.filter(
    (b) =>
      b.bookedById === employee._id ||
      b.bookedBy === employee.fullName ||
      b.secondEmployeeId === employee._id ||
      b.secondEmployee === employee.fullName,
  );
}

export function buildProfitBase(
  employeeBookings: Booking[],
  employee: Employee | undefined,
  base: CurrencyCode,
  rates: RateMap,
): number {
  if (!employee) return 0;
  let sum = 0;
  for (const b of employeeBookings) {
    const { profitBase: p } = bookingTotals(b, base, rates);
    const split = bookingProfitSplit(b, p, base, rates);
    const isPrimary = b.bookedById === employee._id || b.bookedBy === employee.fullName;
    const isSecond = b.secondEmployeeId === employee._id || b.secondEmployee === employee.fullName;
    if (isPrimary) sum += split.amount1Base;
    if (isSecond) sum += split.amount2Base;
  }
  return sum;
}

export interface ChartPoint {
  key: string;
  label: string;
  value: number;
}

export function buildChartPoints(
  stats: EmployeeStats | undefined,
  range: EmployeeStatsRange,
  lang: Language,
): ChartPoint[] {
  return (stats?.overTime ?? []).map((p) => ({
    key: p.key,
    label: chartLabelFor(range, p.key, lang),
    value: p.count,
  }));
}

export function buildPeak(chartPoints: ChartPoint[]): ChartPoint | null {
  let best: ChartPoint | null = null;
  for (const p of chartPoints) if (p.value > 0 && (!best || p.value > best.value)) best = p;
  return best;
}

export function buildLabelIndices(chartPoints: ChartPoint[]): number[] {
  const n = chartPoints.length;
  if (n === 0) return [] as number[];
  if (n <= 8) return chartPoints.map((_, i) => i);
  return Array.from({ length: 8 }, (_, k) => Math.round((k * (n - 1)) / 7));
}
