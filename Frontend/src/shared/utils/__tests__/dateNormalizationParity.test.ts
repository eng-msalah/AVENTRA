import { describe, expect, it } from 'vitest';
import golden from '@shared/validation/dateNormalize.golden.json';
import { normalizeDate } from '@/shared/utils/dateNormalize';

function decodeInput(input: unknown): unknown {
  if (input && typeof input === 'object' && !Array.isArray(input)) {
    const encoded = input as Record<string, unknown>;
    if (typeof encoded.$date === 'string') return new Date(encoded.$date);
    if ('$undefined' in encoded) return undefined;
  }
  return input;
}

describe('shared date normalization golden cases', () => {
  it('has non-empty, uniquely identified cases with both runtime expectations', () => {
    expect(Array.isArray(golden), 'date fixture must be an array').toBe(true);
    expect(golden.length, 'date fixture must contain cases').toBeGreaterThan(0);
    const ids = golden.map((entry) => entry.id);
    expect(ids.every((id) => typeof id === 'string' && id.length > 0), 'every date case needs an id').toBe(true);
    expect(new Set(ids).size, 'date case ids must be unique').toBe(ids.length);
    for (const entry of golden) {
      expect(Object.hasOwn(entry, 'input'), `${entry.id}: input`).toBe(true);
      expect(Object.hasOwn(entry, 'expectedWeb'), `${entry.id}: expectedWeb`).toBe(true);
      expect(Object.hasOwn(entry, 'expectedServer'), `${entry.id}: expectedServer`).toBe(true);
    }
  });

  for (const entry of golden) {
    it(entry.id, () => {
      expect(normalizeDate(decodeInput(entry.input))).toBe(entry.expectedWeb);
    });
  }
});
