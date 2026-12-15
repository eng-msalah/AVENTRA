import { describe, expect, it } from 'vitest';
import golden from '@shared/validation/phone.golden.json';
import { normalizePhoneE164 } from '@/shared/utils/clientProfile';

describe('shared phone normalization golden cases', () => {
  it('has non-empty, uniquely identified cases with required phone expectations', () => {
    expect(Array.isArray(golden), 'phone fixture must be an array').toBe(true);
    expect(golden.length, 'phone fixture must contain cases').toBeGreaterThan(0);
    const ids = golden.map((entry) => entry.id);
    expect(ids.every((id) => typeof id === 'string' && id.length > 0), 'every phone case needs an id').toBe(true);
    expect(new Set(ids).size, 'phone case ids must be unique').toBe(ids.length);
    for (const entry of golden) {
      expect(Object.hasOwn(entry, 'phone'), `${entry.id}: phone`).toBe(true);
      expect(typeof entry.expected, `${entry.id}: expected`).toBe('string');
      if (Object.hasOwn(entry, 'countryCode')) {
        expect(typeof entry.countryCode, `${entry.id}: countryCode`).toBe('string');
      }
    }
  });

  for (const entry of golden) {
    it(entry.id, () => {
      expect(normalizePhoneE164(entry.phone, entry.countryCode ?? undefined)).toBe(entry.expected);
    });
  }
});
