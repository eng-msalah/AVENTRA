import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Area, AreaChart, CartesianGrid, DefaultZIndexes, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useAgencyReport } from '@/features/superadmin/useAgencyReport';
import { useCompanies } from '@/features/superadmin/useCompanies';
import { useSubscriptions } from '@/features/superadmin/useSubscriptions';
import { exportOverviewToExcel } from '@/features/superadmin/overviewExport';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useI18n } from '@/shared/hooks/useI18n';
import {
  apiErrorMessage,
  useCreateAnnouncementMutation,
  useGetAuditLogQuery,
  useGetSystemHealthQuery,
  type AnnouncementInput,
  type AuditEvent,
} from '@/features/superadmin/superAdminApi';
import {
  IconAlert,
  IconArrowRight,
  IconBadgeCheck,
  IconCheckCircle,
  IconClock,
  IconDownload,
  IconGlobe,
  IconRefresh,
  IconShieldLock,
  IconTerminal,
  IconTrendDown,
  IconTrendUp,
  IconUsers,
  IconZap,
  LoadingGate,
} from '@/shared/components/ui';
import { formatMoney, formatNumber, monthLabel, round2 } from '@/shared/utils/format';
import SuperAdminShell from './SuperAdminShell';
import { BroadcastDialog } from './BroadcastDialog';
import './superadmin.css';
import './superAdminOverview.css';

/** True when the user asked the OS to minimise motion. */
function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Two-letter monogram from an agency name (falls back to a single glyph). */
function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

/** Compact axes/labels: 12.4k, 3.1M. */
function compact(n: number): string {
  if (!isFinite(n)) return '0';
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `${round2(n / 1_000_000)}M`;
  if (abs >= 1_000) return `${round2(n / 1_000)}k`;
  return formatNumber(n, 0);
}

/** Relative "now / 24m / 3h / 2d" from an ISO timestamp. */
function timeAgo(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  if (!isFinite(ms)) return '';
  const m = Math.floor(ms / 60_000);
  if (m < 1) return 'now';
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}

/** Clamp a percentage into the 0–100 range the gauge rings expect. */
function clampPct(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, n));
}

/** Human uptime from the live process probe: "3d 4h 12m". */
function formatUptime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds || 0));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

/** Compact ledger hash: "31a49f3e…ee9b0c". */
function shortHash(hash: string | null | undefined): string {
  if (!hash || hash === '0') return '—';
  return `${hash.slice(0, 8)}…${hash.slice(-6)}`;
}

/** UTC timestamp for the latest health snapshot: "2026-10-14 09:31 UTC". */
function utcStamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())} UTC`;
}

const SEV_TONE: Record<AuditEvent['severity'], string> = {
  elevated: 'sao-c-danger',
  system: 'sao-c-info',
  info: 'sao-c-success',
};
const SEV_RANK: Record<AuditEvent['severity'], number> = { elevated: 2, system: 1, info: 0 };

/** Decorative mini trend line derived from the 12-month revenue series. */
function Sparkline({ values, className }: { values: number[]; className?: string }) {
  const max = Math.max(...values, 1);
  const n = values.length;
  const span = n > 1 ? n - 1 : 1;
  const points = values
    .map((v, i) => `${((i / span) * 80).toFixed(1)},${(22 - (v / max) * 20).toFixed(1)}`)
    .join(' ');
  return (
    <svg className={className} viewBox="0 0 80 24" fill="none" preserveAspectRatio="none" aria-hidden="true">
      <polyline
        points={points}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/**
 * Platform Overview — replica of the PlatformOverview design, rendered inside
 * the shared SuperAdminShell (sidebar + header). It owns the whole KPI console
 * (stats, growth chart, system health, top agencies, subscription mix, needs
 * attention, activity and security feed).
 *
 * Tenant/revenue widgets are fed with real platform data; the infrastructure
 * System Health gauges/rows come from the live `GET /api/superadmin/health`
 * probe and the Security feed from the hash-chained `GET /api/superadmin/audit`
 * ledger. The growth metric toggle switches between real GMV and tenant-scale
 * series, and the reporting-range filter scopes the activity feed.
 */
export default function SuperAdminOverviewPage() {
  const { t, lang } = useI18n();
  const currencies = useCurrencies();
  const { report, status, error, base, refresh } = useAgencyReport();
  const { companies } = useCompanies();
  const { subs } = useSubscriptions();
  const { data: health } = useGetSystemHealthQuery(undefined, { pollingInterval: 30000 });
  const { data: trail } = useGetAuditLogQuery(undefined, { pollingInterval: 30000 });
  const [createAnnouncement] = useCreateAnnouncementMutation();
  const [range, setRange] = useState('ov.f30');
  const [metric, setMetric] = useState<'gmv' | 'tenants'>('gmv');
  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [broadcastToast, setBroadcastToast] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState<{
    tone: 'success' | 'warn' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!broadcastToast) return;
    const id = window.setTimeout(() => setBroadcastToast(null), 4000);
    return () => window.clearTimeout(id);
  }, [broadcastToast]);

  useEffect(() => {
    if (!exportNotice) return;
    const id = window.setTimeout(() => setExportNotice(null), 5000);
    return () => window.clearTimeout(id);
  }, [exportNotice]);

  const runExport = async () => {
    if (!report || exporting) return;
    setExporting(true);
    setExportNotice(null);
    try {
      const result = await exportOverviewToExcel({
        report,
        companies,
        subs,
        base,
        range,
        rangeLabel: t(range),
      });
      setExportNotice(
        result.status === 'empty'
          ? { tone: 'warn', text: t('ov.exportEmpty') }
          : { tone: 'success', text: t('ov.exportSuccess') },
      );
    } catch {
      setExportNotice({ tone: 'error', text: t('ov.exportFailed') });
    } finally {
      setExporting(false);
    }
  };

  const publishBroadcast = async (input: AnnouncementInput) => {
    try {
      await createAnnouncement(input).unwrap();
      setBroadcastToast(t('ov.bdSuccess'));
    } catch (err) {
      throw new Error(apiErrorMessage(err, t('ov.bdErrFailed')));
    }
  };

  const now = new Date();
  const epoch = t('ov.epoch')
    .replace('{date}', `${now.toISOString().slice(0, 19).replace('T', ' ')}`)
    .replace('{tenants}', formatNumber(companies.length, 0));

  /* ── Body (shell is always rendered, even while loading/empty) ── */
  let body: ReactNode;
  if (!report) {
    body =
      status === 'loading' ? (
        <LoadingGate className="sa-loading" />
      ) : (
        <div className="sa-empty">
          <IconAlert className="icon--xl" />
          <p className="sa-empty__title">{t('sa.loadError')}</p>
          <p className="sa-empty__hint">{error}</p>
          <button type="button" className="btn btn--secondary" onClick={refresh}>
            <IconRefresh className="icon--sm" />
            <span>{t('sa.retry')}</span>
          </button>
        </div>
      );
  } else {
    body = renderConsole();
  }

  function renderConsole() {
    /* ── Derived real aggregates ── */
    const trend = report!.monthTrend ?? [];
    const trendValues = trend.map((p) => p.revenue);
    const tenantSeries = trend.map(
      (p) => companies.filter((c) => c.createdAt && c.createdAt.slice(0, 7) <= p.key).length,
    );
    const lastPoint = trend.length > 0 ? trend[trend.length - 1] : null;
    const prevPoint = trend.length > 1 ? trend[trend.length - 2] : null;
    const momPct =
      prevPoint && prevPoint.revenue !== 0
        ? ((lastPoint!.revenue - prevPoint.revenue) / Math.abs(prevPoint.revenue)) * 100
        : null;
    const chartData = trend.map((p, i) => ({
      key: p.key,
      label: monthLabel(p.key, lang),
      value: metric === 'tenants' ? tenantSeries[i] : p.revenue,
    }));

    const totalCompanies = companies.length || report!.agencyCount || 0;
    const activeCompanies = companies.filter((c) => c.active).length;
    const totalUsers = companies.reduce((sum, c) => sum + (c.userCount ?? 0), 0);

    const subscribed = subs.filter((s) => s.status !== 'none');
    const activeSubs = subs.filter((s) => s.status === 'active');
    const noPlanCount = subs.filter((s) => s.status === 'none').length;
    const expiredCount = subs.filter((s) => s.status === 'expired').length;
    const contractValue = activeSubs.reduce((sum, s) => sum + (s.price ?? 0), 0);
    const renewalCount = subs.reduce((sum, s) => sum + (s.renewals?.length ?? 0), 0);

    const bookings = report!.bookingCount;

    const top = [...(report!.perAgency ?? [])].sort((a, b) => b.totalRevenue - a.totalRevenue).slice(0, 5);
    const topMax = top[0]?.totalRevenue || 1;
    const rankColors = ['sao-c-success', 'sao-c-info', 'sao-c-primary', 'sao-c-violet', 'sao-c-faint'];

    const planMap = new Map<string, { count: number }>();
    for (const s of subscribed) {
      const plan = s.plan || t('sa.subNone');
      const entry = planMap.get(plan) ?? { count: 0 };
      entry.count += 1;
      planMap.set(plan, entry);
    }
    const planGroups = [...planMap.entries()]
      .map(([plan, v]) => ({ plan, count: v.count }))
      .sort((a, b) => b.count - a.count);
    const planTotalRaw = planGroups.reduce((sum, g) => sum + g.count, 0);
    const planTotal = planTotalRaw || 1;
    const donutColors = ['sao-c-success', 'sao-c-info', 'sao-c-primary', 'sao-c-violet', 'sao-c-faint'];

    const userById = new Map(companies.map((c) => [c._id, c.userCount ?? 0]));
    const seatSub = activeSubs
      .filter((s) => s.userLimit > 0)
      .map((s) => {
        const used = userById.get(s.companyId) ?? 0;
        return { sub: s, used, ratio: s.userLimit > 0 ? used / s.userLimit : 0 };
      })
      .filter((r) => r.ratio >= 0.8)
      .sort((a, b) => b.ratio - a.ratio)[0];
    const unpaidCount = subs.filter((s) => s.paymentStatus === 'unpaid' || s.paymentStatus === 'partial').length;

    type Flag = { icon: ReactNode; tone: string; title: string; hint: string; action: string };
    const flagCandidates: (Flag | false)[] = [
      unpaidCount > 0 && {
        icon: <IconAlert className="icon--md" />,
        tone: 'danger',
        title: t('ov.attUnpaid').replace('{n}', formatNumber(unpaidCount, 0)),
        hint: t('ov.attUnpaidHint'),
        action: t('ov.actReminders'),
      },
      expiredCount > 0 && {
        icon: <IconClock className="icon--md" />,
        tone: 'info',
        title: t('ov.attExpired').replace('{n}', formatNumber(expiredCount, 0)),
        hint: t('ov.attExpiredHint'),
        action: t('ov.actRenew'),
      },
      seatSub && {
        icon: <IconUsers className="icon--md" />,
        tone: 'success',
        title: t('ov.attSeats').replace('{n}', '1'),
        hint: t('ov.attSeatsHint')
          .replace('{pct}', formatNumber(seatSub.ratio * 100, 0))
          .replace('{used}', formatNumber(seatSub.used, 0))
          .replace('{limit}', formatNumber(seatSub.sub.userLimit, 0)),
        action: t('ov.actUpgrade'),
      },
      noPlanCount > 0 && {
        icon: <IconBadgeCheck className="icon--md" />,
        tone: 'muted',
        title: t('ov.attNoPlan').replace('{n}', formatNumber(noPlanCount, 0)),
        hint: t('ov.attNoPlanHint'),
        action: t('ov.actDossier'),
      },
    ];
    const flags = flagCandidates.filter((f): f is Flag => Boolean(f));

    type Activity = { ts: number; tone: string; title: string; meta: string };
    const activity: Activity[] = [];
    for (const c of companies) {
      if (!c.createdAt) continue;
      activity.push({
        ts: new Date(c.createdAt).getTime(),
        tone: 'success',
        title: t('ov.onboarded').replace('{name}', c.name),
        meta: t('ov.onboardedMeta')
          .replace('{email}', c.adminEmail || t('sa.adminEmailShort'))
          .replace('{users}', formatNumber(c.userCount ?? 0, 0)),
      });
    }
    for (const s of subs) {
      for (const r of s.renewals ?? []) {
        if (!r.renewedAt) continue;
        activity.push({
          ts: new Date(r.renewedAt).getTime(),
          tone: 'info',
          title: t('ov.renewed').replace('{name}', s.companyName),
          meta: t('ov.renewedMeta')
            .replace('{amount}', r.amount != null ? formatMoney(r.amount, s.currency ?? base, currencies) : '—')
            .replace('{ref}', r.paymentReference || t('sa.periodMonth')),
        });
      }
    }
    activity.sort((a, b) => b.ts - a.ts);
    const rangeDays = range === 'ov.fToday' ? 1 : range === 'ov.f7' ? 7 : range === 'ov.f30' ? 30 : 365;
    const cutoff = Date.now() - rangeDays * 86_400_000;
    const feed = activity.filter((a) => a.ts >= cutoff).slice(0, 4);

    const stats = [
      {
        label: t('ov.statAgencies'),
        value: formatNumber(totalCompanies, 0),
        unit: null as string | null,
        badge: `${formatNumber(activeCompanies, 0)} ${t('ov.active')}`,
        badgeTone: 'success' as const,
        sub: t('ov.statAgenciesSub')
          .replace('{subscribed}', formatNumber(subscribed.length, 0))
          .replace('{none}', formatNumber(noPlanCount, 0)),
        spark: 'sao-c-success',
      },
      {
        label: t('ov.statUsers'),
        value: formatNumber(totalUsers, 0),
        unit: null,
        badge: `${formatNumber(report!.employeeCount, 0)} ${t('ov.staff')}`,
        badgeTone: 'success' as const,
        sub: t('ov.statUsersSub')
          .replace('{staff}', formatNumber(report!.employeeCount, 0))
          .replace('{clients}', formatNumber(report!.clientCount, 0)),
        spark: 'sao-c-info',
      },
      {
        label: t('ov.statBookings'),
        value: formatNumber(bookings, 0),
        unit: null,
        badge: momPct !== null ? `${momPct >= 0 ? '+' : ''}${formatNumber(momPct, 1)}%` : '—',
        badgeTone: (momPct !== null && momPct < 0 ? 'danger' : 'success') as 'success' | 'danger',
        sub: `${formatMoney(report!.totalRevenue, base, currencies)} ${t('ov.grossRevenue')}`,
        spark: 'sao-c-success',
      },
      {
        label: t('ov.statMrr'),
        value: formatMoney(contractValue, base, currencies),
        unit: base,
        badge: `${formatNumber(renewalCount, 0)} ${t('ov.renewals')}`,
        badgeTone: 'success' as const,
        sub: `${formatMoney(report!.totalPaid, base, currencies)} ${t('ov.collected')}`,
        spark: 'sao-c-primary',
      },
    ];

    const rangeOptions = ['ov.fToday', 'ov.f7', 'ov.f30', 'ov.f12'];

    const diskPct =
      health?.database.stats && (health.database.stats.fsTotalSize ?? 0) > 0
        ? ((health.database.stats.fsUsedSize ?? 0) / (health.database.stats.fsTotalSize ?? 1)) * 100
        : 0;
    const gauges = [
      { key: 'ov.gServerLoad', pct: clampPct(health?.process.cpuPct ?? 0), cls: 'sao-c-success' },
      { key: 'ov.gMemory', pct: clampPct(health?.host.usedMemPct ?? 0), cls: 'sao-c-primary' },
      { key: 'ov.gStorage', pct: clampPct(diskPct), cls: 'sao-c-info' },
    ];
    const healthRows = [
      { label: t('ov.uptime'), value: health ? formatUptime(health.uptimeSeconds) : '—' },
      {
        label: t('ov.latency'),
        value: health?.database.pingMs != null ? `${formatNumber(health.database.pingMs, 0)}ms` : '—',
      },
      { label: t('ov.snapshot'), value: health ? utcStamp(health.timestamp) : '—' },
    ];
    const degraded = health?.status === 'degraded';

    const securityEvents = [...(trail?.events ?? [])]
      .sort(
        (a, b) =>
          SEV_RANK[b.severity] - SEV_RANK[a.severity] ||
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
      )
      .slice(0, 4)
      .map((e) => ({
        tone: SEV_TONE[e.severity],
        title: e.detail || e.action,
        meta: `${e.actor.name || e.actor.email || '—'} · ${e.target.label || e.target.kind}`,
        time: timeAgo(e.timestamp),
        pulse: e.severity === 'elevated',
      }));
    const chainBroken = trail?.stats.verify.valid === false;

    return (
      <>
        {/* ── Top console bar: title + telemetry + controls ── */}
        <section className="sao-topbar">
          <header className="sao-head">
            <div className="sao-head__row">
              <h2 className="sao-title">
                <IconTrendUp className="icon--sm" />
                {t('ov.title')}
              </h2>
              <span className="sao-live">
                <span className="sao-live__dot" />
                {t('ov.live')}
              </span>
            </div>
            <p className="sao-subtitle">{t('ov.subtitle')}</p>
          </header>

          <div className="sao-controls">
            <span className="sao-epoch">
              <IconTerminal className="icon--sm" />
              {epoch}
            </span>
            <div className="sao-filter" role="group" aria-label={t('ov.rangeAria')}>
              {rangeOptions.map((r) => (
                <button
                  key={r}
                  type="button"
                  className={`sao-filter__btn ${range === r ? 'sao-filter__btn--active' : ''}`}
                  onClick={() => setRange(r)}
                >
                  {t(r)}
                </button>
              ))}
            </div>
            <div className="sao-actions">
              <button type="button" className="sao-btn" onClick={refresh}>
                <IconRefresh className="icon--sm" />
                <span>{t('sa.refresh')}</span>
              </button>
              <button
                type="button"
                className="sao-btn"
                onClick={runExport}
                disabled={exporting}
                aria-busy={exporting}
              >
                <IconDownload className="icon--sm" />
                <span>{exporting ? t('ov.exporting') : t('ov.export')}</span>
              </button>
              <button
                type="button"
                className="sao-btn sao-btn--primary"
                aria-haspopup="dialog"
                onClick={() => setBroadcastOpen(true)}
              >
                <IconGlobe className="icon--sm" />
                <span>{t('ov.broadcast')}</span>
              </button>
            </div>
          </div>
        </section>

        {/* ── Stat hero row ── */}
        <section className="sao-stats">
          {stats.map((s) => (
            <div key={s.label} className="sao-stat">
              <div className="sao-stat__top">
                <div className="sao-stat__main">
                  <span className="sao-stat__label">{s.label}</span>
                  <span className="sao-stat__value">
                    {s.value}
                    {s.unit && <span className="sao-stat__unit">{s.unit}</span>}
                  </span>
                </div>
                <span className={`sao-badge sao-badge--${s.badgeTone}`}>
                  {momPct !== null && s.badgeTone === 'danger' ? (
                    <IconTrendDown className="icon--xs" />
                  ) : (
                    <IconTrendUp className="icon--xs" />
                  )}
                  {s.badge}
                </span>
              </div>
              <div className="sao-stat__foot">
                <span className="sao-stat__sub">{s.sub}</span>
                <Sparkline values={trendValues} className={`sao-stat__spark ${s.spark}`} />
              </div>
            </div>
          ))}
        </section>

        {/* ── Main row: growth chart (2/3) + system health (1/3) ── */}
        <section className="sao-main">
          <div className="sao-card sao-col8">
            <div className="sao-card__head">
              <div>
                <h3 className="sao-card__title">{t('ov.growthTitle')}</h3>
                <p className="sao-card__sub">{t('ov.growthSub')}</p>
              </div>
              <div className="sao-toggle">
                <button
                  type="button"
                  className={`sao-toggle__btn ${metric === 'gmv' ? 'sao-toggle__btn--active' : ''}`}
                  onClick={() => setMetric('gmv')}
                >
                  {t('ov.gGmv')}
                </button>
                <button
                  type="button"
                  className={`sao-toggle__btn ${metric === 'tenants' ? 'sao-toggle__btn--active' : ''}`}
                  onClick={() => setMetric('tenants')}
                >
                  {t('ov.gTenants')}
                </button>
              </div>
            </div>
            <div className="sao-chart">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 28, right: 14, bottom: 2, left: 4 }}>
                  <defs>
                    <linearGradient id="saoArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#4fdbc8" stopOpacity={0.32} />
                      <stop offset="85%" stopColor="#3198dc" stopOpacity={0.05} />
                      <stop offset="100%" stopColor="#3198dc" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="saoLine" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#3198dc" />
                      <stop offset="50%" stopColor="#7bd0ff" />
                      <stop offset="100%" stopColor="#4fdbc8" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="#ffffff" strokeOpacity={0.08} strokeDasharray="3 5" />
                  <XAxis
                    dataKey="label"
                    interval="preserveStartEnd"
                    minTickGap={22}
                    tick={{ fill: '#89929b', fontSize: 10 }}
                    tickLine={false}
                    axisLine={{ stroke: 'rgba(255,255,255,0.12)' }}
                  />
                  <YAxis
                    width={46}
                    domain={[0, 'auto']}
                    tick={{ fill: '#89929b', fontSize: 10 }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(value: number) => compact(value)}
                  />
                  <Tooltip
                    cursor={{ stroke: '#4fdbc8', strokeDasharray: '4 4' }}
                    offset={14}
                    allowEscapeViewBox={{ x: false, y: true }}
                    content={({ active, payload }) => {
                      const row = payload?.[0]?.payload as { label: string; value: number } | undefined;
                      if (!active || !row) return null;
                      return (
                        <div className="sao-chart__tip">
                          <strong>{row.label}</strong>
                          <span>
                            {metric === 'tenants'
                              ? `${formatNumber(row.value, 0)} ${t('ov.tenantsUnit')}`
                              : t('ov.growthTooltip')
                                  .replace('{revenue}', formatMoney(row.value, base, currencies))
                                  .replace('{agencies}', formatNumber(report!.agencyCount ?? companies.length, 0))}
                          </span>
                        </div>
                      );
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke="url(#saoLine)"
                    strokeWidth={3}
                    fill="url(#saoArea)"
                    isAnimationActive={!prefersReducedMotion()}
                    animationDuration={900}
                    animationEasing="ease-out"
                    activeDot={{ r: 4.5, fill: '#4fdbc8', stroke: '#dae2fd', strokeWidth: 2 }}
                  />
                  {chartData.length > 0 && (
                    <ReferenceDot
                      x={chartData[chartData.length - 1].label}
                      y={chartData[chartData.length - 1].value}
                      r={4.5}
                      fill="#4fdbc8"
                      stroke="#dae2fd"
                      strokeWidth={2}
                      zIndex={DefaultZIndexes.scatter}
                    />
                  )}
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="sao-card sao-col4">
            <div className="sao-card__head">
              <div>
                <h3 className="sao-card__title">{t('ov.healthTitle')}</h3>
                <p className="sao-card__sub">{t('ov.healthSub')}</p>
              </div>
              <span className={`sao-pill ${degraded ? 'sao-pill--danger' : 'sao-pill--ok'}`}>
                {degraded ? t('ov.degraded') : t('ov.nominal')}
              </span>
            </div>
            <div className="sao-gauges">
              {gauges.map((g) => (
                <div key={g.key} className="sao-gauge">
                  <div className="sao-gauge__ring">
                    <svg viewBox="0 0 36 36" className="sao-gauge__svg" aria-hidden="true">
                      <circle cx="18" cy="18" r="15.9155" fill="none" stroke="var(--color-surface-muted)" strokeWidth="3" />
                      <circle
                        className={g.cls}
                        cx="18"
                        cy="18"
                        r="15.9155"
                        fill="none"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeDasharray={`${g.pct} 100`}
                      />
                    </svg>
                    <span className="sao-gauge__val">{formatNumber(g.pct, 0)}%</span>
                  </div>
                  <span className="sao-gauge__label">{t(g.key)}</span>
                </div>
              ))}
            </div>
            <div className="sao-strip">
              <div className="sao-status">
                <span className="sao-live__dot" />
                {!health ? '…' : degraded ? t('ov.healthDegraded') : t('ov.healthStatus')}
              </div>
              {healthRows.map((row) => (
                <div key={row.label} className="sao-strip__row">
                  <span>{row.label}</span>
                  <span>{row.value}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── Top agencies / subscription mix / needs attention ── */}
        <section className="sao-trio">
          <div className="sao-card">
            <div className="sao-card__head">
              <div>
                <h3 className="sao-card__title">{t('ov.topTitle')}</h3>
                <p className="sao-card__sub">{t('ov.topSub')}</p>
              </div>
              <span className="sao-pill">{t('ov.revenueBadge')}</span>
            </div>
            <div className="sao-rank">
              {top.map((a, i) => (
                <div key={a.companyId ?? a.name} className="sao-rank__item">
                  <div className="sao-rank__row">
                    <span className={`sao-rank__avatar ${rankColors[i % rankColors.length]}`}>
                      {initialsOf(a.name)}
                    </span>
                    <span className="sao-rank__name">{a.name}</span>
                    <span className="sao-rank__val">{formatMoney(a.totalRevenue, base, currencies)}</span>
                  </div>
                  <div className="sao-rank__bar">
                    <span
                      className={`sao-rank__fill ${rankColors[i % rankColors.length]}`}
                      style={{ width: `${Math.max((a.totalRevenue / topMax) * 100, 4)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <Link to="/superadmin/companies" className="sao-link">
              {t('ov.inspectAll').replace('{n}', formatNumber(report!.agencyCount ?? companies.length, 0))}
              <IconArrowRight className="icon--sm" />
            </Link>
          </div>

          <div className="sao-card">
            <div className="sao-card__head">
              <div>
                <h3 className="sao-card__title">{t('ov.mix2Title')}</h3>
                <p className="sao-card__sub">{t('ov.mix2Sub')}</p>
              </div>
              <span className="sao-pill">{t('ov.mix2Badge').replace('{n}', formatNumber(planTotalRaw, 0))}</span>
            </div>
            <div className="sao-donut">
              <div className="sao-donut__ring">
                <svg viewBox="0 0 42 42" className="sao-donut__svg" aria-hidden="true">
                  <circle cx="21" cy="21" r="15.9155" fill="transparent" stroke="var(--color-surface-muted)" strokeWidth="4.5" />
                  {planGroups.map((g, i) => {
                    const pct = (g.count / planTotal) * 100;
                    const offset = -planGroups.slice(0, i).reduce((sum, p) => sum + (p.count / planTotal) * 100, 0);
                    return (
                      <circle
                        key={g.plan}
                        className={donutColors[i % donutColors.length]}
                        cx="21"
                        cy="21"
                        r="15.9155"
                        fill="transparent"
                        strokeWidth="4.8"
                        strokeDasharray={`${pct} ${100 - pct}`}
                        strokeDashoffset={offset}
                      />
                    );
                  })}
                </svg>
                <div className="sao-donut__center">
                  <span className="sao-donut__total">{formatNumber(planTotalRaw, 0)}</span>
                  <span className="sao-donut__cap">{t('ov.accounts')}</span>
                </div>
              </div>
              <div className="sao-donut__legend">
                {planGroups.slice(0, 4).map((g, i) => (
                  <div key={g.plan} className="sao-donut__item">
                    <span className={`sao-dot ${donutColors[i % donutColors.length]}`} />
                    <span className="sao-donut__name">{g.plan}</span>
                    <span className="sao-donut__count">
                      {formatNumber(g.count, 0)}
                      <span className="sao-donut__pct">({formatNumber((g.count / planTotal) * 100, 0)}%)</span>
                    </span>
                  </div>
                ))}
                {noPlanCount > 0 && (
                  <div className="sao-donut__other">{t('ov.noPlan').replace('{n}', formatNumber(noPlanCount, 0))}</div>
                )}
              </div>
            </div>
            <Link to="/superadmin/companies" className="sao-link">
              {t('ov.managePlans')}
              <IconArrowRight className="icon--sm" />
            </Link>
          </div>

          <div className="sao-card">
            <div className="sao-card__head">
              <div>
                <h3 className="sao-card__title">{t('ov.attentionTitle')}</h3>
                <p className="sao-card__sub">{t('ov.attentionSub')}</p>
              </div>
              {flags.length > 0 ? (
                <span className="sao-pill sao-pill--danger">
                  {t('ov.flagged').replace('{n}', formatNumber(flags.length, 0))}
                </span>
              ) : (
                <span className="sao-pill sao-pill--ok">
                  <IconCheckCircle className="icon--xs" />
                </span>
              )}
            </div>
            {flags.length > 0 ? (
              <div className="sao-att">
                {flags.map((f) => (
                  <div key={f.title} className="sao-att__item">
                    <span className={`sao-att__icon sao-att__icon--${f.tone}`}>{f.icon}</span>
                    <div className="sao-att__text">
                      <span className="sao-att__title">{f.title}</span>
                      <span className="sao-att__hint">{f.hint}</span>
                    </div>
                    <Link to="/superadmin/companies" className="sao-att__link">
                      {f.action}
                    </Link>
                  </div>
                ))}
              </div>
            ) : (
              <div className="sao-att__clean">
                <IconCheckCircle className="icon--xl" />
                <span className="sao-att__title">{t('ov.attNone')}</span>
                <span className="sao-att__hint">{t('ov.attNoneHint')}</span>
              </div>
            )}
            <span className="sao-foot-note">
              {t('ov.attFooter')
                .replace('{subscribed}', formatNumber(subscribed.length, 0))
                .replace('{total}', formatNumber(totalCompanies, 0))}
            </span>
          </div>
        </section>

        {/* ── Activity + security audit ── */}
        <section className="sao-bot">
          <div className="sao-card">
            <div className="sao-card__head">
              <div>
                <h3 className="sao-card__title">
                  <IconZap className="icon--sm sao-c-primary" />
                  {t('ov.activityTitle')}
                </h3>
                <p className="sao-card__sub">{t('ov.activitySub')}</p>
              </div>
              <span className="sao-live">
                <span className="sao-live__dot" />
                {t('ov.streamActive')}
              </span>
            </div>
            {feed.length > 0 ? (
              <div className="sao-feed">
                {feed.map((e, i) => (
                  <div key={`${e.ts}-${i}`} className="sao-feed__item">
                    <span className={`sao-dot sao-feed__dot sao-c-${e.tone}`} />
                    <div className="sao-feed__text">
                      <span className="sao-feed__title">{e.title}</span>
                      <span className="sao-feed__meta">{e.meta}</span>
                    </div>
                    <span className="sao-feed__time">{timeAgo(new Date(e.ts).toISOString())}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="sao-foot-note">{t('sa.noDataHint')}</p>
            )}
            <Link to="/superadmin/companies" className="sao-link">
              {t('ov.viewCompanies')}
              <IconArrowRight className="icon--sm" />
            </Link>
          </div>

          <div className="sao-card">
            <div className="sao-card__head">
              <div>
                <h3 className="sao-card__title">
                  <IconShieldLock className="icon--sm sao-c-danger" />
                  {t('ov.secTitle')}
                </h3>
                <p className="sao-card__sub">{t('ov.secSub')}</p>
              </div>
              <span className={`sao-pill ${chainBroken ? 'sao-pill--danger' : 'sao-pill--ok'}`}>
                {chainBroken ? t('ov.secBroken') : t('ov.secBadge')}
              </span>
            </div>
            {securityEvents.length > 0 ? (
              <div className="sao-feed">
                {securityEvents.map((e, i) => (
                  <div key={i} className="sao-feed__item">
                    <span className={`sao-dot sao-feed__dot ${e.tone} ${e.pulse ? 'sao-feed__dot--pulse' : ''}`} />
                    <div className="sao-feed__text">
                      <span className="sao-feed__title">{e.title}</span>
                      <span className={`sao-feed__meta ${e.tone}`}>{e.meta}</span>
                    </div>
                    <span className={`sao-feed__time ${e.tone}`}>{e.time}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="sao-foot-note">{t('ov.secEmpty')}</p>
            )}
            <div className="sao-sec-foot">
              <Link to="/superadmin/audit" className="sao-link">
                {t('ov.secView')}
                <IconArrowRight className="icon--sm" />
              </Link>
              <span className="sao-foot-note">{`HASH: ${shortHash(trail?.stats.root.hash)}`}</span>
            </div>
          </div>
        </section>
      </>
    );
  }

  return (
    <SuperAdminShell>
      <div className="sao-page">{body}</div>
      <BroadcastDialog
        open={broadcastOpen}
        companies={companies}
        onClose={() => setBroadcastOpen(false)}
        onPublish={publishBroadcast}
      />
      {broadcastToast ? (
        <div className="sao-toast" role="status">
          <IconCheckCircle className="icon--sm" />
          <span>{broadcastToast}</span>
        </div>
      ) : null}
      {exportNotice ? (
        <div
          className={`sao-toast sao-toast--${exportNotice.tone}`}
          role={exportNotice.tone === 'error' ? 'alert' : 'status'}
        >
          {exportNotice.tone === 'success' ? (
            <IconCheckCircle className="icon--sm" />
          ) : (
            <IconAlert className="icon--sm" />
          )}
          <span>{exportNotice.text}</span>
        </div>
      ) : null}
    </SuperAdminShell>
  );
}
