// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

/**
 * ARCH-004 regression: the slices no longer read localStorage while their
 * modules evaluate, so the boot-time `hydrateFromStorage(store)` in store.ts is
 * responsible for repopulating the offline cache. This exercises that genuine
 * wiring end-to-end: seed real localStorage, import the real store, and assert
 * every slice is rehydrated before first paint.
 */

interface SeedMap {
  [key: string]: unknown;
}

const SEED: SeedMap = {
  'silvertours.bookings.v1': [
    {
      _id: 'bbbbbbbbbbbbbbbbbbbbbbbb',
      clientId: 'aaaaaaaaaaaaaaaaaaaaaaaa', // linked so migration adds no extra client
      clientName: 'Ada',
      hotelName: 'H1',
      bookingNumber: '1111111111',
      createdAt: '2025-06-01T00:00:00.000Z',
    },
  ],
  'silvertours.clients.v1': [
    { _id: 'aaaaaaaaaaaaaaaaaaaaaaaa', fullName: 'Ada', createdAt: '2025-06-01T00:00:00.000Z' },
  ],
  'silvertours.settings.v1': { baseCurrency: 'EUR', lang: 'en' },
  'silvertours.roles.v1': ['Manager', 'Guide'],
  'silvertours.savedValues.v1': { clientNames: ['Zed'] },
  'silvertours.messages.v1': {
    templates: [{ id: 't1', name: 'N', message: 'M', kind: 'custom' }],
    log: [{ id: 'l1', clientName: 'C', phone: '1', message: 'M', sentAt: '2025-01-01T00:00:00.000Z' }],
  },
  'silvertours.exchangeRates.v1': {
    data: { rates: { USD: 1, EGP: 50 }, fetchedAt: '2025-01-01T00:00:00.000Z' },
    lastFetchedAt: '2025-01-01T00:00:00.000Z',
    status: 'succeeded',
  },
};

function seedStorage(): void {
  localStorage.clear();
  for (const [key, value] of Object.entries(SEED)) {
    localStorage.setItem(key, JSON.stringify(value));
  }
  // Theme lives under its own key and is stored raw (not JSON).
  localStorage.setItem('silvertours-theme', 'dark');
}

describe('boot hydration (ARCH-004)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetModules();
    seedStorage();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('rehydrates every slice from the cache when the store module loads', async () => {
    const { store } = await import('../store');
    const state = store.getState();

    expect(state.bookings.bookings).toHaveLength(1);
    expect(state.bookings.bookings[0]._id).toBe('bbbbbbbbbbbbbbbbbbbbbbbb');

    expect(state.clients.clients).toHaveLength(1);
    expect(state.clients.clients[0]._id).toBe('aaaaaaaaaaaaaaaaaaaaaaaa');

    expect(state.settings.baseCurrency).toBe('EUR');
    expect(state.settings.lang).toBe('en');

    expect(state.roles.roles).toEqual(['Manager', 'Guide']);

    expect(state.savedValues.clientNames).toContain('Zed');

    expect(state.messages.log.map((e) => e.id)).toContain('l1');
    expect(state.messages.templates.some((t) => t.id === 't1')).toBe(true);

    expect(state.exchangeRates.data).not.toBeNull();
    expect(state.exchangeRates.status).toBe('succeeded');

    expect(state.theme.theme).toBe('dark');
  });

  it('falls back to pure defaults when the cache is empty', async () => {
    localStorage.clear();
    vi.resetModules();

    const { store } = await import('../store');
    const state = store.getState();

    expect(state.bookings.bookings).toEqual([]);
    expect(state.clients.clients).toEqual([]);
    expect(state.roles.roles).toEqual(['Sales', 'Reservation']);
    expect(state.savedValues.clientNames).toEqual([]);
    expect(state.messages.log).toEqual([]);
    expect(state.exchangeRates.data).toBeNull();
    expect(state.exchangeRates.status).toBe('idle');
    expect(state.theme.theme).toBe('system');
  });
});
