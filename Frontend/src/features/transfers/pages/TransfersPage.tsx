import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type {
  Transfer,
  TransferFilters,
  TransferSortKey,
  SortDirection,
} from '@/shared/types';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import {
  deleteTransfer,
  archiveTransfer,
  restoreTransfer,
} from '@/features/transfers/transfersSlice';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useExchangeRates } from '@/features/exchangeRates/useExchangeRates';
import { useI18n } from '@/shared/hooks/useI18n';
import { useInvoices } from '@/shared/hooks/useInvoices';
import { useWhatsAppDeps } from '@/shared/hooks/useWhatsAppDeps';
import { isAdmin } from '@/shared/utils/auth/permissions';
import { exportTransfersToExcel } from '@/shared/utils/documents/excel';
import { buildTransferRecipient } from '@/shared/utils/messaging/whatsapp';
import { TransferForm } from '@/features/transfers/components/TransferForm';
import { TransfersHeader } from '@/features/transfers/components/TransfersHeader';
import { TransfersKpis } from '@/features/transfers/components/TransfersKpis';
import { TransfersDeck } from '@/features/transfers/components/TransfersDeck';
import { TransfersManifest } from '@/features/transfers/components/TransfersManifest';
import { TransfersSidebar } from '@/features/transfers/components/TransfersSidebar';
import { WhatsAppSendModal } from '@/features/messages/components/WhatsAppSendModal';
import { ConfirmDialog } from '@/shared/components/ui';
import {
  EMPTY_FILTERS,
  PAGE_SIZE,
  buildCarOptions,
  buildCurrencyOptions,
  buildDriverOptions,
  buildFilteredTransfers,
  buildSortedTransfers,
  buildTransferAnalytics,
} from '@/features/transfers/transfersView';
import '@/features/transfers/components/transfersOps.css';

/* ── Page ───────────────────────────────────────────────────────── */
export default function TransfersPage() {
  const { t, lang } = useI18n();
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  const transfers = useAppSelector((s) => s.transfers.transfers);
  const cars = useAppSelector((s) => s.cars.cars);
  const bookings = useAppSelector((s) => s.bookings.bookings);
  const base = useAppSelector((s) => s.settings.baseCurrency);
  const { rates } = useExchangeRates();
  const currencies = useCurrencies();
  const { printTransferInvoice } = useInvoices();
  const whatsappDeps = useWhatsAppDeps();
  const [searchParams] = useSearchParams();

  const [filters, setFilters] = useState<TransferFilters>(EMPTY_FILTERS);
  const [showArchived, setShowArchived] = useState(false);
  const [sortKey, setSortKey] = useState<TransferSortKey>('createdAt');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Transfer | null>(null);
  const [deleting, setDeleting] = useState<Transfer | null>(null);
  const [whatsAppTarget, setWhatsAppTarget] = useState<Transfer | null>(null);
  const [exporting, setExporting] = useState(false);
  const [visible, setVisible] = useState(PAGE_SIZE);

  const didInitUrlParam = useRef(false);
  useEffect(() => {
    if (didInitUrlParam.current) return;
    didInitUrlParam.current = true;
    const id = searchParams.get('transfer');
    if (!id) return;
    const found = transfers.find((tr) => tr._id === id);
    if (found) {
      setEditing(found);
      setFormOpen(true);
    }
  }, [searchParams, transfers]);

  const didInitSearch = useRef(false);
  useEffect(() => {
    if (didInitSearch.current) return;
    didInitSearch.current = true;
    const q = searchParams.get('q');
    if (q) setFilters((f) => ({ ...f, search: q }));
  }, [searchParams]);

  const currencyOptions = useMemo(() => buildCurrencyOptions(transfers), [transfers]);
  const carOptions = useMemo(() => buildCarOptions(cars), [cars]);
  const driverOptions = useMemo(() => buildDriverOptions(transfers, cars), [transfers, cars]);

  const filtered = useMemo(
    () => buildFilteredTransfers(transfers, filters, cars, showArchived),
    [transfers, filters, cars, showArchived],
  );

  const archivedCount = useMemo(
    () => transfers.filter((tr) => tr.archived).length,
    [transfers],
  );

  const sorted = useMemo(
    () => buildSortedTransfers(filtered, sortKey, sortDir, base, rates),
    [filtered, sortKey, sortDir, base, rates],
  );

  useEffect(() => {
    setVisible(PAGE_SIZE);
  }, [filters, showArchived, sortKey, sortDir]);

  /* ── Real analytics derived from transfers + fleet ── */
  const analytics = useMemo(
    () => buildTransferAnalytics(transfers, cars, base, rates, lang, t),
    [transfers, cars, base, rates, lang, t],
  );

  const shown = sorted.slice(0, visible);
  const hasFilters =
    Boolean(filters.search) ||
    Boolean(filters.serviceType) ||
    Boolean(filters.currency) ||
    Boolean(filters.carId) ||
    Boolean(filters.driver) ||
    Boolean(filters.dateFrom) ||
    Boolean(filters.dateTo);

  const setFilter = <K extends keyof TransferFilters>(key: K, value: string) =>
    setFilters((f) => ({ ...f, [key]: value }));

  const openAdd = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (transfer: Transfer) => {
    setEditing(transfer);
    setFormOpen(true);
  };

  const confirmDelete = () => {
    if (!deleting) {
      setDeleting(null);
      return;
    }
    if (deleting.origin === 'complimentary_pickup') {
      if (deleting.archived) dispatch(restoreTransfer(deleting._id));
      else dispatch(archiveTransfer(deleting._id));
    } else {
      dispatch(deleteTransfer(deleting._id));
    }
    setDeleting(null);
  };

  const toggleArchive = (transfer: Transfer) => {
    if (transfer.archived) dispatch(restoreTransfer(transfer._id));
    else dispatch(archiveTransfer(transfer._id));
  };

  const deleteBlocked = deleting?.origin === 'complimentary_pickup';

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportTransfersToExcel(sorted, { base, rates, currencies, cars, bookings });
    } finally {
      setExporting(false);
    }
  };

  const openSingleWhatsApp = (transfer: Transfer) => setWhatsAppTarget(transfer);

  return (
    <div className="trf-root" dir={lang === 'ar' ? 'rtl' : undefined}>
      <TransfersHeader
        count={analytics.count}
        canExport={sorted.length > 0}
        exporting={exporting}
        showManageCars={isAdmin(user)}
        onExport={handleExport}
        onAdd={openAdd}
      />

      <TransfersKpis analytics={analytics} carsCount={cars.length} base={base} />

      <TransfersDeck
        filters={filters}
        onFilterChange={setFilter}
        showArchived={showArchived}
        onToggleArchived={() => setShowArchived((v) => !v)}
        archivedCount={archivedCount}
        hasFilters={hasFilters}
        onClearFilters={() => setFilters(EMPTY_FILTERS)}
        sortedCount={sorted.length}
        transfersCount={transfers.length}
        currencyOptions={currencyOptions}
        carOptions={carOptions}
        driverOptions={driverOptions}
        sortKey={sortKey}
        onSortKeyChange={setSortKey}
        sortDir={sortDir}
        onToggleSortDir={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
        analytics={analytics}
      />

      <div className="trf-grid">
        <TransfersManifest
          sorted={sorted}
          shown={shown}
          cars={cars}
          base={base}
          rates={rates}
          currencies={currencies}
          sortKey={sortKey}
          onEdit={openEdit}
          onDelete={setDeleting}
          onToggleArchive={toggleArchive}
          onInvoice={printTransferInvoice}
          onWhatsApp={openSingleWhatsApp}
          onAdd={openAdd}
          onLoadMore={() => setVisible((v) => v + PAGE_SIZE)}
        />

        <TransfersSidebar analytics={analytics} base={base} />
      </div>

      <TransferForm open={formOpen} editing={editing} onClose={() => setFormOpen(false)} />

      <WhatsAppSendModal
        open={!!whatsAppTarget}
        recipient={whatsAppTarget ? buildTransferRecipient(whatsAppTarget, whatsappDeps) : null}
        onClose={() => setWhatsAppTarget(null)}
      />

      <ConfirmDialog
        open={!!deleting}
        title={t(deleteBlocked ? 'transfer.deleteBlockedTitle' : 'transfer.deleteTitle')}
        message={
          deleteBlocked
            ? `${t('transfer.deleteBlockedMessage').replace('{count}', '1')}\n${deleting?.clientName ?? ''} — ${deleting?.from ?? ''} → ${deleting?.to ?? ''}`
            : `${t('common.deleteConfirm')}\n${deleting?.clientName ?? ''} — ${deleting?.from ?? ''} → ${deleting?.to ?? ''}`
        }
        confirmLabel={t(deleteBlocked ? 'transfer.archiveAction' : 'common.delete')}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
