// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { AppStore } from '@/shared/store/store';

/**
 * ARCH-006 regression: per-collection delta sync.
 *
 * Exercises the REAL store + cloudSync wiring (not a stand-in) with `fetch`
 * stubbed, so both the push and the fetch side are verified against genuine
 * debounce/persistence timing:
 *
 *   - bootstrap hydration always pulls the FULL snapshot (no `?slices=`);
 *   - with delta sync on (the default), a single-collection edit pushes a
 *     payload that carries only that collection;
 *   - with VITE_DELTA_SYNC explicitly off, behaviour is byte-for-byte the
 *     legacy full snapshot (FRONTEND-005 kept this fallback);
 *   - a `state_updated` ping naming slices fetches only those (`?slices=...`)
 *     and never wipes the slices it did not ask for;
 *   - with the flag off, a ping's slices are ignored (full fetch = old clients).
 */

const CLIENT_A_ID = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const CLIENT_B_ID = 'bbbbbbbbbbbbbbbbbbbbbbbb';
const BOOKING_ID = 'cccccccccccccccccccccccc';
const NEW_CLIENT_ID = 'dddddddddddddddddddddddd';
const HOTEL_B_ID = 'eeeeeeeeeeeeeeeeeeeeeeee';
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

interface FetchCall {
  url: string;
  method: string;
  body: { data?: Record<string, unknown>; [k: string]: unknown } | undefined;
}

let calls: FetchCall[] = [];
let serverData: Record<string, unknown>;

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

function populatedSavedValues(prefix: string) {
  return {
    clientNames: [`${prefix}-client`],
    hotelNames: [`${prefix}-hotel`],
    employeeNames: [`${prefix}-employee`],
    driverNames: [`${prefix}-driver`],
    carModels: [`${prefix}-car`],
    tripTypes: [`${prefix}-trip`],
    bookingSources: [`${prefix}-source`],
    fromLocations: [`${prefix}-from`],
    toLocations: [`${prefix}-to`],
  };
}

/**
 * A populated server snapshot. It must be NON-empty: the app seeds default
 * message templates locally, so an empty server snapshot trips the first-run
 * "push my local data up" migration (`isPayloadEmpty && hasLocalData`) instead
 * of the steady-state delta push this suite exercises.
 */
function makeServerData(overrides: Record<string, unknown> = {}): Record<string, unknown> {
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
    ...overrides,
  };
}

function jsonResponse(obj: unknown) {
  return { ok: true, status: 200, json: async () => obj } as unknown as Response;
}

function installFetch(): void {
  calls = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: unknown, init: RequestInit = {}) => {
      const url = String(input);
      const method = (init.method ?? 'GET').toUpperCase();
      const body = init.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({ url, method, body });
      if (method === 'GET') {
        return jsonResponse({ ok: true, updatedAt: UPDATED_AT, data: serverData });
      }
      return jsonResponse({ ok: true, updatedAt: UPDATED_AT });
    }),
  );
}

function serverGets(): FetchCall[] {
  return calls.filter((c) => c.method === 'GET');
}

function serverPosts(): FetchCall[] {
  return calls.filter((c) => c.method === 'POST');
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

describe('cloudSync per-collection delta (ARCH-006)', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    localStorage.clear();
    serverData = makeServerData();
    installFetch();
    // happy-dom exposes navigator; ensure the push path is considered online.
    Object.defineProperty(window.navigator, 'onLine', { value: true, configurable: true });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('bootstrap hydration fetches the full snapshot (no slices param)', async () => {
    await bootStore();
    const gets = serverGets();
    expect(gets).toHaveLength(1);
    expect(gets[0].url.endsWith('/state')).toBe(true);
    expect(gets[0].url).not.toContain('slices=');
  });

  it('replaces stale local saved values with complete defaults when the cloud payload is absent', async () => {
    localStorage.setItem('silvertours.savedValues.v1', JSON.stringify(populatedSavedValues('stale')));
    delete serverData.savedValues;

    const store = await bootStore();
    const { createInitialSavedValuesState } = await import('@/features/savedValues/savedValuesSlice');

    expect(store.getState().savedValues).toEqual(createInitialSavedValuesState());
  });

  it('hydrates present fields and resets omitted fields from a partial saved values payload', async () => {
    localStorage.setItem('silvertours.savedValues.v1', JSON.stringify(populatedSavedValues('stale')));
    serverData.savedValues = {
      clientNames: [' cloud-client ', 42, ''],
      employeeNames: 'not-a-list',
      tripTypes: [42],
      bookingSources: [null],
      fromLocations: ['cloud-origin'],
    };

    const store = await bootStore();
    const { createInitialSavedValuesState } = await import('@/features/savedValues/savedValuesSlice');

    expect(store.getState().savedValues).toEqual({
      ...createInitialSavedValuesState(),
      clientNames: ['cloud-client'],
      fromLocations: ['cloud-origin'],
    });
  });

  it('hydrates every collection from a complete saved values payload without data loss', async () => {
    const complete = populatedSavedValues('cloud');
    serverData.savedValues = complete;

    const store = await bootStore();

    expect(store.getState().savedValues).toEqual(complete);
  });

  it('delta push carries only the changed collection', async () => {
    // Delta sync is ON by default (FRONTEND-005): no env stub needed.
    const store = await bootStore();
    const { addClient } = await import('@/features/clients/clientsSlice');

    store.dispatch(addClient({ _id: NEW_CLIENT_ID, fullName: 'Bob', createdAt: UPDATED_AT }));

    await vi.waitFor(() => expect(serverPosts()).toHaveLength(1), { timeout: 3000 });
    const body = serverPosts()[0].body!;
    expect(Object.keys(body.data!)).toEqual(['clients']);
  });

  it('legacy push sends the full snapshot when the flag is off', async () => {
    // FRONTEND-005: the default flipped to ON, so the legacy path must be
    // requested explicitly. This pins the documented compatibility fallback.
    vi.stubEnv('VITE_DELTA_SYNC', '0');
    const store = await bootStore();
    const { addClient } = await import('@/features/clients/clientsSlice');

    store.dispatch(addClient({ _id: NEW_CLIENT_ID, fullName: 'Bob', createdAt: UPDATED_AT }));

    await vi.waitFor(() => expect(serverPosts()).toHaveLength(1), { timeout: 3000 });
    const keys = Object.keys(serverPosts()[0].body!.data!);
    expect(keys).toHaveLength(17);
    expect(keys).toContain('bookings');
    expect(keys).toContain('hotels');
    expect(keys).toContain('settings');
  });

  it('a ping with slices fetches only those collections (and leaves others intact)', async () => {
    serverData = makeServerData();
    const store = await bootStore();
    expect(store.getState().bookings.bookings).toHaveLength(1);

    // Another device changed the clients collection.
    serverData.clients = [
      { _id: CLIENT_B_ID, fullName: 'Client B', phone: '222', createdAt: UPDATED_AT },
    ];
    const { requestCloudRefresh } = await import('@/shared/store/cloudSync');
    requestCloudRefresh(['clients']);

    await vi.waitFor(
      () => expect(serverGets().some((c) => c.url.includes('?slices=clients'))).toBe(true),
      { timeout: 3000 },
    );
    await vi.waitFor(
      () => expect(store.getState().clients.clients[0]?._id).toBe(CLIENT_B_ID),
      { timeout: 3000 },
    );
    // The collection we did NOT ask for must survive the delta fetch.
    expect(store.getState().bookings.bookings).toHaveLength(1);
    expect(store.getState().bookings.bookings[0]._id).toBe(BOOKING_ID);
  });

  it(
    'merges slices from pings that arrive while a refresh is throttled',
    async () => {
      serverData = makeServerData();
      const store = await bootStore();

      const { requestCloudRefresh } = await import('@/shared/store/cloudSync');

      // First ping fires immediately and starts the throttle window.
      serverData.clients = [
        { _id: CLIENT_B_ID, fullName: 'Client B', phone: '222', createdAt: UPDATED_AT },
      ];
      requestCloudRefresh(['clients']);
      await vi.waitFor(
        () => expect(serverGets().some((c) => c.url.includes('?slices=clients'))).toBe(true),
        { timeout: 3000 },
      );

      // Two more pings land inside the throttle window; neither may be dropped.
      const before = serverGets().length;
      serverData.hotels = [{ _id: HOTEL_B_ID, hotelName: 'Hotel B' }];
      requestCloudRefresh(['hotels']);
      requestCloudRefresh(['clients']);

      await vi.waitFor(
        () => {
          const merged = serverGets()
            .slice(before)
            .find((c) => c.url.includes('?slices='));
          expect(merged?.url).toContain('hotels');
          expect(merged?.url).toContain('clients');
        },
        { timeout: 6000 },
      );

      // The merged fetch still leaves untouched collections intact.
      expect(store.getState().bookings.bookings).toHaveLength(1);
    },
    10000,
  );

  it('legacy client ignores ping slices and re-pulls the full snapshot', async () => {
    // Flag off: slices from a new server must not narrow the fetch.
    vi.stubEnv('VITE_DELTA_SYNC', '0');
    const store = await bootStore();
    const before = serverGets().length;

    const { requestCloudRefresh } = await import('@/shared/store/cloudSync');
    requestCloudRefresh(['clients']);

    await vi.waitFor(
      () => expect(serverGets().length).toBeGreaterThan(before),
      { timeout: 3000 },
    );
    const lastGet = serverGets()[serverGets().length - 1];
    expect(lastGet.url).not.toContain('slices=');
    expect(store.getState().sync.status).toBe('saved');
  });
});
