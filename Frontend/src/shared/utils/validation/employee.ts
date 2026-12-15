import type { Employee } from '@/shared/types';
import { generateObjectId } from '@/shared/utils/ids/mongoId';
import { emailError, phoneError } from './primitives';

/* ------------------------------ Employees ------------------------------ */

export interface EmployeeFormValues {
  fullName: string;
  position: string;
  phone: string;
  defaultCountryCode: string;
  email: string;
  notes: string;
  /** Login-account permission role: 'admin' | 'staff' (defaults to staff). */
  role: 'admin' | 'staff';
}

export type EmployeeFormErrors = Partial<Record<keyof EmployeeFormValues, string>>;

export function emptyEmployeeFormValues(): EmployeeFormValues {
  return {
    fullName: '',
    position: '',
    phone: '',
    defaultCountryCode: '',
    email: '',
    notes: '',
    role: 'staff',
  };
}

export function employeeToFormValues(e: Employee): EmployeeFormValues {
  return {
    fullName: e.fullName,
    position: e.position ?? '',
    phone: e.phone ?? '',
    defaultCountryCode: e.defaultCountryCode ?? '',
    email: e.email ?? '',
    notes: e.notes ?? '',
    role: (e.role === 'admin' ? 'admin' : 'staff'),
  };
}

export function validateEmployeeForm(values: EmployeeFormValues): EmployeeFormErrors {
  const errors: EmployeeFormErrors = {};
  if (!values.fullName.trim()) errors.fullName = 'validation.required';

  const phone = phoneError(values.phone);
  if (phone) errors.phone = phone;

  const email = emailError(values.email);
  if (email) errors.email = email;

  return errors;
}

export function formValuesToEmployee(
  values: EmployeeFormValues,
  existing: Employee | undefined,
): Employee {
  const now = new Date().toISOString();
  const base: Employee = {
    _id: existing?._id ?? generateObjectId(),
    fullName: values.fullName.trim(),
    position: values.position.trim() || undefined,
    phone: values.phone.trim() || undefined,
    defaultCountryCode: values.defaultCountryCode || undefined,
    email: values.email.trim() || undefined,
    notes: values.notes.trim() || undefined,
    role: existing?.role ?? values.role,
    archived: existing?.archived,
    createdAt: existing?.createdAt ?? now,
  };
  if (existing) base.updatedAt = now;
  return base;
}
