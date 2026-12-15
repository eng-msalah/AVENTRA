import { SelectField, TextField } from '@/shared/components/ui';
import { useI18n } from '@/shared/hooks/useI18n';
import type { BookingFormValues } from '@/shared/utils/validation';
import type { SetBookingFormValue } from './types';

interface BookingStayStatusSectionProps {
  values: BookingFormValues;
  onSet: SetBookingFormValue;
}

export function BookingStayStatusSection({ values, onSet }: BookingStayStatusSectionProps) {
  const { t } = useI18n();

  return (
    <section className="ex-form__section">
      <h4 className="ex-form__section-title">
        {t('stayStatus.label')}
      </h4>
      <div className="ex-form__grid">
        <SelectField
          label={t('stayStatus.label')}
          value={values.stayStatus}
          onChange={(e) => onSet('stayStatus', e.target.value)}
        >
          <option value="Scheduled">{t('stayStatus.scheduled')}</option>
          <option value="Checked In">{t('stayStatus.checkedIn')}</option>
          <option value="Cancelled">{t('stayStatus.cancelled')}</option>
          <option value="No Show">{t('stayStatus.noShow')}</option>
        </SelectField>
      </div>
      {values.stayStatus === 'Cancelled' && (
        <div className="ex-form__grid">
          <TextField
            label={t('stayStatus.cancellationReason')}
            value={values.cancellationReason}
            onChange={(e) => onSet('cancellationReason', e.target.value)}
            placeholder={t('stayStatus.cancellationReasonPlaceholder')}
            hint={t('common.optional')}
          />
        </div>
      )}
    </section>
  );
}
