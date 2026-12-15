import type { DashboardBucket, DashboardPeriod } from './dashboardData';

/**
 * Presentation-only helpers for the dashboard revenue chart.
 *
 * Nothing here changes dashboard totals or bucket values: the helpers decide
 * which already-computed buckets are worth drawing and how the y-axis scale is
 * labelled.
 */

export const MIN_VISIBLE_BUCKETS = 6;
export const DEFAULT_Y_TICK_COUNT = 5;

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function mondayOf(date: Date): Date {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return monday;
}

/**
 * Trim leading empty buckets only when there are at least three of them.
 *
 * At least `minVisible` buckets always remain, so a three-month dataset still
 * shows a readable six-month context instead of collapsing to three points.
 * The function never trims a bucket that has bookings, and it never touches
 * the stat-strip totals.
 */
export function trimLeadingEmptyBuckets(
  buckets: DashboardBucket[],
  minVisible = MIN_VISIBLE_BUCKETS,
): DashboardBucket[] {
  const firstPopulated = buckets.findIndex(
    (bucket) => bucket.bookings > 0 || (bucket.revenue ?? 0) > 0,
  );
  if (firstPopulated < 3) return buckets;

  const removable = Math.max(0, buckets.length - Math.max(1, minVisible));
  return buckets.slice(Math.min(firstPopulated, removable));
}

/** Whether the bucket that contains `now` is the last bucket in the range. */
export function isCurrentPeriodBucket(
  period: DashboardPeriod,
  key: string | undefined,
  now = new Date(),
): boolean {
  if (!key) return false;
  if (period === 'Daily') return key === dayKey(now);
  if (period === 'Weekly') return key === dayKey(mondayOf(now));
  if (period === 'Monthly') return key === `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
  return key === String(now.getFullYear());
}

export interface NiceScale {
  max: number;
  step: number;
  ticks: number[];
}

/**
 * Build a zero-based "nice" scale with clean 1/2/2.5/5/10 steps.
 *
 * `tickCount` is the target number of labels; the returned array can contain
 * one extra value because the top of the domain is rounded up to a whole step.
 */
export function niceYAxisTicks(
  maxValue: number,
  tickCount = DEFAULT_Y_TICK_COUNT,
): NiceScale {
  const safeMax = Number.isFinite(maxValue) && maxValue > 0 ? maxValue : 0;
  if (safeMax === 0) return { max: 0, step: 0, ticks: [0] };

  const roughStep = safeMax / Math.max(1, tickCount - 1);
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const fraction = roughStep / magnitude;
  const niceFraction = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 2.5 ? 2.5 : fraction <= 5 ? 5 : 10;
  const step = niceFraction * magnitude;
  const max = Math.ceil(safeMax / step) * step;

  const ticks: number[] = [];
  for (let value = 0; value <= max + step * 1e-9; value += step) {
    ticks.push(Number(value.toFixed(10)));
  }

  return { max, step, ticks };
}
