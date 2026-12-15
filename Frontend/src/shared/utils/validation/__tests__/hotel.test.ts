// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import {
  emptyHotelFormValues,
  emptyHotelRoomTypeFormValues,
  formValuesToHotel,
  hotelToFormValues,
  validateHotelForm,
} from '@/shared/utils/validation';
import type { HotelFormValues } from '@/shared/utils/validation';

const base = (): HotelFormValues => ({ ...emptyHotelFormValues(), hotelName: 'Hilton' });

describe('hotel validation', () => {
  it('requires the hotel name', () => {
    expect(validateHotelForm(base())).toEqual({});
    expect(validateHotelForm(emptyHotelFormValues()).hotelName).toBe('validation.required');
    expect(validateHotelForm({ ...emptyHotelFormValues(), hotelName: '   ' }).hotelName).toBe(
      'validation.required',
    );
  });

  it('validates the phone but allows blanks', () => {
    expect(validateHotelForm({ ...base(), phone: '' })).toEqual({});
    expect(validateHotelForm({ ...base(), phone: '123' }).phone).toBe('validation.phoneFormat');
    expect(validateHotelForm({ ...base(), phone: '+201001234567' })).toEqual({});
  });

  it('requires a cost once a room type is named', () => {
    const withName: HotelFormValues = {
      ...base(),
      roomTypes: [{ ...emptyHotelRoomTypeFormValues(), name: 'Std', cost: '' }],
    };
    expect(validateHotelForm(withName).roomType_0).toBe('validation.costRequired');

    const priced: HotelFormValues = {
      ...base(),
      roomTypes: [{ ...emptyHotelRoomTypeFormValues(), name: 'Std', cost: '50' }],
    };
    expect(validateHotelForm(priced)).toEqual({});
  });

  it('rejects inverted price periods', () => {
    const inverted: HotelFormValues = {
      ...base(),
      roomTypes: [{
        ...emptyHotelRoomTypeFormValues(),
        name: 'Std',
        cost: '50',
        pricePeriods: [{ id: 'p1', startDate: '2024-02-01', endDate: '2024-01-01', cost: '10', costCurrency: 'EGP' }],
      }],
    };
    expect(validateHotelForm(inverted).roomType_0).toBe('validation.dateRangeInvalid');
  });

  it('validates contact emails', () => {
    const bad: HotelFormValues = { ...base(), emails: [{ label: 'L', address: 'not-an-email' }] };
    expect(validateHotelForm(bad).email_0).toBe('validation.emailFormat');
    const good: HotelFormValues = { ...base(), emails: [{ label: 'L', address: 'a@b.c' }] };
    expect(validateHotelForm(good)).toEqual({});
  });

  it('requires a non-negative markup value when markup is enabled', () => {
    expect(validateHotelForm({ ...base(), markupEnabled: true, markupValue: '' }).markupValue).toBe(
      'validation.positiveNumber',
    );
    expect(validateHotelForm({ ...base(), markupEnabled: true, markupValue: '-1' }).markupValue).toBe(
      'validation.positiveNumber',
    );
    expect(validateHotelForm({ ...base(), markupEnabled: true, markupValue: '12.5' })).toEqual({});
    expect(validateHotelForm({ ...base(), markupEnabled: false, markupValue: '' })).toEqual({});
  });

  it('round-trips a hotel, preserving markup and room-type details', () => {
    const stored = {
      _id: 'h1',
      hotelName: 'Hilton',
      city: 'Hurghada',
      roomTypes: [{
        id: 'rt1',
        name: 'Std',
        cost: 50,
        costCurrency: 'EGP',
        pricingBasis: 'person',
        maxOccupancy: 3,
        pricePeriods: [{ id: 'p1', startDate: '2024-01-01', endDate: '2024-02-01', cost: 60, costCurrency: 'EGP' }],
      }],
      emails: [{ label: 'L', address: 'a@b.c' }],
      markupOverride: { mode: 'fixed', value: 25 },
      photos: [{ id: 'ph1', url: 'u', caption: 'c' }],
      createdAt: 'x',
    } as never;

    const values = hotelToFormValues(stored);
    expect(values.roomTypes[0].pricingBasis).toBe('person');
    expect(values.roomTypes[0].maxOccupancy).toBe('3');
    expect(values.markupEnabled).toBe(true);
    expect(values.markupValue).toBe('25');

    const hotel = formValuesToHotel(values, stored);
    expect(hotel.markupOverride).toEqual({ mode: 'fixed', value: 25 });
    expect(hotel.roomTypes).toHaveLength(1);
    expect(hotel.photos).toHaveLength(1);
    expect(hotel.updatedAt).toBeTruthy();
  });

  it('emits a fresh id for a brand-new room type', () => {
    const roomType = emptyHotelRoomTypeFormValues();
    expect(roomType.id).toMatch(/^[0-9a-f]{24}$/);
    expect(roomType.pricingBasis).toBe('night');
    expect(roomType.costCurrency).toBe('EGP');
  });
});
