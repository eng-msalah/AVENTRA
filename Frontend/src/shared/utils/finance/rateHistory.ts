import type { RateMap } from '@/shared/utils/finance/currency';

/* ============================================================
   Rate history — a lightweight, real day-by-day record of the
   live exchange rates, persisted in localStorage.

   The spot API (open.er-api.com) only returns the CURRENT rate
   per currency, so this module does two real things and never
   invents numbers:

     1. Samples the live rate map once per calendar day (refreshing
        the current day's entry as fresh rates arrive) so the
        converter can plot a genuine trend that builds over time.
     2. Backfills recent days from the dated currency-api CDN
        (jsDelivr) so the trend chart has real history immediately
        rather than only after a week of local sampling. Live
        samples always take precedence over the backfilled ones.
   ============================================================ */

const KEY = 'silvertours.rateHistory.v1';
const BACKFILL_KEY = 'silvertours.rateHistory.backfill.v1';
const MAX_DAYS = 30;
const HISTORY_API = 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api';

export interface RateDaySample {
  /** Local calendar day, `YYYY-MM-DD`. */
  day: string;
  /** ISO timestamp of the most recent sample recorded for this day. */
  ts: string;
  /** Currency code -> rate relative to the USD pivot. */
  rates: RateMap;
}

/** Local `YYYY-MM-DD` key for a date (defaults to now). */
export function dayKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isSample(value: unknown): value is RateDaySample {
  if (!value || typeof value !== 'object') return false;
  const s = value as RateDaySample;
  return (
    typeof s.day === 'string' &&
    typeof s.ts === 'string' &&
    !!s.rates &&
    typeof s.rates === 'object'
  );
}

export function loadRateHistory(): RateDaySample[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isSample).sort((a, b) => a.day.localeCompare(b.day));
  } catch {
    return [];
  }
}

function sameRates(a: RateMap, b: RateMap): boolean {
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  return ka.every((k) => a[k] === b[k]);
}

function persist(list: RateDaySample[]): RateDaySample[] {
  const trimmed = list.sort((a, b) => a.day.localeCompare(b.day)).slice(-MAX_DAYS);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(trimmed));
  } catch {
    // Storage may be unavailable (private mode / quota); fail silently.
  }
  return trimmed;
}

/**
 * Records (or refreshes) today's rate sample with the latest live rates.
 * Returns the stored, day-sorted history. Writes are skipped when today's
 * stored rates already match, so polling does not thrash localStorage.
 */
export function recordRateSample(rates: RateMap): RateDaySample[] {
  const list = loadRateHistory();
  if (!rates || Object.keys(rates).length === 0) return list;
  const today = dayKey();
  const idx = list.findIndex((s) => s.day === today);
  if (idx >= 0 && sameRates(list[idx].rates, rates)) return list;
  const sample: RateDaySample = { day: today, ts: new Date().toISOString(), rates };
  if (idx >= 0) list[idx] = sample;
  else list.push(sample);
  return persist(list);
}

/** Normalises a currency-api `usd` map (lowercase keys) into a RateMap. */
function toRateMap(usd: Record<string, unknown>): RateMap {
  const rates: RateMap = {};
  for (const [code, value] of Object.entries(usd)) {
    if (typeof value === 'number' && isFinite(value)) rates[code.toUpperCase()] = value;
  }
  return rates;
}

async function fetchSampleForDay(day: string): Promise<RateDaySample | null> {
  try {
    const res = await fetch(`${HISTORY_API}@${day}/v1/currencies/usd.min.json`);
    if (!res.ok) return null;
    const json = (await res.json()) as { date?: string; usd?: Record<string, unknown> };
    if (!json.usd || typeof json.usd !== 'object') return null;
    const rates = toRateMap(json.usd);
    if (Object.keys(rates).length === 0) return null;
    const resolved = typeof json.date === 'string' ? json.date : day;
    return { day: resolved, ts: `${resolved}T00:00:00.000Z`, rates };
  } catch {
    return null;
  }
}

function daysAgoKey(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return dayKey(d);
}

/**
 * Backfills recent days from the dated currency-api CDN so the trend chart
 * renders with real history right away. Runs at most once per day; any
 * existing (live) sample wins over a backfilled day, and missing/failed
 * days are simply skipped — never fabricated.
 */
export async function backfillRateHistory(days = 7): Promise<RateDaySample[]> {
  const existing = loadRateHistory();
  try {
    if (existing.length > 1 && window.localStorage.getItem(BACKFILL_KEY) === dayKey()) {
      return existing;
    }
  } catch {
    // Fall through and attempt the fetch.
  }

  const dates = Array.from({ length: days }, (_, i) => daysAgoKey(i));
  const fetched = (await Promise.all(dates.map(fetchSampleForDay))).filter(
    (s): s is RateDaySample => s !== null,
  );
  if (fetched.length === 0) return existing;

  const byDay = new Map<string, RateDaySample>();
  for (const s of fetched) byDay.set(s.day, s);
  for (const s of existing) byDay.set(s.day, s); // live samples take precedence
  const merged = persist([...byDay.values()]);
  try {
    window.localStorage.setItem(BACKFILL_KEY, dayKey());
  } catch {
    // ignore
  }
  return merged;
}

/** The most recent `days` samples, oldest first. */
export function recentSamples(samples: RateDaySample[], days = 7): RateDaySample[] {
  return samples.slice(-days);
}
