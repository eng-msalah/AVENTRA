import type { Currency, CurrencyCode } from '@/shared/types';
import { convertAmount, hasRate, type RateMap } from '@/shared/utils/finance/currency';
import { formatNumber } from '@/shared/utils/format';
import { STALE_AFTER_MS } from '@/features/exchangeRates/exchangeRatesSlice';
import { dayKey, recentSamples, type RateDaySample } from '@/shared/utils/finance/rateHistory';

/**
 * View-model for the currency Converter screen.
 *
 * Pure constants, helpers and derived-data builders extracted verbatim from
 * `pages/converter/ConverterPage.tsx`. React-free so the route page keeps only
 * state/effects/JSX.
 */

/* ── Small helpers ──────────────────────────────────────────────── */
export const PRESETS = [100, 500, 1000, 5000, 10000, 50000];
export const POPULAR: CurrencyCode[] = ['USD', 'EUR', 'GBP', 'SAR', 'AED', 'KWD', 'EGP'];
export const MATRIX_LIMIT = 6;

export function smartRateText(rate: number): string {
  if (rate >= 100) return formatNumber(rate, 2);
  if (rate >= 1) return formatNumber(rate, 3);
  if (rate >= 0.01) return formatNumber(rate, 4);
  return formatNumber(rate, 6);
}

export function weekdayLabel(day: string, lang: string): string {
  const d = new Date(`${day}T00:00:00`);
  if (isNaN(d.getTime())) return day;
  return d.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { weekday: 'short' });
}

/** Builds a line + area path plus the last point for a small SVG trend. */
export function sparkline(values: number[]): { line: string; area: string; lastX: number; lastY: number } {
  const w = 900;
  const h = 60;
  const pad = 6;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const n = values.length;
  const pts = values.map((v, i) => ({
    x: n > 1 ? (w * i) / (n - 1) : w / 2,
    y: pad + (h - 2 * pad) * (1 - (v - min) / range),
  }));
  const line = pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ');
  const last = pts[pts.length - 1];
  return { line, area: `${line} L${w},${h} L0,${h} Z`, lastX: last.x, lastY: last.y };
}

export function currencyName(c: Currency | undefined, lang: string): string {
  if (!c) return '';
  return lang === 'ar' && c.nameAr ? c.nameAr : c.name;
}

/** Turns an ISO timestamp into a short "5m / 3h / 2d ago" fragment. */
export function agoText(iso: string | null | undefined, t: (k: string) => string): string {
  if (!iso) return t('converter.ops.ago.none');
  const ms = Date.now() - Date.parse(iso);
  if (!isFinite(ms) || ms < 0) return t('converter.ops.ago.now');
  const mins = Math.floor(ms / 60_000);
  if (mins < 1) return t('converter.ops.ago.now');
  if (mins < 60) return t('converter.ops.ago.m').replace('{n}', String(mins));
  const hours = Math.floor(mins / 60);
  if (hours < 24) return t('converter.ops.ago.h').replace('{n}', String(hours));
  const days = Math.floor(hours / 24);
  return t('converter.ops.ago.d').replace('{n}', String(days));
}

export function isStale(lastFetchedAt: string | null | undefined): boolean {
  if (!lastFetchedAt) return false;
  return Date.now() - Date.parse(lastFetchedAt) > STALE_AFTER_MS;
}

export function buildMatrixCodes(
  from: CurrencyCode,
  to: CurrencyCode,
  rates: RateMap,
): CurrencyCode[] {
  const ok = (c: CurrencyCode) => c !== from && hasRate(c, rates);
  const list = POPULAR.filter(ok);
  if (to !== from && hasRate(to, rates)) {
    return [to, ...list.filter((c) => c !== to)].slice(0, MATRIX_LIMIT);
  }
  return list.slice(0, MATRIX_LIMIT);
}

export interface TrendPoint {
  day: string;
  value: number;
}

// Real 7-day trend for the selected pair, derived from the sampled history.
export function buildTrend(
  history: RateDaySample[],
  from: CurrencyCode,
  to: CurrencyCode,
): TrendPoint[] {
  return recentSamples(history, 7)
    .map((s) => ({ day: s.day, value: convertAmount(1, from, to, s.rates) }))
    .filter((p): p is { day: string; value: number } => p.value !== null && isFinite(p.value));
}

export function buildVolVariance(trend: TrendPoint[]): number | null {
  if (trend.length < 2) return null;
  const first = trend[0].value;
  const last = trend[trend.length - 1].value;
  if (first === 0) return null;
  return ((last - first) / first) * 100;
}

export function buildVolSpark(
  trend: TrendPoint[],
): { line: string; area: string; lastX: number; lastY: number } | null {
  return trend.length >= 2 ? sparkline(trend.map((p) => p.value)) : null;
}

export interface VolFootPoint {
  day: string;
  label: string;
  value: number;
}

export function buildVolFoot(
  trend: TrendPoint[],
  t: (k: string) => string,
  lang: string,
): VolFootPoint[] {
  const n = trend.length;
  if (n < 2) return [];
  const idxs = n <= 2 ? [0, n - 1] : [0, Math.floor((n - 1) / 2), n - 1];
  const today = dayKey();
  return idxs.map((i) => {
    const p = trend[i];
    return {
      day: p.day,
      label: p.day === today ? t('converter.ops.vol.today') : weekdayLabel(p.day, lang),
      value: p.value,
    };
  });
}
