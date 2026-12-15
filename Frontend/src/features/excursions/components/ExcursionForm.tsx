import { useEffect, useMemo, useRef, useState } from 'react';
import type { Excursion, ProfitSplitMode, Employee } from '@/shared/types';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import { addExcursion, updateExcursion } from '@/features/excursions/excursionsSlice';
import { convertInquiry } from '@/features/inquiries/inquiriesSlice';
import { useI18n } from '@/shared/hooks/useI18n';
import { useRecordPermissions } from '@/shared/hooks/useRecordPermissions';
import { useInvoices } from '@/shared/hooks/useInvoices';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useExchangeRates } from '@/features/exchangeRates/useExchangeRates';
import { useSavedValues } from '@/features/savedValues/useSavedValues';
import {
  EMPTY_TRIP,
  emptyExcursionFormValues,
  excursionToFormValues,
  validateExcursionForm,
  formValuesToExcursion,
  type ExcursionFormValues,
  type ExcursionFormErrors,
  type ExcursionTripFormValue,
  type ExcursionFormPrefill,
} from '@/shared/utils/validation';
import { convertAmount } from '@/shared/utils/finance/currency';
import { formatMoney, formatDate, round2 } from '@/shared/utils/format';
import { flushPendingPush } from '@/shared/store/cloudSync';
import {
  Modal,
  TextField,
  NumberField,
  DateField,
  SelectField,
  TextAreaField,
  AutocompleteInput,
  IconCompass,
  IconClock,
  IconCalendar,
  IconLink,
  IconClose,
  IconFileText,
  IconPlus,
  IconCheck,
  IconWarning,
} from '@/shared/components/ui';
import { ExcursionFormBannerArt } from './ExcursionFormBannerArt';
import { ProviderSelectField } from './ProviderSelectField';
import { ClientSelectField } from '@/features/clients/components/ClientSelectField';
import { EmployeeSelectField } from '@/features/employees/components/EmployeeSelectField';
import './excursions.css';

interface ExcursionFormProps {
  open: boolean;
  editing: Excursion | null;
  onClose: () => void;
  /** Client identity used to pre-fill a brand-new excursion ('' editing is null). */
  prefill?: ExcursionFormPrefill;
  /** When a brand-new excursion is saved, mark this inquiry won and link it. */
  convertFromInquiryId?: string;
}

/** Excursion form fields that are auto-filled when a booking is linked. */
const AUTO_FILL_FIELDS = ['clientName', 'clientDefaultCountryCode', 'clientId', 'tripDate'] as const;
type AutoFillField = (typeof AUTO_FILL_FIELDS)[number];

export function ExcursionForm({ open, editing, onClose, prefill, convertFromInquiryId }: ExcursionFormProps) {
  const { t } = useI18n();
  const dispatch = useAppDispatch();
  const currencies = useCurrencies();
  const { rates } = useExchangeRates();
  const base = useAppSelector((s) => s.settings.baseCurrency);
  const authUser = useAppSelector((s) => s.auth.user);
  const providers = useAppSelector((s) => s.providers.providers);
  const bookings = useAppSelector((s) => s.bookings.bookings);
  const employees = useAppSelector((s) => s.employees.employees);
  const hotels = useAppSelector((s) => s.hotels.hotels);
  const { printExcursionInvoice } = useInvoices();
  const saved = useSavedValues();

  const activeEmployees = useMemo(
    () => employees.filter((e) => !e.archived),
    [employees],
  );

  const [values, setValues] = useState<ExcursionFormValues>(emptyExcursionFormValues);
  const [errors, setErrors] = useState<ExcursionFormErrors>({});
  const [bookingSearch, setBookingSearch] = useState('');
  const [linkOpen, setLinkOpen] = useState(false);
  const [autoFilled, setAutoFilled] = useState<Set<AutoFillField>>(new Set());
  const [flashFields, setFlashFields] = useState<Set<AutoFillField>>(new Set());
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selectedClientPhoneRef = useRef<string>('');
  const clients = useAppSelector((s) => s.clients.clients);

  // Staff always own what they save: the backend stamps bookedById to their
  // linked employee, so the picker is locked to themselves for non-admins.
  const { admin: isAdminUser } = useRecordPermissions();

  useEffect(() => {
    if (open) {
      selectedClientPhoneRef.current = editing?.clientPhone ?? prefill?.clientPhone ?? '';
      if (!editing && prefill?.clientId) {
        const client = clients.find((c) => c._id === prefill.clientId);
        if (client) selectedClientPhoneRef.current = client.phone ?? '';
      }
      // Prefill "Booked by" with the signed-in user on a new excursion.
      const prefilledBy = authUser?.displayName || authUser?.email || emptyExcursionFormValues.bookedBy;
      const matchedEmp = prefilledBy ? activeEmployees.find((e) => e.fullName === prefilledBy) : null;
      setValues(
        editing
          ? excursionToFormValues(editing)
          : {
              ...emptyExcursionFormValues,
              ...(prefill ?? {}),
              bookedBy: prefilledBy,
              bookedById: matchedEmp?._id ?? '',
            },
      );
      setErrors({});
      setBookingSearch('');
      setLinkOpen(!!editing?.linkedBookingId);
      setAutoFilled(new Set());
      setFlashFields(new Set());
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing, authUser, prefill, activeEmployees]);

  useEffect(
    () => () => {
      if (flashTimer.current) clearTimeout(flashTimer.current);
    },
    [],
  );

  const set = <K extends keyof ExcursionFormValues>(key: K, value: string) => {
    setValues((v) => ({ ...v, [key]: value }));
    clearError(key);
    if (AUTO_FILL_FIELDS.includes(key as AutoFillField)) {
      setAutoFilled((prev) => {
        if (!prev.has(key as AutoFillField)) return prev;
        const next = new Set(prev);
        next.delete(key as AutoFillField);
        return next;
      });
    }
  };

  const handleBookedByChange = (employee: Employee | null) => {
    setValues((v) => ({
      ...v,
      bookedById: employee?._id ?? '',
      bookedBy: employee?.fullName ?? v.bookedBy,
    }));
    clearError('bookedBy');
  };

  const handleSecondEmployeeChange = (employee: Employee | null) => {
    setValues((v) => ({
      ...v,
      secondEmployeeId: employee?._id ?? '',
      secondEmployee: employee?.fullName ?? v.secondEmployee,
    }));
    clearError('secondEmployee');
    clearError('splitSum');
  };

  const setTrip = (
    index: number,
    field: keyof ExcursionTripFormValue,
    value: string,
  ) => {
    setValues((v) => ({
      ...v,
      trips: v.trips.map((t, i) => (i === index ? { ...t, [field]: value } : t)),
    }));
    if (field === 'tripDate' && index === 0) {
      setAutoFilled((prev) => {
        if (!prev.has('tripDate')) return prev;
        const next = new Set(prev);
        next.delete('tripDate');
        return next;
      });
    }
    setErrors((e) => {
      const key = `trips.${index}.${field}`;
      if (!e[key]) return e;
      const next = { ...e };
      delete next[key];
      return next;
    });
  };

  const addTrip = () =>
    setValues((v) => ({ ...v, trips: [...v.trips, { ...EMPTY_TRIP }] }));

  const removeTrip = (index: number) =>
    setValues((v) => ({ ...v, trips: v.trips.filter((_, i) => i !== index) }));

  const selectableProviders = useMemo(
    () => providers.filter((p) => !p.archived || p._id === values.providerId),
    [providers, values.providerId],
  );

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

  const activeHotels = useMemo(
    () => (hotels ?? []).filter((h) => !h.archived).map((h) => h.hotelName),
    [hotels],
  );

  const autoLinkedBooking = useMemo(() => {
    if (!values.clientId || !values.hotelName.trim() || !values.roomNumber.trim()) return null;
    const match = bookings.find(
      (b) =>
        b.clientId === values.clientId &&
        b.hotelName?.toLowerCase() === values.hotelName.trim().toLowerCase() &&
        b.hotelBookingNo?.toLowerCase() === values.roomNumber.trim().toLowerCase(),
    );
    return match ?? undefined;
  }, [bookings, values.clientId, values.hotelName, values.roomNumber]);

  useEffect(() => {
    if (!autoLinkedBooking || values.linkedBookingId) return;
    setValues((v) => ({ ...v, linkedBookingId: autoLinkedBooking._id }));
  }, [autoLinkedBooking, values.linkedBookingId]);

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
        const next: ExcursionFormValues = { ...v, linkedBookingId: '' };
        for (const f of AUTO_FILL_FIELDS) {
          if (!autoFilled.has(f)) continue;
          if (f === 'tripDate') {
            next.trips = next.trips.map((t, i) =>
              i === 0 ? { ...t, tripDate: '' } : t,
            );
          } else {
            next[f] = '';
          }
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
    const next: ExcursionFormValues = { ...values, linkedBookingId: bookingId };
    const nextAuto = new Set<AutoFillField>(autoFilled);
    const flashed: AutoFillField[] = [];
    for (const f of AUTO_FILL_FIELDS) {
      const wasAuto = nextAuto.has(f);
      if (f === 'tripDate') {
        if (next.trips[0]?.tripDate !== '' && !wasAuto) continue;
        if (wasAuto) {
          if (date) flashed.push(f);
          continue;
        }
        if (!date) continue;
        nextAuto.add(f);
        flashed.push(f);
        continue;
      }
      if (next[f] !== '' && !wasAuto) continue;
      let value = '';
      if (booking) {
        if (f === 'clientName') value = booking.clientName;
        else if (f === 'clientDefaultCountryCode') value = booking.clientDefaultCountryCode ?? '';
        else if (f === 'clientId') value = booking.clientId ?? '';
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
    if (booking) {
      next.trips = next.trips.map((t, i) =>
        i === 0 ? { ...t, tripDate: date } : t,
      );
    } else if (autoFilled.has('tripDate')) {
      next.trips = next.trips.map((t, i) =>
        i === 0 ? { ...t, tripDate: '' } : t,
      );
    }
    setValues(next);
    setAutoFilled(nextAuto);
    flash(flashed);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors = validateExcursionForm(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    const excursion = formValuesToExcursion(values, editing ?? undefined, selectedClientPhoneRef.current);
    saved.remember('clientNames', [values.clientName]);
    saved.remember('tripTypes', values.trips.map((t) => t.tripType));
    saved.remember('employeeNames', [values.bookedBy, values.secondEmployee]);
    if (editing) {
      dispatch(updateExcursion(excursion));
    } else {
      if (convertFromInquiryId) {
        excursion.convertedInquiryId = convertFromInquiryId;
        dispatch(
          convertInquiry({
            id: convertFromInquiryId,
            kind: 'excursion',
            serviceId: excursion._id,
          }),
        );
      }
      dispatch(addExcursion(excursion));
    }
    flushPendingPush();
    onClose();
  };

  const currencyOptions = currencies.map((c) => (
    <option key={c.code} value={c.code}>
      {c.code} — {c.name}
    </option>
  ));

  const clearError = (key: keyof ExcursionFormErrors) => {
    setErrors((e) => {
      if (!e[key]) return e;
      const next = { ...e };
      delete next[key];
      return next;
    });
  };

  const handleSplitToggle = (enabled: boolean) => {
    if (enabled) {
      setValues((v) => ({
        ...v,
        profitSplitMode: v.profitSplitMode === 'single' ? 'equal' : v.profitSplitMode,
      }));
    } else {
      setValues((v) => ({
        ...v,
        secondEmployee: '',
        secondEmployeeId: '',
        profitSplitMode: 'single',
        employee1ProfitShare: '100',
        employee2ProfitShare: '0',
      }));
      setErrors((e) => {
        const next = { ...e };
        delete next.secondEmployee;
        delete next.employee1ProfitShare;
        delete next.employee2ProfitShare;
        delete next.splitSum;
        return next;
      });
    }
  };

  const handleSplitMode = (mode: ProfitSplitMode) => {
    clearError('splitSum');
    setValues((v) =>
      mode === 'equal'
        ? { ...v, profitSplitMode: 'equal', employee1ProfitShare: '50', employee2ProfitShare: '50' }
        : { ...v, profitSplitMode: 'manual' },
    );
  };

  const priceBase =
    convertAmount(
      Number(values.clientPrice) || 0,
      values.clientCurrency,
      base,
      rates,
    ) ?? 0;
  const costBase =
    convertAmount(
      Number(values.providerCost) || 0,
      values.providerCostCurrency,
      base,
      rates,
    ) ?? 0;
  const profit = round2(priceBase - costBase);
  const previewsReady = values.clientCurrency && values.providerCostCurrency && priceBase !== 0;

  const splitEnabled = values.profitSplitMode !== 'single';
  const share1 = Number(values.employee1ProfitShare) || 0;
  const share2 = Number(values.employee2ProfitShare) || 0;
  const splitSum = share1 + share2;
  const splitSumOk = Math.abs(splitSum - 100) < 0.001;
  const splitSumMessage = t('form.splitSumHint').replace('{sum}', String(splitSum));
  const frac1 = splitEnabled ? share1 / 100 : 1;
  const frac2 = splitEnabled ? share2 / 100 : 0;
  const emp1Base = round2(profit * frac1);
  const emp2Base = round2(profit * frac2);
  const emp1EGP = convertAmount(emp1Base, base, 'EGP', rates);
  const emp2EGP = convertAmount(emp2Base, base, 'EGP', rates);
  const emp1USD = convertAmount(emp1Base, base, 'USD', rates);
  const emp2USD = convertAmount(emp2Base, base, 'USD', rates);

  const banner = (
    <div className="ex-form-banner">
      <div className="ex-form-banner__content">
        <p className="ex-form-banner__eyebrow">
          <IconCalendar className="ex-form-banner__eyebrow-icon icon--sm" />
          {t(editing ? 'excursion.formTitle.edit' : 'excursion.formTitle.add')}
          <span className="ex-form-banner__eyebrow-dot" aria-hidden="true" />
          {formatDate(new Date().toISOString())}
        </p>
        <h3 className="ex-form-banner__title">{t('excursion.planHeader')}</h3>
        <p className="ex-form-banner__sub">{t('excursion.bannerSub')}</p>
      </div>
      <ExcursionFormBannerArt />
      <button
        type="button"
        onClick={onClose}
        className="ex-form-banner__close"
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
      className="ex-form-modal"
      header={banner}
      title={t(editing ? 'excursion.formTitle.edit' : 'excursion.formTitle.add')}
    >
      <form onSubmit={handleSubmit} noValidate className="ex-form">
        {/* Trip details */}
        <section className="ex-form__section">
          <h4 className="ex-form__section-title">
            <IconCompass className="icon--sm" />
            {t('excursion.section.details')}
          </h4>
          <div className="ex-form__grid">
            <TextField
              label={t('table.transferNumber')}
              value={editing?.excursionNumber ?? t('excursion.autoNumberHint')}
              readOnly
              disabled
              hint={editing ? undefined : t('excursion.autoNumberHint')}
            />
            <ClientSelectField
              label={t('excursion.clientName')}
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
            <div className="ex-form__span-2">
              <ProviderSelectField
                label={t('excursion.provider')}
                required
                value={values.providerId}
                providers={selectableProviders}
                onChange={(providerId) => set('providerId', providerId)}
                error={errors.providerId ? t(errors.providerId) : undefined}
              />
            </div>
            {isAdminUser ? (
              <EmployeeSelectField
                label={t('excursion.bookedBy')}
                required
                value={values.bookedById}
                employees={activeEmployees}
                fallbackName={values.bookedBy}
                allowCustom={false}
                onChange={handleBookedByChange}
                error={errors.bookedBy ? t(errors.bookedBy) : undefined}
              />
            ) : (
              <TextField
                label={t('excursion.bookedBy')}
                required
                value={values.bookedBy}
                readOnly
                disabled
              />
            )}
            <AutocompleteInput
              label={t('excursion.hotelName')}
              value={values.hotelName}
              onChange={(v) => set('hotelName', v)}
              suggestions={activeHotels}
              placeholder={t('excursion.hotelNamePlaceholder')}
            />
            <TextField
              label={t('excursion.roomNumber')}
              value={values.roomNumber}
              onChange={(e) => set('roomNumber', e.target.value)}
              placeholder={t('excursion.roomNumberPlaceholder')}
            />
          </div>
          {values.hotelName.trim() && values.roomNumber.trim() && values.clientId && (
            <div className={`ex-form__auto-link ${autoLinkedBooking ? 'ex-form__auto-link--found' : 'ex-form__auto-link--none'}`}>
              {autoLinkedBooking ? (
                <>
                  <IconCheck className="icon--sm" />
                  <span>{t('excursion.hotelLinked').replace('{bookingNumber}', autoLinkedBooking.bookingNumber ?? '—').replace('{hotelName}', autoLinkedBooking.hotelName)}</span>
                </>
              ) : (
                <>
                  <IconWarning className="icon--sm" />
                  <span>{t('excursion.hotelNotLinked')}</span>
                </>
              )}
            </div>
          )}
        </section>

        {/* Itinerary (multi-stop trips) */}
        <section className="ex-form__section">
          <h4 className="ex-form__section-title">
            <IconClock className="icon--sm" />
            {t('excursion.section.trips')}
          </h4>
          <div className="ex-form__trips">
            {values.trips.map((trip, i) => {
              const tripErr = (k: string): string | undefined => {
                const msg = errors[`trips.${i}.${k}`];
                return msg ? t(msg) : undefined;
              };
              return (
                <div className="ex-form__trip-row" key={i}>
                  <div className="ex-form__trip-row-head">
                    <span className="ex-form__trip-index">
                      {t('excursion.tripStop').replace('{count}', String(i + 1))}
                    </span>
                    {values.trips.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeTrip(i)}
                        className="ex-form__trip-remove"
                      >
                        <IconClose className="ex-icon--xs" />
                        {t('excursion.removeTrip')}
                      </button>
                    )}
                  </div>
                  <div className="ex-form__grid">
                    <AutocompleteInput
                      label={t('excursion.tripType')}
                      required
                      value={trip.tripType}
                      onChange={(value) => setTrip(i, 'tripType', value)}
                      suggestions={saved.tripTypes}
                      placeholder={t('excursion.tripTypePlaceholder')}
                      error={tripErr('tripType')}
                    />
                    <DateField
                      label={t('excursion.tripDate')}
                      required
                      value={trip.tripDate}
                      onChange={(e) => setTrip(i, 'tripDate', e.target.value)}
                      error={tripErr('tripDate')}
                      highlighted={i === 0 && flashFields.has('tripDate')}
                    />
                    <TextField
                      label={t('excursion.tripTime')}
                      required
                      type="time"
                      value={trip.tripTime}
                      onChange={(e) => setTrip(i, 'tripTime', e.target.value)}
                      error={tripErr('tripTime')}
                    />
                  </div>
                </div>
              );
            })}
            <button type="button" onClick={addTrip} className="btn btn--secondary ex-form__add-trip">
              <IconPlus className="icon--sm" />
              {t('excursion.addTrip')}
            </button>
          </div>
          <div className="ex-form__grid">
            <NumberField
              label={t('excursion.guests')}
              required
              min={1}
              step={1}
              value={values.guests}
              onChange={(e) => set('guests', e.target.value)}
              error={errors.guests ? t(errors.guests) : undefined}
            />
          </div>
        </section>

        {/* Link to booking */}
        <section className="ex-form__section">
          <h4 className="ex-form__section-title">
            <IconLink className="icon--sm" />
            {t('excursion.linkBooking')}
          </h4>
          <p className="ex-form__hint">{t('excursion.linkBookingHint')}</p>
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
                    {t('excursion.unlinkBooking')}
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
                {t('excursion.linkBooking')}
              </button>
            </div>
          )}
        </section>

        {/* Financials */}
        <section className="ex-form__section">
          <h4 className="ex-form__section-title">
            {t('excursion.section.money')}
          </h4>
          <div className="ex-form__grid">
            <div className="ex-form__pair">
              <NumberField
                label={t('excursion.clientPrice')}
                required
                min={0}
                step="0.01"
                value={values.clientPrice}
                onChange={(e) => set('clientPrice', e.target.value)}
                error={errors.clientPrice ? t(errors.clientPrice) : undefined}
              />
              <SelectField
                label={t('excursion.currency')}
                required
                value={values.clientCurrency}
                onChange={(e) => set('clientCurrency', e.target.value)}
              >
                {currencyOptions}
              </SelectField>
            </div>
            <NumberField
              label={t('excursion.amountPaid')}
              min={0}
              step="0.01"
              value={values.amountPaid}
              onChange={(e) => set('amountPaid', e.target.value)}
              error={errors.amountPaid ? t(errors.amountPaid) : undefined}
              hint={t('excursion.paidHint')}
            />
            <div className="ex-form__pair">
              <NumberField
                label={t('excursion.providerCost')}
                required
                min={0}
                step="0.01"
                value={values.providerCost}
                onChange={(e) => set('providerCost', e.target.value)}
                error={errors.providerCost ? t(errors.providerCost) : undefined}
              />
              <SelectField
                label={t('excursion.currency')}
                required
                value={values.providerCostCurrency}
                onChange={(e) => set('providerCostCurrency', e.target.value)}
              >
                {currencyOptions}
              </SelectField>
            </div>
            <DateField
              label={t('excursion.providerPaymentDate')}
              value={values.providerPaymentDate}
              onChange={(e) => set('providerPaymentDate', e.target.value)}
              hint={t('common.optional')}
            />
          </div>
        </section>

        {/* Profit sharing */}
        <section className="ex-form__section">
          <h4 className="ex-form__section-title">
            {t('excursion.section.split')}
          </h4>
          <label className="ex-form__split-toggle">
            <input
              type="checkbox"
              checked={splitEnabled}
              onChange={(e) => handleSplitToggle(e.target.checked)}
              className="ex-form__split-check"
            />
            <span className="ex-form__split-text">
              <span className="ex-form__split-title">
                {t('form.splitProfit')}
              </span>
              <span className="ex-form__split-hint">{t('form.splitProfitHint')}</span>
            </span>
          </label>

          {splitEnabled && (
            <div className="ex-form__split-panel">
              <div className="ex-form__grid">
                <EmployeeSelectField
                  label={t('form.secondEmployee')}
                  required
                  value={values.secondEmployeeId}
                  employees={activeEmployees}
                  fallbackName={values.secondEmployee}
                  allowCustom={false}
                  onChange={handleSecondEmployeeChange}
                  error={errors.secondEmployee ? t(errors.secondEmployee) : undefined}
                />
                <SelectField
                  label={t('form.splitMode')}
                  value={values.profitSplitMode}
                  onChange={(e) => handleSplitMode(e.target.value as ProfitSplitMode)}
                >
                  <option value="equal">{t('form.splitEqual')}</option>
                  <option value="manual">{t('form.splitManual')}</option>
                </SelectField>
              </div>

              {values.profitSplitMode === 'manual' && (
                <div className="ex-form__grid">
                  <NumberField
                    label={`${t('form.employee1Share')} (${values.bookedBy || '—'})`}
                    min={0}
                    max={100}
                    step="0.01"
                    value={values.employee1ProfitShare}
                    onChange={(e) => {
                      set('employee1ProfitShare', e.target.value);
                      clearError('splitSum');
                    }}
                    error={errors.employee1ProfitShare ? t(errors.employee1ProfitShare) : undefined}
                  />
                  <NumberField
                    label={`${t('form.employee2Share')} (${values.secondEmployee || '—'})`}
                    min={0}
                    max={100}
                    step="0.01"
                    value={values.employee2ProfitShare}
                    onChange={(e) => {
                      set('employee2ProfitShare', e.target.value);
                      clearError('splitSum');
                    }}
                    error={errors.employee2ProfitShare ? t(errors.employee2ProfitShare) : undefined}
                  />
                </div>
              )}

              {values.profitSplitMode === 'manual' && (
                <p
                  className={`ex-form__split-sum ${
                    splitSumOk ? 'ex-form__split-sum--ok' : 'ex-form__split-sum--warn'
                  }`}
                >
                  {splitSumOk ? '100%' : splitSumMessage}
                </p>
              )}
              {errors.splitSum && (
                <p className="ex-form__split-error">{t(errors.splitSum)}</p>
              )}

              {previewsReady && profit !== 0 && (
                <div className="ex-form__preview">
                  <p className="ex-form__preview-title">
                    {t('form.splitPreview')}
                  </p>
                  <div className="ex-form__grid ex-form__grid--gap-2">
                    <div>
                      <p className="ex-form__preview-emp-label">
                        {t('form.splitEmployee1')} · {values.bookedBy || '—'}
                      </p>
                      <p className="ex-form__preview-emp-main">
                        {formatMoney(emp1EGP, 'EGP', currencies)}
                      </p>
                      <p className="ex-form__preview-emp-sub">
                        {formatMoney(emp1USD, 'USD', currencies)}
                      </p>
                    </div>
                    <div>
                      <p className="ex-form__preview-emp-label">
                        {t('form.splitEmployee2')} · {values.secondEmployee || '—'}
                      </p>
                      <p className="ex-form__preview-emp-main">
                        {formatMoney(emp2EGP, 'EGP', currencies)}
                      </p>
                      <p className="ex-form__preview-emp-sub">
                        {formatMoney(emp2USD, 'USD', currencies)}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Notes */}
        <section className="ex-form__section">
          <h4 className="ex-form__section-title">
            {t('excursion.section.notes')}
          </h4>
          <TextAreaField
            label={t('excursion.notes')}
            placeholder={t('excursion.notesPlaceholder')}
            value={values.notes}
            onChange={(e) => set('notes', e.target.value)}
          />
        </section>

        {editing && (
          <div className="ex-form__invoice-row">
            <button
              type="button"
              onClick={() => printExcursionInvoice(editing)}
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
