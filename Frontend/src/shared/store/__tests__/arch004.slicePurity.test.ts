// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { Reducer } from '@reduxjs/toolkit';

/**
 * ARCH-004: slice `initialState` must be pure — computed only from in-code
 * defaults, never from localStorage during module evaluation. These tests seed
 * the cache, (re)import each slice module, and assert the initial state is the
 * shipped default regardless of what is on disk.
 */

const SEED: Record<string, unknown> = {
  'silvertours.bookings.v1': [
    { _id: 'bbbbbbbbbbbbbbbbbbbbbbbb', clientName: 'Ada', hotelName: 'H1', bookingNumber: '1111111111' },
  ],
  'silvertours.clients.v1': [{ _id: 'aaaaaaaaaaaaaaaaaaaaaaaa', fullName: 'Ada' }],
  'silvertours.settings.v1': { baseCurrency: 'EUR', lang: 'en' },
  'silvertours.roles.v1': ['Manager'],
  'silvertours.savedValues.v1': { clientNames: ['Zed'] },
  'silvertours.messages.v1': {
    templates: [{ id: 't1', name: 'N', message: 'M' }],
    log: [{ id: 'l1', clientName: 'C', phone: '1' }],
  },
  'silvertours.exchangeRates.v1': {
    data: { rates: { USD: 1 }, fetchedAt: '2025-01-01T00:00:00.000Z' },
    lastFetchedAt: '2025-01-01T00:00:00.000Z',
    status: 'succeeded',
  },
  'silvertours-theme': 'dark',
};

function seedStorage(): void {
  localStorage.clear();
  for (const [key, value] of Object.entries(SEED)) {
    localStorage.setItem(key, JSON.stringify(value));
  }
}

const LOADERS: Array<[string, () => Promise<{ default: Reducer }>]> = [
  ['bookings', () => import('@/features/bookings/bookingsSlice')],
  ['clients', () => import('@/features/clients/clientsSlice')],
  ['settings', () => import('@/features/settings/settingsSlice')],
  ['roles', () => import('@/features/roles/rolesSlice')],
  ['savedValues', () => import('@/features/savedValues/savedValuesSlice')],
  ['messages', () => import('@/features/messages/messagesSlice')],
  ['exchangeRates', () => import('@/features/exchangeRates/exchangeRatesSlice')],
  ['theme', () => import('@/features/theme/themeSlice')],
];

async function initialOf(path: string): Promise<unknown> {
  const entry = LOADERS.find(([name]) => name === path);
  if (!entry) throw new Error(`Unknown slice ${path}`);
  const { default: reducer } = await entry[1]();
  return reducer(undefined, { type: '@@INIT' });
}

describe('ARCH-004: slice initialState purity', () => {
  beforeEach(() => {
    vi.resetModules();
    seedStorage();
  });

  it('bookings/clients initial state is empty even with cached data present', async () => {
    const bookings = (await initialOf('bookings')) as { bookings: unknown[] };
    const clients = (await initialOf('clients')) as { clients: unknown[] };
    expect(bookings.bookings).toEqual([]);
    expect(clients.clients).toEqual([]);
  });

  it('special slices start from their shipped defaults, not the cache', async () => {
    const settings = (await initialOf('settings')) as { baseCurrency: string };
    const roles = (await initialOf('roles')) as { roles: string[] };
    const savedValues = (await initialOf('savedValues')) as {
      clientNames: string[];
      tripTypes: string[];
    };
    const messages = (await initialOf('messages')) as { templates: unknown[]; log: unknown[] };
    const rates = (await initialOf('exchangeRates')) as { data: unknown; status: string };
    const theme = (await initialOf('theme')) as { theme: string };

    expect(settings.baseCurrency).toBe('USD'); // seeded 'EUR' ignored
    expect(roles.roles).toEqual(['Sales', 'Reservation']); // seeded 'Manager' ignored
    expect(savedValues.clientNames).toEqual([]); // seeded 'Zed' ignored
    expect(savedValues.tripTypes.length).toBeGreaterThan(0); // starter trip types
    expect(messages.log).toEqual([]); // seeded log ignored
    expect(rates.data).toBeNull();
    expect(rates.status).toBe('idle');
    expect(theme.theme).toBe('system'); // seeded 'dark' ignored
  });

  it('initial state does not read localStorage during module evaluation', async () => {
    const getItem = vi.spyOn(window.localStorage, 'getItem');
    await initialOf('bookings');
    expect(getItem).not.toHaveBeenCalled();
    getItem.mockRestore();
  });

  it('is deterministic: same result with and without a populated cache', async () => {
    const withCache = await Promise.all(LOADERS.map(([name]) => initialOf(name)));

    vi.resetModules();
    localStorage.clear();
    const withoutCache = await Promise.all(LOADERS.map(([name]) => initialOf(name)));

    expect(withCache).toEqual(withoutCache);
  });
});
