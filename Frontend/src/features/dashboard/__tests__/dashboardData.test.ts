import { describe, expect, it } from 'vitest';
import type { Booking } from '@/shared/types';
import { buildDashboardSummary } from '../dashboardData';

const now = new Date(2026, 9, 5, 12);

function makeBooking(overrides: Partial<Booking> & Pick<Booking, '_id' | 'createdAt'>): Booking {
  return {
    clientName: 'Test Guest',
    hotelName: 'Test Hotel',
    guests: 2,
    rooms: 1,
    checkIn: '2026-10-01',
    checkOut: '2026-10-06',
    totalAmount: 0,
    totalCurrency: 'USD',
    hotelCost: 0,
    hotelCostCurrency: 'USD',
    amountPaid: 0,
    bookedBy: 'Test User',
    hotelPaymentDate: '',
    notes: '',
    ...overrides,
  } as Booking;
}

describe('buildDashboardSummary', () => {
  it('aggregates live-period bookings and converts totals into the agency currency', () => {
    const bookings = [
      makeBooking({
        _id: 'booking-usd',
        createdAt: '2026-10-04T10:00:00.000Z',
        bookingNumber: 'BK-100',
        bookingSource: 'Direct',
        totalAmount: 100,
        amountPaid: 60,
      }),
      makeBooking({
        _id: 'booking-egp',
        createdAt: '2026-09-18T10:00:00.000Z',
        bookingSource: 'Agency',
        hotelName: 'Second Hotel',
        checkIn: '2026-09-10',
        checkOut: '2026-09-15',
        totalAmount: 5000,
        totalCurrency: 'EGP',
        amountPaid: 0,
      }),
      makeBooking({ _id: 'archived', createdAt: '2026-10-03T10:00:00.000Z', totalAmount: 900, archived: true }),
      makeBooking({ _id: 'future', createdAt: '2026-10-06T10:00:00.000Z', totalAmount: 800 }),
    ];

    const summary = buildDashboardSummary(bookings, 'Monthly', 'USD', { USD: 1, EGP: 50 }, now);

    expect(summary.periodBookings.map((booking) => booking._id)).toEqual(['booking-usd', 'booking-egp']);
    expect(summary.totalRevenue).toBe(200);
    expect(summary.totalPaid).toBe(60);
    expect(summary.outstanding).toBe(140);
    expect(summary.payments).toEqual({ paid: 0, partial: 1, unpaid: 1 });
    expect(summary.activeStays).toBe(1);
    expect(summary.buckets.at(-1)).toMatchObject({ key: '2026-10', bookings: 1, revenue: 100 });
    expect(summary.channels.map(({ name }) => name).sort()).toEqual(['Agency', 'Direct']);
    expect(summary.properties[0]).toMatchObject({ name: 'Test Hotel', count: 1, rooms: 1 });
    expect(summary.hasUnconvertedCurrency).toBe(false);
  });

  it('keeps an unavailable converted total explicit instead of presenting a partial sum', () => {
    const summary = buildDashboardSummary(
      [makeBooking({ _id: 'missing-rate', createdAt: '2026-10-04T10:00:00.000Z', totalCurrency: 'EGP', totalAmount: 1000 })],
      'Daily',
      'USD',
      { USD: 1 },
      now,
    );

    expect(summary.totalRevenue).toBeNull();
    expect(summary.hasUnconvertedCurrency).toBe(true);
    expect(summary.periodBookings).toHaveLength(1);
  });

  it.each([
    ['Daily', 30],
    ['Weekly', 12],
    ['Monthly', 12],
    ['Annually', 5],
  ] as const)('creates %i real chart buckets for the %s view', (period, bucketCount) => {
    const booking = makeBooking({
      _id: `chart-${period}`,
      createdAt: '2026-10-04T10:00:00.000Z',
      totalAmount: 125,
      amountPaid: 100,
    });

    const summary = buildDashboardSummary([booking], period, 'USD', { USD: 1 }, now);

    expect(summary.buckets).toHaveLength(bucketCount);
    expect(summary.buckets.reduce((count, bucket) => count + bucket.bookings, 0)).toBe(1);
    expect(summary.buckets.reduce((revenue, bucket) => revenue + (bucket.revenue || 0), 0)).toBe(125);
  });
});
