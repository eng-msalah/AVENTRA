import { apiFetch } from '@/shared/api/client';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Booking, BookingFilters, StayStatus } from '@/shared/types';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import { deleteBooking, archiveBooking, restoreBooking, updateBooking } from '@/features/bookings/bookingsSlice';
import { API_URL } from '@/shared/config';
import { flushPendingPush } from '@/shared/store/cloudSync';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useExchangeRates } from '@/features/exchangeRates/useExchangeRates';
import { useI18n } from '@/shared/hooks/useI18n';
import { useInvoices } from '@/shared/hooks/useInvoices';
import { useWhatsAppDeps } from '@/shared/hooks/useWhatsAppDeps';
import { exportBookingsToExcel } from '@/shared/utils/documents/excel';
import { buildBookingRecipient } from '@/shared/utils/messaging/whatsapp';
import { BookingDetailModal } from '@/features/bookings/components/BookingDetailPanel';
import { BookingForm } from '@/features/bookings/components/BookingForm';
import { WhatsAppSendModal } from '@/features/messages/components/WhatsAppSendModal';
import { HotelEmailSendModal } from '@/features/hotels/components/HotelEmailSendModal';
import { ConfirmDialog } from '@/shared/components/ui';
import { BookingCard } from '@/features/bookings/components/BookingCard';
import { BookingsHero } from '@/features/bookings/components/BookingsHero';
import { BookingsAnalytics } from '@/features/bookings/components/BookingsAnalytics';
import { BookingsFilters } from '@/features/bookings/components/BookingsFilters';
import { BookingsFooter } from '@/features/bookings/components/BookingsFooter';
import { EMPTY_FILTERS, type SortSel, type StatusTab } from '@/features/bookings/bookingsView';
import { useBookingList } from '@/features/bookings/useBookingList';
import { useBookingsAnalytics } from '@/features/bookings/useBookingsAnalytics';
import './bookingsPage.css';
import { Msi } from '@/shared/components/ui';

/**
 * FRONTEND-001: the Bookings route is a thin container. State, side effects and
 * handlers stay here; the derived list (useBookingList), the analytics
 * (useBookingsAnalytics) and every presentational block (hero, analytics,
 * filters, cards, footer) live in `features/bookings` and
 * `features/bookings/components`. Behaviour is unchanged from the pre-refactor
 * single-file version.
 */
export default function BookingsPage() {
  const { t } = useI18n();
  const dispatch = useAppDispatch();
  const bookings = useAppSelector((s) => s.bookings.bookings);
  const hotels = useAppSelector((s) => s.hotels.hotels);
  const employees = useAppSelector((s) => s.employees.employees);
  const agency = useAppSelector((s) => s.settings.agency);
  const syncStatus = useAppSelector((s) => s.sync.status);
  const base = useAppSelector((s) => s.settings.baseCurrency);
  const { rates } = useExchangeRates();
  const currencies = useCurrencies();
  const { printBookingInvoice } = useInvoices();
  const whatsappDeps = useWhatsAppDeps();
  const [searchParams] = useSearchParams();

  const [filters, setFilters] = useState<BookingFilters>(EMPTY_FILTERS);
  const [showArchived, setShowArchived] = useState(false);
  const [sortSel, setSortSel] = useState<SortSel>('latest');
  const [statusTab, setStatusTab] = useState<StatusTab>('all');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Booking | null>(null);
  const [deleting, setDeleting] = useState<Booking | null>(null);
  const [detailBooking, setDetailBooking] = useState<Booking | null>(null);
  const [whatsAppTarget, setWhatsAppTarget] = useState<Booking | null>(null);
  const [emailTarget, setEmailTarget] = useState<Booking | null>(null);
  const [exporting, setExporting] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const didInitUrlParam = useRef(false);
  useEffect(() => {
    if (didInitUrlParam.current) return;
    didInitUrlParam.current = true;
    const id = searchParams.get('booking');
    if (!id) return;
    const found = bookings.find((b) => b._id === id);
    if (found) {
      setEditing(found);
      setFormOpen(true);
    }
  }, [searchParams, bookings]);

  const didInitSearch = useRef(false);
  useEffect(() => {
    if (didInitSearch.current) return;
    didInitSearch.current = true;
    const q = searchParams.get('q');
    if (q) setFilters((f) => ({ ...f, search: q }));
  }, [searchParams]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const updateFilter = <K extends keyof BookingFilters>(key: K, value: string) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  };

  const resetFilters = () => {
    setFilters(EMPTY_FILTERS);
    setPage(1);
  };

  const {
    bookedByOptions,
    hotelOptions,
    currencyOptions,
    bookingSourceOptions,
    filtered,
    archivedCount,
    statusCounts,
    sorted,
    pageCount,
    pageItems,
    first,
    pageItemsSlice,
  } = useBookingList({ bookings, filters, showArchived, sortSel, statusTab, page, base, rates, hotels, employees, currencies });

  const analytics = useBookingsAnalytics(bookings, base, rates);

  useEffect(() => {
    if (page > pageCount) setPage(Math.max(1, pageCount));
  }, [page, pageCount]);

  const openAdd = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (booking: Booking) => {
    setEditing(booking);
    setFormOpen(true);
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      const res = await apiFetch(`${API_URL}/bookings/${deleting._id}`, {
        method: 'DELETE',
      });
      if (res.ok) dispatch(deleteBooking(deleting._id));
    } catch {
      // Offline or network error — silently ignore; cloud sync will handle it
    }
    setDeleting(null);
  };

  const toggleArchive = (booking: Booking) => {
    if (booking.archived) dispatch(restoreBooking(booking._id));
    else dispatch(archiveBooking(booking._id));
  };

  const updateStayStatus = (booking: Booking, stayStatus: StayStatus) => {
    if ((booking.stayStatus ?? 'Scheduled') === stayStatus) return;
    dispatch(updateBooking({ ...booking, stayStatus, updatedAt: new Date().toISOString() }));
    flushPendingPush();
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportBookingsToExcel(sorted.map((x) => x.b), { base, rates, currencies });
    } finally {
      setExporting(false);
    }
  };

  const handleSync = () => flushPendingPush();

  const openSingleWhatsApp = (booking: Booking) => setWhatsAppTarget(booking);
  const openEmail = (booking: Booking) => setEmailTarget(booking);
  const openDetail = (booking: Booking) => setDetailBooking(booking);
  const closeDetail = () => setDetailBooking(null);

  const detailActions = {
    onWhatsApp: (b: Booking) => {
      closeDetail();
      openSingleWhatsApp(b);
    },
    onEmail: (b: Booking) => {
      closeDetail();
      openEmail(b);
    },
    onInvoice: printBookingInvoice,
    onEdit: (b: Booking) => {
      closeDetail();
      openEdit(b);
    },
    onDelete: (b: Booking) => {
      closeDetail();
      setDeleting(b);
    },
  };

  const syncLabelKey =
    syncStatus === 'loading'
      ? 'sync.loading'
      : syncStatus === 'saving'
        ? 'sync.saving'
        : syncStatus === 'offline'
          ? 'sync.offline'
          : syncStatus === 'error'
            ? 'sync.error'
            : syncStatus === 'conflict'
              ? 'sync.conflict'
              : 'sync.saved';
  const syncOk = syncStatus !== 'offline' && syncStatus !== 'error' && syncStatus !== 'conflict';

  return (
    <div className="bkd-root">
      <div className="bkd-shell">
        <BookingsHero
          agencyName={agency?.name}
          syncOk={syncOk}
          syncLabelKey={syncLabelKey}
          analytics={analytics}
          base={base}
          currencies={currencies}
          totalBookings={bookings.length}
          exportCount={sorted.length}
          exporting={exporting}
          onAdd={openAdd}
          onExport={handleExport}
          onSync={handleSync}
        />

        <BookingsAnalytics analytics={analytics} bookingCount={bookings.length} base={base} currencies={currencies} />

        <BookingsFilters
          filters={filters}
          searchRef={searchRef}
          updateFilter={updateFilter}
          onDateRange={(from, to) => {
            setFilters((f) => ({ ...f, dateFrom: from, dateTo: to }));
            setPage(1);
          }}
          sortSel={sortSel}
          onSortChange={(value) => {
            setSortSel(value);
            setPage(1);
          }}
          showArchived={showArchived}
          onShowArchivedChange={(value) => {
            setShowArchived(value);
            setPage(1);
          }}
          onReset={resetFilters}
          archivedCount={archivedCount}
          filteredCount={filtered.length}
          bookedByOptions={bookedByOptions}
          hotelOptions={hotelOptions}
          currencyOptions={currencyOptions}
          bookingSourceOptions={bookingSourceOptions}
          statusTab={statusTab}
          onStatusTabChange={(value) => {
            setStatusTab(value);
            setPage(1);
          }}
          statusCounts={statusCounts}
        />

        {/* 6. Booking card grid */}
        {pageItemsSlice.length === 0 ? (
          <div className="bkd-empty">
            <Msi name="travel_explore" />
            <strong>{bookings.length === 0 ? t('bookings.empty.title') : t('bookings.noResults')}</strong>
            <p>{bookings.length === 0 ? t('bookings.empty.subtitle') : t('bookings.noResultsSubtitle')}</p>
          </div>
        ) : (
          <div className="bkd-grid">
            {pageItemsSlice.map(({ b }, i) => (
              <BookingCard
                key={b._id}
                booking={b}
                base={base}
                rates={rates}
                currencies={currencies}
                index={first + i}
                onOpen={openDetail}
                onEdit={openEdit}
                onDelete={setDeleting}
                onToggleArchive={toggleArchive}
                onInvoice={printBookingInvoice}
                onWhatsApp={openSingleWhatsApp}
                onUpdateStayStatus={updateStayStatus}
              />
            ))}
          </div>
        )}

        {/* 7. Footer */}
        <BookingsFooter
          shown={pageItemsSlice.length}
          total={sorted.length}
          syncOk={syncOk}
          syncLabelKey={syncLabelKey}
          page={page}
          pageCount={pageCount}
          pageItems={pageItems}
          setPage={setPage}
        />
      </div>

      <BookingForm open={formOpen} editing={editing} onClose={() => setFormOpen(false)} />

      <WhatsAppSendModal
        open={!!whatsAppTarget}
        recipient={whatsAppTarget ? buildBookingRecipient(whatsAppTarget, whatsappDeps) : null}
        onClose={() => setWhatsAppTarget(null)}
      />

      <HotelEmailSendModal
        open={!!emailTarget}
        booking={emailTarget}
        hotel={emailTarget?.hotelId ? hotels.find((h) => h._id === emailTarget.hotelId) ?? null : null}
        onClose={() => setEmailTarget(null)}
      />

      <BookingDetailModal
        open={!!detailBooking}
        booking={detailBooking}
        base={base}
        rates={rates}
        currencies={currencies}
        onClose={closeDetail}
        {...detailActions}
      />

      <ConfirmDialog
        open={!!deleting}
        title={t('form.deleteTitle')}
        message={`${t('common.deleteConfirm')}\n${deleting?.clientName ?? ''} — ${deleting?.hotelName ?? ''}`}
        confirmLabel={t('common.delete')}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
