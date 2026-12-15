// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import {
  EMPTY_TRIP,
  emptyExcursionFormValues,
  excursionToFormValues,
  formValuesToExcursion,
  validateExcursionForm,
} from '@/shared/utils/validation';
import type { ExcursionFormValues } from '@/shared/utils/validation';

const valid = (over: Partial<ExcursionFormValues> = {}): ExcursionFormValues => ({
  ...emptyExcursionFormValues,
  clientName: 'Ada',
  providerId: 'p1',
  bookedBy: 'Employee 1',
  trips: [{ tripType: 'City tour', tripDate: '2024-01-02', tripTime: '09:00' }],
  guests: '2',
  clientPrice: '150',
  providerCost: '80',
  amountPaid: '50',
  ...over,
});

describe('excursion defaults', () => {
  it('starts with one empty trip and a single split', () => {
    expect(EMPTY_TRIP).toEqual({ tripType: '', tripDate: '', tripTime: '' });
    expect(emptyExcursionFormValues.trips).toHaveLength(1);
    expect(emptyExcursionFormValues.trips[0]).toEqual(EMPTY_TRIP);
    expect(emptyExcursionFormValues.profitSplitMode).toBe('single');
    expect(emptyExcursionFormValues.clientCurrency).toBe('EGP');
    expect(emptyExcursionFormValues.providerCostCurrency).toBe('EGP');
  });
});

describe('validateExcursionForm', () => {
  it('accepts a complete excursion', () => {
    expect(validateExcursionForm(valid())).toEqual({});
  });

  it('requires the client, provider and employee', () => {
    expect(validateExcursionForm(valid({ clientName: '' })).clientName).toBe('validation.required');
    expect(validateExcursionForm(valid({ providerId: '' })).providerId).toBe('validation.selectProvider');
    expect(validateExcursionForm(valid({ bookedBy: '' })).bookedBy).toBe('validation.required');
  });

  it('requires every itinerary stop to be complete', () => {
    const empty: ExcursionFormValues = { ...valid(), trips: [EMPTY_TRIP] };
    const errors = validateExcursionForm(empty);
    expect(errors['trips.0.tripType']).toBe('validation.required');
    expect(errors['trips.0.tripDate']).toBe('validation.required');
    expect(errors['trips.0.tripTime']).toBe('validation.required');

    const secondBad: ExcursionFormValues = {
      ...valid(),
      trips: [
        { tripType: 'A', tripDate: '2024-01-02', tripTime: '09:00' },
        { tripType: '', tripDate: '2024-01-03', tripTime: '10:00' },
      ],
    };
    expect(validateExcursionForm(secondBad)['trips.1.tripType']).toBe('validation.required');
  });

  it('requires at least one whole guest', () => {
    expect(validateExcursionForm(valid({ guests: '' })).guests).toBe('validation.required');
    expect(validateExcursionForm(valid({ guests: 'abc' })).guests).toBe('validation.required');
    expect(validateExcursionForm(valid({ guests: '0' })).guests).toBe('validation.minOne');
    expect(validateExcursionForm(valid({ guests: '2.5' })).guests).toBe('validation.minOne');
  });

  it('requires positive client price and provider cost', () => {
    expect(validateExcursionForm(valid({ clientPrice: '0' })).clientPrice).toBe('validation.positiveNumber');
    expect(validateExcursionForm(valid({ providerCost: '-1' })).providerCost).toBe('validation.positiveNumber');
  });

  it('bounds the amount paid by the client price', () => {
    expect(validateExcursionForm(valid({ amountPaid: '-1' })).amountPaid).toBe('validation.positiveNumber');
    expect(validateExcursionForm(valid({ amountPaid: '151' })).amountPaid).toBe('validation.paidExceedsTotal');
    expect(validateExcursionForm(valid({ amountPaid: '' }))).toEqual({});
  });

  it('enforces the profit-split contract', () => {
    expect(validateExcursionForm(valid({ profitSplitMode: 'equal' })).secondEmployee).toBe(
      'validation.secondEmployeeRequired',
    );
    expect(validateExcursionForm(valid({ profitSplitMode: 'manual', secondEmployee: 'E2', employee1ProfitShare: '40', employee2ProfitShare: '40' })).splitSum).toBe(
      'validation.splitSum',
    );
    expect(
      validateExcursionForm(valid({ profitSplitMode: 'manual', secondEmployee: 'E2', employee1ProfitShare: '40', employee2ProfitShare: '60' })),
    ).toEqual({});
  });
});

describe('excursion converters', () => {
  it('round-trips a stored excursion and materialises its trips', () => {
    const stored = {
      _id: 'e1',
      clientName: 'Ada',
      providerId: 'p1',
      guests: 2,
      clientPrice: 150,
      clientCurrency: 'EGP',
      providerCost: 80,
      providerCostCurrency: 'EGP',
      amountPaid: 50,
      bookedBy: 'E',
      hotelName: 'Hilton',
      roomNumber: '12',
      trips: [{ tripType: 'A', tripDate: '2024-01-02', tripTime: '09:00' }],
      createdAt: 'x',
    } as never;
    const values = excursionToFormValues(stored);
    expect(values.trips).toHaveLength(1);
    expect(values.guests).toBe('2');
    expect(values.hotelName).toBe('Hilton');

    const excursion = formValuesToExcursion(values, stored, '+20100');
    expect(excursion.guests).toBe(2);
    expect(excursion.clientPrice).toBe(150);
    expect(excursion.trips).toHaveLength(1);
    expect(excursion.clientPhone).toBe('+20100');
    expect(excursion.updatedAt).toBeTruthy();
  });

  it('drops blank itinerary stops and keeps the first as the primary', () => {
    const values = valid({
      trips: [
        { tripType: 'A', tripDate: '2024-01-02', tripTime: '09:00' },
        { tripType: '', tripDate: '', tripTime: '' },
      ],
    });
    const excursion = formValuesToExcursion(values, undefined);
    expect(excursion.trips).toHaveLength(1);
    expect(excursion.tripType).toBe('A');
    expect(excursion.tripDate).toBe('2024-01-02');
  });

  it('clears the split when the second employee is missing', () => {
    const excursion = formValuesToExcursion(valid({ secondEmployee: '', profitSplitMode: 'manual' }), undefined);
    expect(excursion.secondEmployee).toBeUndefined();
    expect(excursion.profitSplitMode).toBe('single');
    expect(excursion.employee1ProfitShare).toBe(100);
  });
});
