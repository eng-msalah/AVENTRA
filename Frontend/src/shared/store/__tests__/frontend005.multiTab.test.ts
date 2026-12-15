// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { AppStore } from '@/shared/store/store';

/**
 * FRONTEND-005 integration: multi-tab refresh.
 *
 * FRONTEND-005's premise was that every `state_updated` ping re-pulled the
 * whole dataset. ARCH-006 already added collection descriptors, so this suite
 * pins the acceptance criteria now that delta sync is the DEFAULT:
 *
 *   - an edit made in tab A reaches tab B through a TARGETED fetch
 *     (`GET /api/state?slices=clients`), never a full re-pull;
 *   - a change to an unrelated collection causes no full re-pull either;
 *   - tab B's state converges with the server, and collections it did not ask
 *     for are left intact (state stays consistent across tabs).
 *
 * Each "tab" is a fully independent module graph (fresh `cloudSync` module
 * state + its own Redux store), which is exactly what two browser tabs are.
 * They share one fake `/api/state` backend that records every request.
 */

const CLIENT_A_ID = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const CLIENT_B_ID = 'bbbbbbbbbbbbbbbbbbbbbbbb';
const BOOKING_ID = 'cccccccccccccccccccccccc';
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

/** The shared fake backend both tabs talk to. */
let serverData: Record<string, unknown>;
let gets: string[] = [];
let posts: { url: string; body: { data?: Record<string, unknown> } }[] = [];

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
    savedValues: {
      clientNames: [],
      hotelNames: [],
      employeeNames: [],
      driverNames: [],
      carModels: [],
      tripTypes: [],
      bookingSources: [],
      fromLocations: [],
      toLocations: [],
    },
    messageTemplates: [],
    cities: [],
    emailTemplates: [],
    roles: [],
  };
}

function jsonResponse(obj: unknown) {
  return { ok: true, status: 200, json: async () => obj } as unknown as Response;
}

/** Full-snapshot GETs = `GET /state` with no `?slices=` (i.e. a whole re-pull). */
function fullPulls(): string[] {
  return gets.filter((u) => !u.includes('slices='));
}

/** Targeted GETs = `GET /state?slices=...`. */
function targetedPulls(): string[] {
  return gets.filter((u) => u.includes('slices='));
}

/**
 * Boots an independent tab: a brand-new module registry (so `cloudSync`'s
 * module-level state is not shared) plus its own Redux store, hydrated from
 * the shared fake backend.
 */
async function bootTab(): Promise<AppStore> {
  vi.resetModules();
  gets = [];
  posts = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: unknown, init: RequestInit = {}) => {
      const url = String(input);
      const method = (init.method ?? 'GET').toUpperCase();
      if (method === 'GET') {
        gets.push(url);
        return jsonResponse({ ok: true, updatedAt: UPDATED_AT, data: serverData });
      }
      posts.push({ url, body: init.body ? JSON.parse(String(init.body)) : {} });
      return jsonResponse({ ok: true, updatedAt: UPDATED_AT });
    }),
  );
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

/**
 * Simulates the WS `state_updated` ping for one company, exactly as
 * `useNotificationsWs.ts` delivers it to `requestCloudRefresh`.
 */
async function ping(slices: string[] | undefined): Promise<void> {
  const { requestCloudRefresh } = await import('@/shared/store/cloudSync');
  requestCloudRefresh(slices);
}

describe('FRONTEND-005 multi-tab: targeted refresh after an edit', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    localStorage.clear();
    serverData = makeServerData();
    Object.defineProperty(window.navigator, 'onLine', { value: true, configurable: true });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('an edit in tab A updates tab B with a targeted fetch, not a full re-pull', async () => {
    // ---- Tab A: the user creates a client. ----
    const tabA = await bootTab();
    const { addClient } = await import('@/features/clients/clientsSlice');
    tabA.dispatch(addClient({ _id: CLIENT_B_ID, fullName: 'Bob', phone: '222', createdAt: UPDATED_AT }));

    // Tab A's debounced push lands on the shared backend carrying ONLY the
    // collection that changed — that is what the server turns into the ping's
    // change descriptor.
    await vi.waitFor(() => expect(posts).toHaveLength(1), { timeout: 3000 });
    expect(Object.keys(posts[0].body.data ?? {})).toEqual(['clients']);

    // Apply the push to the backend, as POST /api/state would.
    serverData = {
      ...serverData,
      clients: [
        CLIENT_A,
        { _id: CLIENT_B_ID, fullName: 'Bob', phone: '222', createdAt: UPDATED_AT },
      ],
    };

    // ---- Tab B: an independent tab, already hydrated, receives the ping. ----
    const tabB = await bootTab();
    expect(tabB.getState().clients.clients[0]?._id).toBe(CLIENT_A_ID);
    const bootstrapFullPulls = fullPulls().length;
    expect(bootstrapFullPulls).toBe(1); // initial hydration only

    await ping(['clients']);

    // TARGETED fetch — not `GET /state` with no slices.
    await vi.waitFor(() => expect(targetedPulls().length).toBeGreaterThan(0), { timeout: 3000 });
    expect(targetedPulls()[0]).toContain('slices=clients');

    // No full re-pull happened beyond the bootstrap.
    expect(fullPulls().length).toBe(bootstrapFullPulls);

    // State converges: tab B now shows tab A's record.
    await vi.waitFor(
      () => expect(tabB.getState().clients.clients.some((c) => c._id === CLIENT_B_ID)).toBe(true),
      { timeout: 3000 },
    );
    // ...and the unrelated collection it did not ask for survived.
    expect(tabB.getState().bookings.bookings).toHaveLength(1);
    expect(tabB.getState().bookings.bookings[0]._id).toBe(BOOKING_ID);
  });

  it('an unrelated change triggers no full re-pull and leaves other slices intact', async () => {
    const tabB = await bootTab();
    expect(tabB.getState().clients.clients[0]?._id).toBe(CLIENT_A_ID);
    expect(tabB.getState().bookings.bookings).toHaveLength(1);
    const bootstrapFullPulls = fullPulls().length;

    // A different device changed ONLY the bookings collection.
    serverData = {
      ...serverData,
      bookings: [{ ...BOOKING, bookingNumber: '2' }],
    };
    await ping(['bookings']);

    await vi.waitFor(() => expect(targetedPulls().length).toBeGreaterThan(0), { timeout: 3000 });
    expect(targetedPulls()[0]).toContain('slices=bookings');

    // The whole dataset was never re-pulled.
    expect(fullPulls().length).toBe(bootstrapFullPulls);

    // The edit landed, and the slice we did not ask for was untouched.
    await vi.waitFor(
      () => expect(tabB.getState().bookings.bookings[0].bookingNumber).toBe('2'),
      { timeout: 3000 },
    );
    expect(tabB.getState().clients.clients[0]?._id).toBe(CLIENT_A_ID);
  });

  it('a descriptor-less ping (legacy server) still falls back to a full pull', async () => {
    const tabB = await bootTab();
    const bootstrapFullPulls = fullPulls().length;

    await ping(undefined);

    await vi.waitFor(() => expect(fullPulls().length).toBeGreaterThan(bootstrapFullPulls), {
      timeout: 3000,
    });
    expect(targetedPulls()).toHaveLength(0);
    expect(tabB.getState().sync.status).toBe('saved');
  });
});
