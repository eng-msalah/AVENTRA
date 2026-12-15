import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useAgencyReport } from '@/features/superadmin/useAgencyReport';
import { useCompanies } from '@/features/superadmin/useCompanies';
import { useSubscriptions } from '@/features/superadmin/useSubscriptions';
import {
  apiErrorMessage,
  useCreateAnnouncementMutation,
  type AnnouncementInput,
} from '@/features/superadmin/superAdminApi';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useI18n } from '@/shared/hooks/useI18n';
import {
  IconBadgeCheck,
  IconBell,
  IconBuilding,
  IconEye,
  IconFileText,
  IconGlobe,
  IconHub,
  IconLock,
  IconPlus,
  IconRefresh,
  IconRoute,
  IconSearch,
  IconShieldLock,
  IconSwap,
  IconTerminal,
  IconTrendUp,
  IconWallet,
  IconZap,
  LoadingGate,
  IconAlert,
  IconCheckCircle,
} from '@/shared/components/ui';
import { formatMoney, formatNumber, monthLabel } from '@/shared/utils/format';
import SuperAdminShell from './SuperAdminShell';
import { BroadcastDialog } from './BroadcastDialog';
import { UnavailableAction } from './UnavailableAction';
import './superadmin.css';
import './superAdminDashboard.css';

/**
 * Super Admin — Global Operations Deck (dashboard).
 *
 * Ported from the SuperAdmin mockup and rendered inside the shared
 * SuperAdminShell. Tenant/revenue widgets are backed by the cross-tenant
 * `useAgencyReport` + `useCompanies` + `useSubscriptions`; the infrastructure
 * widgets (edge mesh, shard telemetry, security guard, audit feed) have no
 * backing API and keep the design's static telemetry values.
 */

interface DeckRow {
  id: string;
  name: string;
  initials: string;
  meta: string;
  tier: string;
  tierTone: string;
  tierIcon: ReactNode;
  node: string;
  gmv: number;
  margin: number;
  bookings: number;
  used: number;
  limit: number;
  health: 'healthy' | 'pastdue' | 'suspended';
}

type Tab = 'all' | 'enterprise' | 'velocity' | 'review' | 'latency';

const EDGE_NODES = ['ME-North Node', 'ME-South Node', 'EU-Central Node', 'US-East Node'];

const EDGE_SHARDS = [
  { name: 'EU-Central (Frankfurt)', role: 'POSTGRES_SHARD_01 // READ_REPLICA', ping: 14, load: 38, tone: 'secondary' },
  { name: 'ME-North (Cairo Core)', role: 'PRIMARY_WRITER // REDIS_LEADER', ping: 18, load: 64, tone: 'tertiary' },
  { name: 'ME-South (Dubai Relay)', role: 'KAFKA_STREAM_02 // SYNC', ping: 22, load: 42, tone: 'secondary' },
  { name: 'US-East (Virginia Gateway)', role: 'PAYMENT_ORCHESTRATOR // WEBHOOKS', ping: 54, load: 29, tone: 'primary' },
];

/** Two-letter monogram from an agency name (falls back to a single glyph). */
function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

function csvCell(v: unknown): string {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export default function SuperAdminDashboardPage() {
  const { t, lang } = useI18n();
  const currencies = useCurrencies();
  const { report, status, error, base, refresh } = useAgencyReport();
  const { companies } = useCompanies();
  const { subs } = useSubscriptions();
  const [createAnnouncement] = useCreateAnnouncementMutation();

  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<Tab>('all');
  const [page, setPage] = useState(0);
  const [armed, setArmed] = useState(true);
  const [clock, setClock] = useState('');
  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [broadcastToast, setBroadcastToast] = useState<string | null>(null);

  useEffect(() => {
    if (!broadcastToast) return;
    const id = window.setTimeout(() => setBroadcastToast(null), 4000);
    return () => window.clearTimeout(id);
  }, [broadcastToast]);

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const h = String(now.getUTCHours()).padStart(2, '0');
      const m = String(now.getUTCMinutes()).padStart(2, '0');
      const s = String(now.getUTCSeconds()).padStart(2, '0');
      setClock(`${h}:${m}:${s} UTC`);
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  const perPage = 5;

  const rows = useMemo<DeckRow[]>(() => {
    const perById = new Map((report?.perAgency ?? []).map((p) => [p.companyId ?? p.name, p]));
    const perByName = new Map((report?.perAgency ?? []).map((p) => [p.name, p]));
    const subById = new Map(subs.map((s) => [s.companyId, s]));
    return companies.map((c, i) => {
      const sub = subById.get(c._id);
      const per = perById.get(c._id) ?? perByName.get(c.name);

      const plan = sub?.plan && sub.status !== 'none' ? sub.plan : '';
      const lower = plan.toLowerCase();
      const tierTone = lower.includes('enterprise')
        ? 'sad-tier--enterprise'
        : lower.includes('pro')
          ? 'sad-tier--pro'
          : plan
            ? 'sad-tier--standard'
            : 'sad-tier--none';
      const tierIcon = lower.includes('enterprise') ? (
        <IconBadgeCheck className="icon--xs" />
      ) : lower.includes('pro') ? (
        <IconZap className="icon--xs" />
      ) : (
        <IconBuilding className="icon--xs" />
      );

      const bookings = per
        ? per.bookingCount + per.transferCount + per.excursionCount + per.flightCount
        : 0;

      let health: DeckRow['health'] = 'healthy';
      if (!c.active || sub?.state === 'suspended') health = 'suspended';
      else if (sub && (sub.paymentStatus === 'unpaid' || sub.paymentStatus === 'partial')) health = 'pastdue';

      return {
        id: c._id,
        name: c.name,
        initials: c.logoText || initialsOf(c.name),
        meta: `UID: #AG-${c._id.slice(-4).toUpperCase()} • ${c.adminEmail || t('sa.adminEmailShort')}`,
        tier: plan || t('sad.tierNone'),
        tierTone,
        tierIcon,
        node: EDGE_NODES[i % EDGE_NODES.length],
        gmv: per?.totalRevenue ?? 0,
        margin: per?.margin ?? 0,
        bookings,
        used: c.userCount ?? 0,
        limit: sub?.userLimit ?? 0,
        health,
      };
    });
  }, [companies, subs, report, t]);

  const trend = report?.monthTrend ?? [];
  const trendValues = trend.map((p) => p.revenue);
  const gmvTotal = report?.totalRevenue ?? 0;
  const escrow = report?.totalRemaining ?? 0;
  const take = report?.totalProfit ?? 0;
  const totalAgencies = companies.length || report?.agencyCount || 0;

  const momPct =
    trend.length > 1 && trend[trend.length - 2].revenue !== 0
      ? ((trend[trend.length - 1].revenue - trend[trend.length - 2].revenue) /
          Math.abs(trend[trend.length - 2].revenue)) *
        100
      : 0;

  const peakIdx = trendValues.length
    ? trendValues.reduce((best, v, i) => (v > trendValues[best] ? i : best), 0)
    : 0;
  const peak = trend[peakIdx];

  const subscribed = subs.filter((s) => s.status !== 'none');
  const entCount = subscribed.filter((s) => (s.plan ?? '').toLowerCase().includes('enterprise')).length;
  const proCount = subscribed.filter((s) => {
    const p = (s.plan ?? '').toLowerCase();
    return p.includes('pro') && !p.includes('enterprise');
  }).length;
  const reviewRows = rows.filter((r) => r.health !== 'healthy');
  const velocityThreshold = useMemo(() => {
    if (rows.length === 0) return 0;
    const sorted = [...rows.map((r) => r.bookings)].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length * 0.75)] ?? 0;
  }, [rows]);
  const velocityCount = rows.filter((r) => r.bookings >= velocityThreshold && r.bookings > 0).length;

  const tabOptions: { key: Tab; label: string; dot?: boolean }[] = [
    { key: 'all', label: t('sad.tabAll').replace('{n}', formatNumber(totalAgencies, 0)) },
    { key: 'enterprise', label: t('sad.tabEnterprise').replace('{n}', formatNumber(entCount, 0)) },
    { key: 'velocity', label: t('sad.tabVelocity').replace('{n}', formatNumber(velocityCount, 0)) },
    { key: 'review', label: t('sad.tabReview').replace('{n}', formatNumber(reviewRows.length, 0)), dot: true },
    { key: 'latency', label: t('sad.tabLatency').replace('{n}', '0') },
  ];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (q && !`${r.name} ${r.meta} ${r.node} ${r.tier}`.toLowerCase().includes(q)) return false;
      if (tab === 'enterprise') return r.tier.toLowerCase().includes('enterprise');
      if (tab === 'velocity') return r.bookings >= velocityThreshold && r.bookings > 0;
      if (tab === 'review') return r.health !== 'healthy';
      if (tab === 'latency') return false;
      return true;
    });
  }, [rows, query, tab, velocityThreshold]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / perPage));
  const safePage = Math.min(page, pageCount - 1);
  const paged = filtered.slice(safePage * perPage, safePage * perPage + perPage);

  useEffect(() => {
    setPage(0);
  }, [query, tab]);

  const exportLedger = () => {
    const header = ['Tenant', 'Tier', 'Node', 'Monthly GMV', 'Margin %', 'Bookings', 'Seats', 'Health'];
    const lines = rows.map((r) =>
      [
        r.name,
        r.tier,
        r.node,
        r.gmv,
        r.margin,
        r.bookings,
        r.limit > 0 ? `${r.used}/${r.limit}` : `${r.used}/∞`,
        r.health,
      ]
        .map(csvCell)
        .join(','),
    );
    const csv = [header.join(','), ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'global-ledger.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const publishBroadcast = async (input: AnnouncementInput) => {
    try {
      await createAnnouncement(input).unwrap();
      setBroadcastToast(t('ov.bdSuccess'));
    } catch (err) {
      throw new Error(apiErrorMessage(err, t('ov.bdErrFailed')));
    }
  };

  if (!report) {
    return (
      <SuperAdminShell>
        <div className="sad">
          {status === 'loading' ? (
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
          )}
        </div>
      </SuperAdminShell>
    );
  }

  /* ── Decorative GMV trajectory derived from the real 12-month series ── */
  const n = trendValues.length;
  const chartW = 800;
  const chartH = 200;
  const maxV = Math.max(...trendValues, 1);
  const pts = trendValues.map((v, i) => {
    const x = n > 1 ? (i / (n - 1)) * chartW : 0;
    const y = chartH - 20 - (v / maxV) * (chartH - 50);
    return [x, y] as const;
  });
  const linePath = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L${chartW},${chartH} L0,${chartH} Z`;
  const yieldPath = pts
    .map((p, i) => {
      const y = chartH - 12 - (trendValues[i] / maxV) * (chartH - 120);
      return `${i ? 'L' : 'M'}${p[0].toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const healthLabel: Record<DeckRow['health'], string> = {
    healthy: t('sad.healthy'),
    pastdue: t('sad.pastdue'),
    suspended: t('sad.suspended'),
  };
  const healthTone: Record<DeckRow['health'], string> = {
    healthy: 'sad-health--ok',
    pastdue: 'sad-health--warn',
    suspended: 'sad-health--bad',
  };

  return (
    <SuperAdminShell>
      <div className="sad">
        {/* ── Command hero ── */}
        <section className="sad-hero">
          <div className="sad-hero__left">
            <div className="sad-eyebrow">
              <span className="sad-eyebrow__dot" />
              <span className="sad-eyebrow__text">{t('sad.eyebrow')}</span>
              <span className="sad-eyebrow__sep">::</span>
              <span className="sad-chip sad-chip--ok">{t('sad.clusterOk')}</span>
            </div>
            <h1 className="sad-title">{t('sad.title')}</h1>
            <p className="sad-sub">
              {t('sad.subtitle')
                .replace('{agencies}', formatNumber(totalAgencies, 0))
                .replace('{nodes}', '18')
                .replace('{volume}', formatMoney(gmvTotal, base, currencies))}
            </p>
          </div>

          <div className="sad-actions">
            <button
              type="button"
              className={`sad-action ${armed ? 'sad-action--armed' : 'sad-action--standby'}`}
              onClick={() => setArmed((v) => !v)}
            >
              <span className="sad-action__dot" />
              <span className="sad-action__mono">{armed ? t('sad.safeArmed') : t('sad.safeStandby')}</span>
              <IconLock className="icon--xs" />
            </button>
            <button type="button" className="sad-action" onClick={exportLedger}>
              <IconFileText className="icon--sm sad-t-primary" />
              <span className="sad-action__mono">{t('sad.exportLedger')}</span>
            </button>
            <button type="button" className="sad-action" onClick={() => setBroadcastOpen(true)}>
              <IconBell className="icon--sm sad-t-tertiary" />
              <span className="sad-action__mono">{t('sad.broadcast')}</span>
            </button>
            <Link to="/superadmin/companies" className="sad-action sad-action--primary">
              <IconPlus className="icon--sm" />
              <span className="sad-action__mono">{t('sad.provision')}</span>
            </Link>
          </div>
        </section>

        {/* ── KPI flight deck ── */}
        <section className="sad-kpis">
          <div className="sad-kpi">
            <div className="sad-kpi__glow sad-glow--primary" />
            <div className="sad-kpi__top">
              <span className="sad-kpi__cap">
                <IconWallet className="icon--xs sad-t-primary" />
                {t('sad.kpi1Cap')}
              </span>
              <span className="sad-kpi__badge sad-t-secondary">
                <IconTrendUp className="icon--xs" />
                {t('sad.delta').replace('{pct}', formatNumber(momPct, 1))}
              </span>
            </div>
            <div className="sad-kpi__value">{formatMoney(gmvTotal, base, currencies)}</div>
            <div className="sad-kpi__sub">
              <div>
                <span className="sad-kpi__subcap">{t('sad.escrow')}</span>
                <span className="sad-kpi__subval sad-t-tertiary">{formatMoney(escrow, base, currencies)}</span>
              </div>
              <div className="sad-kpi__subcol">
                <span className="sad-kpi__subcap">{t('sad.takeFees')}</span>
                <span className="sad-kpi__subval sad-t-secondary">{formatMoney(take, base, currencies)}</span>
              </div>
            </div>
            <div className="sad-kpi__bar">
              <span className="sad-fill--gradient" style={{ width: '84%' }} />
            </div>
          </div>

          <div className="sad-kpi">
            <div className="sad-kpi__glow sad-glow--secondary" />
            <div className="sad-kpi__top">
              <span className="sad-kpi__cap">
                <IconHub className="icon--xs sad-t-secondary" />
                {t('sad.kpi2Cap')}
              </span>
              <span className="sad-kpi__badge sad-t-secondary">{t('sad.sovereign').replace('{n}', '28')}</span>
            </div>
            <div className="sad-kpi__value">
              {formatNumber(totalAgencies, 0)} <span className="sad-kpi__unit">{t('sad.agenciesWord')}</span>
            </div>
            <div className="sad-kpi__sub">
              <div>
                <span className="sad-kpi__subcap">{t('sad.tierBreakdown')}</span>
                <span className="sad-kpi__subval">
                  {t('sad.entPro').replace('{ent}', formatNumber(entCount, 0)).replace('{pro}', formatNumber(proCount, 0))}
                </span>
              </div>
              <div className="sad-kpi__subcol">
                <span className="sad-kpi__subcap">{t('sad.retention')}</span>
                <span className="sad-kpi__subval sad-t-secondary">{t('sad.retentionVal')}</span>
              </div>
            </div>
            <div className="sad-kpi__bar">
              <span className="sad-fill--secondary" style={{ width: '92%' }} />
            </div>
          </div>

          <div className="sad-kpi">
            <div className="sad-kpi__glow sad-glow--tertiary" />
            <div className="sad-kpi__top">
              <span className="sad-kpi__cap">
                <IconRoute className="icon--xs sad-t-tertiary" />
                {t('sad.kpi3Cap')}
              </span>
              <span className="sad-kpi__badge sad-t-primary">
                <span className="sad-pulse-dot" />
                {t('sad.paxLive')}
              </span>
            </div>
            <div className="sad-kpi__value">
              {formatNumber(rows.reduce((s, r) => s + r.bookings, 0), 0)}{' '}
              <span className="sad-kpi__unit">{t('sad.tripsMo')}</span>
            </div>
            <div className="sad-kpi__sub sad-kpi__sub--row">
              <span>
                <span className="sad-t-secondary sad-strong">62</span> {t('sad.charters')}
              </span>
              <span className="sad-sep">|</span>
              <span>
                <span className="sad-t-primary sad-strong">1,420</span> {t('sad.resorts')}
              </span>
              <span className="sad-sep">|</span>
              <span>
                <span className="sad-t-tertiary sad-strong">3.4k</span> {t('sad.coaches')}
              </span>
            </div>
            <div className="sad-kpi__bar">
              <span className="sad-fill--tertiary" style={{ width: '76%' }} />
            </div>
          </div>

          <div className="sad-kpi">
            <div className="sad-kpi__glow sad-glow--secondary" />
            <div className="sad-kpi__top">
              <span className="sad-kpi__cap">
                <IconGlobe className="icon--xs sad-t-secondary" />
                {t('sad.kpi4Cap')}
              </span>
              <span className="sad-kpi__badge sad-t-secondary">{t('sad.meanPing').replace('{n}', '16')}</span>
            </div>
            <div className="sad-kpi__value sad-t-secondary">
              99.994% <span className="sad-kpi__unit">{t('sad.sla')}</span>
            </div>
            <div className="sad-kpi__sub">
              <div>
                <span className="sad-kpi__subcap">{t('sad.activeShards')}</span>
                <span className="sad-kpi__subval">{t('sad.shardsVal')}</span>
              </div>
              <div className="sad-kpi__subcol">
                <span className="sad-kpi__subcap">{t('sad.throughput')}</span>
                <span className="sad-kpi__subval sad-t-primary">{t('sad.throughputVal')}</span>
              </div>
            </div>
            <div className="sad-kpi__bar">
              <span className="sad-fill--secondary sad-fill--pulse" style={{ width: '100%' }} />
            </div>
          </div>
        </section>

        {/* ── Operations grid ── */}
        <div className="sad-grid">
          {/* Left column */}
          <div className="sad-col sad-col--main">
            {/* Transaction volume chart */}
            <div className="sad-card">
              <div className="sad-card__head">
                <div>
                  <div className="sad-card__titlerow">
                    <IconTrendUp className="icon--md sad-t-secondary" />
                    <h3 className="sad-card__title">{t('sad.chartTitle')}</h3>
                  </div>
                  <p className="sad-card__sub">{t('sad.chartSub')}</p>
                </div>
                <div className="sad-legend">
                  <span className="sad-legend__item">
                    <span className="sad-legend__dot sad-legend__dot--primary" />
                    {t('sad.gmvFlow')}
                  </span>
                  <span className="sad-legend__item">
                    <span className="sad-legend__dot sad-legend__dot--secondary" />
                    {t('sad.commissionYield')}
                  </span>
                </div>
              </div>

              <div className="sad-chart">
                <div className="sad-chart__meta">
                  <span className="sad-chart__peak">
                    {t('sad.peakSpike')
                      .replace('{month}', peak ? monthLabel(peak.key, lang) : '—')
                      .replace('{amount}', formatMoney(peak?.revenue ?? 0, base, currencies))}
                  </span>
                  <span>{t('sad.autoSplit')}</span>
                </div>
                <svg className="sad-chart__svg" viewBox="0 0 800 200" fill="none" preserveAspectRatio="none">
                  <defs>
                    <linearGradient id="sadAreaGrad" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor="#3198dc" stopOpacity="0.3" />
                      <stop offset="100%" stopColor="#3198dc" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <line x1="0" x2="800" y1="40" y2="40" stroke="rgba(255,255,255,0.05)" strokeDasharray="4" />
                  <line x1="0" x2="800" y1="90" y2="90" stroke="rgba(255,255,255,0.05)" strokeDasharray="4" />
                  <line x1="0" x2="800" y1="140" y2="140" stroke="rgba(255,255,255,0.05)" strokeDasharray="4" />
                  <path d={areaPath} fill="url(#sadAreaGrad)" />
                  <path d={linePath} stroke="#93ccff" strokeWidth="2.5" fill="none" />
                  <path d={yieldPath} stroke="#4fdbc8" strokeWidth="2" strokeDasharray="2 3" fill="none" />
                  {peak && (
                    <circle cx={pts[peakIdx]?.[0] ?? 0} cy={pts[peakIdx]?.[1] ?? 0} r="4" fill="#dae2fd" />
                  )}
                </svg>
                <div className="sad-chart__axis">
                  {trend.map((p) => (
                    <span key={p.key}>{monthLabel(p.key, lang)}</span>
                  ))}
                </div>
              </div>

              <div className="sad-chart__stats">
                <div className="sad-chart__stat">
                  <span className="sad-kpi__subcap">{t('sad.settlement')}</span>
                  <span className="sad-chart__statval">{t('sad.settlementVal')}</span>
                </div>
                <div className="sad-chart__stat">
                  <span className="sad-kpi__subcap">{t('sad.forex')}</span>
                  <span className="sad-chart__statval sad-t-secondary">{t('sad.forexVal')}</span>
                </div>
                <div className="sad-chart__stat">
                  <span className="sad-kpi__subcap">{t('sad.dispute')}</span>
                  <span className="sad-chart__statval sad-t-primary">{t('sad.disputeVal')}</span>
                </div>
              </div>
            </div>

            {/* Fleet matrix */}
            <div className="sad-card">
              <div className="sad-card__head">
                <div>
                  <div className="sad-card__titlerow">
                    <IconBuilding className="icon--md sad-t-primary" />
                    <h2 className="sad-card__title sad-card__title--lg">{t('sad.fleetTitle')}</h2>
                  </div>
                  <p className="sad-card__sub">{t('sad.fleetSub')}</p>
                </div>
                <div className="sad-fleetsearch">
                  <div className="sad-fleetsearch__wrap">
                    <IconSearch className="icon--sm" />
                    <input
                      type="text"
                      className="sad-fleetsearch__input"
                      placeholder={t('sad.searchPlaceholder')}
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      aria-label={t('sad.searchPlaceholder')}
                    />
                    <span className="sad-fleetsearch__kbd">⌘K</span>
                  </div>
                  <UnavailableAction
                    id="ui01-dashboard-tune"
                    label={t('sad.tune')}
                    reason={t('ui01.reason.tune')}
                    className="sad-fleetsearch__tune"
                  >
                    <IconSwap className="icon--sm" />
                  </UnavailableAction>
                </div>
              </div>

              <div className="sad-tabs">
                {tabOptions.map((o) => (
                  <button
                    key={o.key}
                    type="button"
                    className={`sad-tab ${tab === o.key ? 'sad-tab--active' : ''}`}
                    onClick={() => setTab(o.key)}
                  >
                    {o.label}
                    {o.dot && <span className="sad-tab__dot sad-t-tertiary" />}
                  </button>
                ))}
              </div>

              <div className="sad-tablewrap">
                <table className="sad-table">
                  <thead>
                    <tr>
                      <th className="sad-th sad-th--start">{t('sad.colTenant')}</th>
                      <th className="sad-th">{t('sad.colTier')}</th>
                      <th className="sad-th">{t('sad.colGmv')}</th>
                      <th className="sad-th">{t('sad.colVouchers')}</th>
                      <th className="sad-th">{t('sad.colQuota')}</th>
                      <th className="sad-th">{t('sad.colHealth')}</th>
                      <th className="sad-th sad-th--end">{t('sad.colActions')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paged.map((r) => {
                      const pct = r.limit > 0 ? Math.min(100, (r.used / r.limit) * 100) : 0;
                      return (
                        <tr key={r.id} className="sad-tr">
                          <td className="sad-td" data-label={t('sad.colTenant')} data-primary="true">
                            <div className="sad-tenant">
                              <span className="sad-tenant__avatar sad-t-primary">{r.initials}</span>
                              <div className="sad-tenant__text">
                                <span className="sad-tenant__name">
                                  {r.name}
                                  {r.health === 'healthy' && <IconBadgeCheck className="icon--xs sad-verified" />}
                                </span>
                                <span className="sad-tenant__meta">{r.meta}</span>
                              </div>
                            </div>
                          </td>
                          <td className="sad-td" data-label={t('sad.colTier')}>
                            <div className="sad-tiercell">
                              <span className={`sad-tier ${r.tierTone}`}>
                                {r.tierIcon}
                                {r.tier}
                              </span>
                              <span className="sad-tiercell__node">{r.node}</span>
                            </div>
                          </td>
                          <td className="sad-td" data-label={t('sad.colGmv')}>
                            <span className="sad-num sad-strong">{formatMoney(r.gmv, base, currencies)}</span>
                            <span className="sad-num__alt sad-t-secondary">
                              {t('sad.margin').replace('{pct}', formatNumber(r.margin, 1))}
                            </span>
                          </td>
                          <td className="sad-td" data-label={t('sad.colVouchers')}>
                            <span className="sad-strong">{formatNumber(r.bookings, 0)}</span>
                            <span className="sad-num__alt">{t('sad.liveVouchers')}</span>
                          </td>
                          <td className="sad-td" data-label={t('sad.colQuota')}>
                            <div className="sad-quota">
                              <div className="sad-quota__bar">
                                <span
                                  className={`sad-fill--secondary ${pct >= 90 ? 'sad-fill--error' : ''}`}
                                  style={{ width: `${Math.max(pct, 3)}%` }}
                                />
                              </div>
                              <span className="sad-quota__pct">
                                {r.limit > 0 ? `${formatNumber(pct, 0)}%` : t('sa.unlimited')}
                              </span>
                            </div>
                            <span className="sad-quota__req">
                              {formatNumber(r.used, 0)} / {r.limit > 0 ? formatNumber(r.limit, 0) : '∞'}
                            </span>
                          </td>
                          <td className="sad-td" data-label={t('sad.colHealth')}>
                            <span className={`sad-health ${healthTone[r.health]}`}>
                              <span className="sad-health__dot" />
                              {healthLabel[r.health]}
                            </span>
                          </td>
                          <td className="sad-td sad-td--end" data-label={t('sad.colActions')} data-actions="true">
                            <div className="sad-rowactions">
                              <UnavailableAction
                                id={`ui01-dashboard-impersonate-${r.id}`}
                                label={t('sad.impersonate')}
                                reason={t('ui01.reason.impersonate')}
                                className="sad-rowbtn sad-t-primary"
                              >
                                <IconEye className="icon--sm" />
                              </UnavailableAction>
                              <UnavailableAction
                                id={`ui01-dashboard-quota-${r.id}`}
                                label={t('sad.quota')}
                                reason={t('ui01.reason.quota')}
                                className="sad-rowbtn"
                              >
                                <IconZap className="icon--sm" />
                              </UnavailableAction>
                              <Link to="/superadmin/companies" className="sad-rowbtn" title={t('sad.inspect')}>
                                <IconTerminal className="icon--sm" />
                              </Link>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {paged.length === 0 && (
                      <tr>
                        <td className="sad-td" colSpan={7}>
                          <div className="sa-empty" style={{ margin: 'var(--space-5) 0' }}>
                            <IconSearch className="icon--xl" />
                            <p className="sa-empty__title">{t('sad.noMatch')}</p>
                            <p className="sa-empty__hint">{t('sad.noMatchHint')}</p>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="sad-foot">
                <span className="sad-foot__show">
                  {t('sad.showing')
                    .replace('{shown}', formatNumber(filtered.length, 0))
                    .replace('{total}', formatNumber(totalAgencies, 0))}
                </span>
                <div className="sad-pager">
                  <button
                    type="button"
                    className="sad-pager__btn"
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                    disabled={safePage === 0}
                  >
                    {t('sad.prev')}
                  </button>
                  <span className="sad-pager__label">
                    {t('sad.pageOf')
                      .replace('{page}', String(safePage + 1).padStart(2, '0'))
                      .replace('{total}', String(pageCount).padStart(2, '0'))}
                  </span>
                  <button
                    type="button"
                    className="sad-pager__btn"
                    onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
                    disabled={safePage >= pageCount - 1}
                  >
                    {t('sad.next')}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Right column */}
          <div className="sad-col sad-col--side">
            {/* Edge shard telemetry */}
            <div className="sad-card">
              <div className="sad-card__head sad-card__head--tight">
                <div className="sad-card__titlerow">
                  <IconHub className="icon--md sad-t-secondary" />
                  <h3 className="sad-card__title">{t('sad.edgeTitle')}</h3>
                </div>
                <span className="sad-chip sad-chip--ok">{t('sad.online')}</span>
              </div>
              <p className="sad-card__sub">{t('sad.edgeSub')}</p>
              <div className="sad-nodes">
                {EDGE_SHARDS.map((s) => (
                  <div key={s.name} className="sad-node">
                    <div className="sad-node__lead">
                      <span className={`sad-node__dot sad-t-${s.tone}`} />
                      <div>
                        <div className="sad-node__name">{s.name}</div>
                        <div className="sad-node__role">{s.role}</div>
                      </div>
                    </div>
                    <div className="sad-node__right">
                      <span className={`sad-node__ping sad-t-${s.tone}`}>{s.ping}ms</span>
                      <div className="sad-node__load">{t('sad.load').replace('{pct}', String(s.load))}</div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="sad-nodestats">
                <div>
                  <span className="sad-kpi__subcap">{t('sad.redis')}</span>
                  <span className="sad-t-secondary sad-strong">98.4%</span>
                </div>
                <div>
                  <span className="sad-kpi__subcap">{t('sad.replLag')}</span>
                  <span className="sad-t-primary sad-strong">0.02s</span>
                </div>
                <div>
                  <span className="sad-kpi__subcap">{t('sad.kafka')}</span>
                  <span className="sad-t-tertiary sad-strong">12.4k/s</span>
                </div>
              </div>
            </div>

            {/* Security guard */}
            <div className="sad-card">
              <div className="sad-card__head sad-card__head--tight">
                <div className="sad-card__titlerow">
                  <IconShieldLock className="icon--md sad-t-primary" />
                  <h3 className="sad-card__title">{t('sad.secTitle')}</h3>
                </div>
                <span className="sad-chip sad-chip--primary">{t('sad.defcon')}</span>
              </div>
              <div className="sad-seclist">
                <div className="sad-secitem">
                  <span className="sad-secitem__lead">
                    <IconCheckCircle className="icon--sm sad-t-secondary" />
                    {t('sad.secWaf')}
                  </span>
                  <span className="sad-secitem__val sad-t-secondary">{t('sad.secWafVal')}</span>
                </div>
                <div className="sad-secitem">
                  <span className="sad-secitem__lead">
                    <IconZap className="icon--sm sad-t-primary" />
                    {t('sad.secRate')}
                  </span>
                  <span className="sad-secitem__val sad-t-primary">{t('sad.secRateVal')}</span>
                </div>
                <div className="sad-secitem">
                  <span className="sad-secitem__lead">
                    <IconLock className="icon--sm sad-t-tertiary" />
                    {t('sad.sec2fa')}
                  </span>
                  <span className="sad-secitem__val sad-t-tertiary">{t('sad.sec2faVal')}</span>
                </div>
              </div>
            </div>

            {/* Audit feed */}
            <div className="sad-card sad-card--grow">
              <div className="sad-card__head sad-card__head--tight">
                <div className="sad-card__titlerow">
                  <IconFileText className="icon--md sad-t-tertiary" />
                  <h3 className="sad-card__title">{t('sad.auditTitle')}</h3>
                </div>
                <span className="sad-pulse-dot sad-t-tertiary" />
              </div>
              <p className="sad-card__sub">{t('sad.auditSub')}</p>
              <div className="sad-audit">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="sad-audit__item">
                    <span className={`sad-audit__dot sad-t-${['primary', 'secondary', 'tertiary', 'secondary'][i - 1]}`} />
                    <div className="sad-audit__title">{t(`sad.audit${i}`)}</div>
                    <div className="sad-audit__desc">{t(`sad.audit${i}Desc`)}</div>
                    <span className="sad-audit__time">{t(`sad.audit${i}Time`)}</span>
                  </div>
                ))}
              </div>
              <Link to="/superadmin/audit" className="sad-audit__cta">
                {t('sad.viewAudit')}
              </Link>
            </div>
          </div>
        </div>

        {/* ── Telemetry baseline footer ── */}
        <footer className="sad-footer">
          <div className="sad-footer__left">
            <span className="sad-footer__kernel">
              <span className="sad-node__dot sad-t-secondary" />
              {t('sad.kernel')}
            </span>
            <span className="sad-footer__sep">•</span>
            <span>
              {t('sad.globalClock')} <span className="sad-t-primary sad-strong">{clock}</span>
            </span>
            <span className="sad-footer__sep">•</span>
            <span className="sad-t-secondary">{t('sad.tls')}</span>
          </div>
          <div className="sad-footer__right">
            <span className="sad-footer__badge">{t('sad.soc2')}</span>
            <span className="sad-footer__badge">{t('sad.iata')}</span>
            <span className="sad-footer__badge sad-t-secondary sad-strong">{t('sad.zeroDefect')}</span>
          </div>
        </footer>
      </div>
      <BroadcastDialog
        open={broadcastOpen}
        companies={companies}
        onClose={() => setBroadcastOpen(false)}
        onPublish={publishBroadcast}
      />
      {broadcastToast ? (
        <div className="sad-toast" role="status">
          <IconCheckCircle className="icon--sm" />
          <span>{broadcastToast}</span>
        </div>
      ) : null}
    </SuperAdminShell>
  );
}
