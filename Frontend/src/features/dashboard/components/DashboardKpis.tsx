import type { CurrencyCode } from '@/shared/types';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatMoney, sparklinePath } from '@/features/dashboard/dashboardView';
import { type DashboardPeriod, type DashboardSummary } from '@/features/dashboard/dashboardData';
import { Msi } from '@/shared/components/ui';

interface DashboardKpisProps {
  dashboard: DashboardSummary;
  baseCurrency: CurrencyCode;
  period: DashboardPeriod;
}

export function DashboardKpis({ dashboard, baseCurrency, period }: DashboardKpisProps) {
  const { t } = useI18n();
  const fmt = (amount: number | null) =>
    formatMoney(amount, baseCurrency, t('dashboard.console.ratesUnavailable'));
  const periodLabel = (p: DashboardPeriod) => t(`dashboard.console.period.${p.toLowerCase()}`);
  const bookingSparkline = sparklinePath(dashboard.buckets.map((bucket) => bucket.bookings));
  const revenueSparkline = sparklinePath(dashboard.buckets.map((bucket) => bucket.revenue ?? 0));

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 mb-6">
      <div className="p-5 rounded-2xl bg-surface-container-low border border-white/5 shadow-[0_4px_20px_-2px_rgba(9,13,22,0.6)] flex flex-col justify-between h-[188px]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-surface-container-highest flex items-center justify-center text-secondary shadow-sm">
              <Msi name="domain" cls="text-[18px]" />
            </div>
            <span className="font-code-telemetry text-xs font-medium text-white">
              {t('dashboard.console.periodBookings').replace('{period}', periodLabel(period))}
            </span>
          </div>
          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-secondary/10 text-[11px] font-code-telemetry text-secondary font-semibold">
            {t('dashboard.console.records').replace(
              '{count}',
              String(dashboard.periodBookings.length),
            )}
          </span>
        </div>
        <div className="flex items-baseline justify-between my-auto">
          <span className="font-headline-lg text-headline-lg font-bold font-code-telemetry text-white tracking-tight leading-none">
            {dashboard.periodBookings.length}
          </span>
          <span className="font-label-caps text-[10px] uppercase text-on-surface-variant tracking-wider font-semibold">
            {dashboard.periodBookings.reduce(
              (sum, booking) => sum + (Number(booking.rooms) || 0),
              0,
            )}{' '}
            {t('dashboard.console.roomsBooked')}
          </span>
        </div>
        <div className="w-full">
          <svg
            className="w-full h-6 overflow-visible"
            preserveAspectRatio="none"
            viewBox="0 0 160 28"
          >
            <defs>
              <linearGradient id="sparkline-cyan" x1="0%" x2="0%" y1="0%" y2="100%">
                <stop offset="0%" stopColor="#4fdbc8" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#4fdbc8" stopOpacity="0.0" />
              </linearGradient>
            </defs>
            <path d={bookingSparkline.area} fill="url(#sparkline-cyan)" />
            <path
              d={bookingSparkline.line}
              fill="none"
              stroke="#4fdbc8"
              strokeLinecap="round"
              strokeWidth="2"
            />
            <circle cx="160" cy={bookingSparkline.lastY} fill="#4fdbc8" r="3" />
          </svg>
        </div>
        <div className="flex items-center justify-between pt-1 text-[11px] font-code-telemetry text-on-surface-variant border-t border-white/5">
          <span>
            {t('dashboard.console.periodView').replace('{period}', periodLabel(period))}
          </span>
          <span className="text-secondary font-medium">
            {t('dashboard.console.syncedFromBackend')}
          </span>
        </div>
      </div>

      <div className="p-5 rounded-2xl bg-surface-container-low border border-white/5 shadow-[0_4px_20px_-2px_rgba(9,13,22,0.6)] flex flex-col justify-between h-[188px]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-surface-container-highest flex items-center justify-center text-primary shadow-sm">
              <Msi name="account_balance_wallet" cls="text-[18px]" />
            </div>
            <span className="font-code-telemetry text-xs font-medium text-white">
              {t('dashboard.console.grossRevenue')}
            </span>
          </div>
          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-secondary/10 text-[11px] font-code-telemetry text-secondary font-semibold">
            {baseCurrency}
          </span>
        </div>
        <div className="flex flex-col my-auto">
          <span className="font-headline-lg text-headline-lg font-bold font-code-telemetry text-white tracking-tight leading-none">
            {fmt(dashboard.totalRevenue)}
          </span>
          <span className="font-code-telemetry text-[11px] text-on-surface-variant mt-1">
            {t('dashboard.console.collectedInline').replace('{amount}', fmt(dashboard.totalPaid))}
          </span>
        </div>
        <div className="w-full">
          <svg
            className="w-full h-6 overflow-visible"
            preserveAspectRatio="none"
            viewBox="0 0 160 28"
          >
            <defs>
              <linearGradient id="sparkline-blue" x1="0%" x2="0%" y1="0%" y2="100%">
                <stop offset="0%" stopColor="#93ccff" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#93ccff" stopOpacity="0.0" />
              </linearGradient>
            </defs>
            <path d={revenueSparkline.area} fill="url(#sparkline-blue)" />
            <path
              d={revenueSparkline.line}
              fill="none"
              stroke="#93ccff"
              strokeLinecap="round"
              strokeWidth="2"
            />
            <circle cx="160" cy={revenueSparkline.lastY} fill="#93ccff" r="3" />
          </svg>
        </div>
        <div className="flex items-center justify-between pt-1 text-[11px] font-code-telemetry text-on-surface-variant border-t border-white/5">
          <span>
            {t('dashboard.console.periodRevenue').replace('{period}', periodLabel(period))}
          </span>
          <span className="text-primary font-medium">
            {dashboard.periodBookings.length} {t('common.bookingsCount')}
          </span>
        </div>
      </div>

      <div className="p-5 rounded-2xl bg-surface-container-low border border-white/5 shadow-[0_4px_20px_-2px_rgba(9,13,22,0.6)] flex flex-col justify-between h-[188px]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-surface-container-highest flex items-center justify-center text-secondary shadow-sm">
              <Msi name="speed" cls="text-[18px]" />
            </div>
            <span className="font-code-telemetry text-xs font-medium text-white">
              {t('dashboard.console.activeStays')}
            </span>
          </div>
          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-secondary/10 text-[11px] font-code-telemetry text-secondary font-semibold">
            {t('dashboard.console.today')}
          </span>
        </div>
        <div className="flex items-center justify-between my-auto">
          <div className="flex flex-col">
            <span className="font-headline-lg text-headline-lg font-bold font-code-telemetry text-white tracking-tight leading-none">
              {dashboard.activeStays}
            </span>
            <span className="font-code-telemetry text-[11px] text-secondary font-medium mt-1">
              {t('dashboard.console.roomsInStay').replace(
                '{count}',
                String(dashboard.activeRooms),
              )}
            </span>
          </div>
          <div className="flex flex-col items-end gap-1 font-code-telemetry text-xs text-on-surface-variant">
            <span>{t('dashboard.console.checkInOut')}</span>
            <span className="text-white font-semibold">
              {t('dashboard.console.liveBookingData')}
            </span>
          </div>
        </div>
        <div className="flex items-center justify-between pt-1 text-[11px] font-code-telemetry text-on-surface-variant border-t border-white/5">
          <span>{t('dashboard.console.notCancelled')}</span>
          <span className="text-white font-medium">{t('dashboard.console.currentStays')}</span>
        </div>
      </div>

      <div className="p-5 rounded-2xl bg-surface-container-low border border-white/5 shadow-[0_4px_20px_-2px_rgba(9,13,22,0.6)] flex flex-col justify-between h-[188px]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-surface-container-highest flex items-center justify-center text-tertiary-fixed shadow-sm">
              <Msi name="hourglass_top" cls="text-[18px]" />
            </div>
            <span className="font-code-telemetry text-xs font-medium text-white">
              {t('dashboard.console.pendingSettlement')}
            </span>
          </div>
          <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-tertiary-fixed/10 text-[11px] font-code-telemetry text-tertiary-fixed font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-tertiary-fixed animate-ping" />
            {t('dashboard.console.live')}
          </span>
        </div>
        <div className="flex flex-col my-auto">
          <span className="font-headline-lg text-headline-lg font-bold font-code-telemetry text-tertiary-fixed tracking-tight leading-none">
            {fmt(dashboard.outstanding)}
          </span>
          <span className="font-body-sm text-[11px] text-on-surface-variant mt-1">
            {t('dashboard.console.balanceDue').replace(
              '{count}',
              String(dashboard.payments.partial + dashboard.payments.unpaid),
            )}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5 pt-1 font-code-telemetry text-[10px] border-t border-white/5">
          <div className="px-2 py-0.5 rounded bg-surface-container-highest text-secondary text-center font-medium">
            {t('dashboard.console.paidCount').replace('{count}', String(dashboard.payments.paid))}
          </div>
          <div className="px-2 py-0.5 rounded bg-surface-container-highest text-primary text-center font-medium">
            {t('dashboard.console.partialCount').replace(
              '{count}',
              String(dashboard.payments.partial),
            )}
          </div>
          <div className="px-2 py-0.5 rounded bg-surface-container-highest text-tertiary text-center font-medium">
            {t('dashboard.console.unpaidCount').replace(
              '{count}',
              String(dashboard.payments.unpaid),
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
