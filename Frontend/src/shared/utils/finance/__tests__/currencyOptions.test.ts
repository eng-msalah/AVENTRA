import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CURRENCIES,
  mergeCurrencies,
  normalizeCustomCurrencies,
} from '@/shared/utils/finance/currency';

describe('custom currency normalization', () => {
  it('normalizes legacy code strings and drops built-in codes', () => {
    expect(normalizeCustomCurrencies(['USD', ' xTs ', '', null])).toEqual([
      { code: 'XTS', symbol: 'XTS', name: 'XTS', isCustom: true },
    ]);
  });

  it('deduplicates custom records by normalized code and keeps the first', () => {
    expect(
      normalizeCustomCurrencies([
        { code: 'xag', symbol: 'Ag', name: 'Silver' },
        { code: 'XAG', symbol: 'Again', name: 'Duplicate silver' },
        { code: 'usd', symbol: '$', name: 'US Dollar' },
        { code: 'bad-code', symbol: 'X', name: 'Invalid' },
        null,
      ]),
    ).toEqual([
      { code: 'XAG', symbol: 'Ag', name: 'Silver', isCustom: true },
    ]);
  });

  it('merges custom currencies without duplicating built-ins or custom codes', () => {
    const merged = mergeCurrencies([
      'USD',
      'EUR',
      { code: 'USD', symbol: '$', name: 'US Dollar' },
      { code: 'XTS', symbol: 'T', name: 'Test currency' },
      'XTS',
    ]);

    expect(merged).toHaveLength(DEFAULT_CURRENCIES.length + 1);
    expect(new Set(merged.map((c) => c.code)).size).toBe(merged.length);
    expect(merged.filter((c) => c.code === 'USD')).toHaveLength(1);
    expect(merged.at(-1)).toEqual({
      code: 'XTS',
      symbol: 'T',
      name: 'Test currency',
      isCustom: true,
    });
  });
});
