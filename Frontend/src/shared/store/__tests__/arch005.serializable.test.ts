// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { AppStore } from '@/shared/store/store';

/**
 * ARCH-005 regression: the Redux serialisability safety net is enabled.
 *
 * Two directions are asserted so the check cannot silently regress either way:
 *
 *   1. NEGATIVE — the key user flows (boot hydration, CRUD edits, RTK Query
 *      seeding, notification push, theme, sync) must NOT emit any
 *      serialisability warning. This is only meaningful because the check is
 *      on (it used to be disabled globally, masking these very warnings).
 *
 *   2. POSITIVE — deliberately stashing a non-serialisable value (a `Date`)
 *      in state MUST produce a warning, proving the guard is genuinely armed
 *      and not merely configured-but-inert.
 */

const CLIENT_A_ID = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const BOOKING_ID = 'cccccccccccccccccccccccc';
const NEW_CLIENT_ID = 'dddddddddddddddddddddddd';
const UPDATED_AT = '2025-06-01T00:00:00.000Z';

const CLIENT_A = { _id: CLIENT_A_ID, fullName: 'Client A', phone: '111', createdAt: UPDATED_AT };
const BOOKING = {
  _id: BOOKING_ID,
  clientId: CLIENT_A_ID,
  clientName: 'Client A',
  hotelName: 'H',
  bookingNumber: '1',
  createdAt: UPDATED_AT,
};

function emptySavedValues() {
  return {
    clientNames: [],
    hotelNames: [],
    employeeNames: [],
    driverNames: [],
    carModels: [],
    tripTypes: [],
    bookingSources: [],
    fromLocations: [],
    toLocations: [],
  };
}

/** NON-empty snapshot so boot takes the steady-state path (see ARCH-006 note). */
function makeServerData(): Record<string, unknown> {
  return {
    bookings: [BOOKING],
    transfers: [],
    cars: [],
    providers: [],
    excursions: [],
    airlines: [],
    flights: [],
    inquiries: [],
    clients: [CLIENT_A],
    hotels: [],
    employees: [],
    settings: null,
    savedValues: emptySavedValues(),
    messageTemplates: [],
    cities: [],
    emailTemplates: [],
    roles: [],
  };
}

function jsonResponse(obj: unknown, status = 200): Response {
  const body = JSON.stringify(obj);
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (k: string) => (k.toLowerCase() === 'content-type' ? 'application/json' : null) },
    text: async () => body,
    json: async () => JSON.parse(body),
  } as unknown as Response;
}

function installFetch(data: Record<string, unknown>): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_input: unknown, init: RequestInit = {}) => {
      const method = (init.method ?? 'GET').toUpperCase();
      if (method === 'GET') {
        return jsonResponse({ ok: true, updatedAt: UPDATED_AT, data });
      }
      return jsonResponse({ ok: true, updatedAt: UPDATED_AT });
    }),
  );
}

type Captured = { level: 'error' | 'warn'; text: string };
let captured: Captured[] = [];

function isSerialisabilityWarning(text: string): boolean {
  const t = text.toLowerCase();
  return t.includes('non-serializable') || t.includes('non-serialisable');
}

function serialisabilityWarnings(): string[] {
  return captured
    .filter((c) => isSerialisabilityWarning(c.text))
    .map((c) => `[${c.level}] ${c.text}`);
}

function captureConsole(): void {
  captured = [];
  const origError = console.error;
  const origWarn = console.warn;
  vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
    captured.push({ level: 'error', text: args.map(String).join(' ') });
  });
  vi.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => {
    captured.push({ level: 'warn', text: args.map(String).join(' ') });
  });
  // Keep the originals reachable if a test needs to un-mid-flight.
  void origError;
  void origWarn;
}

async function bootStore(): Promise<AppStore> {
  const { store } = await import('@/shared/store/store');
  const { authLoggedIn } = await import('@/features/auth/authSlice');
  store.dispatch(
    authLoggedIn({
      uid: 'u1',
      displayName: 'Tester',
      email: 't@local',
      role: 'admin',
      companyId: 'company-1',
      company: null,
    }),
  );
  await vi.waitFor(
    () => {
      expect(store.getState().sync.hydrating).toBe(false);
      expect(store.getState().sync.status).toBe('saved');
    },
    { timeout: 3000 },
  );
  return store;
}

describe('serializableCheck enabled (ARCH-005)', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    localStorage.clear();
    installFetch(makeServerData());
    Object.defineProperty(window.navigator, 'onLine', { value: true, configurable: true });
    captureConsole();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('the store is configured with serializableCheck ON', async () => {
    // Positive control on the config itself: RTK does not expose middleware
    // directly, so we prove the flag is live by the positive-control test
    // below (a Date in state warns). Here we only assert the store builds.
    const store = await bootStore();
    expect(store).toBeTruthy();
    expect(typeof store.getState).toBe('function');
  });

  it('key user flows emit no serialisability warnings', async () => {
    const store = await bootStore();

    const { addClient } = await import('@/features/clients/clientsSlice');
    const { addBooking } = await import('@/features/bookings/bookingsSlice');
    const { addHotel } = await import('@/features/hotels/hotelsSlice');
    const { setTheme } = await import('@/features/theme/themeSlice');
    const { addNotification } = await import('@/features/notifications/notificationsSlice');
    const { exchangeRatesApi } = await import('@/features/exchangeRates/exchangeRatesApi');

    // CRUD edits across several slices.
    store.dispatch(addClient({ _id: NEW_CLIENT_ID, fullName: 'Bob', createdAt: UPDATED_AT }));
    store.dispatch(
      addBooking({
        _id: 'ffffffffffffffffffffffff',
        clientId: NEW_CLIENT_ID,
        clientName: 'Bob',
        hotelName: 'H2',
        bookingNumber: '2',
        createdAt: UPDATED_AT,
      } as never),
    );
    store.dispatch(addHotel({ _id: '999999999999999999999999', hotelName: 'Hotel X' } as never));

    // Non-array slices + RTK Query cache seeding (exercises the api reducers).
    store.dispatch(setTheme('dark'));
    store.dispatch(
      exchangeRatesApi.util.upsertQueryData('getRates', undefined, {
        base: 'USD',
        rates: { EUR: 0.9 },
        lastUpdated: UPDATED_AT,
        nextUpdate: UPDATED_AT,
        source: 'test',
      }),
    );

    // A REAL RTK Query request through fetchBaseQuery: its fulfilled action
    // carries `meta.baseQueryMeta` (the raw Response), which is only tolerated
    // because RTK's default `ignoredActionPaths` are preserved. If those were
    // overridden, this would warn.
    await store.dispatch(exchangeRatesApi.endpoints.getRates.initiate()).unwrap();

    // WebSocket-style notification push.
    store.dispatch(
      addNotification({
        _id: '111111111111111111111111',
        message: 'New booking',
        checkIn: '2025-06-02',
        read: false,
      } as never),
    );

    // Give the debounced cloud push + persistence middleware a chance to run.
    await vi.waitFor(() => expect(store.getState().sync.hydrating).toBe(false), { timeout: 3000 });
    await new Promise((r) => setTimeout(r, 900));

    expect(serialisabilityWarnings()).toEqual([]);
  });

  it('positive control: a Date stored in state DOES warn (guard is armed)', async () => {
    const store = await bootStore();
    const { setNotifications } = await import('@/features/notifications/notificationsSlice');

    // Deliberately violate serialisability to prove the middleware is watching.
    store.dispatch(setNotifications([{ _id: 'x', when: new Date() }] as never));

    expect(serialisabilityWarnings().length).toBeGreaterThan(0);
  });
});
