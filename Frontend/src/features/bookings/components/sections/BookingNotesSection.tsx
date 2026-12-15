import { IconLock, TextAreaField, TextField } from '@/shared/components/ui';
import { useI18n } from '@/shared/hooks/useI18n';
import type { BookingFormValues } from '@/shared/utils/validation';
import type { SetBookingFormValue } from './types';

interface BookingNotesSectionProps {
  values: BookingFormValues;
  onSet: SetBookingFormValue;
}

export function BookingNotesSection({ values, onSet }: BookingNotesSectionProps) {
  const { t } = useI18n();

  return (
    <>
      {/* Secret code */}
      <section className="ex-form__section">
        <h4 className="ex-form__section-title">
          <IconLock className="icon--sm" />
          {t('form.secretCode')}
        </h4>
        <TextField
          label={t('form.secretCode')}
          placeholder={t('form.secretCodePlaceholder')}
          value={values.secretCode}
          onChange={(e) => onSet('secretCode', e.target.value)}
        />
      </section>

      {/* Notes */}
      <section className="ex-form__section">
        <h4 className="ex-form__section-title">
          {t('form.section.notes')}
        </h4>
        <TextAreaField
          label={t('form.notes')}
          placeholder={t('form.notesPlaceholder')}
          value={values.notes}
          onChange={(e) => onSet('notes', e.target.value)}
        />
      </section>
    </>
  );
}
