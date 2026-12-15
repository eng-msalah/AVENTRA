import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { Booking, Employee, EmployeeStats, EmployeeStatsRange } from '@/shared/types';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import {
  archiveEmployee,
  deleteEmployee,
  restoreEmployee,
  updateEmployee,
} from '@/features/employees/employeesSlice';
import { authUpdateUser } from '@/features/auth/authSlice';
import { isAdmin } from '@/shared/utils/auth/permissions';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useExchangeRates } from '@/features/exchangeRates/useExchangeRates';
import { useI18n } from '@/shared/hooks/useI18n';
import { useBranding } from '@/shared/hooks/useBranding';
import { API_URL } from '@/shared/config';
import { printReport } from '@/shared/utils/documents/reportPrint';
import { convertAmount } from '@/shared/utils/finance/currency';
import { formatDate, formatMoney, formatNumber } from '@/shared/utils/format';
import { fetchEmployeeStats, fetchMyEmployeeStats } from '@/features/employees/employeeProfileApi';
import { ConfirmDialog, Msi, Spinner } from '@/shared/components/ui';
import { EmployeeEditProfile } from '@/features/employees/components/EmployeeEditProfile';
import EmployeeAccountSettings from '@/features/employees/components/EmployeeAccountSettings';
import {
  AVATAR_TONES,
  RANGES,
  RANGE_LABEL_KEYS,
  buildChartPoints,
  buildCollectedBase,
  buildEmployeeBookings,
  buildLabelIndices,
  buildPeak,
  buildProfitBase,
  buildRevenueBase,
  buildTrajectory,
  employeeRef,
  hashString,
  initials,
} from '@/features/employees/employeeProfileView';
import './employeeProfile.css';

function StatusChip({ status, t }: { status: 'paid' | 'partial' | 'unpaid'; t: (k: string) => string }) {
  return <span className={`epf-status epf-status--${status}`}>{t(`employeeProfile.ops.status.${status}`)}</span>;
}

export default function EmployeeProfilePage() {
  const { t, lang, dir } = useI18n();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { employeeId } = useParams<{ employeeId?: string }>();
  const isMe = !employeeId || employeeId === 'me';
  const user = useAppSelector((s) => s.auth.user);
  const bookings = useAppSelector((s) => s.bookings.bookings);
  const brand = useBranding();

  const base = useAppSelector((s) => s.settings.baseCurrency);
  const { rates } = useExchangeRates();
  const currencies = useCurrencies();

  const [range, setRange] = useState<EmployeeStatsRange>('monthly');
  const [data, setData] = useState<{ employee: Employee; stats: EmployeeStats } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [exportLoading, setExportLoading] = useState(false);
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const [editing, setEditing] = useState(false);
  const [tab, setTab] = useState<'overview' | 'account'>('overview');

  const canManage = !isMe && isAdmin(user);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    const run = async () => {
      const res = isMe
        ? await fetchMyEmployeeStats(range)
        : await fetchEmployeeStats(employeeId!, range);
      if (cancelled) return;
      if (res.ok && res.stats && res.employee) {
        setData({ employee: res.employee, stats: res.stats });
      } else {
        setError(res.code ?? 'GENERIC');
        setData(null);
      }
      setLoading(false);
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [employeeId, isMe, range, retry]);

  const stats = data?.stats;
  const employee = data?.employee;

  const revenueBase = useMemo(
    () => buildRevenueBase(stats, base, rates),
    [stats, base, rates],
  );

  const collectedBase = useMemo(
    () => buildCollectedBase(stats, base, rates),
    [stats, base, rates],
  );

  const outstandingBase = revenueBase - collectedBase;
  const collectionRate = revenueBase > 0 ? (collectedBase / revenueBase) * 100 : null;

  /* Real profit share: split each linked booking's profit between the operators. */
  const employeeBookings = useMemo<Booking[]>(
    () => buildEmployeeBookings(bookings, employee),
    [bookings, employee],
  );

  const profitBase = useMemo(
    () => buildProfitBase(employeeBookings, employee, base, rates),
    [employeeBookings, employee, base, rates],
  );

  const profitEgp = convertAmount(profitBase, base, 'EGP', rates);

  const linkedCount = employeeBookings.length;

  const hasData = !!stats && stats.total > 0;

  const paidPct = stats && stats.total > 0 ? (stats.byStatus.paid / stats.total) * 100 : null;

  /* Chart data (booking volume over the selected range). */
  const chartPoints = useMemo(
    () => buildChartPoints(stats, range, lang),
    [stats, range, lang],
  );

  const trajectory = useMemo(
    () => buildTrajectory(chartPoints.map((p) => p.value)),
    [chartPoints],
  );

  const peak = useMemo(() => buildPeak(chartPoints), [chartPoints]);

  const labelIndices = useMemo(() => buildLabelIndices(chartPoints), [chartPoints]);

  const toggleArchive = () => {
    if (!employee) return;
    if (employee.archived) dispatch(restoreEmployee(employee._id));
    else dispatch(archiveEmployee(employee._id));
    setData((d) =>
      d ? { ...d, employee: { ...d.employee, archived: !d.employee.archived } } : d,
    );
  };

  const confirmRemove = () => {
    if (!employee) {
      setConfirmingRemove(false);
      return;
    }
    if (linkedCount > 0) dispatch(archiveEmployee(employee._id));
    else dispatch(deleteEmployee(employee._id));
    setConfirmingRemove(false);
    navigate('/employees');
  };

  const handleProfileSaved = (updated: Employee) => {
    setData((d) => (d ? { ...d, employee: updated } : d));
    dispatch(updateEmployee(updated));
    if (isMe) {
      dispatch(authUpdateUser({ displayName: updated.fullName, email: updated.email ?? '' }));
    }
  };

  const handleExportReport = async () => {
    if (!employee) return;
    setExportLoading(true);
    try {
      await printReport({
        apiUrl: API_URL,
        body: {
          type: 'employee',
          lang,
          employeeId: employee._id || '',
          employeeName: employee.fullName,
        },
      });
    } catch (err) {
      console.error('Employee report export error:', err);
    } finally {
      setExportLoading(false);
    }
  };

  /* ── Full-state screens ── */
  if (loading && !data) {
    return (
      <div className="epf-root">
        <div className="epf-state">
          <p className="epf-state__text">{t('employeeProfile.ops.loading')}</p>
        </div>
      </div>
    );
  }

  const stateScreen = (
    title: string,
    subtitle: string,
    action?: { label: string; to?: string; onClick?: () => void },
  ) => (
    <div className="epf-root">
      <div className="epf-state">
        <Msi name="badge" size={40} cls="epf-state__icon" />
        <h2 className="epf-state__title">{title}</h2>
        <p className="epf-state__text">{subtitle}</p>
        <div className="epf-state__actions">
          <Link to={isMe ? '/' : '/employees'} className="epf-btn epf-btn--soft">
            <Msi name="arrow_back" size={18} />
            {t(isMe ? 'common.backToDashboard' : 'employeeProfile.backToEmployees')}
          </Link>
          {action && (
            <button
              type="button"
              className="epf-btn epf-btn--primary"
              onClick={action.onClick ?? (() => setRetry((v) => v + 1))}
            >
              <Msi name="refresh" size={18} />
              {action.label}
            </button>
          )}
        </div>
      </div>
    </div>
  );

  if (error === 'NOT_FOUND' || error === 'NOT_FOUND_ERROR') {
    return stateScreen(
      t(isMe ? 'employeeProfile.noLinkedTitle' : 'employeeProfile.notFoundTitle'),
      t(isMe ? 'employeeProfile.noLinkedSubtitle' : 'employeeProfile.notFoundSubtitle'),
    );
  }

  if (error === 'FORBIDDEN' || error === 'AUTHORIZATION_ERROR') {
    return stateScreen(t('employeeProfile.forbiddenTitle'), t('employeeProfile.forbiddenSubtitle'));
  }

  if (error) {
    return stateScreen(t('employeeProfile.loadError'), error, {
      label: t('employeeProfile.retry'),
      onClick: () => setRetry((v) => v + 1),
    });
  }

  if (!data || !employee || !stats) {
    return stateScreen(
      t(isMe ? 'employeeProfile.noLinkedTitle' : 'employeeProfile.notFoundTitle'),
      t(isMe ? 'employeeProfile.noLinkedSubtitle' : 'employeeProfile.notFoundSubtitle'),
      { label: t('employeeProfile.retry'), onClick: () => setRetry((v) => v + 1) },
    );
  }

  const avatarImg = isMe ? brand.logoUrl : undefined;
  const tone = AVATAR_TONES[hashString(employee._id) % AVATAR_TONES.length];
  const isArchived = !!employee.archived;
  const isAdminRole = employee.role === 'admin';
  const showWorkspace = !canManage || tab === 'overview';

  return (
    <div className="epf-root" dir={dir}>
      {/* ── Top bar ── */}
      <div className="epf-top">
        <div className="epf-top__left">
          <nav className="epf-crumbs" aria-label="breadcrumb">
            <Link to="/" className="epf-crumb__link">
              {t('employeeProfile.ops.crumb1')}
            </Link>
            <span className="epf-crumb__sep" aria-hidden="true">/</span>
            <Link to="/employees" className="epf-crumb__link">
              {t('employeeProfile.ops.crumb2')}
            </Link>
            <span className="epf-crumb__sep" aria-hidden="true">/</span>
            <span className="epf-crumb__current" dir="ltr">
              {employee.fullName} [{employeeRef(employee._id)}]
            </span>
          </nav>
          <div className="epf-live">
            <span className="epf-live__dot" aria-hidden="true" />
            <span className="epf-label epf-live__text">{t('employeeProfile.ops.live')}</span>
          </div>
        </div>

        <div className="epf-actions">
          <Link to={isMe ? '/' : '/employees'} className="epf-btn epf-btn--soft">
            <Msi name="arrow_back" size={18} />
            {t(isMe ? 'common.backToDashboard' : 'employeeProfile.ops.back')}
          </Link>
          <button
            type="button"
            className="epf-btn epf-btn--soft epf-btn--tertiary"
            onClick={handleExportReport}
            disabled={exportLoading}
          >
            {exportLoading ? <Spinner className="icon--sm" /> : <Msi name="picture_as_pdf" size={18} />}
            {exportLoading ? t('dashboard.exportPdfLoading') : t('employeeProfile.ops.export')}
          </button>
          {canManage && (
            <button
              type="button"
              className="epf-btn epf-btn--soft"
              onClick={() => setTab('account')}
            >
              <Msi name="key" size={18} />
              {t('employeeProfile.ops.security')}
            </button>
          )}
          <button
            type="button"
            className="epf-btn epf-btn--primary"
            onClick={() => setEditing(true)}
          >
            <Msi name="edit" size={18} />
            {t(isMe ? 'employeeProfile.editMyProfile' : 'employeeProfile.editProfile')}
          </button>
        </div>
      </div>

      {/* ── Hero ── */}
      <section className="epf-hero">
        <span className="epf-hero__glow epf-hero__glow--s" aria-hidden="true" />
        <span className="epf-hero__glow epf-hero__glow--p" aria-hidden="true" />
        <div className="epf-hero__inner">
          <div className="epf-hero__left">
            <div className="epf-hero__picwrap">
              <span className={`epf-hero__avatar epf-hero__avatar--${tone}`} aria-hidden="true">
                {avatarImg ? (
                  <img src={avatarImg} alt={brand.name} width={96} height={96} decoding="async" />
                ) : (
                  initials(employee.fullName)
                )}
              </span>
              {!isArchived && (
                <span className="epf-hero__verified" aria-hidden="true">
                  <Msi name="verified_user" size={16} />
                </span>
              )}
            </div>

            <div className="epf-hero__bio">
              <div className="epf-chips">
                <span className={`epf-chip ${isArchived ? 'epf-chip--muted' : 'epf-chip--s'}`}>
                  {!isArchived && <span className="epf-chip__dot" aria-hidden="true" />}
                  {t(isArchived ? 'employeeProfile.ops.status.archived' : 'employeeProfile.ops.status.active')}
                </span>
                <span className="epf-chip epf-chip--p" dir="ltr">
                  {t('employeeProfile.ops.node')}: {employeeRef(employee._id)}
                </span>
                <span className="epf-chip epf-chip--t">
                  {isAdminRole ? t('employee.role.admin') : t('employeeProfile.ops.levelStaff')}
                </span>
              </div>

              <div className="epf-hero__namerow">
                <h1 className="epf-hero__name">{employee.fullName}</h1>
                <span className="epf-hero__ref" dir="ltr">
                  {employeeRef(employee._id)}
                </span>
              </div>
              <p className="epf-hero__role">{employee.position || t('employee.noDetails')}</p>

              <div className="epf-hero__meta">
                {employee.email && (
                  <span className="epf-hero__metaitem" dir="ltr">
                    <Msi name="mail" size={16} cls="epf-hero__ic--t" />
                    {employee.email}
                  </span>
                )}
                {employee.phone && (
                  <span className="epf-hero__metaitem" dir="ltr">
                    <Msi name="call" size={16} cls="epf-hero__ic--s" />
                    {employee.phone}
                  </span>
                )}
                <span className="epf-hero__metaitem">
                  <Msi name="schedule" size={16} />
                  {t('employeeProfile.since')} {employee.createdAt ? formatDate(employee.createdAt) : '—'}
                </span>
              </div>
            </div>
          </div>

          <div className="epf-hero__right">
            <div className="epf-hero__scope">
              <span className="epf-chip epf-chip--muted">
                <Msi name="fingerprint" size={13} cls="epf-hero__ic--s" />
                {employee.active === false
                  ? t('employeeProfile.ops.acctInactive')
                  : t('employeeProfile.ops.acctActive')}
              </span>
              <span className="epf-chip epf-chip--muted">
                <Msi name="shield" size={13} cls="epf-hero__ic--p" />
                {isAdminRole ? t('employeeProfile.ops.scopeAdmin') : t('employeeProfile.ops.scopeStaff')}
              </span>
            </div>
            <div className="epf-hero__actions">
              {employee.email && (
                <a href={`mailto:${employee.email}`} className="epf-btn epf-btn--soft">
                  <Msi name="forum" size={18} cls="epf-hero__ic--s" />
                  {t('employeeProfile.ops.mail')}
                </a>
              )}
              <Link to="/bookings" className="epf-btn epf-btn--soft">
                <Msi name="swap_horiz" size={18} cls="epf-hero__ic--p" />
                {t('employeeProfile.ops.assign')}
              </Link>
              {canManage && (
                <button
                  type="button"
                  className="epf-btn epf-btn--soft"
                  onClick={toggleArchive}
                >
                  <Msi name={isArchived ? 'unarchive' : 'archive'} size={18} />
                  {t(isArchived ? 'employee.restore' : 'employee.archive')}
                </button>
              )}
              {canManage && (
                <button
                  type="button"
                  className="epf-btn epf-btn--danger"
                  onClick={() => setConfirmingRemove(true)}
                >
                  <Msi name="delete" size={18} />
                  {t('common.delete')}
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ── KPIs ── */}
      <section className="epf-stats">
        <article className="epf-stat">
          <span className="epf-stat__glow epf-stat__glow--p" aria-hidden="true" />
          <div className="epf-stat__top">
            <span className="epf-label epf-stat__label">{t('employeeProfile.ops.k1.label')}</span>
            <Msi name="payments" size={18} cls="epf-stat__ic epf-stat__ic--p" />
          </div>
          <div className="epf-stat__body">
            <div className="epf-stat__valuerow">
              <span className="epf-stat__value" dir="ltr">
                {formatMoney(profitBase, base, currencies)}
              </span>
              <span className="epf-stat__unit">{base}</span>
            </div>
            <p className="epf-stat__sub epf-stat__sub--t">
              {profitEgp === null
                ? t('employeeProfile.ops.noRate')
                : t('employeeProfile.ops.k1.egp').replace(
                    '{amount}',
                    formatMoney(profitEgp, 'EGP', currencies),
                  )}
            </p>
          </div>
          <p className="epf-stat__foot">
            {t('employeeProfile.ops.k1.foot').replace('{count}', formatNumber(stats.total, 0))}
          </p>
        </article>

        <article className="epf-stat">
          <span className="epf-stat__glow epf-stat__glow--s" aria-hidden="true" />
          <div className="epf-stat__top">
            <span className="epf-label epf-stat__label">{t('employeeProfile.ops.k2.label')}</span>
            <Msi name="task_alt" size={18} cls="epf-stat__ic epf-stat__ic--s" />
          </div>
          <div className="epf-stat__body">
            <div className="epf-stat__valuerow">
              <span className="epf-stat__value">{formatNumber(stats.total, 0)}</span>
              <span className="epf-stat__unit">{t('employee.bookingsCount')}</span>
            </div>
            <p className="epf-stat__sub">
              {paidPct === null
                ? t('employeeProfile.ops.k2.none')
                : t('employeeProfile.ops.k2.sub').replace('{pct}', formatNumber(paidPct, 0))}
            </p>
          </div>
          <p className="epf-stat__foot">
            {t('employeeProfile.ops.k2.foot')
              .replace('{paid}', formatNumber(stats.byStatus.paid, 0))
              .replace('{partial}', formatNumber(stats.byStatus.partial, 0))}
          </p>
        </article>

        <article className="epf-stat">
          <span className="epf-stat__glow epf-stat__glow--t" aria-hidden="true" />
          <div className="epf-stat__top">
            <span className="epf-label epf-stat__label">{t('employeeProfile.ops.k3.label')}</span>
            <Msi name="account_balance_wallet" size={18} cls="epf-stat__ic epf-stat__ic--t" />
          </div>
          <div className="epf-stat__body">
            <div className="epf-stat__valuerow">
              <span className="epf-stat__value" dir="ltr">
                {formatMoney(revenueBase, base, currencies)}
              </span>
              <span className="epf-stat__unit">{base}</span>
            </div>
            <p className="epf-stat__sub">
              {t('employeeProfile.ops.k3.sub').replace(
                '{amount}',
                formatMoney(collectedBase, base, currencies),
              )}
            </p>
          </div>
          <p className="epf-stat__foot">
            {t('employeeProfile.ops.k3.foot').replace(
              '{amount}',
              formatMoney(outstandingBase, base, currencies),
            )}
          </p>
        </article>

        <article className="epf-stat">
          <span className="epf-stat__glow epf-stat__glow--s" aria-hidden="true" />
          <div className="epf-stat__top">
            <span className="epf-label epf-stat__label">{t('employeeProfile.ops.k4.label')}</span>
            <Msi name="trending_up" size={18} cls="epf-stat__ic epf-stat__ic--s" />
          </div>
          <div className="epf-stat__body">
            <div className="epf-stat__valuerow">
              <span className="epf-stat__value">
                {collectionRate === null ? '—' : formatNumber(collectionRate, 1)}
              </span>
              <span className="epf-stat__unit">%</span>
            </div>
            <p className="epf-stat__sub">
              {t('employeeProfile.ops.k4.sub')
                .replace('{collected}', formatMoney(collectedBase, base, currencies))
                .replace('{revenue}', formatMoney(revenueBase, base, currencies))}
            </p>
          </div>
          <p className="epf-stat__foot">
            {t('employeeProfile.ops.k4.foot')
              .replace('{paid}', formatNumber(stats.byStatus.paid, 0))
              .replace('{total}', formatNumber(stats.total, 0))}
          </p>
        </article>
      </section>

      {/* ── Tabs (admin only) ── */}
      {canManage && (
        <div className="epf-tabs">
          <button
            type="button"
            className={`epf-tab${tab === 'overview' ? ' epf-tab--active' : ''}`}
            onClick={() => setTab('overview')}
          >
            <Msi name="analytics" size={16} />
            {t('employeeProfile.ops.tab.overview')}
          </button>
          <button
            type="button"
            className={`epf-tab${tab === 'account' ? ' epf-tab--active' : ''}`}
            onClick={() => setTab('account')}
          >
            <Msi name="key" size={16} />
            {t('employeeProfile.ops.tab.account')}
          </button>
        </div>
      )}

      {canManage && tab === 'account' ? (
        <div className="epf-account">
          <EmployeeAccountSettings employee={employee} onSaved={handleProfileSaved} />
        </div>
      ) : !hasData ? (
        <div className="epf-state">
          <Msi name="event_busy" size={40} cls="epf-state__icon" />
          <h2 className="epf-state__title">{t('employeeProfile.noBookingsTitle')}</h2>
          <p className="epf-state__text">{t('employeeProfile.noBookingsSubtitle')}</p>
        </div>
      ) : showWorkspace ? (
        <div className="epf-workspace">
          {/* ── Main column ── */}
          <div className="epf-main">
            <section className="epf-panel">
              <div className="epf-panel__head">
                <div className="epf-panel__titlerow">
                  <span className="epf-panel__titlebar" aria-hidden="true" />
                  <div className="epf-panel__heading">
                    <h2 className="epf-panel__title">{t('employeeProfile.ops.chart.title')}</h2>
                    <span className="epf-panel__sub">{t('employeeProfile.ops.chart.sub')}</span>
                  </div>
                </div>
                <div className="epf-range">
                  {RANGES.map((r) => (
                    <button
                      key={r}
                      type="button"
                      className={`epf-range__btn${range === r ? ' epf-range__btn--active' : ''}`}
                      onClick={() => setRange(r)}
                    >
                      {t(RANGE_LABEL_KEYS[r])}
                    </button>
                  ))}
                </div>
              </div>

              <div className="epf-chart">
                <div className="epf-chart__top">
                  <span>
                    {peak
                      ? t('employeeProfile.ops.chart.peak')
                          .replace('{label}', peak.label)
                          .replace('{count}', formatNumber(peak.value, 0))
                      : t('employeeProfile.noChartData')}
                  </span>
                  <span>
                    <b>
                      {collectionRate === null
                        ? t('employeeProfile.ops.noRate')
                        : t('employeeProfile.ops.chart.rate').replace(
                            '{pct}',
                            formatNumber(collectionRate, 1),
                          )}
                    </b>
                  </span>
                </div>
                <div className="epf-chartbox">
                  {trajectory ? (
                    <svg viewBox="0 0 760 220" preserveAspectRatio="none" aria-hidden="true">
                      <defs>
                        <linearGradient id="epfAreaGrad" x1="0" x2="0" y1="0" y2="1">
                          <stop offset="0%" stopColor="#3198dc" stopOpacity="0.45" />
                          <stop offset="60%" stopColor="#04b4a2" stopOpacity="0.15" />
                          <stop offset="100%" stopColor="#04b4a2" stopOpacity="0" />
                        </linearGradient>
                        <linearGradient id="epfStrokeGrad" x1="0" x2="1" y1="0" y2="0">
                          <stop offset="0%" stopColor="#3198dc" />
                          <stop offset="50%" stopColor="#7bd0ff" />
                          <stop offset="100%" stopColor="#4fdbc8" />
                        </linearGradient>
                      </defs>
                      <line x1="40" x2="720" y1="40" y2="40" stroke="currentColor" strokeOpacity="0.08" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
                      <line x1="40" x2="720" y1="90" y2="90" stroke="currentColor" strokeOpacity="0.08" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
                      <line x1="40" x2="720" y1="140" y2="140" stroke="currentColor" strokeOpacity="0.08" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
                      <line x1="40" x2="720" y1="180" y2="180" stroke="currentColor" strokeOpacity="0.15" vectorEffect="non-scaling-stroke" />
                      <path d={trajectory.area} fill="url(#epfAreaGrad)" />
                      <path
                        d={trajectory.line}
                        fill="none"
                        stroke="url(#epfStrokeGrad)"
                        strokeWidth="3"
                        strokeLinecap="round"
                        vectorEffect="non-scaling-stroke"
                      />
                      <circle
                        cx={trajectory.last.x}
                        cy={trajectory.last.y}
                        r="5"
                        fill="#4fdbc8"
                        stroke="#060e20"
                        strokeWidth="2"
                        vectorEffect="non-scaling-stroke"
                      />
                    </svg>
                  ) : (
                    <div className="epf-chartbox__empty">{t('employeeProfile.noChartData')}</div>
                  )}
                </div>
                {labelIndices.length > 0 && (
                  <div className="epf-chartlabels">
                    {labelIndices.map((i) => (
                      <span key={i}>{chartPoints[i]?.label ?? ''}</span>
                    ))}
                  </div>
                )}
              </div>

              <div className="epf-substrip">
                <div>
                  <span className="epf-label epf-substrip__label">
                    {t('employeeProfile.ops.ss.revenue')}
                  </span>
                  <span className="epf-substrip__value" dir="ltr">
                    {formatMoney(revenueBase, base, currencies)}
                  </span>
                </div>
                <div>
                  <span className="epf-label epf-substrip__label">
                    {t('employeeProfile.ops.ss.collected')}
                  </span>
                  <span className="epf-substrip__value" dir="ltr">
                    {formatMoney(collectedBase, base, currencies)}
                  </span>
                </div>
                <div>
                  <span className="epf-label epf-substrip__label">
                    {t('employeeProfile.ops.ss.outstanding')}
                  </span>
                  <span className="epf-substrip__value" dir="ltr">
                    <span className="epf-substrip__hint epf-substrip__hint--t">
                      {formatMoney(outstandingBase, base, currencies)}
                    </span>
                  </span>
                </div>
              </div>
            </section>

            <section className="epf-panel">
              <div className="epf-panel__head">
                <div className="epf-panel__titlerow">
                  <span className="epf-panel__icon epf-panel__icon--s">
                    <Msi name="receipt_long" size={18} />
                  </span>
                  <div className="epf-panel__heading">
                    <h2 className="epf-panel__title epf-panel__title--sm">
                      {t('employeeProfile.ops.ledger.title')}
                    </h2>
                    <span className="epf-panel__sub">
                      {t('employeeProfile.ops.ledger.sub').replace(
                        '{name}',
                        employee.fullName,
                      )}
                    </span>
                  </div>
                </div>
                <span className="epf-panel__badge">
                  {formatNumber(stats.recentBookings.length, 0)} / {formatNumber(stats.total, 0)}
                </span>
              </div>

              {stats.recentBookings.length === 0 ? (
                <div className="epf-empty">
                  <Msi name="event_busy" size={40} cls="epf-empty__ic" />
                  <h3 className="epf-empty__title">{t('employeeProfile.ops.ledger.empty')}</h3>
                  <p className="epf-empty__text">{t('employeeProfile.noBookingsSubtitle')}</p>
                </div>
              ) : (
                <>
                  <div className="epf-ledger">
                    {stats.recentBookings.map((b) => (
                      <Link
                        key={b._id}
                        to={`/bookings?booking=${encodeURIComponent(b._id)}`}
                        className="epf-entry"
                      >
                        <div className="epf-entry__l">
                          <span className="epf-entry__ic">
                            <Msi name="hotel" size={20} />
                          </span>
                          <div className="epf-entry__body">
                            <div className="epf-entry__row">
                              <span className="epf-entry__num" dir="ltr">
                                {b.bookingNumber || `#${b._id.slice(-6).toUpperCase()}`}
                              </span>
                              <StatusChip status={b.status} t={t} />
                            </div>
                            <span className="epf-entry__title">{b.hotelName || '—'}</span>
                            <span className="epf-entry__sub">
                              {b.clientName || '—'}
                              {b.checkIn ? ` • ${formatDate(b.checkIn)}` : ''}
                            </span>
                          </div>
                        </div>
                        <div className="epf-entry__r">
                          <span className="epf-entry__amt" dir="ltr">
                            {b.totalAmount != null && b.totalCurrency
                              ? formatMoney(b.totalAmount, b.totalCurrency, currencies)
                              : '—'}
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>
                  <div className="epf-ledgerfoot">
                    <span>
                      {t('employeeProfile.ops.ledger.showing').replace(
                        '{n}',
                        formatNumber(stats.recentBookings.length, 0),
                      )}
                    </span>
                    <Link to="/bookings" className="epf-link">
                      {t('employeeProfile.ops.ledger.viewAll')}
                      <Msi name="arrow_forward" size={16} />
                    </Link>
                  </div>
                </>
              )}
            </section>
          </div>

          {/* ── Side column ── */}
          <div className="epf-side">
            <section className="epf-panel">
              <div className="epf-panel__head">
                <div className="epf-panel__titlerow">
                  <span className="epf-panel__icon">
                    <Msi name="badge" size={18} />
                  </span>
                  <h2 className="epf-panel__title epf-panel__title--sm">
                    {t('employeeProfile.ops.details.title')}
                  </h2>
                </div>
              </div>
              <div className="epf-rows">
                <div className="epf-row">
                  <span className="epf-row__k">{t('employeeProfile.ops.field.position')}</span>
                  <span className="epf-row__v">{employee.position || t('employee.noDetails')}</span>
                </div>
                <div className="epf-row">
                  <span className="epf-row__k">{t('employeeProfile.ops.field.status')}</span>
                  <span className={`epf-row__v ${isArchived ? '' : 'epf-row__v--s'}`}>
                    {t(isArchived ? 'employeeProfile.ops.status.archived' : 'employeeProfile.ops.status.active')}
                  </span>
                </div>
                {employee.phone && (
                  <div className="epf-row">
                    <span className="epf-row__k">{t('employeeProfile.ops.field.phone')}</span>
                    <span className="epf-row__v" dir="ltr">{employee.phone}</span>
                  </div>
                )}
                {employee.email && (
                  <div className="epf-row">
                    <span className="epf-row__k">{t('employeeProfile.ops.field.email')}</span>
                    <span className="epf-row__v" dir="ltr">{employee.email}</span>
                  </div>
                )}
                <div className="epf-row">
                  <span className="epf-row__k">{t('employeeProfile.ops.field.hired')}</span>
                  <span className="epf-row__v">{employee.createdAt ? formatDate(employee.createdAt) : '—'}</span>
                </div>
                {employee.updatedAt && (
                  <div className="epf-row">
                    <span className="epf-row__k">{t('employeeProfile.ops.field.updated')}</span>
                    <span className="epf-row__v">{formatDate(employee.updatedAt)}</span>
                  </div>
                )}
              </div>
            </section>

            <section className="epf-panel">
              <div className="epf-panel__head">
                <div className="epf-panel__titlerow">
                  <span className="epf-panel__icon epf-panel__icon--s">
                    <Msi name="price_change" size={18} />
                  </span>
                  <h2 className="epf-panel__title epf-panel__title--sm">
                    {t('employeeProfile.ops.pay.title')}
                  </h2>
                </div>
                {collectionRate !== null && (
                  <span className="epf-panel__badge">
                    {t('employeeProfile.ops.pay.pct').replace('{pct}', formatNumber(collectionRate, 0))}
                  </span>
                )}
              </div>
              <div className="epf-pay">
                <div className="epf-pay__top">
                  <span className="epf-label epf-substrip__label">
                    {t('employeeProfile.ops.ss.collected')}
                  </span>
                  <span className="epf-pay__amount" dir="ltr">
                    {formatMoney(collectedBase, base, currencies)}
                  </span>
                </div>
                <div className="epf-progress">
                  <div
                    className="epf-progress__bar"
                    style={{ width: `${Math.max(0, Math.min(100, collectionRate ?? 0))}%` }}
                  />
                </div>
                <div className="epf-pay__labels">
                  <span dir="ltr">{formatMoney(collectedBase, base, currencies)}</span>
                  <span dir="ltr">{formatMoney(revenueBase, base, currencies)}</span>
                </div>
              </div>
              <div className="epf-rows" style={{ marginTop: '0.75rem' }}>
                <div className="epf-row">
                  <span className="epf-row__k">{t('employeeProfile.ops.pay.revenue')}</span>
                  <span className="epf-row__v" dir="ltr">{formatMoney(revenueBase, base, currencies)}</span>
                </div>
                <div className="epf-row">
                  <span className="epf-row__k">{t('employeeProfile.ops.pay.outstanding')}</span>
                  <span className="epf-row__v epf-row__v--p" dir="ltr">
                    {formatMoney(outstandingBase, base, currencies)}
                  </span>
                </div>
              </div>
            </section>

            <section className="epf-panel">
              <div className="epf-panel__head">
                <div className="epf-panel__titlerow">
                  <span className="epf-panel__icon epf-panel__icon--o">
                    <Msi name="donut_small" size={18} />
                  </span>
                  <h2 className="epf-panel__title epf-panel__title--sm">
                    {t('employeeProfile.ops.mix.title')}
                  </h2>
                </div>
                <span className="epf-panel__dot" aria-hidden="true" />
              </div>
              <div className="epf-mix">
                {(['paid', 'partial', 'unpaid'] as const).map((key) => {
                  const count = stats.byStatus[key];
                  const pct = stats.total > 0 ? (count / stats.total) * 100 : 0;
                  return (
                    <div key={key} className="epf-mixrow">
                      <div className="epf-mixrow__top">
                        <span className="epf-mixrow__label">
                          {t(`employeeProfile.ops.status.${key}`)}
                        </span>
                        <span className="epf-mixrow__val">{formatNumber(count, 0)}</span>
                      </div>
                      <div className="epf-mixrow__track">
                        <div
                          className={`epf-mixrow__bar epf-mixrow__bar--${key}`}
                          style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      ) : null}

      {/* ── Modals ── */}
      <EmployeeEditProfile
        open={editing}
        employee={employee}
        isMe={isMe}
        includeAgency={isMe && user?.role === 'admin'}
        onClose={() => setEditing(false)}
        onSaved={handleProfileSaved}
      />

      {canManage && (
        <ConfirmDialog
          open={confirmingRemove}
          title={t(linkedCount > 0 ? 'employee.deleteBlockedTitle' : 'employee.deleteTitle')}
          message={
            linkedCount > 0
              ? `${t('employee.deleteBlockedMessage').replace('{count}', String(linkedCount))}\n${employee?.fullName ?? ''}`
              : `${t('employee.deleteHint')}\n${employee?.fullName ?? ''}`
          }
          confirmLabel={t(linkedCount > 0 ? 'employee.archiveAction' : 'common.delete')}
          onConfirm={confirmRemove}
          onCancel={() => setConfirmingRemove(false)}
        />
      )}
    </div>
  );
}
