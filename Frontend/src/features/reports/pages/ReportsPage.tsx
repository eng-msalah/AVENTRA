import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAppSelector } from '@/shared/store/hooks';
import { useI18n } from '@/shared/hooks/useI18n';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useExchangeRates } from '@/features/exchangeRates/useExchangeRates';
import { API_URL } from '@/shared/config';
import { printReportData } from '@/shared/utils/documents/reportPrint';
import { formatMoney, formatNumber } from '@/shared/utils/format';
import type { CurrencyCode } from '@/shared/types';
import { Msi } from '@/shared/components/ui/Msi';
import {
  REPORT_FORMATS,
  exportReportCSV,
  exportReportJSON,
  exportReportXLSX,
  fetchReportData,
  loadReportHistory,
  pushReportHistory,
  reportFilename,
  type ReportFormat,
  type ReportHistoryEntry,
} from '@/shared/utils/documents/reportExport';
import {
  FORMAT_META,
  LEDGERS,
  MONTHS_AR,
  MONTHS_EN,
  TABS,
  VERTICALS,
  agoLabel,
  buildCcyOptions,
  buildDateRange,
  buildLedgerRows,
  buildNowInfo,
  buildRecordsInScope,
  buildScope,
  buildVerticalNames,
  buildYears,
  syncToneClass,
  today,
  type LedgerDef,
  type LedgerRow,
  type PeriodMode,
  type RangeKey,
  type ReportLang,
  type ServiceType,
  type ScopeData,
} from '@/features/reports/reportsView';
import './reportsPage.css';

export default function ReportsPage() {
  const { t, lang } = useI18n();
  const user = useAppSelector((s) => s.auth.user);
  const baseCurrency = useAppSelector((s) => s.settings.baseCurrency);
  const syncStatus = useAppSelector((s) => s.sync.status);
  const bookings = useAppSelector((s) => s.bookings.bookings);
  const transfers = useAppSelector((s) => s.transfers.transfers);
  const excursions = useAppSelector((s) => s.excursions.excursions);
  const flights = useAppSelector((s) => s.flights.flights);
  const inquiries = useAppSelector((s) => s.inquiries.inquiries);
  const cars = useAppSelector((s) => s.cars.cars);
  const airlines = useAppSelector((s) => s.airlines.airlines);
  const { rates } = useExchangeRates();
  const currencies = useCurrencies();

  /* ── Header island state ─────────────────────────────────────── */
  const [range, setRange] = useState<RangeKey>('30d');
  const [reportCurrency, setReportCurrency] = useState<CurrencyCode>(
    () => (baseCurrency === 'EGP' || baseCurrency === 'EUR' ? baseCurrency : 'USD'),
  );

  /* ── Builder state ───────────────────────────────────────────── */
  const [serviceType, setServiceType] = useState<ServiceType>('all');
  const [reportLang, setReportLang] = useState<ReportLang>('en');
  const [periodMode, setPeriodMode] = useState<PeriodMode>('day');
  const [date, setDate] = useState(today);
  const [month, setMonth] = useState(() => new Date().getMonth() + 1);
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [approvedBy, setApprovedBy] = useState(() => user?.displayName || '');
  const [format, setFormat] = useState<ReportFormat>('pdf');

  /* ── Queue / run state ───────────────────────────────────────── */
  const [history, setHistory] = useState<ReportHistoryEntry[]>(() => loadReportHistory());
  const [tab, setTab] = useState('all');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [phase, setPhase] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
  const [phaseText, setPhaseText] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [ledgerError, setLedgerError] = useState<string | null>(null);
  const [queueError, setQueueError] = useState<string | null>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);

  /* ── Derived: header ranges / currency options ───────────────── */
  const nowInfo = useMemo(() => buildNowInfo(), []);

  const [from, to] = useMemo(() => buildDateRange(range), [range]);

  const ccyOptions = useMemo(
    () => buildCcyOptions(baseCurrency, currencies),
    [baseCurrency, currencies],
  );

  /* ── Scope aggregation ───────────────────────────────────────── */
  const scope = useMemo<ScopeData>(
    () =>
      buildScope(
        bookings,
        transfers,
        excursions,
        flights,
        inquiries,
        cars,
        reportCurrency,
        rates,
        from,
        to,
      ),
    [bookings, transfers, excursions, flights, inquiries, cars, reportCurrency, rates, from, to],
  );

  const recordsInScope = useMemo(
    () => buildRecordsInScope(serviceType, scope),
    [serviceType, scope],
  );

  /* ── Ledger rows ─────────────────────────────────────────────── */
  const ledgerRows = useMemo<LedgerRow[]>(
    () => buildLedgerRows(scope, t, reportCurrency, currencies, airlines),
    [scope, t, reportCurrency, currencies, airlines],
  );

  const visibleRows = tab === 'all' ? ledgerRows : ledgerRows.filter((r) => r.def.tab === tab);

  /* ── Export runner ───────────────────────────────────────────── */
  const runExport = useCallback(
    async (
      fmt: ReportFormat,
      opts?: { body?: Record<string, unknown>; serviceType?: ServiceType },
    ): Promise<string> => {
      let body = opts?.body;
      if (!body) {
        body = {
          type: periodMode === 'day' ? 'daily' : 'monthly',
          lang: reportLang,
          periodMode,
          serviceType: opts?.serviceType ?? serviceType,
          approvedBy: approvedBy || user?.displayName || '',
          baseCurrency: reportCurrency,
          rates,
        };
        if (periodMode === 'day') body.date = date;
        if (periodMode === 'month') {
          body.month = month;
          body.year = year;
        }
        if (periodMode === 'year') body.year = year;
      }

      const data = await fetchReportData(API_URL, body);
      if (fmt === 'pdf') printReportData(data);
      else if (fmt === 'csv') exportReportCSV(data);
      else if (fmt === 'json') exportReportJSON(data);
      else await exportReportXLSX(data);

      const entry: ReportHistoryEntry = {
        id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
        name: reportFilename(data, fmt),
        at: new Date().toISOString(),
        format: fmt,
        approvedBy: String(body.approvedBy ?? ''),
        period: data.period,
        body,
      };
      setHistory(pushReportHistory(entry));
      return entry.name;
    },
    [periodMode, reportLang, serviceType, approvedBy, user, reportCurrency, rates, date, month, year],
  );

  const running = busyKey !== null || phase === 'busy';

  const runLedger = useCallback(
    async (def: LedgerDef, fmt: ReportFormat) => {
      if (running) return;
      setBusyKey(`${def.key}:${fmt}`);
      setLedgerError(null);
      try {
        await runExport(fmt, { serviceType: def.serviceType });
      } catch (err) {
        console.error('Ledger export failed:', err);
        setLedgerError(t('reports.b.failed'));
      } finally {
        setBusyKey(null);
      }
    },
    [running, runExport, t],
  );

  const rerunEntry = useCallback(
    async (entry: ReportHistoryEntry) => {
      if (running) return;
      setBusyKey(entry.id);
      setQueueError(null);
      try {
        await runExport(entry.format, { body: entry.body });
      } catch (err) {
        console.error('Queue re-run failed:', err);
        setQueueError(t('reports.b.failed'));
      } finally {
        setBusyKey(null);
      }
    },
    [running, runExport, t],
  );

  const shareEntry = useCallback((entry: ReportHistoryEntry) => {
    const p = navigator.clipboard?.writeText(entry.name);
    if (!p) return;
    void p
      .then(() => {
        setCopiedId(entry.id);
        const id = window.setTimeout(() => setCopiedId((c) => (c === entry.id ? null : c)), 1500);
        timers.current.push(id);
      })
      .catch(() => undefined);
  }, []);

  /* ── Compile button (design's phased progress) ───────────────── */
  const compile = useCallback(async () => {
    if (running) return;
    const started = Date.now();
    setPhase('busy');
    setPhaseText(t('reports.b.ph1'));
    const id1 = window.setTimeout(
      () => setPhaseText(`${t('reports.b.ph2Formatting')} ${t(FORMAT_META[format].labelKey)}...`),
      900,
    );
    timers.current.push(id1);
    try {
      await runExport(format);
      const wait = Math.max(0, 1700 - (Date.now() - started));
      await new Promise<void>((resolve) => {
        const id = window.setTimeout(resolve, wait);
        timers.current.push(id);
      });
      setPhase('done');
      setPhaseText(t('reports.b.done'));
      const id2 = window.setTimeout(() => {
        setPhase('idle');
        setPhaseText('');
      }, 3000);
      timers.current.push(id2);
    } catch (err) {
      console.error('Report compile failed:', err);
      const wait = Math.max(0, 1700 - (Date.now() - started));
      await new Promise<void>((resolve) => {
        const id = window.setTimeout(resolve, wait);
        timers.current.push(id);
      });
      setPhase('error');
      setPhaseText(t('reports.b.failed'));
      const id3 = window.setTimeout(() => {
        setPhase('idle');
        setPhaseText('');
      }, 4000);
      timers.current.push(id3);
    }
  }, [running, runExport, format, t]);

  /* ── Small interactions ──────────────────────────────────────── */
  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const toggleVertical = (id: Exclude<ServiceType, 'all'>) => {
    setServiceType((prev) => (prev === 'all' ? id : prev === id ? 'all' : id));
  };

  const monthLabels = lang === 'ar' ? MONTHS_AR : MONTHS_EN;
  const years = useMemo(() => buildYears(), []);

  const last = history[0];
  const activeCount = [scope.bk.length, scope.fl.length, scope.tr.length, scope.ex.length].filter((n) => n > 0).length;
  const verticalNames = buildVerticalNames(scope, t);
  const yieldPct = scope.bkRevenue > 0 ? (scope.bkProfit / scope.bkRevenue) * 100 : null;
  const syncTone = syncToneClass(syncStatus);

  const compileIcon =
    phase === 'busy' ? 'sync' : phase === 'done' ? 'check_circle' : phase === 'error' ? 'error' : 'download_for_offline';

  return (
    <div className="rpc-root">
      <div className="rpc-shell">
        {/* ── Breadcrumb + title + control island ───────────────── */}
        <header className="rpc-top">
          <div className="rpc-top__text">
            <div className="rpc-crumbs">
              <span>{t('reports.console.crumbRoot')}</span>
              <span className="rpc-crumbs__sep">//</span>
              <span>{t('reports.console.crumbMid')}</span>
              <span className="rpc-crumbs__sep">//</span>
              <span className="rpc-crumbs__hi">{t('reports.console.crumbLeaf')}</span>
            </div>
            <h1 className="rpc-top__title">{t('reports.console.title')}</h1>
            <p className="rpc-top__sub">{t('reports.console.subtitle')}</p>
          </div>

          <div className="rpc-top__island">
            <div className="rpc-seg" role="group" aria-label={t('reports.b.baseCcy')}>
              {ccyOptions.map((o) => (
                <button
                  key={o.code}
                  type="button"
                  className={`rpc-seg__btn${reportCurrency === o.code ? ' rpc-seg__btn--active' : ''}`}
                  onClick={() => setReportCurrency(o.code)}
                >
                  {`${o.code} (${o.symbol})`}
                </button>
              ))}
            </div>

            <div className="rpc-seg" role="group">
              <button
                type="button"
                className={`rpc-seg__btn rpc-seg__btn--range${range === '30d' ? ' rpc-seg__btn--active' : ''}`}
                onClick={() => setRange('30d')}
              >
                <Msi name="calendar_today" size={14} />
                <span>{t('reports.console.range30')}</span>
              </button>
              <button
                type="button"
                className={`rpc-seg__btn rpc-seg__btn--range${range === 'q' ? ' rpc-seg__btn--active' : ''}`}
                onClick={() => setRange('q')}
              >
                {`Q${nowInfo.quarter} FY${nowInfo.year}`}
              </button>
              <button
                type="button"
                className={`rpc-seg__btn rpc-seg__btn--range${range === 'ytd' ? ' rpc-seg__btn--active' : ''}`}
                onClick={() => setRange('ytd')}
              >
                {`YTD ${nowInfo.year}`}
              </button>
            </div>

            <button type="button" className="rpc-hbtn" onClick={() => scrollTo('report-queue')}>
              <Msi name="schedule" size={18} cls="rpc-hbtn__ic" />
              <span>{`${t('reports.console.recent')} (${history.length})`}</span>
            </button>

            <button type="button" className="rpc-hbtn rpc-hbtn--gen" onClick={() => scrollTo('report-builder')}>
              <Msi name="tune" size={18} cls="rpc-hbtn__ic" />
              <span>{t('reports.console.generate')}</span>
            </button>
          </div>
        </header>

        {/* ── Aggregate telemetry quad ──────────────────────────── */}
        <section className="rpc-stats" aria-label={t('reports.console.title')}>
          <div className="rpc-stat">
            <div>
              <div className="rpc-stat__row">
                <span className="rpc-stat__label">{t('reports.console.statVolume')}</span>
                <span className="rpc-stat__ic rpc-stat__ic--primary">
                  <Msi name="payments" size={18} />
                </span>
              </div>
              <div className="rpc-stat__valrow">
                <span className="rpc-stat__value">{formatMoney(scope.totalGross, reportCurrency, currencies)}</span>
                <span className="rpc-stat__chip rpc-stat__chip--primary">{reportCurrency}</span>
              </div>
            </div>
            <div className="rpc-stat__foot">
              <span className="rpc-stat__footl">{`${formatNumber(scope.totalRecords, 0)} ${t('reports.console.recordsIndexed')}`}</span>
              <span className={`rpc-stat__footr${syncTone}`}>
                <span className="rpc-dot" />
                <span>{t(`sync.${syncStatus}`)}</span>
              </span>
            </div>
          </div>

          <div className="rpc-stat">
            <div>
              <div className="rpc-stat__row">
                <span className="rpc-stat__label">{t('reports.console.statServices')}</span>
                <span className="rpc-stat__ic rpc-stat__ic--secondary">
                  <Msi name="hub" size={18} />
                </span>
              </div>
              <div className="rpc-stat__valrow">
                <span className="rpc-stat__value">{`${activeCount} ${t('reports.console.verticals')}`}</span>
                <span className="rpc-stat__chip rpc-stat__chip--secondary">{t('reports.console.active')}</span>
              </div>
            </div>
            <div className="rpc-stat__foot">
              <span className="rpc-stat__footl">{verticalNames.join(', ') || t('reports.l.noRecords')}</span>
              <span className="rpc-stat__footr rpc-stat__footr--plain">
                <span>{`${formatNumber(scope.totalRecords, 0)} ${t('reports.console.rows')}`}</span>
              </span>
            </div>
          </div>

          <div className="rpc-stat">
            <div>
              <div className="rpc-stat__row">
                <span className="rpc-stat__label">{t('reports.console.statYield')}</span>
                <span className="rpc-stat__ic rpc-stat__ic--tertiary">
                  <Msi name="query_stats" size={18} />
                </span>
              </div>
              <div className="rpc-stat__valrow">
                <span className="rpc-stat__value">{yieldPct === null ? '\u2014' : `${formatNumber(yieldPct, 1)}%`}</span>
                <span className="rpc-stat__chip rpc-stat__chip--tertiary">{t('reports.console.net')}</span>
              </div>
            </div>
            <div className="rpc-stat__foot">
              <span className="rpc-stat__footl">{`${t('reports.console.profit')} ${formatMoney(scope.bkProfit, reportCurrency, currencies)}`}</span>
              <span className="rpc-stat__footr rpc-stat__footr--plain">
                <span>{`${formatNumber(scope.bk.length, 0)} ${t('dashboard.bookings')}`}</span>
              </span>
            </div>
          </div>

          <div className="rpc-stat">
            <div>
              <div className="rpc-stat__row">
                <span className="rpc-stat__label">{t('reports.console.statPipeline')}</span>
                <span className="rpc-stat__ic rpc-stat__ic--fixeddim">
                  <Msi name="cloud_sync" size={18} />
                </span>
              </div>
              <div className="rpc-stat__valrow">
                <span className="rpc-stat__value">{formatNumber(history.length, 0)}</span>
                <span className="rpc-stat__unit">{t('reports.console.runsTotal')}</span>
              </div>
            </div>
            <div className="rpc-stat__foot">
              <span className="rpc-stat__footl">
                {last ? `${t('reports.q.generated')} ${agoLabel(last.at, lang)}` : t('reports.console.noRunsYet')}
              </span>
              <span className="rpc-stat__footr rpc-stat__footr--plain">
                <span>{t('reports.console.ready')}</span>
              </span>
            </div>
          </div>
        </section>

        {/* ── Cross-service intelligence ledgers ────────────────── */}
        <section className="rpc-ledgers" aria-label={t('reports.console.ledgersTitle')}>
          <div className="rpc-ledgers__head">
            <div className="rpc-ledgers__id">
              <span className="rpc-ledgers__ic">
                <Msi name="dataset" size={20} />
              </span>
              <div>
                <h2 className="rpc-ledgers__title">{t('reports.console.ledgersTitle')}</h2>
                <p className="rpc-ledgers__sub">{t('reports.console.ledgersSub')}</p>
              </div>
            </div>
            <div className="rpc-tabs" role="tablist">
              {TABS.map((tb) => (
                <button
                  key={tb.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === tb.id}
                  className={`rpc-tab${tab === tb.id ? ' rpc-tab--active' : ''}`}
                  onClick={() => setTab(tb.id)}
                >
                  {tb.id === 'all' ? `${t(tb.labelKey)} (${LEDGERS.length})` : t(tb.labelKey)}
                </button>
              ))}
            </div>
          </div>

          <div className="rpc-ledgers__rows">
            {visibleRows.map((row) => (
              <div key={row.def.key} className="rpc-ledger">
                <div className="rpc-ledger__main">
                  <span className={`rpc-ledger__ic rpc-ledger__ic--${row.def.tone}`}>
                    <Msi name={row.def.icon} size={24} />
                  </span>
                  <div className="rpc-ledger__info">
                    <div className="rpc-ledger__titlerow">
                      <span className="rpc-ledger__name">{t(row.def.nameKey)}</span>
                      <span className={`rpc-ledger__badge rpc-ledger__badge--${row.def.badgeTone}`}>{row.badge}</span>
                      <span className="rpc-ledger__code">{row.code}</span>
                    </div>
                    <p className="rpc-ledger__desc">{row.desc}</p>
                    <div className="rpc-ledger__stats">
                      {row.stats.map((s) => (
                        <span key={s.label}>
                          {`${s.label}: `}
                          <strong className={`rpc-ledger__v${s.tone ? ` rpc-ledger__v--${s.tone}` : ''}`}>{s.value}</strong>
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="rpc-ledger__acts">
                  {row.def.actions.map((a, i) => {
                    const ic = i === 0 ? 'picture_as_pdf' : i === 1 ? 'table_view' : 'data_object';
                    const icCls = i === 0 ? 'rpc-lact__ic--pdf' : i === 1 ? 'rpc-lact__ic--xlsx' : 'rpc-lact__ic--csv';
                    const k = `${row.def.key}:${a.fmt}`;
                    return (
                      <button
                        key={a.fmt}
                        type="button"
                        className="rpc-lact"
                        disabled={running}
                        title={busyKey === k ? t('reports.b.ph1') : undefined}
                        onClick={() => void runLedger(row.def, a.fmt)}
                      >
                        <Msi name={ic} size={16} cls={`rpc-lact__ic ${icCls}`} />
                        <span>{t(a.labelKey)}</span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    className={`rpc-lact rpc-lact--run${busyKey === `run:${row.def.key}` ? ' is-busy' : ''}`}
                    disabled={running}
                    onClick={() => void runLedger(row.def, format)}
                  >
                    <Msi name={busyKey === `run:${row.def.key}` ? 'sync' : 'download'} size={16} cls="rpc-lact__ic" />
                    <span>{t('reports.a.compileRun')}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>

          {ledgerError && <p className="rpc-inline-error">{ledgerError}</p>}
        </section>

        {/* ── Configurator + queue ──────────────────────────────── */}
        <div className="rpc-builder" id="report-builder">
          {/* Left — custom query engine */}
          <div className="rpc-panel rpc-panel--left">
            <div className="rpc-panel__head">
              <div className="rpc-panel__titlegroup">
                <Msi name="architecture" size={20} cls="rpc-panel__ic" />
                <span className="rpc-panel__title">{t('reports.b.engineTitle')}</span>
              </div>
              <span className="rpc-panel__code">TELEMETRY_ENGINE_V3 // ACTIVE</span>
            </div>

            <div className="rpc-steps">
              <div className="rpc-step">
                <span className="rpc-step__label">{t('reports.b.stepVerticals')}</span>
                <div className="rpc-vgrid">
                  {VERTICALS.map((v) => (
                    <label key={v.id} className="rpc-vpick">
                      <input
                        type="checkbox"
                        checked={serviceType === 'all' || serviceType === v.id}
                        onChange={() => toggleVertical(v.id)}
                      />
                      <span>{t(v.labelKey)}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="rpc-step">
                <div className="rpc-step__pair">
                  <div className="rpc-step">
                    <span className="rpc-step__label">{t('reports.b.stepEdition')}</span>
                    <select
                      className="rpc-select"
                      value={reportLang}
                      onChange={(e) => setReportLang(e.target.value as ReportLang)}
                    >
                      <option value="en">{t('reports.b.editionEn')}</option>
                      <option value="ar">{t('reports.b.editionAr')}</option>
                    </select>
                  </div>
                  <div className="rpc-step">
                    <span className="rpc-step__label">{t('reports.b.stepInterval')}</span>
                    <select
                      className="rpc-select"
                      value={periodMode}
                      onChange={(e) => setPeriodMode(e.target.value as PeriodMode)}
                    >
                      <option value="day">{t('reports.b.intervalDay')}</option>
                      <option value="month">{t('reports.b.intervalMonth')}</option>
                      <option value="year">{t('reports.b.intervalYear')}</option>
                    </select>
                  </div>
                </div>

                <div className="rpc-period">
                  <div className={`rpc-period__row${periodMode === 'year' ? ' rpc-period__row--single' : ''}`}>
                    {periodMode === 'day' && (
                      <label className="rpc-field">
                        <span className="rpc-field__label">{t('dashboard.reportDate')}</span>
                        <input type="date" className="rpc-input" value={date} onChange={(e) => setDate(e.target.value)} />
                      </label>
                    )}
                    {periodMode === 'month' && (
                      <>
                        <label className="rpc-field">
                          <span className="rpc-field__label">{t('dashboard.reportMonth')}</span>
                          <select
                            className="rpc-select"
                            value={month}
                            onChange={(e) => setMonth(Number(e.target.value))}
                          >
                            {monthLabels.map((m, i) => (
                              <option key={i + 1} value={i + 1}>
                                {m}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="rpc-field">
                          <span className="rpc-field__label">{t('dashboard.reportYear')}</span>
                          <select
                            className="rpc-select"
                            value={year}
                            onChange={(e) => setYear(Number(e.target.value))}
                          >
                            {years.map((y) => (
                              <option key={y} value={y}>
                                {y}
                              </option>
                            ))}
                          </select>
                        </label>
                      </>
                    )}
                    {periodMode === 'year' && (
                      <label className="rpc-field">
                        <span className="rpc-field__label">{t('dashboard.reportYear')}</span>
                        <select className="rpc-select" value={year} onChange={(e) => setYear(Number(e.target.value))}>
                          {years.map((y) => (
                            <option key={y} value={y}>
                              {y}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                  </div>
                </div>
              </div>

              <div className="rpc-step">
                <span className="rpc-step__label">{t('reports.b.stepSignOff')}</span>
                <input
                  type="text"
                  className="rpc-input"
                  value={approvedBy}
                  onChange={(e) => setApprovedBy(e.target.value)}
                  placeholder={t('dashboard.reportApprovedByPlaceholder')}
                />
              </div>

              <div className="rpc-step">
                <span className="rpc-step__label">{t('reports.b.stepFormat')}</span>
                <div className="rpc-fgrid">
                  {REPORT_FORMATS.map((fmt) => {
                    const meta = FORMAT_META[fmt];
                    const active = format === fmt;
                    return (
                      <button
                        key={fmt}
                        type="button"
                        aria-pressed={active}
                        className={`rpc-fcard${active ? ' rpc-fcard--active' : ''}`}
                        onClick={() => setFormat(fmt)}
                      >
                        <Msi name={meta.icon} size={24} cls={`rpc-fcard__ic${meta.iconCls ? ` ${meta.iconCls}` : ''}`} />
                        <span className="rpc-fcard__label">{t(meta.labelKey)}</span>
                        <span className="rpc-fcard__sub">{t(meta.subKey)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="rpc-panel__foot">
              <div className="rpc-panel__meta">
                <Msi name="verified_user" size={16} cls="rpc-panel__meta-ic" />
                <span>
                  {`${formatNumber(recordsInScope, 0)} ${t('reports.b.recordsInScope')} \u2022 ${t('reports.b.baseCcy')} ${reportCurrency}`}
                </span>
              </div>
              <button
                type="button"
                disabled={running}
                className={`rpc-compile${phase === 'done' ? ' rpc-compile--done' : ''}${phase === 'error' ? ' rpc-compile--error' : ''}${phase === 'busy' ? ' is-busy' : ''}`}
                onClick={() => void compile()}
              >
                <Msi name={compileIcon} size={20} cls="rpc-compile__ic" />
                <span>{phaseText || t('reports.b.compile')}</span>
              </button>
            </div>
          </div>

          {/* Right — generated queue */}
          <div className="rpc-panel rpc-panel--right" id="report-queue">
            <div className="rpc-panel__head">
              <div className="rpc-panel__titlegroup">
                <Msi name="inventory_2" size={20} cls="rpc-panel__ic rpc-panel__ic--secondary" />
                <span className="rpc-panel__title">{t('reports.q.title')}</span>
              </div>
              <span className="rpc-panel__glow" />
            </div>

            {history.length === 0 ? (
              <div className="rpc-queue__empty">{t('reports.q.empty')}</div>
            ) : (
              <div className="rpc-queue">
                {history.slice(0, 6).map((entry) => {
                  const ic =
                    entry.format === 'pdf' ? 'picture_as_pdf' : entry.format === 'xlsx' ? 'table_view' : 'data_object';
                  const sub = [
                    entry.format.toUpperCase(),
                    `${t('reports.q.generated')} ${agoLabel(entry.at, lang)}`,
                    entry.approvedBy,
                  ]
                    .filter(Boolean)
                    .join(' \u2022 ');
                  return (
                    <div key={entry.id} className="rpc-file">
                      <div className="rpc-file__id">
                        <Msi name={ic} size={20} cls={`rpc-file__ic rpc-file__ic--${entry.format}`} />
                        <div className="rpc-file__meta">
                          <span className="rpc-file__name" title={entry.name}>
                            {entry.name}
                          </span>
                          <span className="rpc-file__sub">{sub}</span>
                        </div>
                      </div>
                      <div className="rpc-file__acts">
                        <button
                          type="button"
                          className="rpc-iconbtn"
                          title={t('reports.q.download')}
                          disabled={running}
                          onClick={() => void rerunEntry(entry)}
                        >
                          <Msi name="download" size={16} cls="rpc-iconbtn__ic" />
                        </button>
                        <button
                          type="button"
                          className="rpc-iconbtn rpc-iconbtn--muted"
                          title={copiedId === entry.id ? t('reports.q.copied') : t('reports.q.share')}
                          onClick={() => shareEntry(entry)}
                        >
                          <Msi name={copiedId === entry.id ? 'check' : 'share'} size={16} cls="rpc-iconbtn__ic" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {queueError && <p className="rpc-inline-error">{queueError}</p>}

            <div className="rpc-lastcard">
              <div className="rpc-lastcard__head">
                <span className="rpc-lastcard__label">
                  <span className="rpc-ping">
                    <span className="rpc-ping__ring" />
                    <span className="rpc-ping__core" />
                  </span>
                  {t('reports.q.recentActivity')}
                </span>
                <span className="rpc-lastcard__status">{history.length ? t('reports.q.active') : t('reports.q.idle')}</span>
              </div>
              <p className="rpc-lastcard__body">
                {last ? (
                  <>
                    <strong>{last.name}</strong>
                    {` \u00b7 ${agoLabel(last.at, lang)}`}
                  </>
                ) : (
                  t('reports.q.noRunsYet')
                )}
              </p>
              {last && (
                <span className="rpc-lastcard__dist">
                  {`${t('dashboard.reportApprovedBy')} ${last.approvedBy || '\u2014'} \u2022 ${t('reports.q.edition')} ${last.body.lang === 'ar' ? 'AR' : 'EN'}`}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
