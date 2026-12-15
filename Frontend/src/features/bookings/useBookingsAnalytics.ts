import { useMemo } from 'react';
import type { Booking, CurrencyCode, StayStatus } from '@/shared/types';
import type { RateMap } from '@/shared/utils/finance/currency';
import { bookingTotals } from '@/shared/utils/finance/bookingTotals';
import { monthLabel, round2 } from '@/shared/utils/format';
import { useI18n } from '@/shared/hooks/useI18n';

/**
 * FRONTEND-001: shared analytics derived from the full bookings collection.
 *
 * Extracted verbatim from `pages/bookings/BookingsPage.tsx`. Pure derivation over the
 * full (unfiltered) list — the page renders it, the hero/analytics presenters
 * receive the returned object as a prop.
 */
export function useBookingsAnalytics(bookings: Booking[], base: CurrencyCode, rates: RateMap) {
  const { t, lang } = useI18n();

  const totals = useMemo(() => {
    let revenue = 0;
    let costs = 0;
    let paid = 0;
    let outstanding = 0;
    for (const booking of bookings) {
      const tt = bookingTotals(booking, base, rates);
      revenue += tt.totalBase;
      costs += tt.costBase;
      paid += tt.paidBase;
      outstanding += tt.remainingBase;
    }
    return { revenue: round2(revenue), costs: round2(costs), paid: round2(paid), outstanding: round2(outstanding) };
  }, [bookings, base, rates]);

  const profit = round2(totals.revenue - totals.costs);
  const margin = totals.revenue > 0.001 ? (profit / totals.revenue) * 100 : null;
  const outstandingShare = totals.revenue > 0.001 ? (totals.outstanding / totals.revenue) * 100 : null;
  const settledShare = totals.revenue > 0.001 ? (totals.paid / totals.revenue) * 100 : null;

  const statusCounts = useMemo(() => {
    let paid = 0;
    let partial = 0;
    let unpaid = 0;
    for (const booking of bookings) {
      const tt = bookingTotals(booking, base, rates);
      if (booking.amountPaid <= 0.001) unpaid += 1;
      else if (tt.remaining <= 0.001) paid += 1;
      else partial += 1;
    }
    return { paid, partial, unpaid };
  }, [bookings, base, rates]);

  const monthly = useMemo(() => {
    const now = new Date();
    const buckets: { key: string; label: string; total: number }[] = [];
    for (let i = 11; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      buckets.push({ key, label: monthLabel(key, lang), total: 0 });
    }
    for (const booking of bookings) {
      if (!booking.createdAt) continue;
      const cell = buckets.find((x) => x.key === booking.createdAt.slice(0, 7));
      if (!cell) continue;
      cell.total = round2(cell.total + bookingTotals(booking, base, rates).totalBase);
    }
    return buckets;
  }, [bookings, base, rates, lang]);

  const trend = useMemo(() => {
    if (monthly.length < 2) return null;
    const prev = monthly[monthly.length - 2].total;
    const last = monthly[monthly.length - 1].total;
    if (prev <= 0) return null;
    const pct = ((last - prev) / prev) * 100;
    return { up: pct >= 0, pct: Math.abs(pct) };
  }, [monthly]);

  const byHotel = useMemo(() => {
    const map = new Map<string, number>();
    for (const booking of bookings) {
      map.set(booking.hotelName, (map.get(booking.hotelName) ?? 0) + bookingTotals(booking, base, rates).totalBase);
    }
    return [...map.entries()]
      .map(([name, value]) => ({ name, value: round2(value) }))
      .sort((a, z) => z.value - a.value)
      .slice(0, 6)
      .filter((r) => r.value > 0);
  }, [bookings, base, rates]);

  const bySource = useMemo(() => {
    const map = new Map<string, number>();
    for (const booking of bookings) {
      const source = booking.bookingSource?.trim() || t('booking.sourceNotSpecified');
      map.set(source, (map.get(source) ?? 0) + bookingTotals(booking, base, rates).totalBase);
    }
    return [...map.entries()]
      .map(([name, value]) => ({ name, value: round2(value) }))
      .sort((a, z) => z.value - a.value)
      .slice(0, 6)
      .filter((r) => r.value > 0);
  }, [bookings, base, rates, t]);

  const byStay = useMemo(() => {
    const counter: Record<StayStatus, number> = { Scheduled: 0, 'Checked In': 0, Cancelled: 0, 'No Show': 0 };
    for (const booking of bookings) {
      counter[booking.stayStatus ?? 'Scheduled'] += 1;
    }
    return (Object.keys(counter) as StayStatus[]).map((s) => ({ name: s, value: counter[s] }));
  }, [bookings]);

  const activeProperties = useMemo(() => new Set(bookings.map((b) => b.hotelName).filter(Boolean)).size, [bookings]);
  const pipelineFeeds = useMemo(() => new Set(bookings.map((b) => b.bookingSource?.trim()).filter(Boolean)).size, [bookings]);
  const paxTotal = useMemo(() => bookings.reduce((s, b) => s + (b.guests || 0), 0), [bookings]);

  const topSource = bySource[0] ?? null;
  const topSourceShare = topSource && totals.revenue > 0.001 ? (topSource.value / totals.revenue) * 100 : 0;

  return {
    totals,
    profit,
    margin,
    outstandingShare,
    settledShare,
    statusCounts,
    monthly,
    trend,
    byHotel,
    bySource,
    topSourceShare,
    byStay,
    activeProperties,
    pipelineFeeds,
    paxTotal,
  };
}

export type BookingsAnalyticsValue = ReturnType<typeof useBookingsAnalytics>;
