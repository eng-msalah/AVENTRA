// @vitest-environment happy-dom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import settingsReducer from '@/features/settings/settingsSlice';
import exchangeRatesReducer from '@/features/exchangeRates/exchangeRatesSlice';
import { exchangeRatesApi } from '@/features/exchangeRates/exchangeRatesApi';
import { superAdminApi } from '@/features/superadmin/superAdminApi';
import { useAgencyReport } from '../useAgencyReport';

function makeStore() {
  return configureStore({
    reducer: {
      settings: settingsReducer,
      exchangeRates: exchangeRatesReducer,
      [exchangeRatesApi.reducerPath]: exchangeRatesApi.reducer,
      [superAdminApi.reducerPath]: superAdminApi.reducer,
    },
    middleware: (getDefault) =>
      getDefault().concat(
        exchangeRatesApi.middleware,
        superAdminApi.middleware,
      ),
  });
}

let reportCalls = 0;
let ratesCalls = 0;

/**
 * The rate source is external (open.er-api.com). Here it always fails so
 * `slice.data` stays `null` — the state the Super Admin panel hit in the wild.
 * The report endpoint succeeds, so any extra report request can only come from
 * the effect re-running, not from a retry.
 */
function installFetchMock() {
  reportCalls = 0;
  ratesCalls = 0;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.href
            : input.url;
      if (url.includes('open.er-api.com')) {
        ratesCalls += 1;
        throw new TypeError('Failed to fetch');
      }
      if (url.includes('/superadmin/report')) {
        reportCalls += 1;
        return {
          ok: true,
          status: 200,
          json: async () => ({ ok: true, data: {} }),
        } as unknown as Response;
      }
      return { ok: false, status: 404, json: async () => null } as unknown as Response;
    }),
  );
}

function Probe() {
  const { status } = useAgencyReport();
  return <div data-status={status} />;
}

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

const hosts: HTMLElement[] = [];
const roots: Root[] = [];

function unmountAll() {
  for (const root of roots.splice(0)) act(() => root.unmount());
  for (const host of hosts.splice(0)) host.remove();
}

afterEach(() => {
  unmountAll();
  vi.unstubAllGlobals();
});

describe('useAgencyReport', () => {
  it('issues exactly one report request while exchange rates are unavailable', async () => {
    installFetchMock();
    const store = makeStore();
    const host = document.createElement('div');
    document.body.appendChild(host);
    hosts.push(host);
    const root = createRoot(host);
    roots.push(root);

    await act(async () => {
      root.render(
        <Provider store={store}>
          <Probe />
        </Provider>,
      );
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 250));
    });

    expect(ratesCalls).toBeGreaterThan(0);
    expect(reportCalls).toBe(1);
  });
});
