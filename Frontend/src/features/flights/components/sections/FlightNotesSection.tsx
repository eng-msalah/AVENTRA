import type { FlightFormValues } from '@/shared/utils/validation';
import { useI18n } from '@/shared/hooks/useI18n';
import { TextAreaField } from '@/shared/components/ui';
import type { SetField } from './types';

interface FlightNotesSectionProps {
  values: FlightFormValues;
  set: SetField;
}

export function FlightNotesSection({ values, set }: FlightNotesSectionProps) {
  const { t } = useI18n();

  return (
        <section className="ex-form__section">
          <h4 className="ex-form__section-title">
            {t('flight.section.notes')}
          </h4>
          <TextAreaField
            label={t('flight.notes')}
            placeholder={t('flight.notesPlaceholder')}
            value={values.notes}
            onChange={(e) => set('notes', e.target.value)}
          />
        </section>
  );
}
