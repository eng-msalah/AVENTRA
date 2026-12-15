import type { FlightFormErrors, FlightFormValues } from '@/shared/utils/validation';
import { useI18n } from '@/shared/hooks/useI18n';
import {
  AutocompleteInput,
  DateField,
  NumberField,
  SelectField,
  TextField,
  IconRepeat,
  IconPlane,
} from '@/shared/components/ui';
import type { AutoFillField, SetField } from './types';

interface FlightTripPlannerSectionProps {
  values: FlightFormValues;
  errors: FlightFormErrors;
  flashFields: Set<AutoFillField>;
  fromSuggestions: string[];
  toSuggestions: string[];
  set: SetField;
  setTripType: (mode: 'one-way' | 'round-trip') => void;
  setTicketClass: (mode: 'economy' | 'business' | 'first') => void;
  swapRoute: () => void;
}

export function FlightTripPlannerSection({
  values,
  errors,
  flashFields,
  fromSuggestions,
  toSuggestions,
  set,
  setTripType,
  setTicketClass,
  swapRoute,
}: FlightTripPlannerSectionProps) {
  const { t } = useI18n();

  return (
        <section className="ff-plan">
          <div
            className="ff-trip-toggle"
            role="radiogroup"
            aria-label={t('flight.section.details')}
          >
            <button
              type="button"
              role="radio"
              aria-checked={values.flightType === 'round-trip'}
              onClick={() => setTripType('round-trip')}
              className={`ff-trip-toggle__btn ${
                values.flightType === 'round-trip' ? 'ff-trip-toggle__btn--active' : ''
              }`}
            >
              <IconRepeat className="ff-trip-toggle__icon" />
              {t('flight.tripType.roundtrip')}
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={values.flightType === 'one-way'}
              onClick={() => setTripType('one-way')}
              className={`ff-trip-toggle__btn ${
                values.flightType === 'one-way' ? 'ff-trip-toggle__btn--active' : ''
              }`}
            >
              <IconPlane className="ff-trip-toggle__icon" />
              {t('flight.tripType.oneway')}
            </button>
          </div>

          <div className="ff-tripbar">
            <div className="ff-tripbar__route">
              <div className="ff-loc">
                <AutocompleteInput
                  label={
                    <span className="ff-loc__label">
                      <IconPlane className="ff-loc__icon" />
                      {t('flight.from')}
                    </span>
                  }
                  required
                  value={values.from}
                  onChange={(value) => set('from', value)}
                  suggestions={fromSuggestions}
                  placeholder={t('flight.fromPlaceholder')}
                  error={errors.from ? t(errors.from) : undefined}
                />
              </div>
              <div className="ff-tripbar__swap">
                <button
                  type="button"
                  onClick={swapRoute}
                  className="ff-swap"
                  title={t('flight.swap')}
                  aria-label={t('flight.swap')}
                >
                  <IconRepeat className="ff-swap__icon" />
                </button>
              </div>
              <div className="ff-loc">
                <AutocompleteInput
                  label={
                    <span className="ff-loc__label">
                      <IconPlane className="ff-loc__icon" />
                      {t('flight.to')}
                    </span>
                  }
                  required
                  value={values.to}
                  onChange={(value) => set('to', value)}
                  suggestions={toSuggestions}
                  placeholder={t('flight.toPlaceholder')}
                  error={errors.to ? t(errors.to) : undefined}
                />
              </div>
            </div>

            <div className="ff-tripbar__meta">
              <DateField
                label={t('flight.departureDate')}
                required
                value={values.departureDate}
                onChange={(e) => set('departureDate', e.target.value)}
                error={errors.departureDate ? t(errors.departureDate) : undefined}
                highlighted={flashFields.has('departureDate')}
              />
              <TextField
                label={t('flight.departureTime')}
                required
                type="time"
                value={values.departureTime}
                onChange={(e) => set('departureTime', e.target.value)}
                error={errors.departureTime ? t(errors.departureTime) : undefined}
              />
              {values.flightType === 'round-trip' && (
                <>
                  <DateField
                    label={t('flight.returnDate')}
                    required
                    value={values.returnDate}
                    onChange={(e) => set('returnDate', e.target.value)}
                    error={errors.returnDate ? t(errors.returnDate) : undefined}
                  />
                  <TextField
                    label={t('flight.returnTime')}
                    type="time"
                    value={values.returnTime}
                    onChange={(e) => set('returnTime', e.target.value)}
                    hint={t('common.optional')}
                  />
                </>
              )}
              <NumberField
                label={t('flight.passengers')}
                required
                min={1}
                step={1}
                value={values.passengers}
                onChange={(e) => set('passengers', e.target.value)}
                error={errors.passengers ? t(errors.passengers) : undefined}
              />
              <SelectField
                label={t('flight.class')}
                value={values.ticketClass}
                onChange={(e) =>
                  setTicketClass(e.target.value as 'economy' | 'business' | 'first')
                }
              >
                <option value="economy">{t('flight.class.economy')}</option>
                <option value="business">{t('flight.class.business')}</option>
                <option value="first">{t('flight.class.first')}</option>
              </SelectField>
            </div>
          </div>
        </section>
  );
}
