import type { CurrencyCode, TouristCity } from '@/shared/types';
import { Msi } from '@/shared/components/ui';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useI18n } from '@/shared/hooks/useI18n';
import { todayIso } from '@/shared/utils/auth/expiry';
import { cityLabel } from '@/shared/utils/geo/egyptCities';
import { formatDate, formatMoney, formatNumber } from '@/shared/utils/format';
import {
  RADAR_POS,
  RADAR_TONES,
  acronym,
  type HotelAnalytics,
} from '../hotelsView';

interface HotelsSidebarProps {
  analytics: HotelAnalytics;
  activeCount: number;
  hotelsCount: number;
  expiredCount: number;
  archivedCount: number;
  base: CurrencyCode;
  cities: TouristCity[];
}

export function HotelsSidebar({
  analytics,
  activeCount,
  hotelsCount,
  expiredCount,
  archivedCount,
  base,
  cities,
}: HotelsSidebarProps) {
  const { t, lang } = useI18n();
  const currencies = useCurrencies();
  const today = todayIso();

  return (
    <div className="htl-side">
      <section className="htl-panel">
        <div className="htl-panel__head">
          <h3 className="htl-panel__title">
            <Msi name="radar" size={20} cls="htl-panel__title-ic htl-panel__title-ic--s" />
            {t('hotels.ops.radar.title')}
          </h3>
          <span className="htl-panel__tag htl-code">{t('hotels.ops.radar.tag')}</span>
        </div>
        <div className="htl-radar__wrap">
          <div className="htl-radar">
            <svg className="htl-radar__svg" viewBox="0 0 300 180" fill="none">
              <circle
                cx="150"
                cy="90"
                r="30"
                stroke="currentColor"
                strokeWidth="1"
                strokeDasharray="2 4"
              />
              <circle
                cx="150"
                cy="90"
                r="60"
                stroke="currentColor"
                strokeWidth="1"
                strokeDasharray="2 4"
              />
              <circle cx="150" cy="90" r="85" stroke="currentColor" strokeWidth="0.75" />
              <line x1="150" y1="0" x2="150" y2="180" stroke="currentColor" strokeWidth="0.5" />
              <line x1="0" y1="90" x2="300" y2="90" stroke="currentColor" strokeWidth="0.5" />
              <g className="htl-radar__sweep">
                <path
                  d="M 150 90 L 220 30 A 85 85 0 0 1 235 90 Z"
                  fill="url(#htlRadarGradient)"
                  opacity="0.35"
                />
                <line
                  x1="150"
                  y1="90"
                  x2="234"
                  y2="90"
                  stroke="#4fdbc8"
                  strokeWidth="1"
                  opacity="0.6"
                />
              </g>
              <defs>
                <linearGradient id="htlRadarGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#4fdbc8" />
                  <stop offset="100%" stopColor="transparent" />
                </linearGradient>
              </defs>
            </svg>
            {analytics.cityDistribution.slice(0, 4).map((c, i) => {
              const pos = RADAR_POS[i];
              const tone = RADAR_TONES[i];
              const share =
                activeCount > 0 ? Math.round((c.count / activeCount) * 100) : 0;
              return (
                <div key={c.city || i} className="htl-hotspot" style={pos}>
                  <span className={`htl-hotspot__dot htl-hotspot__dot--${tone}`}>
                    {i === 0 && <span className="htl-hotspot__ping" aria-hidden="true" />}
                  </span>
                  <span className="htl-hotspot__label" dir="ltr">
                    {c.city ? acronym(cityLabel(c.city, lang, cities)) : '—'}: {share}%
                  </span>
                </div>
              );
            })}
          </div>
          {analytics.cityDistribution.length === 0 && (
            <div className="htl-radar__empty">{t('hotels.ops.radar.empty')}</div>
          )}
        </div>
        <div className="htl-meters">
          <div className="htl-meter">
            <span className="htl-meter__label htl-label">{t('hotels.ops.radar.topRegion')}</span>
            <span className="htl-meter__val">
              {analytics.cityDistribution[0]
                ? cityLabel(analytics.cityDistribution[0].city, lang, cities) || '—'
                : '—'}
            </span>
            <span className="htl-meter__sub">
              {analytics.cityDistribution[0]
                ? t('hotels.ops.radar.hotels').replace(
                    '{count}',
                    formatNumber(analytics.cityDistribution[0].count, 0),
                  )
                : '—'}
            </span>
          </div>
          <div className="htl-meter">
            <span className="htl-meter__label htl-label">
              {t('hotels.ops.radar.roomTypes')}
            </span>
            <span className="htl-meter__val">{formatNumber(analytics.totalRoomTypes, 0)}</span>
            <span className="htl-meter__sub htl-meter__sub--p">
              {t('hotels.ops.radar.photos').replace(
                '{count}',
                formatNumber(analytics.totalPhotos, 0),
              )}
            </span>
          </div>
        </div>
      </section>

      <section className="htl-panel">
        <div className="htl-panel__head">
          <h3 className="htl-panel__title">
            <Msi name="shield" size={20} cls="htl-panel__title-ic" />
            {t('hotels.ops.gateway.title')}
          </h3>
          <Msi name="sync" size={18} cls="htl-panel__title-ic--s" />
        </div>
        <div className="htl-gateway">
          <div className="htl-gateway__row">
            <div className="htl-gateway__l">
              <span className="htl-gateway__label htl-label">
                {t('hotels.ops.gateway.bookings')}
              </span>
              <span className="htl-gateway__val">{t('hotels.ops.gateway.bookingsSub')}</span>
            </div>
            <span className="htl-gateway__r">{formatNumber(analytics.linked, 0)}</span>
          </div>
          <div className="htl-gateway__row">
            <div className="htl-gateway__l">
              <span className="htl-gateway__label htl-label">
                {t('hotels.ops.gateway.cost')}
              </span>
              <span className="htl-gateway__val">{t('hotels.ops.gateway.costSub')}</span>
            </div>
            <span className="htl-gateway__r htl-gateway__r--p" dir="ltr">
              {analytics.costKnown ? formatMoney(analytics.totalCostBase, base, currencies) : '—'}
            </span>
          </div>
          <div className="htl-gateway__row">
            <div className="htl-gateway__l">
              <span className="htl-gateway__label htl-label">
                {t('hotels.ops.gateway.rateSheets')}
              </span>
              <span className="htl-gateway__val">
                {t('hotels.ops.gateway.rateSheetsSub')}
              </span>
            </div>
            <span className="htl-gateway__badge">
              {formatNumber(analytics.totalRateSheets, 0)}
            </span>
          </div>
        </div>
      </section>

      <section className="htl-panel">
        <div className="htl-panel__head">
          <h3 className="htl-panel__title">
            <Msi name="concierge" size={20} cls="htl-panel__title-ic htl-panel__title-ic--s" />
            {t('hotels.ops.arrivals.title')}
          </h3>
          <span className="htl-panel__tag htl-code">
            {t('hotels.ops.arrivals.fasttrack').replace(
              '{count}',
              formatNumber(analytics.arrivalsToday.length, 0),
            )}
          </span>
        </div>
        {analytics.arrivalsToday.length + analytics.upcomingArrivals.length === 0 ? (
          <p className="htl-arrivals__empty">{t('hotels.ops.arrivals.empty')}</p>
        ) : (
          <div className="htl-arrivals">
            {[...analytics.arrivalsToday, ...analytics.upcomingArrivals]
              .slice(0, 4)
              .map((b) => {
                const isToday = b.checkIn === today;
                const room = b.roomTypeName || b.roomType;
                return (
                  <div className="htl-arrival" key={b._id}>
                    <div className="htl-arrival__top">
                      <span className="htl-arrival__name">{b.clientName}</span>
                      <span className="htl-arrival__tag">
                        {isToday
                          ? t('hotels.ops.arrivals.today')
                          : t('hotels.ops.arrivals.upcoming')}
                      </span>
                    </div>
                    <span className="htl-arrival__sub">
                      {b.hotelName}
                      {room ? ` • ${room}` : ''}
                    </span>
                    <div className="htl-arrival__foot">
                      <span className="htl-arrival__meta">
                        <Msi name="calendar_month" size={14} />
                        <span dir="ltr">{formatDate(b.checkIn)}</span>
                      </span>
                      <span
                        className={`htl-arrival__status${
                          isToday ? '' : ' htl-arrival__status--p'
                        }`}
                      >
                        {t('hotels.ops.arrivals.guests').replace(
                          '{count}',
                          formatNumber(b.guests || 0, 0),
                        )}
                      </span>
                    </div>
                  </div>
                );
              })}
          </div>
        )}
      </section>

      <section className="htl-panel htl-panel--high">
        <div className="htl-ledger">
          <div className="htl-ledger__head htl-label">
            <span>{t('hotels.ops.summary.title')}</span>
            <span className="htl-ledger__dot" aria-hidden="true" />
          </div>
          <div className="htl-ledger__feed">
            <div className="htl-ledger__row">
              <span className="htl-ledger__row-label">{t('hotels.ops.summary.total')}</span>
              <span className="htl-ledger__row-val htl-ledger__row-val--p">
                {formatNumber(hotelsCount, 0)}
              </span>
            </div>
            <div className="htl-ledger__row">
              <span className="htl-ledger__row-label">{t('hotels.ops.summary.active')}</span>
              <span className="htl-ledger__row-val">{formatNumber(activeCount, 0)}</span>
            </div>
            <div className="htl-ledger__row">
              <span className="htl-ledger__row-label">{t('hotels.ops.summary.expired')}</span>
              <span className="htl-ledger__row-val htl-ledger__row-val--t">
                {formatNumber(expiredCount, 0)}
              </span>
            </div>
            <div className="htl-ledger__row">
              <span className="htl-ledger__row-label">{t('hotels.ops.summary.archived')}</span>
              <span className="htl-ledger__row-val htl-ledger__row-val--muted">
                {formatNumber(archivedCount, 0)}
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
