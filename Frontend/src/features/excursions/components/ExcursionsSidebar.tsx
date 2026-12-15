import { Link } from 'react-router-dom';
import type { CurrencyCode } from '@/shared/types';
import { useAppSelector } from '@/shared/store/hooks';
import { Msi } from '@/shared/components/ui';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useI18n } from '@/shared/hooks/useI18n';
import { isAdmin } from '@/shared/utils/auth/permissions';
import { getExcursionTrips } from '@/shared/utils/finance/excursionTrips';
import { formatDate, formatMoney, formatNumber } from '@/shared/utils/format';
import type { ExcursionAnalytics, ToneKey } from '../excursionsView';

interface ExcursionsSidebarProps {
  analytics: ExcursionAnalytics;
  excursionsCount: number;
  activeCount: number;
  archivedCount: number;
  base: CurrencyCode;
  firstTripDate: Map<string, string>;
}

export function ExcursionsSidebar({
  analytics,
  excursionsCount,
  activeCount,
  archivedCount,
  base,
  firstTripDate,
}: ExcursionsSidebarProps) {
  const { t } = useI18n();
  const user = useAppSelector((s) => s.auth.user);
  const currencies = useCurrencies();

  return (
    <div className="exo-side">
      <section className="exo-panel">
        <div className="exo-panel__head">
          <h3 className="exo-panel__title">
            <Msi name="hub" size={20} cls="exo-panel__title-ic" />
            {t('excursions.ops.loads.title')}
          </h3>
          <span className="exo-panel__tag exo-code">{t('excursions.ops.loads.tag')}</span>
        </div>
        <p className="exo-panel__lead">{t('excursions.ops.loads.lead')}</p>
        {analytics.providerLoads.length === 0 ? (
          <p className="exo-loads__empty">{t('excursions.ops.loads.empty')}</p>
        ) : (
          <div className="exo-loads">
            {analytics.providerLoads.map((r) => {
              const share =
                analytics.totalProviderRevenue > 0
                  ? (r.revenue / analytics.totalProviderRevenue) * 100
                  : 0;
              const rel =
                analytics.maxProviderRevenue > 0
                  ? (r.revenue / analytics.maxProviderRevenue) * 100
                  : 0;
              const tone: ToneKey = share >= 40 ? 's' : share >= 20 ? 'p' : 't';
              return (
                <div className="exo-load" key={r.id}>
                  <div className="exo-load__top">
                    <div className="exo-load__l">
                      <span className="exo-load__name">{r.name}</span>
                      <span className="exo-load__count">
                        ({formatNumber(r.count, 0)} {t('excursions.ops.loads.trips')})
                      </span>
                    </div>
                    <span className={`exo-load__pct exo-load__pct--${tone}`}>
                      {formatNumber(share, 1)}%
                    </span>
                  </div>
                  <div className="exo-load__bar">
                    <div
                      className={`exo-load__fill exo-load__fill--${tone}`}
                      style={{ width: `${Math.min(100, rel)}%` }}
                    />
                  </div>
                  <div className="exo-load__foot">
                    <span>
                      {formatNumber(r.pax, 0)} {t('excursions.ops.card.pax')}
                    </span>
                    <span className={tone === 's' ? 'exo-load__footok' : undefined} dir="ltr">
                      {formatMoney(r.revenue, base, currencies)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {isAdmin(user) && (
          <Link to="/providers" className="exo-panel__cta">
            <span>{t('excursions.ops.loads.cta')}</span>
            <Msi name="chevron_right" size={16} />
          </Link>
        )}
      </section>

      <section className="exo-panel">
        <div className="exo-panel__head">
          <h3 className="exo-panel__title">
            <Msi
              name="departure_board"
              size={20}
              cls="exo-panel__title-ic exo-panel__title-ic--s"
            />
            {t('excursions.ops.feed.title')}
          </h3>
          <span className="exo-panel__tag exo-code">{t('excursions.ops.feed.tag')}</span>
        </div>
        {analytics.upcoming.length === 0 ? (
          <p className="exo-feed__empty">{t('excursions.ops.feed.empty')}</p>
        ) : (
          <div className="exo-feed">
            {analytics.upcoming.slice(0, 4).map((e, i) => {
              const pct =
                analytics.maxUpcomingPax > 0
                  ? ((e.guests || 0) / analytics.maxUpcomingPax) * 100
                  : 0;
              const tone = (['p', 's', 't'] as const)[i % 3];
              return (
                <div className="exo-feed__item" key={e._id}>
                  <div className="exo-feed__top">
                    <div className="exo-feed__l">
                      <span className="exo-feed__code" dir="ltr">
                        {e.excursionNumber ?? '—'}
                      </span>
                      <span className="exo-feed__route">
                        {getExcursionTrips(e)
                          .map((tr) => tr.tripType)
                          .join(' + ') || '—'}
                      </span>
                    </div>
                    <span className="exo-feed__tag">{t('excursions.ops.feed.scheduled')}</span>
                  </div>
                  <div className="exo-feed__mid">
                    <span dir="ltr">
                      {formatDate(firstTripDate.get(e._id) ?? '')} ·{' '}
                      {getExcursionTrips(e)[0]?.tripTime || '--:--'}
                    </span>
                    <span className="exo-feed__pax">
                      {formatNumber(e.guests || 0, 0)} {t('excursions.ops.card.pax')}
                    </span>
                  </div>
                  <div className="exo-feed__bar">
                    <div
                      className={`exo-feed__fill exo-feed__fill--${tone}`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="exo-panel exo-panel--high">
        <div className="exo-sum">
          <div className="exo-sum__head exo-label">
            <span>{t('excursions.ops.summary.title')}</span>
            <span className="exo-sum__dot" aria-hidden="true" />
          </div>
          <div className="exo-sum__feed">
            <div className="exo-sum__row">
              <span className="exo-sum__row-label">{t('excursions.ops.summary.total')}</span>
              <span className="exo-sum__row-val exo-sum__row-val--p">
                {formatNumber(excursionsCount, 0)}
              </span>
            </div>
            <div className="exo-sum__row">
              <span className="exo-sum__row-label">{t('excursions.ops.summary.active')}</span>
              <span className="exo-sum__row-val">{formatNumber(activeCount, 0)}</span>
            </div>
            <div className="exo-sum__row">
              <span className="exo-sum__row-label">{t('excursions.ops.summary.inquiries')}</span>
              <span className="exo-sum__row-val exo-sum__row-val--t">
                {formatNumber(analytics.fromInquiry, 0)}
              </span>
            </div>
            <div className="exo-sum__row">
              <span className="exo-sum__row-label">{t('excursions.ops.summary.archived')}</span>
              <span className="exo-sum__row-val exo-sum__row-val--muted">
                {formatNumber(archivedCount, 0)}
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
