// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import {
  carToFormValues,
  costFormValuesToCost,
  costToFormValues,
  emptyCarFormValues,
  emptyCostFormValues,
  formValuesToCar,
  validateCarForm,
  validateCostForm,
} from '@/shared/utils/validation';

describe('car validation', () => {
  it('requires the car type', () => {
    expect(validateCarForm({ ...emptyCarFormValues, carType: 'Minivan' })).toEqual({});
    expect(validateCarForm(emptyCarFormValues).carType).toBe('validation.required');
    expect(validateCarForm({ ...emptyCarFormValues, carType: '   ' }).carType).toBe('validation.required');
  });

  it('validates the driver phone format but allows blanks', () => {
    expect(validateCarForm({ ...emptyCarFormValues, carType: 'Minivan', driverPhone: '' })).toEqual({});
    expect(validateCarForm({ ...emptyCarFormValues, carType: 'Minivan', driverPhone: '123' }).driverPhone).toBe(
      'validation.phoneFormat',
    );
  });

  it('keeps existing costs and stamps the edit time', () => {
    const existing = {
      _id: 'c1',
      carType: 'Minivan',
      operationalCosts: [{ id: 'o1', type: 'fuel', amount: 10, currency: 'EGP', date: '2024-01-01' }],
      createdAt: 'old',
    } as never;
    const car = formValuesToCar({ ...emptyCarFormValues, carType: 'Minivan' }, existing);
    expect(car.operationalCosts).toHaveLength(1);
    expect(car.updatedAt).toBeTruthy();
    expect(carToFormValues(existing as never).carType).toBe('Minivan');
  });
});

describe('operational cost validation', () => {
  it('starts from a fuel draft with a fresh id', () => {
    const cost = emptyCostFormValues('EGP', '2024-01-01');
    expect(cost.id).toMatch(/^[0-9a-f]{24}$/);
    expect(cost.type).toBe('fuel');
    expect(cost.currency).toBe('EGP');
    expect(cost.date).toBe('2024-01-01');
  });

  it('requires a positive amount', () => {
    const cost = emptyCostFormValues('EGP', '2024-01-01');
    expect(validateCostForm({ ...cost, amount: '' }).amount).toBe('validation.required');
    expect(validateCostForm({ ...cost, amount: 'abc' }).amount).toBe('validation.required');
    expect(validateCostForm({ ...cost, amount: '0' }).amount).toBe('validation.positiveNumber');
    expect(validateCostForm({ ...cost, amount: '-1' }).amount).toBe('validation.positiveNumber');
    expect(validateCostForm({ ...cost, amount: '25.5' })).toEqual({});
  });

  it('round-trips a cost through the form values', () => {
    const values = { id: 'x1', type: 'fuel', description: '  top-up  ', amount: '25.5', currency: 'EGP', date: '2024-01-01' } as never;
    const cost = costFormValuesToCost(values);
    expect(cost.description).toBe('top-up');
    expect(cost.amount).toBe(25.5);
    expect(costToFormValues(cost)).toEqual({
      id: 'x1',
      type: 'fuel',
      description: 'top-up',
      amount: '25.5',
      currency: 'EGP',
      date: '2024-01-01',
    });
  });
});
