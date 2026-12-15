import { describe, expect, it } from 'vitest';
import type { Booking, Excursion, Flight } from '@/shared/types';
import { splitProfit } from '@shared/finance/profit.js';
import { bookingProfitSplit } from '../bookingSplit';
import { excursionProfitSplit } from '../excursionSplit';
import { flightProfitSplit } from '../flightSplit';
import { normalizeProfitSplitMode } from '../profitSplitMode';

const modes: readonly unknown[] = ['single', 'equal', 'manual', undefined, null, 'half'];

function modelFixture(mode: unknown, hasSecondEmployee: boolean) {
  const shared = {
    bookedBy: 'Employee 1',
    secondEmployee: hasSecondEmployee ? 'Employee 2' : undefined,
    profitSplitMode: mode,
    employee1ProfitShare: 30,
    employee2ProfitShare: 70,
  };
  return {
    booking: shared as unknown as Booking,
    excursion: shared as unknown as Excursion,
    flight: shared as unknown as Flight,
  };
}

describe('normalizeProfitSplitMode', () => {
  it.each(modes.flatMap((mode) => [false, true].map((hasSecond) => [mode, hasSecond] as const)))(
    'matches the shared resolver for mode %s with second employee=%s',
    (mode, hasSecondEmployee) => {
      const expected = splitProfit(0, { mode, hasSecond: hasSecondEmployee }).mode;
      expect(normalizeProfitSplitMode(mode, hasSecondEmployee)).toBe(expected);
    },
  );
});

describe('finance split adapters', () => {
  it.each(modes.flatMap((mode) => [false, true].map((hasSecond) => [mode, hasSecond] as const)))(
    'normalizes all adapters consistently for mode %s with second employee=%s',
    (mode, hasSecondEmployee) => {
      const models = modelFixture(mode, hasSecondEmployee);
      const profit = 100;
      const rates = {};
      const shared = splitProfit(profit, {
        mode,
        hasSecond: hasSecondEmployee,
        employee1ProfitShare: 30,
        employee2ProfitShare: 70,
      });
      const results = [
        bookingProfitSplit(models.booking, profit, 'USD', rates),
        excursionProfitSplit(models.excursion, profit, 'USD', rates),
        flightProfitSplit(models.flight, profit, 'USD', rates),
      ];

      for (const result of results) {
        expect(result.mode).toBe(shared.mode);
        expect(result.share1).toBe(shared.share1);
        expect(result.share2).toBe(shared.share2);
        expect(result.amount1Base).toBe(shared.amount1Base);
        expect(result.amount2Base).toBe(shared.amount2Base);
      }
    },
  );
});
