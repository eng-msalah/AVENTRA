import type { Client, Employee, Flight } from '@/shared/types';
import type { FlightFormErrors, FlightFormValues } from '@/shared/utils/validation';
import { useI18n } from '@/shared/hooks/useI18n';
import { TextField, IconPlane } from '@/shared/components/ui';
import { ClientSelectField } from '@/features/clients/components/ClientSelectField';
import { EmployeeSelectField } from '@/features/employees/components/EmployeeSelectField';
import type { AutoFillField, SetField } from './types';

interface FlightDetailsSectionProps {
  values: FlightFormValues;
  errors: FlightFormErrors;
  editing: Flight | null;
  isAdminUser: boolean;
  activeEmployees: Employee[];
  flashFields: Set<AutoFillField>;
  set: SetField;
  onClientSelect: (client: Client) => void;
  onBookedBy: (employee: Employee | null) => void;
}

export function FlightDetailsSection({
  values,
  errors,
  editing,
  isAdminUser,
  activeEmployees,
  flashFields,
  set,
  onClientSelect,
  onBookedBy,
}: FlightDetailsSectionProps) {
  const { t } = useI18n();

  return (
        <section className="ex-form__section">
          <h4 className="ex-form__section-title">
            <IconPlane className="icon--sm" />
            {t('flight.section.details')}
          </h4>
          <div className="ex-form__grid">
            <TextField
              label={t('table.flightNumber')}
              value={editing?.flightNumber ?? t('flight.autoNumberHint')}
              readOnly
              disabled
              hint={editing ? undefined : t('flight.autoNumberHint')}
            />
            <ClientSelectField
              label={t('flight.clientName')}
              required
              value={values.clientId}
              fallbackName={values.clientName}
              onChange={(clientId) => set('clientId', clientId)}
              onSelect={onClientSelect}
              error={errors.clientName ? t(errors.clientName) : undefined}
              highlighted={flashFields.has('clientName')}
            />
            <TextField
              label={t('flight.pnr')}
              value={values.pnr}
              onChange={(e) => set('pnr', e.target.value)}
              placeholder={t('flight.pnrPlaceholder')}
              hint={t('common.optional')}
            />
            <TextField
              label={t('flight.flightCode')}
              value={values.flightCode}
              onChange={(e) => set('flightCode', e.target.value)}
              placeholder={t('flight.flightCodePlaceholder')}
              hint={t('common.optional')}
            />
            <TextField
              label={t('flight.arrivalTime')}
              type="time"
              value={values.arrivalTime}
              onChange={(e) => set('arrivalTime', e.target.value)}
              hint={t('common.optional')}
              error={errors.arrivalTime ? t(errors.arrivalTime) : undefined}
            />
            {isAdminUser ? (
              <EmployeeSelectField
                label={t('flight.bookedBy')}
                required
                value={values.bookedById}
                employees={activeEmployees}
                fallbackName={values.bookedBy}
                allowCustom={false}
                onChange={onBookedBy}
                error={errors.bookedBy ? t(errors.bookedBy) : undefined}
              />
            ) : (
              <TextField
                label={t('flight.bookedBy')}
                required
                value={values.bookedBy}
                readOnly
                disabled
              />
            )}
          </div>
        </section>
  );
}
