import test from 'node:test';
import assert from 'node:assert/strict';
import {
  reportDataBodySchema,
  reportPdfBodySchema,
  voucherPdfBodySchema,
} from './reportValidators.js';

const VALID_ID = '64b000000000000000000001';

test('report data validator accepts an empty body and applies no defaults', () => {
  assert.deepEqual(reportDataBodySchema.parse(undefined), {});
  assert.deepEqual(reportDataBodySchema.parse({}), {});
});

test('report data validator accepts periods, filters and numeric-rate strings', () => {
  const parsed = reportDataBodySchema.parse({
    type: 'employee',
    lang: 'ar',
    periodMode: 'month',
    month: 5,
    year: '2026',
    serviceType: 'bookings',
    employeeId: VALID_ID,
    employeeName: 'Sales Person',
    baseCurrency: 'EUR',
    rates: { USD: 1, EUR: '0.92' },
  });
  assert.equal(parsed.periodMode, 'month');
  assert.equal(parsed.year, '2026');
});

test('report data validator rejects malformed ids, languages and rates', () => {
  assert.equal(reportDataBodySchema.safeParse({ employeeId: 'not-an-id' }).success, false);
  assert.equal(reportDataBodySchema.safeParse({ clientId: 'nope' }).success, false);
  assert.equal(reportDataBodySchema.safeParse({ lang: 'fr' }).success, false);
  assert.equal(reportDataBodySchema.safeParse({ rates: { EUR: 'not-a-number' } }).success, false);
  assert.equal(reportDataBodySchema.safeParse({ employeeName: 'x'.repeat(256) }).success, false);
});

test('report PDF validator accepts explicit date ranges', () => {
  const parsed = reportPdfBodySchema.parse({ dateFrom: '2026-01-01', dateTo: '2026-01-31' });
  assert.equal(parsed.dateFrom, '2026-01-01');
});

test('voucher PDF validator requires a non-empty HTML string', () => {
  assert.equal(voucherPdfBodySchema.safeParse({ html: '<p>ok</p>', filename: 'v.pdf' }).success, true);
  assert.equal(voucherPdfBodySchema.safeParse({ html: '' }).success, false);
  assert.equal(voucherPdfBodySchema.safeParse({ html: 123 }).success, false);
  assert.equal(voucherPdfBodySchema.safeParse({}).success, false);
});
