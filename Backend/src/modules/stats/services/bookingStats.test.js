import assert from 'node:assert/strict';
import test from 'node:test';
import { buildBookingStats } from './bookingStats.js';

test('buildBookingStats keeps status, currency totals and endpoint-specific recent fields', () => {
  const bookings = [
    {
      _id: 'paid',
      bookingNumber: 'B-1',
      clientName: 'A',
      hotelName: 'H',
      totalAmount: 100,
      totalCurrency: 'USD',
      amountPaid: 100,
      createdAt: '2026-03-03T00:00:00.000Z',
    },
    {
      _id: 'partial',
      bookingNumber: 'B-2',
      clientName: 'B',
      hotelName: 'H',
      totalAmount: 80,
      totalCurrency: 'USD',
      amountPaid: 30,
      createdAt: '2026-03-02T00:00:00.000Z',
    },
    {
      _id: 'unpaid',
      bookingNumber: 'B-3',
      totalAmount: 25,
      totalCurrency: 'EUR',
      amountPaid: 0,
      createdAt: '2026-03-01T00:00:00.000Z',
    },
  ];

  const result = buildBookingStats(bookings, 'monthly', ['bookingNumber', 'hotelName']);

  assert.equal(result.total, 3);
  assert.deepEqual(result.byStatus, { paid: 1, partial: 1, unpaid: 1 });
  assert.deepEqual(result.revenueByCurrency, { USD: 180, EUR: 25 });
  assert.deepEqual(result.paidByCurrency, { USD: 130, EUR: 0 });
  assert.deepEqual(result.recentBookings[0], {
    _id: 'paid',
    bookingNumber: 'B-1',
    hotelName: 'H',
    status: 'paid',
    createdAt: '2026-03-03T00:00:00.000Z',
  });
  assert.ok(result.overTime.every((bucket) => Number.isInteger(bucket.count)));
});

test('buildBookingStats ignores malformed dates when assigning time buckets', () => {
  const result = buildBookingStats(
    [{ _id: 'invalid-date', totalAmount: 10, amountPaid: 0, createdAt: 'not-a-date' }],
    'yearly',
    [],
  );

  assert.equal(result.total, 1);
  assert.equal(result.overTime.reduce((sum, bucket) => sum + bucket.count, 0), 0);
});
