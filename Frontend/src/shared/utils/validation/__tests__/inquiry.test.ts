// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import {
  emptyInquiryFormValues,
  formValuesToInquiry,
  inquiryToFormValues,
  validateInquiryForm,
} from '@/shared/utils/validation';
import type { InquiryFormValues } from '@/shared/utils/validation';

const valid = (over: Partial<InquiryFormValues> = {}): InquiryFormValues => ({
  ...emptyInquiryFormValues,
  clientName: 'Ada',
  inquiryType: 'hotel',
  manualHotel: true,
  hotelName: 'Hilton',
  roomTypeId: 'custom',
  roomType: 'Std',
  numberOfGuests: '2',
  numberOfRooms: '1',
  amountPaid: '30',
  status: 'lost',
  lostReason: 'price',
  ...over,
});

describe('inquiry defaults', () => {
  it('starts a new inquiry as a hotel lead', () => {
    expect(emptyInquiryFormValues.inquiryType).toBe('hotel');
    expect(emptyInquiryFormValues.status).toBe('new');
    expect(emptyInquiryFormValues.manualHotel).toBe(false);
  });
});

describe('validateInquiryForm', () => {
  it('accepts a complete hotel inquiry', () => {
    expect(validateInquiryForm(valid())).toEqual({});
  });

  it('requires the client', () => {
    expect(validateInquiryForm(valid({ clientName: '' })).clientName).toBe('validation.required');
    expect(validateInquiryForm(valid({ clientName: '  ' })).clientName).toBe('validation.required');
  });

  it('requires the hotel and room only when they are typed manually', () => {
    expect(validateInquiryForm(valid({ hotelName: '' })).hotelName).toBe('validation.required');
    expect(validateInquiryForm(valid({ roomType: '' })).roomType).toBe('validation.required');
    const picked: InquiryFormValues = { ...valid(), manualHotel: false, hotelId: 'h1', roomTypeId: 'rt1' };
    expect(validateInquiryForm(picked)).toEqual({});
  });

  it('rejects an inverted desired date range but allows a same-day range', () => {
    expect(
      validateInquiryForm(valid({ desiredCheckIn: '2024-01-05', desiredCheckOut: '2024-01-01' })).desiredCheckOut,
    ).toBe('validation.dateRangeInvalid');
    expect(
      validateInquiryForm(valid({ desiredCheckIn: '2024-01-05', desiredCheckOut: '2024-01-05' })),
    ).toEqual({});
    expect(
      validateInquiryForm(valid({ desiredCheckIn: '2024-01-01', desiredCheckOut: '2024-01-05' })),
    ).toEqual({});
  });

  it('requires a reason when the inquiry is lost', () => {
    expect(validateInquiryForm(valid({ status: 'lost', lostReason: '' })).lostReason).toBe('validation.required');
    expect(validateInquiryForm(valid({ status: 'new', lostReason: '' }))).toEqual({});
  });

  it('requires positive whole guests and rooms when supplied', () => {
    expect(validateInquiryForm(valid({ numberOfGuests: '0' })).numberOfGuests).toBe('validation.minOne');
    expect(validateInquiryForm(valid({ numberOfGuests: 'abc' })).numberOfGuests).toBe('validation.minOne');
    expect(validateInquiryForm(valid({ numberOfRooms: '0' })).numberOfRooms).toBe('validation.minOne');
    expect(validateInquiryForm(valid({ numberOfGuests: '', numberOfRooms: '' }))).toEqual({});
  });

  it('rejects a negative amount paid but allows blank', () => {
    expect(validateInquiryForm(valid({ amountPaid: '-1' })).amountPaid).toBe('validation.positiveNumber');
    expect(validateInquiryForm(valid({ amountPaid: '' }))).toEqual({});
  });
});

describe('inquiry converters', () => {
  it('round-trips a stored inquiry', () => {
    const stored = {
      _id: 'i1',
      clientName: 'Ada',
      inquiryType: 'hotel',
      hotelId: 'h1',
      hotelName: 'Hilton',
      roomTypeId: 'rt1',
      roomType: 'Std',
      desiredCheckIn: '2024-01-01',
      desiredCheckOut: '2024-01-05',
      numberOfGuests: 2,
      numberOfRooms: 1,
      amountPaid: 30,
      status: 'lost',
      lostReason: 'price',
      assignedTo: 'E',
      assignedToId: 'e1',
      createdAt: 'x',
    } as never;
    const values = inquiryToFormValues(stored);
    expect(values.numberOfGuests).toBe('2');
    expect(values.amountPaid).toBe('30');
    expect(values.manualHotel).toBe(false);

    const inquiry = formValuesToInquiry(values, stored, '+20100');
    expect(inquiry.numberOfGuests).toBe(2);
    expect(inquiry.amountPaid).toBe(30);
    expect(inquiry.lostReason).toBe('price');
    expect(inquiry.clientPhone).toBe('+20100');
    expect(inquiry.updatedAt).toBeTruthy();
  });

  it('keeps the room type only for custom rooms and the reason only for lost inquiries', () => {
    const custom = formValuesToInquiry(valid({ roomTypeId: 'custom', roomType: 'Std' }), undefined, '');
    expect(custom.roomType).toBe('Std');

    const picked = formValuesToInquiry(valid({ roomTypeId: 'rt1', roomType: 'Std' }), undefined, '');
    expect(picked.roomType).toBeUndefined();

    const lost = formValuesToInquiry(valid({ status: 'lost', lostReason: '  price  ' }), undefined, '');
    expect(lost.lostReason).toBe('price');

    const won = formValuesToInquiry(valid({ status: 'new', lostReason: 'ignored' }), undefined, '');
    expect(won.lostReason).toBeUndefined();
  });
});
