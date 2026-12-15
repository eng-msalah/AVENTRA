import type { CurrencyCode } from '@/shared/types';
import { Msi } from '@/shared/components/ui';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatMoney, formatNumber } from '@/shared/utils/format';
import type { FlightAnalytics } from '../flightsView';

interface FlightsStatsProps {
  analytics: FlightAnalytics;
  activeCount: number;
  flightsCount: number;
  upcomingCount: number;
  todayCount: number;
  completedCount: number;
  pendingCount: number;
  base: CurrencyCode;
}

export function FlightsStats({
  analytics,
  activeCount,
  flightsCount,
  upcomingCount,
  todayCount,
  completedCount,
  pendingCount,
  base,
}: FlightsStatsProps) {
  const { t } = useI18n();
  const currencies = useCurrencies();

  const collectionTone =
    analytics.collection === null || analytics.collection >= 95
      ? 's'
      : analytics.collection >= 60
        ? 'p'
        : 'e';

  return (
    <div className="flc-stats">
      <article className="flc-stat">
        <span className="flc-stat__glow flc-stat__glow--s" aria-hidden="true" />
        <div className="flc-stat__top">
          <span className="flc-stat__label flc-label">{t('flights.ops.s1.label')}</span>
          <Msi name="radar" size={20} cls="flc-stat__ic flc-stat__ic--s" />
        </div>
        <div className="flc-stat__body">
          <div className="flc-stat__valuerow">
            <span className="flc-stat__value">{formatNumber(activeCount, 0)}</span>
            <span className="flc-stat__unit flc-code">{t('flights.ops.s1.unit')}</span>
          </div>
          <div className="flc-stat__sub">
            <span className="flc-stat__subok">
              {formatNumber(upcomingCount, 0)} {t('flights.ops.s1.upcoming')}
            </span>
            <span className="flc-stat__sep">•</span>
            <span className="flc-stat__subp">
              {formatNumber(todayCount, 0)} {t('flights.ops.s1.today')}
            </span>
            <span className="flc-stat__sep">•</span>
            <span>
              {formatNumber(completedCount, 0)} {t('flights.ops.s1.completed')}
            </span>
          </div>
        </div>
        <div className="flc-stat__foot">
          <span>{t('flights.ops.s1.foot')}</span>
          <span className="flc-stat__foot-val">{formatNumber(flightsCount, 0)}</span>
        </div>
      </article>

      <article className="flc-stat">
        <span className="flc-stat__glow flc-stat__glow--p" aria-hidden="true" />
        <div className="flc-stat__top">
          <span className="flc-stat__label flc-label">{t('flights.ops.s2.label')}</span>
          <Msi name="airline_seat_recline_normal" size={20} cls="flc-stat__ic flc-stat__ic--p" />
        </div>
        <div className="flc-stat__body">
          <div className="flc-stat__valuerow">
            <span className="flc-stat__value">{formatNumber(analytics.seats, 0)}</span>
            <span className="flc-stat__unit flc-code">{t('flights.ops.s2.unit')}</span>
          </div>
          <div className="flc-stat__sub">
            <span>
              {t('flights.ops.s2.sub').replace('{avg}', formatNumber(analytics.avgPax, 1))}
            </span>
            <span className="flc-stat__sep">•</span>
            <span className="flc-stat__subok">
              {t('flights.ops.s2.roundtrip').replace(
                '{count}',
                formatNumber(analytics.roundTrip, 0),
              )}
            </span>
          </div>
        </div>
        <div className="flc-stat__foot">
          <span>{t('flights.ops.s2.foot')}</span>
          <span className="flc-stat__foot-val">
            {analytics.roundTripPct !== null
              ? `${formatNumber(analytics.roundTripPct, 0)}%`
              : '—'}
          </span>
        </div>
        <div className="flc-stat__bar" aria-hidden="true">
          <div
            className="flc-stat__bar-fill flc-stat__bar-fill--p"
            style={{ width: `${Math.min(100, analytics.roundTripPct ?? 0)}%` }}
          />
        </div>
      </article>

      <article className="flc-stat">
        <span className="flc-stat__glow flc-stat__glow--t" aria-hidden="true" />
        <div className="flc-stat__top">
          <span className="flc-stat__label flc-label">{t('flights.ops.s3.label')}</span>
          <Msi name="payments" size={20} cls="flc-stat__ic flc-stat__ic--t" />
        </div>
        <div className="flc-stat__body">
          <div className="flc-stat__valuerow">
            <span className="flc-stat__value" dir="ltr">
              {formatMoney(analytics.revenue, base, currencies)}
            </span>
            <span className="flc-stat__unit flc-stat__unit--t flc-code">{base}</span>
          </div>
          <div className="flc-stat__sub">
            <span>
              {t('flights.ops.s3.profit').replace(
                '{amount}',
                formatMoney(analytics.profit, base, currencies),
              )}
            </span>
            <span className="flc-stat__sep">•</span>
            <span className="flc-stat__subp">
              {t('flights.ops.s3.yield').replace(
                '{value}',
                formatMoney(analytics.yieldPerSeat, base, currencies),
              )}
            </span>
          </div>
        </div>
        <div className="flc-stat__foot">
          <span>{t('flights.ops.s3.foot')}</span>
          <span className="flc-stat__foot-ok">
            {analytics.margin !== null ? `${formatNumber(analytics.margin, 1)}%` : '—'}
          </span>
        </div>
      </article>

      <article className="flc-stat">
        <span className="flc-stat__glow flc-stat__glow--e" aria-hidden="true" />
        <div className="flc-stat__top">
          <span className="flc-stat__label flc-label">{t('flights.ops.s4.label')}</span>
          <Msi name="verified" size={20} cls="flc-stat__ic flc-stat__ic--e" />
        </div>
        <div className="flc-stat__body">
          <div className="flc-stat__valuerow">
            <span
              className={`flc-stat__value${collectionTone === 'e' ? ' flc-stat__value--e' : ''}`}
            >
              {analytics.collection !== null
                ? `${formatNumber(analytics.collection, 1)}%`
                : '—'}
            </span>
            <span className="flc-stat__unit flc-stat__unit--muted flc-code">
              {t('flights.ops.s4.unit')}
            </span>
          </div>
          <div className="flc-stat__sub">
            <span>
              {t('flights.ops.s4.collected').replace(
                '{amount}',
                formatMoney(analytics.paidBase, base, currencies),
              )}
            </span>
            <span className="flc-stat__sep">•</span>
            <span>
              {t('flights.ops.s4.outstanding').replace(
                '{amount}',
                formatMoney(analytics.outstandingBase, base, currencies),
              )}
            </span>
          </div>
        </div>
        <div className="flc-stat__foot">
          <span>{t('flights.ops.s4.foot')}</span>
          <span className="flc-stat__foot-val">{formatNumber(pendingCount, 0)}</span>
        </div>
        <div className="flc-stat__bar" aria-hidden="true">
          <div
            className={`flc-stat__bar-fill flc-stat__bar-fill--${collectionTone}`}
            style={{ width: `${Math.min(100, analytics.collection ?? 0)}%` }}
          />
        </div>
      </article>
    </div>
  );
}
