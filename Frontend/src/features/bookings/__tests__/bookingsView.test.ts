import { describe, it, expect } from 'vitest';
import type { Booking, BookingTotals } from '@/shared/types';
import {
  EMPTY_FILTERS,
  PAGE_SIZE,
  STATUS_TABS,
  SORT_OPTIONS,
  STAY_LABELS,
  STAY_DOT_COLORS,
  nightsBetween,
  flagFromCode,
  paymentStatus,
  percentOf,
} from '../bookingsView';

function booking(patch: Partial<Booking> = {}): Booking {
  return {
    _id: 'b1',
    clientName: 'Ada',
    hotelName: 'H',
    guests: 2,
    rooms: 1,
    checkIn: '2026-01-01',
    checkOut: '2026-01-05',
    totalAmount: 100,
    totalCurrency: 'USD',
    hotelCost: 0,
    hotelCostCurrency: 'USD',
    amountPaid: 0,
    bookedBy: 'Sam',
    hotelPaymentDate: '2026-01-01',
    notes: '',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...patch,
  };
}

function totals(patch: Partial<BookingTotals> = {}): BookingTotals {
  return {
    remaining: 0,
    totalBase: 0,
    costBase: 0,
    pickupCostBase: 0,
    profitBase: 0,
    paidBase: 0,
    remainingBase: 0,
    ...patch,
  };
}

describe('bookingsView constants', () => {
  it('exposes a fully-empty filter default', () => {
    expect(EMPTY_FILTERS).toEqual({
      search: '',
      bookedBy: '',
      hotel: '',
      currency: '',
      bookingSource: '',
      stayStatus: '',
      mealPlan: '',
      dateFrom: '',
      dateTo: '',
    });
  });

  it('paginates 6 bookings per page', () => {
    expect(PAGE_SIZE).toBe(6);
  });

  it('lists the status tabs and sort options in the documented order', () => {
    expect(STATUS_TABS.map((t) => t.value)).toEqual(['all', 'paid', 'partial', 'unpaid']);
    expect(SORT_OPTIONS.map((o) => o.value)).toEqual(['latest', 'checkIn', 'totalBase', 'clientName']);
  });

  it('has a label and dot colour for every stay status', () => {
    const statuses = ['Scheduled', 'Checked In', 'Cancelled', 'No Show'] as const;
    for (const s of statuses) {
      expect(STAY_LABELS[s]).toMatch(/^stayStatus\./);
      expect(STAY_DOT_COLORS[s]).toMatch(/^var\(/);
    }
  });
});

describe('nightsBetween', () => {
  it('counts whole nights between two ISO dates', () => {
    expect(nightsBetween('2026-01-01', '2026-01-05')).toBe(4);
  });

  it('returns 0 for a same-day stay', () => {
    expect(nightsBetween('2026-03-10', '2026-03-10')).toBe(0);
  });

  it('clamps a reversed range to 0', () => {
    expect(nightsBetween('2026-01-05', '2026-01-01')).toBe(0);
  });
});

describe('flagFromCode', () => {
  it('maps a two-letter ISO code to its regional-indicator flag', () => {
    expect(flagFromCode('EG')).toBe('\u{1F1EA}\u{1F1EC}');
    expect(flagFromCode('us')).toBe('\u{1F1FA}\u{1F1F8}');
  });

  it('returns an empty string for anything that is not two letters', () => {
    expect(flagFromCode('')).toBe('');
    expect(flagFromCode('E')).toBe('');
    expect(flagFromCode('EGY')).toBe('');
    expect(flagFromCode('12')).toBe('');
  });
});

describe('paymentStatus', () => {
  it('is unpaid when nothing has been paid', () => {
    expect(paymentStatus(booking({ amountPaid: 0 }), totals({ remaining: 100 }))).toBe('unpaid');
  });

  it('is paid when the remaining balance is settled', () => {
    expect(paymentStatus(booking({ amountPaid: 100 }), totals({ remaining: 0 }))).toBe('paid');
  });

  it('is partial when some but not all has been paid', () => {
    expect(paymentStatus(booking({ amountPaid: 40 }), totals({ remaining: 60 }))).toBe('partial');
  });
});

describe('percentOf', () => {
  it('renders a whole-number percentage', () => {
    expect(percentOf(50, 100)).toBe('50');
    expect(percentOf(2, 3)).toBe('67');
  });

  it('is 0 when the total is effectively zero', () => {
    expect(percentOf(5, 0)).toBe('0');
  });
});
