import { describe, expect, it } from 'vitest';
import type { DashboardBucket, DashboardPeriod } from '../dashboardData';
import {
  MIN_VISIBLE_BUCKETS,
  isCurrentPeriodBucket,
  niceYAxisTicks,
  trimLeadingEmptyBuckets,
} from '../dashboardChart';

function bucket(key: string, bookings: number, revenue = bookings * 100): DashboardBucket {
  return { key, label: key, bookings, revenue };
}

describe('trimLeadingEmptyBuckets', () => {
  it('keeps the bucket list untouched when fewer than three leading buckets are empty', () => {
    const buckets = [bucket('a', 0), bucket('b', 0), bucket('c', 1)];
    expect(trimLeadingEmptyBuckets(buckets)).toBe(buckets);
  });

  it('trims all leading empty buckets but keeps at least six buckets', () => {
    const buckets = Array.from({ length: 12 }, (_, index) =>
      bucket(String(index), index < 9 ? 0 : 1));
    const trimmed = trimLeadingEmptyBuckets(buckets);
    expect(trimmed).toHaveLength(MIN_VISIBLE_BUCKETS);
    expect(trimmed[0].key).toBe('6');
    expect(trimmed.at(-1)?.key).toBe('11');
  });

  it('leaves an all-zero range untouched for the chart empty state', () => {
    const buckets = Array.from({ length: 12 }, (_, index) => bucket(String(index), 0));
    expect(trimLeadingEmptyBuckets(buckets)).toHaveLength(12);
  });
});

describe('isCurrentPeriodBucket', () => {
  const now = new Date(2026, 9, 22, 12);
  it.each<[DashboardPeriod, string, boolean]>([
    ['Daily', '2026-10-22', true],
    ['Daily', '2026-10-21', false],
    ['Weekly', '2026-10-19', true],
    ['Weekly', '2026-10-12', false],
    ['Monthly', '2026-10', true],
    ['Monthly', '2026-09', false],
    ['Annually', '2026', true],
    ['Annually', '2025', false],
  ])('%s bucket %s -> %s', (period, key, expected) => {
    expect(isCurrentPeriodBucket(period, key, now)).toBe(expected);
  });
});

describe('niceYAxisTicks', () => {
  it('rounds a large maximum to clean compact steps', () => {
    const scale = niceYAxisTicks(26000);
    expect(scale.max).toBe(30000);
    expect(scale.ticks).toEqual([0, 10000, 20000, 30000]);
  });

  it('keeps a small maximum readable without decimals', () => {
    const scale = niceYAxisTicks(95);
    expect(scale.max).toBe(100);
    expect(scale.ticks).toEqual([0, 25, 50, 75, 100]);
  });

  it('returns a zero scale for an empty range', () => {
    expect(niceYAxisTicks(0)).toEqual({ max: 0, step: 0, ticks: [0] });
  });
});
