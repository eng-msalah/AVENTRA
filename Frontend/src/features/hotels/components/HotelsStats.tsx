import type { CurrencyCode } from '@/shared/types';
import { Msi } from '@/shared/components/ui';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatMoney, formatNumber } from '@/shared/utils/format';
import type { HotelAnalytics } from '../hotelsView';
import { hotelLowestRate } from '../hotelsView';

interface HotelsStatsProps {
  activeCount: number;
  expiredCount: number;
  archivedCount: number;
  distinctCities: number;
  analytics: HotelAnalytics;
  lowestPortfolioRate: ReturnType<typeof hotelLowestRate>;
  base: CurrencyCode;
}

export function HotelsStats({
  activeCount,
  expiredCount,
  archivedCount,
  distinctCities,
  analytics,
  lowestPortfolioRate,
  base,
}: HotelsStatsProps) {
  const { t } = useI18n();
  const currencies = useCurrencies();

  return (
    <div className="htl-stats">
      <article className="htl-stat">
        <span className="htl-stat__barline htl-stat__barline--p" aria-hidden="true" />
        <span className="htl-stat__glow htl-stat__glow--p" aria-hidden="true" />
        <div className="htl-stat__top">
          <span className="htl-stat__label htl-label">{t('hotels.ops.s1.label')}</span>
          <Msi name="apartment" size={20} cls="htl-stat__ic htl-stat__ic--p" />
        </div>
        <div className="htl-stat__body">
          <div className="htl-stat__valuerow">
            <span className="htl-stat__value">{formatNumber(activeCount, 0)}</span>
            <span className="htl-stat__unit htl-code">{t('hotels.ops.s1.unit')}</span>
          </div>
          <div className="htl-stat__sub">
            <span className="htl-stat__subok">
              {t('hotels.ops.s1.roomTypes').replace(
                '{count}',
                formatNumber(analytics.totalRoomTypes, 0),
              )}
            </span>
            <span className="htl-stat__sep">•</span>
            <span className="htl-stat__subp">
              {t('hotels.ops.s1.cities').replace('{count}', formatNumber(distinctCities, 0))}
            </span>
          </div>
        </div>
        <div className="htl-stat__foot">
          <span>{t('hotels.ops.s1.foot')}</span>
          <span className="htl-stat__foot-val">
            {expiredCount > 0
              ? t('hotels.ops.s1.expired').replace('{count}', formatNumber(expiredCount, 0))
              : t('hotels.ops.s1.archived').replace('{count}', formatNumber(archivedCount, 0))}
          </span>
        </div>
      </article>

      <article className="htl-stat">
        <span className="htl-stat__barline htl-stat__barline--s" aria-hidden="true" />
        <span className="htl-stat__glow htl-stat__glow--s" aria-hidden="true" />
        <div className="htl-stat__top">
          <span className="htl-stat__label htl-label">{t('hotels.ops.s2.label')}</span>
          <Msi name="hotel_class" size={20} cls="htl-stat__ic htl-stat__ic--s" />
        </div>
        <div className="htl-stat__body">
          <div className="htl-stat__valuerow">
            <span className="htl-stat__value">{formatNumber(analytics.totalRoomTypes, 0)}</span>
            <span className="htl-stat__unit htl-code">{t('hotels.ops.s2.unit')}</span>
          </div>
          <div className="htl-stat__sub">
            <span>
              {t('hotels.ops.s2.photos').replace(
                '{count}',
                formatNumber(analytics.totalPhotos, 0),
              )}
            </span>
            <span className="htl-stat__sep">•</span>
            <span className="htl-stat__subok">
              {t('hotels.ops.s2.rateSheets').replace(
                '{count}',
                formatNumber(analytics.totalRateSheets, 0),
              )}
            </span>
          </div>
        </div>
        <div className="htl-stat__foot">
          <span>{t('hotels.ops.s2.foot')}</span>
          <span className="htl-stat__foot-val" dir="ltr">
            {lowestPortfolioRate
              ? formatMoney(
                  lowestPortfolioRate.cost,
                  lowestPortfolioRate.costCurrency,
                  currencies,
                )
              : '—'}
          </span>
        </div>
      </article>

      <article className="htl-stat">
        <span className="htl-stat__barline htl-stat__barline--t" aria-hidden="true" />
        <span className="htl-stat__glow htl-stat__glow--t" aria-hidden="true" />
        <div className="htl-stat__top">
          <span className="htl-stat__label htl-label">{t('hotels.ops.s3.label')}</span>
          <Msi name="account_balance" size={20} cls="htl-stat__ic htl-stat__ic--t" />
        </div>
        <div className="htl-stat__body">
          <div className="htl-stat__valuerow">
            <span className="htl-stat__value" dir="ltr">
              {analytics.costKnown ? formatMoney(analytics.totalCostBase, base, currencies) : '—'}
            </span>
            <span className="htl-stat__unit htl-stat__unit--t htl-code">{base}</span>
          </div>
          <div className="htl-stat__sub">
            <span>
              {t('hotels.ops.s3.revenue').replace(
                '{amount}',
                formatMoney(analytics.totalRevenueBase, base, currencies),
              )}
            </span>
            <span className="htl-stat__sep">•</span>
            <span className="htl-stat__subp">
              {t('hotels.ops.s3.cost').replace(
                '{amount}',
                formatMoney(analytics.profitBase ?? 0, base, currencies),
              )}
            </span>
          </div>
        </div>
        <div className="htl-stat__foot">
          <span>{t('hotels.ops.s3.foot')}</span>
          <span className="htl-stat__foot-ok">
            {analytics.margin !== null ? `${formatNumber(analytics.margin, 1)}%` : '—'}
          </span>
        </div>
      </article>

      <article className="htl-stat">
        <span className="htl-stat__barline htl-stat__barline--pf" aria-hidden="true" />
        <span className="htl-stat__glow htl-stat__glow--pf" aria-hidden="true" />
        <div className="htl-stat__top">
          <span className="htl-stat__label htl-label">{t('hotels.ops.s4.label')}</span>
          <Msi name="star" size={20} cls="htl-stat__ic htl-stat__ic--pf" />
        </div>
        <div className="htl-stat__body">
          <div className="htl-stat__valuerow">
            <span className="htl-stat__value">{formatNumber(analytics.arrivalsToday.length, 0)}</span>
            <span className="htl-stat__unit htl-code">{t('hotels.ops.s4.unit')}</span>
          </div>
          <div className="htl-stat__sub">
            <span>
              {t('hotels.ops.s4.guests').replace(
                '{count}',
                formatNumber(analytics.guestsToday, 0),
              )}
            </span>
            <span className="htl-stat__sep">•</span>
            <span>
              {t('hotels.ops.s4.rooms').replace(
                '{count}',
                formatNumber(analytics.roomsToday, 0),
              )}
            </span>
          </div>
        </div>
        <div className="htl-stat__foot">
          <span>
            {t('hotels.ops.s4.upcoming').replace(
              '{count}',
              formatNumber(analytics.upcomingArrivals.length, 0),
            )}
          </span>
          <Msi name="verified" size={16} cls="htl-stat__ic--pf" />
        </div>
      </article>
    </div>
  );
}
