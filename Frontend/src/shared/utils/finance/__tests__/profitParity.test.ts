import { describe, expect, it } from 'vitest';
import type { Booking } from '@/shared/types';
import {
  SPLIT_TOLERANCE,
  lineProfit,
  resolveProfitSplit,
  splitProfit,
} from '@shared/finance/profit.js';
import golden from '@shared/finance/profit.golden.json';
import { bookingTotals, computeSummary } from '@/shared/utils/finance/bookingTotals';
import { bookingProfitSplit } from '@/shared/utils/finance/bookingSplit';

/**
 * FIN-003 parity test: the web money helpers must agree with the shared
 * canonical profit module and with the server, for the SAME fixtures.
 *
 * The web app converts to the base currency first (via `convertAmount`), then
 * applies the shared arithmetic — so these assertions pin the two together and
 * would fail if either side drifted.
 */

const rates = golden.rates as Record<string, number>;
const base = golden.base as Booking['totalCurrency'];

interface GoldenBooking {
  id: string;
  totalAmount: number;
  totalCurrency: string;
  hotelCost: number;
  hotelCostCurrency: string;
  amountPaid: number;
  pickupInternalCost?: number;
  pickupCurrency?: string;
}

const asBooking = (b: GoldenBooking): Booking =>
  ({
    totalAmount: b.totalAmount,
    totalCurrency: b.totalCurrency,
    hotelCost: b.hotelCost,
    hotelCostCurrency: b.hotelCostCurrency,
    amountPaid: b.amountPaid,
    bookedBy: 'Employee 1',
    complimentaryPickup: b.pickupInternalCost
      ? { internalCost: b.pickupInternalCost, currency: b.pickupCurrency ?? b.totalCurrency }
      : undefined,
  }) as unknown as Booking;

describe('shared module', () => {
  it('exposes the historical split tolerance', () => {
    expect(SPLIT_TOLERANCE).toBe(0.001);
  });

  it('lineProfit matches the golden per-booking profit', () => {
    for (const b of golden.bookings as GoldenBooking[]) {
      const expected = golden.expected.perBooking.find((e) => e.id === b.id)!;
      expect(
        lineProfit({
          revenueBase: expected.revenueBase,
          costBase: expected.costBase,
          pickupCostBase: expected.pickupCostBase,
        }),
      ).toBe(expected.profitBase);
    }
  });

  it('resolveProfitSplit follows its declared defaults without an explicit mode', () => {
    const single = golden.splits.find((s) => !s.hasSecond);
    const equal = golden.splits.find((s) => s.hasSecond && s.mode === 'equal');
    expect(single).toBeDefined();
    expect(equal).toBeDefined();
    expect(resolveProfitSplit({ hasSecond: false })).toEqual(single!.expected);
    expect(resolveProfitSplit({ hasSecond: true })).toEqual(equal!.expected);
  });

  it('splitProfit matches every golden mode case through its supported input contract', () => {
    for (const s of golden.splits) {
      const resolved = splitProfit(0, {
        hasSecond: s.hasSecond,
        mode: s.mode,
        employee1ProfitShare: s.employee1ProfitShare,
        employee2ProfitShare: s.employee2ProfitShare,
      });
      expect({ mode: resolved.mode, share1: resolved.share1, share2: resolved.share2 }).toEqual(s.expected);
    }
  });

  it('keeps populated booking and split records reconciled with all expected totals', () => {
    expect(golden.bookings.length).toBeGreaterThan(0);
    expect(golden.splits.length).toBeGreaterThan(0);
    expect(golden.expected.perBooking).toHaveLength(golden.bookings.length);

    const bookingIds = new Set(golden.bookings.map((booking) => booking.id));
    const calculated = golden.bookings.map((booking) => {
      const totals = bookingTotals(asBooking(booking), base, rates);
      const expected = golden.expected.perBooking.find((entry) => entry.id === booking.id);
      expect(expected).toBeDefined();
      expect(totals.totalBase).toBe(expected!.revenueBase);
      expect(totals.costBase).toBe(expected!.costBase);
      expect(totals.pickupCostBase).toBe(expected!.pickupCostBase);
      expect(totals.profitBase).toBe(expected!.profitBase);
      return totals;
    });

    for (const split of golden.splits) {
      expect(bookingIds.has(split.bookingId)).toBe(true);
      const resolved = splitProfit(0, split);
      expect({ mode: resolved.mode, share1: resolved.share1, share2: resolved.share2 }).toEqual(split.expected);
    }

    const summary = computeSummary(golden.bookings.map(asBooking), base, rates);
    expect(summary.revenue).toBe(calculated.reduce((sum, value) => sum + value.totalBase, 0));
    expect(summary.revenue).toBe(golden.expected.totalRevenueBase);
    expect(summary.hotelCosts).toBe(golden.expected.totalCostBase);
    expect(summary.pickupCosts).toBe(golden.expected.totalPickupCostBase);
    expect(summary.profit).toBe(golden.expected.totalProfitBase);
  });
});

describe('web bookingTotals agrees with the canonical rule', () => {
  it('deducts the pickup cost and matches the golden profit', () => {
    for (const b of golden.bookings as GoldenBooking[]) {
      const expected = golden.expected.perBooking.find((e) => e.id === b.id)!;
      const t = bookingTotals(asBooking(b), base, rates);
      expect(t.totalBase).toBe(expected.revenueBase);
      expect(t.costBase).toBe(expected.costBase);
      expect(t.pickupCostBase).toBe(expected.pickupCostBase);
      expect(t.profitBase).toBe(expected.profitBase);
    }
  });

  it('computeSummary totals equal the golden totals (sum raw, no mid-rounding)', () => {
    const summary = computeSummary((golden.bookings as GoldenBooking[]).map(asBooking), base, rates);
    expect(summary.revenue).toBe(golden.expected.totalRevenueBase);
    expect(summary.hotelCosts).toBe(golden.expected.totalCostBase);
    expect(summary.pickupCosts).toBe(golden.expected.totalPickupCostBase);
    expect(summary.profit).toBe(golden.expected.totalProfitBase);
    expect(summary.profit).toBe(
      lineProfit({
        revenueBase: summary.revenue,
        costBase: summary.hotelCosts,
        pickupCostBase: summary.pickupCosts,
      }),
    );
  });
});

describe('web bookingProfitSplit agrees with the shared split', () => {
  for (const s of golden.splits) {
    it(s.name, () => {
      const booking = {
        bookedBy: 'Employee 1',
        secondEmployee: s.hasSecond ? 'Employee 2' : '',
        profitSplitMode: s.mode,
        employee1ProfitShare: s.employee1ProfitShare,
        employee2ProfitShare: s.employee2ProfitShare,
      } as unknown as Booking;

      const web = bookingProfitSplit(booking, golden.expected.totalProfitBase, base, rates);
      const shared = splitProfit(golden.expected.totalProfitBase, {
        hasSecond: s.hasSecond,
        mode: s.mode as 'single' | 'equal' | 'manual',
        employee1ProfitShare: s.employee1ProfitShare,
        employee2ProfitShare: s.employee2ProfitShare,
      });

      expect(web.mode).toBe(shared.mode);
      expect(web.share1).toBe(shared.share1);
      expect(web.share2).toBe(shared.share2);
      expect(web.amount1Base).toBe(shared.amount1Base);
      expect(web.amount2Base).toBe(shared.amount2Base);
    });
  }
});
