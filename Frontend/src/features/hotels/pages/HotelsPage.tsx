import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Hotel, SortDirection } from '@/shared/types';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import {
  deleteHotel,
  archiveHotel,
  restoreHotel,
} from '@/features/hotels/hotelsSlice';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useExchangeRates } from '@/features/exchangeRates/useExchangeRates';
import { useI18n } from '@/shared/hooks/useI18n';
import { isAdmin } from '@/shared/utils/auth/permissions';
import { exportHotelsToExcel } from '@/shared/utils/documents/excel';
import { todayIso } from '@/shared/utils/auth/expiry';
import { formatNumber } from '@/shared/utils/format';
import { HotelForm } from '@/features/hotels/components/HotelForm';
import { HotelsHeader } from '@/features/hotels/components/HotelsHeader';
import { HotelsStats } from '@/features/hotels/components/HotelsStats';
import { HotelsAlert } from '@/features/hotels/components/HotelsAlert';
import { HotelsToolbar } from '@/features/hotels/components/HotelsToolbar';
import { HotelsResults } from '@/features/hotels/components/HotelsResults';
import { HotelsSidebar } from '@/features/hotels/components/HotelsSidebar';
import { HotelsFooter } from '@/features/hotels/components/HotelsFooter';
import { ConfirmDialog } from '@/shared/components/ui';
import {
  PAGE_SIZE,
  buildBookingCountByHotel,
  buildCityHubs,
  buildHotelAnalytics,
  buildHotelCounts,
  buildSortedHotels,
  hotelLowestRate,
  hotelStatus,
  type FilterKey,
  type HotelSortKey,
} from '@/features/hotels/hotelsView';
import '@/features/hotels/components/hotelsOps.css';

export default function HotelsPage() {
  const { t, lang } = useI18n();
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  // Hotels are read-only reference data for salespersons: they may browse
  // everything but only admins may add, edit, archive or delete.
  const canManage = isAdmin(user);
  const hotels = useAppSelector((s) => s.hotels.hotels);
  const bookings = useAppSelector((s) => s.bookings.bookings);
  const cities = useAppSelector((s) => s.cities.cities);
  const base = useAppSelector((s) => s.settings.baseCurrency);
  const { rates } = useExchangeRates();
  const currencies = useCurrencies();
  const [searchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [cityFilter, setCityFilter] = useState('');
  const [sortKey, setSortKey] = useState<HotelSortKey>('createdAt');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Hotel | null>(null);
  const [deleting, setDeleting] = useState<Hotel | null>(null);
  const [exporting, setExporting] = useState(false);
  const [alertDismissed, setAlertDismissed] = useState(false);

  const today = todayIso();

  /* URL deep-link: ?hotel=<id> opens the edit form (admin only), ?q=<term> seeds search. */
  const didInitUrlParam = useRef(false);
  useEffect(() => {
    if (didInitUrlParam.current) return;
    didInitUrlParam.current = true;
    const q = searchParams.get('q');
    if (q) setSearch(q);
    const id = searchParams.get('hotel');
    if (!id || !canManage) return;
    const found = hotels.find((h) => h._id === id);
    if (found) {
      setEditing(found);
      setFormOpen(true);
    }
  }, [searchParams, hotels, canManage]);

  const active = useMemo(() => hotels.filter((h) => hotelStatus(h) === 'active'), [hotels]);
  const expired = useMemo(() => hotels.filter((h) => hotelStatus(h) === 'expired'), [hotels]);
  const archivedList = useMemo(() => hotels.filter((h) => h.archived), [hotels]);
  const archivedCount = archivedList.length;

  const bookingCountByHotel = useMemo(
    () => buildBookingCountByHotel(bookings, hotels),
    [bookings, hotels],
  );

  const analytics = useMemo(
    () => buildHotelAnalytics(hotels, bookings, active, base, rates, today),
    [hotels, bookings, active, base, rates, today],
  );

  const distinctCities = analytics.cityDistribution.filter((c) => c.city).length;

  const lowestPortfolioRate = useMemo(() => {
    let best: ReturnType<typeof hotelLowestRate> = null;
    for (const h of active) {
      const r = hotelLowestRate(h);
      if (r && (!best || r.cost < best.cost)) best = r;
    }
    return best;
  }, [active]);

  const counts: Record<FilterKey, number> = buildHotelCounts(hotels, active, expired, archivedCount);

  const cityHubs = useMemo(
    () => buildCityHubs(analytics.cityDistribution, lang, cities),
    [analytics.cityDistribution, lang, cities],
  );

  const sorted = useMemo(
    () =>
      buildSortedHotels(
        hotels,
        filter,
        cityFilter,
        search,
        sortKey,
        sortDir,
        { active, expired, archived: archivedList },
        bookingCountByHotel,
      ),
    [
      hotels,
      filter,
      active,
      expired,
      archivedList,
      cityFilter,
      search,
      sortKey,
      sortDir,
      bookingCountByHotel,
    ],
  );

  useEffect(() => {
    setVisible(PAGE_SIZE);
  }, [sorted]);

  const shown = sorted.slice(0, visible);

  const openAdd = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (hotel: Hotel) => {
    setEditing(hotel);
    setFormOpen(true);
  };

  const toggleArchive = (hotel: Hotel) => {
    if (hotel.archived) dispatch(restoreHotel(hotel._id));
    else dispatch(archiveHotel(hotel._id));
  };

  const confirmDelete = () => {
    if (!deleting) {
      setDeleting(null);
      return;
    }
    const linked = bookings.filter(
      (b) => b.hotelId === deleting._id || b.hotelName === deleting.hotelName,
    ).length;
    if (linked > 0) {
      if (deleting.archived) dispatch(restoreHotel(deleting._id));
      else dispatch(archiveHotel(deleting._id));
    } else {
      dispatch(deleteHotel(deleting._id));
    }
    setDeleting(null);
  };

  const deletingLinkedCount = deleting
    ? bookings.filter((b) => b.hotelId === deleting._id || b.hotelName === deleting.hotelName).length
    : 0;
  const deleteBlocked = deletingLinkedCount > 0;

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportHotelsToExcel(sorted, bookings, { base, rates, currencies });
    } finally {
      setExporting(false);
    }
  };

  const alertText =
    !alertDismissed && expired.length > 0
      ? t('hotels.ops.alert.text').replace('{count}', formatNumber(expired.length, 0))
      : null;

  const handleAlertAction = () => {
    setFilter('expired');
    setSearch('');
    setCityFilter('');
  };

  return (
    <div className="htl-root">
      <HotelsHeader
        activeCount={active.length}
        canManage={canManage}
        canExport={sorted.length > 0}
        exporting={exporting}
        onExport={handleExport}
        onAdd={openAdd}
      />

      <HotelsStats
        activeCount={active.length}
        expiredCount={expired.length}
        archivedCount={archivedCount}
        distinctCities={distinctCities}
        analytics={analytics}
        lowestPortfolioRate={lowestPortfolioRate}
        base={base}
      />

      {alertText && (
        <HotelsAlert
          text={alertText}
          onDismiss={() => setAlertDismissed(true)}
          onAction={handleAlertAction}
        />
      )}

      <div className="htl-workspace">
        <div className="htl-main">
          <HotelsToolbar
            search={search}
            onSearchChange={setSearch}
            filter={filter}
            onFilterChange={setFilter}
            counts={counts}
            cityFilter={cityFilter}
            onCityFilterChange={setCityFilter}
            cityHubs={cityHubs}
            activeCount={active.length}
            sortKey={sortKey}
            onSortKeyChange={setSortKey}
            sortDir={sortDir}
            onToggleSortDir={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
          />

          <HotelsResults
            shown={shown}
            total={sorted.length}
            shownCount={shown.length}
            canManage={canManage}
            cities={cities}
            bookingCountByHotel={bookingCountByHotel}
            onAdd={openAdd}
            onEdit={openEdit}
            onToggleArchive={toggleArchive}
            onDelete={setDeleting}
            onLoadMore={() => setVisible((v) => v + PAGE_SIZE)}
          />
        </div>

        <HotelsSidebar
          analytics={analytics}
          activeCount={active.length}
          hotelsCount={hotels.length}
          expiredCount={expired.length}
          archivedCount={archivedCount}
          base={base}
          cities={cities}
        />
      </div>

      <HotelsFooter hotelsCount={hotels.length} totalRoomTypes={analytics.totalRoomTypes} />

      <HotelForm open={formOpen} editing={editing} onClose={() => setFormOpen(false)} />

      <ConfirmDialog
        open={!!deleting}
        title={t(deleteBlocked ? 'hotel.deleteBlockedTitle' : 'hotel.deleteTitle')}
        message={
          deleteBlocked
            ? `${t('hotel.deleteBlockedMessage').replace('{count}', String(deletingLinkedCount))}\n${deleting?.hotelName ?? ''}`
            : `${t('hotel.deleteHint')}\n${deleting?.hotelName ?? ''}`
        }
        confirmLabel={t(deleteBlocked ? 'hotel.archiveAction' : 'common.delete')}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
