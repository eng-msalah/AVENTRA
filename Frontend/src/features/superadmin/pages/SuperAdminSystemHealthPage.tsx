import { useCallback, useEffect, useRef, useState } from 'react';
import {
  apiErrorMessage,
  useGetSystemHealthQuery,
  type SystemHealth,
} from '@/features/superadmin/superAdminApi';
import { useI18n } from '@/shared/hooks/useI18n';
import {
  IconAlert,
  IconArchive,
  IconBadgeCheck,
  IconCompass,
  IconDownload,
  IconHub,
  IconMonitor,
  IconRefresh,
  IconZap,
  LoadingGate,
} from '@/shared/components/ui';
import { formatNumber } from '@/shared/utils/format';
import Sparkline from '../components/Sparkline';
import SuperAdminShell from './SuperAdminShell';
import './superadmin.css';
import './superAdminHealth.css';

/**
 * Super Admin — System Health console.
 *
 * Ported from `SuperAdminSystemHealth.html` and rendered inside the shared
 * SuperAdminShell. Every panel is backed by the live `GET /api/superadmin/health`
 * probe (`SuperAdminService.systemHealth()`), which reads the real Node
 * process, host OS, MongoDB `serverStatus`/`db.stats`/`collStats` and live
 * collection counts. Sparklines plot the metrics gathered while this page is
 * open; the diagnostic console streams a summary line per poll.
 */

interface RuntimeCard {
  key: string;
  title: string;
  chip: string;
  region: string;
  value: string;
  valueUnit: string;
  valueTone: 'secondary' | 'primary' | 'muted';
  rows: { label: string; value: string; pct: number; tone: 'secondary' | 'primary' | 'tertiary' }[];
  foot: [string, string];
}

function clampPct(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(2, Math.min(100, n));
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes < 0) return '0 B';
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

function formatDuration(seconds: number | null | undefined): string {
  const s = Math.max(0, Math.floor(seconds ?? 0));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s % 60}s`;
  return `${s}s`;
}

function utcClock(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}`;
}

function GaugeBar({ pct, tone }: { pct: number; tone: 'primary' | 'secondary' | 'tertiary' }) {
  return (
    <div className="sah-gauge">
      <div className={`sah-gauge__fill sah-gauge__fill--${tone}`} style={{ width: `${clampPct(pct)}%` }} />
    </div>
  );
}

function runtimeCards(h: SystemHealth, t: (k: string) => string): RuntimeCard[] {
  const db = h.database;
  const mongo = db.mongod;
  const stats = db.stats;
  const heapPct = h.process.memory.heapTotal > 0
    ? (h.process.memory.heapUsed / h.process.memory.heapTotal) * 100
    : 0;
  const memUsed = h.host.totalMem - h.host.freeMem;
  const connPct =
    mongo && mongo.connections.available
      ? (mongo.connections.current / (mongo.connections.current + mongo.connections.available)) * 100
      : 0;

  return [
    {
      key: 'process',
      title: t('sah.runtime.process'),
      chip: `${h.process.node} · ${h.environment}`,
      region: `PID ${h.process.pid} · ${h.process.platform}/${h.process.arch}`,
      value: `${h.process.cpuPct.toFixed(1)}%`,
      valueUnit: t('sah.runtime.cpu'),
      valueTone: 'secondary',
      rows: [
        { label: t('sah.runtime.cpu'), value: `${h.process.cpuPct.toFixed(1)}%`, pct: h.process.cpuPct, tone: 'secondary' },
        { label: t('sah.runtime.heap'), value: `${formatBytes(h.process.memory.heapUsed)} / ${formatBytes(h.process.memory.heapTotal)}`, pct: heapPct, tone: 'primary' },
      ],
      foot: [t('sah.runtime.uptime'), formatDuration(h.uptimeSeconds)],
    },
    {
      key: 'host',
      title: t('sah.runtime.host'),
      chip: `${h.host.cpus} ${t('sah.runtime.cores')}`,
      region: `${h.host.usedMemPct.toFixed(1)}% ${t('sah.runtime.mem')} · ${formatBytes(memUsed)} / ${formatBytes(h.host.totalMem)}`,
      value: `${h.host.usedMemPct.toFixed(1)}%`,
      valueUnit: t('sah.runtime.mem'),
      valueTone: 'primary',
      rows: [
        { label: t('sah.runtime.load1'), value: `${h.host.loadAvg[0]?.toFixed(2) ?? '—'}`, pct: h.host.cpus ? (h.host.loadAvg[0] / h.host.cpus) * 100 : 0, tone: 'secondary' },
      ],
      foot: [t('sah.runtime.mem'), `${formatBytes(memUsed)} / ${formatBytes(h.host.totalMem)}`],
    },
    {
      key: 'mongod',
      title: t('sah.runtime.mongod'),
      chip: mongo?.version ?? '—',
      region: `${db.name ?? '—'} · ${db.host ?? mongo?.host ?? '—'}`,
      value: db.pingMs === null ? '—' : `${db.pingMs.toFixed(1)}ms`,
      valueUnit: t('sah.runtime.ping'),
      valueTone: 'secondary',
      rows: mongo
        ? [
            { label: t('sah.runtime.conn'), value: `${mongo.connections.current} / ${mongo.connections.current + mongo.connections.available}`, pct: connPct, tone: 'tertiary' },
          ]
        : [],
      foot: [
        t('sah.runtime.uptime'),
        formatDuration(mongo?.uptimeSeconds ?? null),
      ],
    },
    {
      key: 'data',
      title: t('sah.runtime.data'),
      chip: stats ? `${stats.collections} ${t('sah.runtime.collections')}` : '—',
      region: stats
        ? `${formatNumber(stats.objects, 0)} ${t('sah.runtime.documents')} · ${stats.indexes} ${t('sah.runtime.indexes')}`
        : '—',
      value: stats ? formatNumber(stats.objects, 0) : '—',
      valueUnit: t('sah.runtime.documents'),
      valueTone: 'muted',
      rows:
        stats && stats.totalSize
          ? [
              { label: t('sah.runtime.storage'), value: `${formatBytes(stats.storageSize)} / ${formatBytes(stats.totalSize)}`, pct: (stats.storageSize / stats.totalSize) * 100, tone: 'primary' },
            ]
          : [],
      foot: [t('sah.runtime.dataSize'), stats ? formatBytes(stats.dataSize) : '—'],
    },
  ];
}

function buildStreamLine(h: SystemHealth, tick: number): { level: 'INFO' | 'METRIC'; source: string; message: string } {
  const db = h.database;
  const mongo = db.mongod;
  const stats = db.stats;
  const ping = db.pingMs === null ? 'n/a' : `${db.pingMs.toFixed(1)}ms`;
  switch (tick % 6) {
    case 0:
      return { level: 'INFO', source: '[health:probe]', message: `Probe nominal · DB round-trip ${ping} · ${mongo?.connections.current ?? '?'} open connections.` };
    case 1:
      return { level: 'METRIC', source: '[process:node]', message: `PID ${h.process.pid} reporting · CPU ${h.process.cpuPct.toFixed(1)}% · heap ${formatBytes(h.process.memory.heapUsed)} used.` };
    case 2:
      return { level: 'INFO', source: '[db:primary]', message: `MongoDB ${mongo?.version ?? '?'} on ${db.name ?? db.host ?? '?'} · ${formatNumber(stats?.objects ?? 0, 0)} documents.` };
    case 3:
      return { level: 'METRIC', source: '[storage:engine]', message: `Disk usage ${stats?.fsTotalSize ? (((stats.fsUsedSize ?? 0) / stats.fsTotalSize) * 100).toFixed(1) : 'n/a'}% · ${formatBytes(stats?.fsTotalSize ?? 0)} total.` };
    case 4:
      return { level: 'INFO', source: '[host:os]', message: `Host load 1m ${h.host.loadAvg[0]?.toFixed(2) ?? 'n/a'} over ${h.host.cpus} cores · ${h.host.usedMemPct.toFixed(1)}% memory.` };
    default:
      return { level: 'METRIC', source: '[db:opcounters]', message: `Cumulative ops · ${mongo?.opcounters.query ?? '?'} queries · ${mongo?.opcounters.insert ?? '?'} inserts · ${mongo?.opcounters.command ?? '?'} commands.` };
  }
}

export default function SuperAdminSystemHealthPage() {
  const { t } = useI18n();
  const { data: health, isLoading, error, refetch } = useGetSystemHealthQuery(undefined, {
    pollingInterval: 15000,
  });

  const [scanning, setScanning] = useState(false);
  const [events, setEvents] = useState<LogEvent[]>([]);
  const seq = useRef(0);
  const tickRef = useRef(0);
  const [cpuHist, setCpuHist] = useState<number[]>([]);
  const [pingHist, setPingHist] = useState<number[]>([]);

  const pushEvent = useCallback((item: { level: 'INFO' | 'METRIC'; source: string; message: string }) => {
    seq.current += 1;
    setEvents((prev) =>
      [
        { id: seq.current, time: utcClock(), level: item.level, source: item.source, message: item.message },
        ...prev,
      ].slice(0, 60),
    );
  }, []);

  useEffect(() => {
    if (!health) return;
    setCpuHist((prev) => [...prev.slice(-29), health.process.cpuPct]);
    setPingHist((prev) => [...prev.slice(-29), health.database.pingMs ?? 0]);
    tickRef.current += 1;
    pushEvent(buildStreamLine(health, tickRef.current));
  }, [health, pushEvent]);

  const runDiagnostics = () => {
    setScanning(true);
    void refetch();
    window.setTimeout(() => setScanning(false), 1200);
  };

  const exportTelemetry = () => {
    if (!health) return;
    const blob = new Blob([JSON.stringify(health, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'system-health.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!health) {
    return (
      <SuperAdminShell>
        <div className="sah">
          {isLoading ? (
            <LoadingGate className="sa-loading" />
          ) : (
            <div className="sa-empty">
              <IconAlert className="icon--xl" />
              <p className="sa-empty__title">{t('sah.loadError')}</p>
              <p className="sa-empty__hint">{apiErrorMessage(error, t('sah.loadError'))}</p>
              <button type="button" className="btn btn--secondary" onClick={() => void refetch()}>
                <IconRefresh className="icon--sm" />
                <span>{t('sah.retry')}</span>
              </button>
            </div>
          )}
        </div>
      </SuperAdminShell>
    );
  }

  const mongo = health.database.mongod;
  const stats = health.database.stats;
  const totalRecords = Object.values(health.data).reduce((a, b) => a + b, 0);
  const memUsed = health.host.totalMem - health.host.freeMem;
  const diskPct = stats?.fsTotalSize
    ? ((((stats.fsUsedSize ?? 0) / stats.fsTotalSize) * 100))
    : 0;
  const ops = mongo?.opcounters;

  return (
    <SuperAdminShell>
      <div className="sah">
        {/* ── Hero & actions ── */}
        <div className="sah-head">
          <div className="sah-head__intro">
            <div className="sah-eyebrow">
              <span className="sah-dot sah-dot--pulse" />
              <span className="sah-eyebrow__strong">{t('sah.eyebrow')}</span>
              <span className="sah-eyebrow__sep">/</span>
              <span className="sah-eyebrow__cluster">{t('sah.eyebrowCluster')}</span>
              <span className="sah-eyebrow__sep">·</span>
              <span className="sah-eyebrow__version">V{health.version}</span>
            </div>
            <div className="sah-title-row">
              <h1 className="sah-title">{t('sah.title')}</h1>
              <span className={`sah-badge ${health.status === 'operational' ? 'sah-badge--ok' : 'sah-badge--warn'}`}>
                <span className="sah-dot sah-dot--pulse" />
                {health.status === 'operational' ? t('sah.badgeOperational') : t('sah.badgeDegraded')}
              </span>
            </div>
            <p className="sah-subtitle">{t('sah.subtitle')}</p>
          </div>

          <div className="sah-actions">
            <button
              type="button"
              className="sah-btn sah-btn--ghost"
              onClick={runDiagnostics}
              disabled={scanning}
            >
              <IconCompass className="icon--sm sah-btn__icon" />
              <span>{scanning ? t('sah.diagnosticsRunning') : t('sah.runDiagnostics')}</span>
            </button>
            <button type="button" className="sah-btn sah-btn--primary" onClick={exportTelemetry}>
              <IconDownload className="icon--sm" />
              <span>{t('sah.exportTelemetry')}</span>
            </button>
          </div>
        </div>

        {/* ── KPI tiles (live) ── */}
        <div className="sah-grid sah-grid--4">
          <article className="sah-tile">
            <div className="sah-tile__top">
              <div>
                <span className="sah-tile__label">{t('sah.kpi.uptime')}</span>
                <div className="sah-tile__value sah-tile__value--secondary">{formatDuration(health.uptimeSeconds)}</div>
              </div>
              <span className="sah-tile__icon sah-tile__icon--secondary">
                <IconBadgeCheck className="icon--sm" />
              </span>
            </div>
            <Sparkline values={pingHist} tone="secondary" />
            <div className="sah-tile__foot">
              <span className="sah-tone--secondary">
                {t('sah.kpi.since')} {health.startedAt.slice(0, 10)}
              </span>
              <span>{health.process.node} · {health.environment}</span>
            </div>
          </article>

          <article className="sah-tile">
            <div className="sah-tile__top">
              <div>
                <span className="sah-tile__label">{t('sah.kpi.compute')}</span>
                <div className="sah-tile__value sah-tile__value--primary">{health.process.cpuPct.toFixed(1)}%</div>
              </div>
              <span className="sah-tile__icon sah-tile__icon--primary">
                <IconZap className="icon--sm" />
              </span>
            </div>
            <Sparkline values={cpuHist} tone="primary" />
            <div className="sah-tile__foot">
              <span>
                {t('sah.kpi.load1')}: {health.host.loadAvg[0]?.toFixed(2) ?? '—'}
              </span>
              <span>{health.host.cpus} {t('sah.kpi.cores')}</span>
            </div>
          </article>

          <article className="sah-tile">
            <div className="sah-tile__top">
              <div>
                <span className="sah-tile__label">{t('sah.kpi.db')}</span>
                <div className="sah-tile__value">
                  {health.database.pingMs === null ? '—' : `${health.database.pingMs.toFixed(1)}ms`}
                </div>
              </div>
              <span className="sah-tile__icon sah-tile__icon--tertiary">
                <IconArchive className="icon--sm" />
              </span>
            </div>
            <GaugeBar pct={health.database.pingMs ?? 0} tone="tertiary" />
            <div className="sah-tile__foot">
              <span>{health.database.name ?? t('sah.kpi.dbDown')}</span>
              <span className={health.database.connected ? 'sah-tone--secondary' : 'sah-tone--danger'}>
                {health.database.connected ? t('sah.kpi.dbUp') : t('sah.kpi.dbDown')}
              </span>
            </div>
          </article>

          <article className="sah-tile">
            <div className="sah-tile__top">
              <div>
                <span className="sah-tile__label">{t('sah.kpi.memory')}</span>
                <div className="sah-tile__value">
                  {health.host.usedMemPct.toFixed(1)}% <span className="sah-tile__unit">{t('sah.kpi.mem')}</span>
                </div>
              </div>
              <span className="sah-tile__icon sah-tile__icon--primary">
                <IconMonitor className="icon--sm" />
              </span>
            </div>
            <GaugeBar pct={health.host.usedMemPct} tone="primary" />
            <div className="sah-tile__foot">
              <span>{formatBytes(memUsed)} / {formatBytes(health.host.totalMem)}</span>
              <span className="sah-tone--secondary">
                {t('sah.kpi.records')} {formatNumber(totalRecords, 0)}
              </span>
            </div>
          </article>
        </div>

        {/* ── Runtime telemetry (real process / host / mongod / data) ── */}
        <section className="sah-section">
          <div className="sah-section__head">
            <div className="sah-section__title">
              <IconHub className="icon--sm sah-tone--primary" />
              <h2>{t('sah.runtime.title')}</h2>
              <span className="sah-pill sah-pill--muted">{t('sah.runtime.live')}</span>
            </div>
          </div>
          <div className="sah-grid sah-grid--4">
            {runtimeCards(health, t).map((c) => (
              <article key={c.key} className="sah-node">
                <div className="sah-node__head">
                  <span className="sah-node__name">
                    <span className="sah-dot sah-dot--pulse" />
                    {c.title}
                  </span>
                  <span className="sah-pill sah-pill--muted">{c.chip}</span>
                </div>
                <div>
                  <div className="sah-node__region">{c.region}</div>
                  <div className={`sah-node__ping sah-tone--${c.valueTone}`}>
                    {c.value}
                    <span className="sah-node__unit">{c.valueUnit}</span>
                  </div>
                </div>
                {c.rows.length > 0 && (
                  <div className="sah-node__metrics">
                    {c.rows.map((r) => (
                      <div key={r.label} className="sah-node__metric">
                        <div className="sah-node__mrow">
                          <span>{r.label}</span>
                          <b>{r.value}</b>
                        </div>
                        <GaugeBar pct={r.pct} tone={r.tone} />
                      </div>
                    ))}
                  </div>
                )}
                <div className="sah-node__foot">
                  <span>{c.foot[0]}</span>
                  <span className="sah-tone--secondary">{c.foot[1]}</span>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* ── MongoDB collections table (real collStats) ── */}
        <section className="sah-card">
          <div className="sah-section__head">
            <div className="sah-section__title">
              <IconMonitor className="icon--sm sah-tone--secondary" />
              <h2>{t('sah.collect.title')}</h2>
              <span className="sah-pill sah-pill--muted">
                {t('sah.collect.hint').replace('{n}', String(health.collections?.length ?? 0))}
              </span>
            </div>
            <span className="sah-hint">{health.database.name}</span>
          </div>
          <div className="sah-tablewrap">
            <table className="sah-table">
              <thead>
                <tr>
                  <th>{t('sah.collect.collection')}</th>
                  <th className="sah-ta-right">{t('sah.collect.documents')}</th>
                  <th className="sah-ta-right">{t('sah.collect.dataSize')}</th>
                  <th className="sah-ta-right">{t('sah.collect.storage')}</th>
                  <th className="sah-ta-right">{t('sah.collect.avgObj')}</th>
                  <th className="sah-ta-right">{t('sah.collect.indexes')}</th>
                  <th className="sah-ta-right">{t('sah.collect.indexSize')}</th>
                </tr>
              </thead>
              <tbody>
                {(health.collections ?? []).map((c) => (
                  <tr key={c.name}>
                    <td data-label={t('sah.collect.collection')} data-primary="true">
                      <span className="sah-svc">
                        <i className={c.count > 0 ? 'sah-tone--secondary' : 'sah-tone--muted'} />
                        {c.name}
                      </span>
                    </td>
                    <td className="sah-ta-right" data-label={t('sah.collect.documents')}>{formatNumber(c.count, 0)}</td>
                    <td className="sah-ta-right" data-label={t('sah.collect.dataSize')}>{formatBytes(c.size)}</td>
                    <td className="sah-ta-right" data-label={t('sah.collect.storage')}>{formatBytes(c.storageSize)}</td>
                    <td className="sah-ta-right" data-label={t('sah.collect.avgObj')}>{c.avgObjSize ? `${c.avgObjSize.toFixed(0)} B` : '—'}</td>
                    <td className="sah-ta-right" data-label={t('sah.collect.indexes')}>{c.nindexes}</td>
                    <td className="sah-ta-right" data-label={t('sah.collect.indexSize')}>{formatBytes(c.totalIndexSize)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* ── Storage + database engine (real db.stats / serverStatus) ── */}
        <div className="sah-grid sah-grid--3">
          <section className="sah-card sah-span-2">
            <div className="sah-section__head">
              <div className="sah-section__title">
                <IconArchive className="icon--sm sah-tone--primary" />
                <h2>{t('sah.storage.title')}</h2>
              </div>
              <span className="sah-hint">{health.database.name}</span>
            </div>
            <div className="sah-grid sah-grid--2 sah-gap-sm">
              <article className="sah-tile">
                <div className="sah-tile__top">
                  <div>
                    <span className="sah-tile__label">{t('sah.storage.dataSize')}</span>
                    <div className="sah-tile__value">{formatBytes(stats?.dataSize ?? 0)}</div>
                  </div>
                  <span className="sah-tile__icon sah-tile__icon--secondary"><IconArchive className="icon--sm" /></span>
                </div>
                <GaugeBar pct={stats?.totalSize ? ((stats.dataSize ?? 0) / stats.totalSize) * 100 : 0} tone="secondary" />
                <div className="sah-tile__foot">
                  <span>{formatNumber(stats?.objects ?? 0, 0)} {t('sah.runtime.documents')}</span>
                  <span className="sah-tone--secondary">{formatBytes(stats?.totalSize ?? 0)}</span>
                </div>
              </article>
              <article className="sah-tile">
                <div className="sah-tile__top">
                  <div>
                    <span className="sah-tile__label">{t('sah.storage.storage')}</span>
                    <div className="sah-tile__value">{formatBytes(stats?.storageSize ?? 0)}</div>
                  </div>
                  <span className="sah-tile__icon sah-tile__icon--primary"><IconArchive className="icon--sm" /></span>
                </div>
                <GaugeBar pct={stats?.totalSize ? ((stats.storageSize ?? 0) / stats.totalSize) * 100 : 0} tone="primary" />
                <div className="sah-tile__foot">
                  <span>{t('sah.storage.compressed')}</span>
                  <span className="sah-tone--primary">{formatBytes(stats?.totalSize ?? 0)}</span>
                </div>
              </article>
              <article className="sah-tile">
                <div className="sah-tile__top">
                  <div>
                    <span className="sah-tile__label">{t('sah.runtime.indexes')}</span>
                    <div className="sah-tile__value">{formatNumber(stats?.indexes ?? 0, 0)}</div>
                  </div>
                  <span className="sah-tile__icon sah-tile__icon--tertiary"><IconZap className="icon--sm" /></span>
                </div>
                <GaugeBar pct={stats?.totalSize ? ((stats.indexSize ?? 0) / stats.totalSize) * 100 : 0} tone="tertiary" />
                <div className="sah-tile__foot">
                  <span>{t('sah.storage.indexSize')}</span>
                  <span className="sah-tone--secondary">{formatBytes(stats?.indexSize ?? 0)}</span>
                </div>
              </article>
              <article className="sah-tile">
                <div className="sah-tile__top">
                  <div>
                    <span className="sah-tile__label">{t('sah.runtime.collections')}</span>
                    <div className="sah-tile__value">{formatNumber(stats?.collections ?? 0, 0)}</div>
                  </div>
                  <span className="sah-tile__icon sah-tile__icon--primary"><IconMonitor className="icon--sm" /></span>
                </div>
                <GaugeBar pct={clampPct(stats?.collections ? ((health.collections?.length ?? 0) / stats.collections) * 100 : 0)} tone="primary" />
                <div className="sah-tile__foot">
                  <span>{t('sah.storage.listed')}</span>
                  <span className="sah-tone--secondary">{formatNumber(health.collections?.length ?? 0, 0)}</span>
                </div>
              </article>
            </div>
          </section>

          <section className="sah-card">
            <div className="sah-section__head">
              <div className="sah-section__title">
                <IconMonitor className="icon--sm sah-tone--tertiary" />
                <h2>{t('sah.engine.title')}</h2>
              </div>
              <span className="sah-pill sah-pill--muted">{mongo?.version ?? '—'}</span>
            </div>
            <div className="sah-donut">
              <div className="sah-donut__ring">
                <svg viewBox="0 0 100 100" aria-hidden="true">
                  <circle className="sah-donut__track" cx="50" cy="50" r="40" fill="none" strokeWidth="9" />
                  <circle
                    className="sah-donut__arc"
                    cx="50"
                    cy="50"
                    r="40"
                    fill="none"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray="251.2"
                    strokeDashoffset={String(251.2 - (251.2 * diskPct) / 100)}
                  />
                </svg>
                <div className="sah-donut__center">
                  <span className="sah-donut__value">{diskPct.toFixed(1)}%</span>
                  <span className="sah-donut__label">{t('sah.engine.disk')}</span>
                </div>
              </div>
            </div>
            <div className="sah-kv">
              <div>
                <span>{t('sah.engine.connections')}</span>
                <b>{mongo ? `${mongo.connections.current} / ${mongo.connections.current + mongo.connections.available}` : '—'}</b>
              </div>
              <div>
                <span>{t('sah.engine.uptime')}</span>
                <b>{formatDuration(mongo?.uptimeSeconds ?? null)}</b>
              </div>
              <div>
                <span>{t('sah.engine.mem')}</span>
                <b>{mongo ? `${mongo.memMb.resident} MB / ${mongo.memMb.virtual} MB` : '—'}</b>
              </div>
            </div>
            <div className="sah-ops">
              <div className="sah-ops__cell"><b>{formatNumber(ops?.query ?? 0, 0)}</b><span>Q</span></div>
              <div className="sah-ops__cell"><b>{formatNumber(ops?.insert ?? 0, 0)}</b><span>I</span></div>
              <div className="sah-ops__cell"><b>{formatNumber(ops?.update ?? 0, 0)}</b><span>U</span></div>
              <div className="sah-ops__cell"><b>{formatNumber(ops?.delete ?? 0, 0)}</b><span>D</span></div>
              <div className="sah-ops__cell"><b>{formatNumber(ops?.command ?? 0, 0)}</b><span>C</span></div>
            </div>
          </section>
        </div>

        {/* ── Live event stream ── */}
        <section className="sah-console">
          <div className="sah-console__head">
            <div className="sah-console__title">
              <span className="sah-pill sah-pill--secondary">
                <span className="sah-dot sah-dot--pulse" />
                {t('sah.stream.title')}
              </span>
              <span className="sah-hint">/api/superadmin/health</span>
            </div>
            <div className="sah-console__controls">
              <span className="sah-streaming">
                <i className="sah-tone--secondary" />
                {t('sah.stream.active')}
              </span>
              <button type="button" className="sah-btn sah-btn--mini" onClick={() => setEvents([])}>
                {t('sah.stream.clear')}
              </button>
            </div>
          </div>
          <div className="sah-feed">
            {events.length === 0 ? (
              <div className="sah-feed__empty">{t('sah.stream.empty')}</div>
            ) : (
              events.map((e) => (
                <div key={e.id} className="sah-line">
                  <span className="sah-line__time">{e.time}</span>
                  <span className={`sah-line__level sah-line__level--${e.level.toLowerCase()}`}>{e.level}</span>
                  <span className="sah-line__src">{e.source}</span>
                  <span className="sah-line__msg">{e.message}</span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </SuperAdminShell>
  );
}

interface LogEvent {
  id: number;
  time: string;
  level: 'INFO' | 'METRIC';
  source: string;
  message: string;
}