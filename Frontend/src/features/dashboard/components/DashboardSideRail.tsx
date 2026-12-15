import { useI18n } from '@/shared/hooks/useI18n';
import {
  getBookingPaymentState,
  type DashboardPeriod,
  type DashboardSummary,
} from '@/features/dashboard/dashboardData';
import { PAYMENT_STYLES, relativeTime } from '@/features/dashboard/dashboardView';
import { Msi } from '@/shared/components/ui';

interface DashboardSideRailProps {
  dashboard: DashboardSummary;
  period: DashboardPeriod;
}

export function DashboardSideRail({ dashboard, period }: DashboardSideRailProps) {
  const { t } = useI18n();
  const periodLabel = (p: DashboardPeriod) => t(`dashboard.console.period.${p.toLowerCase()}`);
  const displayName = (name: string) =>
    name === 'Unspecified' ? t('dashboard.console.unspecified') : name;

  return (
    <div className="dash-side-rail lg:col-span-4 flex flex-col gap-5">
      <div className="dash-side-card p-5 bg-surface-container-low border border-white/5 shadow-[0_4px_20px_-2px_rgba(9,13,22,0.6)] flex flex-col gap-3.5 rounded-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Msi name="credit_score" cls="text-secondary text-[20px]" />
            <h3 className="font-headline-sm text-sm text-white font-semibold">
              {t('dashboard.console.settlementSummary')}
            </h3>
          </div>
          <span className="font-label-caps text-[10px] uppercase text-secondary font-semibold">
            {t('dashboard.console.periodRecords').replace('{period}', periodLabel(period))}
          </span>
        </div>
        <div className="flex flex-col gap-2">
          <div className="w-full h-2 rounded-full bg-surface-container-highest flex overflow-hidden">
            <div
              className="bg-secondary h-full rounded-l-full"
              style={{
                width: `${
                  dashboard.periodBookings.length
                    ? (dashboard.payments.paid / dashboard.periodBookings.length) * 100
                    : 0
                }%`,
              }}
            />
            <div
              className="bg-primary h-full"
              style={{
                width: `${
                  dashboard.periodBookings.length
                    ? (dashboard.payments.partial / dashboard.periodBookings.length) * 100
                    : 0
                }%`,
              }}
            />
            <div
              className="bg-tertiary-fixed h-full rounded-r-full"
              style={{
                width: `${
                  dashboard.periodBookings.length
                    ? (dashboard.payments.unpaid / dashboard.periodBookings.length) * 100
                    : 0
                }%`,
              }}
            />
          </div>
          <div className="flex flex-col gap-1.5 pt-1 font-code-telemetry text-xs">
            {[
              {
                labelKey: 'dashboard.console.fullyPaid',
                count: dashboard.payments.paid,
                dot: 'bg-secondary',
              },
              {
                labelKey: 'dashboard.console.partiallyPaid',
                count: dashboard.payments.partial,
                dot: 'bg-primary',
              },
              { labelKey: 'table.unpaid', count: dashboard.payments.unpaid, dot: 'bg-tertiary-fixed' },
            ].map((r) => (
              <div key={r.labelKey} className="flex justify-between items-center py-0.5">
                <span className="flex items-center gap-2 text-on-surface">
                  <span className={`w-2 h-2 rounded-full ${r.dot}`} />
                  {t(r.labelKey)}
                </span>
                <span className="text-white font-medium">
                  {r.count} {t('common.bookingsCount')}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="dash-side-card p-5 bg-surface-container-low border border-white/5 shadow-[0_4px_20px_-2px_rgba(9,13,22,0.6)] flex flex-col gap-3.5 rounded-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Msi name="apartment" cls="text-tertiary text-[20px]" />
            <h3 className="font-headline-sm text-sm text-white font-semibold">
              {t('dashboard.console.topProperties')}
            </h3>
          </div>
          <span className="font-label-caps text-[10px] uppercase text-on-surface-variant font-semibold">
            {periodLabel(period)}
          </span>
        </div>
        <div className="flex flex-col gap-3 font-code-telemetry text-xs">
          {dashboard.properties.map((property, i) => {
            const pct = dashboard.periodBookings.length
              ? (property.count / dashboard.periodBookings.length) * 100
              : 0;
            const bars = ['bg-secondary', 'bg-primary', 'bg-tertiary-fixed', 'bg-surface-variant'];
            return (
              <div key={property.name} className="flex flex-col gap-1">
                <div className="flex justify-between items-center">
                  <span className="text-white font-medium truncate">
                    {i + 1}. {displayName(property.name)}
                  </span>
                  <span className="text-secondary font-bold">{pct.toFixed(1)}%</span>
                </div>
                <div className="w-full bg-surface-container-highest rounded-full h-1.5 overflow-hidden">
                  <div
                    className={`${bars[i % bars.length]} h-1.5 rounded-full`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="flex justify-between text-[10px] text-on-surface-variant">
                  <span>
                    {property.count} {t('common.bookingsCount')}
                  </span>
                  <span>
                    {property.rooms} {t('table.rooms')}
                  </span>
                </div>
              </div>
            );
          })}
          {dashboard.properties.length === 0 && (
            <span className="text-xs text-on-surface-variant">
              {t('dashboard.console.noProperties')}
            </span>
          )}
        </div>
      </div>

      <div className="dash-side-card p-5 bg-surface-container-low border border-white/5 shadow-[0_4px_20px_-2px_rgba(9,13,22,0.6)] flex flex-col gap-3 rounded-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Msi name="stream" cls="text-secondary text-[20px]" />
            <h3 className="font-headline-sm text-sm text-white font-semibold">
              {t('dashboard.console.liveFeed')}
            </h3>
          </div>
          <span className="w-2 h-2 rounded-full bg-secondary animate-pulse" />
        </div>
        <div className="flex flex-col gap-2 font-code-telemetry text-xs">
          {dashboard.bookings.slice(0, 3).map((booking) => {
            const paymentStyle = PAYMENT_STYLES[getBookingPaymentState(booking)];
            const bookingRef = booking.bookingNumber || booking._id.slice(-8).toUpperCase();
            return (
              <div
                key={booking._id}
                className="p-2.5 rounded-xl bg-surface-container border border-white/5 flex items-start gap-2.5 hover:bg-surface-container-high transition-colors"
              >
                <span
                  className={`w-2 h-2 rounded-full ${paymentStyle.dot} mt-1.5 flex-shrink-0`}
                />
                <div className="flex flex-col gap-0.5 min-w-0 w-full">
                  <div className="flex items-center justify-between">
                    <span className="text-white font-medium truncate">
                      #{bookingRef} · {booking.clientName}
                    </span>
                    <span className="text-[10px] text-secondary flex-shrink-0">
                      {relativeTime(booking.createdAt, t)}
                    </span>
                  </div>
                  <span className="text-[11px] text-on-surface-variant truncate">
                    {booking.hotelName || t('dashboard.console.unspecifiedProperty')} ·{' '}
                    {t(paymentStyle.labelKey)}
                  </span>
                </div>
              </div>
            );
          })}
          {dashboard.bookings.length === 0 && (
            <span className="text-xs text-on-surface-variant">
              {t('dashboard.console.noActivity')}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
