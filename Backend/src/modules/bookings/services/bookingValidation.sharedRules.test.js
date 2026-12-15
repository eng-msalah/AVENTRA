import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import {
  bookingErrors,
  PROFIT_SPLIT_MODE_VALUES,
  STAY_STATUS_VALUES,
} from './bookingValidation.js';
import { BOOKING_MONEY_FIELDS } from '../../finance/services/moneyValidation.js';
import {
  BOOKING_MONEY_FIELDS as SHARED_BOOKING_MONEY_FIELDS,
  PROFIT_SPLIT_MODE_VALUES as SHARED_PROFIT_SPLIT_MODE_VALUES,
  STAY_STATUS_VALUES as SHARED_STAY_STATUS_VALUES,
  isFiniteNumber,
  isNonNegativeMoney,
  isRequiredString,
} from '../../../../../shared/validation/booking-rules.js';

/**
 * FRONTEND-004 server↔shared parity.
 *
 * The web forms import the canonical booking rules from
 * `shared/validation/booking-rules.js`; the server keeps its Zod schemas (they
 * own the HTTP error shape). This test pins the SERVER to the SAME golden
 * fixture the shared rules use, so the two
 * runtimes reject the same payloads and cannot drift.
 *
 * The server production code is unchanged — this is a cross-check only.
 */

const golden = JSON.parse(
  readFileSync(
    fileURLToPath(new URL('../../../../../shared/validation/booking-rules.golden.json', import.meta.url)),
    'utf8',
  ),
);

/** Stand-in for the values JSON cannot hold. */
function decode(value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    if ('$nan' in value) return NaN;
    if ('$inf' in value) return Infinity;
    if ('$negInf' in value) return -Infinity;
    if ('$undefined' in value) return undefined;
  }
  return value;
}

test('server constants are exactly the shared booking-rule constants', () => {
  assert.deepEqual(STAY_STATUS_VALUES, SHARED_STAY_STATUS_VALUES);
  assert.deepEqual(PROFIT_SPLIT_MODE_VALUES, SHARED_PROFIT_SPLIT_MODE_VALUES);
  assert.deepEqual(BOOKING_MONEY_FIELDS, SHARED_BOOKING_MONEY_FIELDS);
  assert.deepEqual(golden.constants.stayStatus, SHARED_STAY_STATUS_VALUES);
  assert.deepEqual(golden.constants.profitSplitMode, SHARED_PROFIT_SPLIT_MODE_VALUES);
  assert.deepEqual(golden.constants.bookingMoneyFields, SHARED_BOOKING_MONEY_FIELDS);
});

test('golden fixture has populated, structurally valid cases for every rule', () => {
  for (const section of ['money', 'number', 'requiredString', 'payloads']) {
    assert.ok(Array.isArray(golden[section]) && golden[section].length > 0, `${section} must contain cases`);
  }
  for (const section of ['money', 'number', 'requiredString']) {
    for (const entry of golden[section]) {
      assert.equal(typeof entry.name, 'string', `${section} case name`);
      assert.equal(typeof entry.valid, 'boolean', `${section} case verdict`);
      assert.ok(Object.hasOwn(entry, 'value'), `${section} case value`);
    }
  }
  for (const payload of golden.payloads) {
    assert.equal(typeof payload.name, 'string', 'payload case name');
    assert.equal(typeof payload.requireRequired, 'boolean', `${payload.name}: requireRequired`);
    assert.equal(typeof payload.valid, 'boolean', `${payload.name}: valid`);
    assert.ok(Object.hasOwn(payload, 'doc'), `${payload.name}: doc`);
  }
  for (const field of SHARED_BOOKING_MONEY_FIELDS) {
    assert.ok(
      golden.payloads.some((entry) => entry.valid && entry.doc && Object.hasOwn(entry.doc, field)),
      `${field} needs a valid payload case`,
    );
    assert.ok(
      golden.payloads.some((entry) => !entry.valid && entry.doc && Object.hasOwn(entry.doc, field)),
      `${field} needs an invalid payload case`,
    );
  }
});

test('shared money rule matches the golden verdicts', () => {
  for (const entry of golden.money) {
    assert.equal(isNonNegativeMoney(decode(entry.value)), entry.valid, entry.name);
  }
});

test('shared number rule matches the golden verdicts', () => {
  for (const entry of golden.number) {
    assert.equal(isFiniteNumber(decode(entry.value)), entry.valid, entry.name);
  }
});

test('shared required-string rule matches the golden verdicts', () => {
  for (const entry of golden.requiredString) {
    assert.equal(isRequiredString(decode(entry.value)), entry.valid, entry.name);
  }
});

test('bookingErrors matches the golden booking-payload verdicts', () => {
  for (const payload of golden.payloads) {
    const errors = bookingErrors(payload.doc, { requireRequired: payload.requireRequired });
    assert.equal(errors === null, payload.valid, payload.name);
  }
});

test('the server rejects exactly the money payloads the shared rule rejects', () => {
  for (const entry of golden.money) {
    if (entry.valid) continue;
    const value = decode(entry.value);
    if (typeof value !== 'number' && typeof value !== 'string') continue;
    const errors = bookingErrors(
      { clientName: 'Ada', hotelName: 'Hilton', totalAmount: value },
      { requireRequired: true },
    );
    assert.ok(errors, `should reject totalAmount=${entry.name}`);
    assert.ok(
      errors.some((issue) => issue.field === 'totalAmount'),
      `should flag totalAmount for ${entry.name}`,
    );
  }
});

test('the server accepts valid money payloads without complaint', () => {
  for (const entry of golden.money) {
    if (!entry.valid) continue;
    const value = decode(entry.value);
    if (typeof value !== 'number' && typeof value !== 'string') continue;
    const errors = bookingErrors(
      { clientName: 'Ada', hotelName: 'Hilton', totalAmount: value },
      { requireRequired: true },
    );
    assert.equal(errors, null, `should accept totalAmount=${entry.name}`);
  }
});
