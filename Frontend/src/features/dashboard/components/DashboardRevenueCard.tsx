import { Suspense, lazy } from 'react';
import type { CurrencyCode } from '@/shared/types';
import { useI18n } from '@/shared/hooks/useI18n';
import {
  DASHBOARD_PERIODS,
  type DashboardPeriod,
  type DashboardSummary,
} from '@/features/dashboard/dashboardData';
import { formatMoney } from '@/features/dashboard/dashboardView';
import { Msi } from '@/shared/components/ui';

const DashboardRevenueChart = lazy(
  () => import('@/features/dashboard/components/DashboardRevenueChart'),
);

interface DashboardRevenueCardProps {
  dashboard: DashboardSummary;
  baseCurrency: CurrencyCode;
  period: DashboardPeriod;
  onPeriodChange: (period: DashboardPeriod) => void;
  compactChart: boolean;
}

export function DashboardRevenueCard({
  dashboard,
  baseCurrency,
  period,
  onPeriodChange,
  compactChart,
}: DashboardRevenueCardProps) {
  const { t, dir } = useI18n();
  const fmt = (amount: number | null) =>
    formatMoney(amount, baseCurrency, t('dashboard.console.ratesUnavailable'));
  const periodLabel = (p: DashboardPeriod) => t(`dashboard.console.period.${p.toLowerCase()}`);
  const displayName = (name: string) =>
    name === 'Unspecified' ? t('dashboard.console.unspecified') : name;

  return (
    <div className="dash-revenue-card lg:col-span-8 p-6 bg-surface-container-low shadow-[0_4px_20px_-2px_rgba(9,13,22,0.6)] flex flex-col gap-5 border border-white/5 rounded-2xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-surface-container-high flex items-center justify-center text-secondary border border-white/5">
            <Msi name="query_stats" cls="text-[20px]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-headline-sm text-headline-sm font-semibold text-white">
                {t('dashboard.console.revenueOverview')}
              </h2>
              <span className="px-2 py-0.5 rounded bg-secondary/10 text-secondary font-code-telemetry text-[10px] font-semibold uppercase tracking-wider">
                {t('dashboard.console.selectedRange')}
              </span>
            </div>
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              {t('dashboard.console.revenueSubtitle')}
            </p>
          </div>
        </div>
        <div className="inline-flex p-1 rounded-full bg-surface-container-lowest border border-white/5 font-code-telemetry text-xs">
          {DASHBOARD_PERIODS.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={period === p}
              onClick={() => onPeriodChange(p)}
              className={
                period === p
                  ? 'px-3.5 py-1 rounded-full bg-surface-container-high text-secondary font-semibold shadow-sm border border-secondary/20'
                  : 'px-3 py-1 rounded-full text-on-surface-variant hover:text-white transition-colors'
              }
            >
              {periodLabel(p)}
            </button>
          ))}
        </div>
      </div>

      <div className="dash-stat-strip bg-surface-container border border-white/5">
        <div className="dash-stat-card flex flex-col gap-1 bg-surface-container-low/60 border border-white/5">
          <span className="block font-label-caps text-[10px] uppercase text-on-surface-variant font-semibold tracking-wider">
            {t('dashboard.console.grossBookingValue')}
          </span>
          <span className="font-headline-md text-headline-sm font-bold text-white font-code-telemetry leading-tight">
            {fmt(dashboard.totalRevenue)}
          </span>
          <span className="text-xs font-code-telemetry text-secondary font-medium mt-0.5">
            {dashboard.periodBookings.length} {t('common.bookingsCount')}
          </span>
        </div>
        <div className="dash-stat-card flex flex-col gap-1 bg-surface-container-low/60 border border-white/5">
          <span className="block font-label-caps text-[10px] uppercase text-on-surface-variant font-semibold tracking-wider">
            {t('dashboard.console.collected')}
          </span>
          <span className="font-headline-md text-headline-sm font-bold text-white font-code-telemetry leading-tight">
            {fmt(dashboard.totalPaid)}
          </span>
          <span className="text-xs font-code-telemetry text-on-surface-variant mt-0.5">
            {t('dashboard.console.paymentsReceived')}
          </span>
        </div>
        <div className="dash-stat-card flex flex-col gap-1 bg-surface-container-low/60 border border-white/5">
          <span className="block font-label-caps text-[10px] uppercase text-on-surface-variant font-semibold tracking-wider">
            {t('dashboard.console.outstanding')}
          </span>
          <span className="font-headline-md text-headline-sm font-bold text-white font-code-telemetry leading-tight">
            {fmt(dashboard.outstanding)}
          </span>
          <span className="text-xs font-code-telemetry text-primary font-medium mt-0.5">
            {t('dashboard.console.balanceRemaining')}
          </span>
        </div>
        <div className="dash-stat-card flex flex-col gap-1 bg-surface-container-low/60 border border-white/5">
          <span className="block font-label-caps text-[10px] uppercase text-on-surface-variant font-semibold tracking-wider">
            {t('dashboard.console.activeStays')}
          </span>
          <span className="font-headline-md text-headline-sm font-bold text-white font-code-telemetry leading-tight">
            {dashboard.activeStays}
          </span>
          <span className="text-xs font-code-telemetry text-secondary font-medium mt-0.5">
            {t('dashboard.console.roomsOccupied').replace(
              '{count}',
              String(dashboard.activeRooms),
            )}
          </span>
        </div>
      </div>

      <div className="dash-chart">
        {dashboard.hasUnconvertedCurrency && (
          <p className="dash-chart__notice">{t('dashboard.console.fxNotice')}</p>
        )}
        {dashboard.periodBookings.length === 0 ? (
          <div className="dash-chart__empty">{t('dashboard.console.noBookingsPeriod')}</div>
        ) : (
          <Suspense fallback={<div className="dash-chart__ph" aria-hidden="true" />}>
            <DashboardRevenueChart
              buckets={dashboard.buckets}
              period={period}
              rtl={dir === 'rtl'}
              compact={compactChart}
              currency={baseCurrency}
              t={t}
              fmt={fmt}
            />
          </Suspense>
        )}
      </div>

      <div className="flex flex-col gap-2.5 pt-1">
        <div className="flex items-center justify-between">
          <span className="font-code-telemetry text-xs font-semibold text-white">
            {t('dashboard.console.channelYield')}
          </span>
          <span className="font-label-caps text-[10px] uppercase text-on-surface-variant font-semibold">
            {t('dashboard.console.bookingsInRange').replace(
              '{count}',
              String(dashboard.periodBookings.length),
            )}
          </span>
        </div>
        <div className="dash-channel-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {dashboard.channels.map((channel, index) => {
            const pct = dashboard.periodBookings.length
              ? (channel.count / dashboard.periodBookings.length) * 100
              : 0;
            const colors = [
              { bar: 'bg-secondary', text: 'text-secondary' },
              { bar: 'bg-primary', text: 'text-primary' },
              { bar: 'bg-tertiary-fixed', text: 'text-tertiary-fixed' },
              { bar: 'bg-tertiary', text: 'text-tertiary' },
            ][index % 4];
            return (
              <div
                key={channel.name}
                className="dash-channel-card p-3.5 rounded-xl bg-surface-container border border-white/5 flex flex-col gap-1.5"
              >
                <div className="flex justify-between items-center text-xs">
                  <span className="font-code-telemetry text-white font-medium">
                    {displayName(channel.name)}
                  </span>
                  <span className={`font-code-telemetry ${colors.text} font-bold`}>
                    {pct.toFixed(1)}%
                  </span>
                </div>
                <div className="w-full bg-surface-container-highest rounded-full h-2 overflow-hidden">
                  <div
                    className={`${colors.bar} h-2 rounded-full`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="text-[11px] font-code-telemetry text-on-surface-variant">
                  {channel.count} {t('common.bookingsCount')}
                </span>
              </div>
            );
          })}
          {dashboard.channels.length === 0 && (
            <span className="text-xs text-on-surface-variant">
              {t('dashboard.console.noBookingsPeriod')}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
