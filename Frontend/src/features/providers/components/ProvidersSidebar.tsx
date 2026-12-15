import { Link } from 'react-router-dom';
import type { CurrencyCode, ExcursionProvider } from '@/shared/types';
import { Msi } from '@/shared/components/ui';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatDate, formatMoney, formatNumber } from '@/shared/utils/format';
import type { ProviderAnalytics } from '../providersView';

interface ProvidersSidebarProps {
  analytics: ProviderAnalytics;
  providers: ExcursionProvider[];
  activeCount: number;
  archivedCount: number;
  linkedCount: number;
  missingContact: number;
  coveragePct: number;
  base: CurrencyCode;
}

export function ProvidersSidebar({
  analytics,
  providers,
  activeCount,
  archivedCount,
  linkedCount,
  missingContact,
  coveragePct,
  base,
}: ProvidersSidebarProps) {
  const { t } = useI18n();
  const currencies = useCurrencies();

  return (
    <div className="prv-side">
      <section className="prv-panel">
        <div className="prv-panel__head">
          <h3 className="prv-panel__title">
            <Msi name="radar" size={20} cls="prv-panel__title-ic prv-panel__title-ic--s" />
            {t('providers.ops.cov.title')}
          </h3>
          <span className="prv-panel__tag prv-panel__tag--s">
            {t('providers.ops.cov.tag').replace('{pct}', formatNumber(coveragePct, 0))}
          </span>
        </div>
        <div className="prv-cov">
          <div className="prv-cov__row">
            <div className="prv-cov__l">
              <Msi name="verified" size={18} cls="prv-cov__ic" />
              <div className="prv-cov__body">
                <p className="prv-cov__name">{t('providers.ops.cov.active')}</p>
                <p className="prv-cov__sub">
                  {t('providers.ops.cov.activeSub').replace(
                    '{count}',
                    formatNumber(activeCount, 0),
                  )}
                </p>
              </div>
            </div>
            <span className="prv-cov__tag prv-cov__tag--ok">{t('providers.ops.cov.ok')}</span>
          </div>
          <div className="prv-cov__row">
            <div className="prv-cov__l">
              <Msi name="link" size={18} cls="prv-cov__ic" />
              <div className="prv-cov__body">
                <p className="prv-cov__name">{t('providers.ops.cov.linked')}</p>
                <p className="prv-cov__sub">
                  {t('providers.ops.cov.linkedSub')
                    .replace('{count}', formatNumber(linkedCount, 0))
                    .replace('{total}', formatNumber(activeCount, 0))}
                </p>
              </div>
            </div>
            <span
              className={`prv-cov__tag ${linkedCount > 0 ? 'prv-cov__tag--ok' : 'prv-cov__tag--warn'}`}
            >
              {t(linkedCount > 0 ? 'providers.ops.cov.ok' : 'providers.ops.cov.review')}
            </span>
          </div>
          <div className="prv-cov__row">
            <div className="prv-cov__l">
              <Msi
                name="phone_disabled"
                size={18}
                cls={`prv-cov__ic${missingContact > 0 ? ' prv-cov__ic--e' : ''}`}
              />
              <div className="prv-cov__body">
                <p className="prv-cov__name">{t('providers.ops.cov.missing')}</p>
                <p className="prv-cov__sub">
                  {t('providers.ops.cov.missingSub').replace(
                    '{count}',
                    formatNumber(missingContact, 0),
                  )}
                </p>
              </div>
            </div>
            <span
              className={`prv-cov__tag ${missingContact > 0 ? 'prv-cov__tag--warn' : 'prv-cov__tag--ok'}`}
            >
              {t(missingContact > 0 ? 'providers.ops.cov.review' : 'providers.ops.cov.ok')}
            </span>
          </div>
          <div className="prv-cov__row">
            <div className="prv-cov__l">
              <Msi name="inventory_2" size={18} cls="prv-cov__ic prv-cov__ic--muted" />
              <div className="prv-cov__body">
                <p className="prv-cov__name">{t('providers.ops.cov.archived')}</p>
                <p className="prv-cov__sub">
                  {t('providers.ops.cov.archivedSub').replace(
                    '{count}',
                    formatNumber(archivedCount, 0),
                  )}
                </p>
              </div>
            </div>
            <span className="prv-cov__tag prv-cov__tag--info">
              {t('providers.ops.cov.info')}
            </span>
          </div>
        </div>
      </section>

      <section className="prv-panel">
        <div className="prv-panel__head">
          <h3 className="prv-panel__title">
            <Msi name="donut_large" size={20} cls="prv-panel__title-ic prv-panel__title-ic--t" />
            {t('providers.ops.demand.title')}
          </h3>
          <span className="prv-panel__tag prv-code">{t('providers.ops.demand.tag')}</span>
        </div>
        <p className="prv-panel__lead">{t('providers.ops.demand.lead')}</p>
        {analytics.demand.length === 0 ? (
          <p className="prv-demand__empty">{t('providers.ops.demand.empty')}</p>
        ) : (
          <div className="prv-demand">
            {analytics.demand.map((d) => {
              const share = analytics.maxDemand > 0 ? (d.value / analytics.maxDemand) * 100 : 0;
              const tone = share >= 75 ? 'e' : share >= 50 ? 's' : share >= 25 ? 'p' : 't';
              return (
                <div className="prv-demand__item" key={d.name}>
                  <div className="prv-demand__top">
                    <span className="prv-demand__name">{d.name}</span>
                    <span className={`prv-demand__pct prv-demand__pct--${tone}`}>
                      {formatNumber(share, 0)}%
                    </span>
                  </div>
                  <div className="prv-demand__bar">
                    <div
                      className={`prv-demand__fill prv-demand__fill--${tone}`}
                      style={{ width: `${Math.min(100, share)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="prv-panel">
        <div className="prv-panel__head">
          <h3 className="prv-panel__title">
            <Msi name="departure_board" size={20} cls="prv-panel__title-ic" />
            {t('providers.ops.dep.title')}
          </h3>
          <span className="prv-dep__ping" aria-hidden="true" />
        </div>
        {analytics.upcoming.length === 0 ? (
          <p className="prv-dep__empty">{t('providers.ops.dep.empty')}</p>
        ) : (
          <div className="prv-dep">
            {analytics.upcoming.map((e, i) => {
              const tone = i === 0 ? '' : i === 1 ? ' prv-dep__item--p' : ' prv-dep__item--t';
              const provider = providers.find((p) => p._id === e.providerId);
              return (
                <div className={`prv-dep__item${tone}`} key={e._id}>
                  <div className="prv-dep__top">
                    <span className="prv-dep__when" dir="ltr">
                      {formatDate(e.tripDate)} · {e.tripTime || '--:--'}
                    </span>
                    <span className="prv-dep__pax">
                      {t('providers.ops.dep.pax').replace(
                        '{count}',
                        formatNumber(e.guests || 0, 0),
                      )}
                    </span>
                  </div>
                  <p className="prv-dep__title">{e.tripType || '—'}</p>
                  <div className="prv-dep__meta">
                    <span>{provider?.providerName ?? '—'}</span>
                    {provider?.contactPerson && <span>{provider.contactPerson}</span>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="prv-panel prv-panel--high">
        <div className="prv-set">
          <div className="prv-set__head prv-label">
            <span>{t('providers.ops.set.title')}</span>
            <Msi name="currency_exchange" size={18} cls="prv-panel__title-ic--s" />
          </div>
          <p className="prv-panel__lead">{t('providers.ops.set.lead')}</p>
          <div className="prv-set__row">
            <span className="prv-set__row-label">{t('providers.ops.set.due')}</span>
            <span className="prv-set__row-val" dir="ltr">
              {formatMoney(analytics.dueBase, base, currencies)}
            </span>
          </div>
          <Link to="/excursions" className="prv-set__cta">
            <Msi name="send" size={18} />
            <span>{t('providers.ops.set.cta')}</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
