import type { CurrencyCode } from '@/shared/types';
import { Msi } from '@/shared/components/ui';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatMoney, formatNumber } from '@/shared/utils/format';
import type { ProviderAnalytics } from '../providersView';

interface ProvidersStatsProps {
  analytics: ProviderAnalytics;
  providersCount: number;
  activeCount: number;
  linkedCount: number;
  archivedCount: number;
  validExcursionsCount: number;
  avgGuests: number;
  avgRevenue: number;
  s1Bar: number;
  s2Bar: number;
  s3Bar: number;
  base: CurrencyCode;
}

export function ProvidersStats({
  analytics,
  providersCount,
  activeCount,
  linkedCount,
  archivedCount,
  validExcursionsCount,
  avgGuests,
  avgRevenue,
  s1Bar,
  s2Bar,
  s3Bar,
  base,
}: ProvidersStatsProps) {
  const { t } = useI18n();
  const currencies = useCurrencies();

  const collectionTone =
    analytics.collection === null || analytics.collection >= 90
      ? 's'
      : analytics.collection >= 60
        ? 'p'
        : 'e';

  return (
    <div className="prv-stats">
      <article className="prv-stat">
        <span className="prv-stat__glow prv-stat__glow--p" aria-hidden="true" />
        <div className="prv-stat__top">
          <span className="prv-stat__label prv-label">{t('providers.ops.s1.label')}</span>
          <Msi name="groups" size={20} cls="prv-stat__ic prv-stat__ic--p" />
        </div>
        <div className="prv-stat__body">
          <div className="prv-stat__valuerow">
            <span className="prv-stat__value">{formatNumber(activeCount, 0)}</span>
            <span className="prv-stat__unit prv-code">{t('providers.ops.s1.unit')}</span>
          </div>
          <div className="prv-stat__sub">
            <span className="prv-stat__subok">
              {formatNumber(linkedCount, 0)} {t('providers.ops.s1.linked')}
            </span>
            <span className="prv-stat__sep">•</span>
            <span>
              {formatNumber(archivedCount, 0)} {t('providers.ops.s1.archived')}
            </span>
          </div>
        </div>
        <div className="prv-stat__foot">
          <span>{t('providers.ops.s1.foot')}</span>
          <span className="prv-stat__foot-val">{formatNumber(providersCount, 0)}</span>
        </div>
        <div className="prv-stat__bar" aria-hidden="true">
          <div
            className="prv-stat__bar-fill prv-stat__bar-fill--p"
            style={{ width: `${Math.min(100, s1Bar)}%` }}
          />
        </div>
      </article>

      <article className="prv-stat">
        <span className="prv-stat__glow prv-stat__glow--s" aria-hidden="true" />
        <div className="prv-stat__top">
          <span className="prv-stat__label prv-label">{t('providers.ops.s2.label')}</span>
          <Msi name="event_seat" size={20} cls="prv-stat__ic prv-stat__ic--s" />
        </div>
        <div className="prv-stat__body">
          <div className="prv-stat__valuerow">
            <span className="prv-stat__value">{formatNumber(analytics.guests, 0)}</span>
            <span className="prv-stat__unit prv-code">{t('providers.ops.s2.unit')}</span>
          </div>
          <div className="prv-stat__sub">
            <span>
              {t('providers.ops.s2.sub').replace('{avg}', formatNumber(avgGuests, 1))}
            </span>
            <span className="prv-stat__sep">•</span>
            <span className="prv-stat__subok">
              {t('providers.ops.s2.excursions').replace(
                '{count}',
                formatNumber(validExcursionsCount, 0),
              )}
            </span>
          </div>
        </div>
        <div className="prv-stat__foot">
          <span>{t('providers.ops.s2.foot')}</span>
          <span className="prv-stat__foot-val">{formatNumber(validExcursionsCount, 0)}</span>
        </div>
        <div className="prv-stat__bar" aria-hidden="true">
          <div
            className="prv-stat__bar-fill prv-stat__bar-fill--s"
            style={{ width: `${Math.min(100, s2Bar)}%` }}
          />
        </div>
      </article>

      <article className="prv-stat">
        <span className="prv-stat__glow prv-stat__glow--t" aria-hidden="true" />
        <div className="prv-stat__top">
          <span className="prv-stat__label prv-label">{t('providers.ops.s3.label')}</span>
          <Msi name="account_balance_wallet" size={20} cls="prv-stat__ic prv-stat__ic--t" />
        </div>
        <div className="prv-stat__body">
          <div className="prv-stat__valuerow">
            <span className="prv-stat__value" dir="ltr">
              {formatMoney(analytics.revenue, base, currencies)}
            </span>
            <span className="prv-stat__unit prv-stat__unit--t prv-code">{base}</span>
          </div>
          <div className="prv-stat__sub">
            <span>
              {t('providers.ops.s3.profit').replace(
                '{amount}',
                formatMoney(analytics.profit, base, currencies),
              )}
            </span>
            <span className="prv-stat__sep">•</span>
            <span className="prv-stat__subp">
              {t('providers.ops.s3.avg').replace(
                '{value}',
                formatMoney(avgRevenue, base, currencies),
              )}
            </span>
          </div>
        </div>
        <div className="prv-stat__foot">
          <span>{t('providers.ops.s3.foot')}</span>
          <span className="prv-stat__foot-ok">
            {analytics.margin !== null ? `${formatNumber(analytics.margin, 1)}%` : '—'}
          </span>
        </div>
        <div className="prv-stat__bar" aria-hidden="true">
          <div className="prv-stat__bar-fill prv-stat__bar-fill--t" style={{ width: `${s3Bar}%` }} />
        </div>
      </article>

      <article className="prv-stat">
        <span className="prv-stat__glow prv-stat__glow--pf" aria-hidden="true" />
        <div className="prv-stat__top">
          <span className="prv-stat__label prv-label">{t('providers.ops.s4.label')}</span>
          <Msi name="verified_user" size={20} cls="prv-stat__ic prv-stat__ic--pf" />
        </div>
        <div className="prv-stat__body">
          <div className="prv-stat__valuerow">
            <span
              className={`prv-stat__value${collectionTone === 'e' ? ' prv-stat__value--e' : ''}`}
            >
              {analytics.collection !== null
                ? `${formatNumber(analytics.collection, 1)}%`
                : '—'}
            </span>
            <span className="prv-stat__unit prv-stat__unit--muted prv-code">
              {t('providers.ops.s4.unit')}
            </span>
          </div>
          <div className="prv-stat__sub">
            <span>
              {t('providers.ops.s4.collected').replace(
                '{amount}',
                formatMoney(analytics.paidBase, base, currencies),
              )}
            </span>
            <span className="prv-stat__sep">•</span>
            <span>
              {t('providers.ops.s4.outstanding').replace(
                '{amount}',
                formatMoney(analytics.outstandingBase, base, currencies),
              )}
            </span>
          </div>
        </div>
        <div className="prv-stat__foot">
          <span>{t('providers.ops.s4.foot')}</span>
          <span className="prv-stat__foot-val">{formatNumber(analytics.unpaidCount, 0)}</span>
        </div>
        <div className="prv-stat__bar" aria-hidden="true">
          <div
            className={`prv-stat__bar-fill prv-stat__bar-fill--${collectionTone}`}
            style={{ width: `${Math.min(100, analytics.collection ?? 0)}%` }}
          />
        </div>
      </article>
    </div>
  );
}
