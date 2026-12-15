// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import {
  emptyProviderFormValues,
  formValuesToProvider,
  providerToFormValues,
  validateProviderForm,
} from '@/shared/utils/validation';

describe('provider validation', () => {
  it('requires the provider name', () => {
    expect(validateProviderForm({ ...emptyProviderFormValues, providerName: 'Dive Club' })).toEqual({});
    expect(validateProviderForm(emptyProviderFormValues).providerName).toBe('validation.required');
    expect(validateProviderForm({ ...emptyProviderFormValues, providerName: '  ' }).providerName).toBe(
      'validation.required',
    );
  });

  it('validates the contact phone but allows blanks', () => {
    const base = { ...emptyProviderFormValues, providerName: 'Dive Club' };
    expect(validateProviderForm({ ...base, contactPhone: '' })).toEqual({});
    expect(validateProviderForm({ ...base, contactPhone: '+201001234567' })).toEqual({});
    expect(validateProviderForm({ ...base, contactPhone: '123' }).contactPhone).toBe('validation.phoneFormat');
  });

  it('round-trips a stored provider and stamps the edit time', () => {
    const stored = { _id: 'p1', providerName: 'Dive Club', contactPerson: 'Sam', contactPhone: '+20100', createdAt: 'old' } as never;
    const values = providerToFormValues(stored);
    expect(values.providerName).toBe('Dive Club');
    expect(values.contactPerson).toBe('Sam');

    const provider = formValuesToProvider({ ...emptyProviderFormValues, providerName: ' Dive Club ' }, stored);
    expect(provider.providerName).toBe('Dive Club');
    expect(provider.updatedAt).toBeTruthy();
    expect(provider.contactPerson).toBeUndefined();
  });
});
