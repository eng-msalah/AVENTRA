import type { CurrencyCode } from '@/shared/types';
import { Msi } from '@/shared/components/ui';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatMoney, formatNumber } from '@/shared/utils/format';
import type { AirlinesAnalytics } from '../airlinesView';

interface AirlinesStatsProps {
  analytics: AirlinesAnalytics;
  airlinesCount: number;
  base: CurrencyCode;
}

export function AirlinesStats({ analytics, airlinesCount, base }: AirlinesStatsProps) {
  const { t } = useI18n();
  const currencies = useCurrencies();

  return (
    <div className="alc-stats">
      <article className="alc-stat">
        <span className="alc-stat__glow alc-stat__glow--p" aria-hidden="true" />
        <div className="alc-stat__top">
          <span className="alc-stat__label alc-label">{t('airlines.ops.s1.label')}</span>
          <Msi name="connecting_airports" size={20} cls="alc-stat__ic alc-stat__ic--p" />
        </div>
        <div className="alc-stat__body">
          <div className="alc-stat__valuerow">
            <span className="alc-stat__value">{formatNumber(analytics.activeAirlines, 0)}</span>
            <span className="alc-stat__unit alc-code">{t('airlines.ops.s1.unit')}</span>
          </div>
          <div className="alc-stat__sub">
            <span>
              {t('airlines.ops.s1.sub')
                .replace('{total}', formatNumber(airlinesCount, 0))
                .replace('{archived}', formatNumber(analytics.archivedCount, 0))}
            </span>
          </div>
        </div>
        <div className="alc-stat__foot">
          <span>{t('airlines.ops.s1.foot')}</span>
          <span className="alc-stat__foot-ok">{t('airlines.ops.s1.footOk')}</span>
        </div>
      </article>

      <article className="alc-stat">
        <span className="alc-stat__glow alc-stat__glow--s" aria-hidden="true" />
        <div className="alc-stat__top">
          <span className="alc-stat__label alc-label">{t('airlines.ops.s2.label')}</span>
          <Msi name="airline_seat_recline_extra" size={20} cls="alc-stat__ic alc-stat__ic--s" />
        </div>
        <div className="alc-stat__body">
          <div className="alc-stat__valuerow">
            <span className="alc-stat__value">{formatNumber(analytics.totalPassengers, 0)}</span>
            <span className="alc-stat__unit alc-code">{t('airlines.ops.s2.unit')}</span>
          </div>
          <div className="alc-stat__sub">
            <span>
              {t('airlines.ops.s2.sub').replace(
                '{flights}',
                formatNumber(analytics.totalFlights, 0),
              )}
            </span>
          </div>
        </div>
        <div className="alc-stat__foot">
          <span>{t('airlines.ops.s2.foot')}</span>
          <span className="alc-stat__foot-val">
            {analytics.topCarrier
              ? `${analytics.topCarrier.name} · ${formatNumber(analytics.topCarrier.share, 0)}%`
              : '—'}
          </span>
        </div>
        <div className="alc-stat__bar" aria-hidden="true">
          <div
            className="alc-stat__bar-fill alc-stat__bar-fill--s"
            style={{ width: `${Math.min(100, analytics.topCarrier?.share ?? 0)}%` }}
          />
        </div>
      </article>

      <article className="alc-stat">
        <span className="alc-stat__glow alc-stat__glow--t" aria-hidden="true" />
        <div className="alc-stat__top">
          <span className="alc-stat__label alc-label">{t('airlines.ops.s3.label')}</span>
          <Msi name="payments" size={20} cls="alc-stat__ic alc-stat__ic--t" />
        </div>
        <div className="alc-stat__body">
          <div className="alc-stat__valuerow">
            <span className="alc-stat__value" dir="ltr">
              {formatMoney(analytics.monthRevenue, base, currencies)}
            </span>
            <span className="alc-stat__unit alc-stat__unit--t alc-code">{base}</span>
          </div>
          <div className="alc-stat__sub">
            <span>
              {t('airlines.ops.s3.sub').replace(
                '{flights}',
                formatNumber(analytics.monthFlights, 0),
              )}
            </span>
          </div>
        </div>
        <div className="alc-stat__foot">
          <span>{t('airlines.ops.s3.foot')}</span>
          {analytics.trend ? (
            <span
              className="alc-stat__foot-val"
              style={{
                color: analytics.trend.up ? 'var(--c-secondary)' : 'var(--c-error)',
              }}
            >
              {analytics.trend.up ? '+' : '−'}
              {formatNumber(analytics.trend.pct, 1)}%
            </span>
          ) : (
            <span className="alc-stat__foot-val">—</span>
          )}
        </div>
      </article>

      <article className="alc-stat">
        <span className="alc-stat__glow alc-stat__glow--pf" aria-hidden="true" />
        <div className="alc-stat__top">
          <span className="alc-stat__label alc-label">{t('airlines.ops.s4.label')}</span>
          <Msi name="flight_takeoff" size={20} cls="alc-stat__ic alc-stat__ic--pf" />
        </div>
        <div className="alc-stat__body">
          <div className="alc-stat__valuerow">
            <span className="alc-stat__value">{formatNumber(analytics.totalFlights, 0)}</span>
            <span className="alc-stat__unit alc-stat__unit--muted alc-code">
              {t('airlines.ops.s4.unit')}
            </span>
          </div>
          <div className="alc-stat__sub">
            <span>
              {t('airlines.ops.s4.sub').replace(
                '{upcoming}',
                formatNumber(analytics.upcoming.length, 0),
              )}
            </span>
          </div>
        </div>
        <div className="alc-stat__foot">
          <span>{t('airlines.ops.s4.foot')}</span>
          <span className="alc-stat__foot-val">{formatNumber(analytics.archivedCount, 0)}</span>
        </div>
      </article>
    </div>
  );
}
