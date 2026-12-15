import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRecordCreatedNotification } from './recordCreatedNotification.js';

test('each supported operational record produces one stable, tenant-scoped notification payload', () => {
  const companyId = '507f1f77bcf86cd799439011';
  const recordId = '507f191e810c19729de860ea';
  const recipientId = '507f1f77bcf86cd799439012';
  const cases = [
    ['bookings', 'booking_created', { bookingNumber: 'B-1', checkIn: '2026-12-20' }],
    ['transfers', 'transfer_created', { transferNumber: 'T-1', date: '2026-12-20', timeFrom: '09:30' }],
    ['excursions', 'excursion_created', { excursionNumber: 'E-1', tripDate: '2026-12-20', tripTime: '10:00' }],
    ['flights', 'flight_created', { flightNumber: 'F-1', departureDate: '2026-12-20', departureTime: '12:00' }],
  ];

  for (const [recordType, type, fields] of cases) {
    const notification = buildRecordCreatedNotification(recordType, {
      _id: recordId,
      companyId,
      clientName: 'Test Client',
      from: 'Cairo',
      to: 'Aswan',
      ...fields,
    }, recipientId);

    assert.equal(notification.companyId, companyId);
    assert.equal(notification.userId, recipientId);
    assert.equal(notification.type, type);
    assert.equal(notification.recordType, recordType);
    assert.equal(String(notification.recordId), recordId);
    assert.match(notification.body, /Test Client/);
    assert.match(notification.body, /Cairo → Aswan/);
    assert.equal(notification.read, false);
  }
});
