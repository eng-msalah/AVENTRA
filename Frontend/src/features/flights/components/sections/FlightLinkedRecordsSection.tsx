import type { ReactNode } from 'react';
import type { FlightFormValues } from '@/shared/utils/validation';
import { useI18n } from '@/shared/hooks/useI18n';
import { IconUsers } from '@/shared/components/ui';

interface LinkedRecordRow {
  kind: 'booking' | 'transfer' | 'excursion' | 'flight';
  id: string;
  createdAt: string;
  ref: string;
  title: string;
  sub: string;
  icon: ReactNode;
}

interface FlightLinkedRecordsSectionProps {
  values: FlightFormValues;
  linkedRecords: LinkedRecordRow[];
}

export function FlightLinkedRecordsSection({
  values,
  linkedRecords,
}: FlightLinkedRecordsSectionProps) {
  const { t } = useI18n();

  return (
        <section className="ex-form__section ff-records">
          <h4 className="ex-form__section-title">
            <IconUsers className="icon--sm" />
            {t('flight.linkedRecords')}
          </h4>
          <p className="ex-form__hint">{t('flight.linkedRecordsHint')}</p>
          {!values.clientName.trim() && !values.clientId ? (
            <div className="ff-records__empty">
              <IconUsers className="ff-records__empty-icon" />
              <p>{t('flight.linkedNoClient')}</p>
            </div>
          ) : linkedRecords.length === 0 ? (
            <div className="ff-records__empty">
              <IconUsers className="ff-records__empty-icon" />
              <p>{t('flight.linkedRecordsEmpty')}</p>
            </div>
          ) : (
            <ul className="ff-records__list">
              {linkedRecords.slice(0, 6).map((r) => (
                <li key={`${r.kind}-${r.id}`} className="ff-records__item">
                  <span className="ff-records__icon">{r.icon}</span>
                  <span className="ff-records__body">
                    <span className="ff-records__ref" dir="ltr">
                      {r.ref}
                    </span>
                    <span className="ff-records__title">{r.title}</span>
                    <span className="ff-records__sub">{r.sub}</span>
                  </span>
                </li>
              ))}
              {linkedRecords.length > 6 && (
                <li className="ff-records__more">
                  {t('flight.linkedRecordsMore').replace(
                    '{count}',
                    String(linkedRecords.length - 6),
                  )}
                </li>
              )}
            </ul>
          )}
        </section>
  );
}
