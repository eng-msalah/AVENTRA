// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import {
  bookingToFormValues,
  emptyFormValues,
  formValuesToBooking,
  validateForm,
} from '@/shared/utils/validation';
import type { BookingFormValues } from '@/shared/utils/validation';

const valid = (over: Partial<BookingFormValues> = {}): BookingFormValues => ({
  ...emptyFormValues,
  clientName: 'Ada',
  hotelName: 'Hilton',
  bookedBy: 'Employee 1',
  checkIn: '2024-01-01',
  checkOut: '2024-01-05',
  guests: '2',
  rooms: '1',
  totalAmount: '100',
  hotelCost: '60',
  amountPaid: '40',
  ...over,
});

describe('booking defaults', () => {
  it('starts a new booking in the canonical empty state', () => {
    expect(emptyFormValues.stayStatus).toBe('Scheduled');
    expect(emptyFormValues.profitSplitMode).toBe('single');
    expect(emptyFormValues.numberOfChildren).toBe('0');
    expect(emptyFormValues.childrenAges).toEqual([]);
    expect(emptyFormValues.totalCurrency).toBe('EGP');
    expect(emptyFormValues.hotelCostCurrency).toBe('EGP');
    expect(emptyFormValues.pickupEnabled).toBe(false);
    expect(emptyFormValues.employee1ProfitShare).toBe('100');
    expect(emptyFormValues.employee2ProfitShare).toBe('0');
  });
});

describe('validateForm', () => {
  it('accepts a complete, coherent booking', () => {
    expect(validateForm(valid())).toEqual({});
  });

  it('requires the client, hotel and employee', () => {
    expect(validateForm(valid({ clientName: '' })).clientName).toBe('validation.required');
    expect(validateForm(valid({ hotelName: '   ' })).hotelName).toBe('validation.required');
    expect(validateForm(valid({ bookedBy: '' })).bookedBy).toBe('validation.required');
  });

  it('requires the stay dates and enforces check-out after check-in', () => {
    expect(validateForm(valid({ checkIn: '' })).checkIn).toBe('validation.required');
    expect(validateForm(valid({ checkOut: '' })).checkOut).toBe('validation.required');
    expect(validateForm(valid({ checkOut: '2024-01-01' })).checkOut).toBe(
      'validation.checkOutAfterCheckIn',
    );
    expect(validateForm(valid({ checkIn: '2024-01-05', checkOut: '2024-01-01' })).checkOut).toBe(
      'validation.checkOutAfterCheckIn',
    );
  });

  it('requires at least one guest and one whole room', () => {
    expect(validateForm(valid({ guests: '' })).guests).toBe('validation.required');
    expect(validateForm(valid({ guests: 'abc' })).guests).toBe('validation.required');
    expect(validateForm(valid({ guests: '0' })).guests).toBe('validation.minOne');
    expect(validateForm(valid({ guests: '2.5' })).guests).toBe('validation.minOne');
    expect(validateForm(valid({ rooms: '' })).rooms).toBe('validation.required');
    expect(validateForm(valid({ rooms: '0' })).rooms).toBe('validation.minOne');
  });

  it('checks the child count and every child age', () => {
    expect(validateForm(valid({ numberOfChildren: '-1' })).numberOfChildren).toBe(
      'validation.positiveNumber',
    );
    expect(validateForm(valid({ numberOfChildren: '1', childrenAges: [] })).childrenAges).toBe(
      'validation.childrenAgesMismatch',
    );
    expect(validateForm(valid({ numberOfChildren: '2', childrenAges: ['5'] })).childrenAges).toBe(
      'validation.childrenAgesMismatch',
    );
    expect(validateForm(valid({ numberOfChildren: '1', childrenAges: ['x'] })).childrenAges).toBe(
      'validation.ageInvalid',
    );
    expect(validateForm(valid({ numberOfChildren: '1', childrenAges: ['18'] })).childrenAges).toBe(
      'validation.ageInvalid',
    );
    expect(validateForm(valid({ numberOfChildren: '2', childrenAges: ['4', '9'] }))).toEqual({});
  });

  it('requires a car and pickup details when a complimentary pickup is enabled', () => {
    const base = { pickupEnabled: true } as const;
    expect(validateForm(valid({ ...base })).pickupCarId).toBe('validation.selectCar');
    expect(validateForm(valid({ ...base, pickupCarId: 'c1' })).pickupFrom).toBe('validation.required');
    expect(
      validateForm(valid({ ...base, pickupCarId: 'c1', pickupFrom: 'A', pickupTo: 'B' })).pickupTime,
    ).toBe('validation.required');
    expect(
      validateForm(valid({ ...base, pickupCarId: 'c1', pickupFrom: 'A', pickupTo: 'B', pickupTime: '10:00', pickupInternalCost: '0' }))
        .pickupInternalCost,
    ).toBe('validation.positiveNumber');
    expect(
      validateForm(valid({ ...base, pickupCarId: 'c1', pickupFrom: 'A', pickupTo: 'B', pickupTime: '10:00', pickupInternalCost: '25' })),
    ).toEqual({});
  });

  it('requires a positive total and hotel cost, and bounds the amount paid', () => {
    expect(validateForm(valid({ totalAmount: '' })).totalAmount).toBe('validation.required');
    expect(validateForm(valid({ totalAmount: '-5' })).totalAmount).toBe('validation.positiveNumber');
    expect(validateForm(valid({ totalAmount: '0' })).totalAmount).toBe('validation.positiveNumber');
    expect(validateForm(valid({ hotelCost: '-1' })).hotelCost).toBe('validation.positiveNumber');
    expect(validateForm(valid({ amountPaid: '-1' })).amountPaid).toBe('validation.positiveNumber');
    expect(validateForm(valid({ amountPaid: '101' })).amountPaid).toBe('validation.paidExceedsTotal');
    expect(validateForm(valid({ amountPaid: '' }))).toEqual({});
  });

  it('enforces the profit-split contract', () => {
    expect(validateForm(valid({ profitSplitMode: 'equal' })).secondEmployee).toBe(
      'validation.secondEmployeeRequired',
    );
    const manual = valid({ profitSplitMode: 'manual', secondEmployee: 'E2', employee1ProfitShare: '40', employee2ProfitShare: '40' });
    expect(validateForm(manual).splitSum).toBe('validation.splitSum');
    expect(validateForm(valid({ profitSplitMode: 'manual', secondEmployee: 'E2', employee1ProfitShare: '40', employee2ProfitShare: '60' }))).toEqual({});
  });
});

describe('bookingToFormValues', () => {
  it('maps a stored booking, including a complimentary pickup', () => {
    const values = bookingToFormValues({
      _id: 'b1',
      clientName: 'Ada',
      hotelName: 'Hilton',
      guests: 2,
      rooms: 1,
      numberOfChildren: 2,
      childrenAges: [4, 9],
      checkIn: '2024-01-01',
      checkOut: '2024-01-05',
      totalAmount: 100,
      totalCurrency: 'EGP',
      hotelCost: 60,
      hotelCostCurrency: 'EGP',
      amountPaid: 40,
      bookedBy: 'Employee 1',
      stayStatus: 'Checked In',
      complimentaryPickup: {
        carId: 'c1',
        from: 'A',
        to: 'B',
        date: '2024-01-01',
        time: '10:00',
        internalCost: 25,
        currency: 'EGP',
      },
      createdAt: 'x',
    } as never);
    expect(values.clientName).toBe('Ada');
    expect(values.guests).toBe('2');
    expect(values.childrenAges).toEqual(['4', '9']);
    expect(values.pickupEnabled).toBe(true);
    expect(values.pickupCarId).toBe('c1');
    expect(values.pickupInternalCost).toBe('25');
    expect(values.stayStatus).toBe('Checked In');
    expect(values.profitSplitMode).toBe('single');
  });

  it('falls back to a single split when no second employee exists', () => {
    const values = bookingToFormValues({
      _id: 'b2',
      clientName: 'Ada',
      hotelName: 'Hilton',
      guests: 2,
      rooms: 1,
      checkIn: '2024-01-01',
      checkOut: '2024-01-05',
      totalAmount: 100,
      totalCurrency: 'EGP',
      hotelCost: 60,
      hotelCostCurrency: 'EGP',
      amountPaid: 40,
      bookedBy: 'Employee 1',
      profitSplitMode: 'manual',
      employee1ProfitShare: 40,
      employee2ProfitShare: 60,
      createdAt: 'x',
    } as never);
    expect(values.profitSplitMode).toBe('single');
    expect(values.secondEmployee).toBe('');
    expect(values.employee1ProfitShare).toBe('40');
    expect(values.employee2ProfitShare).toBe('60');
  });

  it('keeps the stored split when a second employee is present', () => {
    const values = bookingToFormValues({
      _id: 'b3',
      clientName: 'Ada',
      hotelName: 'Hilton',
      guests: 2,
      rooms: 1,
      checkIn: '2024-01-01',
      checkOut: '2024-01-05',
      totalAmount: 100,
      totalCurrency: 'EGP',
      hotelCost: 60,
      hotelCostCurrency: 'EGP',
      amountPaid: 40,
      bookedBy: 'Employee 1',
      secondEmployee: 'Employee 2',
      profitSplitMode: 'manual',
      employee1ProfitShare: 40,
      employee2ProfitShare: 60,
      createdAt: 'x',
    } as never);
    expect(values.profitSplitMode).toBe('manual');
    expect(values.secondEmployee).toBe('Employee 2');
    expect(values.employee1ProfitShare).toBe('40');
    expect(values.employee2ProfitShare).toBe('60');
  });
});

describe('formValuesToBooking', () => {
  it('trims text, derives a clientId and serialises numbers', () => {
    const booking = formValuesToBooking(valid(), undefined, '+20100');
    expect(booking.clientName).toBe('Ada');
    expect(booking.guests).toBe(2);
    expect(booking.rooms).toBe(1);
    expect(booking.totalAmount).toBe(100);
    expect(booking.hotelCost).toBe(60);
    expect(booking.amountPaid).toBe(40);
    expect(booking.clientPhone).toBe('+20100');
    expect(booking.clientId).toMatch(/^[0-9a-f]{24}$/);
    expect(booking.complimentaryPickup).toBeUndefined();
    expect(booking.createdAt).toBeTruthy();
  });

  it('emits a complimentary pickup only when car + time are present', () => {
    const withPickup = formValuesToBooking(
      valid({ pickupEnabled: true, pickupCarId: 'c1', pickupFrom: 'A', pickupTo: 'B', pickupTime: '10:00', pickupInternalCost: '25', pickupCurrency: 'EGP' }),
      undefined,
    );
    expect(withPickup.complimentaryPickup).toMatchObject({ carId: 'c1', internalCost: 25, currency: 'EGP' });

    const noCar = formValuesToBooking(valid({ pickupEnabled: true, pickupTime: '10:00' }), undefined);
    expect(noCar.complimentaryPickup).toBeUndefined();
  });

  it('clears the split on single mode and materialises equal/manual splits', () => {
    const single = formValuesToBooking(valid({ secondEmployee: 'E2', profitSplitMode: 'single' }), undefined);
    expect(single.secondEmployee).toBeUndefined();
    expect(single.employee1ProfitShare).toBe(100);

    const equal = formValuesToBooking(valid({ secondEmployee: 'E2', profitSplitMode: 'equal' }), undefined);
    expect(equal.profitSplitMode).toBe('equal');
    expect(equal.employee1ProfitShare).toBe(50);
    expect(equal.employee2ProfitShare).toBe(50);

    const manual = formValuesToBooking(
      valid({ secondEmployee: 'E2', profitSplitMode: 'manual', employee1ProfitShare: '40', employee2ProfitShare: '60' }),
      undefined,
    );
    expect(manual.employee1ProfitShare).toBe(40);
    expect(manual.employee2ProfitShare).toBe(60);
  });

  it('keeps the cancellation reason only for cancelled stays', () => {
    const cancelled = formValuesToBooking(valid({ stayStatus: 'Cancelled', cancellationReason: 'client withdrew' }), undefined);
    expect(cancelled.cancellationReason).toBe('client withdrew');
    const scheduled = formValuesToBooking(valid({ stayStatus: 'Scheduled', cancellationReason: 'ignored' }), undefined);
    expect(scheduled.cancellationReason).toBeUndefined();
  });

  it('stamps updatedAt only when editing an existing booking', () => {
    const created = formValuesToBooking(valid(), undefined);
    expect(created.updatedAt).toBeUndefined();
    const edited = formValuesToBooking(valid(), { _id: 'b1', clientName: 'x', hotelName: 'y', createdAt: 'old' } as never);
    expect(edited.updatedAt).toBeTruthy();
  });
});
