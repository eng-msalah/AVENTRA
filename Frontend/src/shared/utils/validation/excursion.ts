import type { Excursion, ProfitSplitMode } from '@/shared/types';
import { generateObjectId } from '@/shared/utils/ids/mongoId';
import { getExcursionTrips } from '@/shared/utils/finance/excursionTrips';
import { autoClientId, toNumber } from './primitives';
import type { ServicePrefill } from './primitives';

/* ------------------------------ Excursions ------------------------------ */

/** Excursion-form prefill, also produced when converting an inquiry. */
export interface ExcursionFormPrefill extends ServicePrefill {
  trips?: ExcursionTripFormValue[];
  guests?: string;
  notes?: string;
}

/** A single itinerary stop as edited in the form. */
export interface ExcursionTripFormValue {
  tripType: string;
  tripDate: string;
  tripTime: string;
}

export interface ExcursionFormValues {
  /** Reference to the canonical Client document ('' when none selected). */
  clientId: string;
  clientName: string;
  clientDefaultCountryCode: string;
  /** Multi-stop itinerary (at least one stop). */
  trips: ExcursionTripFormValue[];
  providerId: string;
  guests: string;
  clientPrice: string;
  clientCurrency: string;
  providerCost: string;
  providerCostCurrency: string;
  providerPaymentDate: string;
  amountPaid: string;
  bookedBy: string;
  bookedById: string;
  secondEmployee: string;
  secondEmployeeId: string;
  profitSplitMode: ProfitSplitMode;
  employee1ProfitShare: string;
  employee2ProfitShare: string;
  linkedBookingId: string;
  hotelName: string;
  roomNumber: string;
  notes: string;
}

export type ExcursionFormErrors = Record<string, string | undefined>;

export const EMPTY_TRIP: ExcursionTripFormValue = {
  tripType: '',
  tripDate: '',
  tripTime: '',
};

export const emptyExcursionFormValues: ExcursionFormValues = {
  clientId: '',
  clientName: '',
  clientDefaultCountryCode: '',
  trips: [{ tripType: '', tripDate: '', tripTime: '' }],
  providerId: '',
  guests: '',
  clientPrice: '',
  clientCurrency: 'EGP',
  providerCost: '',
  providerCostCurrency: 'EGP',
  providerPaymentDate: '',
  amountPaid: '',
  bookedBy: '',
  bookedById: '',
  secondEmployee: '',
  secondEmployeeId: '',
  profitSplitMode: 'single',
  employee1ProfitShare: '100',
  employee2ProfitShare: '0',
  linkedBookingId: '',
  hotelName: '',
  roomNumber: '',
  notes: '',
};

export function excursionToFormValues(e: Excursion): ExcursionFormValues {
  const trips = getExcursionTrips(e).map((t) => ({ ...t }));
  return {
    clientId: e.clientId ?? '',
    clientName: e.clientName,
    clientDefaultCountryCode: e.clientDefaultCountryCode ?? '',
    trips: trips.length > 0 ? trips : [{ tripType: '', tripDate: '', tripTime: '' }],
    providerId: e.providerId ?? '',
    guests: String(e.guests),
    clientPrice: String(e.clientPrice),
    clientCurrency: e.clientCurrency,
    providerCost: String(e.providerCost),
    providerCostCurrency: e.providerCostCurrency,
    providerPaymentDate: e.providerPaymentDate ?? '',
    amountPaid: String(e.amountPaid ?? 0),
    bookedBy: e.bookedBy,
    bookedById: e.bookedById ?? '',
    secondEmployee: e.secondEmployee ?? '',
    secondEmployeeId: e.secondEmployeeId ?? '',
    profitSplitMode:
      e.secondEmployee && e.profitSplitMode ? e.profitSplitMode : 'single',
    employee1ProfitShare: String(e.employee1ProfitShare ?? 100),
    employee2ProfitShare: String(e.employee2ProfitShare ?? 0),
    linkedBookingId: e.linkedBookingId ?? '',
    hotelName: e.hotelName ?? '',
    roomNumber: e.roomNumber ?? '',
    notes: e.notes ?? '',
  };
}

export function validateExcursionForm(
  values: ExcursionFormValues,
): ExcursionFormErrors {
  const errors: ExcursionFormErrors = {};

  if (!values.clientName.trim()) errors.clientName = 'validation.required';
  if (!values.providerId) errors.providerId = 'validation.selectProvider';
  if (!values.bookedBy.trim()) errors.bookedBy = 'validation.required';

  const trips = values.trips.length > 0 ? values.trips : [EMPTY_TRIP];
  trips.forEach((t, i) => {
    if (!t.tripType.trim()) errors[`trips.${i}.tripType`] = 'validation.required';
    if (!t.tripDate) errors[`trips.${i}.tripDate`] = 'validation.required';
    if (!t.tripTime) errors[`trips.${i}.tripTime`] = 'validation.required';
  });

  const guests = toNumber(values.guests);
  if (guests === null || isNaN(guests)) errors.guests = 'validation.required';
  else if (guests < 1 || !Number.isInteger(guests)) errors.guests = 'validation.minOne';

  const price = toNumber(values.clientPrice);
  if (price === null || isNaN(price)) errors.clientPrice = 'validation.required';
  else if (price <= 0) errors.clientPrice = 'validation.positiveNumber';

  const cost = toNumber(values.providerCost);
  if (cost === null || isNaN(cost)) errors.providerCost = 'validation.required';
  else if (cost <= 0) errors.providerCost = 'validation.positiveNumber';

  const paid = toNumber(values.amountPaid);
  if (paid !== null && !isNaN(paid) && paid < 0) {
    errors.amountPaid = 'validation.positiveNumber';
  } else if (typeof price === 'number' && !isNaN(price) && (paid ?? 0) > price) {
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

export function formValuesToExcursion(
  values: ExcursionFormValues,
  existing: Excursion | undefined,
  clientPhone?: string,
): Excursion {
  const now = new Date().toISOString();
  const trips = values.trips
    .filter((t) => t.tripType.trim() || t.tripDate || t.tripTime)
    .map((t) => ({
      tripType: t.tripType.trim(),
      tripDate: t.tripDate,
      tripTime: t.tripTime,
    }));
  const primary = trips[0] ?? EMPTY_TRIP;
  const base: Excursion = {
    _id: existing?._id ?? generateObjectId(),
    excursionNumber: existing?.excursionNumber,
    clientId: values.clientId || autoClientId(values),
    clientName: values.clientName.trim(),
    clientPhone: clientPhone || existing?.clientPhone,
    clientDefaultCountryCode: values.clientDefaultCountryCode || undefined,
    tripType: primary.tripType,
    providerId: values.providerId,
    tripDate: primary.tripDate,
    tripTime: primary.tripTime,
    trips,
    guests: Number(values.guests),
    clientPrice: Number(values.clientPrice),
    clientCurrency: values.clientCurrency,
    providerCost: Number(values.providerCost),
    providerCostCurrency: values.providerCostCurrency,
    providerPaymentDate: values.providerPaymentDate,
    amountPaid: Number(values.amountPaid) || 0,
    bookedBy: values.bookedBy.trim(),
    bookedById: values.bookedById || undefined,
    linkedBookingId: values.linkedBookingId || undefined,
    hotelName: values.hotelName.trim() || undefined,
    roomNumber: values.roomNumber.trim() || undefined,
    notes: values.notes.trim(),
    createdAt: existing?.createdAt ?? now,
  };
  if (existing) base.updatedAt = now;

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
