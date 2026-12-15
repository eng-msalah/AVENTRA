import type { ExcursionProvider } from '@/shared/types';
import { generateObjectId } from '@/shared/utils/ids/mongoId';
import { phoneError } from './primitives';

/* ------------------------------ Providers ------------------------------ */

export interface ProviderFormValues {
  providerName: string;
  contactPerson: string;
  contactPhone: string;
  defaultCountryCode: string;
  notes: string;
}

export type ProviderFormErrors = Partial<Record<keyof ProviderFormValues, string>>;

export const emptyProviderFormValues: ProviderFormValues = {
  providerName: '',
  contactPerson: '',
  contactPhone: '',
  defaultCountryCode: '',
  notes: '',
};

export function providerToFormValues(p: ExcursionProvider): ProviderFormValues {
  return {
    providerName: p.providerName,
    contactPerson: p.contactPerson ?? '',
    contactPhone: p.contactPhone ?? '',
    defaultCountryCode: p.defaultCountryCode ?? '',
    notes: p.notes ?? '',
  };
}

export function validateProviderForm(values: ProviderFormValues): ProviderFormErrors {
  const errors: ProviderFormErrors = {};
  if (!values.providerName.trim()) errors.providerName = 'validation.required';
  const phone = phoneError(values.contactPhone);
  if (phone) errors.contactPhone = phone;
  return errors;
}

export function formValuesToProvider(
  values: ProviderFormValues,
  existing: ExcursionProvider | undefined,
): ExcursionProvider {
  const now = new Date().toISOString();
  const base: ExcursionProvider = {
    _id: existing?._id ?? generateObjectId(),
    providerName: values.providerName.trim(),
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
