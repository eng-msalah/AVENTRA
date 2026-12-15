import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { Airline } from '@/shared/types';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import { deleteAirline, archiveAirline, restoreAirline } from '@/features/airlines/airlinesSlice';
import { useExchangeRates } from '@/features/exchangeRates/useExchangeRates';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatNumber } from '@/shared/utils/format';
import { AirlineForm } from '@/features/airlines/components/AirlineForm';
import { ConfirmDialog } from '@/shared/components/ui';
import {
  buildPerAirline,
  buildAirlinesAnalytics,
  csvCell,
  downloadText,
  type FilterKey,
} from '@/features/airlines/airlinesView';
import { AirlinesHeader } from '@/features/airlines/components/AirlinesHeader';
import { AirlinesStats } from '@/features/airlines/components/AirlinesStats';
import { AirlinesAlert, type AirlinesAlertData } from '@/features/airlines/components/AirlinesAlert';
import { AirlinesToolbar } from '@/features/airlines/components/AirlinesToolbar';
import { AirlinesResults } from '@/features/airlines/components/AirlinesResults';
import { AirlinesSidebar } from '@/features/airlines/components/AirlinesSidebar';
import '@/features/airlines/components/airlinesOps.css';

const PAGE_SIZE = 6;

export default function AirlinesPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const airlines = useAppSelector((s) => s.airlines.airlines);
  const flights = useAppSelector((s) => s.flights.flights);
  const base = useAppSelector((s) => s.settings.baseCurrency);
  const { rates } = useExchangeRates();
  const [searchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Airline | null>(null);
  const [deleting, setDeleting] = useState<Airline | null>(null);
  const [alertDismissed, setAlertDismissed] = useState(false);

  const didInitUrlParam = useRef(false);
  useEffect(() => {
    if (didInitUrlParam.current) return;
    didInitUrlParam.current = true;
    const id = searchParams.get('airline');
    if (!id) return;
    const found = airlines.find((a) => a._id === id);
    if (found) {
      setEditing(found);
      setFormOpen(true);
    }
  }, [searchParams, airlines]);

  const activeFlights = useMemo(() => flights.filter((f) => !f.archived), [flights]);

  const perAirline = useMemo(
    () => buildPerAirline(activeFlights, base, rates),
    [activeFlights, base, rates],
  );

  const analytics = useMemo(
    () => buildAirlinesAnalytics(airlines, activeFlights, perAirline, base, rates),
    [activeFlights, airlines, perAirline, base, rates],
  );

  const counts: Record<FilterKey, number> = {
    all: airlines.length,
    active: analytics.activeAirlines,
    archived: analytics.archivedCount,
    unlinked: analytics.unlinkedCount,
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return airlines.filter((a) => {
      if (filter === 'active' && a.archived) return false;
      if (filter === 'archived' && !a.archived) return false;
      if (filter === 'unlinked') {
        if (a.archived) return false;
        if ((perAirline.get(a._id)?.flights ?? 0) > 0) return false;
      }
      if (q) {
        const hay = [a.airlineName, a.contactPerson ?? '', a.contactPhone ?? '']
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [airlines, filter, search, perAirline]);

  useEffect(() => {
    setVisible(PAGE_SIZE);
  }, [filtered]);

  const shown = filtered.slice(0, visible);

  const openAdd = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (airline: Airline) => {
    setEditing(airline);
    setFormOpen(true);
  };

  const toggleArchive = (airline: Airline) => {
    if (airline.archived) dispatch(restoreAirline(airline._id));
    else dispatch(archiveAirline(airline._id));
  };

  const confirmDelete = () => {
    if (!deleting) {
      setDeleting(null);
      return;
    }
    const linked = flights.filter((f) => f.airlineId === deleting._id).length;
    if (linked > 0) {
      if (deleting.archived) dispatch(restoreAirline(deleting._id));
      else dispatch(archiveAirline(deleting._id));
    } else {
      dispatch(deleteAirline(deleting._id));
    }
    setDeleting(null);
  };

  const deletingLinkedCount = deleting
    ? flights.filter((f) => f.airlineId === deleting._id).length
    : 0;
  const deleteBlocked = deletingLinkedCount > 0;

  const handleExport = () => {
    const header = [
      'Name',
      'Contact',
      'Phone',
      'Flights',
      'Passengers',
      'Revenue',
      'Profit',
      'Status',
      'Notes',
    ];
    const rows: string[][] = [header];
    for (const a of filtered) {
      const s = perAirline.get(a._id);
      rows.push([
        a.airlineName,
        a.contactPerson ?? '',
        a.contactPhone ?? '',
        String(s?.flights ?? 0),
        String(s?.pax ?? 0),
        String(Math.round((s?.revenue ?? 0) * 100) / 100),
        String(Math.round((s?.profit ?? 0) * 100) / 100),
        a.archived ? 'Archived' : 'Active',
        a.notes ?? '',
      ]);
    }
    downloadText(
      `\ufeff${rows.map((r) => r.map(csvCell).join(',')).join('\r\n')}`,
      'Aviora-Airlines.csv',
    );
  };

  const alert: AirlinesAlertData | null =
    !alertDismissed && analytics.unlinkedCount > 0
      ? {
          tone: 'warn',
          icon: 'link_off',
          title: t('airlines.ops.alert.titleNoFlights'),
          tag: t('airlines.ops.alert.tag'),
          text: t('airlines.ops.alert.textNoFlights').replace(
            '{count}',
            formatNumber(analytics.unlinkedCount, 0),
          ),
          actionLabel: t('airlines.ops.alert.action'),
          onAction: () => navigate('/flights'),
        }
      : !alertDismissed && analytics.archivedCount > 0
        ? {
            tone: 'info',
            icon: 'inventory_2',
            title: t('airlines.ops.alert.titleArchived'),
            tag: t('airlines.ops.alert.tagArchived'),
            text: t('airlines.ops.alert.textArchived').replace(
              '{count}',
              formatNumber(analytics.archivedCount, 0),
            ),
            actionLabel: t('airlines.ops.alert.viewArchived'),
            onAction: () => setFilter('archived'),
          }
        : null;

  return (
    <div className="alc-root">
      <AirlinesHeader
        activeCount={analytics.activeAirlines}
        onExport={handleExport}
        onAdd={openAdd}
      />

      <AirlinesStats analytics={analytics} airlinesCount={airlines.length} base={base} />

      {alert && (
        <AirlinesAlert alert={alert} onDismiss={() => setAlertDismissed(true)} />
      )}

      <div className="alc-workspace">
        <div className="alc-main">
          <AirlinesToolbar
            search={search}
            onSearchChange={setSearch}
            filter={filter}
            onFilterChange={setFilter}
            counts={counts}
          />

          <AirlinesResults
            shown={shown}
            filteredCount={filtered.length}
            perAirline={perAirline}
            base={base}
            pageSize={PAGE_SIZE}
            onEdit={openEdit}
            onToggleArchive={toggleArchive}
            onDelete={setDeleting}
            onAdd={openAdd}
            onLoadMore={() => setVisible((v) => v + PAGE_SIZE)}
          />
        </div>

        <AirlinesSidebar analytics={analytics} airlines={airlines} />
      </div>

      <AirlineForm open={formOpen} editing={editing} onClose={() => setFormOpen(false)} />

      <ConfirmDialog
        open={!!deleting}
        title={t(deleteBlocked ? 'airline.deleteBlockedTitle' : 'airline.deleteTitle')}
        message={
          deleteBlocked
            ? `${t('airline.deleteBlockedMessage').replace('{count}', String(deletingLinkedCount))}\n${deleting?.airlineName ?? ''}`
            : `${t('airline.deleteHint')}\n${deleting?.airlineName ?? ''}`
        }
        confirmLabel={t(deleteBlocked ? 'airline.archiveAction' : 'common.delete')}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
