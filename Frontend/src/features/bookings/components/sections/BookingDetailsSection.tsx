import { ClientSelectField } from '@/features/clients/components/ClientSelectField';
import { EmployeeSelectField } from '@/features/employees/components/EmployeeSelectField';
import { HotelSelectField } from '@/features/hotels/components/HotelSelectField';
import { RoomTypeSelectField } from '@/features/hotels/components/RoomTypeSelectField';
import {
  AutocompleteInput,
  IconBuilding,
  NumberField,
  SelectField,
  TextField,
} from '@/shared/components/ui';
import { useI18n } from '@/shared/hooks/useI18n';
import type { Booking, Client, Employee, Hotel } from '@/shared/types';
import type { HotelPriceSuggestion } from '@/shared/utils/finance/hotelMarkup';
import {
  isMealPlanOption,
  MEAL_PLANS,
  mealPlanKey,
} from '@/shared/utils/mealPlan';
import type { BookingFormErrors, BookingFormValues } from '@/shared/utils/validation';
import type { SetBookingFormValue } from './types';

interface BookingDetailsSectionProps {
  editing: Booking | null;
  values: BookingFormValues;
  errors: BookingFormErrors;
  nextNumber: string;
  saved: { hotelNames: string[]; bookingSources: string[] };
  activeHotels: Hotel[];
  selectedRoomTypes: Hotel['roomTypes'];
  roomTypeKnown: boolean;
  showRoomTypeSelect: boolean;
  hotelPriceSuggestion: HotelPriceSuggestion | null;
  selectedRoom: Hotel['roomTypes'][number] | undefined;
  nights: number;
  roomCount: number;
  flashMealPlan: boolean;
  isAdminUser: boolean;
  activeEmployees: Employee[];
  agencyName: string | null;
  isAgencySelected: boolean;
  onSet: SetBookingFormValue;
  onClientSelect: (client: Client) => void;
  onHotelChange: (hotel: Hotel | null) => void;
  onUseCustomHotel: () => void;
  onUseHotelList: () => void;
  onRoomTypeChange: (roomTypeId: string) => void;
  onMealPlanChange: (value: string) => void;
  onBookedByChange: (employee: Employee | null) => void;
  onSelectAgency: () => void;
  onApplyPriceSuggestion: () => void;
}

export function BookingDetailsSection({
  editing,
  values,
  errors,
  nextNumber,
  saved,
  activeHotels,
  selectedRoomTypes,
  roomTypeKnown,
  showRoomTypeSelect,
  hotelPriceSuggestion,
  selectedRoom,
  nights,
  roomCount,
  flashMealPlan,
  isAdminUser,
  activeEmployees,
  agencyName,
  isAgencySelected,
  onSet,
  onClientSelect,
  onHotelChange,
  onUseCustomHotel,
  onUseHotelList,
  onRoomTypeChange,
  onMealPlanChange,
  onBookedByChange,
  onSelectAgency,
  onApplyPriceSuggestion,
}: BookingDetailsSectionProps) {
  const { t } = useI18n();

  return (
    <section className="ex-form__section">
      <h4 className="ex-form__section-title">
        {t('form.section.details')}
      </h4>
      <div className="ex-form__grid">
        <TextField
          label={t('form.bookingNumber')}
          value={editing?.bookingNumber ?? (nextNumber || t('form.bookingNumberAuto'))}
          readOnly
          disabled
          hint={editing ? undefined : nextNumber ? t('form.bookingNumberHint') : t('form.bookingNumberAuto')}
        />
        <ClientSelectField
          label={t('form.clientName')}
          required
          value={values.clientId}
          fallbackName={values.clientName}
          onChange={(clientId) => onSet('clientId', clientId)}
          onSelect={onClientSelect}
          error={errors.clientName ? t(errors.clientName) : undefined}
        />
        {values.manualHotel ? (
          <div className="ht-manual-hotel">
            <AutocompleteInput
              label={t('form.hotelName')}
              required
              value={values.hotelName}
              onChange={(value) => onSet('hotelName', value)}
              suggestions={saved.hotelNames}
              error={errors.hotelName ? t(errors.hotelName) : undefined}
            />
            {activeHotels.length > 0 && (
              <button
                type="button"
                onClick={onUseHotelList}
                className="ht-manual-hotel__link"
              >
                <IconBuilding className="icon--sm" />
                {t('hotel.pickFromList')}
              </button>
            )}
          </div>
        ) : (
          <HotelSelectField
            label={t('form.hotelName')}
            required
            value={values.hotelId}
            hotels={activeHotels}
            onChange={onHotelChange}
            onUseCustom={onUseCustomHotel}
            error={errors.hotelName ? t(errors.hotelName) : undefined}
          />
        )}
        <TextField
          label={t('form.hotelBookingNo')}
          value={values.hotelBookingNo}
          onChange={(e) => onSet('hotelBookingNo', e.target.value)}
          placeholder={t('form.hotelBookingNoPlaceholder')}
          hint={t('common.optional')}
        />
        <AutocompleteInput
          label={t('form.bookingSource')}
          value={values.bookingSource}
          onChange={(value) => onSet('bookingSource', value)}
          suggestions={saved.bookingSources}
          placeholder={t('form.bookingSourcePlaceholder')}
          hint={t('common.optional')}
        />
        <NumberField
          label={t('form.guests')}
          required
          min={1}
          value={values.guests}
          onChange={(e) => onSet('guests', e.target.value)}
          error={errors.guests ? t(errors.guests) : undefined}
        />
        <NumberField
          label={t('form.rooms')}
          required
          min={1}
          value={values.rooms}
          onChange={(e) => onSet('rooms', e.target.value)}
          error={errors.rooms ? t(errors.rooms) : undefined}
        />
        {showRoomTypeSelect ? (
          <RoomTypeSelectField
            label={t('form.roomType')}
            value={roomTypeKnown ? values.roomTypeId : 'custom'}
            roomTypes={selectedRoomTypes}
            onChange={onRoomTypeChange}
            hint={
              hotelPriceSuggestion
                ? `${t('hotel.priceSuggestion')}: ${hotelPriceSuggestion.cost.toLocaleString()} ${hotelPriceSuggestion.costCurrency} â†’ ${(hotelPriceSuggestion.convertedTotal ?? hotelPriceSuggestion.clientTotal).toLocaleString()} ${hotelPriceSuggestion.targetCurrency}`
                : undefined
            }
          />
        ) : (
          <TextField
            label={t('form.roomType')}
            value={values.roomType}
            onChange={(e) => onSet('roomType', e.target.value)}
            placeholder={t('form.roomTypePlaceholder')}
            hint={t('common.optional')}
          />
        )}
        <SelectField
          label={t('booking.mealPlan')}
          value={values.mealPlan}
          onChange={(e) => onMealPlanChange(e.target.value)}
          highlighted={flashMealPlan}
          hint={flashMealPlan ? t('form.autoFilledHint') : t('common.optional')}
        >
          <option value="">{t('booking.mealPlanPlaceholder')}</option>
          {MEAL_PLANS.map((plan) => (
            <option key={plan} value={plan}>
              {t(mealPlanKey(plan))}
            </option>
          ))}
          {values.mealPlan && !isMealPlanOption(values.mealPlan) && (
            <option value={values.mealPlan}>{values.mealPlan}</option>
          )}
        </SelectField>
        {isAdminUser ? (
          <EmployeeSelectField
            label={t('form.bookedBy')}
            required
            value={values.bookedById}
            employees={activeEmployees}
            fallbackName={values.manualBookedBy ? values.bookedBy : undefined}
            allowCustom={false}
            onChange={onBookedByChange}
            error={errors.bookedBy ? t(errors.bookedBy) : undefined}
            agencyOption={agencyName ? { name: agencyName } : null}
            agencySelected={isAgencySelected}
            onSelectAgency={onSelectAgency}
          />
        ) : (
          <TextField
            label={t('form.bookedBy')}
            required
            value={values.bookedBy}
            readOnly
            disabled
          />
        )}
      </div>

      {values.roomTypeId === 'custom' && (
        <div className="ex-form__grid">
          <TextField
            label={t('form.roomType')}
            value={values.roomType}
            onChange={(e) => onSet('roomType', e.target.value)}
            placeholder={t('form.roomTypePlaceholder')}
            error={undefined}
          />
        </div>
      )}

      {hotelPriceSuggestion && (
        <div className="ht-suggestion">
          <span className="ht-suggestion__icon">
            <IconBuilding className="icon--sm" />
          </span>
          <span className="ht-suggestion__body">
            <span className="ht-suggestion__title">
              {t('hotel.priceSuggestionTitle')}
            </span>
            {selectedRoom && (
              <span className="ht-suggestion__detail">
                {selectedRoom.name}
                {` Â· ${nights} ${t('hotel.nights')} Ã— ${roomCount} ${t('hotel.roomsUnit')} Â· ${t('hotel.agencyCost')}: ${hotelPriceSuggestion.cost.toLocaleString()} ${hotelPriceSuggestion.costCurrency}`}
              </span>
            )}
            <span className="ht-suggestion__detail">
              {t('hotel.clientPrice')}:{' '}
              <strong>
                {(hotelPriceSuggestion.convertedTotal ?? hotelPriceSuggestion.clientTotal).toLocaleString()}{' '}
                {hotelPriceSuggestion.targetCurrency}
              </strong>
              {' Â· '}
              {hotelPriceSuggestion.markup.mode === 'percentage' ? (
                <>{hotelPriceSuggestion.markup.value}%</>
              ) : (
                <>{hotelPriceSuggestion.markup.value.toLocaleString()}{' '}
                {hotelPriceSuggestion.costCurrency} {t('hotel.markupFixed')}</>
              )}
            </span>
          </span>
          <button
            type="button"
            onClick={onApplyPriceSuggestion}
            className="btn btn--primary ht-suggestion__action"
          >
            {t('hotel.applyPrices')}
          </button>
        </div>
      )}
    </section>
  );
}

