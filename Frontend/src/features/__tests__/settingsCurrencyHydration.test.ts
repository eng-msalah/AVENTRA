import { describe, expect, it } from 'vitest';
import settingsReducer, {
  addCustomCurrency,
  hydrateSettings,
  type SettingsState,
} from '@/features/settings/settingsSlice';

describe('settings currency hydration', () => {
  const initial = settingsReducer(undefined, { type: '@@init' });

  it('sanitizes legacy and duplicate persisted custom currencies', () => {
    const persisted = {
      ...initial,
      customCurrencies: [
        'USD',
        'EUR',
        'EGP',
        'XTS',
        { code: 'XTS', symbol: 'T', name: 'Duplicate' },
        { code: 'xag', symbol: 'Ag', name: 'Silver' },
      ],
    } as unknown as SettingsState;

    const hydrated = settingsReducer(initial, hydrateSettings(persisted));

    expect(hydrated.customCurrencies).toEqual([
      { code: 'XTS', symbol: 'XTS', name: 'XTS', isCustom: true },
      { code: 'XAG', symbol: 'Ag', name: 'Silver', isCustom: true },
    ]);
  });

  it('does not store a built-in currency as custom', () => {
    const next = settingsReducer(
      initial,
      addCustomCurrency({ code: 'usd', symbol: '$', name: 'US Dollar' }),
    );

    expect(next.customCurrencies).toEqual([]);
  });
});
