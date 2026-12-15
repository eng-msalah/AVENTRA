import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import {
  SPLIT_TOLERANCE,
  lineProfit,
  resolveProfitSplit,
  splitProfit,
} from './profit.js';

/**
 * FIN-003 unit tests for the canonical profit module. The module is pure and
 * currency-free: callers convert to the base currency first, then apply these
 * rules. The golden fixture (`shared/finance/profit.golden.json`) is the
 * canonical cross-runtime contract, so both runtimes are pinned to the
 * same numbers.
 */

const golden = JSON.parse(
  readFileSync(
    fileURLToPath(new URL('../../../../../shared/finance/profit.golden.json', import.meta.url)),
    'utf8',
  ),
);

/** Mirrors web `convertAmount`: rates are units-per-USD pivot. */
function toBase(amount, from, to, rates) {
  if (from === to) return amount;
  const fromRate = rates[from];
  const toRate = rates[to];
  if (typeof fromRate !== 'number' || typeof toRate !== 'number' || fromRate === 0) return 0;
  return (amount / fromRate) * toRate;
}

test('SPLIT_TOLERANCE matches the historical 0.001 UI check', () => {
  assert.equal(SPLIT_TOLERANCE, 0.001);
});

/* ── lineProfit ─────────────────────────────────────────────────── */

test('lineProfit subtracts direct cost and pickup cost from revenue', () => {
  assert.equal(lineProfit({ revenueBase: 300, costBase: 120, pickupCostBase: 30 }), 150);
});

test('lineProfit defaults pickup cost to zero', () => {
  assert.equal(lineProfit({ revenueBase: 100, costBase: 40 }), 60);
});

test('lineProfit returns negative on a loss', () => {
  assert.equal(lineProfit({ revenueBase: 100, costBase: 150 }), -50);
});

test('lineProfit coerces missing/non-finite inputs to zero', () => {
  assert.equal(lineProfit(), 0);
  assert.equal(lineProfit({ revenueBase: 100 }), 100);
  assert.equal(lineProfit({ revenueBase: NaN, costBase: undefined }), 0);
  assert.equal(lineProfit({ revenueBase: '100', costBase: '40' }), 60);
});

/* ── golden per-booking + totals ────────────────────────────────── */

test('golden fixture has populated source records and valid split references', () => {
  assert.ok(golden.bookings.length > 0, 'bookings must not be empty');
  assert.ok(golden.splits.length > 0, 'splits must not be empty');
  assert.equal(golden.expected.perBooking.length, golden.bookings.length);

  const bookingIds = new Set(golden.bookings.map((booking) => booking.id));
  for (const booking of golden.bookings) {
    assert.equal(typeof booking.totalAmount, 'number', `${booking.id} totalAmount`);
    assert.equal(typeof booking.totalCurrency, 'string', `${booking.id} totalCurrency`);
    assert.equal(typeof booking.hotelCost, 'number', `${booking.id} hotelCost`);
    assert.equal(typeof booking.hotelCostCurrency, 'string', `${booking.id} hotelCostCurrency`);
    assert.equal(typeof booking.amountPaid, 'number', `${booking.id} amountPaid`);
    assert.ok(golden.expected.perBooking.some((entry) => entry.id === booking.id), `${booking.id} expected result`);
  }
  for (const split of golden.splits) {
    assert.ok(bookingIds.has(split.bookingId), `${split.name} references an existing booking`);
    assert.equal(typeof split.hasSecond, 'boolean', `${split.name} hasSecond`);
    assert.ok(['single', 'equal', 'manual'].includes(split.mode), `${split.name} mode`);
  }
});

test('golden: each booking line profit matches revenue - cost - pickup', () => {
  for (const b of golden.bookings) {
    const revenueBase = toBase(b.totalAmount, b.totalCurrency, golden.base, golden.rates);
    const costBase = toBase(b.hotelCost, b.hotelCostCurrency, golden.base, golden.rates);
    const pickupCostBase = b.pickupInternalCost
      ? toBase(b.pickupInternalCost, b.pickupCurrency || b.totalCurrency, golden.base, golden.rates)
      : 0;
    const expected = golden.expected.perBooking.find((e) => e.id === b.id);
    assert.equal(revenueBase, expected.revenueBase, `${b.id} revenue`);
    assert.equal(costBase, expected.costBase, `${b.id} cost`);
    assert.equal(pickupCostBase, expected.pickupCostBase, `${b.id} pickup`);
    assert.equal(
      lineProfit({ revenueBase, costBase, pickupCostBase }),
      expected.profitBase,
      `${b.id} profit`,
    );
  }
});

test('golden: totals sum raw line values then apply the canonical profit rule', () => {
  let revenue = 0;
  let cost = 0;
  let pickup = 0;
  for (const booking of golden.bookings) {
    revenue += toBase(booking.totalAmount, booking.totalCurrency, golden.base, golden.rates);
    cost += toBase(booking.hotelCost, booking.hotelCostCurrency, golden.base, golden.rates);
    pickup += booking.pickupInternalCost
      ? toBase(booking.pickupInternalCost, booking.pickupCurrency || booking.totalCurrency, golden.base, golden.rates)
      : 0;
  }
  assert.equal(revenue, golden.expected.totalRevenueBase);
  assert.equal(cost, golden.expected.totalCostBase);
  assert.equal(pickup, golden.expected.totalPickupCostBase);
  assert.equal(
    lineProfit({ revenueBase: revenue, costBase: cost, pickupCostBase: pickup }),
    golden.expected.totalProfitBase,
  );
});

/* ── resolveProfitSplit (all modes from the golden fixture) ─────── */

for (const s of golden.splits) {
  test(`resolveProfitSplit: ${s.name}`, () => {
    const r = resolveProfitSplit({
      hasSecond: s.hasSecond,
      mode: s.mode,
      employee1ProfitShare: s.employee1ProfitShare,
      employee2ProfitShare: s.employee2ProfitShare,
    });
    assert.deepEqual(r, s.expected);
  });
}

test('resolveProfitSplit: a second employee with no mode defaults to equal', () => {
  assert.deepEqual(resolveProfitSplit({ hasSecond: true }), {
    mode: 'equal',
    share1: 0.5,
    share2: 0.5,
  });
});

test('resolveProfitSplit: manual shares within tolerance of 100 are accepted', () => {
  const r = resolveProfitSplit({
    hasSecond: true,
    mode: 'manual',
    employee1ProfitShare: 33.3334,
    employee2ProfitShare: 66.6666,
  });
  assert.equal(r.mode, 'manual');
  assert.ok(Math.abs(r.share1 - 0.333334) < 1e-9);
  assert.ok(Math.abs(r.share2 - 0.666666) < 1e-9);
});

/* ── splitProfit ────────────────────────────────────────────────── */

test('splitProfit applies the fractions to the raw profit amount', () => {
  const equal = splitProfit(golden.expected.totalProfitBase, {
    hasSecond: true,
    mode: 'equal',
  });
  assert.deepEqual(equal, {
    mode: 'equal',
    share1: 0.5,
    share2: 0.5,
    amount1Base: golden.expected.totalProfitBase * 0.5,
    amount2Base: golden.expected.totalProfitBase * 0.5,
  });

  const manual = splitProfit(golden.expected.totalProfitBase, {
    hasSecond: true,
    mode: 'manual',
    employee1ProfitShare: 70,
    employee2ProfitShare: 30,
  });
  assert.equal(manual.mode, 'manual');
  assert.ok(Math.abs(manual.amount1Base - golden.expected.totalProfitBase * 0.7) < 1e-9);
  assert.ok(Math.abs(manual.amount2Base - golden.expected.totalProfitBase * 0.3) < 1e-9);
});

test('splitProfit gives the whole amount to a single employee', () => {
  assert.deepEqual(splitProfit(-50), { mode: 'single', share1: 1, share2: 0, amount1Base: -50, amount2Base: -0 });
});

test('splitProfit shares a negative (loss) with the same fractions', () => {
  const r = splitProfit(-40, { hasSecond: true, mode: 'equal' });
  assert.equal(r.amount1Base, -20);
  assert.equal(r.amount2Base, -20);
});
