import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Excursion, ExcursionSortKey, SortDirection } from '@/shared/types';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import {
  deleteExcursion,
  archiveExcursion,
  restoreExcursion,
} from '@/features/excursions/excursionsSlice';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useExchangeRates } from '@/features/exchangeRates/useExchangeRates';
import { useI18n } from '@/shared/hooks/useI18n';
import { useInvoices } from '@/shared/hooks/useInvoices';
import { useWhatsAppDeps } from '@/shared/hooks/useWhatsAppDeps';
import { getExcursionTrips } from '@/shared/utils/finance/excursionTrips';
import { exportExcursionsToExcel } from '@/shared/utils/documents/excel';
import { buildExcursionRecipient } from '@/shared/utils/messaging/whatsapp';
import { formatMoney, formatNumber, todayISO } from '@/shared/utils/format';
import { ExcursionForm } from '@/features/excursions/components/ExcursionForm';
import { WhatsAppSendModal } from '@/features/messages/components/WhatsAppSendModal';
import { ConfirmDialog } from '@/shared/components/ui';
import {
  PAGE_SIZE,
  buildExcursionAnalytics,
  buildExcursionCounts,
  buildFirstTripDate,
  buildProviderHubs,
  buildProviderNameMap,
  buildSortedExcursions,
  buildTripTypeHubs,
  buildUnpaidIds,
  type FilterKey,
} from '@/features/excursions/excursionsView';
import { ExcursionsHeader } from '@/features/excursions/components/ExcursionsHeader';
import { ExcursionsStats } from '@/features/excursions/components/ExcursionsStats';
import { ExcursionsAlert } from '@/features/excursions/components/ExcursionsAlert';
import { ExcursionsToolbar } from '@/features/excursions/components/ExcursionsToolbar';
import { ExcursionsResults } from '@/features/excursions/components/ExcursionsResults';
import { ExcursionsSidebar } from '@/features/excursions/components/ExcursionsSidebar';
import '@/features/excursions/components/excursionsOps.css';

export default function ExcursionsPage() {
  const { t } = useI18n();
  const dispatch = useAppDispatch();
  const excursions = useAppSelector((s) => s.excursions.excursions);
  const providers = useAppSelector((s) => s.providers.providers);
  const bookings = useAppSelector((s) => s.bookings.bookings);
  const base = useAppSelector((s) => s.settings.baseCurrency);
  const { rates } = useExchangeRates();
  const currencies = useCurrencies();
  const { printExcursionInvoice } = useInvoices();
  const whatsappDeps = useWhatsAppDeps();
  const [searchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [providerFilter, setProviderFilter] = useState('');
  const [tripTypeFilter, setTripTypeFilter] = useState('');
  const [sortKey, setSortKey] = useState<ExcursionSortKey>('createdAt');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Excursion | null>(null);
  const [deleting, setDeleting] = useState<Excursion | null>(null);
  const [whatsAppTarget, setWhatsAppTarget] = useState<Excursion | null>(null);
  const [exporting, setExporting] = useState(false);
  const [alertDismissed, setAlertDismissed] = useState(false);

  const today = todayISO();

  const didInitUrlParam = useRef(false);
  useEffect(() => {
    if (didInitUrlParam.current) return;
    didInitUrlParam.current = true;
    const id = searchParams.get('excursion');
    const q = searchParams.get('q');
    if (q) setSearch(q);
    if (!id) return;
    const found = excursions.find((e) => e._id === id);
    if (found) {
      setEditing(found);
      setFormOpen(true);
    }
  }, [searchParams, excursions]);

  const providerName = useMemo(() => buildProviderNameMap(providers), [providers]);

  const active = useMemo(() => excursions.filter((e) => !e.archived), [excursions]);
  const archivedCount = excursions.length - active.length;

  const firstTripDate = useMemo(() => buildFirstTripDate(excursions), [excursions]);

  const unpaidIds = useMemo(() => buildUnpaidIds(active, base, rates), [active, base, rates]);

  const analytics = useMemo(
    () => buildExcursionAnalytics(active, base, rates, firstTripDate, providerName, today),
    [active, base, rates, firstTripDate, providerName, today],
  );

  const todayTrips = useMemo(
    () => active.filter((e) => firstTripDate.get(e._id) === today),
    [active, firstTripDate, today],
  );
  const upcomingTrips = useMemo(
    () =>
      active.filter((e) => {
        const d = firstTripDate.get(e._id);
        return d && d >= today;
      }),
    [active, firstTripDate, today],
  );
  const completedTrips = useMemo(
    () =>
      active.filter((e) => {
        const d = firstTripDate.get(e._id);
        return d && d < today;
      }),
    [active, firstTripDate, today],
  );
  const unpaidTrips = useMemo(
    () => active.filter((e) => unpaidIds.has(e._id)),
    [active, unpaidIds],
  );

  const counts: Record<FilterKey, number> = buildExcursionCounts(
    excursions,
    { upcoming: upcomingTrips, today: todayTrips, unpaid: unpaidTrips },
    archivedCount,
  );

  const providerHubs = useMemo(
    () => buildProviderHubs(active, providerName),
    [active, providerName],
  );

  const tripTypeHubs = useMemo(() => buildTripTypeHubs(active), [active]);

  const sorted = useMemo(
    () =>
      buildSortedExcursions(
        excursions,
        filter,
        { providerFilter, tripTypeFilter, search, sortKey, sortDir },
        base,
        rates,
        { upcoming: upcomingTrips, today: todayTrips, unpaid: unpaidTrips },
        firstTripDate,
        providerName,
      ),
    [
      excursions,
      filter,
      providerFilter,
      tripTypeFilter,
      search,
      sortKey,
      sortDir,
      base,
      rates,
      upcomingTrips,
      todayTrips,
      unpaidTrips,
      firstTripDate,
      providerName,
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

  const openEdit = (excursion: Excursion) => {
    setEditing(excursion);
    setFormOpen(true);
  };

  const toggleArchive = (excursion: Excursion) => {
    if (excursion.archived) dispatch(restoreExcursion(excursion._id));
    else dispatch(archiveExcursion(excursion._id));
  };

  const confirmDelete = () => {
    if (deleting) dispatch(deleteExcursion(deleting._id));
    setDeleting(null);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportExcursionsToExcel(sorted, providers, { base, rates, currencies, bookings });
    } finally {
      setExporting(false);
    }
  };

  const alert =
    !alertDismissed && unpaidTrips.length > 0
      ? {
          text: t('excursions.ops.alert.text')
            .replace('{count}', formatNumber(unpaidTrips.length, 0))
            .replace('{amount}', formatMoney(analytics.outstandingBase, base, currencies)),
          onAction: () => {
            setFilter('unpaid');
            setSearch('');
          },
        }
      : null;

  return (
    <div className="exo-root">
      <ExcursionsHeader
        activeCount={active.length}
        exporting={exporting}
        onExport={handleExport}
        onAdd={openAdd}
      />

      <ExcursionsStats
        analytics={analytics}
        activeCount={active.length}
        excursionsCount={excursions.length}
        upcomingCount={upcomingTrips.length}
        todayCount={todayTrips.length}
        completedCount={completedTrips.length}
        unpaidCount={unpaidTrips.length}
        base={base}
      />

      {alert && (
        <ExcursionsAlert
          text={alert.text}
          onAction={alert.onAction}
          onDismiss={() => setAlertDismissed(true)}
        />
      )}

      <div className="exo-workspace">
        <div className="exo-main">
          <ExcursionsToolbar
            search={search}
            onSearchChange={setSearch}
            filter={filter}
            onFilterChange={setFilter}
            counts={counts}
            providerHubs={providerHubs}
            activeCount={active.length}
            providerFilter={providerFilter}
            onProviderFilterChange={setProviderFilter}
            tripTypeHubs={tripTypeHubs}
            tripTypeFilter={tripTypeFilter}
            onTripTypeFilterChange={setTripTypeFilter}
            sortKey={sortKey}
            onSortKeyChange={setSortKey}
            sortDir={sortDir}
            onToggleSortDir={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
            exporting={exporting}
            sortedCount={sorted.length}
            onExport={handleExport}
          />

          <ExcursionsResults
            shown={shown}
            sortedCount={sorted.length}
            base={base}
            rates={rates}
            unpaidIds={unpaidIds}
            firstTripDate={firstTripDate}
            today={today}
            providers={providers}
            bookings={bookings}
            onEdit={openEdit}
            onToggleArchive={toggleArchive}
            onDelete={setDeleting}
            onWhatsApp={setWhatsAppTarget}
            onPrintInvoice={printExcursionInvoice}
            onAdd={openAdd}
            onLoadMore={() => setVisible((v) => v + PAGE_SIZE)}
          />
        </div>

        <ExcursionsSidebar
          analytics={analytics}
          excursionsCount={excursions.length}
          activeCount={active.length}
          archivedCount={archivedCount}
          base={base}
          firstTripDate={firstTripDate}
        />
      </div>

      <ExcursionForm open={formOpen} editing={editing} onClose={() => setFormOpen(false)} />

      <WhatsAppSendModal
        open={!!whatsAppTarget}
        recipient={
          whatsAppTarget
            ? buildExcursionRecipient(
                whatsAppTarget,
                providers.find((p) => p._id === whatsAppTarget.providerId),
                whatsappDeps,
              )
            : null
        }
        onClose={() => setWhatsAppTarget(null)}
      />

      <ConfirmDialog
        open={!!deleting}
        title={t('excursion.deleteTitle')}
        message={`${t('common.deleteConfirm')}\n${deleting?.clientName ?? ''} — ${
          deleting ? getExcursionTrips(deleting)[0]?.tripType ?? '' : ''
        }`}
        confirmLabel={t('common.delete')}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
