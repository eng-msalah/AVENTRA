import { CarSelectField } from '@/features/transfers/components/CarSelectField';
import {
  DateField,
  IconCar,
  NumberField,
  SelectField,
  TextField,
} from '@/shared/components/ui';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useI18n } from '@/shared/hooks/useI18n';
import type { Car } from '@/shared/types';
import type { BookingFormErrors, BookingFormValues } from '@/shared/utils/validation';
import type { SetBookingFormValue } from './types';

interface BookingPickupSectionProps {
  values: BookingFormValues;
  errors: BookingFormErrors;
  cars: Car[];
  onSet: SetBookingFormValue;
  onPickupToggle: (enabled: boolean) => void;
  onPickupCarChange: (carId: string) => void;
}

export function BookingPickupSection({
  values,
  errors,
  cars,
  onSet,
  onPickupToggle,
  onPickupCarChange,
}: BookingPickupSectionProps) {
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
        <IconCar className="icon--sm" />
        {t('form.section.pickup')}
      </h4>
      <label className="ex-form__split-toggle">
        <input
          type="checkbox"
          checked={values.pickupEnabled}
          onChange={(e) => onPickupToggle(e.target.checked)}
          className="ex-form__split-check"
        />
        <span className="ex-form__split-text">
          <span className="ex-form__split-title">
            {t('form.pickupEnabled')}
          </span>
          <span className="ex-form__split-hint">{t('form.pickupHint')}</span>
        </span>
      </label>

      {values.pickupEnabled && (
        <div className="ex-form__split-panel">
          <div className="ex-form__grid">
          <CarSelectField
            label={t('form.pickupCar')}
            required
            value={values.pickupCarId}
            onChange={onPickupCarChange}
            cars={cars}
            error={errors.pickupCarId ? t(errors.pickupCarId) : undefined}
          />
          <TextField
            label={t('form.pickupDriverName')}
            value={values.pickupDriverName}
            onChange={(e) => onSet('pickupDriverName', e.target.value)}
            hint={t('common.optional')}
          />
          <TextField
            label={t('form.pickupDriverPhone')}
            value={values.pickupDriverPhone}
            onChange={(e) => onSet('pickupDriverPhone', e.target.value)}
            dir="ltr"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            hint={t('common.optional')}
          />
          <TextField
            label={t('form.pickupFrom')}
            required
            value={values.pickupFrom}
            onChange={(e) => onSet('pickupFrom', e.target.value)}
            error={errors.pickupFrom ? t(errors.pickupFrom) : undefined}
          />
          <TextField
            label={t('form.pickupTo')}
            required
            value={values.pickupTo}
            onChange={(e) => onSet('pickupTo', e.target.value)}
            error={errors.pickupTo ? t(errors.pickupTo) : undefined}
          />
          <DateField
            label={t('form.pickupDate')}
            required
            value={values.pickupDate}
            onChange={(e) => onSet('pickupDate', e.target.value)}
            error={errors.pickupDate ? t(errors.pickupDate) : undefined}
          />
          <TextField
            label={t('form.pickupTime')}
            required
            type="time"
            value={values.pickupTime}
            onChange={(e) => onSet('pickupTime', e.target.value)}
            dir="ltr"
            error={errors.pickupTime ? t(errors.pickupTime) : undefined}
          />
          <NumberField
            label={t('form.pickupInternalCost')}
            min={0}
            step="0.01"
            value={values.pickupInternalCost}
            onChange={(e) => onSet('pickupInternalCost', e.target.value)}
            hint={t('form.pickupInternalCostHint')}
          />
          <SelectField
            label={t('form.pickupCurrency')}
            required
            value={values.pickupCurrency}
            onChange={(e) => onSet('pickupCurrency', e.target.value)}
          >
            {currencyOptions}
          </SelectField>
          </div>
        </div>
      )}
    </section>
  );
}
