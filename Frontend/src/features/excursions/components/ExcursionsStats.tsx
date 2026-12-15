import type { CurrencyCode } from '@/shared/types';
import { Msi } from '@/shared/components/ui';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatMoney, formatNumber } from '@/shared/utils/format';
import type { ExcursionAnalytics } from '../excursionsView';

interface ExcursionsStatsProps {
  analytics: ExcursionAnalytics;
  activeCount: number;
  excursionsCount: number;
  upcomingCount: number;
  todayCount: number;
  completedCount: number;
  unpaidCount: number;
  base: CurrencyCode;
}

export function ExcursionsStats({
  analytics,
  activeCount,
  excursionsCount,
  upcomingCount,
  todayCount,
  completedCount,
  unpaidCount,
  base,
}: ExcursionsStatsProps) {
  const { t } = useI18n();
  const currencies = useCurrencies();

  const collectionTone =
    analytics.collection === null || analytics.collection >= 95
      ? 's'
      : analytics.collection >= 60
        ? 'p'
        : 'e';

  return (
    <div className="exo-stats">
      <article className="exo-stat">
        <span className="exo-stat__barline exo-stat__barline--p" aria-hidden="true" />
        <span className="exo-stat__glow exo-stat__glow--p" aria-hidden="true" />
        <div className="exo-stat__top">
          <span className="exo-stat__label exo-label">{t('excursions.ops.s1.label')}</span>
          <Msi name="explore" size={20} cls="exo-stat__ic exo-stat__ic--p" />
        </div>
        <div className="exo-stat__body">
          <div className="exo-stat__valuerow">
            <span className="exo-stat__value">{formatNumber(activeCount, 0)}</span>
            <span className="exo-stat__unit exo-code">{t('excursions.ops.s1.unit')}</span>
          </div>
          <div className="exo-stat__sub">
            <span className="exo-stat__subok">
              {formatNumber(upcomingCount, 0)} {t('excursions.ops.s1.upcoming')}
            </span>
            <span className="exo-stat__sep">•</span>
            <span className="exo-stat__subp">
              {formatNumber(todayCount, 0)} {t('excursions.ops.s1.today')}
            </span>
            <span className="exo-stat__sep">•</span>
            <span>
              {formatNumber(completedCount, 0)} {t('excursions.ops.s1.completed')}
            </span>
          </div>
        </div>
        <div className="exo-stat__foot">
          <span>{t('excursions.ops.s1.foot')}</span>
          <span className="exo-stat__foot-val">{formatNumber(excursionsCount, 0)}</span>
        </div>
      </article>

      <article className="exo-stat">
        <span className="exo-stat__barline exo-stat__barline--s" aria-hidden="true" />
        <span className="exo-stat__glow exo-stat__glow--s" aria-hidden="true" />
        <div className="exo-stat__top">
          <span className="exo-stat__label exo-label">{t('excursions.ops.s2.label')}</span>
          <Msi name="group" size={20} cls="exo-stat__ic exo-stat__ic--s" />
        </div>
        <div className="exo-stat__body">
          <div className="exo-stat__valuerow">
            <span className="exo-stat__value">{formatNumber(analytics.pax, 0)}</span>
            <span className="exo-stat__unit exo-code">{t('excursions.ops.s2.unit')}</span>
          </div>
          <div className="exo-stat__sub">
            <span>
              {t('excursions.ops.s2.sub').replace('{avg}', formatNumber(analytics.avgPax, 1))}
            </span>
            <span className="exo-stat__sep">•</span>
            <span className="exo-stat__subok">
              {t('excursions.ops.s2.linked').replace(
                '{count}',
                formatNumber(analytics.linked, 0),
              )}
            </span>
          </div>
        </div>
        <div className="exo-stat__foot">
          <span>{t('excursions.ops.s2.foot')}</span>
          <span className="exo-stat__foot-val">
            {analytics.providerLoads[0]
              ? `${analytics.providerLoads[0].name} · ${formatNumber(analytics.providerLoads[0].pax, 0)}`
              : '—'}
          </span>
        </div>
      </article>

      <article className="exo-stat">
        <span className="exo-stat__barline exo-stat__barline--t" aria-hidden="true" />
        <span className="exo-stat__glow exo-stat__glow--t" aria-hidden="true" />
        <div className="exo-stat__top">
          <span className="exo-stat__label exo-label">{t('excursions.ops.s3.label')}</span>
          <Msi name="payments" size={20} cls="exo-stat__ic exo-stat__ic--t" />
        </div>
        <div className="exo-stat__body">
          <div className="exo-stat__valuerow">
            <span className="exo-stat__value" dir="ltr">
              {formatMoney(analytics.revenue, base, currencies)}
            </span>
            <span className="exo-stat__unit exo-stat__unit--t exo-code">{base}</span>
          </div>
          <div className="exo-stat__sub">
            <span>
              {t('excursions.ops.s3.profit').replace(
                '{amount}',
                formatMoney(analytics.profit, base, currencies),
              )}
            </span>
            <span className="exo-stat__sep">•</span>
            <span className="exo-stat__subp">
              {t('excursions.ops.s3.costs').replace(
                '{amount}',
                formatMoney(analytics.costs, base, currencies),
              )}
            </span>
          </div>
        </div>
        <div className="exo-stat__foot">
          <span>{t('excursions.ops.s3.foot')}</span>
          <span className="exo-stat__foot-ok">
            {analytics.margin !== null ? `${formatNumber(analytics.margin, 1)}%` : '—'}
          </span>
        </div>
      </article>

      <article className="exo-stat">
        <span className="exo-stat__barline exo-stat__barline--pf" aria-hidden="true" />
        <span className="exo-stat__glow exo-stat__glow--pf" aria-hidden="true" />
        <div className="exo-stat__top">
          <span className="exo-stat__label exo-label">{t('excursions.ops.s4.label')}</span>
          <Msi name="verified" size={20} cls="exo-stat__ic exo-stat__ic--pf" />
        </div>
        <div className="exo-stat__body">
          <div className="exo-stat__valuerow">
            <span
              className={`exo-stat__value${collectionTone === 'e' ? ' exo-stat__value--e' : ''}`}
            >
              {analytics.collection !== null
                ? `${formatNumber(analytics.collection, 1)}%`
                : '—'}
            </span>
            <span className="exo-stat__unit exo-stat__unit--muted exo-code">
              {t('excursions.ops.s4.unit')}
            </span>
          </div>
          <div className="exo-stat__sub">
            <span>
              {t('excursions.ops.s4.collected').replace(
                '{amount}',
                formatMoney(analytics.paidBase, base, currencies),
              )}
            </span>
            <span className="exo-stat__sep">•</span>
            <span>
              {t('excursions.ops.s4.outstanding').replace(
                '{amount}',
                formatMoney(analytics.outstandingBase, base, currencies),
              )}
            </span>
          </div>
        </div>
        <div className="exo-stat__foot">
          <span>{t('excursions.ops.s4.foot')}</span>
          <span className="exo-stat__foot-val">{formatNumber(unpaidCount, 0)}</span>
        </div>
        <div className="exo-stat__bar" aria-hidden="true">
          <div
            className={`exo-stat__bar-fill exo-stat__bar-fill--${collectionTone}`}
            style={{ width: `${Math.min(100, analytics.collection ?? 0)}%` }}
          />
        </div>
      </article>
    </div>
  );
}
