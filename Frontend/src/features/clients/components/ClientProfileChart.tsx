import { lazy } from 'react';
import type { MonthlyBucket } from '../clientProfileView';

const RevenueAreaChart = lazy(() => import('@/shared/components/charts/RevenueAreaChart'));

type Translate = (key: string) => string;
type FormatMoney = (amount: number, currency: string) => string;

export default function ClientProfileChart({
  monthly,
  t,
  fmt,
  currency,
  rtl,
  compact,
  showCurrentPeriod = false,
}: {
  monthly: MonthlyBucket[];
  t: Translate;
  fmt: FormatMoney;
  currency: string;
  rtl?: boolean;
  compact?: boolean;
  showCurrentPeriod?: boolean;
}) {
  const data = monthly.map((bucket) => ({
    key: bucket.key,
    label: bucket.label,
    value: bucket.value,
    bookings: bucket.value > 0 ? 1 : 0,
  }));

  return (
    <RevenueAreaChart
      data={data}
      rtl={rtl}
      compact={compact}
      currency={currency}
      t={t}
      fmt={(amount) => fmt(amount ?? 0, currency)}
      showBookings={false}
      gradientId="clientSpendGradient"
      strokeColor="#93ccff"
      fillColor="#3198dc"
      currentColor="#4fdbc8"
      showCurrentPeriod={showCurrentPeriod}
      emptyLabel={t('dashboard.noDataYet')}
    />
  );
}
