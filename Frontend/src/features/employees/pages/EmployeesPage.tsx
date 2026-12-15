import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { Employee } from '@/shared/types';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import {
  deleteEmployee,
  archiveEmployee,
  restoreEmployee,
} from '@/features/employees/employeesSlice';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useExchangeRates } from '@/features/exchangeRates/useExchangeRates';
import { useI18n } from '@/shared/hooks/useI18n';
import { useRecordPermissions } from '@/shared/hooks/useRecordPermissions';
import { EmployeeForm } from '@/features/employees/components/EmployeeForm';
import { ConfirmDialog, LoadMore, Msi } from '@/shared/components/ui';
import { linkedBookingsCount } from '@/shared/utils/employeeStats';
import { convertAmount } from '@/shared/utils/finance/currency';
import { formatDate, formatMoney, formatNumber, monthLabel } from '@/shared/utils/format';
import {
  AVATAR_TONES,
  PAGE_SIZE,
  buildChart,
  buildEmployeeAggs,
  buildFilteredAggs,
  buildPeak,
  buildRoleOptions,
  buildSortedAggs,
  buildTopPerformer,
  csvCell,
  downloadText,
  employeeRef,
  hashString,
  initials,
  lastMonthKeys,
  shortMonth,
  type EmpAgg,
  type FilterKey,
  type SortKey,
} from '@/features/employees/employeesView';
import './employeesPage.css';

export default function EmployeesPage() {
  const { t, lang } = useI18n();
  const dispatch = useAppDispatch();
  const { admin } = useRecordPermissions();
  const employees = useAppSelector((s) => s.employees.employees);
  const bookings = useAppSelector((s) => s.bookings.bookings);
  const base = useAppSelector((s) => s.settings.baseCurrency);
  const { rates } = useExchangeRates();
  const currencies = useCurrencies();
  const [searchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [filter, setFilter] = useState<FilterKey>('all');
  const [sort, setSort] = useState<SortKey>('profit');
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [deleting, setDeleting] = useState<Employee | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const monthKeys = useMemo(() => lastMonthKeys(12), []);

  /* URL deep-link: ?employee=<id> opens the edit form. */
  const didInitUrlParam = useRef(false);
  useEffect(() => {
    if (didInitUrlParam.current) return;
    didInitUrlParam.current = true;
    const id = searchParams.get('employee');
    if (!id) return;
    const found = employees.find((e) => e._id === id);
    if (found) {
      setEditing(found);
      setFormOpen(true);
    }
  }, [searchParams, employees]);

  const aggs: EmpAgg[] = useMemo(
    () => buildEmployeeAggs(employees, bookings, base, rates, monthKeys),
    [employees, bookings, base, rates, monthKeys],
  );

  /* ── KPIs ── */
  const activeCount = useMemo(() => employees.filter((e) => !e.archived).length, [employees]);
  const activeFilterCount =
    (search ? 1 : 0) + (roleFilter !== 'all' ? 1 : 0) + (filter !== 'all' ? 1 : 0);
  const archivedCount = employees.length - activeCount;
  const linkedCount = useMemo(() => linkedBookingsCount(employees, bookings), [employees, bookings]);
  const linkedPct = bookings.length > 0 ? (linkedCount / bookings.length) * 100 : null;

  const totalShareBase = useMemo(() => aggs.reduce((s, a) => s + a.shareBase, 0), [aggs]);

  const topPerformer = useMemo(() => buildTopPerformer(aggs), [aggs]);

  const topPerformerId = topPerformer?.employee._id ?? null;

  /* ── Roles present (real data) ── */
  const roleOptions = useMemo(() => buildRoleOptions(employees), [employees]);

  /* ── Filter + sort ── */
  const filtered = useMemo(
    () => buildFilteredAggs(aggs, filter, roleFilter, search),
    [aggs, filter, roleFilter, search],
  );

  const sorted = useMemo(() => buildSortedAggs(filtered, sort), [filtered, sort]);

  useEffect(() => {
    setVisible(PAGE_SIZE);
  }, [filtered, sort]);

  const shown = sorted.slice(0, visible);

  /* Keep a valid dossier selection (default: top performer, else first). */
  useEffect(() => {
    if (selectedId && aggs.some((a) => a.employee._id === selectedId)) return;
    setSelectedId(topPerformerId ?? aggs[0]?.employee._id ?? null);
  }, [aggs, selectedId, topPerformerId]);

  const selected = useMemo(
    () => aggs.find((a) => a.employee._id === selectedId) ?? null,
    [aggs, selectedId],
  );

  /* ── Dossier derived ── */
  const egpEquiv = selected
    ? convertAmount(selected.shareBase, base, 'EGP', rates)
    : null;
  const teamSharePct =
    selected && totalShareBase > 0 ? (selected.shareBase / totalShareBase) * 100 : null;
  const spotEgp = rates.EGP;

  const chart = useMemo(() => {
    if (!selected) return null;
    const values = selected.months.map((m) => m.value);
    return buildChart(values);
  }, [selected]);

  const peak = useMemo(() => buildPeak(selected), [selected]);

  /* ── Actions ── */
  const openAdd = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (employee: Employee) => {
    setEditing(employee);
    setFormOpen(true);
  };

  const toggleArchive = (employee: Employee) => {
    if (employee.archived) dispatch(restoreEmployee(employee._id));
    else dispatch(archiveEmployee(employee._id));
  };

  const confirmDelete = () => {
    if (!deleting) {
      setDeleting(null);
      return;
    }
    const linked = bookings.filter(
      (b) =>
        b.bookedById === deleting._id ||
        b.bookedBy === deleting.fullName ||
        b.secondEmployeeId === deleting._id ||
        b.secondEmployee === deleting.fullName,
    ).length;
    if (linked > 0) {
      if (deleting.archived) dispatch(restoreEmployee(deleting._id));
      else dispatch(archiveEmployee(deleting._id));
    } else {
      dispatch(deleteEmployee(deleting._id));
    }
    setDeleting(null);
  };

  const deletingLinkedCount = deleting
    ? bookings.filter(
        (b) =>
          b.bookedById === deleting._id ||
          b.bookedBy === deleting.fullName ||
          b.secondEmployeeId === deleting._id ||
          b.secondEmployee === deleting.fullName,
      ).length
    : 0;
  const deleteBlocked = deletingLinkedCount > 0;

  const resetFilters = () => {
    setSearch('');
    setRoleFilter('all');
    setFilter('all');
    setSort('profit');
  };

  const handleExport = () => {
    const header = [
      'Name',
      'Reference',
      'Position',
      'Role',
      'Phone',
      'Email',
      'Bookings',
      'Profit',
      base,
      'Status',
    ];
    const dataRows: string[][] = [header];
    for (const a of sorted) {
      dataRows.push([
        a.employee.fullName,
        employeeRef(a.employee._id),
        a.employee.position ?? '',
        a.employee.role ?? '',
        a.employee.phone ?? '',
        a.employee.email ?? '',
        String(a.bookingsCount),
        String(Math.round(a.shareBase * 100) / 100),
        base,
        a.employee.archived ? 'Archived' : 'Active',
      ]);
    }
    downloadText(
      `\ufeff${dataRows.map((r) => r.map(csvCell).join(',')).join('\r\n')}`,
      'Aviora-Employees.csv',
    );
  };

  const filterLabels: { key: FilterKey; label: string }[] = [
    { key: 'all', label: t('employees.ops.f.all') },
    { key: 'active', label: t('employees.ops.f.active') },
    { key: 'archived', label: t('employees.ops.f.archived') },
  ];
  const sortLabels: { key: SortKey; label: string }[] = [
    { key: 'profit', label: t('employees.ops.sort.profit') },
    { key: 'bookings', label: t('employees.ops.sort.bookings') },
    { key: 'seniority', label: t('employees.ops.sort.seniority') },
    { key: 'name', label: t('employees.ops.sort.name') },
  ];
  const labelForFilter = (k: FilterKey) => filterLabels.find((f) => f.key === k)?.label ?? k;
  const labelForSort = (k: SortKey) => sortLabels.find((f) => f.key === k)?.label ?? k;

  return (
    <div className="emp-root">
      {/* ── Header telemetry ── */}
      <header className="emp-head">
        <div>
          <div className="emp-head__crumbs emp-label">
            <span>{t('employees.ops.crumb1')}</span>
            <span className="emp-crumb--sep">/</span>
            <span>{t('employees.ops.crumb2')}</span>
            <span className="emp-crumb--sep">/</span>
            <span className="emp-crumb--active">{t('employees.ops.crumb3')}</span>
          </div>
          <div className="emp-head__main">
            <h1 className="emp-head__title">{t('employees.ops.title')}</h1>
            <span className="emp-head__badge">
              <span className="emp-head__badge-dot" aria-hidden="true" />
              {formatNumber(activeCount, 0)} {t('employees.ops.badge')}
            </span>
          </div>
          <p className="emp-head__sub">{t('employees.ops.subtitle')}</p>
        </div>
        <div className="emp-head__ctas">
          <button type="button" className="emp-cta emp-cta--soft" onClick={handleExport}>
            <Msi name="file_download" size={18} />
            {t('employees.ops.export')}
          </button>
          <button type="button" className="emp-cta emp-cta--primary" onClick={openAdd}>
            <Msi name="person_add" size={18} />
            {t('employees.ops.newEmployee')}
          </button>
        </div>
      </header>

      {/* ── KPI grid ── */}
      <section className="emp-stats">
        <article className="emp-stat">
          <span className="emp-stat__glow emp-stat__glow--p" aria-hidden="true" />
          <div className="emp-stat__top">
            <span className="emp-stat__label emp-label">{t('employees.ops.s1.label')}</span>
            <Msi name="groups" size={20} cls="emp-stat__ic emp-stat__ic--p" />
          </div>
          <div className="emp-stat__body">
            <div className="emp-stat__valuerow">
              <span className="emp-stat__value">{formatNumber(employees.length, 0)}</span>
              <span className="emp-stat__unit">{t('employees.ops.s1.unit')}</span>
            </div>
            <p className="emp-stat__sub">
              <span className="emp-stat__subok">
                {formatNumber(activeCount, 0)} {t('employees.ops.f.active')}
              </span>
              <span className="emp-stat__sep">•</span>
              <span>
                {formatNumber(archivedCount, 0)} {t('employees.ops.f.archived')}
              </span>
            </p>
          </div>
          <p className="emp-stat__foot">{t('employees.ops.s1.foot')}</p>
        </article>

        <article className="emp-stat">
          <span className="emp-stat__glow emp-stat__glow--s" aria-hidden="true" />
          <div className="emp-stat__top">
            <span className="emp-stat__label emp-label">{t('employees.ops.s2.label')}</span>
            <Msi name="military_tech" size={20} cls="emp-stat__ic emp-stat__ic--s" />
          </div>
          <div className="emp-stat__body">
            {topPerformer ? (
              <>
                <span className="emp-stat__name">{topPerformer.employee.fullName}</span>
                <div className="emp-stat__valuerow">
                  <span className="emp-stat__unit emp-stat__unit--t emp-code" dir="ltr">
                    {formatMoney(topPerformer.shareBase, base, currencies)}
                  </span>
                </div>
              </>
            ) : (
              <span className="emp-stat__value">—</span>
            )}
          </div>
          <p className="emp-stat__foot">
            {topPerformer
              ? t('employees.ops.card.handled').replace(
                  '{count}',
                  formatNumber(topPerformer.bookingsCount, 0),
                )
              : t('employees.ops.s2.none')}
          </p>
        </article>

        <article className="emp-stat">
          <span className="emp-stat__glow emp-stat__glow--t" aria-hidden="true" />
          <div className="emp-stat__top">
            <span className="emp-stat__label emp-label">{t('employees.ops.s3.label')}</span>
            <Msi name="account_balance_wallet" size={20} cls="emp-stat__ic emp-stat__ic--t" />
          </div>
          <div className="emp-stat__body">
            <div className="emp-stat__valuerow">
              <span className="emp-stat__value" dir="ltr">
                {formatMoney(totalShareBase, base, currencies)}
              </span>
              <span className="emp-stat__unit">{base}</span>
            </div>
            <p className="emp-stat__sub">
              <span className="emp-stat__subt">
                {(() => {
                  const egp = convertAmount(totalShareBase, base, 'EGP', rates);
                  return egp === null
                    ? t('employees.ops.dossier.noRate')
                    : t('employees.ops.s3.egp').replace(
                        '{amount}',
                        formatMoney(egp, 'EGP', currencies),
                      );
                })()}
              </span>
            </p>
          </div>
          <p className="emp-stat__foot">{t('employees.ops.s3.foot')}</p>
        </article>

        <article className="emp-stat">
          <span className="emp-stat__glow emp-stat__glow--pf" aria-hidden="true" />
          <div className="emp-stat__top">
            <span className="emp-stat__label emp-label">{t('employees.ops.s4.label')}</span>
            <Msi name="event_available" size={20} cls="emp-stat__ic emp-stat__ic--pf" />
          </div>
          <div className="emp-stat__body">
            <div className="emp-stat__valuerow">
              <span className="emp-stat__value">{formatNumber(linkedCount, 0)}</span>
            </div>
            <p className="emp-stat__sub">
              <span>
                {linkedPct !== null
                  ? t('employees.ops.s4.sub').replace('{pct}', formatNumber(linkedPct, 0))
                  : t('employees.ops.s4.none')}
              </span>
            </p>
          </div>
          <p className="emp-stat__foot">{t('employees.ops.s4.foot')}</p>
        </article>
      </section>

      {/* ── Search / filter toolbar ── */}
      <section className={`emp-toolbar${filtersOpen ? ' emp-toolbar--open' : ''}`}>
        <div className="emp-toolbar__row">
          <div className="emp-search">
            <Msi name="search" size={20} cls="emp-search__ic" />
            <input
              type="text"
              className="emp-search__input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('employees.ops.searchPlaceholder')}
            />
          </div>
          <div className="emp-controls" id="emp-filter-panel">
            <div className="emp-selectwrap">
              <select
                className="emp-select"
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                aria-label={t('employees.ops.filter.role')}
              >
                <option value="all">{t('employees.ops.filter.roleAll')}</option>
                {roleOptions.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <Msi name="expand_more" size={16} cls="emp-selectwrap__ic" />
            </div>
            <div className="emp-selectwrap">
              <select
                className="emp-select"
                value={filter}
                onChange={(e) => setFilter(e.target.value as FilterKey)}
                aria-label={t('employees.ops.filter.status')}
              >
                {filterLabels.map((f) => (
                  <option key={f.key} value={f.key}>
                    {labelForFilter(f.key)}
                  </option>
                ))}
              </select>
              <Msi name="expand_more" size={16} cls="emp-selectwrap__ic" />
            </div>
            <div className="emp-selectwrap">
              <select
                className="emp-select"
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
                aria-label={t('employees.ops.meta.sort')}
              >
                {sortLabels.map((s) => (
                  <option key={s.key} value={s.key}>
                    {t('employees.ops.meta.sort')}: {labelForSort(s.key)}
                  </option>
                ))}
              </select>
              <Msi name="swap_vert" size={16} cls="emp-selectwrap__ic" />
            </div>
          </div>
        </div>
        <button
          type="button"
          className="emp-toolbar__toggle"
          aria-expanded={filtersOpen}
          aria-controls="emp-filter-panel"
          onClick={() => setFiltersOpen((o) => !o)}
        >
          <Msi name="tune" size={16} />
          <span>{t('common.filters')}</span>
          {activeFilterCount > 0 && (
            <span className="emp-toolbar__badge">{formatNumber(activeFilterCount, 0)}</span>
          )}
          <Msi
            name="expand_more"
            size={18}
            cls={`emp-toolbar__chev${filtersOpen ? ' emp-toolbar__chev--on' : ''}`}
          />
        </button>
        <div className="emp-toolbar__foot">
          <div className="emp-toolbar__footleft">
            <span>
              {t('employees.ops.meta.showing')
                .replace('{shown}', formatNumber(filtered.length, 0))
                .replace('{total}', formatNumber(aggs.length, 0))}
            </span>
            <span>•</span>
            <button type="button" className="emp-toolbar__reset" onClick={resetFilters}>
              {t('employees.ops.reset')}
            </button>
          </div>
          <div className="emp-toolbar__sync">
            <span className="emp-toolbar__dot" aria-hidden="true" />
            {t('employees.ops.sync').replace('{count}', formatNumber(linkedCount, 0))}
          </div>
        </div>
      </section>

      {/* ── Roster + dossier ── */}
      <div className="emp-workspace">
        <div className="emp-main">
          <div className="emp-roster-head">
            <h2 className="emp-roster-title">{t('employees.ops.roster')}</h2>
            <span className="emp-roster-count">
              {formatNumber(sorted.length, 0)} / {formatNumber(aggs.length, 0)}
            </span>
          </div>

          {sorted.length === 0 ? (
            <div className="emp-empty">
              <Msi name="badge" size={40} cls="emp-empty__ic" />
              <h3 className="emp-empty__title">{t('employees.ops.empty.title')}</h3>
              <p className="emp-empty__text">{t('employees.ops.empty.subtitle')}</p>
              <button type="button" className="emp-cta emp-cta--primary emp-empty__btn" onClick={openAdd}>
                <Msi name="add" size={18} />
                {t('employees.ops.empty.action')}
              </button>
            </div>
          ) : (
            <>
              <div className="emp-grid">
                {shown.map((a) => {
                  const e = a.employee;
                  const archived = !!e.archived;
                  const tone = AVATAR_TONES[hashString(e._id) % AVATAR_TONES.length];
                  const isSelected = e._id === selectedId;
                  return (
                    <article
                      key={e._id}
                      className={`emp-card${archived ? ' emp-card--archived' : ''}${
                        isSelected ? ' emp-card--selected' : ''
                      }`}
                      onClick={() => setSelectedId(e._id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(ev) => {
                        if (ev.key === 'Enter' || ev.key === ' ') {
                          ev.preventDefault();
                          setSelectedId(e._id);
                        }
                      }}
                    >
                      <div className="emp-card__badges">
                        <span
                          className={`emp-badge ${
                            archived ? 'emp-badge--archived' : 'emp-badge--active'
                          }`}
                        >
                          {t(archived ? 'employees.ops.status.archived' : 'employees.ops.status.active')}
                        </span>
                        {e.role === 'admin' && (
                          <span className="emp-badge emp-badge--admin">
                            {t('employee.role.admin')}
                          </span>
                        )}
                      </div>

                      <div className="emp-card__top">
                        <span className={`emp-avatar emp-avatar--${tone}`} aria-hidden="true">
                          {initials(e.fullName)}
                        </span>
                        <div className="emp-card__body">
                          <h3 className="emp-card__name">
                            {e.fullName}
                            {e.role === 'admin' && (
                              <Msi name="verified" size={16} cls="emp-card__verified" />
                            )}
                          </h3>
                          <p className="emp-card__role">{e.position || t('employee.noDetails')}</p>
                          <p className="emp-card__id" dir="ltr">
                            {employeeRef(e._id)}
                          </p>
                        </div>
                      </div>

                      <div className="emp-card__figs">
                        <div>
                          <span className="emp-fig__label">{t('employees.ops.card.profit')}</span>
                          <span
                            className={`emp-fig__value${
                              archived ? ' emp-fig__value--muted' : ' emp-fig__value--t'
                            }`}
                            dir="ltr"
                          >
                            {formatMoney(a.shareBase, base, currencies)}
                          </span>
                        </div>
                        <div>
                          <span className="emp-fig__label">{t('employees.ops.card.bookings')}</span>
                          <span className="emp-fig__value" dir="ltr">
                            {formatNumber(a.bookingsCount, 0)}
                          </span>
                        </div>
                      </div>

                      <div className="emp-card__foot">
                        <span className="emp-card__contact">
                          {e.email ? (
                            <>
                              <Msi name="mail" size={14} cls="emp-card__contact-ic" />
                              <span dir="ltr">{e.email}</span>
                            </>
                          ) : e.phone ? (
                            <>
                              <Msi name="call" size={14} cls="emp-card__contact-ic" />
                              <span dir="ltr">{e.phone}</span>
                            </>
                          ) : (
                            <span>{t('employees.ops.card.noContact')}</span>
                          )}
                        </span>
                        <Link
                          to={`/employees/${encodeURIComponent(e._id)}`}
                          className="emp-card__link"
                          onClick={(ev) => ev.stopPropagation()}
                        >
                          {t('employees.ops.card.inspect')}
                          <Msi name="chevron_right" size={14} />
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>

              <LoadMore
                shown={shown.length}
                total={sorted.length}
                step={PAGE_SIZE}
                onLoadMore={() => setVisible((v) => v + PAGE_SIZE)}
                showingLabel={t('employee.showingOf')}
                loadMoreLabel={t('employee.loadMoreCount')}
              />
            </>
          )}
        </div>

        {/* ── Dossier ── */}
        <aside className="emp-side">
          {selected ? (
            <section className="emp-dossier">
              <div className="emp-dossier__head">
                <div className="emp-dossier__titlerow">
                  <span className="emp-dossier__pulse" aria-hidden="true" />
                  <span className="emp-dossier__title emp-label">
                    {t('employees.ops.dossier.title')}
                  </span>
                </div>
                <div className="emp-dossier__tools">
                  <button
                    type="button"
                    className="emp-tool"
                    title={t('employees.ops.dossier.print')}
                    aria-label={t('employees.ops.dossier.print')}
                    onClick={() => window.print()}
                  >
                    <Msi name="print" size={16} />
                  </button>
                  <button
                    type="button"
                    className="emp-tool"
                    title={t('common.edit')}
                    aria-label={`${t('common.edit')} ${selected.employee.fullName}`}
                    onClick={() => openEdit(selected.employee)}
                  >
                    <Msi name="edit" size={16} />
                  </button>
                  {admin && (
                    <>
                      <button
                        type="button"
                        className="emp-tool"
                        title={t(selected.employee.archived ? 'employee.restore' : 'employee.archive')}
                        aria-label={t(
                          selected.employee.archived ? 'employee.restore' : 'employee.archive',
                        )}
                        onClick={() => toggleArchive(selected.employee)}
                      >
                        <Msi name={selected.employee.archived ? 'unarchive' : 'archive'} size={16} />
                      </button>
                      <button
                        type="button"
                        className="emp-tool emp-tool--danger"
                        title={t('common.delete')}
                        aria-label={`${t('common.delete')} ${selected.employee.fullName}`}
                        onClick={() => setDeleting(selected.employee)}
                      >
                        <Msi name="delete" size={16} />
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="emp-profile">
                <span
                  className={`emp-avatar emp-avatar--lg emp-avatar--${
                    AVATAR_TONES[hashString(selected.employee._id) % AVATAR_TONES.length]
                  }`}
                  aria-hidden="true"
                >
                  {initials(selected.employee.fullName)}
                </span>
                <div className="emp-profile__body">
                  <div className="emp-profile__namerow">
                    <h3 className="emp-profile__name">{selected.employee.fullName}</h3>
                    {selected.employee.role === 'admin' && (
                      <span className="emp-profile__level">{t('employee.role.admin')}</span>
                    )}
                  </div>
                  <p className="emp-profile__role">
                    {selected.employee.position || t('employee.noDetails')}
                  </p>
                  <div className="emp-profile__contacts">
                    {selected.employee.email && (
                      <span className="emp-contact">
                        <Msi name="mail" size={12} />
                        <span dir="ltr">{selected.employee.email}</span>
                      </span>
                    )}
                    {selected.employee.phone && (
                      <span className="emp-contact">
                        <Msi name="call" size={12} />
                        <span dir="ltr">{selected.employee.phone}</span>
                      </span>
                    )}
                    <span className="emp-contact" dir="ltr">
                      <Msi name="badge" size={12} />
                      <span>{employeeRef(selected.employee._id)}</span>
                    </span>
                  </div>
                </div>
              </div>

              <div className="emp-metas">
                <div className="emp-meta-cell">
                  <span className="emp-meta-cell__label">{t('employees.ops.dossier.profit')}</span>
                  <span className="emp-meta-cell__value emp-meta-cell__value--t" dir="ltr">
                    {formatMoney(selected.shareBase, base, currencies)}
                  </span>
                  <span className="emp-meta-cell__sub emp-meta-cell__sub--s">
                    {teamSharePct !== null
                      ? t('employees.ops.dossier.vsTeam').replace(
                          '{pct}',
                          formatNumber(teamSharePct, 1),
                        )
                      : '—'}
                  </span>
                </div>
                <div className="emp-meta-cell">
                  <span className="emp-meta-cell__label">{t('employees.ops.dossier.egp')}</span>
                  <span className="emp-meta-cell__value" dir="ltr">
                    {egpEquiv !== null ? formatMoney(egpEquiv, 'EGP', currencies) : '—'}
                  </span>
                  <span className="emp-meta-cell__sub">
                    {spotEgp
                      ? t('employees.ops.dossier.spot').replace('{rate}', formatNumber(spotEgp, 2))
                      : t('employees.ops.dossier.noRate')}
                  </span>
                </div>
                <div className="emp-meta-cell">
                  <span className="emp-meta-cell__label">{t('employees.ops.dossier.bookings')}</span>
                  <span className="emp-meta-cell__value emp-meta-cell__value--s">
                    {formatNumber(selected.bookingsCount, 0)}
                  </span>
                  <span className="emp-meta-cell__sub">
                    {t('employees.ops.dossier.primary').replace(
                      '{count}',
                      formatNumber(selected.primaryCount, 0),
                    )}
                  </span>
                </div>
              </div>

              {/* Monthly profit trajectory — real per-employee share by month */}
              <div>
                <div className="emp-charthead">
                  <span className="emp-charthead__cap emp-label">
                    {t('employees.ops.dossier.chart')}
                  </span>
                  <span className="emp-charthead__peak">
                    {peak
                      ? t('employees.ops.dossier.peak').replace(
                          '{month}',
                          monthLabel(peak.key, lang),
                        )
                      : '—'}
                  </span>
                </div>
                <div className="emp-chartbox">
                  {chart ? (
                    <svg viewBox={`0 0 ${chart.w} ${chart.h}`} preserveAspectRatio="none" aria-hidden="true">
                      <defs>
                        <linearGradient id="empProfitGrad" x1="0" x2="0" y1="0" y2="1">
                          <stop offset="0%" stopColor="#93ccff" stopOpacity="0.45" />
                          <stop offset="100%" stopColor="#93ccff" stopOpacity="0" />
                        </linearGradient>
                      </defs>
                      <line stroke="#2d3449" strokeDasharray="3 3" strokeWidth="1" x1="0" x2={chart.w} y1="20" y2="20" />
                      <line stroke="#2d3449" strokeDasharray="3 3" strokeWidth="1" x1="0" x2={chart.w} y1="50" y2="50" />
                      <path d={chart.area} fill="url(#empProfitGrad)" />
                      <path d={chart.line} fill="none" stroke="#93ccff" strokeLinecap="round" strokeWidth="2.5" />
                      <circle cx={chart.last.x} cy={chart.last.y} r="4" fill="#93ccff" stroke="#0b1326" strokeWidth="2" />
                    </svg>
                  ) : null}
                </div>
                <div className="emp-chartbox__labels">
                  {[0, 2, 5, 7, 9, 11].map((i) =>
                    selected.months[i] ? (
                      <span key={i}>{shortMonth(selected.months[i].key, lang)}</span>
                    ) : null,
                  )}
                </div>
              </div>

              {/* Recent bookings ledger */}
              <div>
                <div className="emp-ledgerhead">
                  <span className="emp-ledgerhead__cap emp-label">
                    {t('employees.ops.dossier.ledger')}
                  </span>
                  <Link
                    to={`/employees/${encodeURIComponent(selected.employee._id)}`}
                    className="emp-ledgerhead__all"
                  >
                    {t('employees.ops.dossier.viewAll').replace(
                      '{count}',
                      formatNumber(selected.bookingsCount, 0),
                    )}
                  </Link>
                </div>
                {selected.recent.length === 0 ? (
                  <p className="emp-ledger__empty">{t('employees.ops.dossier.noBookings')}</p>
                ) : (
                  <div className="emp-ledger">
                    {selected.recent.map((b) => {
                      const remaining = b.totalAmount - b.amountPaid;
                      const status = remaining <= 0.001 ? 'paid' : b.amountPaid > 0.001 ? 'partial' : 'unpaid';
                      return (
                        <div className="emp-entry" key={b._id}>
                          <div className="emp-entry__l">
                            <Msi name="hotel" size={16} cls="emp-entry__ic" />
                            <div className="emp-entry__body">
                              <span className="emp-entry__title">
                                {b.bookingNumber ? `${b.bookingNumber} • ` : ''}
                                {b.hotelName}
                              </span>
                              <span className="emp-entry__sub">
                                {t('employees.ops.dossier.guest')}: {b.clientName} • {formatDate(b.checkIn)}
                              </span>
                            </div>
                          </div>
                          <div className="emp-entry__r">
                            <span className="emp-entry__amt" dir="ltr">
                              {formatMoney(
                                convertAmount(b.totalAmount, b.totalCurrency, base, rates),
                                base,
                                currencies,
                              )}
                            </span>
                            <span className={`emp-entry__status emp-entry__status--${status}`}>
                              {t(`employees.ops.status.${status}`)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="emp-dossier__actions">
                <Link to="/bookings" className="emp-daction emp-daction--primary">
                  <Msi name="add_task" size={16} />
                  <span>{t('employees.ops.dossier.assign')}</span>
                </Link>
                <Link
                  to={`/employees/${encodeURIComponent(selected.employee._id)}`}
                  className="emp-daction emp-daction--ghost"
                >
                  <Msi name="receipt_long" size={16} />
                  <span>{t('employees.ops.dossier.audit')}</span>
                </Link>
              </div>
            </section>
          ) : (
            <section className="emp-dossier emp-dossier--empty">
              <div className="emp-empty">
                <Msi name="badge" size={40} cls="emp-empty__ic" />
                <h3 className="emp-empty__title">{t('employees.ops.dossier.empty')}</h3>
                <p className="emp-empty__text">{t('employees.ops.dossier.emptySub')}</p>
              </div>
            </section>
          )}
        </aside>
      </div>

      <EmployeeForm open={formOpen} editing={editing} onClose={() => setFormOpen(false)} />

      <ConfirmDialog
        open={!!deleting}
        title={t(deleteBlocked ? 'employee.deleteBlockedTitle' : 'employee.deleteTitle')}
        message={
          deleteBlocked
            ? `${t('employee.deleteBlockedMessage').replace('{count}', String(deletingLinkedCount))}\n${deleting?.fullName ?? ''}`
            : `${t('employee.deleteHint')}\n${deleting?.fullName ?? ''}`
        }
        confirmLabel={t(deleteBlocked ? 'employee.archiveAction' : 'common.delete')}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
