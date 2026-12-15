import { useEffect, useMemo, useRef, useState } from 'react';
import { useAppSelector } from '@/shared/store/hooks';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useGetRatesQuery } from '@/features/exchangeRates/exchangeRatesApi';
import { useI18n } from '@/shared/hooks/useI18n';
import { convertAmount, type RateMap } from '@/shared/utils/finance/currency';
import { currencySymbol, formatMoney, formatNumber } from '@/shared/utils/format';
import { Msi } from '@/shared/components/ui/Msi';
import {
  backfillRateHistory,
  loadRateHistory,
  recordRateSample,
  type RateDaySample,
} from '@/shared/utils/finance/rateHistory';
import type { Currency, CurrencyCode } from '@/shared/types';
import { Popover } from '@/shared/components/ui/Popover';
import { useCloseOnScroll } from '@/shared/components/ui/useCloseOnScroll';
import { useClickOutside } from '@/shared/components/ui/useClickOutside';
import { usePopupPlacement } from '@/shared/components/ui/usePopupPlacement';
import './converterPage.css';
import {
  PRESETS,
  agoText,
  buildMatrixCodes,
  buildTrend,
  buildVolFoot,
  buildVolSpark,
  buildVolVariance,
  currencyName,
  isStale,
  smartRateText,
} from '@/features/exchangeRates/converterView';

/**
 * Standalone currency-converter tool. Rates come from the shared RTK Query
 * cache and are refreshed aggressively while this page is open (30s polling +
 * refetch on window focus), so the numbers stay effectively live.
 */

/* ── Currency picker (custom dropdown with search) ──────────────── */
function CurrencyPicker({
  value,
  onChange,
  currencies,
  lang,
  t,
  label,
  tone = 'from',
}: {
  value: CurrencyCode;
  onChange: (code: CurrencyCode) => void;
  currencies: Currency[];
  lang: string;
  t: (k: string) => string;
  label: string;
  tone?: 'from' | 'to';
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const boxRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const active = currencies.find((c) => c.code === value);
  const options = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return currencies;
    return currencies.filter(
      (c) => c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q),
    );
  }, [currencies, query]);

  const { up, dx, dy } = usePopupPlacement(open, boxRef, menuRef, { fixed: true });
  useCloseOnScroll(open, boxRef, () => setOpen(false), menuRef);
  useClickOutside(open, boxRef, () => setOpen(false), menuRef);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const choose = (code: CurrencyCode) => {
    onChange(code);
    setOpen(false);
    setQuery('');
  };

  return (
    <div className="cnv-pick" ref={boxRef}>
      <button
        type="button"
        className="cnv-pick__face"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
      >
        <span className="cnv-pick__l">
          <span className={`cnv-pick__avatar${tone === 'to' ? ' cnv-pick__avatar--to' : ''}`}>
            {active?.symbol || value}
          </span>
          <span className="cnv-pick__meta">
            <span className="cnv-pick__code" dir="ltr">
              {value}
            </span>
            <span className="cnv-pick__name">{currencyName(active, lang)}</span>
          </span>
        </span>
        <Msi name="expand_more" size={20} cls="cnv-pick__caret" />
      </button>

      {open && (
        <Popover open={open} triggerRef={boxRef}>
        <div
          ref={menuRef}
          className={`cnv-pop ${up ? 'cnv-pop--up' : ''}`}
          style={dx || dy ? { transform: `translate(${dx}px, ${dy}px)` } : undefined}
          role="listbox"
        >
          <div className="cnv-pop__search">
            <Msi name="search" size={16} />
            <input
              autoFocus
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('converter.ops.search')}
            />
          </div>
          <div className="cnv-pop__list">
            {options.length === 0 ? (
              <p className="cnv-pop__none">{t('converter.ops.noMatch')}</p>
            ) : (
              options.map((c) => (
                <button
                  type="button"
                  key={c.code}
                  role="option"
                  aria-selected={c.code === value}
                  className={`cnv-pop__opt${c.code === value ? ' cnv-pop__opt--active' : ''}`}
                  onClick={() => choose(c.code)}
                >
                  <span className="cnv-pop__opt-sym">{c.symbol || c.code}</span>
                  <span className="cnv-pop__opt-code" dir="ltr">
                    {c.code}
                  </span>
                  <span className="cnv-pop__opt-name">{currencyName(c, lang)}</span>
                </button>
              ))
            )}
          </div>
        </div>
        </Popover>
      )}
    </div>
  );
}

/* ── Page ───────────────────────────────────────────────────────── */
export default function ConverterPage() {
  const { t, lang } = useI18n();
  const base = useAppSelector((s) => s.settings.baseCurrency);
  const lastFetchedAt = useAppSelector((s) => s.exchangeRates.lastFetchedAt);
  const currencies = useCurrencies();

  // Aggressive refresh only while the converter is mounted.
  const query = useGetRatesQuery(undefined, {
    pollingInterval: 30_000,
    refetchOnFocus: true,
  });
  const rates: RateMap = query.data?.rates ?? {};
  const source = query.data?.source ?? 'open.er-api.com';

  const [amount, setAmount] = useState('5000');
  const [from, setFrom] = useState<CurrencyCode>(base);
  const [to, setTo] = useState<CurrencyCode>(base === 'USD' ? 'EGP' : 'USD');
  const [copied, setCopied] = useState(false);
  const [alertDismissed, setAlertDismissed] = useState(false);
  const [history, setHistory] = useState<RateDaySample[]>(() => loadRateHistory());

  // Backfill recent days from the dated rate CDN so the trend has real
  // history on first load instead of waiting days for local samples.
  useEffect(() => {
    let cancelled = false;
    void backfillRateHistory(7).then((list) => {
      if (!cancelled && list.length > 0) setHistory(list);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Sample the live rates into a persisted day-by-day history so the trend
  // chart below is built from real data accumulated over time.
  useEffect(() => {
    if (!query.data || Object.keys(query.data.rates).length === 0) return;
    setHistory(recordRateSample(query.data.rates));
  }, [query.data]);

  const numericAmount = Number.parseFloat(amount.replace(/[, ]/g, ''));
  const hasAmount = Number.isFinite(numericAmount) && numericAmount > 0;

  const converted = useMemo(
    () => (hasAmount ? convertAmount(numericAmount, from, to, rates) : null),
    [hasAmount, numericAmount, from, to, rates],
  );
  const unitRate = useMemo(() => convertAmount(1, from, to, rates), [from, to, rates]);
  const inverseRate = useMemo(() => convertAmount(1, to, from, rates), [from, to, rates]);

  const stale = useMemo(() => isStale(lastFetchedAt), [lastFetchedAt]);

  const loading = query.isLoading && !query.data;

  const swap = () => {
    setFrom(to);
    setTo(from);
  };

  const applyPreset = (value: number) => setAmount(String(value));

  const copyResult = () => {
    if (converted === null) return;
    const text = `${formatNumber(converted, 2)} ${to}`;
    void navigator.clipboard?.writeText(text).then(
      () => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      },
      () => undefined,
    );
  };

  const matrixCodes = useMemo(
    () => buildMatrixCodes(from, to, rates),
    [from, to, rates],
  );

  // Real 7-day trend for the selected pair, derived from the sampled history.
  const trend = useMemo(() => buildTrend(history, from, to), [history, from, to]);

  const volVariance = useMemo(() => buildVolVariance(trend), [trend]);

  const volSpark = useMemo(() => buildVolSpark(trend), [trend]);

  const volFoot = useMemo(() => buildVolFoot(trend, t, lang), [trend, t, lang]);

  const rateBadgeLabel = query.isError ? t('converter.error') : t('converter.live');
  const ago = agoText(query.data?.lastUpdated ?? lastFetchedAt, t);

  const showAlert = !alertDismissed && (query.isError || stale);
  const alertText = query.isError
    ? t('converter.ops.alert.errorText').replace('{source}', source)
    : t('converter.ops.alert.text').replace('{ago}', ago).replace('{source}', source);

  const isPresetActive = (p: number) => hasAmount && numericAmount === p;

  return (
    <div className="cnv-root">
      <div className="cnv-aura" aria-hidden="true">
        <div className="cnv-aura__p" />
        <div className="cnv-aura__s" />
      </div>

      <div className="cnv-inner">
        {/* ── Header / tactical status bar ── */}
        <header className="cnv-head">
          <div>
            <div className="cnv-head__crumbs cnv-label">
              <span>{t('converter.ops.crumb1')}</span>
              <span className="cnv-crumb--sep cnv-code">//</span>
              <span>{t('converter.ops.crumb2')}</span>
              <span className="cnv-crumb--sep cnv-code">//</span>
              <span className="cnv-crumb--active">{t('converter.ops.crumb3')}</span>
            </div>
            <h1 className="cnv-head__title">{t('converter.title')}</h1>
            <p className="cnv-head__subtitle">{t('converter.ops.subtitle')}</p>
          </div>

          <div className={`cnv-status${query.isError ? ' cnv-status--err' : ''}`}>
            <div className="cnv-status__live">
              <span className="cnv-ping">
                <span className="cnv-ping__halo" />
                <span className="cnv-ping__dot" />
              </span>
              <span className="cnv-status__live-label cnv-label">{rateBadgeLabel}</span>
            </div>
            <span className="cnv-status__sep" aria-hidden="true" />
            <span className="cnv-status__time cnv-code">
              {t('converter.ops.updated').replace('{ago}', ago)}
            </span>
            <button
              type="button"
              className={`cnv-status__refresh${query.isFetching ? ' cnv-status__refresh--spin' : ''}`}
              onClick={() => void query.refetch()}
              disabled={query.isFetching}
              title={t('converter.ops.refresh')}
              aria-label={t('converter.ops.refresh')}
            >
              <Msi name="sync" size={16} />
            </button>
          </div>
        </header>

        {/* ── Stale / error alert capsule ── */}
        {showAlert && (
          <div className={`cnv-alert${query.isError ? ' cnv-alert--err' : ''}`}>
            <div className="cnv-alert__lead">
              <span className="cnv-alert__icon">
                <Msi name={query.isError ? 'cloud_off' : 'history'} size={16} />
              </span>
              <span className="cnv-alert__text">
                <strong>{t('converter.ops.alert.title')}</strong> {alertText}
              </span>
            </div>
            <div className="cnv-alert__actions">
              <button
                type="button"
                className="cnv-alert__refresh"
                onClick={() => void query.refetch()}
                disabled={query.isFetching}
              >
                {query.isFetching ? t('converter.ops.syncing') : t('converter.ops.alert.refresh')}
              </button>
              <button
                type="button"
                className="cnv-alert__dismiss"
                onClick={() => setAlertDismissed(true)}
                title={t('converter.ops.alert.dismiss')}
                aria-label={t('converter.ops.alert.dismiss')}
              >
                <Msi name="close" size={16} />
              </button>
            </div>
          </div>
        )}

        {/* ── Volatility trend (real client-side rate history) ── */}
        <div className="cnv-vol">
          <div className="cnv-vol__head">
            <div className="cnv-vol__title cnv-label">
              <Msi name="trending_up" size={20} />
              <span>
                {t('converter.ops.vol.title').replace('{from}', from).replace('{to}', to)}
              </span>
            </div>
            <div className="cnv-vol__metric">
              <span className="cnv-vol__metric-label cnv-code">{t('converter.ops.vol.variance')}</span>
              {volVariance !== null ? (
                <span
                  className={`cnv-vol__metric-value cnv-code ${
                    volVariance >= 0
                      ? 'cnv-vol__metric-value--up'
                      : 'cnv-vol__metric-value--down'
                  }`}
                >
                  {volVariance >= 0 ? '+' : '−'}
                  {formatNumber(Math.abs(volVariance), 2)}%
                </span>
              ) : (
                <span className="cnv-vol__metric-value cnv-vol__metric-value--flat cnv-code">—</span>
              )}
            </div>
          </div>

          {volSpark ? (
            <>
              <div className="cnv-vol__chart">
                <svg viewBox="0 0 900 60" preserveAspectRatio="none" aria-hidden="true">
                  <defs>
                    <linearGradient id="cnv-vol-grad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#4fdbc8" stopOpacity="0.35" />
                      <stop offset="100%" stopColor="#4fdbc8" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path d={volSpark.area} fill="url(#cnv-vol-grad)" />
                  <path
                    d={volSpark.line}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle className="cnv-vol__dot" cx={volSpark.lastX} cy={volSpark.lastY} r="4" />
                </svg>
              </div>
              <div className="cnv-vol__foot cnv-code">
                {volFoot.map((p, i) => (
                  <span
                    key={`${p.day}-${i}`}
                    className={i === volFoot.length - 1 ? 'cnv-vol__foot-item--last' : undefined}
                  >
                    {p.label} {smartRateText(p.value)}
                  </span>
                ))}
              </div>
            </>
          ) : (
            <div className="cnv-vol__notice cnv-code">
              <Msi name="hourglass_top" size={16} />
              <span>{t('converter.ops.vol.collecting')}</span>
            </div>
          )}
        </div>

        {/* ── Bento workspace ── */}
        <div className="cnv-grid">
          <div className="cnv-col-main">
            <section className="cnv-card">
              <div className="cnv-card__head">
                <div className="cnv-card__title">
                  <Msi name="currency_exchange" size={20} />
                  <span>{t('converter.ops.card.title')}</span>
                </div>
              </div>

              {loading ? (
                <div className="cnv-shimmer" aria-hidden="true">
                  <div className="cnv-shimmer__bar" />
                  <div className="cnv-shimmer__row">
                    <div />
                    <div />
                    <div />
                  </div>
                  <div className="cnv-shimmer__hero" />
                </div>
              ) : (
                <>
                  <div className="cnv-form">
                    <div className="cnv-field">
                      <div className="cnv-field__labelrow">
                        <label className="cnv-field__label cnv-label" htmlFor="cnv-amount">
                          {t('converter.ops.amount')}
                        </label>
                        <span className="cnv-field__hint cnv-code">{t('converter.ops.instant')}</span>
                      </div>
                      <div className="cnv-amount">
                        <span className="cnv-amount__sym" aria-hidden="true">
                          {currencySymbol(from, currencies)}
                        </span>
                        <input
                          id="cnv-amount"
                          className="cnv-amount__input"
                          type="text"
                          inputMode="decimal"
                          value={amount}
                          onChange={(e) => setAmount(e.target.value)}
                          placeholder="0.00"
                        />
                        {amount !== '' && (
                          <button
                            type="button"
                            className="cnv-amount__clear"
                            onClick={() => setAmount('')}
                            title={t('converter.ops.clear')}
                            aria-label={t('converter.ops.clear')}
                          >
                            <Msi name="cancel" size={18} />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="cnv-presets">
                      <span className="cnv-presets__label cnv-label">{t('converter.ops.presets')}</span>
                      {PRESETS.map((p) => (
                        <button
                          type="button"
                          key={p}
                          className={`cnv-preset${isPresetActive(p) ? ' cnv-preset--active' : ''}`}
                          onClick={() => applyPreset(p)}
                        >
                          {formatNumber(p, 0)}
                        </button>
                      ))}
                    </div>

                    <div className="cnv-strip">
                      <div className="cnv-strip__cur">
                        <span className="cnv-strip__cur-label cnv-label">{t('converter.ops.from')}</span>
                        <CurrencyPicker
                          value={from}
                          onChange={setFrom}
                          currencies={currencies}
                          lang={lang}
                          t={t}
                          label={t('converter.ops.from')}
                          tone="from"
                        />
                      </div>

                      <div className="cnv-strip__swap">
                        <button
                          type="button"
                          className="cnv-swap"
                          onClick={swap}
                          title={t('converter.swap')}
                          aria-label={t('converter.swap')}
                        >
                          <Msi name="swap_horiz" size={22} />
                        </button>
                      </div>

                      <div className="cnv-strip__cur">
                        <span className="cnv-strip__cur-label cnv-label">{t('converter.ops.to')}</span>
                        <CurrencyPicker
                          value={to}
                          onChange={setTo}
                          currencies={currencies}
                          lang={lang}
                          t={t}
                          label={t('converter.ops.to')}
                          tone="to"
                        />
                      </div>
                    </div>
                  </div>

                  {converted !== null ? (
                    <div className="cnv-out">
                      <span className="cnv-out__glow" aria-hidden="true" />
                      <div className="cnv-out__top">
                        <div className="cnv-out__l">
                          <div className="cnv-out__labelrow">
                            <span className="cnv-out__label cnv-label">{t('converter.ops.result')}</span>
                            <span className="cnv-out__dot" aria-hidden="true" />
                          </div>
                          <div className="cnv-out__valuerow">
                            <span className="cnv-out__value" dir="ltr">
                              {formatNumber(converted, 2)}
                            </span>
                            <span className="cnv-out__code" dir="ltr">
                              {to}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          className={`cnv-copy${copied ? ' cnv-copy--done' : ''}`}
                          onClick={copyResult}
                        >
                          <Msi name={copied ? 'check' : 'content_copy'} size={16} />
                          <span>{copied ? t('converter.ops.copied') : t('converter.ops.copy')}</span>
                        </button>
                      </div>

                      {unitRate !== null && (
                        <div className="cnv-conduit">
                          <div className="cnv-conduit__eq cnv-code">
                            <span className="cnv-conduit__from" dir="ltr">
                              1 {from}
                            </span>
                            <span>=</span>
                            <span className="cnv-conduit__to" dir="ltr">
                              {smartRateText(unitRate)} {to}
                            </span>
                            <span className="cnv-conduit__note">({t('converter.ops.midMarket')})</span>
                          </div>
                          {inverseRate !== null && (
                            <div className="cnv-conduit__inv cnv-code">
                              <span className="cnv-conduit__inv-k">{t('converter.ops.inverse')}:</span>
                              <span className="cnv-conduit__to" dir="ltr">
                                1 {to} = {smartRateText(inverseRate)} {from}
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="cnv-empty">
                      <div className="cnv-empty__ic">
                        <Msi name={hasAmount ? 'cloud_off' : 'dialpad'} size={32} />
                      </div>
                      <h3 className="cnv-empty__title">
                        {t(hasAmount ? 'converter.ops.noRate.title' : 'converter.ops.empty.title')}
                      </h3>
                      <p className="cnv-empty__text">
                        {t(hasAmount ? 'converter.ops.noRate.text' : 'converter.ops.empty.text')}
                      </p>
                      {hasAmount ? (
                        <button
                          type="button"
                          className="cnv-empty__btn"
                          onClick={() => void query.refetch()}
                          disabled={query.isFetching}
                        >
                          {t('converter.ops.alert.refresh')}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="cnv-empty__btn"
                          onClick={() => applyPreset(5000)}
                        >
                          {t('converter.ops.empty.action').replace('{from}', from)}
                        </button>
                      )}
                    </div>
                  )}
                </>
              )}
            </section>
          </div>

          {/* ── Regional matrix ── */}
          <div className="cnv-col-side">
            <section className="cnv-matrix">
              <div className="cnv-matrix__head">
                <div>
                  <span className="cnv-matrix__label cnv-label">{t('converter.ops.matrix.label')}</span>
                  <h2 className="cnv-matrix__title">
                    {hasAmount
                      ? t('converter.ops.matrix.title')
                          .replace('{amount}', formatNumber(numericAmount, 0))
                          .replace('{from}', from)
                      : t('converter.ops.matrix.titleEmpty')}
                  </h2>
                </div>
                <Msi name="monitoring" size={20} cls="cnv-matrix__head-ic" />
              </div>

              {!hasAmount ? (
                <p className="cnv-matrix__empty">{t('converter.ops.matrix.empty')}</p>
              ) : (
                <div className="cnv-rows">
                  {matrixCodes.map((code) => {
                    const target = code === to;
                    const value = convertAmount(numericAmount, from, code, rates);
                    const currency = currencies.find((c) => c.code === code);
                    return (
                      <button
                        type="button"
                        key={code}
                        className={`cnv-row${target ? ' cnv-row--active' : ''}`}
                        onClick={() => setTo(code)}
                        title={`${t('converter.ops.matrix.use')} ${code}`}
                      >
                        <span className="cnv-row__l">
                          <span className="cnv-row__avatar">{currency?.symbol || code}</span>
                          <span className="cnv-row__meta">
                            <span className="cnv-row__code" dir="ltr">
                              {code}
                              {target && (
                                <span className="cnv-row__tag">{t('converter.ops.matrix.target')}</span>
                              )}
                            </span>
                            <span className="cnv-row__name">{currencyName(currency, lang)}</span>
                          </span>
                        </span>
                        <span className="cnv-row__r">
                          <span className="cnv-row__value" dir="ltr">
                            {value !== null ? formatMoney(value, code, currencies) : '—'}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="cnv-disclaimer">
                <Msi name="info" size={16} />
                <span>{t('converter.ops.disclaimer')}</span>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
