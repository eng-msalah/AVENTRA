import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  apiErrorMessage,
  useGetAnnouncementsQuery,
  useCreateAnnouncementMutation,
  useUpdateAnnouncementMutation,
  useDeleteAnnouncementMutation,
  useGetCompaniesQuery,
  type AnnouncementChannel,
  type AnnouncementInput,
  type AnnouncementRow,
  type AnnouncementStatus,
  type AnnouncementType,
} from '@/features/superadmin/superAdminApi';
import { useI18n } from '@/shared/hooks/useI18n';
import {
  IconAlert,
  IconArchive,
  IconBell,
  IconBuilding,
  IconCheck,
  IconCheckCircle,
  IconChevronLeft,
  IconChevronRight,
  IconClock,
  IconClose,
  IconDownload,
  IconEdit,
  IconEye,
  IconFilter,
  IconGavel,
  IconHub,
  IconMail,
  IconPlus,
  IconRefresh,
  IconSearch,
  IconShieldLock,
  IconTerminal,
  IconTrash,
  IconTrendUp,
  IconUsers,
  IconWarning,
  IconZap,
  LoadingGate,
} from '@/shared/components/ui';
import { formatNumber } from '@/shared/utils/format';
import Sparkline from '../components/Sparkline';
import SuperAdminShell from './SuperAdminShell';
import './superadmin.css';
import './superAdminHealth.css';
import './superAdminAudit.css';
import './superAdminAnnouncements.css';

/**
 * Super Admin â€” Announcements & Broadcast Center.
 *
 * Ported from `SuperAdminAnnouncements.html` and rendered inside the shared
 * SuperAdminShell. Every card is a real `Announcement` document served by
 * `GET /api/superadmin/announcements` (seeded from the real tenant directory,
 * then driven by the composer below). Publishing a broadcast dispatches the
 * payload over the WebSocket mesh to the targeted agencies via
 * `broadcastToCompanySet`; every life-cycle action is hash-chained into the
 * immutable audit ledger.
 */

type FilterTab = 'all' | AnnouncementStatus;
type TypeFilter = 'all' | AnnouncementType;
type ChannelFilter = 'all' | AnnouncementChannel;
type AudienceFilter = 'all' | 'specific';
type PageSize = '5' | '10' | '25' | '50';

const TYPES: AnnouncementType[] = ['critical', 'maintenance', 'feature', 'compliance', 'informational'];
const CHANNELS: AnnouncementChannel[] = ['banner', 'modal', 'email', 'webhook', 'feed'];

const TYPE_META: Record<AnnouncementType, { tone: string; icon: ReactNode }> = {
  critical: { tone: 'critical', icon: <IconWarning className="icon--xs" /> },
  maintenance: { tone: 'maintenance', icon: <IconClock className="icon--xs" /> },
  feature: { tone: 'feature', icon: <IconTrendUp className="icon--xs" /> },
  compliance: { tone: 'compliance', icon: <IconGavel className="icon--xs" /> },
  informational: { tone: 'informational', icon: <IconBell className="icon--xs" /> },
};

const CHANNEL_ICON: Record<AnnouncementChannel, ReactNode> = {
  banner: <IconBell className="icon--xs" />,
  modal: <IconWarning className="icon--xs" />,
  email: <IconMail className="icon--xs" />,
  webhook: <IconHub className="icon--xs" />,
  feed: <IconBell className="icon--xs" />,
};

function fmt(t: (k: string) => string, key: string, values: Record<string, string | number>): string {
  let s = t(key);
  for (const [k, v] of Object.entries(values)) s = s.replace(`{${k}}`, String(v));
  return s;
}

function utcDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

const matches = (needle: string, a: AnnouncementRow): boolean => {
  const q = needle.trim().toLowerCase();
  if (!q) return true;
  const hay = [a.code, a.title, a.author.name, a.author.email, a.tag ?? '', a.type, a.status, a.audienceLabel, JSON.stringify(a.scope)]
    .join(' ')
    .toLowerCase();
  return hay.includes(q);
};

export default function SuperAdminAnnouncementsPage() {
  const { t } = useI18n();
  const [live, setLive] = useState(true);
  const { data, isLoading, error, refetch } = useGetAnnouncementsQuery(undefined, {
    pollingInterval: live ? 20000 : 0,
  });
  const { data: companies = [] } = useGetCompaniesQuery();
  const [createAnnouncement, { isLoading: creating }] = useCreateAnnouncementMutation();
  const [updateAnnouncement, { isLoading: updating }] = useUpdateAnnouncementMutation();
  const [deleteAnnouncement, { isLoading: removing }] = useDeleteAnnouncementMutation();

  const busy = creating || updating || removing;

  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<FilterTab>('all');
  const [type, setType] = useState<TypeFilter>('all');
  const [channel, setChannel] = useState<ChannelFilter>('all');
  const [audienceFilter, setAudienceFilter] = useState<AudienceFilter>('all');
  const [pageSize, setPageSize] = useState<PageSize>('10');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AnnouncementRow | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const toastTicker = useRef(0);

  const [cTitle, setCTitle] = useState('');
  const [cType, setCType] = useState<AnnouncementType>('feature');
  const [cChannels, setCChannels] = useState<Set<AnnouncementChannel>>(new Set(['banner']));
  const [cAck, setCAck] = useState(false);
  const [cPinned, setCPinned] = useState(false);
  const [cScope, setCScope] = useState<'all' | 'specific'>('all');
  const [cCompanyIds, setCCompanyIds] = useState<Set<string>>(new Set());
  const [cSchedule, setCSchedule] = useState('');
  const [cExpire, setCExpire] = useState('');
  const [cTag, setCTag] = useState('');
  const [cBody, setCBody] = useState('');

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    setPage(1);
  }, [search, tab, type, channel, audienceFilter, pageSize]);

  const blockMeta = (row: AnnouncementRow) => TYPE_META[row.type] ?? TYPE_META.informational;

  const rows = useMemo(() => {
    if (!data) return [];
    return data.announcements.filter((a) => {
      if (tab !== 'all' && a.status !== tab) return false;
      if (type !== 'all' && a.type !== type) return false;
      if (channel !== 'all' && !a.channels.includes(channel)) return false;
      if (audienceFilter === 'specific' && a.scope.mode !== 'specific') return false;
      return matches(search, a);
    });
  }, [data, tab, type, channel, audienceFilter, search]);

  const pageCount = Math.max(1, Math.ceil(rows.length / Number(pageSize)));
  const safePage = Math.min(page, pageCount);
  const pageRows = rows.slice((safePage - 1) * Number(pageSize), safePage * Number(pageSize));

  const counts = useMemo(() => {
    const c: Record<FilterTab, number> = { all: 0, draft: 0, scheduled: 0, published: 0, archived: 0 };
    for (const a of data?.announcements ?? []) {
      c.all += 1;
      c[a.status] += 1;
    }
    return c;
  }, [data]);

  const stats = data?.stats;
  const statCount = (key: keyof NonNullable<typeof stats>) => (stats ? Number(stats[key] ?? 0) : 0);

  const editingRow = editingId && data ? data.announcements.find((r) => r._id === editingId) ?? null : null;

  const showToast = (kind: 'ok' | 'err', text: string) => {
    toastTicker.current += 1;
    setToast({ kind, text });
  };

  const act = async (fn: () => Promise<unknown>, okKey: string): Promise<boolean> => {
    try {
      await fn();
      showToast('ok', t(okKey));
      return true;
    } catch (e) {
      showToast('err', `${t('saan.msg.error')}: ${apiErrorMessage(e, t('saan.msg.error'))}`);
      return false;
    }
  };

  const resetComposer = () => {
    setEditingId(null);
    setCTitle('');
    setCType('feature');
    setCChannels(new Set(['banner']));
    setCAck(false);
    setCPinned(false);
    setCScope('all');
    setCCompanyIds(new Set());
    setCSchedule('');
    setCExpire('');
    setCTag('');
    setCBody('');
  };

  const startNew = () => {
    resetComposer();
    setSelected(null);
  };

  const startEdit = (row: AnnouncementRow) => {
    setSelected(null);
    setEditingId(row._id);
    setCTitle(row.title);
    setCType(row.type);
    setCChannels(new Set(row.channels));
    setCAck(row.requireAck);
    setCPinned(row.pinned);
    setCScope(row.scope.mode);
    setCCompanyIds(new Set(row.scope.companyIds));
    setCSchedule(row.scheduledAt ? toLocalInput(row.scheduledAt) : '');
    setCExpire(row.expireAt ? toLocalInput(row.expireAt) : '');
    setCTag(row.tag ?? '');
    setCBody(row.body || '');
  };

  const buildInput = (status: 'draft' | 'scheduled' | 'published'): AnnouncementInput => ({
    title: cTitle,
    body: cBody,
    type: cType,
    tag: cTag || undefined,
    channels: Array.from(cChannels),
    requireAck: cAck,
    pinned: cPinned,
    scope: cScope === 'specific' ? { mode: 'specific', companyIds: Array.from(cCompanyIds) } : { mode: 'all' },
    scheduledAt: cSchedule ? new Date(cSchedule).toISOString() : null,
    expireAt: cExpire ? new Date(cExpire).toISOString() : null,
    status,
  });

  const toggleChannel = (ch: AnnouncementChannel) => {
    setCChannels((prev) => {
      const next = new Set(prev);
      if (next.has(ch)) next.delete(ch);
      else next.add(ch);
      return next;
    });
  };

  const toggleCompany = (id: string) => {
    setCCompanyIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const submitCreate = async (status: 'draft' | 'published') => {
    if (!cTitle.trim()) {
      showToast('err', t('saan.msg.error'));
      return;
    }
    const input = buildInput(status);
    const okb = await act(
      () => createAnnouncement(input).unwrap(),
      status === 'published' ? 'saan.msg.published' : 'saan.msg.savedDraft',
    );
    if (okb) {
      resetComposer();
    }
  };

  const submitEdit = async (action: 'edit' | 'publish' | 'reschedule') => {
    if (!editingId || !cTitle.trim()) return;
    const { status: _status, ...fields } = buildInput('draft');
    const okb = await act(
      () => updateAnnouncement({ id: editingId, body: { action, ...fields } }).unwrap(),
      action === 'publish'
        ? 'saan.msg.published'
        : action === 'reschedule'
          ? 'saan.msg.rescheduled'
          : 'saan.msg.savedDraft',
    );
    if (okb) {
      resetComposer();
    }
  };

  const publishRow = (row: AnnouncementRow) => {
    if (!window.confirm(t('saan.confirm.publish'))) return;
    void act(() => updateAnnouncement({ id: row._id, body: { action: 'publish' } }).unwrap(), 'saan.msg.published');
  };

  const archiveRow = (row: AnnouncementRow) => {
    if (!window.confirm(t('saan.confirm.archive'))) return;
    void act(() => updateAnnouncement({ id: row._id, body: { action: 'archive' } }).unwrap(), 'saan.msg.archived');
  };

  const killRow = (row: AnnouncementRow) => {
    if (!window.confirm(t('saan.confirm.killswitch'))) return;
    void act(() => updateAnnouncement({ id: row._id, body: { action: 'killswitch' } }).unwrap(), 'saan.msg.killswitched');
  };

  const deleteRow = (row: AnnouncementRow) => {
    if (!window.confirm(t('saan.confirm.delete'))) return;
    void act(() => deleteAnnouncement(row._id).unwrap(), 'saan.msg.deleted');
  };

  const exportManifest = () => {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'broadcast-manifest.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!data) {
    return (
      <SuperAdminShell>
        <div className="sah">
          {isLoading ? (
            <LoadingGate className="sa-loading" />
          ) : (
            <div className="sa-empty">
              <IconAlert className="icon--xl" />
              <p className="sa-empty__title">{t('saan.loadError')}</p>
              <p className="sa-empty__hint">{apiErrorMessage(error, t('saan.loadError'))}</p>
              <button type="button" className="btn btn--secondary" onClick={() => void refetch()}>
                <IconRefresh className="icon--sm" />
                <span>{t('saan.retry')}</span>
              </button>
            </div>
          )}
        </div>
      </SuperAdminShell>
    );
  }

  return (
    <SuperAdminShell>
      <div className="sah saan">
        {/* â”€â”€ Hero & quick triggers â”€â”€ */}
        <div className="sah-head">
          <div className="sah-head__intro">
            <div className="sah-eyebrow">
              <span className="sah-dot sah-dot--pulse" />
              <span className="sah-eyebrow__strong">{t('saan.eyebrow')}</span>
              <span className="sah-eyebrow__sep">//</span>
              <span className="sah-eyebrow__cluster">
                <IconZap className="icon--xs" /> {t('saan.liveMesh')}
              </span>
              <span className="sah-eyebrow__sep">Â·</span>
              <span className="sah-eyebrow__version">
                <IconShieldLock className="icon--xs" /> {t('saan.signed')}
              </span>
            </div>
            <div className="sah-title-row">
              <h1 className="sah-title">{t('saan.title')}</h1>
              {stats && stats.sockets > 0 ? (
                <span className="sah-badge sah-badge--ok">
                  <span className="sah-dot sah-dot--pulse" />
                  {fmt(t, 'saan.footer.sync', { sockets: formatNumber(stats.sockets, 0) })}
                </span>
              ) : (
                <span className="sah-badge sah-badge--warn">
                  <span className="sah-dot sah-dot--idle" />
                  {t('saan.paused')}
                </span>
              )}
            </div>
            <p className="sah-subtitle">
              {fmt(t, 'saan.subtitle', { companies: statCount('companies') })}
            </p>
          </div>

          <div className="sah-actions">
            <button type="button" className="sah-btn sah-btn--ghost" onClick={exportManifest}>
              <IconDownload className="icon--sm" />
              <span>{t('saan.export')}</span>
            </button>
            <button type="button" className="sah-btn sah-btn--primary" onClick={startNew}>
              <IconPlus className="icon--sm" />
              <span>{t('saan.new')}</span>
            </button>
          </div>
        </div>

        {/* â”€â”€ KPI strip (real dispatch stats) â”€â”€ */}
        <div className="sah-grid sah-grid--4">
          <article className="sah-tile">
            <div className="sah-tile__top">
              <div>
                <span className="sah-tile__label">{t('saan.kpi.broadcasts')}</span>
                <div className="sah-tile__value sah-tile__value--secondary">{formatNumber(statCount('broadcasts30d'), 0)}</div>
              </div>
              <span className="sah-tile__icon sah-tile__icon--secondary">
                <IconTrendUp className="icon--sm" />
              </span>
            </div>
            {stats ? (
              <Sparkline values={stats.days.map((d) => d.count)} tone="secondary" height={36} />
            ) : null}
            <div className="sah-tile__foot">
              <span>
                {t('saan.kpi.sla')}: <strong className="sah-tone--secondary">{formatNumber(statCount('ackRate'), 1)}%</strong>
              </span>
              <span className="sah-tone--muted">
                {formatNumber(statCount('delivered'), 0)} {t('saan.delivered')}
              </span>
            </div>
          </article>

          <article className="sah-tile">
            <div className="sah-tile__top">
              <div>
                <span className="sah-tile__label">{t('saan.kpi.active')}</span>
                <div className="sah-tile__value">{formatNumber(statCount('active'), 0)}</div>
              </div>
              <span className="sah-tile__icon sah-tile__icon--primary">
                <IconBell className="icon--sm" />
              </span>
            </div>
            <div className="sah-gauge">
              <div className={`sah-gauge__fill ${statCount('pinned') > 0 ? 'sah-gauge__fill--secondary' : 'sah-gauge__fill--primary'}`} style={{ width: '100%' }} />
            </div>
            <div className="sah-tile__foot">
              <span>
                <span className="sah-tone--danger">{statCount('criticalActive')} {t('saan.kpi.critical')}</span>
                <span className="sah-dim"> Â· </span>
                <span className="sah-tone--primary">{statCount('maintenanceUpcoming')} {t('saan.kpi.maint')}</span>
              </span>
              <span className="saan-tag">{t('saan.kpi.highPrio')}</span>
            </div>
          </article>

          <article className="sah-tile">
            <div className="sah-tile__top">
              <div>
                <span className="sah-tile__label">{t('saan.kpi.ack')}</span>
                <div className="sah-tile__value">{formatNumber(statCount('ackRate'), 1)}%</div>
              </div>
              <span className="sah-tile__icon sah-tile__icon--tertiary">
                <IconCheckCircle className="icon--sm" />
              </span>
            </div>
            <div className="sah-gauge">
              <div
                className="sah-gauge__fill sah-gauge__fill--secondary"
                style={{ width: `${Math.min(100, Math.max(0, statCount('ackRate')))}%` }}
              />
            </div>
            <div className="sah-tile__foot">
              <span>
                {formatNumber(statCount('acks'), 0)} {t('saan.kpi.acks')} Â· {formatNumber(statCount('delivered'), 0)} {t('saan.delivered')}
              </span>
              <span className="sah-tone--secondary">{formatNumber(statCount('readRate'), 1)}%</span>
            </div>
          </article>

          <article className="sah-tile">
            <div className="sah-tile__top">
              <div>
                <span className="sah-tile__label">{t('saan.kpi.mesh')}</span>
                <div className="sah-tile__value">{formatNumber(statCount('delays'), 0)}</div>
              </div>
              <span className="sah-tile__icon sah-tile__icon--primary">
                <IconHub className="icon--sm" />
              </span>
            </div>
            <Sparkline values={stats?.days.map((d) => d.count) ?? []} tone="primary" height={36} />
            <div className="sah-tile__foot">
              <span>{fmt(t, 'saan.kpi.meshSub', { companies: statCount('companies'), sockets: statCount('sockets') })}</span>
              <span className="saan-tag">{formatNumber(statCount('pingMs'), 1)}ms RTT</span>
            </div>
          </article>
        </div>

        {/* â”€â”€ Search, triage & filter strip â”€â”€ */}
        <div className="saal-filters">
          <div className="saal-filters__search">
            <IconSearch className="icon--sm saal-filters__icon" />
            <input
              type="text"
              className="saal-filters__input"
              placeholder={t('saan.searchPlaceholder')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label={t('saan.searchPlaceholder')}
            />
          </div>
          <div className="saan-tabs">
            {(['all', 'published', 'scheduled', 'draft', 'archived'] as FilterTab[]).map((k) => (
              <button
                key={k}
                type="button"
                className={`saan-tabs__btn ${tab === k ? 'saan-tabs__btn--active' : ''} ${k === 'published' && tab === k ? 'saan-tabs__btn--danger' : ''}`}
                onClick={() => setTab(k)}
              >
                {t(k === 'all' ? 'saan.tabAll' : `saan.statusLabel.${k}`)} ({formatNumber(counts[k], 0)})
              </button>
            ))}
          </div>
        </div>
        <div className="saal-filters">
          <div className="saal-filters__group">
            <IconFilter className="icon--sm saal-filters__icon" />
            <select className="saal-select" value={type} onChange={(e) => setType(e.target.value as TypeFilter)} aria-label={t('saan.typeAll')}>
              <option value="all">{t('saan.typeAll')}</option>
              {TYPES.map((k) => (
                <option key={k} value={k}>{t(`saan.typeLabel.${k}`)}</option>
              ))}
            </select>
            <select className="saal-select" value={audienceFilter} onChange={(e) => setAudienceFilter(e.target.value as AudienceFilter)} aria-label={t('saan.audienceAll')}>
              <option value="all">{t('saan.audienceAll')}</option>
              <option value="specific">{t('saan.audienceSpecific')}</option>
            </select>
            <select className="saal-select" value={channel} onChange={(e) => setChannel(e.target.value as ChannelFilter)} aria-label={t('saan.channelAll')}>
              <option value="all">{t('saan.channelAll')}</option>
              {CHANNELS.map((k) => (
                <option key={k} value={k}>{t(`saan.channel${k.charAt(0).toUpperCase()}${k.slice(1)}`)}</option>
              ))}
            </select>
          </div>
          <div className="saal-filters__group">
            <span className="saan-hint">{t('saan.quickJump')}</span>
            <button type="button" className="saan-pill saan-pill--danger" onClick={() => { setType('critical'); setTab('published'); }}>
              <span className="saan-dot saan-dot--critical" />
              {t('saan.pillCritical')} ({statCount('criticalActive')})
            </button>
            <button type="button" className="saan-pill saan-pill--success" onClick={() => { setType('maintenance'); setTab('scheduled'); }}>
              <span className="saan-dot saan-dot--maintenance" />
              {t('saan.pillMaint')} ({statCount('maintenanceUpcoming')})
            </button>
            <button type="button" className="saan-pill saan-pill--primary" onClick={() => setType('critical')}>
              {t('saan.pillAck')} ({statCount('requiresAck')})
            </button>
            <button type="button" className="saal-chip saal-chip--toggle" onClick={() => setLive((v) => !v)}>
              <span className={`sah-dot ${live ? 'sah-dot--pulse' : 'sah-dot--idle'}`} style={{ color: live ? 'var(--color-success)' : 'var(--color-primary)' }} />
              {live ? t('saan.live') : t('saan.paused')}
            </button>
            <select className="saal-select saal-select--num" value={pageSize} onChange={(e) => setPageSize(e.target.value as PageSize)} aria-label={t('saan.rows')}>
              {(['5', '10', '25', '50'] as PageSize[]).map((n) => (
                <option key={n} value={n}>{n} {t('saan.rows')}</option>
              ))}
            </select>
            <button type="button" className="saal-chip" onClick={() => { setSearch(''); setTab('all'); setType('all'); setChannel('all'); setAudienceFilter('all'); setPage(1); }}>
              <IconRefresh className="icon--xs" />
              {t('saan.reset')}
            </button>
          </div>
        </div>

        {/* â”€â”€ Broadcast manifest â”€â”€ */}
        <section className="sah-card">
          <div className="sah-section__head">
            <div className="sah-section__title">
              <IconTerminal className="icon--sm sah-tone--secondary" />
              <h2>{t('saan.title')}</h2>
              <span className="sah-pill sah-pill--muted">
                {formatNumber(rows.length, 0)} / {formatNumber(counts.all, 0)}
              </span>
            </div>
            <span className="sah-hint">/api/superadmin/announcements</span>
          </div>

          {rows.length === 0 ? (
            <div className="saan-empty">
              <IconSearch className="icon--lg" />
              <p>{t('saan.empty')}</p>
            </div>
          ) : (
            <div className="saan-list">
              {pageRows.map((row) => {
                const meta = blockMeta(row);
                const liveNow = row.status === 'published';
                const expiring = liveNow && row.expireAt ? Math.max(0, Math.ceil((new Date(row.expireAt).getTime() - Date.now()) / 3600_000)) : null;
                return (
                  <article key={row._id} className={`saan-a ${row.status === 'archived' ? 'saan-a--dim' : ''}`}>
                    <span className={`saan-a__accent saan-a__accent--${meta.tone}`} />
                    <div className="saan-a__head">
                      <span className={`saan-type saan-type--${meta.tone}`}>
                        {meta.icon}
                        {t(`saan.typeLabel.${row.type}`)}
                      </span>
                      <span className="saan-meta sah-hint">{row.code}</span>
                      {row.pinned ? (
                        <span className="saan-meta">
                          <IconShieldLock className="icon--xs sah-tone--primary" />
                          {t('saan.pinned')}
                        </span>
                      ) : null}
                      {row.killed ? (
                        <span className="saan-tag" style={{ color: 'var(--color-danger)' }}>{t('saan.killed')}</span>
                      ) : null}
                      {row.status === 'scheduled' && row.scheduledAt ? (
                        <span className="saan-meta">
                          <IconClock className="icon--xs sah-tone--primary" />
                          {t('saan.timed').replace('{time}', utcDateTime(row.scheduledAt).replace(' ', ', '))} UTC
                        </span>
                      ) : null}
                      {liveNow ? (
                        <span className="saan-meta">
                          <span className="sah-dot sah-dot--pulse" style={{ color: 'var(--color-success)' }} />
                          <b className="sah-tone--secondary">
                            {expiring !== null ? t('saan.badgeExpires').replace('{h}', String(expiring)) : t('saan.badgeLive')}
                          </b>
                        </span>
                      ) : (
                        <span className="saan-meta">
                          <b>{t(`saan.statusLabel.${row.status}`)}</b>
                        </span>
                      )}
                    </div>
                    <h3 className="saan-a__title">
                      {row.title}
                      {row.tag ? <span className="saan-tag">{row.tag}</span> : null}
                    </h3>
                    <p className="saan-a__body">{row.body || 'â€”'}</p>
                    <div className="saan-channels">
                      {row.channels.map((ch) => (
                        <span key={ch} className="saan-chan">
                          {CHANNEL_ICON[ch]}
                          {t(`saan.channel${ch.charAt(0).toUpperCase()}${ch.slice(1)}`)}
                        </span>
                      ))}
                      <span className="sah-hint">|</span>
                      <span className="saan-aud">
                        {t('saan.audience')} <b>{row.audienceLabel}</b>
                      </span>
                    </div>
                    <div className="saan-a__side">
                      <div className="saan-rate">
                        <span className="saan-rate__num">
                          {liveNow ? `${formatNumber(row.ackRate, 1)}%` : formatNumber(row.delivered, 0)}
                        </span>
                        <span className="saan-rate__lbl">{liveNow ? t('saan.acks') : t('saan.queued')}</span>
                        <span className="saan-rate__sub">
                          {liveNow
                            ? fmt(t, 'saan.signedOff', { acked: formatNumber(row.ackCount, 0), delivered: formatNumber(row.delivered, 0) })
                            : `${formatNumber(row.delivered, 0)} Â· ${row.audienceLabel}`}
                        </span>
                        <span className="saan-rate__author">
                          {t('saan.author')} {row.author.name || row.author.email || 'â€”'}
                        </span>
                      </div>
                      <div className="saan-acts">
                        {liveNow ? (
                          <>
                            <button type="button" className="saan-act saan-act--primary" onClick={() => setSelected(row)}>
                              <IconEye className="icon--xs" />
                              {t('saan.act.metrics')}
                            </button>
                            <button type="button" className="saan-act" onClick={() => archiveRow(row)}>
                              <IconArchive className="icon--xs" />
                              {t('saan.act.archive')}
                            </button>
                            <button type="button" className="saan-act saan-act--danger" onClick={() => killRow(row)}>
                              <IconWarning className="icon--xs" />
                              {t('saan.act.killswitch')}
                            </button>
                          </>
                        ) : null}
                        {row.status === 'scheduled' ? (
                          <>
                            <button type="button" className="saan-act" onClick={() => startEdit(row)}>
                              <IconClock className="icon--xs" />
                              {t('saan.act.reschedule')}
                            </button>
                            <button type="button" className="saan-act saan-act--success" onClick={() => publishRow(row)}>
                              <IconZap className="icon--xs" />
                              {t('saan.act.publish')}
                            </button>
                            <button type="button" className="saan-act" onClick={() => setSelected(row)}>
                              <IconEye className="icon--xs" />
                              {t('saan.act.inspect')}
                            </button>
                          </>
                        ) : null}
                        {row.status === 'draft' ? (
                          <>
                            <button type="button" className="saan-act" onClick={() => startEdit(row)}>
                              <IconEdit className="icon--xs" />
                              {t('saan.act.edit')}
                            </button>
                            <button type="button" className="saan-act saan-act--success" onClick={() => publishRow(row)}>
                              <IconZap className="icon--xs" />
                              {t('saan.act.publish')}
                            </button>
                            <button type="button" className="saan-act saan-act--danger" onClick={() => deleteRow(row)}>
                              <IconTrash className="icon--xs" />
                              {t('saan.act.delete')}
                            </button>
                          </>
                        ) : null}
                        {row.status === 'archived' ? (
                          <button type="button" className="saan-act" onClick={() => setSelected(row)}>
                            <IconEye className="icon--xs" />
                            {t('saan.act.inspect')}
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <div className="saal-pager">
            <button type="button" className="sah-btn sah-btn--mini" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
              <IconChevronLeft className="icon--xs" />
            </button>
            <span className="saan-pos">
              {fmt(t, 'saan.pager.pos', {
                from: formatNumber((safePage - 1) * Number(pageSize) + 1, 0),
                to: formatNumber(Math.min(safePage * Number(pageSize), rows.length), 0),
                total: formatNumber(rows.length, 0),
              })}
            </span>
            <button type="button" className="sah-btn sah-btn--mini" disabled={safePage >= pageCount} onClick={() => setPage((p) => Math.min(pageCount, p + 1))}>
              <IconChevronRight className="icon--xs" />
            </button>
          </div>
        </section>

        {/* â”€â”€ Dispatcher sandbox + tenant viewport preview â”€â”€ */}
        <section className="saan-composer">
          <div className="saan-composer__head">
            <div className="sah-section__title">
              <span className="saan-tag">
                <IconEdit className="icon--xs" />
                {editingRow ? `${t('saan.act.edit')} Â· ${editingRow.code}` : t('saan.new')}
              </span>
              <h3 className="sah-title" style={{ fontSize: '1.05rem' }}>{t('saan.composerTitle')}</h3>
            </div>
            <span className="sah-pill sah-pill--secondary">
              <span className="sah-dot sah-dot--pulse" />
              {t('saan.previewSynced')}
            </span>
          </div>
          <div className="saan-composer__grid">
            <div className="saan-fields" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              <div className="saan-field">
                <label htmlFor="saan-title">{t('saan.cb.name')}</label>
                <input
                  id="saan-title"
                  type="text"
                  className="saan-input"
                  placeholder={t('saan.cb.name')}
                  value={cTitle}
                  onChange={(e) => setCTitle(e.target.value)}
                />
              </div>
              <div className="saan-field">
                <label>{t('saan.cb.type')}</label>
                <div className="saan-sev">
                  {TYPES.map((k) => (
                    <button
                      key={k}
                      type="button"
                      className={`saan-sev__btn saan-sev__btn--${TYPE_META[k].tone} ${cType === k ? 'saan-sev__btn--active' : ''}`}
                      onClick={() => setCType(k)}
                    >
                      <span className={`saan-dot saan-dot--${TYPE_META[k].tone}`} />
                      {t(`saan.typeLabel.${k}`)}
                    </button>
                  ))}
                </div>
              </div>
              <div className="saan-field">
                <label>{t('saan.cb.channels')}</label>
                <div className="saan-chanlist">
                  {CHANNELS.map((k) => {
                    const on = cChannels.has(k);
                    return (
                      <label key={k} className={`saan-chanrow ${on ? 'saan-chanrow--on' : ''}`}>
                        <input
                          type="checkbox"
                          checked={on}
                          onChange={() => toggleChannel(k)}
                        />
                        {CHANNEL_ICON[k]}
                        {t(`saan.channel${k.charAt(0).toUpperCase()}${k.slice(1)}`)}
                      </label>
                    );
                  })}
                </div>
              </div>
              <div className="saan-opt">
                <div>
                  <div className="saan-opt__title">{t('saan.cb.ackTitle')}</div>
                  <div className="saan-opt__sub">{t('saan.cb.ackSub')}</div>
                </div>
                <button type="button" className={`saan-toggle ${cAck ? 'saan-toggle--on' : ''}`} onClick={() => setCAck((v) => !v)} aria-pressed={cAck}>
                  <span className="saan-toggle__knob" />
                </button>
              </div>
              <div className="saan-field">
                <label>{t('saan.cb.scopeTitle')}</label>
                <div className="saal-filters__group">
                  <button type="button" className={`saan-tabs__btn ${cScope === 'all' ? 'saan-tabs__btn--active' : ''}`} onClick={() => setCScope('all')}>
                    {fmt(t, 'saan.cb.scopeAll', { companies: statCount('companies') })}
                  </button>
                  <button type="button" className={`saan-tabs__btn ${cScope === 'specific' ? 'saan-tabs__btn--active' : ''}`} onClick={() => setCScope('specific')}>
                    <IconUsers className="icon--xs" /> {t('saan.cb.scopeSpecific')} ({formatNumber(cCompanyIds.size, 0)})
                  </button>
                </div>
                {cScope === 'specific' ? (
                  <div className="saan-chanlist" style={{ marginTop: 8 }}>
                    {companies.map((c) => {
                      const on = cCompanyIds.has(c._id);
                      return (
                        <label key={c._id} className={`saan-chanrow ${on ? 'saan-chanrow--on' : ''}`}>
                          <input type="checkbox" checked={on} onChange={() => toggleCompany(c._id)} />
                          <IconBuilding className="icon--xs" />
                          {c.name}
                        </label>
                      );
                    })}
                  </div>
                ) : null}
              </div>
              <div className="saan-fields2">
                <div className="saan-field">
                  <label htmlFor="saan-sched">{t('saan.cb.schedule')}</label>
                  <input id="saan-sched" type="datetime-local" className="saan-input saan-input--time" value={cSchedule} onChange={(e) => setCSchedule(e.target.value)} />
                </div>
                <div className="saan-field">
                  <label htmlFor="saan-expire">{t('saan.cb.expire')}</label>
                  <input id="saan-expire" type="datetime-local" className="saan-input saan-input--time" value={cExpire} onChange={(e) => setCExpire(e.target.value)} />
                </div>
              </div>
              <div className="saan-field">
                <label htmlFor="saan-body">{t('saan.cb.body')}</label>
                <textarea id="saan-body" className="saan-textarea" placeholder={t('saan.cb.bodyPh')} value={cBody} onChange={(e) => setCBody(e.target.value)} />
              </div>
            </div>

            {/* Viewport preview */}
            <div className="saan-vp">
              <div className="saan-vp__bar">
                <div className="saan-vp__dots">
                  <span className="saan-vp__dot saan-vp__dot--danger" />
                  <span className="saan-vp__dot saan-vp__dot--primary" />
                  <span className="saan-vp__dot saan-vp__dot--success" />
                  <span className="saan-hint">{t('saan.vp.title')}</span>
                </div>
                <span className="sah-tone--secondary sah-hint">{t('saan.vp.active')}</span>
              </div>
              <div className="saan-vp__tenant">
                <span className="sah-hint">{companies[0]?.name ?? 'Agency Tenant'}</span>
                <span className="sah-hint">PORTAL V4</span>
              </div>
              <div className={`saan-vp__banner saan-vp__banner--${TYPE_META[cType].tone}`}>
                <div className={`saan-vp__title ${cType === 'critical' ? 'saan-vp__title--critical' : ''}`}>
                  {TYPE_META[cType].icon}
                  {t(`saan.typeLabel.${cType}`)}
                </div>
                <div className="saan-vp__msg">
                  {cTitle || t('saan.cb.bodyPh')}
                  {cBody ? ` â€” ${cBody.slice(0, 120)}` : ''}
                </div>
                <div className="saan-vp__actions">
                  <button type="button" className="saan-act">{t('saan.vp.viewGuide')}</button>
                  <button type="button" className="saan-act saan-act--success">
                    <IconCheck className="icon--xs" />
                    {t('saan.vp.confirm')}
                  </button>
                </div>
              </div>
              <div className="saan-vp__phantom">
                <span className="saan-vp__skeleton saan-vp__skeleton--sm" />
                <span className="saan-vp__skeleton saan-vp__skeleton--lg" />
                <span className="saan-vp__skeleton saan-vp__skeleton--md" />
              </div>
              <div className="saan-vp__bar">
                <span className="sah-hint saan-hint">
                  <span className="sah-dot sah-dot--pulse" style={{ color: 'var(--color-success)' }} /> {t('saan.vp.latency')}
                </span>
                <span className="sah-hint">{t('saan.vp.hash')}</span>
              </div>
            </div>
          </div>
          <div className="saan-composer__foot">
            <span className="sah-hint">{t('saan.cb.scopeAll').replace('{companies}', String(statCount('companies'))) }</span>
            <div className="saan-acts">
              {editingRow ? (
                <>
                  <button type="button" className="saan-act" disabled={busy} onClick={() => void submitEdit(editingRow.status === 'scheduled' ? 'reschedule' : 'edit')}>
                    {t(editingRow.status === 'scheduled' ? 'saan.act.reschedule' : 'saan.cb.draft')}
                  </button>
                  <button type="button" className="saan-act saan-act--success" disabled={busy} onClick={() => void submitEdit('publish')}>
                    <IconZap className="icon--xs" /> {t('saan.act.publish')}
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className="saan-act" disabled={busy} onClick={() => void submitCreate('draft')}>
                    {t('saan.cb.draft')}
                  </button>
                  <button type="button" className="saan-act saan-act--success" disabled={busy} onClick={() => void submitCreate('published')}>
                    <IconZap className="icon--xs" />
                    {busy ? t('saan.cb.saving') : t('saan.cb.submit')}
                  </button>
                </>
              )}
            </div>
          </div>
        </section>

        {/* â”€â”€ Footer mesh status â”€â”€ */}
        <div className="saan-foot">
          <div className="saal-filters__group">
            <span className="saan-meta">
              {t('saan.footer.stream')}{' '}
              <b className="sah-tone--secondary">
                <IconHub className="icon--xs" /> {t('saan.footer.connected')}
              </b>{' '}
              ({fmt(t, 'saan.footer.sync', { sockets: statCount('sockets') })})
            </span>
            <span className="sah-hint">â€¢</span>
            <span className="saan-meta">
              {t('saan.footer.latency')} <b>{formatNumber(statCount('pingMs'), 1)}ms</b>
            </span>
          </div>
          <div className="saal-filters__group">
            <span className="sah-pill sah-pill--secondary">
              <IconCheck className="icon--xs" />
              {stats && stats.ackRate >= 100 ? '100%' : `${formatNumber(statCount('ackRate'), 1)}%`} {t('saan.acks')}
            </span>
            <span className="sah-hint">SHA-256</span>
          </div>
        </div>
      </div>

      {/* â”€â”€ Inspector drawer â”€â”€ */}
      {selected && (
        <div className="saal-drawer__backdrop" onClick={() => setSelected(null)}>
          <aside className="saal-drawer" role="dialog" aria-label={t('saan.inspector.title')} onClick={(e) => e.stopPropagation()}>
            <div className="saal-drawer__head">
              <div>
                <span className="saal-drawer__eyebrow">{t('saan.inspector.title')}</span>
                <h3 className="saal-drawer__title">
                  <span className={`saan-type saan-type--${TYPE_META[selected.type].tone}`}>
                    {TYPE_META[selected.type].icon}
                    {t(`saan.typeLabel.${selected.type}`)}
                  </span>
                  {selected.code}
                </h3>
              </div>
              <button type="button" className="saal-icon-btn" onClick={() => setSelected(null)} aria-label={t('saan.inspector.close')}>
                <IconClose className="icon--sm" />
              </button>
            </div>
            <div className="saal-drawer__body">
              <div className="saal-inspect">
                <div className="saal-inspect__kv saal-inspect__kv--wide">
                  <span>{t('saan.cb.body')}</span>
                  <b>{selected.title}</b>
                </div>
                <div className="saal-inspect__kv">
                  <span>{t('saan.inspector.status')}</span>
                  <b>
                    <span className="saan-tag">{t(`saan.statusLabel.${selected.status}`)}</span>
                  </b>
                </div>
                <div className="saal-inspect__kv">
                  <span>{t('saan.inspector.author')}</span>
                  <b>{selected.author.name || selected.author.email}</b>
                </div>
                <div className="saal-inspect__kv">
                  <span>{t('saan.inspector.created')}</span>
                  <b>{utcDateTime(selected.createdAt)} UTC</b>
                </div>
                <div className="saal-inspect__kv saal-inspect__kv--wide">
                  <span>{t('saan.inspector.audience')}</span>
                  <b>{selected.audienceLabel} <em>{selected.scope.mode === 'specific' ? `${formatNumber(selected.scope.companyIds.length, 0)} tenants` : 'all-tentant'}</em></b>
                </div>
                <div className="saal-inspect__kv saal-inspect__kv--wide">
                  <span>{t('saan.inspector.channels')}</span>
                  <b>{selected.channels.map((ch) => t(`saan.channel${ch.charAt(0).toUpperCase()}${ch.slice(1)}`)).join(' Â· ')}</b>
                </div>
              </div>

              <div className="saal-inspect--sec">
                <h4 className="saal-inspect__sec">{t('saan.kpi.ack')}</h4>
                <div className="saal-inspect__kv saal-inspect__kv--wide">
                  <span>{t('saan.acks')}</span>
                  <b>{fmt(t, 'saan.signedOff', { acked: formatNumber(selected.ackCount, 0), delivered: formatNumber(selected.delivered, 0) })}</b>
                </div>
                <div className="sah-gauge">
                  <div className="sah-gauge__fill sah-gauge__fill--secondary" style={{ width: `${Math.min(100, Math.max(0, selected.ackRate))}%` }} />
                </div>
                <div className="saan-vp__bar">
                  <span className="sah-hint">{t('saan.acks')} {formatNumber(selected.ackRate, 1)}%</span>
                  <span className="sah-hint">{t('saan.readRate')} {formatNumber(selected.readRate, 1)}%</span>
                </div>
              </div>

              <div className="saal-inspect--sec">
                <h4 className="saal-inspect__sec">{t('saan.inspector.payload')}</h4>
                <pre className="saal-inspect__json">{JSON.stringify(selected, null, 2)}</pre>
              </div>

              {selected.status !== 'archived' ? (
                <div className="saal-inspect--sec">
                  <h4 className="saal-inspect__sec">{t('saan.inspector.actions')}</h4>
                  <div className="saan-acts">
                    {selected.status === 'published' ? (
                      <>
                        <button type="button" className="saan-act" onClick={() => archiveRow(selected)}>
                          <IconArchive className="icon--xs" /> {t('saan.act.archive')}
                        </button>
                        <button type="button" className="saan-act saan-act--danger" onClick={() => killRow(selected)}>
                          <IconWarning className="icon--xs" /> {t('saan.act.killswitch')}
                        </button>
                      </>
                    ) : null}
                    {(selected.status === 'draft' || selected.status === 'scheduled') ? (
                      <>
                        <button type="button" className="saan-act" onClick={() => startEdit(selected)}>
                          <IconEdit className="icon--xs" /> {t('saan.act.edit')}
                        </button>
                        <button type="button" className="saan-act saan-act--success" onClick={() => publishRow(selected)}>
                          <IconZap className="icon--xs" /> {t('saan.act.publish')}
                        </button>
                        <button type="button" className="saan-act saan-act--danger" onClick={() => deleteRow(selected)}>
                          <IconTrash className="icon--xs" /> {t('saan.act.delete')}
                        </button>
                      </>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>
          </aside>
        </div>
      )}

      {/* â”€â”€ Toast â”€â”€ */}
      {toast && (
        <div className={`saan-toast saan-toast--${toast.kind}`} role="status">
          {toast.kind === 'ok' ? <IconCheckCircle className="icon--sm" /> : <IconAlert className="icon--sm" />}
          {toast.text}
        </div>
      )}
    </SuperAdminShell>
  );
}