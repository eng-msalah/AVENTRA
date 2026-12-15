import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { updateCompany } from '@/features/superadmin/superAdminRequests';
import { useCompanies } from '@/features/superadmin/useCompanies';
import { useSubscriptions } from '@/features/superadmin/useSubscriptions';
import { useAgencyReport } from '@/features/superadmin/useAgencyReport';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useI18n } from '@/shared/hooks/useI18n';
import {
  IconBadgeCheck,
  IconBriefcase,
  IconBuilding,
  IconCancel,
  IconCheck,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconClock,
  IconClose,
  IconDashboard,
  IconDots,
  IconDownload,
  IconEye,
  IconFileText,
  IconFilter,
  IconGlobe,
  IconLink,
  IconLock,
  IconPlus,
  IconRefresh,
  IconRevenue,
  IconRosette,
  IconSearch,
  IconSettings,
  IconShield,
  IconSwap,
  IconTrendUp,
  IconZap,
  LoadingGate,
} from '@/shared/components/ui';
import { formatMoney, formatNumber, monthLabel } from '@/shared/utils/format';
import SuperAdminShell from './SuperAdminShell';
import { UnavailableAction } from './UnavailableAction';
import './superadmin.css';
import './superAdminAgencies.css';

/**
 * Super Admin — Agencies (fleet registry).
 *
 * Rendered inside the shared SuperAdminShell (the same sidebar + header
 * chrome as the Platform Overview and the Global Operations Deck). Real
 * platform data is joined across `useCompanies`, `useSubscriptions` and the
 * cross-tenant `useAgencyReport`; the infrastructure-only analytics widgets
 * (API gateway volume, trial/ARPU/uptime) keep the design's static
 * placeholders. Export Selected (CSV) and Suspend Selected are wired to real
 * actions; the remaining dock controls are inert visual placeholders.
 */

type StatusKind = 'active' | 'pastdue' | 'noplan' | 'expired' | 'suspended';
type ViewMode = 'analytics' | 'table' | 'grid';

interface AgencyRowData {
  companyId: string;
  name: string;
  initials: string;
  meta: string;
  planLabel: string;
  planTone: string;
  planIcon: ReactNode;
  status: StatusKind;
  used: number;
  limit: number;
  bookings: number;
  revenue: number;
  currency: string;
  price: number | null;
  updatedAt?: string;
}

/** Two-letter monogram from an agency name (falls back to a single glyph). */
function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

/** Relative "now / 24m / 3h / 2d" from an ISO timestamp. */
function timeAgo(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  if (!isFinite(ms)) return '';
  const m = Math.floor(ms / 60_000);
  if (m < 1) return 'now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

/** Escape a value for CSV output. */
function csvCell(v: unknown): string {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export default function SuperAdminAgenciesPage() {
  const { t } = useI18n();
  const currencies = useCurrencies();
  const { companies, reload: reloadCompanies } = useCompanies();
  const { subs } = useSubscriptions();
  const { report, status: reportStatus, error, base, refresh } = useAgencyReport();

  const [searchParams] = useSearchParams();
  const queryParam = searchParams.get('q') ?? '';
  const [view, setView] = useState<ViewMode>('analytics');
  const [query, setQuery] = useState(queryParam);
  const [planFilter, setPlanFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('volume');
  const [page, setPage] = useState(0);
  const [perPage, setPerPage] = useState(10);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const headCbRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setQuery(queryParam);
  }, [queryParam]);

  /* ── Derived rows (companies joined with subscription + report) ── */
  const rows = useMemo<AgencyRowData[]>(() => {
    const perById = new Map((report?.perAgency ?? []).map((p) => [p.companyId ?? p.name, p]));
    const perByName = new Map((report?.perAgency ?? []).map((p) => [p.name, p]));
    const subById = new Map(subs.map((s) => [s.companyId, s]));
    return companies.map((c) => {
      const sub = subById.get(c._id);
      const per = perById.get(c._id) ?? perByName.get(c.name);

      let status: StatusKind = 'active';
      if (!c.active || sub?.state === 'suspended' || sub?.status === 'suspended') status = 'suspended';
      else if (!sub || sub.status === 'none') status = 'noplan';
      else if (sub.status === 'expired') status = 'expired';
      else if (sub.paymentStatus === 'unpaid' || sub.paymentStatus === 'partial') status = 'pastdue';

      const plan = sub?.plan && sub.status !== 'none' ? sub.plan : '';
      const lower = plan.toLowerCase();
      const planTone = lower.includes('enterprise')
        ? 'saa-badge--plan-tier'
        : lower.includes('starter')
          ? 'saa-badge--plan-starter'
          : plan
            ? 'saa-badge--plan'
            : 'saa-badge--plan-outline';
      const planIcon = lower.includes('enterprise') ? (
        <IconRosette className="icon--xs" />
      ) : lower.includes('professional') ? (
        <IconBriefcase className="icon--xs" />
      ) : lower.includes('starter') ? (
        <IconZap className="icon--xs" />
      ) : (
        <IconBadgeCheck className="icon--xs" />
      );

      const bookings = per
        ? per.bookingCount + per.transferCount + per.excursionCount + per.flightCount
        : 0;

      const hash = c._id.slice(-4).toUpperCase();
      const meta = `${c.adminEmail || t('sa.adminEmailShort')} · #AG-${hash}`;

      return {
        companyId: c._id,
        name: c.name,
        initials: c.logoText || initialsOf(c.name),
        meta,
        planLabel: plan || t('saa.stNoPlan'),
        planTone,
        planIcon,
        status,
        used: c.userCount ?? 0,
        limit: sub?.userLimit ?? 0,
        bookings,
        revenue: per?.totalRevenue ?? 0,
        currency: sub?.currency || base,
        price: sub?.price ?? null,
        updatedAt: c.updatedAt || c.createdAt,
      };
    });
  }, [companies, subs, report, base, t]);

  const statusMeta: Record<StatusKind, { key: string; cls: string; ping: boolean }> = {
    active: { key: 'saa.stActive', cls: 'saa-badge--active', ping: true },
    pastdue: { key: 'saa.stPastDue', cls: 'saa-badge--pastdue', ping: false },
    noplan: { key: 'saa.stNoPlan', cls: 'saa-badge--noplan', ping: false },
    expired: { key: 'saa.stExpired', cls: 'saa-badge--expired', ping: false },
    suspended: { key: 'saa.stSuspended', cls: 'saa-badge--suspended', ping: false },
  };

  /* ── Aggregates for the summary strip + analytics ── */
  const totalCompanies = companies.length || report?.agencyCount || 0;
  const activeCompanies = companies.filter((c) => c.active).length;
  const subscribed = subs.filter((s) => s.status !== 'none');
  const activeSubs = subs.filter((s) => s.status === 'active');
  const pastDueCount = subs.filter(
    (s) => s.paymentStatus === 'unpaid' || s.paymentStatus === 'partial',
  ).length;
  const suspendedCount = companies.filter(
    (c) => !c.active || subs.find((s) => s.companyId === c._id)?.state === 'suspended',
  ).length;
  const contractValue = activeSubs.reduce((sum, s) => sum + (s.price ?? 0), 0);
  const activeRatio = totalCompanies > 0 ? activeCompanies / totalCompanies : 0;
  const mrrsPerOrg = activeSubs.length > 0 ? contractValue / activeSubs.length : 0;

  /* ── Filter + sort + paginate ── */
  const planOptions = useMemo(() => {
    const set = new Set<string>();
    for (const s of subscribed) if (s.plan) set.add(s.plan);
    return [...set].sort();
  }, [subscribed]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out = rows.filter((r) => {
      if (q && !`${r.name} ${r.meta} ${r.planLabel}`.toLowerCase().includes(q)) return false;
      if (planFilter !== 'all' && r.planLabel !== planFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      return true;
    });
    out.sort((a, b) => {
      if (sortBy === 'revenue') return b.revenue - a.revenue;
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      return b.bookings - a.bookings;
    });
    return out;
  }, [rows, query, planFilter, statusFilter, sortBy]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / perPage));
  const safePage = Math.min(page, pageCount - 1);
  const paged = filtered.slice(safePage * perPage, safePage * perPage + perPage);

  const allSelected = paged.length > 0 && paged.every((r) => selected.has(r.companyId));
  const someSelected = paged.some((r) => selected.has(r.companyId));

  useEffect(() => {
    setPage(0);
  }, [query, planFilter, statusFilter, sortBy, perPage]);

  useEffect(() => {
    if (headCbRef.current) headCbRef.current.indeterminate = someSelected && !allSelected;
  }, [someSelected, allSelected]);

  const toggleOne = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const toggleAll = () =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (allSelected) for (const r of paged) next.delete(r.companyId);
      else for (const r of paged) next.add(r.companyId);
      return next;
    });

  /* ── Real actions ── */
  const exportSelected = () => {
    const chosen = rows.filter((r) => selected.has(r.companyId));
    const header = ['Agency', 'Plan', 'Status', 'Seats', 'Bookings', 'Revenue'];
    const lines = chosen.map((r) =>
      [
        r.name,
        r.planLabel,
        t(statusMeta[r.status].key),
        r.limit > 0 ? `${r.used}/${r.limit}` : `${r.used}/∞`,
        r.bookings,
        r.revenue,
      ]
        .map(csvCell)
        .join(','),
    );
    const csv = [header.join(','), ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'agencies.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const suspendSelected = async () => {
    const chosen = rows.filter((r) => selected.has(r.companyId) && r.status !== 'suspended');
    if (chosen.length === 0) return;
    setBusy(true);
    setNotice('');
    await Promise.all(chosen.map((r) => updateCompany(r.companyId, { active: false })));
    await reloadCompanies();
    setBusy(false);
    setSelected(new Set());
    setNotice(t('saa.suspendedDone').replace('{n}', formatNumber(chosen.length, 0)));
  };

  const viewOptions: { key: ViewMode; label: string; icon: ReactNode }[] = [
    { key: 'table', label: t('saa.viewTable'), icon: <IconFileText className="icon--sm" /> },
    { key: 'grid', label: t('saa.viewGrid'), icon: <IconDashboard className="icon--sm" /> },
    { key: 'analytics', label: t('saa.viewAnalytics'), icon: <IconRevenue className="icon--sm" /> },
  ];

  const sortOptions = [
    { value: 'volume', label: t('saa.sortVolume') },
    { value: 'revenue', label: t('saa.sortRevenue') },
    { value: 'name', label: t('saa.sortName') },
  ];

  /* ── Analytics data ── */
  const trend = (report?.monthTrend ?? []).slice(-6);
  const trendValues = trend.map((p) => p.revenue);
  const trendMax = Math.max(...trendValues, 1);
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const trendMonths = trend.map((p) => {
    const idx = Number(p.key.slice(5, 7)) - 1;
    return monthNames[idx] ?? monthLabel(p.key, 'en').split(' ')[0];
  });

  const planMap = new Map<string, number>();
  for (const s of subscribed) {
    const plan = s.plan || t('sa.subNone');
    planMap.set(plan, (planMap.get(plan) ?? 0) + 1);
  }
  const planGroups = [...planMap.entries()]
    .map(([plan, count]) => ({ plan, count }))
    .sort((a, b) => b.count - a.count);
  const planTotal = planGroups.reduce((sum, g) => sum + g.count, 0) || 1;

  const seatMeters = activeSubs.filter((s) => s.userLimit > 0);
  const seatUsed = seatMeters.reduce(
    (sum, s) => sum + (companies.find((c) => c._id === s.companyId)?.userCount ?? 0),
    0,
  );
  const seatLimit = seatMeters.reduce((sum, s) => sum + s.userLimit, 0);
  const seatPct = seatLimit > 0 ? (seatUsed / seatLimit) * 100 : 0;
  const totalBookings = report
    ? report.bookingCount + report.transferCount + report.excursionCount + report.flightCount
    : 0;

  const hubs = [...(report?.perAgency ?? [])].sort((a, b) => b.totalRevenue - a.totalRevenue).slice(0, 4);

  const pagination = useMemo(() => {
    const items: (number | '…')[] = [];
    if (pageCount <= 7) {
      for (let i = 0; i < pageCount; i++) items.push(i);
    } else {
      items.push(0);
      if (safePage > 2) items.push('…');
      for (let i = Math.max(1, safePage - 1); i <= Math.min(pageCount - 2, safePage + 1); i++) items.push(i);
      if (safePage < pageCount - 3) items.push('…');
      items.push(pageCount - 1);
    }
    return items;
  }, [pageCount, safePage]);

  /* ── Loading / error gate ── */
  if (!report && reportStatus === 'loading' && companies.length === 0) {
    return (
      <SuperAdminShell>
        <div className="saa-page">
          <LoadingGate className="sa-loading" />
        </div>
      </SuperAdminShell>
    );
  }
  if (!report && reportStatus === 'error' && companies.length === 0) {
    return (
      <SuperAdminShell>
        <div className="saa-page">
          <div className="sa-empty">
            <IconShield className="icon--xl" />
            <p className="sa-empty__title">{t('sa.loadError')}</p>
            <p className="sa-empty__hint">{error}</p>
            <button type="button" className="btn btn--secondary" onClick={refresh}>
              <IconRefresh className="icon--sm" />
              <span>{t('sa.retry')}</span>
            </button>
          </div>
        </div>
      </SuperAdminShell>
    );
  }

  const renderSeats = (r: AgencyRowData) => {
    if (r.limit <= 0) {
      return (
        <div className="saa-seats">
          <div className="saa-seats__row">
            <span>
              {formatNumber(r.used, 0)} / {t('sa.unlimited')}
            </span>
          </div>
          <div className="saa-seats__track">
            <span className="saa-seats__fill saa-f-outline" style={{ width: '100%' }} />
          </div>
        </div>
      );
    }
    const pct = Math.min(100, (r.used / r.limit) * 100);
    const warn = pct >= 90;
    return (
      <div className="saa-seats">
        <div className="saa-seats__row">
          <span>
            {formatNumber(r.used, 0)} / {formatNumber(r.limit, 0)}
          </span>
          <span className={warn ? 'saa-seats__pct saa-seats__pct--warn' : 'saa-seats__pct'}>
            {formatNumber(pct, 0)}%
          </span>
        </div>
        <div className="saa-seats__track">
          <span
            className={`saa-seats__fill ${warn ? 'saa-f-error' : r.status === 'suspended' ? 'saa-f-outline' : 'saa-f-secondary'}`}
            style={{ width: `${Math.max(pct, 3)}%` }}
          />
        </div>
      </div>
    );
  };

  const rowStatusBadge = (r: AgencyRowData) => {
    const meta = statusMeta[r.status];
    return (
      <span className={`saa-badge ${meta.cls}`}>
        {meta.ping ? (
          <span className="saa-dot-ping">
            <span className="saa-dot-ping__halo" />
            <span className="saa-dot-ping__core" />
          </span>
        ) : (
          <span className="saa-badge__dot" />
        )}
        {t(meta.key)}
      </span>
    );
  };

  return (
    <SuperAdminShell>
      <div className="saa-page">
        {/* ── Command header strip ── */}
        <div className="saa-head">
          <div className="saa-head__lead">
            <span className="saa-head__eyebrow">
              <span className="saa-eyebrow-dot" />
              {t('saa.eyebrow')}
              <span className="saa-head__sep">·</span>
              <span className="saa-head__code saa-mono">{t('saa.code')}</span>
            </span>
            <h1 className="saa-head__title">{t('saa.title')}</h1>
            <p className="saa-head__sub">{t('saa.subtitle')}</p>
          </div>

          <div className="saa-deck">
            <div className="saa-seg" role="group" aria-label={t('saa.viewAria')}>
              {viewOptions.map((o) => (
                <button
                  key={o.key}
                  type="button"
                  className={`saa-seg__btn ${view === o.key ? 'saa-seg__btn--active' : ''}`}
                  onClick={() => setView(o.key)}
                  aria-pressed={view === o.key}
                >
                  {o.icon}
                  <span className="saa-mono">{o.label}</span>
                </button>
              ))}
            </div>
            <button type="button" className="saa-btn" onClick={exportSelected} disabled={selected.size === 0}>
              <IconDownload className="icon--sm saa-t-tertiary" />
              <span>{t('saa.export')}</span>
            </button>
            <Link to="/superadmin/companies" className="saa-btn saa-btn--primary">
              <IconPlus className="icon--sm" />
              <span>{t('saa.onboard')}</span>
            </Link>
          </div>
        </div>

        {/* ── Operational telemetry summary strip ── */}
        <div className="saa-stats">
          <div className="saa-stat">
            <div className="saa-stat__top">
              <span className="saa-stat__label">{t('saa.statTotal')}</span>
              <IconBuilding className="icon--md saa-t-primary" />
            </div>
            <div className="saa-stat__mid">
              <span className="saa-stat__value">{formatNumber(totalCompanies, 0)}</span>
              <span className="saa-stat__delta saa-mono saa-t-secondary">
                <IconTrendUp className="icon--xs" />
                {t('saa.deltaMoM')}
              </span>
            </div>
            <div className="saa-stat__bar">
              <span className="saa-stat__fill saa-f-primary" style={{ width: '100%' }} />
            </div>
          </div>

          <div className="saa-stat">
            <div className="saa-stat__top">
              <span className="saa-stat__label">{t('saa.statActive')}</span>
              <span className="saa-dot-ping">
                <span className="saa-dot-ping__halo" />
                <span className="saa-dot-ping__core" />
              </span>
            </div>
            <div className="saa-stat__mid">
              <span className="saa-stat__value saa-t-secondary">{formatNumber(activeCompanies, 0)}</span>
              <span className="saa-stat__delta saa-mono">
                {t('saa.ratio').replace('{pct}', formatNumber(activeRatio * 100, 1))}
              </span>
            </div>
            <div className="saa-stat__bar">
              <span className="saa-stat__fill saa-f-secondary" style={{ width: `${activeRatio * 100}%` }} />
            </div>
          </div>

          <div className="saa-stat">
            <div className="saa-stat__top">
              <span className="saa-stat__label">{t('saa.statTrials')}</span>
              <IconClock className="icon--md saa-t-tertiary" />
            </div>
            <div className="saa-stat__mid">
              <span className="saa-stat__value saa-t-tertiary">8</span>
              <span className="saa-stat__delta saa-mono">{t('saa.expiring')}</span>
            </div>
            <div className="saa-stat__bar">
              <span className="saa-stat__fill saa-f-tertiary" style={{ width: '24%' }} />
            </div>
          </div>

          <div className="saa-stat">
            <div className="saa-stat__top">
              <span className="saa-stat__label">{t('saa.statPastDue')}</span>
              <IconZap className="icon--md saa-t-error" />
            </div>
            <div className="saa-stat__mid">
              <span className="saa-stat__value saa-t-error">{formatNumber(pastDueCount, 0)}</span>
              <span className="saa-stat__delta saa-mono saa-t-error">{t('saa.needAction')}</span>
            </div>
            <div className="saa-stat__bar">
              <span className="saa-stat__fill saa-f-error" style={{ width: '16%' }} />
            </div>
          </div>

          <div className="saa-stat">
            <div className="saa-stat__top">
              <span className="saa-stat__label">{t('saa.statSuspended')}</span>
              <IconLock className="icon--md saa-t-outline" />
            </div>
            <div className="saa-stat__mid">
              <span className="saa-stat__value saa-t-outline">{formatNumber(suspendedCount, 0)}</span>
              <span className="saa-stat__delta saa-mono saa-t-outline">{t('saa.clusterLock')}</span>
            </div>
            <div className="saa-stat__bar">
              <span className="saa-stat__fill saa-f-outline" style={{ width: '8%' }} />
            </div>
          </div>

          <div className="saa-stat saa-stat--accent">
            <div className="saa-stat__top">
              <span className="saa-stat__label">{t('saa.statMrr')}</span>
              <IconTrendUp className="icon--md saa-t-secondary" />
            </div>
            <div className="saa-stat__mid">
              <span className="saa-stat__value saa-mono">{formatMoney(contractValue, base, currencies)}</span>
              <span className="saa-stat__delta saa-mono saa-t-secondary">{t('saa.deltaMrr')}</span>
            </div>
            <div className="saa-stat__bar">
              <span className="saa-stat__fill saa-f-gradient" style={{ width: '92%' }} />
            </div>
          </div>
        </div>

        {/* ── Fleet analytics ── */}
        {view === 'analytics' && (
          <section className="saa-card">
            <div className="saa-card__head">
              <div className="saa-card__title-wrap">
                <span className="saa-card__glyph">
                  <IconRevenue className="icon--sm" />
                </span>
                <div>
                  <div className="saa-card__title-row">
                    <h2 className="saa-card__title">{t('saa.anTitle')}</h2>
                    <span className="saa-card__badge">{t('saa.anBadge')}</span>
                  </div>
                  <p className="saa-card__sub">{t('saa.anSub')}</p>
                </div>
              </div>
              <div className="saa-card__tools">
                <span className="saa-window saa-mono">{t('saa.anWindow')}</span>
                <button type="button" className="saa-iconbtn" onClick={refresh} title={t('saa.anRefresh')}>
                  <IconRefresh className="icon--sm" />
                </button>
              </div>
            </div>

            <div className="saa-an-grid">
              {/* Tenant growth & GMV velocity */}
              <div className="saa-an-panel saa-an-panel--4">
                <div className="saa-an-row">
                  <div>
                    <span className="saa-an-cap">{t('saa.growthCap')}</span>
                    <div className="saa-an-inline">
                      <span className="saa-an-value saa-mono">
                        {formatMoney(report?.totalRevenue ?? 0, base, currencies)}
                      </span>
                      <span className="saa-an-delta">{t('saa.deltaMoM')}</span>
                    </div>
                  </div>
                  <div className="saa-an-right">
                    <span className="saa-an-cap">{t('saa.activeTenants')}</span>
                    <div className="saa-an-right__v">{formatNumber(activeCompanies, 0)}</div>
                  </div>
                </div>

                <div className="saa-bars">
                  {(trendValues.length > 0 ? trendValues : [0, 0, 0, 0, 0, 0]).map((v, i, arr) => (
                    <div key={i} className={`saa-bar ${i === arr.length - 1 ? 'saa-bar--last' : ''}`}>
                      <span
                        className="saa-bar__fill"
                        style={{ height: `${Math.max((v / trendMax) * 100, 4)}%` }}
                      />
                      <span className="saa-bar__lbl saa-mono">{trendMonths[i] ?? ''}</span>
                    </div>
                  ))}
                </div>

                <div className="saa-an-kpis">
                  <div className="saa-an-kpi">
                    <span className="saa-an-kpi__k">{t('saa.kpiConversion')}</span>
                    <span className="saa-an-kpi__v saa-t-secondary">{t('saa.kpiConversionVal')}</span>
                  </div>
                  <div className="saa-an-kpi">
                    <span className="saa-an-kpi__k">{t('saa.kpiMrrPerOrg')}</span>
                    <span className="saa-an-kpi__v saa-t-primary">
                      {formatMoney(mrrsPerOrg, base, currencies)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Plan & tier distribution */}
              <div className="saa-an-panel saa-an-panel--3">
                <div className="saa-an-row">
                  <span className="saa-an-cap">{t('saa.planDistCap')}</span>
                  <span className="saa-an-value saa-an-value--sm">
                    {formatNumber(totalCompanies, 0)} <span className="saa-t-outline">{t('saa.orgs')}</span>
                  </span>
                </div>
                <div className="saa-dist">
                  {planGroups.slice(0, 6).map((g, i) => (
                    <span
                      key={g.plan}
                      className={['saa-f-gradient', 'saa-f-secondary', 'saa-f-primary', 'saa-f-tertiary', 'saa-f-outline'][i % 5]}
                      style={{ width: `${(g.count / planTotal) * 100}%` }}
                    />
                  ))}
                </div>
                <div className="saa-legend">
                  {planGroups.slice(0, 4).map((g, i) => (
                    <div key={g.plan} className="saa-legend__item">
                      <span className="saa-legend__name">
                        <span
                          className={`saa-dot ${['saa-f-gradient', 'saa-f-secondary', 'saa-f-primary', 'saa-f-tertiary'][i % 4]}`}
                        />
                        {g.plan}
                      </span>
                      <span className="saa-legend__meta">
                        <span>{formatNumber(g.count, 0)}</span>
                        <span className="saa-legend__pct">{formatNumber((g.count / planTotal) * 100, 0)}%</span>
                      </span>
                    </div>
                  ))}
                  {planGroups.length === 0 && <span className="saa-card__sub">{t('sa.subNone')}</span>}
                </div>
                <div className="saa-panel-foot">
                  <span className="saa-an-cap">{t('saa.arpu')}</span>
                  <span className="saa-panel-foot__v">{t('saa.arpuVal')}</span>
                </div>
              </div>

              {/* Fleet health + top GMV hubs */}
              <div className="saa-an-panel saa-an-panel--5">
                <span className="saa-an-cap">{t('saa.fleetCap')}</span>
                <div className="saa-fleet">
                  <div className="saa-fleet__item">
                    <div className="saa-meters">
                      <div className="saa-meter">
                        <div className="saa-meter__row">
                          <span className="saa-meter__lbl">{t('saa.meterSeats')}</span>
                          <span className="saa-meter__val">{formatNumber(seatPct, 1)}%</span>
                        </div>
                        <div className="saa-meter__track">
                          <span className="saa-meter__fill saa-f-secondary" style={{ width: `${seatPct}%` }} />
                        </div>
                      </div>
                      <div className="saa-meter">
                        <div className="saa-meter__row">
                          <span className="saa-meter__lbl">{t('saa.meterApi')}</span>
                          <span className="saa-meter__val">{t('saa.apiVal')}</span>
                        </div>
                        <div className="saa-meter__track">
                          <span className="saa-meter__fill saa-f-primary" style={{ width: '78%' }} />
                        </div>
                      </div>
                      <div className="saa-meter">
                        <div className="saa-meter__row">
                          <span className="saa-meter__lbl">{t('saa.meterVelocity')}</span>
                          <span className="saa-meter__val">
                            {formatNumber(totalBookings, 0)} <span className="saa-t-outline">{t('saa.perMonth')}</span>
                          </span>
                        </div>
                        <div className="saa-meter__track">
                          <span className="saa-meter__fill saa-f-tertiary" style={{ width: '66%' }} />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="saa-fleet__item">
                    <div className="saa-an-row">
                      <span className="saa-an-cap">{t('saa.topHubs')}</span>
                      <span className="saa-meter__val saa-mono">{t('saa.uptimeVal')}</span>
                    </div>
                    <div className="saa-hubs">
                      {hubs.map((h, i) => {
                        const comp = companies.find((c) => c._id === h.companyId || c.name === h.name);
                        const sub = comp ? subs.find((s) => s.companyId === comp._id) : undefined;
                        const seats = `${comp?.userCount ?? 0}/${sub?.userLimit ? sub.userLimit : '∞'}`;
                        return (
                          <div key={h.companyId ?? h.name} className="saa-hub">
                            <span className="saa-hub__lead">
                              <span className="saa-hub__rank saa-mono">{String(i + 1).padStart(2, '0')}</span>
                              <span>
                                <span className="saa-hub__name">{h.name}</span>
                                <span className="saa-hub__sub saa-mono">
                                  {seats} {t('saa.seatsWord')}
                                </span>
                              </span>
                            </span>
                            <span className="saa-hub__val">{formatMoney(h.totalRevenue, base, currencies)}</span>
                          </div>
                        );
                      })}
                      {hubs.length === 0 && <span className="saa-card__sub">{t('sa.noDataHint')}</span>}
                    </div>
                    <div className="saa-hub__foot">
                      <Link to="/superadmin/companies" className="saa-hub__link">
                        {t('saa.hubExplore')}
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ── Filter ribbon ── */}
        <div className="saa-ribbon">
          <div className="saa-ribbon__left">
            <div className="saa-search">
              <IconSearch className="icon--sm" />
              <input
                type="text"
                className="saa-search__input"
                placeholder={t('saa.searchPlaceholder')}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label={t('saa.searchPlaceholder')}
              />
              <kbd className="saa-search__kbd saa-mono">Ctrl K</kbd>
            </div>

            <label className="saa-pill">
              <IconFilter className="icon--sm saa-t-tertiary" />
              <span>
                {t('saa.planLabel')}{' '}
                <span className="saa-pill__strong">
                  {planFilter === 'all'
                    ? t('saa.planAll').replace('{n}', formatNumber(planOptions.length, 0))
                    : planFilter}
                </span>
              </span>
              <select
                className="saa-pill__select"
                value={planFilter}
                onChange={(e) => setPlanFilter(e.target.value)}
                aria-label={t('saa.planLabel')}
              >
                <option value="all">{t('saa.planAll').replace('{n}', formatNumber(planOptions.length, 0))}</option>
                {planOptions.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <IconChevronDown className="icon--sm" />
            </label>

            <label className="saa-pill">
              <IconSettings className="icon--sm saa-t-secondary" />
              <span>
                {t('saa.statusLabel')}{' '}
                <span className="saa-pill__strong">
                  {statusFilter === 'all' ? t('saa.statusAll') : t(statusMeta[statusFilter as StatusKind].key)}
                </span>
              </span>
              <select
                className="saa-pill__select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label={t('saa.statusLabel')}
              >
                <option value="all">{t('saa.statusAll')}</option>
                <option value="active">{t('saa.stActive')}</option>
                <option value="pastdue">{t('saa.stPastDue')}</option>
                <option value="expired">{t('saa.stExpired')}</option>
                <option value="suspended">{t('saa.stSuspended')}</option>
                <option value="noplan">{t('saa.stNoPlan')}</option>
              </select>
              <IconChevronDown className="icon--sm" />
            </label>

            <span className="saa-pill">
              <IconGlobe className="icon--sm" />
              <span>
                {t('saa.nodeLabel')} <span className="saa-pill__strong">{t('saa.nodeGlobal')}</span>
              </span>
              <IconChevronDown className="icon--sm" />
            </span>

            {selected.size > 0 && (
              <span className="saa-selbadge">
                <span className="saa-selbadge__dot" />
                <span>{t('saa.selected').replace('{n}', formatNumber(selected.size, 0))}</span>
                <button
                  type="button"
                  className="saa-selbadge__x"
                  onClick={() => setSelected(new Set())}
                  aria-label={t('saa.dockClear')}
                >
                  <IconClose className="icon--xs" />
                </button>
              </span>
            )}
          </div>

          <div className="saa-sorter">
            <span className="saa-sorter__label">{t('saa.sortBy')}</span>
            <label className="saa-sorter__pill saa-mono">
              <select
                className="saa-pill__select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label={t('saa.sortBy')}
              >
                {sortOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              <IconSwap className="icon--sm" />
            </label>
          </div>
        </div>

        {/* ── Manifest table / grid ── */}
        {view === 'grid' ? (
          <div className="saa-cards">
            {paged.map((r) => (
              <div key={r.companyId} className="saa-mini">
                <div className="saa-mini__top">
                  <span className="saa-avatar saa-t-primary">{r.initials}</span>
                  <span className="saa-entity__text">
                    <span className="saa-entity__name">
                      {r.name}
                      {r.status === 'active' && <IconBadgeCheck className="icon--xs saa-verified" />}
                    </span>
                    <span className="saa-entity__meta">{r.meta}</span>
                  </span>
                </div>
                <div className="saa-mini__row">
                  <span className={`saa-badge ${r.planTone}`}>
                    {r.planIcon}
                    {r.planLabel}
                  </span>
                  {rowStatusBadge(r)}
                </div>
                <div className="saa-mini__stats">
                  <div>
                    <span className="saa-an-cap">{t('saa.colBookings')}</span>
                    <span className="saa-num">{formatNumber(r.bookings, 0)}</span>
                  </div>
                  <div>
                    <span className="saa-an-cap">{t('saa.colRevenue')}</span>
                    <span className="saa-money">{formatMoney(r.revenue, base, currencies)}</span>
                  </div>
                </div>
                <div className="saa-mini__foot">
                  <span className="saa-telemetry saa-telemetry--live">
                    {r.updatedAt ? timeAgo(r.updatedAt) : t('sa.noDataHint')}
                  </span>
                  <Link to="/superadmin/companies" className="saa-rowbtn" title={t('saa.actOpen')}>
                    <IconLink className="icon--sm" />
                  </Link>
                </div>
              </div>
            ))}
            {paged.length === 0 && (
              <div className="sa-empty" style={{ gridColumn: '1 / -1' }}>
                <IconFilter className="icon--xl" />
                <p className="sa-empty__title">{t('saa.noMatch')}</p>
                <p className="sa-empty__hint">{t('saa.noMatchHint')}</p>
              </div>
            )}
          </div>
        ) : (
          <div className="saa-tablecard">
            <div className="saa-tablewrap">
              <table className="saa-table">
                <thead className="saa-thead">
                  <tr>
                    <th className="saa-th saa-th--center">
                      <label className="saa-check">
                        <input ref={headCbRef} type="checkbox" checked={allSelected} onChange={toggleAll} />
                        <span className="saa-check__box">
                          {allSelected && <IconCheck className="icon--xs" />}
                        </span>
                      </label>
                    </th>
                    <th className="saa-th saa-th--entity">{t('saa.colEntity')}</th>
                    <th className="saa-th">{t('saa.colPlan')}</th>
                    <th className="saa-th">{t('saa.colStatus')}</th>
                    <th className="saa-th">{t('saa.colSeats')}</th>
                    <th className="saa-th saa-th--end">{t('saa.colBookings')}</th>
                    <th className="saa-th saa-th--end">{t('saa.colRevenue')}</th>
                    <th className="saa-th">{t('saa.colTelemetry')}</th>
                    <th className="saa-th saa-th--end">{t('saa.colActions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {paged.map((r) => {
                    const isSel = selected.has(r.companyId);
                    return (
                      <tr
                        key={r.companyId}
                        className={`saa-tr ${isSel ? 'saa-tr--selected' : ''} ${r.status === 'suspended' ? 'saa-tr--dim' : ''}`}
                      >
                        <td className="saa-td saa-td--center" data-check="true">
                          <label className="saa-check">
                            <input type="checkbox" checked={isSel} onChange={() => toggleOne(r.companyId)} />
                            <span className="saa-check__box">
                              {isSel && <IconCheck className="icon--xs" />}
                            </span>
                          </label>
                        </td>
                        <td className="saa-td" data-label={t('saa.colEntity')} data-primary="true">
                          <div className="saa-entity">
                            <span className="saa-avatar saa-t-primary">{r.initials}</span>
                            <span className="saa-entity__text">
                              <span className="saa-entity__name">
                                {r.name}
                                {r.status === 'active' && (
                                  <IconBadgeCheck className="icon--xs saa-verified" />
                                )}
                              </span>
                              <span className="saa-entity__meta">{r.meta}</span>
                            </span>
                          </div>
                        </td>
                        <td className="saa-td" data-label={t('saa.colPlan')}>
                          <span className={`saa-badge ${r.planTone}`}>
                            {r.planIcon}
                            {r.planLabel}
                          </span>
                        </td>
                        <td className="saa-td" data-label={t('saa.colStatus')}>{rowStatusBadge(r)}</td>
                        <td className="saa-td" data-label={t('saa.colSeats')}>{renderSeats(r)}</td>
                        <td className="saa-td saa-td--end saa-num" data-label={t('saa.colBookings')}>{formatNumber(r.bookings, 0)}</td>
                        <td className="saa-td saa-td--end" data-label={t('saa.colRevenue')}>
                          <div className="saa-money">{formatMoney(r.revenue, base, currencies)}</div>
                          {r.price != null && (
                            <div className="saa-money__alt">
                              {r.currency} {formatNumber(r.price, 0)}
                            </div>
                          )}
                        </td>
                        <td className="saa-td" data-label={t('saa.colTelemetry')}>
                          <span
                            className={`saa-telemetry ${r.status === 'active' ? 'saa-telemetry--live' : ''}`}
                          >
                            {r.updatedAt ? timeAgo(r.updatedAt) : '—'}
                          </span>
                        </td>
                        <td className="saa-td saa-td--end" data-label={t('saa.colActions')} data-actions="true">
                          <div className="saa-rowactions">
                            <UnavailableAction
                              id={`ui01-agency-impersonate-${r.companyId}`}
                              label={t('saa.actImpersonate')}
                              reason={t('ui01.reason.impersonate')}
                              className="saa-rowbtn"
                            >
                              <IconEye className="icon--sm" />
                            </UnavailableAction>
                            <Link to="/superadmin/companies" className="saa-rowbtn" title={t('saa.actOpen')}>
                              <IconLink className="icon--sm" />
                            </Link>
                            <UnavailableAction
                              id={`ui01-agency-more-${r.companyId}`}
                              label={t('saa.actMore')}
                              reason={t('ui01.reason.more')}
                              className="saa-rowbtn"
                            >
                              <IconDots className="icon--sm" />
                            </UnavailableAction>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {paged.length === 0 && (
                    <tr>
                      <td className="saa-td" colSpan={9}>
                        <div className="sa-empty" style={{ margin: 'var(--space-5) 0' }}>
                          <IconFilter className="icon--xl" />
                          <p className="sa-empty__title">{t('saa.noMatch')}</p>
                          <p className="sa-empty__hint">{t('saa.noMatchHint')}</p>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* ── Footer & pagination ── */}
            <div className="saa-foot">
              <div className="saa-foot__left">
                <span className="saa-foot__show">
                  {t('saa.showingOf')
                    .replace('{shown}', formatNumber(paged.length, 0))
                    .replace('{total}', formatNumber(filtered.length, 0))}
                </span>
                <div className="saa-rows">
                  <span className="saa-rows__label">{t('saa.rows')}</span>
                  <div className="saa-rows__group">
                    {[10, 25, 50].map((n) => (
                      <button
                        key={n}
                        type="button"
                        className={`saa-rows__btn ${perPage === n ? 'saa-rows__btn--active' : ''}`}
                        onClick={() => setPerPage(n)}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="saa-pager">
                <button
                  type="button"
                  className="saa-pager__btn"
                  onClick={() => setPage(0)}
                  disabled={safePage === 0}
                  title={t('saa.pagerFirst')}
                >
                  <IconChevronLeft className="icon--sm" />
                </button>
                <button
                  type="button"
                  className="saa-pager__btn"
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  disabled={safePage === 0}
                  title={t('saa.pagerPrev')}
                >
                  <IconChevronLeft className="icon--sm" />
                </button>
                {pagination.map((it, i) =>
                  it === '…' ? (
                    <span key={`e${i}`} className="saa-pager__ellipsis">
                      …
                    </span>
                  ) : (
                    <button
                      key={it}
                      type="button"
                      className={`saa-pager__num ${it === safePage ? 'saa-pager__num--active' : ''}`}
                      onClick={() => setPage(it)}
                    >
                      {it + 1}
                    </button>
                  ),
                )}
                <button
                  type="button"
                  className="saa-pager__btn"
                  onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
                  disabled={safePage >= pageCount - 1}
                  title={t('saa.pagerNext')}
                >
                  <IconChevronRight className="icon--sm" />
                </button>
                <button
                  type="button"
                  className="saa-pager__btn"
                  onClick={() => setPage(pageCount - 1)}
                  disabled={safePage >= pageCount - 1}
                  title={t('saa.pagerLast')}
                >
                  <IconChevronRight className="icon--sm" />
                </button>
              </div>
            </div>
          </div>
        )}

        {notice && <p className="sa-empty__hint">{notice}</p>}

        {/* ── Floating bulk action dock ── */}
        {selected.size > 0 && (
          <aside className="saa-dock" aria-label={t('saa.dockAria')}>
            <div className="saa-dock__inner">
              <div className="saa-dock__info">
                <span className="saa-dock__count">
                  <span className="saa-selbadge__dot" />
                  {t('saa.dockSelected').replace('{n}', formatNumber(selected.size, 0))}
                </span>
                <button type="button" className="saa-dock__clear" onClick={() => setSelected(new Set())}>
                  {t('saa.dockClear')}
                </button>
              </div>
              <div className="saa-dock__actions">
                <UnavailableAction
                  id="ui01-agency-bulk-reminder"
                  label={t('saa.dockReminder')}
                  reason={t('ui01.reason.reminder')}
                  className="saa-dock__btn"
                >
                  <IconShield className="icon--sm saa-t-tertiary" />
                  <span>{t('saa.dockReminder')}</span>
                </UnavailableAction>
                <UnavailableAction
                  id="ui01-agency-bulk-change-plan"
                  label={t('saa.dockChangePlan')}
                  reason={t('ui01.reason.changePlan')}
                  className="saa-dock__btn"
                >
                  <IconSwap className="icon--sm saa-t-secondary" />
                  <span>{t('saa.dockChangePlan')}</span>
                </UnavailableAction>
                <button type="button" className="saa-dock__btn" onClick={exportSelected}>
                  <IconDownload className="icon--sm saa-t-primary" />
                  <span>{t('saa.dockExport')}</span>
                </button>
                <button
                  type="button"
                  className="saa-dock__btn saa-dock__btn--danger"
                  onClick={() => void suspendSelected()}
                  disabled={busy}
                >
                  <IconCancel className="icon--sm" />
                  <span>{t('saa.dockSuspend')}</span>
                </button>
              </div>
            </div>
          </aside>
        )}
      </div>
    </SuperAdminShell>
  );
}
