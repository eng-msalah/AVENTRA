// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { API_URL } from '@/shared/config';
import { apiFetch, currentUserRequest, loginRequest, setCsrfToken } from '@/shared/api/client';
import { clearLegacyCredentialStorage } from '@/shared/utils/auth/authStorage';

function response(body: unknown, ok = true): Response {
  return { ok, status: ok ? 200 : 401, json: async () => body } as Response;
}

describe('cookie API transport', () => {
  afterEach(() => { vi.unstubAllGlobals(); setCsrfToken(''); });

  it('sends cookies and a CSRF token only to unsafe API requests', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response({ ok: true }));
    vi.stubGlobal('fetch', fetchMock);
    setCsrfToken('csrf-value');
    await apiFetch(`${API_URL}/bookings`, { method: 'POST' });
    const [, apiInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(apiInit.credentials).toBe('include');
    expect(new Headers(apiInit.headers).get('X-CSRF-Token')).toBe('csrf-value');

    await apiFetch(`${new URL(API_URL).origin}/uploads/c/company/hotel-photos/photo.jpg`);
    const [, mediaInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(mediaInit.credentials).toBe('include');
    expect(new Headers(mediaInit.headers).has('X-CSRF-Token')).toBe(false);

    await apiFetch('https://external.example/upload', { method: 'POST' });
    const [, externalInit] = fetchMock.mock.calls[2] as [string, RequestInit];
    expect(externalInit.credentials).toBe('omit');
    expect(new Headers(externalInit.headers).has('X-CSRF-Token')).toBe(false);
  });

  it('login stores no access token and reload restoration reads cookie session metadata', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(response({ ok: true, user: { _id: 'u1', email: 'a@b.test', name: 'Agent', role: 'staff' }, csrfToken: 'csrf-1' }))
      .mockResolvedValueOnce(response({ ok: true, user: { _id: 'u1', email: 'a@b.test', name: 'Agent', role: 'staff' }, csrfToken: 'csrf-2' }));
    vi.stubGlobal('fetch', fetchMock);
    const login = await loginRequest('a@b.test', 'password');
    expect(login.ok).toBe(true);
    expect('token' in login).toBe(false);
    expect(localStorage.getItem('silvertours.session.v1')).toBeNull();
    const restored = await currentUserRequest();
    expect(restored.ok).toBe(true);
    expect(restored.user?.email).toBe('a@b.test');
    expect(fetchMock.mock.calls.every(([, init]) => (init as RequestInit).credentials === 'include')).toBe(true);
  });

  it('expired cookie restores signed-out result without retry loops', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response({ ok: false }, false));
    vi.stubGlobal('fetch', fetchMock);
    const restored = await currentUserRequest();
    expect(restored).toEqual({ ok: false });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('legacy migration removes only the old token-bearing key', () => {
    localStorage.setItem('silvertours.session.v1', '{"token":"old-secret"}');
    localStorage.setItem('silvertours.theme.v1', 'dark');
    clearLegacyCredentialStorage();
    expect(localStorage.getItem('silvertours.session.v1')).toBeNull();
    expect(localStorage.getItem('silvertours.theme.v1')).toBe('dark');
  });
});
