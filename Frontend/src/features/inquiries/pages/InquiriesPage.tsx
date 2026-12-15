import { useEffect, useMemo, useState } from 'react';
import type {
  Inquiry,
  InquiryConvertKind,
  InquiryFilters,
  InquirySortKey,
  SortDirection,
} from '@/shared/types';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import { useI18n } from '@/shared/hooks/useI18n';
import { useRecordPermissions } from '@/shared/hooks/useRecordPermissions';
import { useWhatsAppDeps } from '@/shared/hooks/useWhatsAppDeps';
import { deleteInquiry, archiveInquiry, restoreInquiry } from '@/features/inquiries/inquiriesSlice';
import { exportInquiriesToExcel } from '@/shared/utils/documents/excel';
import { buildInquiryRecipient } from '@/shared/utils/messaging/whatsapp';
import { InquiryForm } from '@/features/inquiries/components/InquiryForm';
import { BookingForm } from '@/features/bookings/components/BookingForm';
import { TransferForm } from '@/features/transfers/components/TransferForm';
import { ExcursionForm } from '@/features/excursions/components/ExcursionForm';
import { FlightForm } from '@/features/flights/components/FlightForm';
import { WhatsAppSendModal } from '@/features/messages/components/WhatsAppSendModal';
import { InquiriesHeader } from '@/features/inquiries/components/InquiriesHeader';
import { InquiriesStats } from '@/features/inquiries/components/InquiriesStats';
import { InquiriesStream } from '@/features/inquiries/components/InquiriesStream';
import { InquiriesInspector } from '@/features/inquiries/components/InquiriesInspector';
import { ConfirmDialog } from '@/shared/components/ui';
import {
  EMPTY_FILTERS,
  PAGE_SIZE,
  buildAssignedOptions,
  buildConvertPrefill,
  buildFilteredInquiries,
  buildInquiryDossier,
  buildInquiryStats,
  buildSortedInquiries,
  type ConvertTarget,
} from '@/features/inquiries/inquiriesView';
import '@/features/inquiries/components/inquiriesOps.css';

export default function InquiriesPage() {
  const { t } = useI18n();
  const dispatch = useAppDispatch();
  const { admin } = useRecordPermissions();
  const inquiries = useAppSelector((s) => s.inquiries.inquiries);
  const hotels = useAppSelector((s) => s.hotels.hotels);
  const employees = useAppSelector((s) => s.employees.employees);
  const bookings = useAppSelector((s) => s.bookings.bookings);
  const transfers = useAppSelector((s) => s.transfers.transfers);
  const excursions = useAppSelector((s) => s.excursions.excursions);
  const flights = useAppSelector((s) => s.flights.flights);
  const whatsappDeps = useWhatsAppDeps();
  const base = useAppSelector((s) => s.settings.baseCurrency);

  const [filters, setFilters] = useState<InquiryFilters>(EMPTY_FILTERS);
  const [showArchived, setShowArchived] = useState(false);
  const [sortKey, setSortKey] = useState<InquirySortKey>('createdAt');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [pageIndex, setPageIndex] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Inquiry | null>(null);
  const [deleting, setDeleting] = useState<Inquiry | null>(null);
  const [whatsAppTarget, setWhatsAppTarget] = useState<Inquiry | null>(null);
  const [convertTarget, setConvertTarget] = useState<ConvertTarget | null>(null);
  const [convertFormOpen, setConvertFormOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const activeList = useMemo(() => inquiries.filter((q) => !q.archived), [inquiries]);
  const archivedCount = useMemo(
    () => inquiries.length - activeList.length,
    [inquiries, activeList],
  );

  const assignedOptions = useMemo(() => buildAssignedOptions(inquiries), [inquiries]);

  const filtered = useMemo(
    () => buildFilteredInquiries(inquiries, filters, showArchived),
    [inquiries, filters, showArchived],
  );

  const sorted = useMemo(
    () => buildSortedInquiries(filtered, sortKey, sortDir),
    [filtered, sortKey, sortDir],
  );

  /* Sensitivity: when list/order changes, drop the explicit selection and let the
     inspector follow the leading card. */
  useEffect(() => {
    setSelectedId(null);
  }, [filters, showArchived, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  useEffect(() => {
    setPageIndex((p) => Math.min(p, Math.max(0, totalPages - 1)));
  }, [totalPages]);

  const visible = useMemo(
    () => sorted.slice(pageIndex * PAGE_SIZE, (pageIndex + 1) * PAGE_SIZE),
    [sorted, pageIndex],
  );

  const selected = useMemo(() => {
    if (sorted.length === 0) return null;
    return sorted.find((q) => q._id === selectedId) ?? sorted[0];
  }, [sorted, selectedId]);

  const stats = useMemo(() => buildInquiryStats(activeList), [activeList]);
  const dossier = useMemo(() => buildInquiryDossier(selected, inquiries), [selected, inquiries]);

  const handleSort = (key: InquirySortKey) => {
    if (key === sortKey) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const toggleSortDir = () => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));

  const resetFilters = () => {
    setFilters(EMPTY_FILTERS);
    setShowArchived(false);
  };

  const openAdd = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (q: Inquiry) => {
    setSelectedId(q._id);
    setEditing(q);
    setFormOpen(true);
  };

  const confirmDelete = () => {
    if (deleting) dispatch(deleteInquiry(deleting._id));
    setDeleting(null);
  };

  const toggleArchive = (q: Inquiry) => {
    if (q.archived) dispatch(restoreInquiry(q._id));
    else dispatch(archiveInquiry(q._id));
  };

  const handleConvert = (q: Inquiry, kind: InquiryConvertKind) => {
    setConvertTarget({ inquiry: q, kind });
    setConvertFormOpen(true);
  };

  const closeConvert = () => {
    setConvertFormOpen(false);
    setConvertTarget(null);
  };

  const convertPrefill = useMemo(
    () => (convertTarget ? buildConvertPrefill(convertTarget.inquiry) : null),
    [convertTarget],
  );

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportInquiriesToExcel(sorted, hotels, { bookings, transfers, excursions, flights });
    } finally {
      setExporting(false);
    }
  };

  const toggleMenu = (id: string) => {
    setMenuOpenId((current) => (current === id ? null : id));
  };

  return (
    <div className="iq-root">
      <div className="iq-shell">
        <InquiriesHeader
          canExport={sorted.length > 0}
          exporting={exporting}
          onExport={handleExport}
          onAdd={openAdd}
        />

        <InquiriesStats stats={stats} base={base} />

        <div className="iq-grid">
          <InquiriesStream
            inquiriesCount={inquiries.length}
            sorted={sorted}
            visible={visible}
            selectedId={selected?._id ?? null}
            hotels={hotels}
            employees={employees}
            base={base}
            admin={admin}
            menuOpenId={menuOpenId}
            onMenuToggle={toggleMenu}
            onMenuClose={() => setMenuOpenId(null)}
            onOpen={openEdit}
            onWhatsApp={setWhatsAppTarget}
            onConvert={handleConvert}
            onToggleArchive={toggleArchive}
            onDelete={setDeleting}
            filters={filters}
            setFilters={setFilters}
            showArchived={showArchived}
            onToggleArchived={() => setShowArchived((v) => !v)}
            sortKey={sortKey}
            sortDir={sortDir}
            onSort={handleSort}
            onToggleSortDir={toggleSortDir}
            assignedOptions={assignedOptions}
            stats={stats}
            archivedCount={archivedCount}
            onReset={resetFilters}
            onAdd={openAdd}
            pageIndex={pageIndex}
            totalPages={totalPages}
            onPageChange={setPageIndex}
          />

          <InquiriesInspector
            selected={selected}
            dossier={dossier}
            activeList={activeList}
            onWhatsApp={setWhatsAppTarget}
            onEdit={openEdit}
            onSelect={setSelectedId}
          />
        </div>
      </div>

      <InquiryForm open={formOpen} editing={editing} onClose={() => setFormOpen(false)} />

      {convertTarget?.kind === 'booking' && (
        <BookingForm
          open={convertFormOpen}
          editing={null}
          onClose={closeConvert}
          prefill={convertPrefill?.booking}
          convertFromInquiryId={convertTarget.inquiry._id}
        />
      )}
      {convertTarget?.kind === 'transfer' && (
        <TransferForm
          open={convertFormOpen}
          editing={null}
          onClose={closeConvert}
          prefill={convertPrefill?.transfer}
          convertFromInquiryId={convertTarget.inquiry._id}
        />
      )}
      {convertTarget?.kind === 'excursion' && (
        <ExcursionForm
          open={convertFormOpen}
          editing={null}
          onClose={closeConvert}
          prefill={convertPrefill?.excursion}
          convertFromInquiryId={convertTarget.inquiry._id}
        />
      )}
      {convertTarget?.kind === 'flight' && (
        <FlightForm
          open={convertFormOpen}
          editing={null}
          onClose={closeConvert}
          prefill={convertPrefill?.flight}
          convertFromInquiryId={convertTarget.inquiry._id}
        />
      )}

      <WhatsAppSendModal
        open={!!whatsAppTarget}
        recipient={whatsAppTarget ? buildInquiryRecipient(whatsAppTarget, whatsappDeps) : null}
        onClose={() => setWhatsAppTarget(null)}
      />

      <ConfirmDialog
        open={!!deleting}
        title={t('inquiries.deleteTitle')}
        message={`${t('common.deleteConfirm')}\n${deleting?.clientName ?? '—'}`}
        confirmLabel={t('common.delete')}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
