import { useMemo, useState } from 'react';
import type { Currency, CurrencyCode } from '@/shared/types';
import type { BookingsAnalyticsValue } from '@/features/bookings/useBookingsAnalytics';
import {
  ALLOC_MONEY_COLORS,
  ALLOC_STATUS_COLORS,
  ALLOC_STAY_COLORS,
  STAY_LABELS,
  percentOf,
  type AnalyticsRow,
} from '@/features/bookings/bookingsView';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatMoney, formatNumber } from '@/shared/utils/format';
import { Msi } from '@/shared/components/ui/Msi';

/**
 * FRONTEND-001: the analytics overview section (telemetry tabs, mini stats,
 * allocation bar and the four sub-analytics cards). Extracted verbatim from
 * `pages/bookings/BookingsPage.tsx`; the active tab and its derived allocation rows are
 * local state now.
 */
export function BookingsAnalytics({
  analytics,
  bookingCount,
  base,
  currencies,
}: {
  analytics: BookingsAnalyticsValue;
  bookingCount: number;
  base: CurrencyCode;
  currencies: Currency[];
}) {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<'hotel' | 'source' | 'status' | 'stay'>('hotel');

  /* Consolidated allocation segments for the active tab. */
  const allocSegments = useMemo<{ name: string; value: number; color: string }[]>(() => {
    const moneyRows = (rows: AnalyticsRow[]): { name: string; value: number; color: string }[] =>
      rows.slice(0, 5).map((r, i) => ({ name: r.name, value: r.value, color: ALLOC_MONEY_COLORS[i % ALLOC_MONEY_COLORS.length] }));
    switch (activeTab) {
      case 'source':
        return moneyRows(analytics.bySource);
      case 'status':
        return [
          { name: t('bookings.stats.fullyPaid'), value: analytics.totals.paid, color: ALLOC_STATUS_COLORS[0] },
          { name: t('bookings.outstandingBalance'), value: analytics.totals.outstanding, color: ALLOC_STATUS_COLORS[1] },
        ].filter((r) => r.value > 0.001);
      case 'stay': {
        const rows: AnalyticsRow[] = analytics.byStay
          .filter((r) => r.value > 0)
          .map((r) => ({ name: t(STAY_LABELS[r.name]), value: r.value }));
        return rows.slice(0, 3).map((r, i) => ({ name: r.name, value: r.value, color: ALLOC_STAY_COLORS[i % ALLOC_STAY_COLORS.length] }));
      }
      default:
        return moneyRows(analytics.byHotel);
    }
  }, [activeTab, analytics, t]);

  const allocTotal = useMemo(() => allocSegments.reduce((s, r) => s + r.value, 0), [allocSegments]);

  const channelRows = useMemo(() => {
    const total = analytics.bySource.reduce((s, r) => s + r.value, 0);
    return analytics.bySource.slice(0, 5).map((r, i) => ({
      name: r.name,
      value: r.value,
      pct: total > 0.001 ? (r.value / total) * 100 : 0,
      color: ALLOC_MONEY_COLORS[i % ALLOC_MONEY_COLORS.length],
    }));
  }, [analytics.bySource]);

  const lifecycle = useMemo(() => {
    const total = bookingCount || 1;
    const scheduled = analytics.byStay.find((r) => r.name === 'Scheduled')?.value ?? 0;
    const checkedIn = analytics.byStay.find((r) => r.name === 'Checked In')?.value ?? 0;
    const cancelled = analytics.byStay.find((r) => r.name === 'Cancelled')?.value ?? 0;
    return { scheduled, checkedIn, cancelled, total };
  }, [analytics.byStay, bookingCount]);

  return (
    <section className="bkd-an" aria-label={t('bookings.analyticsTitle')}>
      <div className="bkd-an__head">
        <div>
          <div className="bkd-an__title-row">
            <Msi name="analytics" size={20} />
            <h2 className="bkd-an__title">{t('bookings.analyticsTitle')}</h2>
            <span className="bkd-an__badge">{t('bookings.liveTelemetry')}</span>
          </div>
          <p className="bkd-an__sub">{t('bookings.analyticsSubtitle')}</p>
        </div>
        <div className="bkd-an__tabs" role="tablist" aria-label={t('bookings.analyticsTitle')}>
          {(
            [
              { key: 'hotel', labelKey: 'bookings.stats.byHotel', icon: 'domain' },
              { key: 'source', labelKey: 'bookings.stats.bySource', icon: 'hub' },
              { key: 'status', labelKey: 'bookings.stats.byStatus', icon: 'payments' },
              { key: 'stay', labelKey: 'bookings.stats.byStayStatus', icon: 'hotel' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.key}
              className={`bkd-an__tab ${activeTab === tab.key ? 'bkd-an__tab--on' : ''}`}
              onClick={() => setActiveTab(tab.key)}
            >
              <Msi name={tab.icon} size={12} />
              {t(tab.labelKey)}
            </button>
          ))}
        </div>
      </div>

      {/* Mini telemetry stats */}
      <div className="bkd-mini">
        <div className="bkd-mini__card">
          <span className="bkd-mini__label">{t('bookings.totalHotelRevenue')}</span>
          <div className="bkd-mini__value-row">
            <span className="bkd-mini__value" dir="ltr">{formatMoney(analytics.totals.revenue, base, currencies)}</span>
            <span className="bkd-mini__tag">{t('bookings.mtd')}</span>
          </div>
          <span className="bkd-mini__foot bkd-mini__foot--p">
            <span className="bkd-mini__dot bkd-mini__dot--p" />
            {t('bookings.activeProperties').replace('{count}', formatNumber(analytics.activeProperties, 0))}
          </span>
        </div>
        <div className="bkd-mini__card">
          <span className="bkd-mini__label">{t('bookings.directShare')}</span>
          <div className="bkd-mini__value-row">
            <span className="bkd-mini__value bkd-mini__value--s">{formatNumber(analytics.topSourceShare, 1)}%</span>
            <span className="bkd-mini__tag" dir="ltr">
              {analytics.bySource[0]?.name ?? ''}
            </span>
          </div>
          <span className="bkd-mini__foot">
            <span className="bkd-mini__dot bkd-mini__dot--s" />
            {t('bookings.pipelineFeeds').replace('{count}', formatNumber(analytics.pipelineFeeds, 0))}
          </span>
        </div>
        <div className="bkd-mini__card">
          <span className="bkd-mini__label">{t('bookings.settlementRate')}</span>
          <div className="bkd-mini__value-row">
            <span className="bkd-mini__value">{formatNumber(analytics.settledShare ?? 0, 1)}%</span>
            <span className="bkd-mini__tag bkd-mini__value--s" dir="ltr">
              {formatMoney(analytics.totals.paid, base, currencies)}
            </span>
          </div>
          <span className="bkd-mini__foot bkd-mini__foot--err">
            <span className="bkd-mini__dot bkd-mini__dot--err" />
            {t('bookings.pendingAccounts').replace('{count}', formatNumber(analytics.statusCounts.unpaid, 0))} (
            <span dir="ltr">{formatMoney(analytics.totals.outstanding, base, currencies)}</span>)
          </span>
        </div>
        <div className="bkd-mini__card">
          <span className="bkd-mini__label">{t('bookings.guestLifecycle')}</span>
          <div className="bkd-mini__value-row">
            <span className="bkd-mini__value bkd-mini__value--t">{formatNumber(analytics.paxTotal, 0)} Pax</span>
            <span className="bkd-mini__tag">{t('bookings.activeLabel')}</span>
          </div>
          <span className="bkd-mini__foot">
            <span className="bkd-mini__dot bkd-mini__dot--t" />
            {t('bookings.arrivalsInResort')
              .replace('{arrivals}', formatNumber(lifecycle.scheduled, 0))
              .replace('{inResort}', formatNumber(lifecycle.checkedIn, 0))}
          </span>
        </div>
      </div>

      {/* Consolidated allocation */}
      <div className="bkd-alloc">
        <div className="bkd-alloc__head">
          <span className="bkd-alloc__label">{t('bookings.revenueAllocation')}</span>
          <span className="bkd-alloc__target">{t('bookings.targetAllocation')}</span>
        </div>
        <div className="bkd-alloc__bar" aria-hidden="true">
          {allocSegments.map((seg) => (
            <i key={seg.name} style={{ width: `${allocTotal > 0.001 ? (seg.value / allocTotal) * 100 : 0}%`, backgroundColor: seg.color }} />
          ))}
        </div>
        <div className="bkd-alloc__legend">
          {allocSegments.map((seg) => (
            <span key={seg.name} className="bkd-alloc__item">
              <span className="bkd-alloc__dot" style={{ backgroundColor: seg.color }} />
              <span className="bkd-alloc__name">{seg.name}:</span>
              <span className="bkd-alloc__val" dir="ltr">
                {formatMoney(seg.value, base, currencies)}{' '}
                <small>({percentOf(seg.value, allocTotal)}%)</small>
              </span>
            </span>
          ))}
          {allocSegments.length === 0 && (
            <span className="bkd-alloc__item">
              <span className="bkd-alloc__dot" style={{ backgroundColor: 'var(--c-outline-variant)' }} />
              <span className="bkd-alloc__name">{t('bookings.stats.noData')}</span>
            </span>
          )}
        </div>
      </div>

      {/* Sub-analytics cards */}
      <div className={`bkd-sub${activeTab === 'hotel' ? '' : ' bkd-sub--single'}`}>
        {(activeTab === 'hotel' || activeTab === 'source') && (
          <div className="bkd-sub__card">
            <div>
              <div className="bkd-sub__head">
                <span className="bkd-sub__title bkd-sub__title--p">
                  <Msi name="alt_route" size={12} />
                  {t('bookings.pipelineChannels')}
                </span>
                <span className="bkd-sub__chip">{t('bookings.feedsCount').replace('{count}', formatNumber(analytics.pipelineFeeds, 0))}</span>
              </div>
              {channelRows.map((row) => (
                <div key={row.name} className="bkd-row">
                  <div className="bkd-row__head">
                    <span className="bkd-row__name">
                      <span className="bkd-row__dot" style={{ backgroundColor: row.color }}>
                      </span>
                      {row.name}
                    </span>
                    <span className="bkd-row__val" dir="ltr">
                      {formatMoney(row.value, base, currencies)} <small>({formatNumber(row.pct, 0)}%)</small>
                    </span>
                  </div>
                  <div className="bkd-row__bar">
                    <i style={{ width: `${row.pct}%`, backgroundColor: row.color }} />
                  </div>
                </div>
              ))}
            </div>
            <div className="bkd-sub__foot">
              <span className="bkd-sub__foot-label">{t('bookings.directConversion')}</span>
              <span className="bkd-sub__foot-val bkd-sub__foot-val--p">
                {formatNumber(analytics.topSourceShare, 1)}% {t('bookings.automatedShare').replace('{pct}', '')}
              </span>
            </div>
          </div>
        )}

        {(activeTab === 'hotel' || activeTab === 'status') && (
          <div className="bkd-sub__card">
            <div>
              <div className="bkd-sub__head">
                <span className="bkd-sub__title bkd-sub__title--s">
                  <Msi name="account_balance" size={12} />
                  {t('bookings.settlementLedger')}
                </span>
                <span className="bkd-sub__chip">{t('bookings.settledShare').replace('{pct}', formatNumber(analytics.settledShare ?? 0, 1))}</span>
              </div>
              <div className="bkd-ledger">
                <div className="bkd-ledger__row">
                  <span className="bkd-ledger__name">
                    <span className="bkd-ledger__dot" style={{ color: 'var(--c-secondary)', backgroundColor: 'var(--c-secondary)' }} />
                    {t('bookings.stats.fullyPaid')}
                  </span>
                  <span className="bkd-ledger__nums">
                    <span className="bkd-ledger__count" style={{ color: 'var(--c-secondary)' }}>
                      {formatNumber(analytics.statusCounts.paid, 0)}
                    </span>
                    <span className="bkd-ledger__money" dir="ltr">
                      {formatMoney(analytics.totals.paid, base, currencies)}
                    </span>
                  </span>
                </div>
                <div className="bkd-ledger__row">
                  <span className="bkd-ledger__name">
                    <span className="bkd-ledger__dot" style={{ color: 'var(--c-error)', backgroundColor: 'var(--c-error)' }} />
                    {t('bookings.outstandingBalance')}
                  </span>
                  <span className="bkd-ledger__nums">
                    <span className="bkd-ledger__count" style={{ color: 'var(--c-error)' }}>
                      {formatNumber(analytics.statusCounts.unpaid, 0)}
                    </span>
                    <span className="bkd-ledger__money" dir="ltr">
                      {formatMoney(analytics.totals.outstanding, base, currencies)}
                    </span>
                  </span>
                </div>
                <div className="bkd-ledger__row">
                  <span className="bkd-ledger__name">
                    <span className="bkd-ledger__dot" style={{ color: 'var(--c-outline)', backgroundColor: 'var(--c-outline)' }} />
                    {t('bookings.inEscrow')}
                  </span>
                  <span className="bkd-ledger__nums">
                    <span className="bkd-ledger__count" style={{ color: 'var(--c-outline)' }}>0</span>
                    <span className="bkd-ledger__money" dir="ltr">$0.00</span>
                  </span>
                </div>
              </div>
            </div>
            <div className="bkd-sub__foot">
              <span className="bkd-sub__foot-label">{t('bookings.collectionRate')}</span>
              <span className="bkd-sub__foot-val bkd-sub__foot-val--s">
                <Msi name="trending_up" size={12} />
                {formatNumber(analytics.settledShare ?? 0, 1)}%
              </span>
            </div>
          </div>
        )}

        {(activeTab === 'hotel' || activeTab === 'stay') && (
          <div className="bkd-sub__card">
            <div>
              <div className="bkd-sub__head">
                <span className="bkd-sub__title bkd-sub__title--t">
                  <Msi name="hotel_class" size={12} />
                  {t('bookings.stayLifecycle')}
                </span>
                <span className="bkd-sub__chip bkd-sub__chip--p">
                  {t('bookings.paxActive').replace('{count}', formatNumber(analytics.paxTotal, 0))}
                </span>
              </div>
              <div className="bkd-lc">
                <div className="bkd-lc__col bkd-lc__col--p">
                  <span className="bkd-lc__num">{formatNumber(lifecycle.scheduled, 0)}</span>
                  <span className="bkd-lc__name">{t('stayStatus.scheduled')}</span>
                  <span className="bkd-lc__pct">{percentOf(lifecycle.scheduled, lifecycle.total)}%</span>
                </div>
                <div className="bkd-lc__col bkd-lc__col--s">
                  <span className="bkd-lc__num">{formatNumber(lifecycle.checkedIn, 0)}</span>
                  <span className="bkd-lc__name">{t('stayStatus.checkedIn')}</span>
                  <span className="bkd-lc__pct">{percentOf(lifecycle.checkedIn, lifecycle.total)}%</span>
                </div>
                <div className="bkd-lc__col">
                  <span className="bkd-lc__num" style={{ color: 'var(--c-outline)' }}>
                    {formatNumber(lifecycle.cancelled, 0)}
                  </span>
                  <span className="bkd-lc__name">{t('stayStatus.cancelled')}</span>
                  <span className="bkd-lc__pct">{percentOf(lifecycle.cancelled, lifecycle.total)}%</span>
                </div>
              </div>
              <div className="bkd-lc__rows">
                <div className="bkd-lc__row">
                  <span className="bkd-lc__row-name bkd-lc__row-name--p">
                    <Msi name="flight_land" size={12} />
                    {t('bookings.upcomingArrivals')}
                  </span>
                  <span className="bkd-lc__row-val">
                    {t('bookings.allotmentsCount').replace('{count}', formatNumber(lifecycle.scheduled, 0))}
                  </span>
                </div>
                <div className="bkd-lc__row">
                  <span className="bkd-lc__row-name bkd-lc__row-name--s">
                    <Msi name="hotel" size={12} />
                    {t('bookings.inResortRooms')}
                  </span>
                  <span className="bkd-lc__row-val">
                    {t('bookings.occupiedCount').replace('{count}', formatNumber(lifecycle.checkedIn, 0))}
                  </span>
                </div>
              </div>
            </div>
            <div className="bkd-sub__foot">
              <span className="bkd-sub__foot-label">{t('bookings.occupancyVelocity')}</span>
              <span className="bkd-sub__foot-val bkd-sub__foot-val--s">
                <span className="bkd-live-dot" aria-hidden="true" />
                {t('bookings.highSeason')}
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
