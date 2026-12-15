import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { CurrencyCode, Hotel, HotelStats, HotelStatsRange } from '@/shared/types';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import { updateHotel } from '@/features/hotels/hotelsSlice';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useExchangeRates } from '@/features/exchangeRates/useExchangeRates';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatDate, formatMoney, formatNumber } from '@/shared/utils/format';
import { isExpired } from '@/shared/utils/auth/expiry';
import { cityLabel } from '@/shared/utils/geo/egyptCities';
import { fetchHotelStats } from '@/features/hotels/hotelProfileApi';
import { isAdmin } from '@/shared/utils/auth/permissions';
import { exportHotelsToExcel } from '@/shared/utils/documents/excel';
import { resolveUploadUrl } from '@/shared/config';
import { HotelRoomsSection } from '@/features/hotels/components/HotelRoomsSection';
import { HotelRateSheetsSection } from '@/features/hotels/components/HotelRateSheetsSection';
import {
  RANGES,
  RANGE_LABEL_KEYS,
  buildChartData,
  buildCollectedBase,
  buildLinkedBookings,
  buildRateStats,
  buildRevenueBase,
  initialsOf,
  propertyCode,
  type DockTab,
} from '@/features/hotels/hotelProfileView';
import './hotelProfilePage.css';
import './hotelProfile.css';
import { Msi } from '@/shared/components/ui';

// `recharts` is only needed by the bookings chart, so the `charts` chunk is
// loaded through `import()` instead of blocking this route's own chunk.
const HotelBookingsChart = lazy(() => import('@/features/hotels/components/HotelBookingsChart'));

export default function HotelProfilePage() {
  const { t, lang } = useI18n();
  const { hotelId } = useParams<{ hotelId?: string }>();
  const dispatch = useAppDispatch();

  const base = useAppSelector((s) => s.settings.baseCurrency);
  const cities = useAppSelector((s) => s.cities.cities);
  const allBookings = useAppSelector((s) => s.bookings.bookings);
  const user = useAppSelector((s) => s.auth.user);
  const canManage = isAdmin(user);
  const { rates } = useExchangeRates();
  const currencies = useCurrencies();

  const [range, setRange] = useState<HotelStatsRange>('monthly');
  const [data, setData] = useState<{ hotel: Hotel; stats: HotelStats } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [activeTab, setActiveTab] = useState<DockTab>('rooms');
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    const run = async () => {
      if (!hotelId) {
        setError('NOT_FOUND');
        setLoading(false);
        return;
      }
      const res = await fetchHotelStats(hotelId, range);
      if (cancelled) return;
      if (res.ok && res.stats && res.hotel) {
        setData({ hotel: res.hotel, stats: res.stats });
      } else {
        setError(res.code ?? 'GENERIC');
        setData(null);
      }
      setLoading(false);
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [hotelId, range, retry]);

  const stats = data?.stats;
  const hotel = data?.hotel;

  const handleRoomsSave = (next: Hotel) => {
    dispatch(updateHotel(next));
    setData((d) => (d ? { ...d, hotel: next } : d));
  };

  const revenueBase = useMemo(
    () => buildRevenueBase(stats, base, rates),
    [stats, base, rates],
  );

  const collectedBase = useMemo(
    () => buildCollectedBase(stats, base, rates),
    [stats, base, rates],
  );

  const chartData = useMemo(
    () => buildChartData(stats, range, lang),
    [stats, range, lang],
  );

  const linkedBookings = useMemo(
    () => buildLinkedBookings(hotel, allBookings),
    [hotel, allBookings],
  );

  const rateStats = useMemo(
    () => buildRateStats(hotel, base, rates),
    [hotel, base, rates],
  );

  const total = stats?.total ?? 0;
  const byStatus = stats?.byStatus ?? { paid: 0, partial: 0, unpaid: 0 };
  const paidShare = total > 0 ? Math.max(0, Math.min(100, (byStatus.paid / total) * 100)) : 0;
  const outstandingBase = Math.max(0, revenueBase - collectedBase);
  const collectionRate = revenueBase > 0 ? Math.min(100, (collectedBase / revenueBase) * 100) : 0;

  const cityName = hotel ? (hotel.city ? cityLabel(hotel.city, lang, cities) : '') : '';
  const contractStatus = hotel?.archived ? 'archived' : isExpired(hotel?.expiresAt) ? 'expired' : 'active';
  const photoUrl = hotel?.photos?.[0]?.url ? resolveUploadUrl(hotel.photos[0].url) : '';
  const primaryEmail = hotel?.emails?.[0]?.address ?? '';

  const goTo = (id: DockTab) => {
    setActiveTab(id);
    document.getElementById(`htp-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleExport = async () => {
    if (!hotel || exporting) return;
    setExporting(true);
    try {
      await exportHotelsToExcel([hotel], linkedBookings, { base, rates, currencies });
    } finally {
      setExporting(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="htp-root">
        <div className="htp-shell">
          <div className="htp-state">
            <Msi name="progress_activity" size={24} cls="htp-state__icon" />
            <span className="htp-state__text">{t('common.loading')}</span>
          </div>
        </div>
      </div>
    );
  }

  if (error === 'NOT_FOUND' || error === 'NOT_FOUND_ERROR') {
    return (
      <div className="htp-root">
        <div className="htp-shell">
          <div className="htp-state">
            <Msi name="domain_disabled" size={24} cls="htp-state__icon" />
            <p className="htp-state__title">{t('hotelProfile.notFoundTitle')}</p>
            <p className="htp-state__text">{t('hotelProfile.notFoundSubtitle')}</p>
            <div className="htp-state__actions">
              <Link to="/hotels" className="htp-btn htp-btn--ghost">
                <Msi name="arrow_back" size={18} />
                {t('hotelProfile.backToHotels')}
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error === 'FORBIDDEN' || error === 'AUTHORIZATION_ERROR') {
    return (
      <div className="htp-root">
        <div className="htp-shell">
          <div className="htp-state">
            <Msi name="lock" size={24} cls="htp-state__icon" />
            <p className="htp-state__title">{t('hotelProfile.forbiddenTitle')}</p>
            <p className="htp-state__text">{t('hotelProfile.forbiddenSubtitle')}</p>
            <div className="htp-state__actions">
              <Link to="/hotels" className="htp-btn htp-btn--ghost">
                <Msi name="arrow_back" size={18} />
                {t('hotelProfile.backToHotels')}
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="htp-root">
        <div className="htp-shell">
          <div className="htp-state">
            <Msi name="error" size={24} cls="htp-state__icon" />
            <p className="htp-state__title">{t('hotelProfile.loadError')}</p>
            <p className="htp-state__text">{error}</p>
            <div className="htp-state__actions">
              <button type="button" className="htp-btn htp-btn--primary" onClick={() => setRetry((v) => v + 1)}>
                {t('hotelProfile.retry')}
              </button>
              <Link to="/hotels" className="htp-btn htp-btn--ghost">
                {t('hotelProfile.backToHotels')}
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!data || !hotel || !stats) {
    return (
      <div className="htp-root">
        <div className="htp-shell">
          <div className="htp-state">
            <Msi name="domain_disabled" size={24} cls="htp-state__icon" />
            <p className="htp-state__title">{t('hotelProfile.notFoundTitle')}</p>
            <p className="htp-state__text">{t('hotelProfile.notFoundSubtitle')}</p>
            <div className="htp-state__actions">
              <Link to="/hotels" className="htp-btn htp-btn--ghost">
                {t('hotelProfile.backToHotels')}
              </Link>
              <button type="button" className="htp-btn htp-btn--primary" onClick={() => setRetry((v) => v + 1)}>
                {t('hotelProfile.retry')}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const code = propertyCode(hotel, cityName);

  return (
    <div className="htp-root" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <div className="htp-shell">
        {/* 1. Command strip */}
        <header className="htp-head">
          <div className="htp-head__lead">
            <nav className="htp-crumb" aria-label="breadcrumb">
              <span>{t('hotels.profile.crumbOps')}</span>
              <span className="htp-crumb__sep">//</span>
              <Link to="/hotels" className="htp-crumb__link">{t('hotels.profile.crumbAllotments')}</Link>
              <span className="htp-crumb__sep">//</span>
              <Link to="/hotels" className="htp-crumb__link">{t('hotels.title')}</Link>
              <span className="htp-crumb__sep">//</span>
              <span className="htp-crumb__current">{hotel.hotelName}</span>
            </nav>
            <div className="htp-badges">
              <span className={`htp-status htp-status--${contractStatus}`}>
                <span className="htp-status__dot" />
                {contractStatus === 'active'
                  ? t('hotels.profile.statusActive')
                  : contractStatus === 'expired'
                    ? t('hotels.profile.statusExpired')
                    : t('hotels.profile.statusArchived')}
              </span>
              <span className="htp-badge htp-badge--secondary">
                <span className="htp-badge__dot htp-badge__dot--ping" />
                {t('hotels.profile.badgeBookings').replace('{count}', formatNumber(total, 0))}
              </span>
              {cityName && (
                <span className="htp-badge htp-badge--primary">
                  <Msi name="location_on" size={13} />
                  {cityName}
                </span>
              )}
              <span className="htp-badge htp-badge--ghost">
                {t('hotels.profile.badgeSince')} {formatDate(hotel.createdAt)}
              </span>
            </div>
          </div>
          <div className="htp-head__ctas">
            {canManage && (
              <Link to={`/hotels?hotel=${encodeURIComponent(hotel._id)}`} className="htp-btn htp-btn--ghost">
                <Msi name="edit_document" size={16} />
                {t('hotels.profile.editContract')}
              </Link>
            )}
            <button type="button" className="htp-btn htp-btn--ghost" disabled={exporting} onClick={() => void handleExport()}>
              <Msi name="download" size={16} />
              {t('hotels.profile.exportDossier')}
            </button>
            <Link to="/hotels" className="htp-btn htp-btn--primary">
              <Msi name="arrow_back" size={18} />
              {t('hotelProfile.backToHotels')}
            </Link>
          </div>
        </header>

        {/* 2. Hero property dossier */}
        <section className="htp-hero">
          <div
            className={`htp-hero__bg${photoUrl ? '' : ' htp-hero__bg--placeholder'}`}
            style={photoUrl ? { backgroundImage: `url('${photoUrl}')` } : undefined}
          />
          <div className="htp-hero__veil" />
          <div className="htp-hero__inner">
            <div className="htp-hero__main">
              <div className="htp-hero__idrow">
                <span className="htp-propid">{t('hotels.profile.propId')} // {code}</span>
                {hotel.phone && (
                  <>
                    <span className="htp-stat__sep">•</span>
                    <span className="htp-hero__loc" dir="ltr">{hotel.phone}</span>
                  </>
                )}
                {cityName && (
                  <>
                    <span className="htp-stat__sep">•</span>
                    <span className="htp-hero__loc">{cityName}</span>
                  </>
                )}
              </div>
              <h1 className="htp-hero__title">{hotel.hotelName}</h1>
              <p className="htp-hero__desc">
                {hotel.notes ||
                  t('hotels.profile.heroDesc')
                    .replace('{rooms}', formatNumber(rateStats.count, 0))
                    .replace('{meals}', formatNumber(rateStats.mealPlans, 0))}
              </p>
              <div className="htp-hero__badges">
                <span className="htp-hero__badge">
                  <Msi name="bed" size={15} />
                  {t('hotels.profile.capRooms').replace('{count}', formatNumber(rateStats.count, 0))}
                </span>
                {rateStats.mealPlans > 0 && (
                  <span className="htp-hero__badge">
                    <Msi name="restaurant" size={15} />
                    {t('hotels.profile.capMeals').replace('{count}', formatNumber(rateStats.mealPlans, 0))}
                  </span>
                )}
                <span className="htp-hero__badge">
                  <Msi name="photo_library" size={15} />
                  {t('hotels.profile.capPhotos').replace('{count}', formatNumber(hotel.photos?.length ?? 0, 0))}
                </span>
                <span className="htp-hero__badge">
                  <Msi name="description" size={15} />
                  {t('hotels.profile.capRateSheets').replace('{count}', formatNumber(hotel.rateSheets?.length ?? 0, 0))}
                </span>
              </div>
            </div>

            <aside className="htp-hero__aside">
              {(hotel.contactPerson || hotel.phone) && (
                <div className="htp-contact">
                  <div className="htp-contact__avatar">
                    {initialsOf(hotel.contactPerson || hotel.hotelName)}
                    <span className="htp-contact__avatar-dot" />
                  </div>
                  <div className="htp-contact__body">
                    <div className="htp-contact__top">
                      <span className="htp-contact__name">{hotel.contactPerson || hotel.hotelName}</span>
                      {contractStatus === 'active' && (
                        <span className="htp-contact__rate">{t('hotels.profile.verified')}</span>
                      )}
                    </div>
                    <span className="htp-contact__role">{t('hotels.profile.contactRole')}</span>
                    {hotel.phone && <span className="htp-contact__line">{hotel.phone}</span>}
                  </div>
                </div>
              )}
              {primaryEmail && (
                <div className="htp-contact">
                  <div className="htp-contact__avatar">
                    <Msi name="mail" size={20} />
                  </div>
                  <div className="htp-contact__body">
                    <div className="htp-contact__top">
                      <span className="htp-contact__name">{t('hotels.profile.emailsTitle')}</span>
                    </div>
                    <div className="htp-contact__emails">
                      {(hotel.emails ?? []).slice(0, 3).map((e) => (
                        <span key={e.address} className="htp-contact__email">{e.address}</span>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </aside>
          </div>
        </section>

        {/* 3. Telemetry bar */}
        <div className="htp-stats">
          <div className="htp-stat">
            <div className="htp-stat__top">
              <span className="htp-stat__label">{t('hotels.profile.k1Label')}</span>
              <Msi name="notification_important" size={18} style={{ color: 'var(--c-error)' }} />
            </div>
            <div>
              <div className="htp-stat__value">
                <strong>{formatNumber(total, 0)}</strong>
                <span className="htp-stat__unit">{t('hotels.profile.k1Unit')}</span>
              </div>
              <div className="htp-stat__sub">
                <span className={`htp-stat__dot${byStatus.unpaid > 0 ? ' htp-stat__dot--ping' : ' htp-stat__dot--ok'}`} />
                {t('hotels.profile.k1Sub')
                  .replace('{paid}', formatNumber(byStatus.paid, 0))
                  .replace('{partial}', formatNumber(byStatus.partial, 0))
                  .replace('{unpaid}', formatNumber(byStatus.unpaid, 0))}
              </div>
            </div>
            <div className="htp-progress">
              <div
                className={`htp-progress__fill${paidShare < 60 ? ' htp-progress__fill--warn' : ''}`}
                style={{ width: `${paidShare}%` }}
              />
            </div>
          </div>

          <div className="htp-stat">
            <div className="htp-stat__top">
              <span className="htp-stat__label">{t('hotels.profile.k2Label')}</span>
              <Msi name="payments" size={18} style={{ color: 'var(--c-primary)' }} />
            </div>
            <div>
              <div className="htp-stat__value">
                <strong>{rateStats.avg > 0 ? formatMoney(rateStats.avg, base, currencies) : '—'}</strong>
                <span className="htp-stat__unit">{base}</span>
              </div>
              <div className="htp-stat__sub htp-stat__sub--ok">
                {rateStats.lowest != null
                  ? t('hotels.profile.k2Lowest').replace('{amount}', formatMoney(rateStats.lowest, base, currencies))
                  : t('hotels.profile.k2NoRates')}
              </div>
            </div>
            <div className="htp-stat__foot">
              <span>{t('hotels.profile.k2Foot')}</span>
              <span className="htp-mono">{formatNumber(rateStats.count, 0)}</span>
            </div>
          </div>

          <div className="htp-stat">
            <div className="htp-stat__top">
              <span className="htp-stat__label">{t('hotels.profile.k3Label')}</span>
              <Msi name="lock_clock" size={18} style={{ color: 'var(--c-secondary)' }} />
            </div>
            <div>
              <div className="htp-stat__value">
                <strong>{formatMoney(revenueBase, base, currencies)}</strong>
                <span className="htp-stat__unit">{base}</span>
              </div>
              <div className="htp-stat__sub htp-stat__sub--ok">
                <Msi name="savings" size={14} />
                {t('hotels.profile.k3Collected').replace('{amount}', formatMoney(collectedBase, base, currencies))}
              </div>
            </div>
            <div className="htp-stat__foot">
              <span>{t('hotelProfile.statsCollected')}</span>
              <span className="htp-stat__foot--ok">{formatNumber(collectionRate, 1)}%</span>
            </div>
          </div>

          <div className="htp-stat">
            <div className="htp-stat__top">
              <span className="htp-stat__label">{t('hotels.profile.k4Label')}</span>
              <Msi name="description" size={18} style={{ color: contractStatus === 'expired' ? 'var(--c-error)' : 'var(--c-primary)' }} />
            </div>
            <div>
              <div className="htp-stat__value">
                <strong>{formatNumber(hotel.rateSheets?.length ?? 0, 0)}</strong>
                <span className="htp-stat__unit">{t('hotels.profile.k4Unit')}</span>
              </div>
              <div className="htp-stat__sub">
                {t('hotels.profile.k4Sub')
                  .replace('{photos}', formatNumber(hotel.photos?.length ?? 0, 0))
                  .replace('{rooms}', formatNumber(rateStats.count, 0))}
              </div>
            </div>
            <div className="htp-stat__foot">
              <span>{t('hotels.profile.k4Foot')}</span>
              <span className={contractStatus === 'expired' ? '' : 'htp-stat__foot--ok'}>
                {hotel.expiresAt ? formatDate(hotel.expiresAt) : t('hotels.profile.noExpiry')}
              </span>
            </div>
          </div>
        </div>

        {/* 4. Sub-navigation dock */}
        <nav className="htp-dock" aria-label={t('hotels.profile.dockLabel')}>
          <button
            type="button"
            className={`htp-dock__btn${activeTab === 'rooms' ? ' htp-dock__btn--active' : ''}`}
            onClick={() => goTo('rooms')}
          >
            <Msi name="grid_view" size={16} />
            {t('hotels.profile.dockRooms')}
          </button>
          <button
            type="button"
            className={`htp-dock__btn${activeTab === 'chart' ? ' htp-dock__btn--active' : ''}`}
            onClick={() => goTo('chart')}
          >
            <Msi name="monitoring" size={16} />
            {t('hotels.profile.dockTrend')}
          </button>
          <button
            type="button"
            className={`htp-dock__btn${activeTab === 'bookings' ? ' htp-dock__btn--active' : ''}`}
            onClick={() => goTo('bookings')}
          >
            <Msi name="hotel" size={16} />
            {t('hotels.profile.dockBookings')}
            <span className="htp-dock__count">{formatNumber(total, 0)}</span>
          </button>
          <button
            type="button"
            className={`htp-dock__btn${activeTab === 'rates' ? ' htp-dock__btn--active' : ''}`}
            onClick={() => goTo('rates')}
          >
            <Msi name="description" size={16} />
            {t('hotel.rateSheets')}
            <span className="htp-dock__count">{formatNumber(hotel.rateSheets?.length ?? 0, 0)}</span>
          </button>
        </nav>

        {/* 5. Content grid */}
        <div className="htp-grid">
          <div className="htp-col-main">
            <div id="htp-rooms">
              <HotelRoomsSection hotel={hotel} onSave={handleRoomsSave} readOnly={!canManage} />
            </div>

            <section id="htp-chart" className="htp-panel">
              <div className="htp-panel__head">
                <div>
                  <h2 className="htp-panel__title">
                    <Msi name="monitoring" size={18} />
                    {t('hotelProfile.bookingsOverTime')}
                  </h2>
                  <p className="htp-panel__sub">{t('hotels.profile.chartSub')}</p>
                </div>
                <div className="htp-ranges" role="group" aria-label={t('hotelProfile.bookingsOverTime')}>
                  {RANGES.map((r) => (
                    <button
                      key={r}
                      type="button"
                      className={`htp-ranges__btn${range === r ? ' htp-ranges__btn--active' : ''}`}
                      onClick={() => setRange(r)}
                    >
                      {t(RANGE_LABEL_KEYS[r])}
                    </button>
                  ))}
                </div>
              </div>
              <div className="htp-chart">
                {chartData.some((p) => p.count > 0) ? (
                  <Suspense fallback={<div className="htp-chart__ph" aria-hidden="true" />}>
                    <HotelBookingsChart data={chartData} lang={lang} t={t} />
                  </Suspense>
                ) : (
                  <div className="htp-chart__empty">{t('hotelProfile.noChartData')}</div>
                )}
              </div>
            </section>

            <section id="htp-bookings" className="htp-panel">
              <div className="htp-panel__head">
                <div>
                  <h2 className="htp-panel__title">
                    <Msi name="hotel" size={18} />
                    {t('hotelProfile.recentBookings')}
                  </h2>
                  <p className="htp-panel__sub">{t('hotels.profile.recentSub')}</p>
                </div>
                <span className="htp-panel__tag">
                  {t('hotels.profile.recentTag').replace('{count}', formatNumber(total, 0))}
                </span>
              </div>
              {stats.recentBookings.length === 0 ? (
                <div className="htp-empty">
                  <p className="htp-empty__title">{t('hotelProfile.noBookingsTitle')}</p>
                  <p className="htp-empty__sub">{t('hotelProfile.noBookingsSubtitle')}</p>
                </div>
              ) : (
                <div className="htp-table-wrap">
                  <table className="htp-table">
                    <thead>
                      <tr>
                        <th>{t('table.bookingNumber')}</th>
                        <th>{t('table.client')}</th>
                        <th>{t('table.checkIn')}</th>
                        <th>{t('table.totalAmount')}</th>
                        <th>{t('table.status')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stats.recentBookings.map((b) => (
                        <tr key={b._id}>
                          <td data-label={t('table.bookingNumber')} data-primary="true">
                            <Link to={`/bookings?booking=${encodeURIComponent(b._id)}`} className="htp-table__link" dir="ltr">
                              {b.bookingNumber || b._id}
                            </Link>
                          </td>
                          <td data-label={t('table.client')}>{b.clientName || '—'}</td>
                          <td data-label={t('table.checkIn')}>{b.checkIn ? formatDate(b.checkIn) : '—'}</td>
                          <td dir="ltr" data-label={t('table.totalAmount')}>
                            {b.totalAmount != null && b.totalCurrency
                              ? formatMoney(b.totalAmount, b.totalCurrency as CurrencyCode, currencies)
                              : '—'}
                          </td>
                          <td data-label={t('table.status')}>
                            <span className={`htp-status htp-status--${b.status}`}>
                              <span className="htp-status__dot" />
                              {t(
                                b.status === 'paid'
                                  ? 'hotels.profile.statusPaid'
                                  : b.status === 'partial'
                                    ? 'hotels.profile.statusPartial'
                                    : 'hotels.profile.statusUnpaid',
                              )}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <div id="htp-rates">
              <HotelRateSheetsSection hotel={hotel} onSave={handleRoomsSave} readOnly={!canManage} />
            </div>
          </div>

          <aside className="htp-col-side">
            <section className="htp-panel">
              <div className="htp-panel__head">
                <h3 className="htp-panel__title">
                  <Msi name="tune" size={18} />
                  {t('hotels.profile.controlTitle')}
                </h3>
                <span className={`htp-status htp-status--${contractStatus}`}>
                  <span className="htp-status__dot" />
                  {contractStatus === 'active'
                    ? t('hotels.profile.statusActive')
                    : contractStatus === 'expired'
                      ? t('hotels.profile.statusExpired')
                      : t('hotels.profile.statusArchived')}
                </span>
              </div>
              <div className="htp-dispatch">
                {canManage && (
                  <Link to={`/hotels?hotel=${encodeURIComponent(hotel._id)}`} className="htp-dispatch__btn">
                    <Msi name="edit_document" size={16} />
                    <span>{t('hotels.profile.editContract')}</span>
                    <Msi name="arrow_forward" size={16} cls="htp-dispatch__arrow" />
                  </Link>
                )}
                <button type="button" className="htp-dispatch__btn" disabled={exporting} onClick={() => void handleExport()}>
                  <Msi name="download" size={16} />
                  <span>{t('hotels.profile.exportDossier')}</span>
                  <Msi name="arrow_forward" size={16} cls="htp-dispatch__arrow" />
                </button>
                <Link to="/hotels" className="htp-dispatch__btn htp-dispatch__btn--primary">
                  <Msi name="arrow_back" size={16} />
                  <span>{t('hotelProfile.backToHotels')}</span>
                  <Msi name="arrow_forward" size={16} cls="htp-dispatch__arrow" />
                </Link>
              </div>
              <span className={`htp-dispatch__note${contractStatus === 'expired' ? ' htp-dispatch__note--danger' : ''}`}>
                <Msi name={contractStatus === 'expired' ? 'error' : 'verified_user'} size={16} />
                {contractStatus === 'expired'
                  ? t('hotels.profile.expiredNote')
                  : t('hotels.profile.escrowNote')}
              </span>
            </section>

            <section className="htp-panel">
              <div className="htp-panel__head">
                <h3 className="htp-panel__title">
                  <Msi name="cloud_sync" size={18} />
                  {t('hotels.profile.telemetryTitle')}
                </h3>
                <span className="htp-panel__tag">{t('hotels.profile.telemetryTag')}</span>
              </div>
              <div className="htp-kv">
                <div className="htp-kv__row">
                  <span className="htp-kv__label">{t('hotels.profile.kvStatus')}</span>
                  <span className={`htp-kv__value${contractStatus === 'active' ? ' htp-kv__value--ok' : contractStatus === 'expired' ? ' htp-kv__value--danger' : ''}`}>
                    {contractStatus === 'active'
                      ? t('hotels.profile.statusActive')
                      : contractStatus === 'expired'
                        ? t('hotels.profile.statusExpired')
                        : t('hotels.profile.statusArchived')}
                  </span>
                </div>
                <div className="htp-kv__row">
                  <span className="htp-kv__label">{t('hotels.profile.kvExpires')}</span>
                  <span className="htp-kv__value">{hotel.expiresAt ? formatDate(hotel.expiresAt) : t('hotels.profile.noExpiry')}</span>
                </div>
                <div className="htp-kv__row">
                  <span className="htp-kv__label">{t('hotels.profile.kvCity')}</span>
                  <span className="htp-kv__value">{cityName || '—'}</span>
                </div>
                <div className="htp-kv__row">
                  <span className="htp-kv__label">{t('hotels.profile.kvRoomTypes')}</span>
                  <span className="htp-kv__value">{formatNumber(rateStats.count, 0)}</span>
                </div>
                <div className="htp-kv__row">
                  <span className="htp-kv__label">{t('hotels.profile.kvPhotos')}</span>
                  <span className="htp-kv__value">{formatNumber(hotel.photos?.length ?? 0, 0)}</span>
                </div>
                <div className="htp-kv__row">
                  <span className="htp-kv__label">{t('hotel.rateSheets')}</span>
                  <span className="htp-kv__value">{formatNumber(hotel.rateSheets?.length ?? 0, 0)}</span>
                </div>
                <div className="htp-kv__row">
                  <span className="htp-kv__label">{t('hotels.profile.kvCreated')}</span>
                  <span className="htp-kv__value">{formatDate(hotel.createdAt)}</span>
                </div>
              </div>
            </section>

            <section className="htp-panel">
              <div className="htp-panel__head">
                <h3 className="htp-panel__title">
                  <Msi name="account_balance" size={18} />
                  {t('hotels.profile.settlementTitle')}
                </h3>
                <span className="htp-panel__tag">{t('hotels.profile.settlementTag')}</span>
              </div>
              <div className="htp-ledger">
                <span className="htp-ledger__label">{t('hotels.profile.outstandingLabel')}</span>
                <div className="htp-ledger__value">
                  <strong>{formatMoney(outstandingBase, base, currencies)}</strong>
                  <span className="htp-ledger__unit">{base}</span>
                </div>
                <span className={`htp-ledger__hint${outstandingBase > 0.001 ? ' htp-ledger__hint--danger' : ''}`}>
                  {outstandingBase > 0.001 ? t('hotels.profile.settling') : t('hotels.profile.settled')}
                </span>
              </div>
              <div className="htp-ledger__rows">
                <div className="htp-ledger__row">
                  <span>{t('hotelProfile.statsRevenue')}</span>
                  <span className="is-p">{formatMoney(revenueBase, base, currencies)}</span>
                </div>
                <div className="htp-ledger__row">
                  <span>{t('hotelProfile.statsCollected')}</span>
                  <span className="is-ok">{formatMoney(collectedBase, base, currencies)}</span>
                </div>
                <div className="htp-ledger__row">
                  <span>{t('hotels.profile.collectionRate')}</span>
                  <span className="is-ok">{formatNumber(collectionRate, 1)}%</span>
                </div>
                <div className="htp-ledger__row">
                  <span>{t('hotels.profile.avgRate')}</span>
                  <span>{rateStats.avg > 0 ? formatMoney(rateStats.avg, base, currencies) : '—'}</span>
                </div>
              </div>
            </section>

            <section className="htp-panel">
              <div className="htp-panel__head">
                <h3 className="htp-panel__title">
                  <Msi name="send" size={18} />
                  {t('hotels.profile.dispatchTitle')}
                </h3>
                <span className="htp-panel__tag">{t('hotels.profile.dispatchTag')}</span>
              </div>
              <p className="htp-panel__sub">{t('hotels.profile.dispatchSub')}</p>
              <div className="htp-dispatch">
                {hotel.phone && (
                  <a href={`tel:${hotel.phone}`} className="htp-dispatch__btn">
                    <Msi name="call" size={16} />
                    <span>{t('hotels.profile.callDesk')}</span>
                    <Msi name="arrow_forward" size={16} cls="htp-dispatch__arrow" />
                  </a>
                )}
                {primaryEmail && (
                  <a href={`mailto:${primaryEmail}`} className="htp-dispatch__btn">
                    <Msi name="outgoing_mail" size={16} />
                    <span>{t('hotels.profile.emailReservations')}</span>
                    <Msi name="arrow_forward" size={16} cls="htp-dispatch__arrow" />
                  </a>
                )}
                <Link to={`/bookings?hotel=${encodeURIComponent(hotel._id)}`} className="htp-dispatch__btn htp-dispatch__btn--primary">
                  <Msi name="format_list_bulleted" size={16} />
                  <span>{t('hotels.profile.viewBookings')}</span>
                  <Msi name="arrow_forward" size={16} cls="htp-dispatch__arrow" />
                </Link>
              </div>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
