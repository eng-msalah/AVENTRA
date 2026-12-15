import { useEffect, useRef, useState } from 'react';
import type { Client, Hotel, Inquiry } from '@/shared/types';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import { addInquiry, updateInquiry } from '@/features/inquiries/inquiriesSlice';
import { useI18n } from '@/shared/hooks/useI18n';
import {
  emptyInquiryFormValues,
  formValuesToInquiry,
  inquiryToFormValues,
  validateInquiryForm,
  type InquiryFormErrors,
  type InquiryFormValues,
} from '@/shared/utils/validation';
import { flushPendingPush } from '@/shared/store/cloudSync';
import { formatDate } from '@/shared/utils/format';
import {
  Modal,
  TextField,
  NumberField,
  DateField,
  SelectField,
  TextAreaField,
  AutocompleteInput,
  IconBuilding,
  IconClose,
  IconCalendar,
  IconUsers,
} from '@/shared/components/ui';
import { ClientSelectField } from '@/features/clients/components/ClientSelectField';
import { HotelSelectField } from '@/features/hotels/components/HotelSelectField';
import { RoomTypeSelectField } from '@/features/hotels/components/RoomTypeSelectField';
import { EmployeeSelectField } from '@/features/employees/components/EmployeeSelectField';
import '@/features/excursions/components/excursions.css';
import './inquiries.css';

interface InquiryFormProps {
  open: boolean;
  editing: Inquiry | null;
  onClose: () => void;
}

const TYPE_OPTIONS = ['hotel', 'transfer', 'excursion', 'flight', 'other'] as const;
const STATUS_OPTIONS = ['new', 'contacted', 'quoted', 'won', 'lost'] as const;

export function InquiryForm({ open, editing, onClose }: InquiryFormProps) {
  const { t } = useI18n();
  const dispatch = useAppDispatch();
  const hotels = useAppSelector((s) => s.hotels.hotels);
  const employees = useAppSelector((s) => s.employees.employees);

  const [values, setValues] = useState<InquiryFormValues>(emptyInquiryFormValues);
  const [errors, setErrors] = useState<InquiryFormErrors>({});
  const selectedClientPhoneRef = useRef<string>('');

  const activeEmployees = employees.filter((e) => !e.archived);

  useEffect(() => {
    if (open) {
      selectedClientPhoneRef.current = editing?.clientPhone ?? '';
      setValues(editing ? inquiryToFormValues(editing) : emptyInquiryFormValues);
      setErrors({});
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing]);

  const set = <K extends keyof InquiryFormValues>(
    key: K,
    value: InquiryFormValues[K],
  ) => setValues((v) => ({ ...v, [key]: value }));

  const updateClient = (client?: Client) => {
    if (!client) return;
    selectedClientPhoneRef.current = client.phone ?? '';
    setValues((v) => ({
      ...v,
      clientId: client._id,
      clientName: client.fullName,
      clientDefaultCountryCode: client.defaultCountryCode ?? '',
      clientNationality: client.nationality ?? '',
    }));
  };

  const handleHotelChange = (hotel: Hotel | null) => {
    setValues((v) => ({
      ...v,
      hotelId: hotel?._id ?? '',
      hotelName: hotel?.hotelName ?? '',
      manualHotel: false,
      roomTypeId: '',
      roomType: '',
    }));
  };

  const handleUseCustomHotel = () => {
    setValues((v) => ({
      ...v,
      manualHotel: true,
      hotelId: '',
      roomTypeId: '',
      roomType: '',
    }));
  };

  const selectedHotel =
    values.hotelId !== '' ? hotels.find((h) => h._id === values.hotelId) : undefined;

  const handleRoomTypeChange = (roomTypeId: string) => {
    const rt = selectedHotel?.roomTypes.find((r) => r.id === roomTypeId);
    setValues((v) => ({
      ...v,
      roomTypeId,
      roomType: rt?.name ?? (roomTypeId === 'custom' ? v.roomType : ''),
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors = validateInquiryForm(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    const inquiry = formValuesToInquiry(values, editing ?? undefined, selectedClientPhoneRef.current);
    if (editing) {
      dispatch(updateInquiry(inquiry));
    } else {
      dispatch(addInquiry(inquiry));
    }
    flushPendingPush();
    onClose();
  };

  const banner = (
    <div className="ff-banner">
      <div className="ff-banner__content">
        <p className="ff-banner__eyebrow">
          <IconCalendar className="ff-banner__eyebrow-icon icon--sm" />
          {t(editing ? 'inquiries.form.title.edit' : 'inquiries.form.title.add')}
          <span className="ff-banner__eyebrow-dot" aria-hidden="true" />
          {formatDate(new Date().toISOString())}
        </p>
        <h3 className="ff-banner__title">{t('inquiries.title')}</h3>
        <p className="ff-banner__sub">{t('inquiries.subtitle')}</p>
      </div>
      <div className="ff-banner__art" aria-hidden="true" />
      <button
        type="button"
        onClick={onClose}
        className="ff-banner__close"
        aria-label={t('common.close')}
      >
        <IconClose className="icon--md" />
      </button>
    </div>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      className="ff-modal"
      header={banner}
      title={t(editing ? 'inquiries.form.title.edit' : 'inquiries.form.title.add')}
    >
      <form onSubmit={handleSubmit} noValidate className="ex-form">
        {/* Client */}
        <section className="ex-form__section">
          <h4 className="ex-form__section-title">
            <IconUsers className="icon--sm" />
            {t('inquiries.fields.client')}
          </h4>
          <div className="ex-form__grid">
            <ClientSelectField
              label={t('inquiries.fields.client')}
              required
              value={values.clientId}
              fallbackName={values.clientName}
              onChange={(clientId) => set('clientId', clientId)}
              onSelect={updateClient}
              error={errors.clientName ? t(errors.clientName) : undefined}
            />
          </div>
        </section>

        {/* Request */}
        <section className="ex-form__section">
          <h4 className="ex-form__section-title">{t('inquiries.form.section.request')}</h4>
          <div className="ex-form__grid">
            <SelectField
              label={t('inquiries.fields.inquiryType')}
              value={values.inquiryType}
              onChange={(e) => set('inquiryType', e.target.value as InquiryFormValues['inquiryType'])}
            >
              {TYPE_OPTIONS.map((tp) => (
                <option key={tp} value={tp}>
                  {t(`inquiries.type.${tp}`)}
                </option>
              ))}
            </SelectField>

            {values.inquiryType === 'hotel' && (
              <>
                <div className="ex-form__span-2">
                  {values.manualHotel ? (
                    <div className="ht-manual-hotel">
                      <AutocompleteInput
                        label={t('inquiries.fields.hotel')}
                        required
                        value={values.hotelName}
                        onChange={(value) => set('hotelName', value)}
                        suggestions={[]}
                        error={errors.hotelName ? t(errors.hotelName) : undefined}
                      />
                      {hotels.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setValues((v) => ({ ...v, manualHotel: false }))}
                          className="ht-manual-hotel__link"
                        >
                          <IconBuilding className="icon--sm" />
                          {t('hotel.pickFromList')}
                        </button>
                      )}
                    </div>
                  ) : (
                    <HotelSelectField
                      label={t('inquiries.fields.hotel')}
                      value={values.hotelId}
                      hotels={hotels}
                      onChange={handleHotelChange}
                      onUseCustom={handleUseCustomHotel}
                    />
                  )}
                </div>
                {selectedHotel && !values.manualHotel && (
                  <div className="ex-form__span-2">
                    <RoomTypeSelectField
                      label={t('inquiries.fields.roomType')}
                      value={values.roomTypeId}
                      roomTypes={selectedHotel.roomTypes}
                      onChange={handleRoomTypeChange}
                    />
                  </div>
                )}
                {values.roomTypeId === 'custom' && (
                  <div className="ex-form__span-2">
                    <TextField
                      label={t('inquiries.fields.roomType')}
                      value={values.roomType}
                      onChange={(e) => set('roomType', e.target.value)}
                      placeholder={t('hotel.customRoomType')}
                      error={errors.roomType ? t(errors.roomType) : undefined}
                    />
                  </div>
                )}
                {values.manualHotel && (
                  <div className="ex-form__span-2">
                    <TextField
                      label={t('inquiries.fields.roomType')}
                      value={values.roomType}
                      onChange={(e) => set('roomType', e.target.value)}
                      placeholder={t('hotel.customRoomType')}
                      hint={t('common.optional')}
                      error={errors.roomType ? t(errors.roomType) : undefined}
                    />
                  </div>
                )}
                <DateField
                  label={t('inquiries.fields.desiredCheckIn')}
                  value={values.desiredCheckIn}
                  onChange={(e) => set('desiredCheckIn', e.target.value)}
                />
                <DateField
                  label={t('inquiries.fields.desiredCheckOut')}
                  value={values.desiredCheckOut}
                  onChange={(e) => set('desiredCheckOut', e.target.value)}
                  error={errors.desiredCheckOut ? t(errors.desiredCheckOut) : undefined}
                />
                <NumberField
                  label={t('inquiries.fields.numberOfGuests')}
                  min={1}
                  step={1}
                  value={values.numberOfGuests}
                  onChange={(e) => set('numberOfGuests', e.target.value)}
                  error={errors.numberOfGuests ? t(errors.numberOfGuests) : undefined}
                />
                <NumberField
                  label={t('inquiries.fields.numberOfRooms')}
                  min={1}
                  step={1}
                  value={values.numberOfRooms}
                  onChange={(e) => set('numberOfRooms', e.target.value)}
                  error={errors.numberOfRooms ? t(errors.numberOfRooms) : undefined}
                />
                <NumberField
                  label={t('inquiries.fields.amountPaid')}
                  min={0}
                  step="0.01"
                  value={values.amountPaid}
                  onChange={(e) => set('amountPaid', e.target.value)}
                  hint={t('common.optional')}
                  error={errors.amountPaid ? t(errors.amountPaid) : undefined}
                />
                <DateField
                  label={t('inquiries.fields.hotelPaymentDate')}
                  value={values.hotelPaymentDate}
                  onChange={(e) => set('hotelPaymentDate', e.target.value)}
                />
              </>
            )}

            {values.inquiryType !== 'hotel' && (
              <>
                <DateField
                  label={t('inquiries.fields.desiredCheckIn')}
                  value={values.desiredCheckIn}
                  onChange={(e) => set('desiredCheckIn', e.target.value)}
                />
                {values.inquiryType === 'transfer' && (
                  <TextField
                    label={t('inquiries.fields.desiredCheckOut')}
                    value={values.desiredCheckOut}
                    onChange={(e) => set('desiredCheckOut', e.target.value)}
                    placeholder={t('transfer.toPlaceholder')}
                    hint={t('common.optional')}
                  />
                )}
                <NumberField
                  label={t('inquiries.fields.numberOfGuests')}
                  min={1}
                  step={1}
                  value={values.numberOfGuests}
                  onChange={(e) => set('numberOfGuests', e.target.value)}
                  error={errors.numberOfGuests ? t(errors.numberOfGuests) : undefined}
                />
              </>
            )}

            <div className="ex-form__span-2">
              <TextAreaField
                label={t('inquiries.fields.notes')}
                value={values.notes}
                onChange={(e) => set('notes', e.target.value)}
                placeholder={t('inquiries.fields.notes')}
              />
            </div>
          </div>
        </section>

        {/* Assignment */}
        <section className="ex-form__section">
          <h4 className="ex-form__section-title">{t('inquiries.form.section.assignment')}</h4>
          <div className="ex-form__grid">
            <SelectField
              label={t('inquiries.fields.status')}
              value={values.status}
              onChange={(e) =>
                setValues((v) => ({ ...v, status: e.target.value as InquiryFormValues['status'] }))
              }
            >
              {STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {t(`inquiries.status.${st}`)}
                </option>
              ))}
            </SelectField>

            {values.status === 'lost' && (
              <TextField
                label={t('inquiries.fields.lostReason')}
                required
                value={values.lostReason}
                onChange={(e) => set('lostReason', e.target.value)}
                error={errors.lostReason ? t(errors.lostReason) : undefined}
              />
            )}

            <div className="ex-form__span-2">
              <EmployeeSelectField
                label={t('inquiries.fields.assignedTo')}
                value={values.assignedToId}
                fallbackName={values.manualAssignedTo ? values.assignedTo : undefined}
                employees={activeEmployees}
                onChange={(emp) =>
                  setValues((v) => ({
                    ...v,
                    assignedToId: emp?._id ?? '',
                    assignedTo: emp?.fullName ?? '',
                    manualAssignedTo: !emp,
                  }))
                }
              />
            </div>
          </div>
        </section>

        <div className="ex-form__footer">
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="submit" className="btn btn--primary">
            {t('common.save')}
          </button>
        </div>
      </form>
    </Modal>
  );
}