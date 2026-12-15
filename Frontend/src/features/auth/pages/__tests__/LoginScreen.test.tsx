// @vitest-environment happy-dom
import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

import { LoginScreen } from '../LoginScreen';
import { FLIGHT_PATH } from '../TravelIllustration';
import authReducer, { authLoggedIn, authLogoutLocal } from '@/features/auth/authSlice';
import settingsReducer from '@/features/settings/settingsSlice';
import { API_URL } from '@/shared/config';
import { DEFAULT_LANGUAGE, loadLanguage, translate } from '@/shared/i18n';

const SESSION_KEY = 'silvertours.session.v1';
const t = (key: string) => translate(DEFAULT_LANGUAGE, key);

/** Minimal store: the login screen only reads auth + settings. */
function makeStore() {
  return configureStore({ reducer: { auth: authReducer, settings: settingsReducer } });
}

type TestStore = ReturnType<typeof makeStore>;

// Roots must be unmounted between tests: LoginScreen registers a window-level
// keydown listener, and a leaked one would answer the next test's shortcut.
let roots: ReturnType<typeof createRoot>[] = [];

function mount(store: TestStore) {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => {
    root.render(
      <Provider store={store}>
        <MemoryRouter initialEntries={['/login']}>
          <Routes>
            <Route path="/login" element={<LoginScreen />} />
            <Route path="/" element={<div data-testid="dashboard">dashboard</div>} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );
  });
  return host;
}

// React tracks <input> value through a native setter, so a plain `.value = x`
// + dispatchEvent does not fire onChange (same trick as the ModernSelect test).
function typeInto(input: HTMLInputElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    'value',
  )?.set;
  act(() => {
    if (setter) setter.call(input, value);
    else input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

function submitForm(host: HTMLElement): void {
  act(() => {
    host
      .querySelector('form')
      ?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
}

async function fillAndSubmit(
  host: HTMLElement,
  email: string,
  password: string,
): Promise<void> {
  const emailInput = host.querySelector('#login-email') as HTMLInputElement;
  const passwordInput = host.querySelector('#login-password') as HTMLInputElement;
  typeInto(emailInput, email);
  typeInto(passwordInput, password);
  await act(async () => {
    submitForm(host);
  });
}

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as unknown as Response;
}

const LOGIN_OK = {
  ok: true,
  csrfToken: 'csrf-session-bound-value',
  expiresIn: 3600,
  user: {
    _id: 'u1',
    email: 'agent@agency.com',
    name: 'Test Agent',
    role: 'admin',
    companyId: 'c1',
  },
  company: { id: 'c1', name: 'Test Agency', logoText: 'TA' },
};

let fetchMock: ReturnType<typeof vi.fn>;

beforeAll(async () => {
  await loadLanguage(DEFAULT_LANGUAGE);
});

beforeEach(() => {
  window.localStorage.clear();
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  act(() => {
    roots.forEach((root) => root.unmount());
  });
  roots = [];
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('LoginScreen — mission-control design', () => {
  it('renders the new two-column console with the animated flight map', () => {
    const store = makeStore();
    act(() => {
      store.dispatch(authLogoutLocal({ reason: null }));
    });
    const host = mount(store);

    expect(host.querySelector('.login-page')).not.toBeNull();
    expect(host.querySelector('.login-showcase')).not.toBeNull();
    expect(host.querySelector('.login-panel')).not.toBeNull();
    // The design's artwork, as real JSX/SVG (no iframe, no raw HTML injection).
    expect(host.querySelector('.login-map__svg')).not.toBeNull();
    expect(host.querySelector('.login-map__svg animateMotion')).not.toBeNull();
    // No leftover markup from the previous glassmorphism screen.
    expect(host.querySelector('.login-panel__glass')).toBeNull();
    expect(host.querySelector('iframe')).toBeNull();
  });

  it('renders decoded, marker-anchored telemetry labels on the flight map', () => {
    const host = mount(makeStore());
    const labels = Array.from(host.querySelectorAll('.login-map__label'));
    expect(labels.map((l) => l.textContent)).toEqual([
      "LON 00\u00b007'W \u2022 LHR",
      'WP-01 \u2022 36,000 FT',
      'WP-02 \u2022 MACH 0.84',
      "LAT 25\u00b015'N \u2022 DXB",
    ]);
    // Regression: the copy used to sit in JSX text children, where the
    // \u escapes rendered literally ("WP-01 \\u2022 36,000 FT").
    expect(host.textContent).not.toContain('\\u');
    // Each label is anchored to its marker (centre/end), not left-aligned
    // at the design's raw coordinates, which put the waypoint codes on the
    // flight arc itself.
    expect(labels.map((l) => l.getAttribute('text-anchor'))).toEqual([
      null,
      'middle',
      'middle',
      'end',
    ]);
  });

  it('keeps every plotted point on the flight arc', () => {
    const host = mount(makeStore());
    const svg = host.querySelector('.login-map__svg') as SVGSVGElement;

    // Cubic bezier sampled straight from the route string, so the test
    // stays honest if the route is ever re-tuned.
    const p = (FLIGHT_PATH.match(/-?\d+(?:\.\d+)?/g) as string[]).map(Number);
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = [
      [p[0], p[1]],
      [p[2], p[3]],
      [p[4], p[5]],
      [p[6], p[7]],
    ];
    const onPath = (cx: number, cy: number) => {
      let best = Infinity;
      for (let i = 0; i <= 500; i++) {
        const t = i / 500;
        const u = 1 - t;
        const x = u ** 3 * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t ** 3 * x3;
        const y = u ** 3 * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t ** 3 * y3;
        best = Math.min(best, Math.hypot(x - cx, y - cy));
      }
      return best;
    };

    // Dashed halos are the mid-route waypoints; the filled dots are the
    // two gateways, which are the arc's endpoints. Only direct children
    // of the <svg> count — the plane's engine dot lives in a nested <g>.
    const plotted = Array.from(svg.querySelectorAll('circle'))
      .filter((c) => c.parentElement === (svg as Element))
      .filter(
        (c) =>
          c.getAttribute('stroke-dasharray') === '2 2' || c.getAttribute('fill') === '#4fdbc8',
      )
      .map((c) => [Number(c.getAttribute('cx')), Number(c.getAttribute('cy'))] as const);
    expect(plotted).toHaveLength(4);
    for (const [cx, cy] of plotted) {
      expect(onPath(cx, cy), `point ${cx},${cy} sits off the flight arc`).toBeLessThan(0.75);
    }
  });

  it('shows the Aviora product brand instead of the agency logo', () => {
    const host = mount(makeStore());
    const mark = host.querySelector('.login-brand__logo') as HTMLImageElement;
    expect(mark.tagName).toBe('IMG');
    // Vitest inlines the SVG as a data URI; the build emits a hashed asset.
    expect(mark.getAttribute('src')).toMatch(/aviora|^data:image\/svg\+xml/);
    expect(host.querySelector('.login-brand__name')?.textContent).toBe('AVIORA');
    // The tenant initials badge is gone.
    expect(host.querySelector('.login-brand__logo--text')).toBeNull();
  });

  it('credits the agency in the footer and drops the portal label', () => {
    const host = mount(makeStore());
    expect(host.textContent).toContain('Silver Tours');
    // The brand row is the product mark only — no "Agency Portal" caption.
    expect(host.querySelector('.login-brand__divider')).toBeNull();
    expect(host.querySelector('.login-brand__label')).toBeNull();
  });

  it('renders remember-me as a real checkbox with the custom design box', () => {
    const host = mount(makeStore());
    const label = host.querySelector('.login-remember') as HTMLLabelElement;
    const input = label.querySelector('.login-checkbox__input') as HTMLInputElement;
    expect(input.type).toBe('checkbox');
    expect(label.querySelector('.login-checkbox__box')).not.toBeNull();
    expect(input.checked).toBe(false);
    act(() => {
      input.click();
    });
    expect(input.checked).toBe(true);
  });

  it('keeps the language toggle working', () => {
    const store = makeStore();
    const host = mount(store);
    const toggle = host.querySelector('.login-panel__lang') as HTMLButtonElement;
    act(() => {
      toggle.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(store.getState().settings.lang).toBe('en');
  });

  it('keeps the super-admin mode toggle and its headings', () => {
    const host = mount(makeStore());
    expect(host.textContent).toContain(t('auth.login.consoleHeading'));
    const toggle = host.querySelector('.login-superadmin') as HTMLButtonElement;
    act(() => {
      toggle.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(host.textContent).toContain(t('auth.login.superadminHeading'));
    expect(host.textContent).toContain(t('auth.login.superadminBack'));
  });

  it('toggles password visibility', () => {
    const host = mount(makeStore());
    const input = host.querySelector('#login-password') as HTMLInputElement;
    expect(input.type).toBe('password');
    const toggle = host.querySelector('.login-visibility') as HTMLButtonElement;
    act(() => {
      toggle.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect((host.querySelector('#login-password') as HTMLInputElement).type).toBe('text');
  });

  it('binds both credential fields to the login payload field names', () => {
    const host = mount(makeStore());
    expect((host.querySelector('#login-email') as HTMLInputElement).name).toBe('email');
    expect((host.querySelector('#login-password') as HTMLInputElement).name).toBe('password');
  });

  it('blocks submission on empty credentials without hitting the backend', async () => {
    const host = mount(makeStore());
    await act(async () => {
      submitForm(host);
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(host.querySelector('.login-alert--error')?.textContent).toContain(
      t('auth.invalidEmail'),
    );
  });
});

describe('LoginScreen — backend contract is unchanged', () => {
  it('POSTs { email, password } to /api/auth/login', async () => {
    fetchMock.mockResolvedValue(jsonResponse(LOGIN_OK));
    const store = makeStore();
    act(() => {
      store.dispatch(authLogoutLocal({ reason: null }));
    });
    const host = mount(store);

    await fillAndSubmit(host, '  agent@agency.com  ', 'secret123');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${API_URL}/auth/login`);
    expect(init.method).toBe('POST');
    expect(init.body).toBe(JSON.stringify({ email: 'agent@agency.com', password: 'secret123' }));
    // Login is unauthenticated: no Authorization header is sent.
    expect((init.headers as Record<string, string>).Authorization).toBeUndefined();
  });

  it('stores only non-secret auth metadata and navigates to the dashboard on success', async () => {
    fetchMock.mockResolvedValue(jsonResponse(LOGIN_OK));
    const store = makeStore();
    act(() => {
      store.dispatch(authLogoutLocal({ reason: null }));
    });
    const host = mount(store);

    await fillAndSubmit(host, 'agent@agency.com', 'secret123');

    expect(window.localStorage.getItem(SESSION_KEY)).toBeNull();
    const state = store.getState().auth;
    expect(JSON.stringify(state)).not.toContain('jwt');
    expect(state.user?.email).toBe('agent@agency.com');
    expect(state.user?.role).toBe('admin');
    expect(state.user?.company?.name).toBe('Test Agency');
    expect(store.getState().auth.status).toBe('authenticated');
    // The session company seeds the tenant branding, as before.
    expect(store.getState().settings.agency.name).toBe('Test Agency');
    // <Navigate to="/" /> replaced the screen.
    expect(host.querySelector('[data-testid="dashboard"]')).not.toBeNull();
  });

  it('maps AUTHENTICATION_ERROR to the invalid-credentials message', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ ok: false, code: 'AUTHENTICATION_ERROR', error: 'Invalid email or password' }, 401),
    );
    const host = mount(makeStore());

    await fillAndSubmit(host, 'agent@agency.com', 'wrong-password');

    expect(host.querySelector('.login-alert--error')?.textContent).toContain(
      t('auth.invalidCredentials'),
    );
    expect(host.querySelector('[data-testid="dashboard"]')).toBeNull();
    expect(window.localStorage.getItem(SESSION_KEY)).toBeNull();
  });

  it('maps NETWORK_ERROR to the network message', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    const host = mount(makeStore());

    await fillAndSubmit(host, 'agent@agency.com', 'secret123');

    expect(host.querySelector('.login-alert--error')?.textContent).toContain(
      t('auth.networkError'),
    );
  });

  it('disables the submit button and ignores repeat submissions while in flight', async () => {
    let release: (() => void) | undefined;
    fetchMock.mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          release = () => resolve(jsonResponse(LOGIN_OK));
        }),
    );
    const host = mount(makeStore());

    const emailInput = host.querySelector('#login-email') as HTMLInputElement;
    typeInto(emailInput, 'agent@agency.com');
    typeInto(host.querySelector('#login-password') as HTMLInputElement, 'secret123');

    // First click: request in flight.
    let pending: Promise<void> | undefined;
    act(() => {
      submitForm(host);
      pending = Promise.resolve().then(() => {});
    });
    expect((host.querySelector('.login-submit') as HTMLButtonElement).disabled).toBe(true);
    expect(host.querySelector('.login-submit .spinner')).not.toBeNull();

    // Second click while still in flight must not fire a second request.
    await act(async () => {
      submitForm(host);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      release?.();
      await pending;
    });
  });

  it('submits on Ctrl/Cmd + Enter from anywhere on the page', async () => {
    fetchMock.mockResolvedValue(jsonResponse(LOGIN_OK));
    const host = mount(makeStore());
    typeInto(host.querySelector('#login-email') as HTMLInputElement, 'agent@agency.com');
    typeInto(host.querySelector('#login-password') as HTMLInputElement, 'secret123');

    await act(async () => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }),
      );
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_URL}/auth/login`);
  });

  it('shows the session-expired notice when the backend rejected the session', () => {
    const store = makeStore();
    act(() => {
      store.dispatch(authLoggedIn({
        uid: 'u1',
        email: 'agent@agency.com',
        displayName: 'Test Agent',
        emailVerified: true,
        role: 'staff',
        companyId: 'c1',
        company: null,
      }));
    });
    act(() => {
      store.dispatch(authLogoutLocal({ reason: 'expired' }));
    });
    const host = mount(store);

    expect(host.querySelector('.login-alert')?.textContent).toContain(t('auth.sessionExpired'));
  });
});
