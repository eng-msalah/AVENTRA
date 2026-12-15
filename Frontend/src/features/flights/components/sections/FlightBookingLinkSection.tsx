import type { Booking } from '@/shared/types';
import type { FlightFormValues } from '@/shared/utils/validation';
import { useI18n } from '@/shared/hooks/useI18n';
import { IconClose, IconLink, SelectField, TextField } from '@/shared/components/ui';
interface FlightBookingLinkSectionProps {
  values: FlightFormValues;
  linkOpen: boolean;
  bookingSearch: string;
  filteredBookings: Booking[];
  linkedBooking: Booking | undefined;
  setBookingSearch: (value: string) => void;
  setLinkOpen: (value: boolean) => void;
  handleBookingChange: (bookingId: string) => void;
}

export function FlightBookingLinkSection({
  values,
  linkOpen,
  bookingSearch,
  filteredBookings,
  linkedBooking,
  setBookingSearch,
  setLinkOpen,
  handleBookingChange,
}: FlightBookingLinkSectionProps) {
  const { t } = useI18n();

  return (
        <section className="ex-form__section">
          <h4 className="ex-form__section-title">
            <IconLink className="icon--sm" />
            {t('flight.linkBooking')}
          </h4>
          <p className="ex-form__hint">{t('transfer.linkBookingHint')}</p>
          {linkOpen ? (
            <div className="ex-form__link-block">
              {linkedBooking && (
                <div className="ex-form__linked">
                  <span className="ex-form__linked-info">
                    <span className="badge badge--info">
                      {linkedBooking.bookingNumber ?? '—'}
                    </span>
                    <span className="ex-form__linked-client">{linkedBooking.clientName}</span>
                    <span className="ex-form__linked-hotel">
                      {linkedBooking.hotelName}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleBookingChange('')}
                    className="ex-form__unlink"
                  >
                    <IconClose className="ex-icon--xs" />
                    {t('flight.unlinkBooking')}
                  </button>
                </div>
              )}
              <div className="ex-form__grid ex-form__grid--gap-3">
                <TextField
                  label={t('transfer.searchBooking')}
                  value={bookingSearch}
                  onChange={(e) => setBookingSearch(e.target.value)}
                  placeholder={t('transfer.bookingSearchPlaceholder')}
                />
                <SelectField
                  label={t('transfer.selectBooking')}
                  value={values.linkedBookingId}
                  onChange={(e) => handleBookingChange(e.target.value)}
                >
                  <option value="">{t('transfer.selectBooking')}</option>
                  {filteredBookings.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.bookingNumber ?? '—'} — {b.clientName} ({b.hotelName})
                    </option>
                  ))}
                </SelectField>
              </div>
            </div>
          ) : (
            <div>
              <button
                type="button"
                onClick={() => {
                  setBookingSearch('');
                  setLinkOpen(true);
                }}
                className="btn btn--secondary ex-form__link-button"
              >
                <IconLink className="icon--sm" />
                {t('flight.linkBooking')}
              </button>
            </div>
          )}
        </section>
  );
}
