import type { Booking, CurrencyCode, Employee } from '@/shared/types';
import type { RateMap } from '@/shared/utils/finance/currency';
import { bookingTotals } from '@/shared/utils/finance/bookingTotals';
import { bookingProfitSplit } from '@/shared/utils/finance/bookingSplit';

/**
 * View-model for the Employees screen.
 *
 * Pure constants, types and derived-data builders extracted verbatim from
 * `pages/employees/EmployeesPage.tsx`. React-free so the route page keeps only
 * state/effects/JSX.
 */

export const PAGE_SIZE = 6;
export const AVATAR_TONES = ['p', 's', 't', 'pf'];

export function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function employeeRef(id: string): string {
  return `ST-${id.slice(-4).toUpperCase()}`;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function lastMonthKeys(n: number): string[] {
  const out: string[] = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return out;
}

export function shortMonth(key: string, lang: string): string {
  const d = new Date(`${key}-01T00:00:00`);
  if (isNaN(d.getTime())) return key;
  return d.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { month: 'short' });
}

export function buildChart(values: number[]) {
  const w = 360;
  const h = 80;
  const top = 8;
  const bottom = 8;
  const min = Math.min(...values, 0);
  const max = Math.max(...values);
  const range = max - min || 1;
  const n = values.length;
  const pts = values.map((v, i) => ({
    x: n > 1 ? (w * i) / (n - 1) : w / 2,
    y: top + (h - top - bottom) * (1 - (v - min) / range),
  }));
  const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const area = `${line} L ${w},${h} L 0,${h} Z`;
  return { line, area, last: pts[pts.length - 1], w, h };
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

/* ── Aggregation ────────────────────────────────────────────────── */
export interface EmpAgg {
  employee: Employee;
  bookingsCount: number;
  primaryCount: number;
  profitUSD: number;
  profitEGP: number;
  shareBase: number;
  months: { key: string; value: number }[];
  recent: Booking[];
}

export type FilterKey = 'all' | 'active' | 'archived';
export type SortKey = 'profit' | 'bookings' | 'seniority' | 'name';

export function buildEmployeeAggs(
  employees: Employee[],
  bookings: Booking[],
  base: CurrencyCode,
  rates: RateMap,
  monthKeys: string[],
): EmpAgg[] {
  return employees.map((employee) => {
    const monthMap = new Map<string, number>(monthKeys.map((k) => [k, 0]));
    const linked: Booking[] = [];
    let bookingsCount = 0;
    let primaryCount = 0;
    let profitUSD = 0;
    let profitEGP = 0;
    let shareBase = 0;

    for (const b of bookings) {
      const isPrimary =
        b.bookedById === employee._id ||
        (!!b.bookedBy && b.bookedBy === employee.fullName);
      const isSecond =
        b.secondEmployeeId === employee._id ||
        (!!b.secondEmployee && b.secondEmployee === employee.fullName);
      if (!isPrimary && !isSecond) continue;
      bookingsCount += 1;
      if (isPrimary) primaryCount += 1;
      const { profitBase } = bookingTotals(b, base, rates);
      const split = bookingProfitSplit(b, profitBase, base, rates);
      let share = 0;
      if (isPrimary) {
        profitEGP += split.amount1EGP ?? 0;
        profitUSD += split.amount1USD ?? 0;
        share += split.amount1Base;
      }
      if (isSecond) {
        profitEGP += split.amount2EGP ?? 0;
        profitUSD += split.amount2USD ?? 0;
        share += split.amount2Base;
      }
      shareBase += share;
      linked.push(b);
      const key = (b.createdAt || b.checkIn || '').slice(0, 7);
      if (monthMap.has(key)) monthMap.set(key, (monthMap.get(key) ?? 0) + share);
    }

    linked.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

    return {
      employee,
      bookingsCount,
      primaryCount,
      profitUSD,
      profitEGP,
      shareBase,
      months: monthKeys.map((key) => ({ key, value: monthMap.get(key) ?? 0 })),
      recent: linked.slice(0, 3),
    };
  });
}

export function buildTopPerformer(aggs: EmpAgg[]): EmpAgg | null {
  let best: EmpAgg | null = null;
  for (const a of aggs) {
    if (a.employee.archived) continue;
    if (a.bookingsCount === 0) continue;
    if (!best || a.shareBase > best.shareBase) best = a;
  }
  return best;
}

export function buildRoleOptions(employees: Employee[]): string[] {
  const set = new Set<string>();
  for (const e of employees) if (e.position) set.add(e.position);
  return [...set].sort((a, b) => a.localeCompare(b));
}

export function buildFilteredAggs(
  aggs: EmpAgg[],
  filter: FilterKey,
  roleFilter: string,
  search: string,
): EmpAgg[] {
  let list = aggs;
  if (filter === 'active') list = list.filter((a) => !a.employee.archived);
  else if (filter === 'archived') list = list.filter((a) => a.employee.archived);
  if (roleFilter !== 'all') list = list.filter((a) => a.employee.position === roleFilter);
  const q = search.trim().toLowerCase();
  if (q) {
    list = list.filter((a) =>
      [
        a.employee.fullName,
        a.employee.position ?? '',
        a.employee.phone ?? '',
        a.employee.email ?? '',
        employeeRef(a.employee._id),
      ]
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }
  return list;
}

export function buildSortedAggs(filtered: EmpAgg[], sort: SortKey): EmpAgg[] {
  const arr = [...filtered];
  arr.sort((a, b) => {
    switch (sort) {
      case 'bookings':
        return b.bookingsCount - a.bookingsCount;
      case 'name':
        return a.employee.fullName.localeCompare(b.employee.fullName);
      case 'seniority':
        return (a.employee.createdAt || '').localeCompare(b.employee.createdAt || '');
      case 'profit':
      default:
        return b.shareBase - a.shareBase;
    }
  });
  return arr;
}

export function buildPeak(selected: EmpAgg | null): { key: string; value: number } | null {
  if (!selected) return null;
  let best = selected.months[0];
  for (const m of selected.months) if (m.value > best.value) best = m;
  return best && best.value > 0 ? best : null;
}
