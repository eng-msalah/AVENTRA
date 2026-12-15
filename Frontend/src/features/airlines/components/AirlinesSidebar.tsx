import { Link } from 'react-router-dom';
import type { Airline } from '@/shared/types';
import { Msi } from '@/shared/components/ui';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatNumber } from '@/shared/utils/format';
import type { AirlinesAnalytics } from '../airlinesView';

interface AirlinesSidebarProps {
  analytics: AirlinesAnalytics;
  airlines: Airline[];
}

export function AirlinesSidebar({ analytics, airlines }: AirlinesSidebarProps) {
  const { t } = useI18n();

  return (
    <div className="alc-side">
      <section className="alc-panel">
        <div className="alc-panel__head">
          <h3 className="alc-panel__title">
            <Msi name="hub" size={20} cls="alc-panel__title-ic" />
            {t('airlines.ops.routes.title')}
          </h3>
          <span className="alc-panel__tag alc-code">{t('airlines.ops.routes.tag')}</span>
        </div>
        <p className="alc-panel__lead">{t('airlines.ops.routes.lead')}</p>
        {analytics.routes.length === 0 ? (
          <p className="alc-feed__empty">{t('airlines.ops.routes.empty')}</p>
        ) : (
          <div className="alc-routes">
            {analytics.routes.map((r) => {
              const pctRel =
                analytics.maxRoutePax > 0 ? (r.pax / analytics.maxRoutePax) * 100 : 0;
              const share =
                analytics.totalRoutePax > 0 ? (r.pax / analytics.totalRoutePax) * 100 : 0;
              const tone = share >= 40 ? 's' : share >= 20 ? 'p' : 'err';
              const carrierName = airlines.find((a) => r.carriers.has(a._id))?.airlineName;
              return (
                <div className="alc-route" key={`${r.from}-${r.to}`}>
                  <div className="alc-route__top">
                    <div className="alc-route__l">
                      <span className="alc-route__name">
                        {r.from} → {r.to}
                      </span>
                      <span className="alc-route__plane">
                        {carrierName
                          ? `(${carrierName})`
                          : `(${formatNumber(r.carriers.size, 0)} ${t('airlines.ops.routes.carriers')})`}
                      </span>
                    </div>
                    <span className={`alc-route__pct alc-route__pct--${tone}`}>
                      {formatNumber(share, 1)}%
                    </span>
                  </div>
                  <div className="alc-route__bar">
                    <div
                      className={`alc-route__fill alc-route__fill--${tone}`}
                      style={{ width: `${Math.min(100, pctRel)}%` }}
                    />
                  </div>
                  <div className="alc-route__foot">
                    <span>
                      {formatNumber(r.pax, 0)} {t('airlines.ops.pax')}
                    </span>
                    <span className={tone === 's' ? 'alc-route__footok' : undefined}>
                      {formatNumber(r.carriers.size, 0)} {t('airlines.ops.routes.carriers')}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        <Link to="/flights" className="alc-panel__cta">
          <span>{t('airlines.ops.routes.cta')}</span>
          <Msi name="chevron_right" size={16} />
        </Link>
      </section>

      <section className="alc-panel">
        <div className="alc-panel__head">
          <h3 className="alc-panel__title">
            <Msi
              name="departure_board"
              size={20}
              cls="alc-panel__title-ic alc-panel__title-ic--s"
            />
            {t('airlines.ops.feed.title')}
          </h3>
          <span className="alc-panel__tag alc-code">{t('airlines.ops.feed.tag')}</span>
        </div>
        {analytics.upcoming.length === 0 ? (
          <p className="alc-feed__empty">{t('airlines.ops.feed.empty')}</p>
        ) : (
          <div className="alc-feed">
            {analytics.upcoming.slice(0, 4).map((f, i) => {
              const pct =
                analytics.maxUpcomingPax > 0
                  ? ((f.passengers || 0) / analytics.maxUpcomingPax) * 100
                  : 0;
              const tone = (['p', 's', 't'] as const)[i % 3];
              return (
                <div className="alc-feed__item" key={f._id}>
                  <div className="alc-feed__top">
                    <div className="alc-feed__l">
                      <span className="alc-feed__code">
                        {f.flightCode || f.flightNumber || '—'}
                      </span>
                      <span className="alc-feed__route">
                        {f.from} → {f.to}
                      </span>
                    </div>
                    <span className="alc-feed__tag">{t('airlines.ops.feed.scheduled')}</span>
                  </div>
                  <div className="alc-feed__mid">
                    <span className="alc-feed__time">
                      {f.departureDate} · {f.departureTime}
                    </span>
                    <span className="alc-feed__pax">
                      {formatNumber(f.passengers || 0, 0)} {t('airlines.ops.pax')}
                    </span>
                  </div>
                  <div className="alc-feed__bar">
                    <div
                      className={`alc-feed__fill alc-feed__fill--${tone}`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
        <Link to="/flights" className="alc-panel__cta alc-panel__cta--high">
          <Msi name="sync" size={16} />
          <span>{t('airlines.ops.feed.cta')}</span>
        </Link>
      </section>

      <section className="alc-panel alc-panel--high">
        <div className="alc-summary">
          <div className="alc-summary__head alc-label">
            <Msi name="verified_user" size={18} />
            <span>{t('airlines.ops.summary.title')}</span>
          </div>
          <p className="alc-summary__text">{t('airlines.ops.summary.text')}</p>
          <div className="alc-summary__grid">
            <div className="alc-summary__cell">
              <span className="alc-summary__label">{t('airlines.ops.summary.labelAirlines')}</span>
              <span className="alc-summary__value">{formatNumber(airlines.length, 0)}</span>
            </div>
            <div className="alc-summary__cell">
              <span className="alc-summary__label">{t('airlines.ops.summary.labelFlights')}</span>
              <span className="alc-summary__value">{formatNumber(analytics.totalFlights, 0)}</span>
            </div>
            <div className="alc-summary__cell">
              <span className="alc-summary__label">{t('airlines.ops.summary.labelPax')}</span>
              <span className="alc-summary__value alc-summary__value--s">
                {formatNumber(analytics.totalPassengers, 0)}
              </span>
            </div>
            <div className="alc-summary__cell">
              <span className="alc-summary__label">{t('airlines.ops.summary.labelArchived')}</span>
              <span className="alc-summary__value">{formatNumber(analytics.archivedCount, 0)}</span>
            </div>
          </div>
          <div className="alc-summary__foot">
            <span>{t('airlines.ops.summary.foot')}</span>
            <span className="alc-summary__footok">{t('airlines.ops.summary.ok')}</span>
          </div>
        </div>
      </section>
    </div>
  );
}
