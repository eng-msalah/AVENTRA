import type { Currency, CurrencyCode } from '@/shared/types';
import type { BookingsAnalyticsValue } from '@/features/bookings/useBookingsAnalytics';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatMoney, formatNumber } from '@/shared/utils/format';
import { Msi } from '@/shared/components/ui/Msi';

/**
 * FRONTEND-001: the operator dispatch strip, the revenue hero (with its
 * sparkline) and the three-card stat row. Extracted verbatim from
 * `pages/bookings/BookingsPage.tsx`; the sparkline is derived locally from the analytics
 * payload the page already computed.
 */
export function BookingsHero({
  agencyName,
  syncOk,
  syncLabelKey,
  analytics,
  base,
  currencies,
  totalBookings,
  exportCount,
  exporting,
  onAdd,
  onExport,
  onSync,
}: {
  agencyName?: string;
  syncOk: boolean;
  syncLabelKey: string;
  analytics: BookingsAnalyticsValue;
  base: CurrencyCode;
  currencies: Currency[];
  totalBookings: number;
  exportCount: number;
  exporting: boolean;
  onAdd: () => void;
  onExport: () => void;
  onSync: () => void;
}) {
  const { t } = useI18n();

  /* Hero sparkline (derived from the 12-month revenue buckets). */
  const spMax = Math.max(...analytics.monthly.map((m) => m.total), 1);
  const spPts = analytics.monthly.map((m, i) => ({
    x: 2 + i * (336 / (analytics.monthly.length - 1 || 1)),
    y: 46 - (m.total / spMax) * 38,
  }));
  const spLine = spPts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' L ');
  const spFirstLabel = analytics.monthly[0]?.label ?? '';
  const spMidLabel = analytics.monthly[Math.floor(analytics.monthly.length / 2)]?.label ?? '';
  const revenueTrend = analytics.trend;

  return (
    <>
      {/* 1. Dispatch strip */}
      <section className="bkd-dispatch" aria-label={t('bookings.opsHub')}>
        <div className="bkd-dispatch__lead">
          <span className="bkd-dispatch__live">
            <span className="bkd-live-dot" aria-hidden="true" />
            <span>{t('bookings.dispatchLive')}</span>
          </span>
          <span className="bkd-dispatch__tele">{t('bookings.opsDispatcher')}</span>
          <span className="bkd-dispatch__sep">Â·</span>
          <span className={`bkd-dispatch__sync${syncOk ? ' bkd-dispatch__sync--ok' : ''}`}>
            CLUSTER_SYNC
            {' Â· '}
            {t(syncLabelKey)}
          </span>
        </div>
        <span className="bkd-dispatch__hub">
          {agencyName?.trim() ? agencyName : t('bookings.opsHub')}
        </span>
      </section>

      {/* 2. Hero + revenue highlight */}
      <section className="bkd-hero">
        <div className="bkd-hero__main">
          <div>
            <div className="bkd-hero__eyebrow">
              <Msi name="confirmation_number" size={24} />
              <span>{t('bookings.enterpriseCore')}</span>
            </div>
            <h1 className="bkd-hero__title">{t('bookings.title')}</h1>
            <p className="bkd-hero__sub">{t('bookings.heroSubtitle')}</p>
          </div>
          <div className="bkd-hero__actions">
            <button type="button" className="bkd-act-btn bkd-act-btn--main" onClick={onAdd}>
              <Msi name="add" size={16} />
              {t('bookings.addNewCta')}
            </button>
            <button
              type="button"
              className="bkd-act-btn bkd-act-btn--soft"
              onClick={onExport}
              disabled={exportCount === 0 || exporting}
            >
              <Msi name="ios_share" size={16} />
              {t('bookings.exportTitle')}
            </button>
            <button type="button" className="bkd-act-btn bkd-act-btn--ghost" onClick={onSync}>
              <Msi name="tune" size={16} />
              {t('bookings.batchSync')}
            </button>
          </div>
        </div>

        <aside className="bkd-hero__rev">
          <div>
            <span className="bkd-rev__label">{t('bookings.mtdRevenue')}</span>
            <div className="bkd-rev__row">
              <span className="bkd-rev__value" dir="ltr">
                {formatMoney(analytics.totals.revenue, base, currencies)}
              </span>
              <span className="bkd-rev__code">{base}</span>
            </div>
            {revenueTrend ? (
              <span className={`bkd-rev__trend ${revenueTrend.up ? 'bkd-rev__trend--up' : 'bkd-rev__trend--down'}`}>
                <Msi name={revenueTrend.up ? 'arrow_upward' : 'arrow_downward'} size={14} />
                {formatNumber(revenueTrend.pct, 1)}% {t('bookings.stats.vsPrev')}
              </span>
            ) : (
              <span className="bkd-rev__trend bkd-rev__trend--down">
                <Msi name="remove" size={14} />
                {t('bookings.stats.noTrend')}
              </span>
            )}
          </div>
          <div className="bkd-rev__chart">
            <svg viewBox="0 0 340 50" preserveAspectRatio="none" aria-hidden="true" style={{ width: '100%', height: '3.5rem' }}>
              <defs>
                <linearGradient id="bkdRevenueGlow" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="var(--c-primary)" stopOpacity="0.3" />
                  <stop offset="100%" stopColor="var(--c-primary)" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d={`M ${spLine} L 340,50 L 0,50 Z`} fill="url(#bkdRevenueGlow)" />
              <path
                d={`M ${spLine}`}
                fill="none"
                stroke="var(--c-primary)"
                strokeLinecap="round"
                strokeWidth="2.5"
              />
            </svg>
            <div className="bkd-rev__axis">
              <span>{spFirstLabel}</span>
              <span>{spMidLabel}</span>
              <strong>{t('bookings.today')}</strong>
            </div>
          </div>
        </aside>
      </section>

      {/* 3. Stat row */}
      <section className="bkd-stats" aria-label={t('bookings.stats.outstanding')}>
        <article className="bkd-stat">
          <div>
            <div className="bkd-stat__head">
              <span className="bkd-stat__label">{t('bookings.outstandingBalance')}</span>
              <span className="bkd-stat__icon bkd-stat__icon--s">
                <Msi name="account_balance_wallet" size={20} />
              </span>
            </div>
            <div className="bkd-stat__value-row">
              <span className="bkd-stat__value" dir="ltr">
                {formatMoney(analytics.totals.outstanding, base, currencies)}
              </span>
              <span className="bkd-stat__code">{base}</span>
            </div>
          </div>
          <span className="bkd-stat__foot">
            <span className="bkd-live-dot" aria-hidden="true" />
            {t('bookings.outstandingAccounts').replace('{count}', formatNumber(analytics.statusCounts.unpaid, 0))}
          </span>
        </article>

        <article className="bkd-stat">
          <div>
            <div className="bkd-stat__head">
              <span className="bkd-stat__label">{t('bookings.netProfitYield')}</span>
              <span className="bkd-stat__icon bkd-stat__icon--t">
                <Msi name="trending_up" size={20} />
              </span>
            </div>
            <div className="bkd-stat__value-row">
              <span className="bkd-stat__value" dir="ltr">
                {formatMoney(analytics.profit, base, currencies)}
              </span>
              {analytics.margin !== null && (
                <span className="bkd-stat__flag">
                  {t('bookings.netMargin').replace('{pct}', formatNumber(analytics.margin, 1))}
                </span>
              )}
            </div>
          </div>
          <span className={`bkd-stat__foot ${revenueTrend && revenueTrend.up ? 'bkd-stat__foot--ok' : ''}`}>
            {revenueTrend && (
              <Msi name={revenueTrend.up ? 'check_circle' : 'trending_down'} size={14} />
            )}
            {revenueTrend
              ? `${revenueTrend.up ? '+' : ''}${formatNumber(revenueTrend.pct, 1)}% ${t('bookings.stats.vsPrev')}`
              : t('bookings.stats.noData')}
          </span>
        </article>

        <article className="bkd-stat">
          <div>
            <div className="bkd-stat__head">
              <span className="bkd-stat__label">{t('bookings.bookingsVolume')}</span>
              <span className="bkd-stat__icon bkd-stat__icon--p">
                <Msi name="fact_check" size={20} />
              </span>
            </div>
            <div className="bkd-stat__value-row">
              <span className="bkd-stat__value">{formatNumber(totalBookings, 0)}</span>
              <span className="bkd-stat__code">{t('bookings.totalAllotments')}</span>
            </div>
            <div className="bkd-stat__bar" aria-hidden="true">
              <i
                className="bkd-stat__bar--paid"
                style={{ width: `${analytics.statusCounts.paid > 0 ? (analytics.statusCounts.paid / (totalBookings || 1)) * 100 : 0}%` }}
              />
              <i
                className="bkd-stat__bar--partial"
                style={{ width: `${analytics.statusCounts.partial > 0 ? (analytics.statusCounts.partial / (totalBookings || 1)) * 100 : 0}%` }}
              />
              <i
                className="bkd-stat__bar--unpaid"
                style={{ width: `${analytics.statusCounts.unpaid > 0 ? (analytics.statusCounts.unpaid / (totalBookings || 1)) * 100 : 0}%` }}
              />
            </div>
          </div>
          <div className="bkd-stat__split">
            <strong className="bkd-stat__split--ok">{formatNumber(analytics.statusCounts.paid, 0)} {t('table.paidFull')}</strong>
            <span>{formatNumber(analytics.statusCounts.partial, 0)} {t('table.paidPartial')}</span>
            <strong className="bkd-stat__split--err">{formatNumber(analytics.statusCounts.unpaid, 0)} {t('table.unpaid')}</strong>
          </div>
        </article>
      </section>
    </>
  );
}
