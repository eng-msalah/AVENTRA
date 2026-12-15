import { useEffect, useMemo, useRef, useState } from 'react';
import type { Transfer, TransferServiceType, Employee } from '@/shared/types';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import { addTransfer, updateTransfer } from '@/features/transfers/transfersSlice';
import { convertInquiry } from '@/features/inquiries/inquiriesSlice';
import { useI18n } from '@/shared/hooks/useI18n';
import { useInvoices } from '@/shared/hooks/useInvoices';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useSavedValues } from '@/features/savedValues/useSavedValues';
import {
  emptyTransferFormValues,
  transferToFormValues,
  validateTransferForm,
  formValuesToTransfer,
  type TransferFormValues,
  type TransferFormErrors,
  type TransferFormPrefill,
} from '@/shared/utils/validation';
import { formatDate, formatMoney, round2 } from '@/shared/utils/format';
import { flushPendingPush } from '@/shared/store/cloudSync';
import {
  Modal,
  TextField,
  NumberField,
  DateField,
  SelectField,
  TextAreaField,
  IconCar,
  IconClock,
  IconLink,
  IconClose,
  IconFileText,
  IconCalendar,
} from '@/shared/components/ui';
import { CarSelectField } from './CarSelectField';
import { ClientSelectField } from '@/features/clients/components/ClientSelectField';
import { EmployeeSelectField } from '@/features/employees/components/EmployeeSelectField';
import { TransferBannerArt } from './TransferBannerArt';
import '@/features/excursions/components/excursions.css';
import '@/features/flights/components/flights.css';
import './transfers.css';

interface TransferFormProps {
  open: boolean;
  editing: Transfer | null;
  onClose: () => void;
  /** Client identity used to pre-fill a brand-new transfer ('' editing is null). */
  prefill?: TransferFormPrefill;
  /** When a brand-new transfer is saved, mark this inquiry won and link it. */
  convertFromInquiryId?: string;
}

/** Transfer form fields that are auto-filled when a booking is linked. */
const AUTO_FILL_FIELDS = ['clientName', 'clientDefaultCountryCode', 'clientId', 'to', 'date'] as const;
type AutoFillField = (typeof AUTO_FILL_FIELDS)[number];

export function TransferForm({ open, editing, onClose, prefill, convertFromInquiryId }: TransferFormProps) {
  const { t } = useI18n();
  const dispatch = useAppDispatch();
  const currencies = useCurrencies();
  const cars = useAppSelector((s) => s.cars.cars);
  const bookings = useAppSelector((s) => s.bookings.bookings);
  const { printTransferInvoice } = useInvoices();
  const saved = useSavedValues();
  const employees = useAppSelector((s) => s.employees.employees);

  const activeEmployees = useMemo(
    () => employees.filter((e) => !e.archived),
    [employees],
  );

  const [values, setValues] = useState<TransferFormValues>(emptyTransferFormValues);
  const [errors, setErrors] = useState<TransferFormErrors>({});
  const [bookingSearch, setBookingSearch] = useState('');
  const [linkOpen, setLinkOpen] = useState(false);
  const [autoFilled, setAutoFilled] = useState<Set<AutoFillField>>(new Set());
  const [flashFields, setFlashFields] = useState<Set<AutoFillField>>(new Set());
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selectedClientPhoneRef = useRef<string>('');
  const clients = useAppSelector((s) => s.clients.clients);

  useEffect(() => {
    if (open) {
      selectedClientPhoneRef.current = editing?.clientPhone ?? prefill?.clientPhone ?? '';
      if (!editing && prefill?.clientId) {
        const client = clients.find((c) => c._id === prefill.clientId);
        if (client) selectedClientPhoneRef.current = client.phone ?? '';
      }
      setValues(
        editing
          ? transferToFormValues(editing)
          : { ...emptyTransferFormValues, ...(prefill ?? {}) },
      );
      setErrors({});
      setBookingSearch('');
      setLinkOpen(!!editing?.linkedBookingId);
      setAutoFilled(new Set());
      setFlashFields(new Set());
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing, prefill]);

  useEffect(
    () => () => {
      if (flashTimer.current) clearTimeout(flashTimer.current);
    },
    [],
  );

  const set = <K extends keyof TransferFormValues>(key: K, value: string) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => {
      if (!e[key]) return e;
      const next = { ...e };
      delete next[key];
      return next;
    });
    if (AUTO_FILL_FIELDS.includes(key as AutoFillField)) {
      setAutoFilled((prev) => {
        if (!prev.has(key as AutoFillField)) return prev;
        const next = new Set(prev);
        next.delete(key as AutoFillField);
        return next;
      });
    }
  };

  const selectableCars = useMemo(
    () => cars.filter((c) => !c.archived || c._id === values.carId),
    [cars, values.carId],
  );

  const handleDriverChange = (employee: Employee | null) => {
    setValues((v) => ({
      ...v,
      driverEmployeeId: employee?._id ?? '',
      driverName: employee?.fullName ?? v.driverName,
    }));
  };

  const handleCarChange = (carId: string) => {
    setValues((v) => {
      const next: TransferFormValues = { ...v, carId };
      const car = cars.find((c) => c._id === carId);
      if (car) {
        next.carType = car.carType;
        next.driverName = car.driverName ?? '';
        next.driverPhone = car.driverPhone ?? '';
        next.driverEmployeeId = car.driverEmployeeId ?? '';
      }
      return next;
    });
  };

  const filteredBookings = useMemo(() => {
    const q = bookingSearch.trim().toLowerCase();
    let list = bookings;
    if (q) {
      list = bookings.filter(
        (b) =>
          b.clientName.toLowerCase().includes(q) ||
          (b.clientPhone ?? '').toLowerCase().includes(q) ||
          (b.bookingNumber ?? '').toLowerCase().includes(q),
      );
    }
    const selected = bookings.find((b) => b._id === values.linkedBookingId);
    if (selected && !list.some((b) => b._id === selected._id)) {
      return [selected, ...list];
    }
    return list;
  }, [bookings, bookingSearch, values.linkedBookingId]);

  const linkedBooking = bookings.find((b) => b._id === values.linkedBookingId);

  const toDateOnly = (value: string): string => {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
    return match ? `${match[1]}-${match[2]}-${match[3]}` : '';
  };

  const flash = (fields: AutoFillField[]) => {
    setFlashFields(new Set(fields));
    if (flashTimer.current) clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlashFields(new Set()), 1600);
  };

  const handleBookingChange = (bookingId: string) => {
    if (!bookingId) {
      setValues((v) => {
        const next = { ...v, linkedBookingId: '' };
        for (const f of AUTO_FILL_FIELDS) {
          if (autoFilled.has(f)) next[f] = '';
        }
        return next;
      });
      setAutoFilled(new Set());
      setFlashFields(new Set());
      return;
    }
    const booking = bookings.find((b) => b._id === bookingId);
    const date = toDateOnly(booking?.checkIn ?? '');
    selectedClientPhoneRef.current = booking?.clientPhone ?? selectedClientPhoneRef.current;
    const next: TransferFormValues = { ...values, linkedBookingId: bookingId };
    const nextAuto = new Set<AutoFillField>(autoFilled);
    const flashed: AutoFillField[] = [];
    for (const f of AUTO_FILL_FIELDS) {
      const wasAuto = nextAuto.has(f);
      if (next[f] !== '' && !wasAuto) continue;
      let value = '';
      if (booking) {
        if (f === 'clientName') value = booking.clientName;
        else if (f === 'clientDefaultCountryCode') value = booking.clientDefaultCountryCode ?? '';
        else if (f === 'clientId') value = booking.clientId ?? '';
        else if (f === 'to') value = booking.hotelName;
        else if (f === 'date') value = date;
      }
      if (wasAuto) {
        next[f] = value;
        if (value) flashed.push(f);
        continue;
      }
      if (!value) continue;
      next[f] = value;
      nextAuto.add(f);
      flashed.push(f);
    }
    setValues(next);
    setAutoFilled(nextAuto);
    flash(flashed);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors = validateTransferForm(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    const transfer = formValuesToTransfer(values, editing ?? undefined, selectedClientPhoneRef.current);
    saved.remember('clientNames', [values.clientName]);
    saved.remember('driverNames', [values.driverName]);
    if (editing) {
      dispatch(updateTransfer(transfer));
    } else {
      if (convertFromInquiryId) {
        transfer.convertedInquiryId = convertFromInquiryId;
        dispatch(
          convertInquiry({
            id: convertFromInquiryId,
            kind: 'transfer',
            serviceId: transfer._id,
          }),
        );
      }
      dispatch(addTransfer(transfer));
    }
    flushPendingPush();
    onClose();
  };

  const currencyOptions = currencies.map((c) => (
    <option key={c.code} value={c.code}>
      {c.code} — {c.name}
    </option>
  ));

  const serviceTypeOptions: { value: TransferServiceType; label: string }[] = [
    { value: 'VIP', label: t('transfer.serviceTypeVip') },
    { value: 'regular', label: t('transfer.serviceTypeRegular') },
  ];

  const remaining = round2((Number(values.price) || 0) - (Number(values.paidAmount) || 0));
  const previewsReady = Number(values.price) > 0;

  const banner = (
    <div className="ff-banner">
      <div className="ff-banner__content">
        <p className="ff-banner__eyebrow">
          <IconCalendar className="ff-banner__eyebrow-icon icon--sm" />
          {t(editing ? 'transfer.formTitle.edit' : 'transfer.formTitle.add')}
          <span className="ff-banner__eyebrow-dot" aria-hidden="true" />
          {formatDate(new Date().toISOString())}
        </p>
        <h3 className="ff-banner__title">{t('transfer.planHeader')}</h3>
        <p className="ff-banner__sub">{t('transfer.bannerSub')}</p>
      </div>
      <TransferBannerArt className="ff-banner__art" />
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
      title={t(editing ? 'transfer.formTitle.edit' : 'transfer.formTitle.add')}
    >
      <form onSubmit={handleSubmit} noValidate className="ex-form">
        {/* Service details */}
        <section className="ex-form__section">
          <h4 className="ex-form__section-title">
            <IconCar className="icon--sm" />
            {t('transfer.section.details')}
          </h4>
          <div className="ex-form__grid">
            <TextField
              label={t('form.transferNumber')}
              value={editing?.transferNumber ?? t('form.bookingNumberAuto')}
              readOnly
              disabled
              hint={editing ? undefined : t('form.bookingNumberAuto')}
            />
            <ClientSelectField
              label={t('transfer.clientName')}
              required
              value={values.clientId}
              fallbackName={values.clientName}
              onChange={(clientId) => set('clientId', clientId)}
              onSelect={(client) => {
                selectedClientPhoneRef.current = client.phone ?? '';
                setValues((v) => ({
                  ...v,
                  clientId: client._id,
                  clientName: client.fullName,
                  clientDefaultCountryCode: client.defaultCountryCode ?? '',
                }));
              }}
              error={errors.clientName ? t(errors.clientName) : undefined}
              highlighted={flashFields.has('clientName')}
            />
            <TextField
              label={t('transfer.serviceDescription')}
              value={values.serviceDescription}
              onChange={(e) => set('serviceDescription', e.target.value)}
              placeholder={t('transfer.serviceDescriptionPlaceholder')}
              hint={t('common.optional')}
            />
            <TextField
              label={t('transfer.from')}
              required
              value={values.from}
              onChange={(e) => set('from', e.target.value)}
              error={errors.from ? t(errors.from) : undefined}
            />
            <TextField
              label={t('transfer.to')}
              required
              value={values.to}
              onChange={(e) => set('to', e.target.value)}
              error={errors.to ? t(errors.to) : undefined}
              highlighted={flashFields.has('to')}
              hint={autoFilled.has('to') ? t('transfer.autoFillToHint') : undefined}
            />
            <div className="ex-form__span-2">
              <CarSelectField
                label={t('transfer.car')}
                required
                value={values.carId}
                cars={selectableCars}
                onChange={handleCarChange}
                hint={t('transfer.selectCarHint')}
                error={errors.carId ? t(errors.carId) : undefined}
              />
            </div>
            <EmployeeSelectField
              label={t('transfer.driverName')}
              value={values.driverEmployeeId}
              employees={activeEmployees}
              fallbackName={values.driverName}
              onChange={handleDriverChange}
              hint={t('transfer.driverTripHint')}
            />
            <TextField
              label={t('transfer.driverPhone')}
              value={values.driverPhone}
              onChange={(e) => set('driverPhone', e.target.value)}
              placeholder={t('transfer.driverPhonePlaceholder')}
              dir="ltr"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              hint={t('common.optional')}
              error={errors.driverPhone ? t(errors.driverPhone) : undefined}
            />
            <SelectField
              label={t('transfer.serviceType')}
              required
              value={values.serviceType}
              onChange={(e) => set('serviceType', e.target.value)}
            >
              {serviceTypeOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </SelectField>
          </div>
        </section>

        {/* Link to booking */}
        <section className="ex-form__section">
          <h4 className="ex-form__section-title">
            <IconLink className="icon--sm" />
            {t('transfer.linkBooking')}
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
                    {t('transfer.unlinkBooking')}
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
                {t('transfer.linkBooking')}
              </button>
            </div>
          )}
        </section>

        {/* Timing */}
        <section className="ex-form__section">
          <h4 className="ex-form__section-title">
            <IconClock className="icon--sm" />
            {t('transfer.section.timing')}
          </h4>
          <div className="ex-form__grid">
            <DateField
              label={t('transfer.date')}
              required
              value={values.date}
              onChange={(e) => set('date', e.target.value)}
              error={errors.date ? t(errors.date) : undefined}
              highlighted={flashFields.has('date')}
            />
            <TextField
              label={t('transfer.timeFrom')}
              required
              type="time"
              value={values.timeFrom}
              onChange={(e) => set('timeFrom', e.target.value)}
              error={errors.timeFrom ? t(errors.timeFrom) : undefined}
            />
            <TextField
              label={t('transfer.timeTo')}
              type="time"
              value={values.timeTo}
              onChange={(e) => set('timeTo', e.target.value)}
              hint={t('common.optional')}
              error={errors.timeTo ? t(errors.timeTo) : undefined}
            />
            <TextField
              label={t('transfer.waitingDuration')}
              value={values.waitingDuration}
              onChange={(e) => set('waitingDuration', e.target.value)}
              placeholder={t('transfer.waitingDurationPlaceholder')}
              hint={t('common.optional')}
            />
          </div>
        </section>

        {/* Financials */}
        <section className="ex-form__section">
          <h4 className="ex-form__section-title">
            {t('transfer.section.money')}
          </h4>
          <div className="ex-form__grid">
            <div className="ex-form__pair">
              <NumberField
                label={t('transfer.price')}
                required
                min={0}
                step="0.01"
                value={values.price}
                onChange={(e) => set('price', e.target.value)}
                error={errors.price ? t(errors.price) : undefined}
              />
              <SelectField
                label={t('transfer.currency')}
                required
                value={values.currency}
                onChange={(e) => set('currency', e.target.value)}
              >
                {currencyOptions}
              </SelectField>
            </div>
            <NumberField
              label={t('transfer.paidAmount')}
              min={0}
              step="0.01"
              value={values.paidAmount}
              onChange={(e) => set('paidAmount', e.target.value)}
              error={errors.paidAmount ? t(errors.paidAmount) : undefined}
              hint={t('transfer.paidHint')}
            />
          </div>

          {/* Live preview */}
          <div className="ff-summary__price">
            <span className="ff-summary__price-label">
              {t('transfer.price')}
            </span>
            <span className="ff-summary__price-value" dir="ltr">
              {previewsReady ? formatMoney(Number(values.price), values.currency, currencies) : '—'}
            </span>
            <div className="ff-summary__price-meta">
              <span className="ff-summary__price-item">
                <span className="ff-summary__price-item-label">
                  {t('transfer.paidAmount')}
                </span>
                <strong
                  className="ff-summary__price-item-value ff-summary__price--ok"
                  dir="ltr"
                >
                  {previewsReady ? formatMoney(Number(values.paidAmount) || 0, values.currency, currencies) : '—'}
                </strong>
              </span>
              <span className="ff-summary__price-item">
                <span className="ff-summary__price-item-label">
                  {t('transfer.remaining')}
                </span>
                <strong
                  className={`ff-summary__price-item-value ${
                    remaining > 0.001 ? 'ff-summary__price--warn' : 'ff-summary__price--ok'
                  }`}
                  dir="ltr"
                >
                  {previewsReady ? formatMoney(remaining, values.currency, currencies) : '—'}
                </strong>
              </span>
            </div>
            {!previewsReady && (
              <p className="bk-summary__hint">{t('transfer.previewHint')}</p>
            )}
          </div>
        </section>

        {/* Notes */}
        <section className="ex-form__section">
          <h4 className="ex-form__section-title">
            {t('transfer.section.notes')}
          </h4>
          <TextAreaField
            label={t('transfer.notes')}
            placeholder={t('transfer.notesPlaceholder')}
            value={values.notes}
            onChange={(e) => set('notes', e.target.value)}
          />
        </section>

        {editing && (
          <div className="ex-form__invoice-row">
            <button
              type="button"
              onClick={() => printTransferInvoice(editing)}
              className="btn btn--secondary ex-form__invoice-button"
            >
              <IconFileText className="icon--sm" />
              {t('invoice.generate')}
            </button>
          </div>
        )}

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
