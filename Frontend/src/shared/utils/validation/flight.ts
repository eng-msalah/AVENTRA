import type { Flight, ProfitSplitMode } from '@/shared/types';
import { generateObjectId } from '@/shared/utils/ids/mongoId';
import { autoClientId, toNumber } from './primitives';
import type { ServicePrefill } from './primitives';

/* ------------------------------ Flights ------------------------------ */

/** Flight-form prefill, also produced when converting an inquiry. */
export interface FlightFormPrefill extends ServicePrefill {
  from?: string;
  to?: string;
  departureDate?: string;
  departureTime?: string;
  passengers?: string;
  notes?: string;
}

export interface FlightFormValues {
  /** Reference to the canonical Client document ('' when none selected). */
  clientId: string;
  clientName: string;
  clientDefaultCountryCode: string;
  airlineId: string;
  pnr: string;
  flightCode: string;
  from: string;
  to: string;
  departureDate: string;
  departureTime: string;
  arrivalTime: string;
  flightType: 'one-way' | 'round-trip';
  returnDate: string;
  returnTime: string;
  ticketClass: 'economy' | 'business' | 'first';
  passengers: string;
  clientPrice: string;
  clientCurrency: string;
  ticketCost: string;
  ticketCostCurrency: string;
  ticketPaymentDate: string;
  amountPaid: string;
  bookedBy: string;
  bookedById: string;
  secondEmployee: string;
  secondEmployeeId: string;
  profitSplitMode: ProfitSplitMode;
  employee1ProfitShare: string;
  employee2ProfitShare: string;
  linkedBookingId: string;
  notes: string;
}

export type FlightFormErrors = Partial<
  Record<keyof FlightFormValues | 'splitSum', string>
>;

export const emptyFlightFormValues: FlightFormValues = {
  clientId: '',
  clientName: '',
  clientDefaultCountryCode: '',
  airlineId: '',
  pnr: '',
  flightCode: '',
  from: '',
  to: '',
  departureDate: '',
  departureTime: '',
  arrivalTime: '',
  flightType: 'one-way',
  returnDate: '',
  returnTime: '',
  ticketClass: 'economy',
  passengers: '',
  clientPrice: '',
  clientCurrency: 'EGP',
  ticketCost: '',
  ticketCostCurrency: 'EGP',
  ticketPaymentDate: '',
  amountPaid: '',
  bookedBy: '',
  bookedById: '',
  secondEmployee: '',
  secondEmployeeId: '',
  profitSplitMode: 'single',
  employee1ProfitShare: '100',
  employee2ProfitShare: '0',
  linkedBookingId: '',
  notes: '',
};

export function flightToFormValues(f: Flight): FlightFormValues {
  return {
    clientId: f.clientId ?? '',
    clientName: f.clientName,
    clientDefaultCountryCode: f.clientDefaultCountryCode ?? '',
    airlineId: f.airlineId ?? '',
    pnr: f.pnr ?? '',
    flightCode: f.flightCode ?? '',
    from: f.from,
    to: f.to,
    departureDate: f.departureDate,
    departureTime: f.departureTime ?? '',
    arrivalTime: f.arrivalTime ?? '',
    flightType: f.flightType ?? 'one-way',
    returnDate: f.returnDate ?? '',
    returnTime: f.returnTime ?? '',
    ticketClass: f.ticketClass ?? 'economy',
    passengers: String(f.passengers),
    clientPrice: String(f.clientPrice),
    clientCurrency: f.clientCurrency,
    ticketCost: String(f.ticketCost),
    ticketCostCurrency: f.ticketCostCurrency,
    ticketPaymentDate: f.ticketPaymentDate ?? '',
    amountPaid: String(f.amountPaid ?? 0),
    bookedBy: f.bookedBy,
    bookedById: f.bookedById ?? '',
    secondEmployee: f.secondEmployee ?? '',
    secondEmployeeId: f.secondEmployeeId ?? '',
    profitSplitMode:
      f.secondEmployee && f.profitSplitMode ? f.profitSplitMode : 'single',
    employee1ProfitShare: String(f.employee1ProfitShare ?? 100),
    employee2ProfitShare: String(f.employee2ProfitShare ?? 0),
    linkedBookingId: f.linkedBookingId ?? '',
    notes: f.notes ?? '',
  };
}

export function validateFlightForm(values: FlightFormValues): FlightFormErrors {
  const errors: FlightFormErrors = {};

  if (!values.clientName.trim()) errors.clientName = 'validation.required';
  if (!values.airlineId) errors.airlineId = 'validation.selectAirline';
  if (!values.from.trim()) errors.from = 'validation.required';
  if (!values.to.trim()) errors.to = 'validation.required';
  if (!values.bookedBy.trim()) errors.bookedBy = 'validation.required';

  if (!values.departureDate) errors.departureDate = 'validation.required';
  if (!values.departureTime) errors.departureTime = 'validation.required';
  if (
    values.departureTime &&
    values.arrivalTime &&
    values.arrivalTime <= values.departureTime
  ) {
    errors.arrivalTime = 'validation.timeAfterFrom';
  }

  if (values.flightType === 'round-trip') {
    if (!values.returnDate) errors.returnDate = 'validation.required';
  }

  const passengers = toNumber(values.passengers);
  if (passengers === null || isNaN(passengers)) errors.passengers = 'validation.required';
  else if (passengers < 1 || !Number.isInteger(passengers)) {
    errors.passengers = 'validation.minOne';
  }

  const price = toNumber(values.clientPrice);
  if (price === null || isNaN(price)) errors.clientPrice = 'validation.required';
  else if (price <= 0) errors.clientPrice = 'validation.positiveNumber';

  const cost = toNumber(values.ticketCost);
  if (cost === null || isNaN(cost)) errors.ticketCost = 'validation.required';
  else if (cost <= 0) errors.ticketCost = 'validation.positiveNumber';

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

export function formValuesToFlight(
  values: FlightFormValues,
  existing: Flight | undefined,
  clientPhone?: string,
): Flight {
  const now = new Date().toISOString();
  const base: Flight = {
    _id: existing?._id ?? generateObjectId(),
    flightNumber: existing?.flightNumber,
    clientId: values.clientId || autoClientId(values),
    clientName: values.clientName.trim(),
    clientPhone: clientPhone || existing?.clientPhone,
    clientDefaultCountryCode: values.clientDefaultCountryCode || undefined,
    airlineId: values.airlineId,
    pnr: values.pnr.trim() || undefined,
    flightCode: values.flightCode.trim() || undefined,
    from: values.from.trim(),
    to: values.to.trim(),
    departureDate: values.departureDate,
    departureTime: values.departureTime,
    arrivalTime: values.arrivalTime.trim() || undefined,
    flightType: values.flightType,
    returnDate: values.returnDate || undefined,
    returnTime: values.returnTime.trim() || undefined,
    ticketClass: values.ticketClass,
    passengers: Number(values.passengers),
    clientPrice: Number(values.clientPrice),
    clientCurrency: values.clientCurrency,
    ticketCost: Number(values.ticketCost),
    ticketCostCurrency: values.ticketCostCurrency,
    ticketPaymentDate: values.ticketPaymentDate,
    amountPaid: Number(values.amountPaid) || 0,
    bookedBy: values.bookedBy.trim(),
    bookedById: values.bookedById || undefined,
    linkedBookingId: values.linkedBookingId || undefined,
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
