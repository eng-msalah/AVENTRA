import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { valueEquals, recordEquals } from './stateConflict.js';

/**
 * BOOKING-002 unit tests for the per-record comparison primitives. The
 * end-to-end classification is covered by routes/booking002.concurrency.test.js.
 */

const oid = (hex) => new mongoose.Types.ObjectId(hex);
const HEX = '64b000000000000000000000';

test('valueEquals: ObjectId equals its hex string form', () => {
  assert.equal(valueEquals(oid(HEX), HEX), true);
  assert.equal(valueEquals(HEX, oid(HEX)), true);
  assert.equal(valueEquals(oid(HEX), '64b000000000000000000001'), false);
});

test('valueEquals: Date equals its ISO string form', () => {
  const d = new Date('2026-01-02T03:04:05.000Z');
  assert.equal(valueEquals(d, '2026-01-02T03:04:05.000Z'), true);
});

test('valueEquals: missing key and explicit null are equivalent', () => {
  assert.equal(valueEquals(undefined, null), true);
  assert.equal(valueEquals({ a: 1 }, { a: 1, b: null }), true);
  assert.equal(valueEquals({ a: 1 }, { a: 1, b: 2 }), false);
});

test('valueEquals: arrays are order-sensitive and length-checked', () => {
  assert.equal(valueEquals([1, 2, 3], [1, 2, 3]), true);
  assert.equal(valueEquals([1, 2], [2, 1]), false);
  assert.equal(valueEquals([1], [1, 2]), false);
});

test('valueEquals: primitives compare strictly', () => {
  assert.equal(valueEquals(1, 1), true);
  assert.equal(valueEquals('1', 1), false);
  assert.equal(valueEquals('a', 'a'), true);
});

test('recordEquals: ignores _id and updatedAt (server-owned version)', () => {
  const incoming = { _id: 'x', updatedAt: 'client-clock', clientName: 'A', n: 1 };
  const stored = { _id: oid(HEX), updatedAt: '2026-01-01T00:00:00.000Z', clientName: 'A', n: 1 };
  assert.equal(recordEquals(incoming, stored), true);
});

test('recordEquals: ignores stored-only keys ($set would leave them intact)', () => {
  const incoming = { clientName: 'A' };
  const stored = { clientName: 'A', companyId: oid(HEX), passwordHash: 'secret', createdAt: 't' };
  assert.equal(recordEquals(incoming, stored), true);
});

test('recordEquals: a changed field is detected', () => {
  assert.equal(recordEquals({ clientName: 'A' }, { clientName: 'B' }), false);
});

test('recordEquals: nested null default does not look like a change', () => {
  const incoming = { complimentaryPickup: { driverName: 'X' } };
  const stored = { complimentaryPickup: { driverName: 'X', carId: null, transferId: null } };
  assert.equal(recordEquals(incoming, stored), true);
});

test('recordEquals: nested change is detected', () => {
  const incoming = { complimentaryPickup: { driverName: 'X' } };
  const stored = { complimentaryPickup: { driverName: 'Y' } };
  assert.equal(recordEquals(incoming, stored), false);
});
