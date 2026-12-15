import test from 'node:test';
import assert from 'node:assert/strict';
import Booking from '../models/Booking.js';
import { moneyFieldErrors } from '../../finance/services/moneyValidation.js';

/**
 * FIN-001 unit tests: the schema-level monetary guards and the shared zod
 * validation layer both reject negatives / NaN / non-numbers and accept valid
 * (including omitted/null) values.
 */

test('schema rejects a negative totalAmount on validation', () => {
  const err = new Booking({ clientName: 'C', hotelName: 'H', totalAmount: -1 }).validateSync();
  assert.ok(err, 'expected a validation error');
  assert.ok(err.errors.totalAmount, 'expected a totalAmount error');
});

test('schema rejects negative hotelCost and amountPaid', () => {
  const err = new Booking({ clientName: 'C', hotelName: 'H', hotelCost: -0.01, amountPaid: -100 }).validateSync();
  assert.ok(err);
  assert.ok(err.errors.hotelCost);
  assert.ok(err.errors.amountPaid);
});

test('schema rejects NaN', () => {
  const err = new Booking({ clientName: 'C', hotelName: 'H', totalAmount: NaN }).validateSync();
  assert.ok(err);
  assert.ok(err.errors.totalAmount);
});

test('schema accepts zero, positive and omitted amounts', () => {
  assert.equal(new Booking({ clientName: 'C', hotelName: 'H', totalAmount: 0, hotelCost: 10, amountPaid: 5 }).validateSync(), undefined);
  assert.equal(new Booking({ clientName: 'C', hotelName: 'H' }).validateSync(), undefined);
  assert.equal(new Booking({ clientName: 'C', hotelName: 'H', amountPaid: null }).validateSync(), undefined);
});

test('moneyFieldErrors rejects negatives, NaN and non-numbers', () => {
  assert.deepEqual(moneyFieldErrors({ totalAmount: -1 })?.map((e) => e.field), ['totalAmount']);
  assert.ok(moneyFieldErrors({ hotelCost: NaN }), 'NaN must be rejected');
  assert.ok(moneyFieldErrors({ amountPaid: 'abc' }), 'non-numeric string must be rejected');
  assert.ok(moneyFieldErrors({ totalAmount: true }), 'boolean must be rejected');
  assert.ok(moneyFieldErrors({ hotelCost: {} }), 'object must be rejected');
  assert.ok(moneyFieldErrors({ amountPaid: [1] }), 'array must be rejected');
});

test('moneyFieldErrors coerces numeric strings and tolerates absent/null values', () => {
  assert.equal(moneyFieldErrors({ totalAmount: '100', hotelCost: 0, amountPaid: '12.5' }), null);
  assert.equal(moneyFieldErrors({}), null);
  assert.equal(moneyFieldErrors({ totalAmount: null, hotelCost: undefined }), null);
  assert.equal(moneyFieldErrors(null), null);
});
