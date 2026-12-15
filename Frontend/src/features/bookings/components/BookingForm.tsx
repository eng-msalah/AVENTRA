import { useEffect, useMemo, useRef, useState } from 'react';
import type { Booking, Client, Employee, Hotel, ProfitSplitMode, Transfer } from '@/shared/types';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import { addBooking, updateBooking } from '@/features/bookings/bookingsSlice';
import { addHotel, updateHotel } from '@/features/hotels/hotelsSlice';
import { addTransfer, updateTransfer, deleteTransfer } from '@/features/transfers/transfersSlice';
import { convertInquiry } from '@/features/inquiries/inquiriesSlice';
import { useExchangeRates } from '@/features/exchangeRates/useExchangeRates';
import { useI18n } from '@/shared/hooks/useI18n';
import { useRecordPermissions } from '@/shared/hooks/useRecordPermissions';
import { useInvoices } from '@/shared/hooks/useInvoices';
import { useSavedValues } from '@/features/savedValues/useSavedValues';
import {
  emptyFormValues,
  bookingToFormValues,
  validateForm,
  formValuesToBooking,
  type BookingFormValues,
  type BookingFormErrors,
  type BookingFormPrefill,
} from '@/shared/utils/validation';
import { convertAmount } from '@/shared/utils/finance/currency';
import { generateObjectId } from '@/shared/utils/ids/mongoId';
import { loadServiceReferenceNumbers } from '@/shared/utils/storage';
import { generateReferenceNumber } from '@/shared/utils/ids/referenceNumbers';
import { flushPendingPush } from '@/shared/store/cloudSync';
import { normalizeMealPlan } from '@/shared/utils/mealPlan';
import { formatDate, round2 } from '@/shared/utils/format';
import { hotelNights, resolveHotelMarkup, suggestHotelPrice } from '@/shared/utils/finance/hotelMarkup';
import { roomPriceForDate } from '@/shared/utils/finance/roomPricing';
import { countryNames, countryByDial } from '@/shared/utils/geo/countries';
import { uploadPassportPhoto } from '@/shared/utils/media/passportPhoto';
import { IconCalendar, IconClose, Modal } from '@/shared/components/ui';
import { BookingBannerArt } from './BookingBannerArt';
import { BookingDetailsSection } from './sections/BookingDetailsSection';
import { BookingGuestSection } from './sections/BookingGuestSection';
import { BookingDatesSection } from './sections/BookingDatesSection';
import { BookingStayStatusSection } from './sections/BookingStayStatusSection';
import { BookingPickupSection } from './sections/BookingPickupSection';
import { BookingFinanceSection } from './sections/BookingFinanceSection';
import { BookingProfitSplitSection } from './sections/BookingProfitSplitSection';
import { BookingNotesSection } from './sections/BookingNotesSection';
import { BookingLinksSection } from './sections/BookingLinksSection';
import '@/features/excursions/components/excursions.css';
import '@/features/flights/components/flights.css';
import '@/features/hotels/components/hotels.css';
import './bookings.css';

interface BookingFormProps {
  open: boolean;
  editing: Booking | null;
  onClose: () => void;
  /** Client identity used to pre-fill a brand-new booking ('' editing is null). */
  prefill?: BookingFormPrefill;
  /** When a brand-new booking is saved, mark this inquiry won and link it. */
  convertFromInquiryId?: string;
}

export function BookingForm({ open, editing, onClose, prefill, convertFromInquiryId }: BookingFormProps) {
  const { t, lang } = useI18n();
  const dispatch = useAppDispatch();
  const base = useAppSelector((s) => s.settings.baseCurrency);
  const authUser = useAppSelector((s) => s.auth.user);
  const { rates } = useExchangeRates();
  const { printBookingInvoice } = useInvoices();
  const transfers = useAppSelector((s) => s.transfers.transfers);
  const cars = useAppSelector((s) => s.cars.cars);
  const allBookings = useAppSelector((s) => s.bookings.bookings);
  const saved = useSavedValues();

  const allHotels = useAppSelector((s) => s.hotels.hotels);
  const activeHotels = useMemo(() => allHotels.filter((h) => !h.archived), [allHotels]);
  const globalMarkup = useAppSelector((s) => s.settings.hotelMarkup);
  const allEmployees = useAppSelector((s) => s.employees.employees);
  const activeEmployees = useMemo(
    () => allEmployees.filter((e) => !e.archived),
    [allEmployees],
  );
  const agency = useAppSelector((s) => s.settings.agency);
  const agencyAvailable = Boolean(agency?.name?.trim());
  const clients = useAppSelector((s) => s.clients.clients);

  // Staff always own what they save: the backend stamps bookedById to their
  // linked employee, so the picker is locked to themselves for non-admins.
  const { admin: isAdminUser } = useRecordPermissions();

  const relatedTransfers = useMemo(
    () =>
      editing
        ? transfers
            .filter((tr) => tr.linkedBookingId === editing._id)
            .sort((a, b) => b.date.localeCompare(a.date))
        : [],
    [transfers, editing],
  );

  const existingPickupTransfer = useMemo(
    () =>
      transfers.find(
        (tr) => tr.linkedBookingId === editing?._id && tr.origin === 'complimentary_pickup',
      ),
    [transfers, editing],
  );

  const countrySuggestions = useMemo(() => countryNames(lang), [lang]);

  const [values, setValues] = useState<BookingFormValues>(emptyFormValues);
  const [errors, setErrors] = useState<BookingFormErrors>({});
  const selectedClientPhoneRef = useRef<string>('');
  /** Next unique booking number shown as a live preview for new bookings. */
  const [nextNumber, setNextNumber] = useState('');
  /** True while the client's passport photo is being uploaded. */
  const [passportUploading, setPassportUploading] = useState(false);
  /** Meal plan auto-filled from the selected room type (kept until edited). */
  const [autoFilledMealPlan, setAutoFilledMealPlan] = useState(false);
  /** Flash highlights the meal plan field right after an auto-fill. */
  const [flashMealPlan, setFlashMealPlan] = useState(false);
  const flashMealPlanTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Hotels integration: resolve the linked hotel + room type so the pricing
  // suggestion can be computed from the room cost × nights × rooms.
  const selectedHotel = useMemo(
    () => allHotels.find((h) => h._id === values.hotelId) ?? null,
    [allHotels, values.hotelId],
  );
  const selectedRoomTypes = selectedHotel?.roomTypes ?? [];
  const roomTypeKnown = selectedRoomTypes.some((rt) => rt.id === values.roomTypeId);
  const showRoomTypeSelect = !!selectedHotel && !values.manualHotel;
  const nights = hotelNights(values.checkIn, values.checkOut);
  const roomCount = Math.max(1, Number(values.rooms) || 1);
  const guestCount = Math.max(1, Number(values.guests) || 1);
  const selectedRoom = selectedRoomTypes.find((rt) => rt.id === values.roomTypeId);
  // Date-range pricing: apply the seasonal period covering the check-in date
  // (if any), falling back to the room's default cost.
  const selectedRoomPrice = useMemo(
    () => (selectedRoom ? roomPriceForDate(selectedRoom, values.checkIn) : null),
    [selectedRoom, values.checkIn],
  );
  const pricedRoom = useMemo(() => {
    if (!selectedRoom) return null;
    if (!selectedRoomPrice) return selectedRoom;
    return {
      ...selectedRoom,
      cost: selectedRoomPrice.cost,
      costCurrency: selectedRoomPrice.costCurrency,
    };
  }, [selectedRoom, selectedRoomPrice]);
  const hotelPriceSuggestion = useMemo(
    () =>
      pricedRoom && nights > 0
        ? suggestHotelPrice(
            pricedRoom,
            nights,
            roomCount,
            guestCount,
            resolveHotelMarkup(selectedHotel ?? undefined, globalMarkup),
            values.totalCurrency || 'EGP',
            rates,
          )
        : null,
    [pricedRoom, nights, roomCount, guestCount, selectedHotel, globalMarkup, values.totalCurrency, rates],
  );

  useEffect(() => {
    if (open) {
      selectedClientPhoneRef.current = editing?.clientPhone ?? prefill?.clientPhone ?? '';
      setAutoFilledMealPlan(false);
      setFlashMealPlan(false);
      if (flashMealPlanTimer.current) clearTimeout(flashMealPlanTimer.current);
      // When prefilled from a ClientProfile, resolve the client's phone
      if (!editing && prefill?.clientId) {
        const client = clients.find((c) => c._id === prefill.clientId);
        if (client) selectedClientPhoneRef.current = client.phone ?? '';
      }
      // Prefill "Booked by" with the signed-in user on a new booking. When the
      // user's name exists in the Employees directory, link to that record;
      // otherwise fall back to the free-text name path.
      const prefilledName =
        authUser?.displayName || authUser?.email || emptyFormValues.bookedBy;
      const matchedEmployee = activeEmployees.find(
        (e) => e.fullName === prefilledName,
      );
      setValues(
        editing
          ? bookingToFormValues(editing)
          : {
              ...emptyFormValues,
              ...(prefill ?? {}),
              bookedBy: prefilledName,
              bookedById: matchedEmployee?._id ?? '',
              manualBookedBy: !matchedEmployee,
              // A prefilled custom hotel (name without an id) opens the
              // free-text hotel path so the typed name isn't swallowed.
              manualHotel: !prefill?.hotelId && !!prefill?.hotelName,
            },
      );
      setErrors({});
    }
    if (editing) {
      setNextNumber('');
    } else {
      const existing = [
        ...allBookings
          .map((b) => b.bookingNumber)
          .filter((n): n is string => !!n),
        ...loadServiceReferenceNumbers(),
      ];
      setNextNumber(generateReferenceNumber('booking', existing));
    }
  // Note: `clients` is intentionally excluded from the dependency array. Including
  // it would re-run this reset-effect every time a new client is created via the
  // quick-add picker, overwriting the clientId that choose() just set.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing, authUser, prefill, activeEmployees]);

  // Client nationality lives on the client record (no input in this form);
  // keep the booking's snapshot filled from the linked client automatically.
  useEffect(() => {
    if (!open || values.clientNationality.trim()) return;
    const client = clients.find((c) => c._id === values.clientId);
    const nat = client?.nationality?.trim();
    if (nat) {
      setValues((v) => (v.clientNationality.trim() ? v : { ...v, clientNationality: nat }));
      return;
    }
    if (values.clientDefaultCountryCode) {
      const match = countryByDial(values.clientDefaultCountryCode);
      if (match) {
        const nat = lang === 'ar' ? match.nameAr : match.nameEn;
        setValues((v) => (v.clientNationality.trim() ? v : { ...v, clientNationality: nat }));
      }
    }
  }, [open, values.clientId, values.clientNationality, values.clientDefaultCountryCode]);

  type StringFieldOf<T> = { [K in keyof T]: T[K] extends string ? K : never }[keyof T];

  const set = <K extends StringFieldOf<BookingFormValues>>(key: K, value: string) => {
    setValues((v) => ({ ...v, [key]: value }));
    clearError(key);
  };

  const handleChildrenCount = (value: string) => {
    const raw = Number(value);
    const count = Number.isFinite(raw) ? Math.max(0, Math.min(20, Math.floor(raw))) : 0;
    setValues((v) => {
      const ages = [...v.childrenAges];
      while (ages.length < count) ages.push('');
      ages.length = count;
      return { ...v, numberOfChildren: String(count), childrenAges: ages };
    });
    clearError('childrenAges');
  };

  const handleAgeChange = (index: number, value: string) => {
    setValues((v) => {
      const ages = [...v.childrenAges];
      ages[index] = value;
      return { ...v, childrenAges: ages };
    });
    clearError('childrenAges');
  };

  const handlePassportFile = async (file: File) => {
    if (!file || passportUploading) return;
    setPassportUploading(true);
    try {
      const result = await uploadPassportPhoto(file);
      if (!result.ok || !result.url) {
        setErrors((e) => ({ ...e, passportPhoto: 'form.passportPhotoError' }));
        return;
      }
      setValues((v) => ({ ...v, passportPhoto: result.url || '' }));
      clearError('passportPhoto');
    } catch {
      setErrors((e) => ({ ...e, passportPhoto: 'form.passportPhotoError' }));
    } finally {
      setPassportUploading(false);
    }
  };

  const handlePassportPick = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) void handlePassportFile(file);
    };
    input.click();
  };

  const clearPassportPhoto = () => {
    setValues((v) => ({ ...v, passportPhoto: '' }));
    clearError('passportPhoto');
  };

  const handlePickupCarChange = (carId: string) => {
    setValues((v) => {
      const next: BookingFormValues = { ...v, pickupCarId: carId };
      const car = cars.find((c) => c._id === carId);
      if (car) {
        next.pickupDriverName = car.driverName ?? '';
        next.pickupDriverPhone = car.driverPhone ?? '';
      }
      return next;
    });
    clearError('pickupCarId');
  };

  const handleHotelChange = (hotel: Hotel | null) => {
    setValues((v) => {
      if (!hotel) {
        return { ...v, hotelId: '', hotelName: '', roomTypeId: '', roomType: '' };
      }
      return {
        ...v,
        hotelId: hotel._id,
        hotelName: hotel.hotelName,
        manualHotel: false,
        roomTypeId: '',
        roomType: '',
      };
    });
    clearError('hotelName');
  };

  const handleUseCustomHotel = () => {
    setValues((v) => ({ ...v, manualHotel: true, hotelId: '', roomTypeId: '' }));
  };

  // Employees integration: picking a directory employee stores its id and the
  // cached name snapshot; the "custom name" path keeps free-text names working.
  // Employees integration: picking a directory employee stores its id and the
  // cached name snapshot; the "custom name" path keeps free-text names working.
  const handleBookedByChange = (employee: Employee | null) => {
    setValues((v) => ({
      ...v,
      bookedById: employee?._id ?? '',
      bookedBy: employee?.fullName ?? v.bookedBy,
      manualBookedBy: false,
    }));
    clearError('bookedBy');
  };

  // Linking a booking to the agency itself (no staff needed): keeps the name
  // snapshot and an empty bookedById so staff scoping / stats ignore it, while
  // reminders still resolve the agency's WhatsApp as the booked-by contact.
  const handleSelectAgency = () => {
    if (!agencyAvailable) return;
    setValues((v) => ({
      ...v,
      bookedById: '',
      bookedBy: agency.name.trim(),
      manualBookedBy: false,
    }));
    clearError('bookedBy');
  };

  const isAgencySelected =
    agencyAvailable && !values.manualBookedBy && !values.bookedById &&
    values.bookedBy.trim() === agency.name.trim();

  const handleSecondEmployeeChange = (employee: Employee | null) => {
    setValues((v) => ({
      ...v,
      secondEmployeeId: employee?._id ?? '',
      secondEmployee: employee?.fullName ?? v.secondEmployee,
      manualSecondEmployee: false,
    }));
    clearError('secondEmployee');
    clearError('splitSum');
  };

  const handleUseCustomSecondEmployee = () => {
    setValues((v) => ({ ...v, secondEmployeeId: '', manualSecondEmployee: true }));
    clearError('splitSum');
  };

  const flashMealPlanField = () => {
    setFlashMealPlan(true);
    if (flashMealPlanTimer.current) clearTimeout(flashMealPlanTimer.current);
    flashMealPlanTimer.current = setTimeout(() => setFlashMealPlan(false), 1600);
  };

  const handleMealPlanChange = (value: string) => {
    setValues((v) => ({ ...v, mealPlan: value }));
    if (autoFilledMealPlan) setAutoFilledMealPlan(false);
    clearError('mealPlan');
  };

  const handleRoomTypeChange = (roomTypeId: string) => {
    const room = selectedRoomTypes.find((rt) => rt.id === roomTypeId);
    const next: BookingFormValues = { ...values, roomTypeId };
    if (room) {
      next.roomType = room.name;
      // Meal plan auto-fill: populate only when the field is empty or was
      // previously auto-filled — never overwrite a manual choice.
      const wasAuto = autoFilledMealPlan;
      if (next.mealPlan === '' || wasAuto) {
        const meal = normalizeMealPlan(room.mealPlan);
        next.mealPlan = meal ?? '';
        if (meal) {
          setAutoFilledMealPlan(true);
          flashMealPlanField();
        } else if (wasAuto) {
          setAutoFilledMealPlan(false);
        }
      }
    } else {
      // 'custom' or '' — the free-text room-type input takes over.
      next.roomType = '';
      if (autoFilledMealPlan) {
        next.mealPlan = '';
        setAutoFilledMealPlan(false);
      }
    }
    setValues(next);
  };

  // Auto-fill cost + client price from the hotel's room-type price card and
  // the configured markup. A rate sheet does not feed this flow.
  const applyPriceSuggestion = () => {
    if (!hotelPriceSuggestion) return;
    const s = hotelPriceSuggestion;
    setValues((v) => ({
      ...v,
      hotelCost: String(s.cost),
      hotelCostCurrency: s.costCurrency,
      totalAmount: String(s.convertedTotal ?? s.clientTotal),
      totalCurrency: s.targetCurrency,
    }));
  };

  const handlePickupToggle = (enabled: boolean) => {
    setValues((v) => {
      if (enabled) {
        const next: BookingFormValues = { ...v, pickupEnabled: true };
        if (!next.pickupFrom) next.pickupFrom = t('form.pickupFromDefault');
        if (!next.pickupTo) next.pickupTo = v.hotelName;
        if (!next.pickupDate) next.pickupDate = v.checkIn;
        if (!next.pickupCurrency) next.pickupCurrency = 'EGP';
        return next;
      }
      return { ...v, pickupEnabled: false };
    });
  };

  const clearError = (key: keyof BookingFormErrors) => {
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

  const syncPickupTransfer = (booking: Booking) => {
    const pickup = booking.complimentaryPickup;
    if (!pickup) {
      if (existingPickupTransfer) {
        dispatch(deleteTransfer(existingPickupTransfer._id));
      }
      return;
    }
    const car = cars.find((c) => c._id === pickup.carId);
    const now = new Date().toISOString();
    const transfer: Transfer = {
      _id: pickup.transferId ?? generateObjectId(),
      transferNumber: existingPickupTransfer?.transferNumber,
      clientName: booking.clientName,
      clientPhone: booking.clientPhone,
      clientId: booking.clientId,
      serviceDescription: t('bookings.pickupServiceDescription'),
      from: pickup.from,
      to: pickup.to,
      carType: car?.carType ?? '',
      carId: pickup.carId,
      driverName: pickup.driverName || car?.driverName,
      driverPhone: pickup.driverPhone || car?.driverPhone,
      serviceType: 'regular',
      date: pickup.date || booking.checkIn,
      timeFrom: pickup.time,
      timeTo: '',
      waitingDuration: '',
      price: 0,
      currency: pickup.currency,
      paidAmount: 0,
      linkedBookingId: booking._id,
      origin: 'complimentary_pickup',
      internalRevenue: pickup.internalCost,
      notes: '',
      createdAt: existingPickupTransfer?.createdAt ?? now,
    };
    if (existingPickupTransfer) {
      dispatch(updateTransfer(transfer));
    } else {
      dispatch(addTransfer(transfer));
    }
  };

  /**
   * Promotes custom names typed in the form to first-class records: an
   * unmatched hotel name creates (or case-insensitively matches) a Hotel
   * document and live-links the booking to it; an unmatched custom room-type
   * name is appended to that hotel's room types so future bookings can pick
   * it from the list.
   */
  const promoteCustomHotelAndRoom = (booking: Booking): void => {
    let hotel: Hotel | null =
      allHotels.find((h) => h._id === values.hotelId) ?? null;

    if (!hotel && values.hotelName.trim()) {
      const nameKey = values.hotelName.trim().toLowerCase();
      hotel =
        allHotels.find((h) => h.hotelName.toLowerCase() === nameKey) ?? null;
      if (!hotel) {
        hotel = {
          _id: generateObjectId(),
          hotelName: values.hotelName.trim(),
          roomTypes: [],
          photos: [],
          rateSheets: [],
          createdAt: new Date().toISOString(),
        };
        dispatch(addHotel(hotel));
      }
      booking.hotelId = hotel._id;
    }

    const roomName = values.roomType.trim();
    const roomLinked = !!hotel?.roomTypes.some(
      (rt) => rt.id === values.roomTypeId,
    );
    if (hotel && roomName && !roomLinked) {
      const roomKey = roomName.toLowerCase();
      const existingRoom = hotel.roomTypes.find(
        (rt) => rt.name.toLowerCase() === roomKey,
      );
      if (existingRoom) {
        booking.roomTypeId = existingRoom.id;
      } else {
        const newRoom = {
          id: generateObjectId(),
          name: roomName,
          cost: 0,
          costCurrency: values.hotelCostCurrency || 'EGP',
        };
        dispatch(
          updateHotel({
            ...hotel,
            roomTypes: [...hotel.roomTypes, newRoom],
            updatedAt: new Date().toISOString(),
          }),
        );
        booking.roomTypeId = newRoom.id;
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors = validateForm(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    const booking = formValuesToBooking(values, editing ?? undefined, selectedClientPhoneRef.current);
    if (!editing) {
      // The preview number is reused only if still free in the current store
      // (another device could have synced a higher one); otherwise regenerate
      // so the saved number is always the next unused one.
      const existing = [
        ...allBookings
          .map((b) => b.bookingNumber)
          .filter((n): n is string => !!n),
        ...loadServiceReferenceNumbers(),
      ];
      booking.bookingNumber =
        nextNumber && !existing.includes(nextNumber)
          ? nextNumber
          : generateReferenceNumber('booking', existing);
    }
    promoteCustomHotelAndRoom(booking);
    // Resolve the linked pickup-transfer id before persisting the booking so
    // the booking always knows its own pickup transfer.
    const pickup = booking.complimentaryPickup;
    if (pickup) {
      booking.complimentaryPickup = {
        ...pickup,
        transferId: pickup.transferId ?? existingPickupTransfer?._id ?? generateObjectId(),
      };
    }
    saved.remember('clientNames', [values.clientName]);
    saved.remember('hotelNames', [values.hotelName]);
    saved.remember('employeeNames', [values.bookedBy, values.secondEmployee]);
    saved.remember('bookingSources', [values.bookingSource]);
    if (editing) {
      dispatch(updateBooking(booking));
    } else {
      if (convertFromInquiryId) {
        booking.convertedInquiryId = convertFromInquiryId;
        dispatch(
          convertInquiry({
            id: convertFromInquiryId,
            kind: 'booking',
            serviceId: booking._id,
          }),
        );
      }
      dispatch(addBooking(booking));
    }
    syncPickupTransfer(booking);
    flushPendingPush();
    onClose();
  };

  const total = Number(values.totalAmount) || 0;
  const cost = Number(values.hotelCost) || 0;
  const paid = Number(values.amountPaid) || 0;
  const remaining = round2(total - paid);

  const totalBase = useMemo(
    () => convertAmount(total, values.totalCurrency, base, rates) ?? 0,
    [total, values.totalCurrency, base, rates],
  );
  const costBase = useMemo(
    () => convertAmount(cost, values.hotelCostCurrency, base, rates) ?? 0,
    [cost, values.hotelCostCurrency, base, rates],
  );
  const pickupCost = Number(values.pickupInternalCost) || 0;
  const pickupCostBase = useMemo(
    () =>
      values.pickupEnabled
        ? convertAmount(pickupCost, values.pickupCurrency || 'EGP', base, rates) ?? 0
        : 0,
    [pickupCost, values.pickupEnabled, values.pickupCurrency, base, rates],
  );
  const profit = round2(totalBase - costBase - pickupCostBase);
  const profitEGP = convertAmount(profit, base, 'EGP', rates);
  const profitUSD = convertAmount(profit, base, 'USD', rates);
  const previewsReady =
    values.totalCurrency && values.hotelCostCurrency && total > 0 && cost > 0
    && (!values.pickupEnabled || pickupCost > 0);

  const splitEnabled = values.profitSplitMode !== 'single';
  const share1 = Number(values.employee1ProfitShare) || 0;
  const share2 = Number(values.employee2ProfitShare) || 0;
  const splitSum = share1 + share2;
  const splitSumOk = Math.abs(splitSum - 100) < 0.001;
  const splitSumMessage = t('form.splitSumHint').replace(
    '{sum}',
    String(splitSum),
  );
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
    setValues((v) => {
      const next: BookingFormValues = {
        ...v,
        clientId: client._id,
        clientName: client.fullName,
        clientDefaultCountryCode: client.defaultCountryCode ?? '',
      };
      // Snapshot nationality from the client profile (no input
      // in this form); fall back to the phone country code.
      if (!v.clientNationality.trim()) {
        const nat = client.nationality?.trim();
        if (nat) {
          next.clientNationality = nat;
        } else if (client.defaultCountryCode) {
          const match = countryByDial(client.defaultCountryCode);
          if (match) next.clientNationality = lang === 'ar' ? match.nameAr : match.nameEn;
        }
      }
      // New booking: reuse the hotel this client last stayed at
      // instead of making the user retype it. When the name matches
      // an entry in the Hotels panel, link it (live hotelId).
      if (!editing && !v.hotelName) {
        const last = allBookings
          .filter((b) => b.clientId === client._id && b.hotelName)
          .sort((a, b) =>
            (b.createdAt ?? '').localeCompare(a.createdAt ?? ''),
          )[0];
        if (last?.hotelName) {
          next.hotelName = last.hotelName;
          const matched = activeHotels.find(
            (h) => h.hotelName.toLowerCase() === last.hotelName!.toLowerCase(),
          );
          if (matched) {
            next.hotelId = matched._id;
            next.manualHotel = false;
          } else {
            next.manualHotel = true;
          }
        }
      }
      return next;
    });
  };


  const banner = (
    <div className="ff-banner">
      <div className="ff-banner__content">
        <p className="ff-banner__eyebrow">
          <IconCalendar className="ff-banner__eyebrow-icon icon--sm" />
          {t(editing ? 'form.title.edit' : 'form.title.add')}
          <span className="ff-banner__eyebrow-dot" aria-hidden="true" />
          {formatDate(new Date().toISOString())}
        </p>
        <h3 className="ff-banner__title">{t('bookings.planHeader')}</h3>
        <p className="ff-banner__sub">{t('bookings.bannerSub')}</p>
      </div>
      <BookingBannerArt className="ff-banner__art" />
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
      title={t(editing ? 'form.title.edit' : 'form.title.add')}
    >
      <form onSubmit={handleSubmit} noValidate className="ex-form">
        <BookingDetailsSection
          editing={editing}
          values={values}
          errors={errors}
          nextNumber={nextNumber}
          saved={saved}
          activeHotels={activeHotels}
          selectedRoomTypes={selectedRoomTypes}
          roomTypeKnown={roomTypeKnown}
          showRoomTypeSelect={showRoomTypeSelect}
          hotelPriceSuggestion={hotelPriceSuggestion}
          selectedRoom={selectedRoom}
          nights={nights}
          roomCount={roomCount}
          flashMealPlan={flashMealPlan}
          isAdminUser={isAdminUser}
          activeEmployees={activeEmployees}
          agencyName={agencyAvailable ? agency!.name.trim() : null}
          isAgencySelected={isAgencySelected}
          onSet={set}
          onClientSelect={handleClientSelect}
          onHotelChange={handleHotelChange}
          onUseCustomHotel={handleUseCustomHotel}
          onUseHotelList={() => setValues((v) => ({ ...v, manualHotel: false }))}
          onRoomTypeChange={handleRoomTypeChange}
          onMealPlanChange={handleMealPlanChange}
          onBookedByChange={handleBookedByChange}
          onSelectAgency={handleSelectAgency}
          onApplyPriceSuggestion={applyPriceSuggestion}
        />

        <BookingGuestSection
          values={values}
          errors={errors}
          onSet={set}
          setValues={setValues}
          clearError={clearError}
          countrySuggestions={countrySuggestions}
          passportUploading={passportUploading}
          onPassportPick={handlePassportPick}
          onClearPassportPhoto={clearPassportPhoto}
          onChildrenCount={handleChildrenCount}
          onAgeChange={handleAgeChange}
        />

        <BookingDatesSection
          values={values}
          errors={errors}
          onSet={set}
        />

        {editing && (
          <BookingStayStatusSection
            values={values}
            onSet={set}
          />
        )}

        <BookingPickupSection
          values={values}
          errors={errors}
          cars={cars}
          onSet={set}
          onPickupToggle={handlePickupToggle}
          onPickupCarChange={handlePickupCarChange}
        />

        <BookingFinanceSection
          values={values}
          errors={errors}
          onSet={set}
          base={base}
          total={total}
          remaining={remaining}
          profit={profit}
          profitEGP={profitEGP}
          profitUSD={profitUSD}
          totalBase={totalBase}
          costBase={costBase}
          pickupCostBase={pickupCostBase}
          previewsReady={previewsReady}
        />

        <BookingProfitSplitSection
          values={values}
          errors={errors}
          onSet={set}
          clearError={clearError}
          activeEmployees={activeEmployees}
          splitEnabled={splitEnabled}
          splitSumOk={splitSumOk}
          splitSumMessage={splitSumMessage}
          previewsReady={previewsReady}
          profit={profit}
          emp1EGP={emp1EGP}
          emp2EGP={emp2EGP}
          emp1USD={emp1USD}
          emp2USD={emp2USD}
          onSplitToggle={handleSplitToggle}
          onSplitMode={handleSplitMode}
          onSecondEmployeeChange={handleSecondEmployeeChange}
          onUseCustomSecondEmployee={handleUseCustomSecondEmployee}
        />

        <BookingNotesSection values={values} onSet={set} />

        {editing && (
          <BookingLinksSection
            editing={editing}
            relatedTransfers={relatedTransfers}
            onPrintInvoice={printBookingInvoice}
          />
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
