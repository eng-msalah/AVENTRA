import type { Airline } from '@/shared/types';
import { generateObjectId } from '@/shared/utils/ids/mongoId';
import { phoneError } from './primitives';

/* ------------------------------ Airlines ------------------------------ */

export interface AirlineFormValues {
  airlineName: string;
  contactPerson: string;
  contactPhone: string;
  defaultCountryCode: string;
  notes: string;
}

export type AirlineFormErrors = Partial<Record<keyof AirlineFormValues, string>>;

export const emptyAirlineFormValues: AirlineFormValues = {
  airlineName: '',
  contactPerson: '',
  contactPhone: '',
  defaultCountryCode: '',
  notes: '',
};

export function airlineToFormValues(a: Airline): AirlineFormValues {
  return {
    airlineName: a.airlineName,
    contactPerson: a.contactPerson ?? '',
    contactPhone: a.contactPhone ?? '',
    defaultCountryCode: a.defaultCountryCode ?? '',
    notes: a.notes ?? '',
  };
}

export function validateAirlineForm(values: AirlineFormValues): AirlineFormErrors {
  const errors: AirlineFormErrors = {};
  if (!values.airlineName.trim()) errors.airlineName = 'validation.required';
  const phone = phoneError(values.contactPhone);
  if (phone) errors.contactPhone = phone;
  return errors;
}

export function formValuesToAirline(
  values: AirlineFormValues,
  existing: Airline | undefined,
): Airline {
  const now = new Date().toISOString();
  const base: Airline = {
    _id: existing?._id ?? generateObjectId(),
    airlineName: values.airlineName.trim(),
    contactPerson: values.contactPerson.trim() || undefined,
    contactPhone: values.contactPhone.trim() || undefined,
    defaultCountryCode: values.defaultCountryCode || undefined,
    archived: existing?.archived,
    notes: values.notes.trim() || undefined,
    createdAt: existing?.createdAt ?? now,
  };
  if (existing) base.updatedAt = now;
  return base;
}
