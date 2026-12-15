// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import {
  emptyEmployeeFormValues,
  employeeToFormValues,
  formValuesToEmployee,
  validateEmployeeForm,
} from '@/shared/utils/validation';
import type { EmployeeFormValues } from '@/shared/utils/validation';

const valid = (over: Partial<EmployeeFormValues> = {}): EmployeeFormValues => ({
  fullName: 'Ada Lovelace',
  position: 'Guide',
  phone: '+201001234567',
  defaultCountryCode: '',
  email: 'ada@example.com',
  notes: '',
  role: 'staff',
  ...over,
});

describe('employee validation', () => {
  it('accepts a complete employee', () => {
    expect(validateEmployeeForm(valid())).toEqual({});
  });

  it('requires the full name', () => {
    expect(validateEmployeeForm(valid({ fullName: '' })).fullName).toBe('validation.required');
    expect(validateEmployeeForm(valid({ fullName: '   ' })).fullName).toBe('validation.required');
  });

  it('validates the phone but allows blanks', () => {
    expect(validateEmployeeForm(valid({ phone: '' }))).toEqual({});
    expect(validateEmployeeForm(valid({ phone: '123' })).phone).toBe('validation.phoneFormat');
  });

  it('validates the email but allows blanks', () => {
    expect(validateEmployeeForm(valid({ email: '' }))).toEqual({});
    expect(validateEmployeeForm(valid({ email: '   ' }))).toEqual({});
    expect(validateEmployeeForm(valid({ email: 'a@b.c' }))).toEqual({});
    expect(validateEmployeeForm(valid({ email: 'a@b' })).email).toBe('validation.emailFormat');
    expect(validateEmployeeForm(valid({ email: 'a b@c.d' })).email).toBe('validation.emailFormat');
  });

  it('starts a new employee as staff', () => {
    const values = emptyEmployeeFormValues();
    expect(values.role).toBe('staff');
    expect(values.fullName).toBe('');
    expect(validateEmployeeForm(values).fullName).toBe('validation.required');
  });

  it('round-trips a stored employee and preserves the existing role', () => {
    const stored = { _id: 'e1', fullName: 'Ada', position: 'Guide', email: 'a@b.c', role: 'admin', archived: false, createdAt: 'old' } as never;
    const values = employeeToFormValues(stored);
    expect(values.fullName).toBe('Ada');
    expect(values.role).toBe('admin');

    const employee = formValuesToEmployee({ ...valid(), role: 'staff' }, stored);
    expect(employee.role).toBe('admin');
    expect(employee.email).toBe('ada@example.com');
    expect(employee.updatedAt).toBeTruthy();

    const created = formValuesToEmployee(valid(), undefined);
    expect(created.role).toBe('staff');
    expect(created._id).toMatch(/^[0-9a-f]{24}$/);
  });
});
