import type { ReactNode } from 'react';
import type { FlightFormErrors, FlightFormValues } from '@/shared/utils/validation';
import { useI18n } from '@/shared/hooks/useI18n';
import { DateField, NumberField, SelectField } from '@/shared/components/ui';
import type { SetField } from './types';

interface FlightFinanceSectionProps {
  values: FlightFormValues;
  errors: FlightFormErrors;
  currencyOptions: ReactNode;
  set: SetField;
}

export function FlightFinanceSection({
  values,
  errors,
  currencyOptions,
  set,
}: FlightFinanceSectionProps) {
  const { t } = useI18n();

  return (
        <section className="ex-form__section">
          <h4 className="ex-form__section-title">
            {t('flight.section.money')}
          </h4>
          <div className="ex-form__grid">
            <div className="ex-form__pair">
              <NumberField
                label={t('flight.clientPrice')}
                required
                min={0}
                step="0.01"
                value={values.clientPrice}
                onChange={(e) => set('clientPrice', e.target.value)}
                error={errors.clientPrice ? t(errors.clientPrice) : undefined}
              />
              <SelectField
                label={t('flight.currency')}
                required
                value={values.clientCurrency}
                onChange={(e) => set('clientCurrency', e.target.value)}
              >
                {currencyOptions}
              </SelectField>
            </div>
            <NumberField
              label={t('flight.amountPaid')}
              min={0}
              step="0.01"
              value={values.amountPaid}
              onChange={(e) => set('amountPaid', e.target.value)}
              error={errors.amountPaid ? t(errors.amountPaid) : undefined}
              hint={t('flight.paidHint')}
            />
            <div className="ex-form__pair">
              <NumberField
                label={t('flight.ticketCost')}
                required
                min={0}
                step="0.01"
                value={values.ticketCost}
                onChange={(e) => set('ticketCost', e.target.value)}
                error={errors.ticketCost ? t(errors.ticketCost) : undefined}
              />
              <SelectField
                label={t('flight.currency')}
                required
                value={values.ticketCostCurrency}
                onChange={(e) => set('ticketCostCurrency', e.target.value)}
              >
                {currencyOptions}
              </SelectField>
            </div>
            <DateField
              label={t('flight.ticketPaymentDate')}
              value={values.ticketPaymentDate}
              onChange={(e) => set('ticketPaymentDate', e.target.value)}
              hint={t('common.optional')}
            />
          </div>
        </section>
  );
}
