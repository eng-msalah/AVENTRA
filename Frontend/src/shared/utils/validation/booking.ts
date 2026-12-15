import type { Booking, ProfitSplitMode } from '@/shared/types';
import { generateObjectId } from '@/shared/utils/ids/mongoId';
import { normalizeMealPlan } from '@/shared/utils/mealPlan';
import { normalizeStayStatus } from '@/shared/utils/stayStatus';
import { autoClientId, toNumber } from './primitives';
import type { ServicePrefill } from './primitives';

/* ------------------------------ Bookings ------------------------------ */

/**
 * Booking-form prefill. Opened from a Client profile (client identity) or from
 * an inquiry conversion (adds the desired stay / hotel / room details).
 */
export interface BookingFormPrefill extends ServicePrefill {
  hotelId?: string;
  hotelName?: string;
  roomTypeId?: string;
  roomType?: string;
  checkIn?: string;
  checkOut?: string;
  guests?: string;
  rooms?: string;
  numberOfChildren?: string;
  amountPaid?: string;
  hotelPaymentDate?: string;
  notes?: string;
}

export interface BookingFormValues {
  /** Reference to the canonical Client document ('' when none selected). */
  clientId: string;
  clientName: string;
  clientDefaultCountryCode: string;
  hotelName: string;
  /** Reference to the linked Hotel document ('' for manual/free-text hotels). */
  hotelId: string;
  /** Reference to the room type within the linked Hotel ('' for custom). */
  roomTypeId: string;
  /** True when the hotel name is typed freely instead of picked from the list. */
  manualHotel: boolean;
  hotelBookingNo: string;
  bookingSource: string;
  roomType: string;
  mealPlan: string;
  guests: string;
  rooms: string;
  numberOfChildren: string;
  childrenAges: string[];
  clientNationality: string;
  /** Public URL of the client's passport / ID photo ('' when none uploaded). */
  passportPhoto: string;
  companionEnabled: boolean;
  companionName: string;
  companionNationality: string;
  pickupEnabled: boolean;
  pickupCarId: string;
  pickupDriverName: string;
  pickupDriverPhone: string;
  pickupFrom: string;
  pickupTo: string;
  pickupDate: string;
  pickupTime: string;
  pickupInternalCost: string;
  pickupCurrency: string;
  checkIn: string;
  checkOut: string;
  totalAmount: string;
  totalCurrency: string;
  hotelCost: string;
  hotelCostCurrency: string;
  amountPaid: string;
  bookedBy: string;
  /** Reference to the linked Employee document ('' for free-text names). */
  bookedById: string;
  /** True when the booked-by name is typed freely instead of picked from the directory. */
  manualBookedBy: boolean;
  secondEmployee: string;
  /** Reference to the linked Employee document for the second employee. */
  secondEmployeeId: string;
  manualSecondEmployee: boolean;
  profitSplitMode: ProfitSplitMode;
  employee1ProfitShare: string;
  employee2ProfitShare: string;
  hotelPaymentDate: string;
  notes: string;
  secretCode: string;
  /** Lifecycle of the reservation after creation (defaults to Scheduled). */
  stayStatus: string;
  /** Free-text context shown only when stayStatus is 'Cancelled'. */
  cancellationReason: string;
}

export type BookingFormErrors = Partial<
  Record<keyof BookingFormValues | 'splitSum', string>
>;

export const emptyFormValues: BookingFormValues = {
  clientId: '',
  clientName: '',
  clientDefaultCountryCode: '',
  hotelName: '',
  hotelId: '',
  roomTypeId: '',
  manualHotel: false,
  hotelBookingNo: '',
  bookingSource: '',
  roomType: '',
  mealPlan: '',
  guests: '',
  rooms: '',
  numberOfChildren: '0',
  childrenAges: [],
  clientNationality: '',
  passportPhoto: '',
  companionEnabled: false,
  companionName: '',
  companionNationality: '',
  pickupEnabled: false,
  pickupCarId: '',
  pickupDriverName: '',
  pickupDriverPhone: '',
  pickupFrom: '',
  pickupTo: '',
  pickupDate: '',
  pickupTime: '',
  pickupInternalCost: '',
  pickupCurrency: 'EGP',
  checkIn: '',
  checkOut: '',
  totalAmount: '',
  totalCurrency: 'EGP',
  hotelCost: '',
  hotelCostCurrency: 'EGP',
  amountPaid: '',
  bookedBy: '',
  bookedById: '',
  manualBookedBy: false,
  secondEmployee: '',
  secondEmployeeId: '',
  manualSecondEmployee: false,
  profitSplitMode: 'single',
  employee1ProfitShare: '100',
  employee2ProfitShare: '0',
  hotelPaymentDate: '',
  notes: '',
  secretCode: '',
  stayStatus: 'Scheduled',
  cancellationReason: '',
};

export function bookingToFormValues(booking: Booking): BookingFormValues {
  const pickup = booking.complimentaryPickup;
  return {
    clientId: booking.clientId ?? '',
    clientName: booking.clientName,
    clientDefaultCountryCode: booking.clientDefaultCountryCode ?? '',
    hotelName: booking.hotelName,
    hotelId: booking.hotelId ?? '',
    roomTypeId: booking.roomTypeId ?? '',
    manualHotel: !booking.hotelId,
    hotelBookingNo: booking.hotelBookingNo ?? '',
    bookingSource: booking.bookingSource ?? '',
    roomType: booking.roomTypeName ?? booking.roomType ?? '',
    mealPlan: booking.mealPlan ?? '',
    guests: String(booking.guests),
    rooms: String(booking.rooms),
    numberOfChildren: String(booking.numberOfChildren ?? 0),
    childrenAges: (booking.childrenAges ?? []).map(String),
    clientNationality: booking.clientNationality ?? '',
    passportPhoto: booking.passportPhoto ?? '',
    companionEnabled: Boolean(booking.companionName),
    companionName: booking.companionName ?? '',
    companionNationality: booking.companionNationality ?? '',
    pickupEnabled: Boolean(pickup),
    pickupCarId: pickup?.carId ?? '',
    pickupDriverName: pickup?.driverName ?? '',
    pickupDriverPhone: pickup?.driverPhone ?? '',
    pickupFrom: pickup?.from ?? '',
    pickupTo: pickup?.to ?? '',
    pickupDate: pickup?.date ?? '',
    pickupTime: pickup?.time ?? '',
    pickupInternalCost: pickup ? String(pickup.internalCost) : '',
    pickupCurrency: pickup?.currency ?? 'EGP',
    checkIn: booking.checkIn,
    checkOut: booking.checkOut,
    totalAmount: String(booking.totalAmount),
    totalCurrency: booking.totalCurrency,
    hotelCost: String(booking.hotelCost),
    hotelCostCurrency: booking.hotelCostCurrency,
    amountPaid: String(booking.amountPaid),
    bookedBy: booking.bookedBy,
    bookedById: booking.bookedById ?? '',
    manualBookedBy: !booking.bookedById,
    secondEmployee: booking.secondEmployee ?? '',
    secondEmployeeId: booking.secondEmployeeId ?? '',
    manualSecondEmployee: !booking.secondEmployeeId,
    profitSplitMode:
      booking.secondEmployee && booking.profitSplitMode
        ? booking.profitSplitMode
        : 'single',
    employee1ProfitShare: String(booking.employee1ProfitShare ?? 100),
    employee2ProfitShare: String(booking.employee2ProfitShare ?? 0),
    hotelPaymentDate: booking.hotelPaymentDate,
    notes: booking.notes,
    secretCode: booking.secretCode ?? '',
    stayStatus: normalizeStayStatus(booking.stayStatus),
    cancellationReason: booking.cancellationReason ?? '',
  };
}

export function validateForm(values: BookingFormValues): BookingFormErrors {
  const errors: BookingFormErrors = {};

  if (!values.clientName.trim()) errors.clientName = 'validation.required';
  if (!values.hotelName.trim()) errors.hotelName = 'validation.required';
  if (!values.bookedBy.trim()) errors.bookedBy = 'validation.required';

  if (!values.checkIn) errors.checkIn = 'validation.required';
  if (!values.checkOut) errors.checkOut = 'validation.required';
  if (values.checkIn && values.checkOut && values.checkOut <= values.checkIn) {
    errors.checkOut = 'validation.checkOutAfterCheckIn';
  }

  const guests = toNumber(values.guests);
  if (guests === null || isNaN(guests)) errors.guests = 'validation.required';
  else if (guests < 1 || !Number.isInteger(guests)) errors.guests = 'validation.minOne';

  const rooms = toNumber(values.rooms);
  if (rooms === null || isNaN(rooms)) errors.rooms = 'validation.required';
  else if (rooms < 1 || !Number.isInteger(rooms)) errors.rooms = 'validation.minOne';

  const children = toNumber(values.numberOfChildren);
  if (children !== null && !isNaN(children) && children < 0) {
    errors.numberOfChildren = 'validation.positiveNumber';
  } else {
    const count = children === null ? 0 : children;
    if (count > 0 && !Number.isInteger(count)) {
      errors.numberOfChildren = 'validation.positiveNumber';
    } else {
      const ages = values.childrenAges
        .map((a) => Number(a))
        .filter((a) => Number.isFinite(a));
      const invalid = values.childrenAges.some(
        (a) => a.trim() !== '' && (Number.isNaN(Number(a)) || Number(a) < 0 || Number(a) > 17),
      );
      if (invalid) {
        errors.childrenAges = 'validation.ageInvalid';
      } else if (count > 0 && ages.length !== count) {
        errors.childrenAges = 'validation.childrenAgesMismatch';
      }
    }
  }

  if (values.pickupEnabled) {
    if (!values.pickupCarId) errors.pickupCarId = 'validation.selectCar';
    if (!values.pickupFrom.trim()) errors.pickupFrom = 'validation.required';
    if (!values.pickupTo.trim()) errors.pickupTo = 'validation.required';
    if (!values.pickupTime) errors.pickupTime = 'validation.required';
    const pickupCost = toNumber(values.pickupInternalCost);
    if (pickupCost === null || isNaN(pickupCost)) {
      errors.pickupInternalCost = 'validation.required';
    } else if (pickupCost <= 0) {
      errors.pickupInternalCost = 'validation.positiveNumber';
    }
  }

  const total = toNumber(values.totalAmount);
  if (total === null || isNaN(total)) errors.totalAmount = 'validation.required';
  else if (total <= 0) errors.totalAmount = 'validation.positiveNumber';

  const cost = toNumber(values.hotelCost);
  if (cost === null || isNaN(cost)) errors.hotelCost = 'validation.required';
  else if (cost <= 0) errors.hotelCost = 'validation.positiveNumber';

  const paid = toNumber(values.amountPaid);
  if (paid !== null && isNaN(paid)) errors.amountPaid = 'validation.required';
  else if (paid !== null && paid < 0) errors.amountPaid = 'validation.positiveNumber';
  else if (paid !== null && typeof total === 'number' && !isNaN(total) && paid > total) {
    errors.amountPaid = 'validation.paidExceedsTotal';
  }

  if (values.profitSplitMode !== 'single') {
    if (!values.secondEmployee.trim()) {
      errors.secondEmployee = 'validation.secondEmployeeRequired';
    }
    const s1 = toNumber(values.employee1ProfitShare);
    const s2 = toNumber(values.employee2ProfitShare);
    if (s1 === null || isNaN(s1)) errors.employee1ProfitShare = 'validation.required';
    if (s2 === null || isNaN(s2)) errors.employee2ProfitShare = 'validation.required';
    if (
      s1 !== null && !isNaN(s1) &&
      s2 !== null && !isNaN(s2) &&
      Math.abs(s1 + s2 - 100) > 0.001
    ) {
      errors.splitSum = 'validation.splitSum';
    }
  }

  return errors;
}

export function formValuesToBooking(
  values: BookingFormValues,
  existing: Booking | undefined,
  clientPhone?: string,
): Booking {
  const now = new Date().toISOString();
  const childrenCount = Math.max(0, Number(values.numberOfChildren) || 0);
  const childrenAges = values.childrenAges
    .map((a) => Number(a))
    .filter((a) => Number.isFinite(a) && a >= 0 && a <= 17)
    .slice(0, 20);
  const base: Booking = {
    _id: existing?._id ?? generateObjectId(),
    bookingNumber: existing?.bookingNumber,
    clientId: values.clientId || autoClientId(values),
    clientName: values.clientName.trim(),
    clientPhone: clientPhone || existing?.clientPhone,
    clientDefaultCountryCode: values.clientDefaultCountryCode || undefined,
    hotelName: values.hotelName.trim(),
    hotelId: values.hotelId || undefined,
    roomTypeId: values.roomTypeId || undefined,
    roomTypeName: values.roomType.trim() || undefined,
    hotelBookingNo: values.hotelBookingNo.trim() || undefined,
    bookingSource: values.bookingSource.trim() || undefined,
    roomType: values.roomType.trim() || undefined,
    mealPlan: normalizeMealPlan(values.mealPlan),
    guests: Number(values.guests),
    rooms: Number(values.rooms),
    numberOfChildren: childrenCount,
    childrenAges,
    clientNationality: values.clientNationality.trim() || undefined,
    passportPhoto: values.passportPhoto.trim() || undefined,
    companionName: values.companionEnabled
      ? values.companionName.trim() || undefined
      : undefined,
    companionNationality: values.companionEnabled
      ? values.companionNationality.trim() || undefined
      : undefined,
    checkIn: values.checkIn,
    checkOut: values.checkOut,
    totalAmount: Number(values.totalAmount),
    totalCurrency: values.totalCurrency,
    hotelCost: Number(values.hotelCost),
    hotelCostCurrency: values.hotelCostCurrency,
    amountPaid: Number(values.amountPaid) || 0,
    bookedBy: values.bookedBy.trim(),
    bookedById: values.bookedById || undefined,
    hotelPaymentDate: values.hotelPaymentDate,
    notes: values.notes.trim(),
    secretCode: values.secretCode.trim() || undefined,
    stayStatus: normalizeStayStatus(values.stayStatus),
    cancellationReason:
      values.stayStatus === 'Cancelled' && values.cancellationReason.trim()
        ? values.cancellationReason.trim()
        : undefined,
    createdAt: existing?.createdAt ?? now,
  };
  if (existing) base.updatedAt = now;

  if (values.pickupEnabled && values.pickupCarId && values.pickupTime) {
    base.complimentaryPickup = {
      carId: values.pickupCarId,
      driverName: values.pickupDriverName.trim() || undefined,
      driverPhone: values.pickupDriverPhone.trim() || undefined,
      from: values.pickupFrom.trim(),
      to: values.pickupTo.trim(),
      date: values.pickupDate || values.checkIn,
      time: values.pickupTime,
      internalCost: Number(values.pickupInternalCost) || 0,
      currency: values.pickupCurrency,
      transferId: existing?.complimentaryPickup?.transferId,
    };
  } else {
    base.complimentaryPickup = undefined;
  }

  if (values.profitSplitMode === 'single') {
    base.secondEmployee = undefined;
    base.secondEmployeeId = undefined;
    base.profitSplitMode = 'single';
    base.employee1ProfitShare = 100;
    base.employee2ProfitShare = 0;
  } else {
    const second = values.secondEmployee.trim();
    if (!second) {
      base.secondEmployee = undefined;
      base.secondEmployeeId = undefined;
      base.profitSplitMode = 'single';
      base.employee1ProfitShare = 100;
      base.employee2ProfitShare = 0;
    } else {
      base.secondEmployee = second;
      base.secondEmployeeId = values.secondEmployeeId || undefined;
      base.profitSplitMode = values.profitSplitMode;
      if (values.profitSplitMode === 'equal') {
        base.employee1ProfitShare = 50;
        base.employee2ProfitShare = 50;
      } else {
        base.employee1ProfitShare = Number(values.employee1ProfitShare) || 0;
        base.employee2ProfitShare = Number(values.employee2ProfitShare) || 0;
      }
    }
  }

  return base;
}
