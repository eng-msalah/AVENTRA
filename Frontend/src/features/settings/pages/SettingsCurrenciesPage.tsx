import { useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import {
  addCustomCurrency,
  removeCustomCurrency,
} from '@/features/settings/settingsSlice';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useExchangeRates } from '@/features/exchangeRates/useExchangeRates';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatDateTime } from '@/shared/utils/format';
import {
  TextField,
  Spinner,
  IconRefresh,
  IconTrash,
  IconPlus,
  IconWarning,
  IconCheck,
} from '@/shared/components/ui';

export default function SettingsCurrenciesPage() {
  const { t } = useI18n();
  const dispatch = useAppDispatch();
  const baseCurrency = useAppSelector((s) => s.settings.baseCurrency);
  const bookings = useAppSelector((s) => s.bookings.bookings);
  const currencies = useCurrencies();

  const {
    lastFetchedAt,
    status,
    error,
    isFetching,
    stale,
    refresh,
    data,
  } = useExchangeRates();

  const [code, setCode] = useState('');
  const [symbol, setSymbol] = useState('');
  const [name, setName] = useState('');
  const [addError, setAddError] = useState('');
  const [added, setAdded] = useState('');

  const isUsed = (c: string) =>
    bookings.some((b) => b.totalCurrency === c || b.hotelCostCurrency === c);

  const handleAddCurrency = (e: React.FormEvent) => {
    e.preventDefault();
    setAddError('');
    setAdded('');
    const normalized = code.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(normalized)) {
      setAddError(t('validation.codeFormat'));
      return;
    }
    if (currencies.some((c) => c.code === normalized)) {
      setAddError(t('validation.codeExists'));
      return;
    }
    dispatch(addCustomCurrency({ code: normalized, symbol: symbol.trim() || normalized, name: name.trim() || normalized }));
    setCode('');
    setSymbol('');
    setName('');
    setAdded(normalized);
  };

  const statusTone =
    status === 'failed' ? 'rose' : stale ? 'amber' : 'emerald';
  const statusLabel =
    status === 'failed'
      ? t('settings.ratesFailed')
      : stale
        ? t('settings.ratesStale')
        : data
          ? t('settings.ratesLive')
          : t('settings.noRates');

  return (
    <>
      <section className="card st-card">
        <div>
          <h3 className="st-card__title">{t('settings.currencies')}</h3>
          <p className="st-card__hint">{t('settings.currenciesHint')}</p>
        </div>

        <form onSubmit={handleAddCurrency} className="st-currency-form">
          <div className="st-currency-form__field">
            <TextField
              label={t('settings.code')}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="SAR"
              maxLength={3}
            />
          </div>
          <div className="st-currency-form__field">
            <TextField
              label={t('settings.symbol')}
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              placeholder="SR"
            />
          </div>
          <div className="st-currency-form__field--wide">
            <TextField
              label={t('settings.name')}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Saudi Riyal"
            />
          </div>
          <button type="submit" className="btn btn--primary st-currency-form__submit">
            <IconPlus className="icon--sm" />
            {t('settings.addCurrency')}
          </button>
        </form>

        {addError && <p className="st-error">{addError}</p>}
        {added && (
          <p className="st-saved">
            <IconCheck className="icon--sm" />
            {added} {t('settings.addCurrency')}
          </p>
        )}

        <div className="st-table-wrap">
          <table className="st-table">
            <thead className="st-table__head">
              <tr>
                <th className="st-table__head-cell">{t('settings.code')}</th>
                <th className="st-table__head-cell">{t('settings.symbol')}</th>
                <th className="st-table__head-cell">{t('settings.name')}</th>
                <th className="st-table__head-cell">{t('settings.type')}</th>
                <th className="st-table__head-cell--end">{t('settings.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {currencies.map((c) => {
                const used = isUsed(c.code);
                const isBase = c.code === baseCurrency;
                return (
                  <tr key={c.code} className="st-table__row">
                    <td className="st-table__cell st-table__cell--strong" data-label={t('settings.code')} data-primary="true">{c.code}</td>
                    <td className="st-table__cell" data-label={t('settings.symbol')}>{c.symbol}</td>
                    <td className="st-table__cell" data-label={t('settings.name')}>{c.name}</td>
                    <td className="st-table__cell" data-label={t('settings.type')}>
                      <span
                        className={`badge ${
                          c.isCustom ? 'badge--accent' : 'badge--muted'
                        }`}
                      >
                        {t(c.isCustom ? 'settings.custom' : 'settings.builtIn')}
                      </span>
                    </td>
                    <td className="st-table__cell st-table__cell--end" data-label={t('settings.actions')} data-actions="true">
                      {isBase ? (
                        <span className="st-table__hint">
                          {t('settings.usedAsBase')}
                        </span>
                      ) : used ? (
                        <span className="st-table__hint">
                          {t('settings.inUse')}
                        </span>
                      ) : c.isCustom ? (
                        <button
                          onClick={() => dispatch(removeCustomCurrency(c.code))}
                          className="btn--icon btn--icon--danger"
                          title={t('settings.removeCurrency')}
                        >
                          <IconTrash className="icon--sm" />
                        </button>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="st-table__note">{t('settings.customCurrenciesNote')}</p>
      </section>

      <section className="card st-card">
        <div>
          <h3 className="st-card__title">{t('settings.exchangeRates')}</h3>
          <p className="st-card__hint">{t('settings.exchangeRatesHint')}</p>
        </div>

        <div
          className={`st-rates-panel ${
            statusTone === 'rose'
              ? 'st-rates-panel--danger'
              : statusTone === 'amber'
                ? 'st-rates-panel--warning'
                : 'st-rates-panel--success'
          }`}
        >
          {statusTone === 'emerald' ? (
            <IconCheck className="st-rates-panel__icon icon--md" />
          ) : (
            <IconWarning className="st-rates-panel__icon icon--md" />
          )}
          <div className="st-rates-panel__content">
            <p className="st-rates-panel__title">{statusLabel}</p>
            {error && <p className="st-rates-panel__error">{error}</p>}
            <dl className="st-rates-dl">
              <div className="st-rates-dl__row">
                <dt className="st-rates-dl__dt">{t('settings.lastUpdated')}</dt>
                <dd className="st-rates-dl__dd" dir="ltr">
                  {data?.lastUpdated ? formatDateTime(data.lastUpdated) : t('settings.neverFetched')}
                </dd>
              </div>
              <div className="st-rates-dl__row">
                <dt className="st-rates-dl__dt">{t('settings.lastFetched')}</dt>
                <dd className="st-rates-dl__dd" dir="ltr">
                  {lastFetchedAt ? formatDateTime(lastFetchedAt) : t('settings.neverFetched')}
                </dd>
              </div>
              <div className="st-rates-dl__row st-rates-dl__row--wide">
                <dt className="st-rates-dl__dt">{t('settings.source')}</dt>
                <dd className="st-rates-dl__dd" dir="ltr">
                  {data?.source ?? 'open.er-api.com'}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="st-rates-footer">
          <button onClick={refresh} disabled={isFetching} className="btn btn--secondary">
            {isFetching ? <Spinner className="icon--sm" /> : <IconRefresh className="icon--sm" />}
            {isFetching ? t('rates.refreshing') : t('settings.refreshNow')}
          </button>
        </div>
      </section>
    </>
  );
}
