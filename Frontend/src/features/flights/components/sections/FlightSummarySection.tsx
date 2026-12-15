import type { Airline, Currency, Flight } from '@/shared/types';
import type { FlightFormErrors, FlightFormValues } from '@/shared/utils/validation';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatDate, formatMoney } from '@/shared/utils/format';
import { IconRoute } from '@/shared/components/ui';
import { FlightSelectField } from '../FlightSelectField';
import { FlightRouteVisual } from '../FlightRouteVisual';
import type { PreviewsReady, SetField } from './types';

interface FlightSummarySectionProps {
  values: FlightFormValues;
  errors: FlightFormErrors;
  editing: Flight | null;
  selectableAirlines: Airline[];
  currencies: Currency[];
  base: string;
  profit: number;
  remaining: number;
  previewsReady: PreviewsReady;
  set: SetField;
}

export function FlightSummarySection({
  values,
  errors,
  editing,
  selectableAirlines,
  currencies,
  base,
  profit,
  remaining,
  previewsReady,
  set,
}: FlightSummarySectionProps) {
  const { t } = useI18n();

  return (
        <section className="ex-form__section ff-summary">
          <h4 className="ex-form__section-title">
            <IconRoute className="icon--sm" />
            {t('flight.summary')}
          </h4>
          <p className="ex-form__hint">{t('flight.summaryHint')}</p>
          <div className="ff-summary__card">
            <div className="ff-summary__airline">
              <FlightSelectField
                label={t('flight.airline')}
                required
                value={values.airlineId}
                airlines={selectableAirlines}
                onChange={(airlineId) => set('airlineId', airlineId)}
                error={errors.airlineId ? t(errors.airlineId) : undefined}
              />
            </div>

            <div className="ff-summary__route">
              <FlightRouteVisual
                from={values.from}
                to={values.to}
                fromTime={values.departureTime}
                toTime={values.arrivalTime}
                date={values.departureDate}
              />

              <div className="ff-summary__chips">
                {editing?.flightNumber && (
                  <span className="ff-chip" dir="ltr">
                    {editing.flightNumber}
                  </span>
                )}
                {values.flightCode && (
                  <span className="ff-chip" dir="ltr">
                    {values.flightCode}
                  </span>
                )}
                {values.pnr && (
                  <span className="ff-chip" dir="ltr">
                    {values.pnr}
                  </span>
                )}
                {values.flightType === 'round-trip' && values.returnDate && (
                  <span className="ff-chip" dir="ltr">
                    {formatDate(values.returnDate)}
                  </span>
                )}
                {!editing?.flightNumber && !values.flightCode && !values.pnr && (
                  <span className="ff-summary__chips-empty">{t('flight.autoNumberHint')}</span>
                )}
              </div>
            </div>

            <div className="ff-summary__price">
              <span className="ff-summary__price-label">{t('flight.clientPrice')}</span>
              <span className="ff-summary__price-value" dir="ltr">
                {previewsReady
                  ? formatMoney(Number(values.clientPrice) || 0, values.clientCurrency, currencies)
                  : '—'}
              </span>
              <div className="ff-summary__price-meta">
                <span className="ff-summary__price-item">
                  <span className="ff-summary__price-item-label">{t('flight.summaryProfit')}</span>
                  <strong
                    className={`ff-summary__price-item-value ${
                      profit >= 0 ? 'ff-summary__price--ok' : 'ff-summary__price--bad'
                    }`}
                    dir="ltr"
                  >
                    {previewsReady ? formatMoney(profit, base, currencies) : '—'}
                  </strong>
                </span>
                <span className="ff-summary__price-item">
                  <span className="ff-summary__price-item-label">
                    {t('flight.summaryRemaining')}
                  </span>
                  <strong
                    className={`ff-summary__price-item-value ${
                      remaining > 0.001 ? 'ff-summary__price--warn' : 'ff-summary__price--ok'
                    }`}
                    dir="ltr"
                  >
                    {previewsReady ? formatMoney(remaining, base, currencies) : '—'}
                  </strong>
                </span>
              </div>
            </div>
          </div>
        </section>
  );
}
