import test from 'node:test';
import assert from 'node:assert/strict';

import { bookingErrors, bookingCreateSchema, bookingUpdateSchema } from './bookingValidation.js';

const fields = (issues) => (issues || []).map((i) => i.field).sort();

test('rejects non-object payloads (null, primitives, arrays)', () => {
  for (const bad of [null, undefined, 1, 'x', true, [], [1, 2]]) {
    const issues = bookingErrors(bad, { requireRequired: true });
    assert.ok(issues, `expected ${JSON.stringify(bad)} to be rejected`);
    assert.equal(issues[0].field, '(root)');
  }
});

test('CREATE requires clientName and hotelName as non-empty strings', () => {
  assert.deepEqual(fields(bookingErrors({}, { requireRequired: true })), ['clientName', 'hotelName']);
  assert.deepEqual(
    fields(bookingErrors({ clientName: '   ', hotelName: 'H' }, { requireRequired: true })),
    ['clientName'],
  );
  assert.equal(bookingErrors({ clientName: 'C', hotelName: 'H' }, { requireRequired: true }), null);
});

test('CREATE rejects non-string scalar names instead of coercing them', () => {
  assert.deepEqual(
    fields(bookingErrors({ clientName: 123, hotelName: 'H' }, { requireRequired: true })),
    ['clientName'],
  );
});

test('UPDATE allows omitted fields but still type-checks present ones', () => {
  assert.equal(bookingErrors({}), null);
  assert.equal(bookingErrors({ clientName: 'C' }), null);
  assert.deepEqual(fields(bookingErrors({ hotelName: 42 })), ['hotelName']);
});

test('numeric fields accept numbers and numeric strings, reject the rest', () => {
  assert.equal(bookingErrors({ guests: 2, rooms: '1', numberOfChildren: 0 }), null);
  assert.deepEqual(fields(bookingErrors({ guests: 'abc' })), ['guests']);
  assert.deepEqual(fields(bookingErrors({ rooms: true })), ['rooms']);
  assert.deepEqual(fields(bookingErrors({ numberOfChildren: {} })), ['numberOfChildren']);
});

test('childrenAges must be an array of numbers', () => {
  assert.equal(bookingErrors({ childrenAges: [1, '2', 3] }), null);
  assert.deepEqual(fields(bookingErrors({ childrenAges: 'x' })), ['childrenAges']);
  assert.deepEqual(fields(bookingErrors({ childrenAges: [1, 'x'] })), ['childrenAges.1']);
});

test('enum fields must be declared values', () => {
  assert.equal(bookingErrors({ stayStatus: 'Checked In' }), null);
  assert.equal(bookingErrors({ profitSplitMode: 'equal' }), null);
  assert.deepEqual(fields(bookingErrors({ stayStatus: 'Bogus' })), ['stayStatus']);
  assert.deepEqual(fields(bookingErrors({ profitSplitMode: 'bogus-mode' })), ['profitSplitMode']);
});

test('monetary fields keep FIN-001 rules', () => {
  assert.equal(bookingErrors({ totalAmount: '100', hotelCost: 0, amountPaid: 12.5 }), null);
  assert.deepEqual(fields(bookingErrors({ totalAmount: -5 })), ['totalAmount']);
  assert.deepEqual(fields(bookingErrors({ hotelCost: 'abc' })), ['hotelCost']);
});

test('unknown / offline pass-through fields are accepted', () => {
  const doc = {
    clientName: 'C',
    hotelName: 'H',
    mealPlan: 'Half Board',
    convertedInquiryId: 'inq-1',
    complimentaryPickup: { from: 'A', to: 'B' },
  };
  assert.equal(bookingErrors(doc, { requireRequired: true }), null);
});

test('exported schemas mirror the documented rules', () => {
  assert.equal(bookingCreateSchema.safeParse({ clientName: 'C', hotelName: 'H' }).success, true);
  assert.equal(bookingCreateSchema.safeParse({ clientName: 'C' }).success, false);
  assert.equal(bookingUpdateSchema.safeParse({}).success, true);
  assert.equal(bookingUpdateSchema.safeParse({ stayStatus: 'Scheduled' }).success, true);
});
