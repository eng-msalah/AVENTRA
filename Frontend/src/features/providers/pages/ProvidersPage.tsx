import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { ExcursionProvider } from '@/shared/types';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import {
  deleteProvider,
  archiveProvider,
  restoreProvider,
} from '@/features/providers/providersSlice';
import { useExchangeRates } from '@/features/exchangeRates/useExchangeRates';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatNumber, todayISO } from '@/shared/utils/format';
import { ProviderForm } from '@/features/providers/components/ProviderForm';
import { ConfirmDialog } from '@/shared/components/ui';
import {
  PAGE_SIZE,
  providerRef,
  csvCell,
  downloadText,
  buildProviderRows,
  buildProviderAnalytics,
  buildTopRevenueId,
  type FilterKey,
  type SortKey,
  type ProviderAgg,
} from '@/features/providers/providersView';
import { ProvidersHeader } from '@/features/providers/components/ProvidersHeader';
import { ProvidersStats } from '@/features/providers/components/ProvidersStats';
import { ProvidersAlert } from '@/features/providers/components/ProvidersAlert';
import { ProvidersToolbar } from '@/features/providers/components/ProvidersToolbar';
import { ProvidersResults } from '@/features/providers/components/ProvidersResults';
import { ProvidersSidebar } from '@/features/providers/components/ProvidersSidebar';
import '@/features/providers/components/providersOps.css';

export default function ProvidersPage() {
  const { t } = useI18n();
  const dispatch = useAppDispatch();
  const providers = useAppSelector((s) => s.providers.providers);
  const excursions = useAppSelector((s) => s.excursions.excursions);
  const base = useAppSelector((s) => s.settings.baseCurrency);
  const { rates } = useExchangeRates();
  const [searchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [sort, setSort] = useState<SortKey>('revenue');
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ExcursionProvider | null>(null);
  const [deleting, setDeleting] = useState<ExcursionProvider | null>(null);
  const [alertDismissed, setAlertDismissed] = useState(false);

  const today = todayISO();

  const didInitUrlParam = useRef(false);
  useEffect(() => {
    if (didInitUrlParam.current) return;
    didInitUrlParam.current = true;
    const id = searchParams.get('provider');
    if (!id) return;
    const found = providers.find((p) => p._id === id);
    if (found) {
      setEditing(found);
      setFormOpen(true);
    }
  }, [searchParams, providers]);

  const validExcursions = useMemo(() => excursions.filter((e) => !e.archived), [excursions]);

  const rows: ProviderAgg[] = useMemo(
    () => buildProviderRows(providers, validExcursions, base, rates),
    [providers, validExcursions, base, rates],
  );

  const rowById = useMemo(() => {
    const map = new Map<string, ProviderAgg>();
    for (const r of rows) map.set(r.provider._id, r);
    return map;
  }, [rows]);

  const activeProviders = useMemo(() => providers.filter((p) => !p.archived), [providers]);
  const archivedCount = providers.length - activeProviders.length;
  const linkedCount = activeProviders.filter(
    (p) => (rowById.get(p._id)?.count ?? 0) > 0,
  ).length;
  const unlinked = activeProviders.filter((p) => (rowById.get(p._id)?.count ?? 0) === 0);
  const missingContact = activeProviders.filter((p) => !p.contactPhone).length;
  const coveragePct =
    activeProviders.length > 0 ? (linkedCount / activeProviders.length) * 100 : 0;

  const analytics = useMemo(
    () => buildProviderAnalytics(validExcursions, base, rates, today),
    [validExcursions, base, rates, today],
  );

  const topRevenueId = useMemo(() => buildTopRevenueId(rows), [rows]);

  const counts: Record<FilterKey, number> = {
    all: rows.length,
    active: activeProviders.length,
    unlinked: unlinked.length,
    archived: archivedCount,
  };

  const filteredRows = useMemo(() => {
    let list = rows;
    if (filter === 'active') list = rows.filter((r) => !r.provider.archived);
    else if (filter === 'archived') list = rows.filter((r) => r.provider.archived);
    else if (filter === 'unlinked')
      list = rows.filter((r) => !r.provider.archived && r.count === 0);
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter((r) =>
        [
          r.provider.providerName,
          r.provider.contactPerson ?? '',
          r.provider.contactPhone ?? '',
          r.provider.notes ?? '',
          providerRef(r.provider._id),
        ]
          .join(' ')
          .toLowerCase()
          .includes(q),
      );
    }
    return list;
  }, [rows, filter, search]);

  const sortedRows = useMemo(() => {
    const arr = [...filteredRows];
    arr.sort((a, b) => {
      switch (sort) {
        case 'excursions':
          return b.count - a.count;
        case 'guests':
          return b.guests - a.guests;
        case 'name':
          return a.provider.providerName.localeCompare(b.provider.providerName);
        case 'revenue':
        default:
          return b.revenue - a.revenue;
      }
    });
    return arr;
  }, [filteredRows, sort]);

  useEffect(() => {
    setVisible(PAGE_SIZE);
  }, [filteredRows, sort]);

  const shown = sortedRows.slice(0, visible);

  const openAdd = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (provider: ExcursionProvider) => {
    setEditing(provider);
    setFormOpen(true);
  };

  const toggleArchive = (provider: ExcursionProvider) => {
    if (provider.archived) dispatch(restoreProvider(provider._id));
    else dispatch(archiveProvider(provider._id));
  };

  const confirmDelete = () => {
    if (!deleting) {
      setDeleting(null);
      return;
    }
    const linked = excursions.filter((e) => e.providerId === deleting._id).length;
    if (linked > 0) {
      if (deleting.archived) dispatch(restoreProvider(deleting._id));
      else dispatch(archiveProvider(deleting._id));
    } else {
      dispatch(deleteProvider(deleting._id));
    }
    setDeleting(null);
  };

  const deletingLinkedCount = deleting
    ? excursions.filter((e) => e.providerId === deleting._id).length
    : 0;
  const deleteBlocked = deletingLinkedCount > 0;

  const handleExport = () => {
    const header = [
      'Provider',
      'Reference',
      'Contact',
      'Phone',
      'Excursions',
      'Guests',
      'Revenue',
      'Cost',
      'Profit',
      'Margin %',
      'Status',
    ];
    const dataRows: string[][] = [header];
    for (const r of sortedRows) {
      dataRows.push([
        r.provider.providerName,
        providerRef(r.provider._id),
        r.provider.contactPerson ?? '',
        r.provider.contactPhone ?? '',
        String(r.count),
        String(r.guests),
        String(Math.round(r.revenue * 100) / 100),
        String(Math.round(r.cost * 100) / 100),
        String(Math.round(r.profit * 100) / 100),
        r.margin !== null ? String(Math.round(r.margin * 10) / 10) : '',
        r.provider.archived ? 'Archived' : 'Active',
      ]);
    }
    downloadText(
      `\ufeff${dataRows.map((r) => r.map(csvCell).join(',')).join('\r\n')}`,
      'Aviora-Providers.csv',
    );
  };

  const alert =
    !alertDismissed && unlinked.length > 0
      ? {
          text: t('providers.ops.alert.text').replace(
            '{count}',
            formatNumber(unlinked.length, 0),
          ),
          onAction: () => {
            setFilter('unlinked');
            setSearch('');
          },
        }
      : null;

  const s1Bar =
    providers.length > 0 ? (activeProviders.length / providers.length) * 100 : 0;
  const s2Bar = providers.length > 0 ? (linkedCount / providers.length) * 100 : 0;
  const s3Bar = analytics.margin !== null ? Math.max(0, Math.min(100, analytics.margin)) : 0;
  const avgGuests = validExcursions.length > 0 ? analytics.guests / validExcursions.length : 0;
  const avgRevenue =
    activeProviders.length > 0 ? analytics.revenue / activeProviders.length : 0;

  return (
    <div className="prv-root">
      <ProvidersHeader
        activeCount={activeProviders.length}
        onExport={handleExport}
        onAdd={openAdd}
      />

      <ProvidersStats
        analytics={analytics}
        providersCount={providers.length}
        activeCount={activeProviders.length}
        linkedCount={linkedCount}
        archivedCount={archivedCount}
        validExcursionsCount={validExcursions.length}
        avgGuests={avgGuests}
        avgRevenue={avgRevenue}
        s1Bar={s1Bar}
        s2Bar={s2Bar}
        s3Bar={s3Bar}
        base={base}
      />

      {alert && (
        <ProvidersAlert
          text={alert.text}
          onAction={alert.onAction}
          onDismiss={() => setAlertDismissed(true)}
        />
      )}

      <div className="prv-workspace">
        <div className="prv-main">
          <ProvidersToolbar
            search={search}
            onSearchChange={setSearch}
            filter={filter}
            onFilterChange={setFilter}
            counts={counts}
            sort={sort}
            onSortChange={setSort}
            sortedCount={sortedRows.length}
            totalCount={rows.length}
            base={base}
          />

          <ProvidersResults
            shown={shown}
            sortedCount={sortedRows.length}
            topRevenueId={topRevenueId}
            base={base}
            onEdit={openEdit}
            onToggleArchive={toggleArchive}
            onDelete={setDeleting}
            onAdd={openAdd}
            onLoadMore={() => setVisible((v) => v + PAGE_SIZE)}
          />
        </div>

        <ProvidersSidebar
          analytics={analytics}
          providers={providers}
          activeCount={activeProviders.length}
          archivedCount={archivedCount}
          linkedCount={linkedCount}
          missingContact={missingContact}
          coveragePct={coveragePct}
          base={base}
        />
      </div>

      <ProviderForm open={formOpen} editing={editing} onClose={() => setFormOpen(false)} />

      <ConfirmDialog
        open={!!deleting}
        title={t(deleteBlocked ? 'provider.deleteBlockedTitle' : 'provider.deleteTitle')}
        message={
          deleteBlocked
            ? `${t('provider.deleteBlockedMessage').replace('{count}', String(deletingLinkedCount))}\n${deleting?.providerName ?? ''}`
            : `${t('provider.deleteHint')}\n${deleting?.providerName ?? ''}`
        }
        confirmLabel={t(deleteBlocked ? 'provider.archiveAction' : 'common.delete')}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
