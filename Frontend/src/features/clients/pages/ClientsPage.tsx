import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import {
  archiveClient,
  deleteClient,
  restoreClient,
} from '@/features/clients/clientsSlice';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useExchangeRates } from '@/features/exchangeRates/useExchangeRates';
import { useI18n } from '@/shared/hooks/useI18n';
import { buildClientProfiles, type ClientProfile } from '@/shared/utils/clientProfile';
import { formatNumber, todayISO } from '@/shared/utils/format';
import { flushPendingPush } from '@/shared/store/cloudSync';
import { ConfirmDialog } from '@/shared/components/ui';
import {
  BAR_KINDS,
  KIND_ARRAYS,
  PAGE_SIZE,
  RING_C,
  clientMetrics,
  type ServiceFilter,
  type SortKey,
  type StatusFilter,
} from '@/features/clients/clientsView';
import { ClientsHeader } from '@/features/clients/components/ClientsHeader';
import { ClientsStats } from '@/features/clients/components/ClientsStats';
import { ClientsFilterBar } from '@/features/clients/components/ClientsFilterBar';
import { ClientsResults } from '@/features/clients/components/ClientsResults';
import { ClientsFooter } from '@/features/clients/components/ClientsFooter';
import { NewClientModal } from '@/features/clients/components/NewClientModal';
import '@/features/clients/components/clientsOps.css';

export default function ClientsPage() {
  const { t } = useI18n();
  const dispatch = useAppDispatch();
  const bookings = useAppSelector((s) => s.bookings.bookings);
  const transfers = useAppSelector((s) => s.transfers.transfers);
  const excursions = useAppSelector((s) => s.excursions.excursions);
  const flights = useAppSelector((s) => s.flights.flights);
  const clients = useAppSelector((s) => s.clients.clients);
  const base = useAppSelector((s) => s.settings.baseCurrency);
  const syncStatus = useAppSelector((s) => s.sync.status);
  const { rates } = useExchangeRates();
  const currencies = useCurrencies();

  const [search, setSearch] = useState('');
  const [serviceFilter, setServiceFilter] = useState<ServiceFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortBy, setSortBy] = useState<SortKey>('recent');
  const [showArchived, setShowArchived] = useState(false);
  const [page, setPage] = useState(1);
  const [deleting, setDeleting] = useState<ClientProfile | null>(null);
  const [newOpen, setNewOpen] = useState(false);

  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    setPage(1);
  }, [search, serviceFilter, statusFilter, sortBy, showArchived]);

  const archivedClientIds = useMemo(
    () => new Set(clients.filter((c) => c.archived).map((c) => c._id)),
    [clients],
  );

  const clientOwnerById = useMemo(
    () => new Map(clients.map((c) => [c._id, c.createdById ?? null])),
    [clients],
  );

  const clientCreatedById = useMemo(
    () => new Map(clients.map((c) => [c._id, c.createdAt])),
    [clients],
  );

  const profiles = useMemo(() => {
    const serviceProfiles = buildClientProfiles(bookings, transfers, excursions, flights);
    const profileIds = new Set(serviceProfiles.map((p) => p.clientId).filter(Boolean));
    for (const c of clients) {
      if (c.archived || profileIds.has(c._id)) continue;
      serviceProfiles.push({
        key: c._id,
        clientId: c._id,
        name: c.fullName,
        phone: c.phone,
        nationality: c.nationality,
        defaultCountryCode: c.defaultCountryCode,
        companionName: c.companionName,
        companionNationality: c.companionNationality,
        bookings: [],
        transfers: [],
        excursions: [],
        flights: [],
      });
    }
    serviceProfiles.sort((a, z) => a.name.localeCompare(z.name));
    return serviceProfiles;
  }, [bookings, transfers, excursions, flights, clients]);

  const withArchived = useMemo(
    () =>
      profiles.map((c) => ({
        c,
        archived: c.clientId ? archivedClientIds.has(c.clientId) : false,
      })),
    [profiles, archivedClientIds],
  );

  const metrics = useMemo(
    () => new Map(profiles.map((c) => [c.key, clientMetrics(c, base, rates)])),
    [profiles, base, rates],
  );

  const archivedCount = useMemo(
    () => withArchived.filter((x) => x.archived).length,
    [withArchived],
  );

  const totals = useMemo(() => {
    let charged = 0;
    let paid = 0;
    let remaining = 0;
    let repeat = 0;
    let services = 0;
    for (const c of profiles) {
      const m = metrics.get(c.key)!;
      charged += m.charged;
      paid += m.paid;
      remaining += m.remaining;
      services += m.services;
      if (m.services > 1) repeat += 1;
    }
    return { charged, paid, remaining, repeat, services };
  }, [profiles, metrics]);

  const collectedShare = totals.charged > 0.001 ? (totals.paid / totals.charged) * 100 : 0;
  const repeatRate = profiles.length > 0 ? (totals.repeat / profiles.length) * 100 : 0;
  const nationalityCount = useMemo(
    () => new Set(profiles.map((p) => p.nationality).filter(Boolean)).size,
    [profiles],
  );

  const firstSeenOf = useCallback(
    (p: ClientProfile): string => {
      if (p.firstActivityDate && p.lastActivityDate) return p.firstActivityDate;
      const id = p.clientId ? clientCreatedById.get(p.clientId) : null;
      if (id) return id;
      return p.firstActivityDate ?? p.lastActivityDate ?? '';
    },
    [clientCreatedById],
  );

  const sparkline = useMemo(() => {
    const now = new Date();
    const buckets: number[] = [0, 0, 0, 0, 0, 0];
    for (const p of profiles) {
      const d = firstSeenOf(p);
      if (!d) continue;
      const t = +new Date(d);
      if (!Number.isFinite(t)) continue;
      const dt = new Date(t);
      const months =
        (now.getFullYear() - dt.getFullYear()) * 12 + (now.getMonth() - dt.getMonth());
      if (months >= 0 && months < 6) buckets[5 - months] += 1;
    }
    return buckets;
  }, [profiles, firstSeenOf]);

  const newThisMonth = useMemo(() => {
    const now = new Date();
    return profiles.reduce((acc, p) => {
      const d = new Date(firstSeenOf(p));
      const n = +d;
      if (!Number.isFinite(n)) return acc;
      if (d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth())
        return acc + 1;
      return acc;
    }, 0);
  }, [profiles, firstSeenOf]);

  const recentlyActive = useMemo(() => {
    const cutoff = Date.now() - 48 * 3600 * 1000;
    return profiles.filter((p) => {
      const t = p.lastActivityDate ? +new Date(p.lastActivityDate) : NaN;
      return Number.isFinite(t) && t >= cutoff;
    }).length;
  }, [profiles]);

  const statusCounts = useMemo(() => {
    const counts: Record<StatusFilter, number> = {
      all: 0,
      paid: 0,
      outstanding: 0,
      repeat: 0,
    };
    for (const x of withArchived) {
      if (x.archived) continue;
      const m = metrics.get(x.c.key)!;
      counts.all += 1;
      if (m.services > 1) counts.repeat += 1;
      if (m.remaining <= 0.001) counts.paid += 1;
      else counts.outstanding += 1;
    }
    return counts;
  }, [withArchived, metrics]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = withArchived;
    if (!showArchived) list = list.filter((x) => !x.archived);
    if (serviceFilter !== 'all') {
      const kindArr = KIND_ARRAYS[serviceFilter];
      list = list.filter((x) => x.c[kindArr].length > 0);
    }
    if (statusFilter !== 'all') {
      list = list.filter((x) => {
        const m = metrics.get(x.c.key)!;
        if (statusFilter === 'paid') return m.remaining <= 0.001;
        if (statusFilter === 'outstanding') return m.remaining > 0.001;
        return m.services > 1;
      });
    }
    if (!q) return list;
    return list.filter(
      (x) =>
        x.c.name.toLowerCase().includes(q) ||
        (x.c.phone ?? '').toLowerCase().includes(q) ||
        (x.c.nationality ?? '').toLowerCase().includes(q),
    );
  }, [withArchived, search, showArchived, serviceFilter, statusFilter, metrics]);

  const sorted = useMemo(() => {
    const list = [...filtered];
    const val = (x: (typeof list)[number]) => metrics.get(x.c.key)!;
    switch (sortBy) {
      case 'value':
        list.sort(
          (a, b) => val(b).charged - val(a).charged || a.c.name.localeCompare(b.c.name),
        );
        break;
      case 'volume':
        list.sort(
          (a, b) => val(b).services - val(a).services || a.c.name.localeCompare(b.c.name),
        );
        break;
      case 'outstanding':
        list.sort(
          (a, b) => val(b).remaining - val(a).remaining || a.c.name.localeCompare(b.c.name),
        );
        break;
      default:
        list.sort((a, b) => {
          const ta = a.c.lastActivityDate ? +new Date(a.c.lastActivityDate) : -Infinity;
          const tb = b.c.lastActivityDate ? +new Date(b.c.lastActivityDate) : -Infinity;
          return tb - ta || a.c.name.localeCompare(b.c.name);
        });
    }
    return list;
  }, [filtered, metrics, sortBy]);

  const pageCount = useMemo(
    () => Math.max(1, Math.ceil(sorted.length / PAGE_SIZE)),
    [sorted.length],
  );

  useEffect(() => {
    if (page > pageCount) setPage(Math.max(1, pageCount));
  }, [page, pageCount]);

  const pageItems = useMemo(() => {
    if (pageCount <= 7) return Array.from({ length: pageCount }, (_, i) => i + 1);
    const items: (number | 'gap')[] = [1];
    if (page > 3) items.push('gap');
    const start = Math.max(2, page - 1);
    const end = Math.min(pageCount - 1, page + 1);
    for (let i = start; i <= end; i += 1) items.push(i);
    if (page < pageCount - 2) items.push('gap');
    items.push(pageCount);
    return items;
  }, [page, pageCount]);

  const first = (page - 1) * PAGE_SIZE;
  const pageItemsSlice = sorted.slice(first, first + PAGE_SIZE);
  const shownText =
    sorted.length === 0
      ? '0'
      : `${formatNumber(first + 1, 0)}–${formatNumber(
          Math.min(first + PAGE_SIZE, sorted.length),
          0,
        )}`;

  const loyaltyKey =
    repeatRate >= 40
      ? 'clients.loyaltyHigh'
      : repeatRate >= 20
        ? 'clients.loyaltySteady'
        : 'clients.loyaltyGrowing';

  const barData = useMemo(() => {
    const max = Math.max(
      1,
      ...BAR_KINDS.map((k) => profiles.reduce((s, p) => s + p[k.arrKey].length, 0)),
    );
    return BAR_KINDS.map((k) => ({
      ...k,
      count: profiles.reduce((s, p) => s + p[k.arrKey].length, 0),
      h: Math.max(
        6,
        Math.round(
          (profiles.reduce((s, p) => s + p[k.arrKey].length, 0) / max) * 18,
        ),
      ),
    }));
  }, [profiles]);

  const spMax = Math.max(1, ...sparkline);
  const spPts = sparkline.map((v, i) => ({
    x: 2 + i * (92 / 5),
    y: 32 - (v / spMax) * 28,
  }));
  const spD = `M ${spPts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' L ')}`;

  const ringOffset = RING_C * (1 - Math.min(100, repeatRate) / 100);

  const toggleArchive = (c: ClientProfile) => {
    if (!c.clientId) return;
    if (archivedClientIds.has(c.clientId)) dispatch(restoreClient(c.clientId));
    else dispatch(archiveClient(c.clientId));
  };

  const deletingLinkedCount = deleting ? clientMetrics(deleting, base, rates).services : 0;
  const deleteBlocked = deletingLinkedCount > 0;

  const confirmDelete = () => {
    if (!deleting) {
      setDeleting(null);
      return;
    }
    if (deleteBlocked) {
      if (deleting.clientId) dispatch(archiveClient(deleting.clientId));
    } else {
      if (deleting.clientId) dispatch(deleteClient(deleting.clientId));
    }
    setDeleting(null);
  };

  const handleSync = () => flushPendingPush();

  const exportCsv = () => {
    const esc = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
    const rows: string[][] = [
      ['Name', 'Phone', 'Nationality', 'Services', 'Lifetime Value', 'Paid', 'Outstanding', 'Status'],
    ];
    for (const { c } of sorted) {
      const m = metrics.get(c.key)!;
      rows.push([
        c.name,
        c.phone ?? '',
        c.nationality ?? '',
        String(m.services),
        m.charged.toFixed(2),
        m.paid.toFixed(2),
        m.remaining.toFixed(2),
        m.remaining <= 0.001 ? 'Paid' : 'Outstanding',
      ]);
    }
    const csv = rows.map((r) => r.map(esc).join(',')).join('\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aviora-clients-${todayISO()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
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
  const syncOk =
    syncStatus !== 'offline' && syncStatus !== 'error' && syncStatus !== 'conflict';

  return (
    <div className="cld-root">
      <div className="cld-shell">
        <ClientsHeader onSync={handleSync} onExport={exportCsv} onNew={() => setNewOpen(true)} />

        <ClientsStats
          profilesCount={profiles.length}
          repeatRate={repeatRate}
          nationalityCount={nationalityCount}
          newThisMonth={newThisMonth}
          recentlyActive={recentlyActive}
          spD={spD}
          spPts={spPts}
          ringOffset={ringOffset}
          repeatCount={totals.repeat}
          servicesCount={totals.services}
          charged={totals.charged}
          collectedShare={collectedShare}
          loyaltyKey={loyaltyKey}
          barData={barData}
          base={base}
        />

        <ClientsFilterBar
          search={search}
          onSearchChange={setSearch}
          searchRef={searchRef}
          serviceFilter={serviceFilter}
          onServiceFilterChange={setServiceFilter}
          sortBy={sortBy}
          onSortByChange={setSortBy}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          statusCounts={statusCounts}
          showArchived={showArchived}
          onToggleArchived={() => setShowArchived((v) => !v)}
          archivedCount={archivedCount}
        />

        <ClientsResults
          pageItemsSlice={pageItemsSlice}
          first={first}
          profilesCount={profiles.length}
          base={base}
          rates={rates}
          currencies={currencies}
          clientOwnerById={clientOwnerById}
          onToggleArchive={toggleArchive}
          onDelete={setDeleting}
        />

        <ClientsFooter
          shownText={shownText}
          sortedCount={sorted.length}
          syncOk={syncOk}
          syncLabelKey={syncLabelKey}
          page={page}
          pageCount={pageCount}
          pageItems={pageItems}
          onPrev={() => setPage((p) => Math.max(1, p - 1))}
          onNext={() => setPage((p) => Math.min(pageCount, p + 1))}
          onPage={setPage}
        />
      </div>

      {newOpen && <NewClientModal onClose={() => setNewOpen(false)} />}

      <ConfirmDialog
        open={!!deleting}
        title={t(deleteBlocked ? 'client.deleteBlockedTitle' : 'client.deleteTitle')}
        message={
          deleteBlocked
            ? `${t('client.deleteBlockedMessage').replace('{count}', String(deletingLinkedCount))}\n${deleting?.name ?? ''}`
            : `${t('client.deleteHint')}\n${deleting?.name ?? ''}`
        }
        confirmLabel={t(deleteBlocked ? 'client.archiveAction' : 'common.delete')}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
