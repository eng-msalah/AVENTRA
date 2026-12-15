import type { Transfer, TransferServiceType } from '@/shared/types';
import { generateObjectId } from '@/shared/utils/ids/mongoId';
import { autoClientId, phoneError, toNumber } from './primitives';
import type { ServicePrefill } from './primitives';

/* ------------------------------ Transfers ------------------------------ */

/** Transfer-form prefill, also produced when converting an inquiry. */
export interface TransferFormPrefill extends ServicePrefill {
  from?: string;
  to?: string;
  date?: string;
  notes?: string;
}

export interface TransferFormValues {
  /** Reference to the canonical Client document ('' when none selected). */
  clientId: string;
  clientName: string;
  clientDefaultCountryCode: string;
  serviceDescription: string;
  from: string;
  to: string;
  carType: string;
  carId: string;
  driverName: string;
  driverPhone: string;
  driverEmployeeId: string;
  serviceType: TransferServiceType;
  date: string;
  timeFrom: string;
  timeTo: string;
  waitingDuration: string;
  price: string;
  currency: string;
  paidAmount: string;
  linkedBookingId: string;
  notes: string;
}

export type TransferFormErrors = Partial<Record<keyof TransferFormValues, string>>;

export const emptyTransferFormValues: TransferFormValues = {
  clientId: '',
  clientName: '',
  clientDefaultCountryCode: '',
  serviceDescription: '',
  from: '',
  to: '',
  carType: '',
  carId: '',
  driverName: '',
  driverPhone: '',
  driverEmployeeId: '',
  serviceType: 'regular',
  date: '',
  timeFrom: '',
  timeTo: '',
  waitingDuration: '',
  price: '',
  currency: 'EGP',
  paidAmount: '',
  linkedBookingId: '',
  notes: '',
};

export function transferToFormValues(transfer: Transfer): TransferFormValues {
  return {
    clientId: transfer.clientId ?? '',
    clientName: transfer.clientName,
    clientDefaultCountryCode: transfer.clientDefaultCountryCode ?? '',
    serviceDescription: transfer.serviceDescription ?? '',
    from: transfer.from,
    to: transfer.to,
    carType: transfer.carType,
    carId: transfer.carId ?? '',
    driverName: transfer.driverName ?? '',
    driverPhone: transfer.driverPhone ?? '',
    driverEmployeeId: transfer.driverEmployeeId ?? '',
    serviceType: transfer.serviceType,
    date: transfer.date,
    timeFrom: transfer.timeFrom,
    timeTo: transfer.timeTo,
    waitingDuration: transfer.waitingDuration ?? '',
    price: String(transfer.price),
    currency: transfer.currency,
    paidAmount: String(transfer.paidAmount ?? 0),
    linkedBookingId: transfer.linkedBookingId ?? '',
    notes: transfer.notes ?? '',
  };
}

export function validateTransferForm(
  values: TransferFormValues,
  existing?: Transfer,
): TransferFormErrors {
  const errors: TransferFormErrors = {};

  if (!values.clientName.trim()) errors.clientName = 'validation.required';
  if (!values.from.trim()) errors.from = 'validation.required';
  if (!values.to.trim()) errors.to = 'validation.required';
  if (!values.carId) errors.carId = 'validation.selectCar';
  const driverPhone = phoneError(values.driverPhone);
  if (driverPhone) errors.driverPhone = driverPhone;
  if (!values.date) errors.date = 'validation.required';
  if (!values.timeFrom) errors.timeFrom = 'validation.required';
  if (values.timeFrom && values.timeTo && values.timeTo <= values.timeFrom) {
    errors.timeTo = 'validation.timeAfterFrom';
  }

  const price = toNumber(values.price);
  const isPickup = existing?.origin === 'complimentary_pickup';
  if (price === null || isNaN(price)) errors.price = 'validation.required';
  else if (!isPickup && price <= 0) errors.price = 'validation.positiveNumber';

  const paid = toNumber(values.paidAmount);
  if (paid !== null && !isNaN(paid) && paid < 0) {
    errors.paidAmount = 'validation.positiveNumber';
  } else if (typeof price === 'number' && !isNaN(price) && (paid ?? 0) > price) {
    errors.paidAmount = 'validation.paidExceedsTotal';
  }

  return errors;
}

export function formValuesToTransfer(
  values: TransferFormValues,
  existing: Transfer | undefined,
  clientPhone?: string,
): Transfer {
  const now = new Date().toISOString();
  const base: Transfer = {
    _id: existing?._id ?? generateObjectId(),
    transferNumber: existing?.transferNumber,
    clientId: values.clientId || autoClientId(values),
    clientName: values.clientName.trim(),
    clientPhone: clientPhone || existing?.clientPhone,
    clientDefaultCountryCode: values.clientDefaultCountryCode || undefined,
    serviceDescription: values.serviceDescription.trim(),
    from: values.from.trim(),
    to: values.to.trim(),
    carType: values.carType.trim(),
    carId: values.carId,
    driverName: values.driverName.trim() || undefined,
    driverPhone: values.driverPhone.trim() || undefined,
    driverEmployeeId: values.driverEmployeeId || undefined,
    serviceType: values.serviceType,
    date: values.date,
    timeFrom: values.timeFrom,
    timeTo: values.timeTo,
    waitingDuration: values.waitingDuration.trim(),
    price: Number(values.price),
    currency: values.currency,
    paidAmount: Number(values.paidAmount) || 0,
    linkedBookingId: values.linkedBookingId || undefined,
    origin: existing?.origin,
    internalRevenue: existing?.internalRevenue,
    notes: values.notes.trim(),
    createdAt: existing?.createdAt ?? now,
  };
  if (existing) base.updatedAt = now;
  return base;
}
