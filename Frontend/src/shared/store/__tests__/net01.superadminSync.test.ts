// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { AppStore } from '@/shared/store/store';
import type { AuthUser } from '@/shared/types';

/**
 * NET-01 regression: /api/state is tenant-scoped, so an authenticated
 * superadmin session (no companyId) must never start tenant hydration or
 * issue a tenant-state POST. Ordinary admin/staff sessions keep syncing.
 */

const UPDATED_AT = '2025-06-01T00:00:00.000Z';
const CLIENT_ID = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const NEW_CLIENT_ID = 'bbbbbbbbbbbbbbbbbbbbbbbb';

interface FetchCall {
  url: string;
  method: string;
  body: { data?: Record<string, unknown>; [k: string]: unknown } | undefined;
}

let calls: FetchCall[] = [];

const SERVER_DATA = {
  bookings: [],
  transfers: [],
  cars: [],
  providers: [],
  excursions: [],
  airlines: [],
  flights: [],
  inquiries: [],
  clients: [{ _id: CLIENT_ID, fullName: 'Client A', phone: '111', createdAt: UPDATED_AT }],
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

function jsonResponse(obj: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => obj,
  } as unknown as Response;
}

function installFetch(): void {
  calls = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: unknown, init: RequestInit = {}) => {
      const url = String(input);
      const method = (init.method ?? 'GET').toUpperCase();
      calls.push({ url, method, body: init.body ? JSON.parse(String(init.body)) : undefined });
      if (method === 'GET') {
        return jsonResponse({ ok: true, updatedAt: UPDATED_AT, data: SERVER_DATA });
      }
      return jsonResponse({ ok: true, updatedAt: UPDATED_AT });
    }),
  );
}

function user(role: AuthUser['role'], companyId: string | null): AuthUser {
  return {
    uid: 'u1',
    displayName: 'Tester',
    email: 't@local',
    role,
    companyId,
    company: null,
  };
}

async function bootStore(authedUser: AuthUser): Promise<AppStore> {
  const { store } = await import('@/shared/store/store');
  const { authLoggedIn } = await import('@/features/auth/authSlice');
  store.dispatch(authLoggedIn(authedUser));
  return store;
}

describe('NET-01 superadmin tenant-sync guard', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    localStorage.clear();
    installFetch();
    Object.defineProperty(window.navigator, 'onLine', { value: true, configurable: true });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('never fetches or posts tenant state for a superadmin session', async () => {
    const store = await bootStore(user('superadmin', null));
    const { requestCloudRefresh, flushPendingPush, requestPush } = await import('@/shared/store/cloudSync');
    const { addClient } = await import('@/features/clients/clientsSlice');

    store.dispatch(
      addClient({ _id: NEW_CLIENT_ID, fullName: 'Bob', phone: '222', createdAt: UPDATED_AT }),
    );
    requestPush();
    flushPendingPush();
    requestCloudRefresh(['clients']);
    await new Promise((resolve) => setTimeout(resolve, 750));

    expect(calls).toEqual([]);
  });

  it.each(['admin', 'staff'] as const)(
    'keeps tenant hydration and push working for %s',
    async (role) => {
      const store = await bootStore(user(role, 'company-1'));
      await vi.waitFor(
        () => {
          expect(store.getState().sync.hydrating).toBe(false);
          expect(store.getState().sync.status).toBe('saved');
        },
        { timeout: 3000 },
      );

      expect(calls.filter((c) => c.method === 'GET')).toHaveLength(1);
      expect(store.getState().clients.clients[0]?._id).toBe(CLIENT_ID);

      const { addClient } = await import('@/features/clients/clientsSlice');
      store.dispatch(
        addClient({ _id: NEW_CLIENT_ID, fullName: 'Bob', phone: '222', createdAt: UPDATED_AT }),
      );

      await vi.waitFor(
        () => expect(calls.filter((c) => c.method === 'POST')).toHaveLength(1),
        { timeout: 3000 },
      );
      const post = calls.find((c) => c.method === 'POST');
      expect(post?.url.endsWith('/state')).toBe(true);
      expect(post?.body?.data).toHaveProperty('clients');
      expect(store.getState().sync.status).toBe('saved');
    },
  );
});
