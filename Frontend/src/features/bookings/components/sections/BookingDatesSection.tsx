import { DateField, ModernDateRangePicker } from '@/shared/components/ui';
import { useI18n } from '@/shared/hooks/useI18n';
import type { BookingFormErrors, BookingFormValues } from '@/shared/utils/validation';
import type { SetBookingFormValue } from './types';

interface BookingDatesSectionProps {
  values: BookingFormValues;
  errors: BookingFormErrors;
  onSet: SetBookingFormValue;
}

export function BookingDatesSection({ values, errors, onSet }: BookingDatesSectionProps) {
  const { t } = useI18n();

  return (
    <section className="ex-form__section">
      <h4 className="ex-form__section-title">
        {t('form.section.dates')}
      </h4>
      <div className="ex-form__grid">
        <div>
          <span className="field-label">
            {t('form.stayDates')}
            <span className="field__required">*</span>
          </span>
          <ModernDateRangePicker
            block
            fromLabel={t('form.checkIn')}
            toLabel={t('form.checkOut')}
            value={{ from: values.checkIn, to: values.checkOut }}
            onChange={({ from, to }) => {
              if (from !== values.checkIn) onSet('checkIn', from);
              if (to !== values.checkOut) onSet('checkOut', to);
            }}
            className="input"
          />
          {(errors.checkIn || errors.checkOut) && (
            <span className="field__error">
              {errors.checkIn ? t(errors.checkIn) : t(errors.checkOut ?? '')}
            </span>
          )}
        </div>
        <DateField
          label={t('form.hotelPaymentDate')}
          value={values.hotelPaymentDate}
          onChange={(e) => onSet('hotelPaymentDate', e.target.value)}
          hint={t('common.optional')}
        />
      </div>
    </section>
  );
}
