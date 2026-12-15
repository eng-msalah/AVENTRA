import { useEffect, useMemo, useRef, useState } from 'react';
import {
  apiErrorMessage,
  useGetAuditLogQuery,
  useVerifyAuditChainMutation,
  type AuditEvent,
} from '@/features/superadmin/superAdminApi';
import { useI18n } from '@/shared/hooks/useI18n';
import {
  IconAlert,
  IconBadgeCheck,
  IconCheck,
  IconClose,
  IconDownload,
  IconFilter,
  IconGavel,
  IconHistory,
  IconHub,
  IconLink,
  IconRefresh,
  IconSearch,
  IconShieldLock,
  IconTerminal,
  LoadingGate,
} from '@/shared/components/ui';
import { formatNumber } from '@/shared/utils/format';
import Sparkline from '../components/Sparkline';
import SuperAdminShell from './SuperAdminShell';
import './superadmin.css';
import './superAdminHealth.css';
import './superAdminAudit.css';

/**
 * Super Admin — immutable audit ledger.
 *
 * Ported from `SuperAdminAuditLog.html` and rendered inside the shared
 * SuperAdminShell. Every row is a real block from the hash-chained `AuditLog`
 * collection (`GET /api/superadmin/audit`): seeded from the actual tenant
 * lifecycle documents (companies + subscriptions + renewals) and appended by
 * every real superadmin mutation. The "Verify Chain" action recomputes every
 * block hash server-side and checks the previous-hash links.
 */

type Severity = 'info' | 'system' | 'elevated';
type TypeFilter = 'all' | 'company' | 'subscription' | 'security';

interface StreamLine {
  id: number;
  seq: number;
  action: string;
  hash: string;
  seeded?: boolean;
}

const SEV_META: Record<Severity, { cls: string; icon: keyof typeof ICON_MAP }> = {
  elevated: { cls: 'saal-chip--elevated', icon: 'shield' },
  system: { cls: 'saal-chip--system', icon: 'hub' },
  info: { cls: 'saal-chip--info', icon: 'check' },
};

const ICON_MAP = {
  shield: IconShieldLock,
  hub: IconHub,
  check: IconBadgeCheck,
};

function utcDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}`;
}

function relTime(iso: string): string {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return '—';
  const s = Math.max(0, Math.floor((Date.now() - t) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  return `${Math.floor(d / 30)}mo ago`;
}

function shortHash(hash: string): string {
  if (!hash || hash === '0') return '0';
  return `${hash.slice(0, 6)}…${hash.slice(-4)}`;
}

/** Real % delta between the last `n` day buckets and the `n` before them. */
function bucketDelta(days: { count: number }[], n: number): number | null {
  if (days.length < n * 2) return null;
  const current = days.slice(-n).reduce((a, b) => a + b.count, 0);
  const prior = days.slice(-n * 2, -n).reduce((a, b) => a + b.count, 0);
  if (prior <= 0) return null;
  return ((current - prior) / prior) * 100;
}

function matchesEvent(e: AuditEvent, q: string): boolean {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  const hay = [
    e.action,
    e.detail,
    e.actor.email,
    e.actor.name,
    e.target.label,
    e.target.kind,
    e.hash,
    e.previousHash,
    e.meta ? JSON.stringify(e.meta) : '',
  ]
    .join(' ')
    .toLowerCase();
  return hay.includes(needle);
}

export default function SuperAdminAuditLogPage() {
  const { t } = useI18n();
  const [live, setLive] = useState(true);
  const { data: trail, isLoading, error, refetch } = useGetAuditLogQuery(undefined, {
    pollingInterval: live ? 15000 : 0,
  });
  const [verifyChain, { isLoading: verifying }] = useVerifyAuditChainMutation();

  const [search, setSearch] = useState('');
  const [sev, setSev] = useState<'all' | Severity>('all');
  const [type, setType] = useState<TypeFilter>('all');
  const [pageSize, setPageSize] = useState<'10' | '25' | '50'>('25');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AuditEvent | null>(null);
  const [copiedHash, setCopiedHash] = useState<string | null>(null);

  const [stream, setStream] = useState<StreamLine[]>([]);
  const seqRef = useRef(0);
  const tickRef = useRef(0);

  // Announced by the live poll: whenever the ledger root advances, push a
  // line into the stream with the real block hash.
  useEffect(() => {
    if (!trail) return;
    const root = trail.stats.root.seq;
    if (seqRef.current === 0 && root > 0) {
      seqRef.current = root;
      setStream((prev) =>
        prev.length
          ? prev
          : [
              {
                id: ++tickRef.current,
                seq: root,
                action: 'seed',
                hash: trail.stats.root.hash,
                seeded: true,
              },
            ],
      );
      return;
    }
    if (root > seqRef.current) {
      const fresh = trail.events.filter((e) => e.seq > seqRef.current);
      seqRef.current = root;
      if (fresh.length) {
        setStream((prev) =>
          [
            ...fresh.map((e) => ({
              id: ++tickRef.current,
              seq: e.seq,
              action: e.action,
              hash: e.hash,
            })),
            ...prev,
          ].slice(0, 60),
        );
      }
    }
  }, [trail]);

  const rows = useMemo(() => {
    if (!trail) return [];
    return trail.events.filter((e) => {
      if (sev !== 'all' && e.severity !== sev) return false;
      if (type === 'company' && !e.action.startsWith('company.')) return false;
      if (type === 'subscription' && !e.action.startsWith('subscription.')) return false;
      if (type === 'security' && !e.action.startsWith('account.')) return false;
      if (!matchesEvent(e, search)) return false;
      return true;
    });
  }, [trail, sev, type, search]);

  useEffect(() => {
    setPage(1);
  }, [search, sev, type, pageSize]);

  const pageCount = Math.max(1, Math.ceil(rows.length / Number(pageSize)));
  const safePage = Math.min(page, pageCount);
  const pageRows = rows.slice((safePage - 1) * Number(pageSize), safePage * Number(pageSize));

  const actionLabel = (action: string): string => t(`saal.action.${action}`);

  const actorLabel = (e: AuditEvent): string => e.actor.name || e.actor.email || '—';

  const roleLabel = (role: string): string => {
    const key = `saal.role.${role}`;
    const direct = t(key);
    return direct === key ? role || '—' : direct;
  };

  const copyHash = (hash: string) => {
    void navigator.clipboard?.writeText(hash).catch(() => {});
    setCopiedHash(hash);
    window.setTimeout(() => setCopiedHash(null), 1600);
  };

  const exportLedger = () => {
    if (!trail) return;
    const blob = new Blob([JSON.stringify(trail, null, 2)], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'audit-ledger.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const runVerify = () => {
    void verifyChain().catch(() => {});
  };

  if (!trail) {
    return (
      <SuperAdminShell>
        <div className="sah">
          {isLoading ? (
            <LoadingGate className="sa-loading" />
          ) : (
            <div className="sa-empty">
              <IconAlert className="icon--xl" />
              <p className="sa-empty__title">{t('saal.loadError')}</p>
              <p className="sa-empty__hint">{apiErrorMessage(error, t('saal.loadError'))}</p>
              <button type="button" className="btn btn--secondary" onClick={() => void refetch()}>
                <IconRefresh className="icon--sm" />
                <span>{t('saal.retry')}</span>
              </button>
            </div>
          )}
        </div>
      </SuperAdminShell>
    );
  }

  const stats = trail.stats;
  const eventsDelta = bucketDelta(stats.days, 15);
  const renewalsDelta = bucketDelta(stats.renewalsDays, 15);
  const root = stats.root;
  const verified = stats.verify.valid;

  return (
    <SuperAdminShell>
      <div className="sah">
        {/* ── Hero & actions ── */}
        <div className="sah-head">
          <div className="sah-head__intro">
            <div className="sah-eyebrow">
              <span className="sah-dot sah-dot--pulse" />
              <span className="sah-eyebrow__strong">{t('saal.eyebrow')}</span>
              <span className="sah-eyebrow__sep">/</span>
              <span className="sah-eyebrow__cluster">{formatNumber(stats.totalEvents, 0)} {t('saal.kpi.blocks')}</span>
              <span className="sah-eyebrow__sep">·</span>
              <span className="sah-eyebrow__version">SHA-256</span>
            </div>
            <div className="sah-title-row">
              <h1 className="sah-title">{t('saal.title')}</h1>
              <span className={`sah-badge ${verified ? 'sah-badge--ok' : 'sah-badge--warn'}`}>
                <span className="sah-dot sah-dot--pulse" />
                {verified ? t('saal.badgeVerified') : t('saal.badgeUnverified')}
              </span>
            </div>
            <p className="sah-subtitle">{t('saal.subtitle')}</p>
          </div>

          <div className="sah-actions">
            <button type="button" className="sah-btn sah-btn--ghost" onClick={runVerify} disabled={verifying}>
              <IconShieldLock className="icon--sm sah-btn__icon" />
              <span>{verifying ? t('saal.verifying') : t('saal.verify')}</span>
            </button>
            <button type="button" className="sah-btn sah-btn--primary" onClick={exportLedger}>
              <IconDownload className="icon--sm" />
              <span>{t('saal.export')}</span>
            </button>
          </div>
        </div>

        {/* ── KPI tiles (real ledger stats) ── */}
        <div className="sah-grid sah-grid--4">
          <article className="sah-tile">
            <div className="sah-tile__top">
              <div>
                <span className="sah-tile__label">{t('saal.kpi.events')}</span>
                <div className="sah-tile__value sah-tile__value--secondary">{formatNumber(stats.totalEvents, 0)}</div>
              </div>
              <span className="sah-tile__icon sah-tile__icon--secondary">
                <IconHistory className="icon--sm" />
              </span>
            </div>
            <Sparkline values={stats.days.map((d) => d.count)} tone="secondary" />
            <div className="sah-tile__foot">
              <span>{formatNumber(stats.events30d, 0)} {t('saal.kpi.in30d')}</span>
              <span className="saal-delta">
                {eventsDelta === null ? '—' : `${eventsDelta >= 0 ? '+' : ''}${eventsDelta.toFixed(0)}% ${t('saal.kpi.vsPrior')}`}
              </span>
            </div>
          </article>

          <article className="sah-tile">
            <div className="sah-tile__top">
              <div>
                <span className="sah-tile__label">{t('saal.kpi.admin')}</span>
                <div className="sah-tile__value">{formatNumber(stats.elevated30d, 0)}</div>
              </div>
              <span className="sah-tile__icon sah-tile__icon--primary">
                <IconShieldLock className="icon--sm" />
              </span>
            </div>
            <Sparkline values={stats.elevatedDays.map((d) => d.count)} tone="primary" />
            <div className="sah-tile__foot">
              <span>{formatNumber(stats.elevated24h, 0)} {t('saal.kpi.last24h')}</span>
              <span className="sah-tone--primary">{t('saal.kpi.adminElevated')}</span>
            </div>
          </article>

          <article className="sah-tile">
            <div className="sah-tile__top">
              <div>
                <span className="sah-tile__label">{t('saal.kpi.renewals')}</span>
                <div className="sah-tile__value">{formatNumber(stats.renewalsTotal, 0)}</div>
              </div>
              <span className="sah-tile__icon sah-tile__icon--tertiary">
                <IconTerminal className="icon--sm" />
              </span>
            </div>
            <Sparkline values={stats.renewalsDays.map((d) => d.count)} tone="primary" />
            <div className="sah-tile__foot">
              <span>{formatNumber(stats.renewals30d, 0)} {t('saal.kpi.in30d')}</span>
              <span className="saal-delta">
                {renewalsDelta === null ? '—' : `${renewalsDelta >= 0 ? '+' : ''}${renewalsDelta.toFixed(0)}% ${t('saal.kpi.vsPrior')}`}
              </span>
            </div>
          </article>

          <article className="sah-tile">
            <div className="sah-tile__top">
              <div>
                <span className="sah-tile__label">{t('saal.kpi.root')}</span>
                <div className="sah-tile__value saal-hash">{shortHash(root.hash)}</div>
              </div>
              <span className={`sah-tile__icon ${verified ? 'sah-tile__icon--secondary' : 'sah-tile__icon--primary'}`}>
                <IconBadgeCheck className="icon--sm" />
              </span>
            </div>
            <div className="sah-gauge">
              <div className={`sah-gauge__fill ${verified ? 'sah-gauge__fill--secondary' : 'sah-gauge__fill--primary'}`} style={{ width: '100%' }} />
            </div>
            <div className="sah-tile__foot">
              <span>{t('saal.kpi.lastEvent')} {relTime(root.updatedAt ?? '')}</span>
              <span className="sah-tone--secondary">#{formatNumber(root.seq, 0)}</span>
            </div>
          </article>
        </div>

        {/* ── Ledger filters ── */}
        <section className="saal-filters">
          <div className="saal-filters__search">
            <IconSearch className="icon--sm saal-filters__icon" />
            <input
              type="text"
              className="saal-filters__input"
              placeholder={t('saal.searchPlaceholder')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label={t('saal.searchPlaceholder')}
            />
          </div>
          <div className="saal-filters__group">
            <IconFilter className="icon--sm saal-filters__icon" />
            <select
              className="saal-select"
              value={sev}
              onChange={(e) => setSev(e.target.value as 'all' | Severity)}
              aria-label={t('saal.sevAll')}
            >
              <option value="all">{t('saal.sevAll')}</option>
              <option value="elevated">{t('saal.sevElevated')}</option>
              <option value="system">{t('saal.sevSystem')}</option>
              <option value="info">{t('saal.sevInfo')}</option>
            </select>
            <select
              className="saal-select"
              value={type}
              onChange={(e) => setType(e.target.value as TypeFilter)}
              aria-label={t('saal.typeAll')}
            >
              <option value="all">{t('saal.typeAll')}</option>
              <option value="company">{t('saal.typeCompany')}</option>
              <option value="subscription">{t('saal.typeSubscription')}</option>
              <option value="security">{t('saal.typeSecurity')}</option>
            </select>
          </div>
          <div className="saal-filters__group">
            <button type="button" className="saal-chip saal-chip--toggle" onClick={() => setLive((v) => !v)}>
              <span className={`sah-dot ${live ? 'sah-dot--pulse' : 'sah-dot--idle'}`} style={{ color: live ? 'var(--color-success)' : 'var(--color-primary)' }} />
              {live ? t('saal.live') : t('saal.paused')}
            </button>
            <select
              className="saal-select saal-select--num"
              value={pageSize}
              onChange={(e) => setPageSize(e.target.value as '10' | '25' | '50')}
              aria-label={t('saal.rows')}
            >
              <option value="10">10 {t('saal.rows')}</option>
              <option value="25">25 {t('saal.rows')}</option>
              <option value="50">50 {t('saal.rows')}</option>
            </select>
            <button type="button" className="saal-chip" onClick={() => { setSearch(''); setSev('all'); setType('all'); setPage(1); }}>
              <IconRefresh className="icon--xs" />
              {t('saal.reset')}
            </button>
          </div>
        </section>

        {/* ── Ledger table ── */}
        <section className="sah-card">
          <div className="sah-section__head">
            <div className="sah-section__title">
              <IconGavel className="icon--sm sah-tone--secondary" />
              <h2>{t('saal.ledgerTitle')}</h2>
              <span className="sah-pill sah-pill--muted">
                {formatNumber(rows.length, 0)} / {formatNumber(stats.totalEvents, 0)}
              </span>
            </div>
            <span className="sah-hint">/api/superadmin/audit</span>
          </div>

          {rows.length === 0 ? (
            <div className="saal-empty">
              <IconSearch className="icon--lg" />
              <p>{t('saal.empty')}</p>
            </div>
          ) : (
            <div className="sah-tablewrap">
              <table className="sah-table saal-table">
                <thead>
                  <tr>
                    <th>{t('saal.th.block')}</th>
                    <th>{t('saal.th.severity')}</th>
                    <th>{t('saal.th.time')}</th>
                    <th>{t('saal.th.event')}</th>
                    <th>{t('saal.th.actor')}</th>
                    <th>{t('saal.th.target')}</th>
                    <th>{t('saal.th.proof')}</th>
                    <th className="sah-ta-right">{t('saal.inspect')}</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((e, i) => {
                    const meta = SEV_META[e.severity] ?? SEV_META.info;
                    const SevIcon = ICON_MAP[meta.icon];
                    return (
                      <tr key={e._id} className="saal-row">
                        <td data-label={t('saal.th.block')}>
                          <div className="saal-block">
                            <span className={`saal-block__n ${safePage > 1 ? '' : 'saal-block__n--chain'}`}>
                              #{formatNumber(e.seq, 0)}
                            </span>
                            {safePage > 1 && i === 0 ? <span className="saal-block__link" title="→ prev" /> : null}
                          </div>
                        </td>
                        <td data-label={t('saal.th.severity')}>
                          <span className={`saal-chip ${meta.cls}`}>
                            <SevIcon className="icon--xs" />
                            {t(`saal.sevLabel.${e.severity}`)}
                          </span>
                        </td>
                        <td data-label={t('saal.th.time')}>
                          <div className="saal-time">
                            <span>{utcDateTime(e.timestamp)}</span>
                            <span className="saal-time__ago">{relTime(e.timestamp)}</span>
                          </div>
                        </td>
                        <td data-label={t('saal.th.event')} data-primary="true">
                          <div className="saal-event">
                            <span className="saal-event__type">{actionLabel(e.action)}</span>
                            <span className="saal-event__detail">{e.detail}</span>
                          </div>
                        </td>
                        <td data-label={t('saal.th.actor')}>
                          <div className="saal-actor">
                            <span>{actorLabel(e)}</span>
                            <span className="saal-actor__role">{roleLabel(e.actor.role)}</span>
                          </div>
                        </td>
                        <td data-label={t('saal.th.target')}>
                          <span className="saal-target">
                            <i className="sah-tone--secondary" />
                            {e.target.label}
                          </span>
                        </td>
                        <td data-label={t('saal.th.proof')}>
                          <button type="button" className="saal-proof" onClick={() => copyHash(e.hash)} title={e.hash}>
                            <IconLink className="icon--xs" />
                            {shortHash(e.hash)}
                            {copiedHash === e.hash ? <IconCheck className="icon--xs saal-tone--ok" /> : null}
                          </button>
                        </td>
                        <td className="sah-ta-right" data-label={t('saal.inspect')} data-actions="true">
                          <button type="button" className="saal-chip saal-chip--inspect" onClick={() => setSelected(e)}>
                            <IconTerminal className="icon--xs" />
                            {t('saal.inspect')}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="saal-pager">
            <button
              type="button"
              className="sah-btn sah-btn--mini"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              {t('saal.prev')}
            </button>
            <span className="saal-pager__pos">
              {safePage} / {pageCount}
            </span>
            <button
              type="button"
              className="sah-btn sah-btn--mini"
              disabled={safePage >= pageCount}
              onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
            >
              {t('saal.next')}
            </button>
          </div>
        </section>

        {/* ── Ledger stream (poll-announced real blocks) ── */}
        <section className="sah-console">
          <div className="sah-console__head">
            <div className="sah-console__title">
              <span className={`sah-pill ${live ? 'sah-pill--secondary' : 'sah-pill--muted'}`}>
                <span className={`sah-dot ${live ? 'sah-dot--pulse' : 'sah-dot--idle'}`} style={{ color: live ? 'var(--color-success)' : 'var(--color-primary)' }} />
                {t('saal.stream.title')}
              </span>
              <span className="sah-hint">root #{formatNumber(root.seq, 0)} · {shortHash(root.hash)}</span>
            </div>
            <div className="sah-console__controls">
              <span className="sah-streaming">
                <i className={live ? 'sah-tone--secondary' : 'sah-tone--primary'} />
                {live ? t('saal.stream.active') : t('saal.stream.paused')}
              </span>
              <button type="button" className="sah-btn sah-btn--mini" onClick={() => setStream([])}>
                {t('saal.stream.clear')}
              </button>
            </div>
          </div>
          <div className="sah-feed">
            {stream.length === 0 ? (
              <div className="sah-feed__empty">{t('saal.stream.awaiting')}</div>
            ) : (
              stream.map((line) => (
                <div key={line.id} className="sah-line">
                  <span className="sah-line__time">#{formatNumber(line.seq, 0)}</span>
                  <span className={`sah-line__level ${line.seeded ? 'sah-line__level--info' : 'sah-line__level--metric'}`}>
                    {line.seeded ? 'seed' : 'block'}
                  </span>
                  <span className="sah-line__src">{line.action}</span>
                  <span className="sah-line__msg">
                    {line.seeded
                      ? `${formatNumber(stats.totalEvents, 0)} ${t('saal.stream.seeded')}`
                      : shortHash(line.hash)}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* ── Event inspector drawer ── */}
      {selected && (
        <div className="saal-drawer__backdrop" onClick={() => setSelected(null)}>
          <aside className="saal-drawer" role="dialog" aria-label={t('saal.inspector.title')} onClick={(e) => e.stopPropagation()}>
            <div className="saal-drawer__head">
              <div>
                <span className="saal-drawer__eyebrow">{t('saal.inspector.title')}</span>
                <h3 className="saal-drawer__title">
                  <span className={`saal-chip ${SEV_META[selected.severity]?.cls ?? 'saal-chip--info'}`}>
                    {t(`saal.sevLabel.${selected.severity}`)}
                  </span>
                  #{formatNumber(selected.seq, 0)} · {actionLabel(selected.action)}
                </h3>
              </div>
              <button type="button" className="saal-icon-btn" onClick={() => setSelected(null)} aria-label={t('saal.inspector.close')}>
                <IconClose className="icon--sm" />
              </button>
            </div>

            <div className="saal-drawer__body">
              <div className="saal-inspect">
                <div className="saal-inspect__kv saal-inspect__kv--wide">
                  <span>{t('saal.inspector.event')}</span>
                  <b>{selected.detail}</b>
                </div>
                <div className="saal-inspect__kv">
                  <span>{t('saal.inspector.block')}</span>
                  <b>#{formatNumber(selected.seq, 0)}</b>
                </div>
                <div className="saal-inspect__kv">
                  <span>{t('saal.inspector.time')}</span>
                  <b>{utcDateTime(selected.timestamp)} UTC</b>
                </div>
                <div className="saal-inspect__kv saal-inspect__kv--wide">
                  <span>{t('saal.inspector.actor')}</span>
                  <b>{actorLabel(selected)} <em>{roleLabel(selected.actor.role)}</em></b>
                </div>
                <div className="saal-inspect__kv saal-inspect__kv--wide">
                  <span>{t('saal.inspector.target')}</span>
                  <b>{selected.target.label} <em>{selected.target.kind} · {selected.target.ref}</em></b>
                </div>
              </div>

              <div className="saal-inspect saal-inspect--sec">
                <h4 className="saal-inspect__sec">{t('saal.inspector.hashes')}</h4>
                <div className="saal-inspect__kv saal-inspect__hash">
                  <span>{t('saal.inspector.prevHash')}</span>
                  <div>
                    <code>{selected.previousHash === '0' ? `${t('saal.inspector.genesis')} (0)` : selected.previousHash}</code>
                    <button type="button" className="saal-proof" onClick={() => copyHash(selected.previousHash)} title={selected.previousHash}>
                      <IconLink className="icon--xs" />
                      {t('saal.inspector.copy')}
                    </button>
                  </div>
                </div>
                <div className="saal-swire" aria-hidden="true">
                  <IconLink className="icon--xs" />
                  sha256
                  <IconLink className="icon--xs" />
                </div>
                <div className="saal-inspect__kv saal-inspect__hash">
                  <span>{t('saal.inspector.hash')}</span>
                  <div>
                    <code>{selected.hash}</code>
                    <button type="button" className="saal-proof" onClick={() => copyHash(selected.hash)} title={selected.hash}>
                      <IconLink className="icon--xs" />
                      {copiedHash === selected.hash ? t('saal.inspector.copied') : t('saal.inspector.copy')}
                    </button>
                  </div>
                </div>

                <div className="saal-inspect--sec">
                  <h4 className="saal-inspect__sec">{t('saal.inspector.network')}</h4>
                  <div className="saal-inspect__kv saal-inspect__kv--wide">
                    <span>{t('saal.inspector.ip')}</span>
                    <b>{selected.ip || '—'}</b>
                  </div>
                  <div className="saal-inspect__kv saal-inspect__kv--wide">
                    <span>{t('saal.inspector.agent')}</span>
                    <b className="saal-inspect__wrap">{selected.userAgent || '—'}</b>
                  </div>
                </div>

                <div className="saal-inspect--sec">
                  <h4 className="saal-inspect__sec">{t('saal.inspector.payload')}</h4>
                  <pre className="saal-inspect__json">
                    {selected.meta && Object.keys(selected.meta).length
                      ? JSON.stringify(selected.meta, null, 2)
                      : `// ${t('saal.noMeta')}`}
                  </pre>
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}
    </SuperAdminShell>
  );
}