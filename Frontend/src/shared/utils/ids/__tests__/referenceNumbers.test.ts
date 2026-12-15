import { beforeEach, describe, expect, it } from 'vitest';
import { generateReferenceNumber, randomReference } from '@/shared/utils/ids/referenceNumbers';

// Every kind (booking, transfer, excursion, flight) shares ONE format: a random
// 10-digit number with no leading zeros. `window` is undefined under the vitest
// node env, so nothing depends on it anymore.
let mem: Record<string, string>;
beforeEach(() => {
  mem = {};
  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (k: string) => (k in mem ? mem[k] : null),
      setItem: (k: string, v: string) => {
        mem[k] = String(v);
      },
      removeItem: (k: string) => {
        delete mem[k];
      },
    },
  };
});

describe('randomReference', () => {
  it('is a 10-digit number with no leading zero', () => {
    for (let i = 0; i < 50; i++) {
      const ref = randomReference([]);
      expect(ref).toMatch(/^[1-9]\d{9}$/);
      expect(ref).toHaveLength(10);
    }
  });

  it('never repeats an existing live number', () => {
    const existing = ['5345354334', '1099876543', '1234567890'];
    for (let i = 0; i < 50; i++) {
      const ref = randomReference(existing);
      expect(existing).not.toContain(ref);
    }
  });
});

describe('generateReferenceNumber', () => {
  it('produces a random 10-digit booking number', () => {
    const next = generateReferenceNumber('booking', []);
    expect(next).toHaveLength(10);
    expect(next).toMatch(/^\d{10}$/);
    expect(next.startsWith('0')).toBe(false);
  });

  it('every kind shares the booking-number format', () => {
    for (const kind of ['booking', 'transfer', 'excursion', 'flight'] as const) {
      const next = generateReferenceNumber(kind, []);
      expect(next).toHaveLength(10);
      expect(next).toMatch(/^[1-9]\d{9}$/);
    }
  });

  it('references never collide with existing ones across kinds, even in bulk', () => {
    const existing: string[] = [];
    for (let i = 0; i < 25; i++) {
      existing.push(
        generateReferenceNumber(i % 2 === 0 ? 'booking' : 'transfer', existing),
      );
    }
    expect(new Set(existing).size).toBe(existing.length);
  });

  it('ignores legacy-prefixed numbers when scanning for reuse', () => {
    const ref = generateReferenceNumber('transfer', ['TR-2025-0009', 'EX-2026-0001']);
    expect(ref).toHaveLength(10);
    expect(ref).toMatch(/^[1-9]\d{9}$/);
  });
});