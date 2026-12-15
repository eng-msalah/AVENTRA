// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import {
  BOOKING_MONEY_FIELDS,
  PROFIT_SPLIT_MODE_VALUES,
  STAY_STATUS_VALUES,
  emptyFormValues,
  isFiniteNumber,
  isNonNegativeMoney,
  isProfitSplitMode,
  isRequiredString,
  isStayStatus,
  validateForm,
} from '@/shared/utils/validation';
import { STAY_STATUSES } from '@/shared/utils/stayStatus';
import golden from '@shared/validation/booking-rules.golden.json';

/**
 * FRONTEND-004 client↔shared parity.
 *
 * `shared/validation/booking-rules.js` is the single definition of the booking
 * rules shared with the server (FIN-001 / API-005). The web forms import it
 * through `utils/validation/primitives`. This test pins the CLIENT to the same
 * golden fixture the server test uses, so if either side drifts the suite fails.
 */

function decode(value: unknown): unknown {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const o = value as Record<string, unknown>;
    if ('$nan' in o) return NaN;
    if ('$inf' in o) return Infinity;
    if ('$negInf' in o) return -Infinity;
    if ('$undefined' in o) return undefined;
  }
  return value;
}

interface Case {
  name: string;
  value: unknown;
  valid: boolean;
}

const asCase = (c: Case) => c;

describe('client reuses the canonical shared rule constants', () => {
  it('uses the same stay-status values the server model declares', () => {
    expect([...STAY_STATUS_VALUES]).toEqual([...STAY_STATUSES]);
    expect([...STAY_STATUS_VALUES]).toEqual(golden.constants.stayStatus);
  });

  it('uses the same profit-split modes as the shared profit module', () => {
    expect([...PROFIT_SPLIT_MODE_VALUES]).toEqual(golden.constants.profitSplitMode);
  });

  it('guards the canonical optional booking money fields', () => {
    expect([...BOOKING_MONEY_FIELDS]).toEqual(golden.constants.bookingMoneyFields);
  });

  it('membership helpers accept exactly the declared values', () => {
    for (const value of golden.constants.stayStatus) expect(isStayStatus(value)).toBe(true);
    for (const value of golden.constants.profitSplitMode) expect(isProfitSplitMode(value)).toBe(true);
    expect(isStayStatus('Banana')).toBe(false);
    expect(isProfitSplitMode('half')).toBe(false);
  });

  it('keeps every golden section populated and each guarded money field exercised', () => {
    expect(golden.money.length, 'money cases').toBeGreaterThan(0);
    expect(golden.number.length, 'number cases').toBeGreaterThan(0);
    expect(golden.requiredString.length, 'requiredString cases').toBeGreaterThan(0);
    expect(golden.payloads.length, 'payload cases').toBeGreaterThan(0);

    for (const field of golden.constants.bookingMoneyFields) {
      expect(
        golden.payloads.some((entry) => Object.hasOwn(entry.doc ?? {}, field) && entry.valid),
        `${field} has a valid payload case`,
      ).toBe(true);
      expect(
        golden.payloads.some((entry) => Object.hasOwn(entry.doc ?? {}, field) && !entry.valid),
        `${field} has an invalid payload case`,
      ).toBe(true);
    }
  });
});

describe('client primitives match the golden booking-rule verdicts', () => {
  for (const entry of golden.money.map(asCase)) {
    it(`money — ${entry.name}`, () => {
      expect(isNonNegativeMoney(decode(entry.value))).toBe(entry.valid);
    });
  }

  for (const entry of golden.number.map(asCase)) {
    it(`number — ${entry.name}`, () => {
      expect(isFiniteNumber(decode(entry.value))).toBe(entry.valid);
    });
  }

  for (const entry of golden.requiredString.map(asCase)) {
    it(`requiredString — ${entry.name}`, () => {
      expect(isRequiredString(decode(entry.value))).toBe(entry.valid);
    });
  }
});

describe('the booking form is never looser than the server money rule', () => {
  const base = {
    ...emptyFormValues,
    clientName: 'Ada',
    hotelName: 'Hilton',
    bookedBy: 'Employee 1',
    checkIn: '2024-01-01',
    checkOut: '2024-01-05',
    guests: '2',
    rooms: '1',
    hotelCost: '60',
    amountPaid: '0',
  };

  it('flags every invalid numeric/string money value the server would reject', () => {
    for (const entry of golden.money.map(asCase)) {
      if (entry.valid) continue;
      const value = decode(entry.value);
      if (typeof value !== 'number' && typeof value !== 'string') continue;
      const errors = validateForm({ ...base, totalAmount: String(value) });
      expect(errors.totalAmount, `totalAmount ← ${entry.name}`).toBeDefined();
    }
  });

  it('accepts every valid positive money value the server would accept', () => {
    for (const entry of golden.money.map(asCase)) {
      if (!entry.valid) continue;
      const value = decode(entry.value);
      if (typeof value !== 'number' && typeof value !== 'string') continue;
      const numeric = typeof value === 'number' ? value : Number(value);
      if (!(numeric > 0)) continue;
      const errors = validateForm({ ...base, totalAmount: String(value) });
      expect(errors.totalAmount, `totalAmount ← ${entry.name}`).toBeUndefined();
    }
  });
});
