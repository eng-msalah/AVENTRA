// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import {
  airlineToFormValues,
  emptyAirlineFormValues,
  formValuesToAirline,
  validateAirlineForm,
} from '@/shared/utils/validation';

describe('airline validation', () => {
  it('requires the airline name', () => {
    expect(validateAirlineForm({ ...emptyAirlineFormValues, airlineName: 'EgyptAir' })).toEqual({});
    expect(validateAirlineForm(emptyAirlineFormValues).airlineName).toBe('validation.required');
    expect(validateAirlineForm({ ...emptyAirlineFormValues, airlineName: '   ' }).airlineName).toBe(
      'validation.required',
    );
  });

  it('validates the contact phone but allows blanks', () => {
    const base = { ...emptyAirlineFormValues, airlineName: 'EgyptAir' };
    expect(validateAirlineForm({ ...base, contactPhone: '' })).toEqual({});
    expect(validateAirlineForm({ ...base, contactPhone: '+201001234567' })).toEqual({});
    expect(validateAirlineForm({ ...base, contactPhone: 'abc' }).contactPhone).toBe('validation.phoneFormat');
  });

  it('round-trips a stored airline and stamps the edit time', () => {
    const stored = { _id: 'a1', airlineName: 'EgyptAir', contactPerson: 'Ops', archived: false, createdAt: 'old' } as never;
    const values = airlineToFormValues(stored);
    expect(values.airlineName).toBe('EgyptAir');
    expect(values.contactPerson).toBe('Ops');

    const airline = formValuesToAirline({ ...emptyAirlineFormValues, airlineName: ' EgyptAir ' }, stored);
    expect(airline.airlineName).toBe('EgyptAir');
    expect(airline.updatedAt).toBeTruthy();
  });
});
