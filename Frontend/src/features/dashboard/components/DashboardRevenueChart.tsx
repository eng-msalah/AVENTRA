import { lazy } from 'react';
import type { DashboardBucket, DashboardPeriod } from '../dashboardData';

const RevenueAreaChart = lazy(() => import('@/shared/components/charts/RevenueAreaChart'));

type Translate = (key: string) => string;
type FormatMoney = (amount: number | null, currency: string) => string;

export default function DashboardRevenueChart({
  buckets,
  period,
  rtl,
  compact,
  currency,
  t,
  fmt,
}: {
  buckets: DashboardBucket[];
  period: DashboardPeriod;
  rtl: boolean;
  compact: boolean;
  currency: string;
  t: Translate;
  fmt: FormatMoney;
}) {
  const data = buckets.map((bucket) => ({
    key: bucket.key,
    label: bucket.label,
    value: bucket.revenue,
    bookings: bucket.bookings,
    raw: bucket,
  }));

  return (
    <RevenueAreaChart
      data={data}
      period={period}
      rtl={rtl}
      compact={compact}
      currency={currency}
      t={t}
      fmt={(amount) => fmt(amount, currency)}
      showBookings
      gradientId="dashboardRevenueFill"
    />
  );
}
