import { useEffect, useMemo, useRef, useState } from 'react';
import type { Client, Employee, Flight, ProfitSplitMode } from '@/shared/types';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import { addFlight, updateFlight } from '@/features/flights/flightsSlice';
import { convertInquiry } from '@/features/inquiries/inquiriesSlice';
import { useI18n } from '@/shared/hooks/useI18n';
import { useRecordPermissions } from '@/shared/hooks/useRecordPermissions';
import { useInvoices } from '@/shared/hooks/useInvoices';
import { useCurrencies } from '@/shared/hooks/useCurrencies';
import { useExchangeRates } from '@/features/exchangeRates/useExchangeRates';
import { useSavedValues } from '@/features/savedValues/useSavedValues';
import {
  emptyFlightFormValues,
  flightToFormValues,
  validateFlightForm,
  formValuesToFlight,
  type FlightFormValues,
  type FlightFormErrors,
  type FlightFormPrefill,
} from '@/shared/utils/validation';
import { convertAmount } from '@/shared/utils/finance/currency';
import { formatDate, round2 } from '@/shared/utils/format';
import { flushPendingPush } from '@/shared/store/cloudSync';
import {
  IconCalendar,
  IconClose,
  IconFileText,
  IconBuilding,
  IconCar,
  IconCompass,
  IconPlane,
  Modal,
} from '@/shared/components/ui';
import { FlightBannerArt } from './FlightBannerArt';
import { FlightTripPlannerSection } from './sections/FlightTripPlannerSection';
import { FlightSummarySection } from './sections/FlightSummarySection';
import { FlightDetailsSection } from './sections/FlightDetailsSection';
import { FlightBookingLinkSection } from './sections/FlightBookingLinkSection';
import { FlightLinkedRecordsSection } from './sections/FlightLinkedRecordsSection';
import { FlightFinanceSection } from './sections/FlightFinanceSection';
import { FlightProfitSplitSection } from './sections/FlightProfitSplitSection';
import { FlightNotesSection } from './sections/FlightNotesSection';
import type { AutoFillField } from './sections/types';
import '@/features/excursions/components/excursions.css';
import './flights.css';

interface FlightFormProps {
  open: boolean;
  editing: Flight | null;
  onClose: () => void;
  /** Client identity used to pre-fill a brand-new flight ('' editing is null). */
  prefill?: FlightFormPrefill;
  /** When a brand-new flight is saved, mark this inquiry won and link it. */
  convertFromInquiryId?: string;
}

/** Flight form fields that are auto-filled when a booking is linked. */
const AUTO_FILL_FIELDS = ['clientName', 'clientDefaultCountryCode', 'clientId', 'departureDate'] as const;

interface LinkedRecordRow {
  kind: 'booking' | 'transfer' | 'excursion' | 'flight';
  id: string;
  createdAt: string;
  ref: string;
  title: string;
  sub: string;
  icon: React.ReactNode;
}

export function FlightForm({ open, editing, onClose, prefill, convertFromInquiryId }: FlightFormProps) {
  const { t } = useI18n();
  const dispatch = useAppDispatch();
  const currencies = useCurrencies();
  const { rates } = useExchangeRates();
  const base = useAppSelector((s) => s.settings.baseCurrency);
  const authUser = useAppSelector((s) => s.auth.user);
  const airlines = useAppSelector((s) => s.airlines.airlines);
  const bookings = useAppSelector((s) => s.bookings.bookings);
  const transfers = useAppSelector((s) => s.transfers.transfers);
  const excursions = useAppSelector((s) => s.excursions.excursions);
  const flights = useAppSelector((s) => s.flights.flights);
  const { printFlightInvoice } = useInvoices();
  const saved = useSavedValues();
  const employees = useAppSelector((s) => s.employees.employees);

  const activeEmployees = useMemo(
    () => employees.filter((e) => !e.archived),
    [employees],
  );

  const [values, setValues] = useState<FlightFormValues>(emptyFlightFormValues);
  const [errors, setErrors] = useState<FlightFormErrors>({});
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
      const prefilledBy = authUser?.displayName || authUser?.email || emptyFlightFormValues.bookedBy;
      const matchedEmp = prefilledBy ? activeEmployees.find((e) => e.fullName === prefilledBy) : null;
      setValues(
        editing
          ? flightToFormValues(editing)
          : {
              ...emptyFlightFormValues,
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

  const set = <K extends keyof FlightFormValues>(key: K, value: string) => {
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

  const clearError = (key: keyof FlightFormErrors) => {
    setErrors((e) => {
      if (!e[key]) return e;
      const next = { ...e };
      delete next[key];
      return next;
    });
  };

  const setTripType = (mode: 'one-way' | 'round-trip') => {
    setValues((v) => {
      if (mode === 'one-way') {
        return { ...v, flightType: mode, returnDate: '', returnTime: '' };
      }
      return { ...v, flightType: mode };
    });
    clearError('returnDate');
  };

  const setTicketClass = (mode: 'economy' | 'business' | 'first') => {
    setValues((v) => ({ ...v, ticketClass: mode }));
  };

  const swapRoute = () => {
    setValues((v) => ({ ...v, from: v.to, to: v.from }));
  };

  const selectableAirlines = useMemo(
    () => airlines.filter((a) => !a.archived || a._id === values.airlineId),
    [airlines, values.airlineId],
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

  const linkedRecords = useMemo(() => {
    const name = values.clientName.trim().toLocaleLowerCase();
    if (!values.clientId && !name) return [];
    const matchName = (candidate: string) => candidate.trim().toLocaleLowerCase() === name;
    const match = (r: { clientId?: string; clientName: string }) =>
      (!!values.clientId && r.clientId === values.clientId) || matchName(r.clientName);
    const rows: LinkedRecordRow[] = [];
    for (const b of bookings) {
      if (match(b)) {
        rows.push({
          kind: 'booking',
          id: b._id,
          createdAt: b.createdAt ?? '',
          ref: b.bookingNumber ?? '—',
          title: b.hotelName,
          sub: `${formatDate(b.checkIn)} → ${formatDate(b.checkOut)}`,
          icon: <IconBuilding className="icon--sm" />,
        });
      }
    }
    for (const tr of transfers) {
      if (match(tr)) {
        rows.push({
          kind: 'transfer',
          id: tr._id,
          createdAt: tr.createdAt ?? '',
          ref: tr.transferNumber ?? '—',
          title: `${tr.from} → ${tr.to}`,
          sub: formatDate(tr.date),
          icon: <IconCar className="icon--sm" />,
        });
      }
    }
    for (const e of excursions) {
      if (match(e)) {
        rows.push({
          kind: 'excursion',
          id: e._id,
          createdAt: e.createdAt ?? '',
          ref: e.excursionNumber ?? '—',
          title: e.tripType,
          sub: formatDate(e.tripDate),
          icon: <IconCompass className="icon--sm" />,
        });
      }
    }
    for (const f of flights) {
      if (match(f) && f._id !== editing?._id) {
        rows.push({
          kind: 'flight',
          id: f._id,
          createdAt: f.createdAt ?? '',
          ref: f.flightNumber ?? '—',
          title: `${f.from} → ${f.to}`,
          sub: formatDate(f.departureDate),
          icon: <IconPlane className="icon--sm" />,
        });
      }
    }
    return rows.sort((a, z) => z.createdAt.localeCompare(a.createdAt));
  }, [values.clientName, values.clientId, bookings, transfers, excursions, flights, editing?._id]);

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
    const next: FlightFormValues = { ...values, linkedBookingId: bookingId };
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
        else if (f === 'departureDate') value = date;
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
    const nextErrors = validateFlightForm(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    const flight = formValuesToFlight(values, editing ?? undefined, selectedClientPhoneRef.current);
    saved.remember('clientNames', [values.clientName]);
    saved.remember('fromLocations', [values.from]);
    saved.remember('toLocations', [values.to]);
    saved.remember('employeeNames', [values.bookedBy, values.secondEmployee]);
    if (editing) {
      dispatch(updateFlight(flight));
    } else {
      if (convertFromInquiryId) {
        flight.convertedInquiryId = convertFromInquiryId;
        dispatch(
          convertInquiry({
            id: convertFromInquiryId,
            kind: 'flight',
            serviceId: flight._id,
          }),
        );
      }
      dispatch(addFlight(flight));
    }
    flushPendingPush();
    onClose();
  };

  const currencyOptions = currencies.map((c) => (
    <option key={c.code} value={c.code}>
      {c.code} — {c.name}
    </option>
  ));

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
      Number(values.ticketCost) || 0,
      values.ticketCostCurrency,
      base,
      rates,
    ) ?? 0;
  const profit = round2(priceBase - costBase);
  const paidBase =
    convertAmount(
      Number(values.amountPaid) || 0,
      values.clientCurrency,
      base,
      rates,
    ) ?? 0;
  const remaining = round2(priceBase - paidBase);
  const previewsReady = values.clientCurrency && values.ticketCostCurrency && priceBase !== 0;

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

  const handleClientSelect = (client: Client) => {
    selectedClientPhoneRef.current = client.phone ?? '';
    setValues((v) => ({
      ...v,
      clientId: client._id,
      clientName: client.fullName,
      clientDefaultCountryCode: client.defaultCountryCode ?? '',
    }));
  };


  const banner = (
    <div className="ff-banner">
      <div className="ff-banner__content">
        <p className="ff-banner__eyebrow">
          <IconCalendar className="ff-banner__eyebrow-icon icon--sm" />
          {t(editing ? 'flight.formTitle.edit' : 'flight.formTitle.add')}
          <span className="ff-banner__eyebrow-dot" aria-hidden="true" />
          {formatDate(new Date().toISOString())}
        </p>
        <h3 className="ff-banner__title">{t('flight.planHeader')}</h3>
        <p className="ff-banner__sub">{t('flight.bannerSub')}</p>
      </div>
      <FlightBannerArt />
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
      title={t(editing ? 'flight.formTitle.edit' : 'flight.formTitle.add')}
    >
      <form onSubmit={handleSubmit} noValidate className="ex-form ff-form">
        {/* Trip planner */}
        <FlightTripPlannerSection
          values={values}
          errors={errors}
          flashFields={flashFields}
          fromSuggestions={saved.fromLocations}
          toSuggestions={saved.toLocations}
          set={set}
          setTripType={setTripType}
          setTicketClass={setTicketClass}
          swapRoute={swapRoute}
        />

        {/* Flight summary */}
        <FlightSummarySection
          values={values}
          errors={errors}
          editing={editing}
          selectableAirlines={selectableAirlines}
          currencies={currencies}
          base={base}
          profit={profit}
          remaining={remaining}
          previewsReady={previewsReady}
          set={set}
        />

        {/* Client & booking details */}
        <FlightDetailsSection
          values={values}
          errors={errors}
          editing={editing}
          isAdminUser={isAdminUser}
          activeEmployees={activeEmployees}
          flashFields={flashFields}
          set={set}
          onClientSelect={handleClientSelect}
          onBookedBy={handleBookedByChange}
        />

        {/* Link to booking */}
        <FlightBookingLinkSection
          values={values}
          linkOpen={linkOpen}
          bookingSearch={bookingSearch}
          filteredBookings={filteredBookings}
          linkedBooking={linkedBooking}
          setBookingSearch={setBookingSearch}
          setLinkOpen={setLinkOpen}
          handleBookingChange={handleBookingChange}
        />

        {/* Client's linked records */}
        <FlightLinkedRecordsSection values={values} linkedRecords={linkedRecords} />

        {/* Financials */}
        <FlightFinanceSection
          values={values}
          errors={errors}
          currencyOptions={currencyOptions}
          set={set}
        />

        {/* Profit sharing */}
        <FlightProfitSplitSection
          values={values}
          errors={errors}
          activeEmployees={activeEmployees}
          currencies={currencies}
          splitEnabled={splitEnabled}
          splitSumOk={splitSumOk}
          splitSumMessage={splitSumMessage}
          previewsReady={previewsReady}
          profit={profit}
          emp1EGP={emp1EGP}
          emp2EGP={emp2EGP}
          emp1USD={emp1USD}
          emp2USD={emp2USD}
          set={set}
          clearError={clearError}
          handleSplitToggle={handleSplitToggle}
          handleSplitMode={handleSplitMode}
          handleSecondEmployeeChange={handleSecondEmployeeChange}
        />

        {/* Notes */}
        <FlightNotesSection values={values} set={set} />

        {editing && (
          <div className="ex-form__invoice-row">
            <button
              type="button"
              onClick={() => printFlightInvoice(editing)}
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
