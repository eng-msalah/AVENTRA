import { type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type { CurrencyCode, Flight } from '@/shared/types';
import type { RateMap } from '@/shared/utils/finance/currency';
import { useAppSelector } from '@/shared/store/hooks';
import { Msi } from '@/shared/components/ui';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useI18n } from '@/shared/hooks/useI18n';
import { isAdmin } from '@/shared/utils/auth/permissions';
import { flightTotals } from '@/shared/utils/finance/flightTotals';
import { daysUntil } from '../flightsView';
import { formatDate, formatMoney, formatNumber } from '@/shared/utils/format';
import type { FlightAnalytics } from '../flightsView';

interface FlightsSidebarProps {
  analytics: FlightAnalytics;
  activeCount: number;
  archivedCount: number;
  base: CurrencyCode;
  rates: RateMap;
  lookup: string;
  onLookupChange: (value: string) => void;
  onLookup: (e: FormEvent) => void;
  onEdit: (flight: Flight) => void;
}

export function FlightsSidebar({
  analytics,
  activeCount,
  archivedCount,
  base,
  rates,
  lookup,
  onLookupChange,
  onLookup,
  onEdit,
}: FlightsSidebarProps) {
  const { t } = useI18n();
  const user = useAppSelector((s) => s.auth.user);
  const currencies = useCurrencies();

  const nextDays = analytics.nextDeparture
    ? daysUntil(analytics.nextDeparture.departureDate)
    : null;

  return (
    <div className="flc-side">
      <section className="flc-panel">
        <div className="flc-panel__head">
          <h3 className="flc-panel__title">
            <Msi name="radar" size={20} cls="flc-panel__title-ic flc-panel__title-ic--s" />
            {t('flights.ops.tracker.title')}
          </h3>
          <span className="flc-panel__tag flc-code">{t('flights.ops.tracker.tag')}</span>
        </div>
        {analytics.nextDeparture ? (
          <>
            <div className="flc-track">
              <div className="flc-track__top">
                <span className="flc-track__route">
                  {analytics.nextDeparture.from} → {analytics.nextDeparture.to}
                </span>
                <span className="flc-track__count" dir="ltr">
                  {analytics.nextDeparture.flightCode ||
                    analytics.nextDeparture.flightNumber ||
                    '—'}
                </span>
              </div>
              <div className="flc-track__grid">
                <div className="flc-track__cell">
                  <span className="flc-track__label">{t('flights.ops.tracker.when')}</span>
                  <span className="flc-track__value">
                    {nextDays !== null && nextDays >= 0 ? `T−${formatNumber(nextDays, 0)}d` : '—'}
                  </span>
                </div>
                <div className="flc-track__divider" aria-hidden="true" />
                <div className="flc-track__cell">
                  <span className="flc-track__label">{t('flights.ops.tracker.pax')}</span>
                  <span className="flc-track__value flc-track__value--p">
                    {formatNumber(analytics.nextDeparture.passengers || 0, 0)}
                  </span>
                </div>
                <div className="flc-track__divider" aria-hidden="true" />
                <div className="flc-track__cell">
                  <span className="flc-track__label">{t('flights.ops.tracker.revenue')}</span>
                  <span className="flc-track__value flc-track__value--s" dir="ltr">
                    {formatMoney(
                      flightTotals(analytics.nextDeparture, base, rates).priceBase,
                      base,
                      currencies,
                    )}
                  </span>
                </div>
              </div>
              <div className="flc-track__foot">
                <span dir="ltr">
                  {formatDate(analytics.nextDeparture.departureDate)} ·{' '}
                  {analytics.nextDeparture.departureTime || '--:--'}
                </span>
                <span className="flc-track__footok">{t('flights.ops.tracker.ready')}</span>
              </div>
            </div>
            <button
              type="button"
              className="flc-panel__cta"
              onClick={() => onEdit(analytics.nextDeparture as Flight)}
            >
              <Msi name="explore" size={16} />
              <span>{t('flights.ops.tracker.cta')}</span>
            </button>
          </>
        ) : (
          <p className="flc-track__empty">{t('flights.ops.tracker.empty')}</p>
        )}
      </section>

      <section className="flc-panel">
        <div className="flc-panel__head">
          <h3 className="flc-panel__title">
            <Msi name="hub" size={20} cls="flc-panel__title-ic" />
            {t('flights.ops.routes.title')}
          </h3>
          <span className="flc-panel__tag flc-code">{t('flights.ops.routes.tag')}</span>
        </div>
        <p className="flc-panel__lead">{t('flights.ops.routes.lead')}</p>
        {analytics.routes.length === 0 ? (
          <p className="flc-routes__empty">{t('flights.ops.routes.empty')}</p>
        ) : (
          <div className="flc-routes">
            {analytics.routes.map((r) => {
              const share =
                analytics.totalRoutePax > 0 ? (r.pax / analytics.totalRoutePax) * 100 : 0;
              const rel = analytics.maxRoutePax > 0 ? (r.pax / analytics.maxRoutePax) * 100 : 0;
              const tone = share >= 40 ? 's' : share >= 20 ? 'p' : 't';
              return (
                <div className="flc-route" key={`${r.from}-${r.to}`}>
                  <div className="flc-route__top">
                    <div className="flc-route__l">
                      <span className="flc-route__name">
                        {r.from} → {r.to}
                      </span>
                      <span className="flc-route__plane">
                        ({formatNumber(r.carriers, 0)} {t('flights.ops.routes.carriers')})
                      </span>
                    </div>
                    <span className={`flc-route__pct flc-route__pct--${tone}`}>
                      {formatNumber(share, 1)}%
                    </span>
                  </div>
                  <div className="flc-route__bar">
                    <div
                      className={`flc-route__fill flc-route__fill--${tone}`}
                      style={{ width: `${Math.min(100, rel)}%` }}
                    />
                  </div>
                  <div className="flc-route__foot">
                    <span>
                      {formatNumber(r.pax, 0)} {t('flight.passengersShort')}
                    </span>
                    <span className={tone === 's' ? 'flc-route__footok' : undefined} dir="ltr">
                      {formatMoney(r.revenue, base, currencies)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {isAdmin(user) && (
          <Link to="/airlines" className="flc-panel__cta">
            <span>{t('flights.ops.routes.cta')}</span>
            <Msi name="chevron_right" size={16} />
          </Link>
        )}
      </section>

      <section className="flc-panel">
        <div className="flc-panel__head">
          <h3 className="flc-panel__title">
            <Msi
              name="quick_reference_all"
              size={20}
              cls="flc-panel__title-ic flc-panel__title-ic--t"
            />
            {t('flights.ops.lookup.title')}
          </h3>
        </div>
        <p className="flc-panel__lead">{t('flights.ops.lookup.lead')}</p>
        <form className="flc-lookup" onSubmit={onLookup}>
          <div className="flc-lookup__row">
            <input
              type="text"
              className="flc-lookup__input"
              value={lookup}
              onChange={(e) => onLookupChange(e.target.value)}
              placeholder={t('flights.ops.lookup.placeholder')}
            />
            <button
              type="submit"
              className="flc-lookup__btn"
              aria-label={t('flights.ops.lookup.button')}
            >
              <Msi name="arrow_forward" size={18} />
            </button>
          </div>
          <div className="flc-lookup__hint">
            <span>{t('flights.ops.lookup.hint')}</span>
            <span className="flc-lookup__hint-ok">{t('flights.ops.lookup.hintOk')}</span>
          </div>
        </form>
      </section>

      <section className="flc-panel flc-panel--high">
        <div className="flc-sum">
          <div className="flc-sum__head flc-label">
            <span>{t('flights.ops.summary.title')}</span>
            <span className="flc-sum__dot" aria-hidden="true" />
          </div>
          <div className="flc-sum__feed">
            <div className="flc-sum__row">
              <span className="flc-sum__row-label">{t('flights.ops.summary.rotations')}</span>
              <span className="flc-sum__row-val flc-sum__row-val--p">
                {formatNumber(activeCount, 0)}
              </span>
            </div>
            <div className="flc-sum__row">
              <span className="flc-sum__row-label">{t('flights.ops.summary.linked')}</span>
              <span className="flc-sum__row-val">{formatNumber(analytics.linked, 0)}</span>
            </div>
            <div className="flc-sum__row">
              <span className="flc-sum__row-label">{t('flights.ops.summary.inquiries')}</span>
              <span className="flc-sum__row-val flc-sum__row-val--t">
                {formatNumber(analytics.fromInquiry, 0)}
              </span>
            </div>
            <div className="flc-sum__row">
              <span className="flc-sum__row-label">{t('flights.ops.summary.archived')}</span>
              <span className="flc-sum__row-val flc-sum__row-val--muted">
                {formatNumber(archivedCount, 0)}
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
