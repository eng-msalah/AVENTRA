// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import {
  emptyTransferFormValues,
  formValuesToTransfer,
  transferToFormValues,
  validateTransferForm,
} from '@/shared/utils/validation';
import type { TransferFormValues } from '@/shared/utils/validation';

const valid = (over: Partial<TransferFormValues> = {}): TransferFormValues => ({
  ...emptyTransferFormValues,
  clientName: 'Ada',
  from: 'Hurghada Airport',
  to: 'Hilton',
  carId: 'c1',
  driverPhone: '+201001234567',
  date: '2024-01-01',
  timeFrom: '10:00',
  timeTo: '12:00',
  price: '100',
  paidAmount: '50',
  ...over,
});

describe('validateTransferForm', () => {
  it('accepts a complete transfer', () => {
    expect(validateTransferForm(valid())).toEqual({});
  });

  it('requires the client, route, car and schedule', () => {
    expect(validateTransferForm(valid({ clientName: '' })).clientName).toBe('validation.required');
    expect(validateTransferForm(valid({ from: '  ' })).from).toBe('validation.required');
    expect(validateTransferForm(valid({ to: '' })).to).toBe('validation.required');
    expect(validateTransferForm(valid({ carId: '' })).carId).toBe('validation.selectCar');
    expect(validateTransferForm(valid({ date: '' })).date).toBe('validation.required');
    expect(validateTransferForm(valid({ timeFrom: '' })).timeFrom).toBe('validation.required');
  });

  it('requires the drop-off time to be after the pick-up time', () => {
    expect(validateTransferForm(valid({ timeTo: '10:00' })).timeTo).toBe('validation.timeAfterFrom');
    expect(validateTransferForm(valid({ timeTo: '09:00' })).timeTo).toBe('validation.timeAfterFrom');
  });

  it('validates the driver phone format', () => {
    expect(validateTransferForm(valid({ driverPhone: '123' })).driverPhone).toBe('validation.phoneFormat');
    expect(validateTransferForm(valid({ driverPhone: '' }))).toEqual({});
  });

  it('requires a positive price for regular transfers but allows zero for pickups', () => {
    expect(validateTransferForm(valid({ price: '' })).price).toBe('validation.required');
    expect(validateTransferForm(valid({ price: 'abc' })).price).toBe('validation.required');
    expect(validateTransferForm(valid({ price: '0' })).price).toBe('validation.positiveNumber');
    expect(validateTransferForm(valid({ price: '-5' })).price).toBe('validation.positiveNumber');

    const pickup = { origin: 'complimentary_pickup', paidAmount: '0' } as never;
    expect(validateTransferForm(valid({ price: '0', paidAmount: '0' }), pickup)).toEqual({});
    const negativePickup = validateTransferForm(valid({ price: '-5', paidAmount: '0' }), pickup);
    expect(negativePickup.price).toBeUndefined();
  });

  it('bounds the paid amount by the price', () => {
    expect(validateTransferForm(valid({ paidAmount: '-1' })).paidAmount).toBe('validation.positiveNumber');
    expect(validateTransferForm(valid({ paidAmount: '101' })).paidAmount).toBe('validation.paidExceedsTotal');
    expect(validateTransferForm(valid({ paidAmount: '100' }))).toEqual({});
    expect(validateTransferForm(valid({ paidAmount: '' }))).toEqual({});
  });
});

describe('transfer converters', () => {
  it('round-trips a stored transfer', () => {
    const stored = {
      _id: 't1',
      clientName: 'Ada',
      from: 'A',
      to: 'B',
      carType: 'Minivan',
      carId: 'c1',
      serviceType: 'regular',
      date: '2024-01-01',
      timeFrom: '10:00',
      timeTo: '11:00',
      price: 100,
      currency: 'EGP',
      paidAmount: 20,
      createdAt: 'x',
    } as never;
    const values = transferToFormValues(stored);
    expect(values.price).toBe('100');
    expect(values.paidAmount).toBe('20');
    const back = formValuesToTransfer(values, stored, '+20100');
    expect(back.price).toBe(100);
    expect(back.paidAmount).toBe(20);
    expect(back.clientPhone).toBe('+20100');
    expect(back.clientId).toMatch(/^[0-9a-f]{24}$/);
  });

  it('keeps the internal revenue and origin only from the existing record', () => {
    const existing = { _id: 't2', origin: 'complimentary_pickup', internalRevenue: true } as never;
    const back = formValuesToTransfer(valid(), existing, '+20');
    expect(back.origin).toBe('complimentary_pickup');
    expect(back.internalRevenue).toBe(true);
    expect(formValuesToTransfer(valid(), undefined, '+20').origin).toBeUndefined();
  });
});
