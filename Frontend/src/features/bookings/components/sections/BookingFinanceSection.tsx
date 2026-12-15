import { NumberField, SelectField } from '@/shared/components/ui';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatMoney } from '@/shared/utils/format';
import type { BookingFormErrors, BookingFormValues } from '@/shared/utils/validation';
import type { SetBookingFormValue } from './types';

interface BookingFinanceSectionProps {
  values: BookingFormValues;
  errors: BookingFormErrors;
  onSet: SetBookingFormValue;
  base: string;
  total: number;
  remaining: number;
  profit: number;
  profitEGP: number | null;
  profitUSD: number | null;
  totalBase: number;
  costBase: number;
  pickupCostBase: number;
  previewsReady: boolean | string;
}

export function BookingFinanceSection({
  values,
  errors,
  onSet,
  base,
  total,
  remaining,
  profit,
  profitEGP,
  profitUSD,
  totalBase,
  costBase,
  pickupCostBase,
  previewsReady,
}: BookingFinanceSectionProps) {
  const { t } = useI18n();
  const currencies = useCurrencies();
  const currencyOptions = currencies.map((c) => (
    <option key={c.code} value={c.code}>
      {c.code} — {c.name}
    </option>
  ));

  return (
    <section className="ex-form__section">
      <h4 className="ex-form__section-title">
        {t('form.section.money')}
      </h4>
      <div className="ex-form__grid">
        <NumberField
          label={t('form.totalAmount')}
          required
          min={0}
          step="0.01"
          value={values.totalAmount}
          onChange={(e) => onSet('totalAmount', e.target.value)}
          error={errors.totalAmount ? t(errors.totalAmount) : undefined}
        />
        <SelectField
          label={t('form.totalCurrency')}
          required
          value={values.totalCurrency}
          onChange={(e) => onSet('totalCurrency', e.target.value)}
        >
          {currencyOptions}
        </SelectField>
        <NumberField
          label={t('form.hotelCost')}
          required
          min={0}
          step="0.01"
          value={values.hotelCost}
          onChange={(e) => onSet('hotelCost', e.target.value)}
          error={errors.hotelCost ? t(errors.hotelCost) : undefined}
        />
        <SelectField
          label={t('form.hotelCostCurrency')}
          required
          value={values.hotelCostCurrency}
          onChange={(e) => onSet('hotelCostCurrency', e.target.value)}
        >
          {currencyOptions}
        </SelectField>
        <NumberField
          label={t('form.amountPaid')}
          required
          min={0}
          step="0.01"
          value={values.amountPaid}
          onChange={(e) => onSet('amountPaid', e.target.value)}
          error={errors.amountPaid ? t(errors.amountPaid) : undefined}
          hint={`${t('form.amountPaidHint')}: ${values.totalCurrency}`}
        />
      </div>

      {/* Live preview */}
      <div className="ff-summary__price">
        <span className="ff-summary__price-label">
          {t('form.totalAmount')}
        </span>
        <span className="ff-summary__price-value" dir="ltr">
          {previewsReady ? formatMoney(total, values.totalCurrency, currencies) : '—'}
        </span>
        <div className="ff-summary__price-meta">
          <span className="ff-summary__price-item">
            <span className="ff-summary__price-item-label">
              {t('form.previewRemaining')}
            </span>
            <strong
              className={`ff-summary__price-item-value ${
                remaining > 0.001 ? 'ff-summary__price--warn' : 'ff-summary__price--ok'
              }`}
              dir="ltr"
            >
              {previewsReady ? formatMoney(remaining, values.totalCurrency, currencies) : '—'}
            </strong>
          </span>
          <span className="ff-summary__price-item">
            <span className="ff-summary__price-item-label">
              {t('form.previewProfit')}
            </span>
            <strong
              className={`ff-summary__price-item-value ${
                profit < 0 ? 'ff-summary__price--bad' : 'ff-summary__price--ok'
              }`}
              dir="ltr"
            >
              {previewsReady ? formatMoney(profitEGP, 'EGP', currencies) : '—'}
            </strong>
          </span>
        </div>
        {previewsReady && (
          <p className="bk-summary__sub">
            {t('form.previewTotalBase')}: {formatMoney(totalBase, base, currencies)} ·{' '}
            {t('form.previewCostBase')}: {formatMoney(costBase, base, currencies)} ·{' '}
            {t('form.previewProfit')} ≈ {formatMoney(profitUSD, 'USD', currencies)}
          </p>
        )}
        {values.pickupEnabled && previewsReady && (
          <p className="bk-summary__sub bk-summary__sub--strong">
            {t('form.previewPickupCost')}: {formatMoney(pickupCostBase, base, currencies)}{' '}
            <span className="bk-summary__credit">
              · {t('form.previewPickupCredited')}
            </span>
          </p>
        )}
        {!previewsReady && (
          <p className="bk-summary__hint">{t('form.previewHint')}</p>
        )}
      </div>
    </section>
  );
}
