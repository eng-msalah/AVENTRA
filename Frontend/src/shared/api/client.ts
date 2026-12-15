import { API_URL, CLOUD_TIMEOUT_MS } from '@/shared/config';
import type { AuthUser } from '@/shared/types';

export interface ApiResponse { ok: boolean; error?: string; code?: string; authRequired?: boolean; data?: unknown; [key: string]: unknown }
export interface ServerUser { _id: string; email: string; name: string; fullName?: string; position?: string; phone?: string; role: string; active?: boolean; companyId?: string | null }
export interface ServerCompany { id: string; name: string; logoText?: string; logoUrl?: string }
export interface LoginResponse extends ApiResponse { user?: ServerUser; company?: ServerCompany | null; csrfToken?: string }

let csrfToken = '';
const unsafe = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
export function setCsrfToken(value: unknown): void { csrfToken = typeof value === 'string' ? value : ''; }
export function addCsrfHeader(headers: Headers, url: string, method: string): Headers {
  const target = new URL(url, API_URL);
  const base = new URL(API_URL);
  const apiEndpoint = target.origin === base.origin &&
    (target.pathname === base.pathname || target.pathname.startsWith(`${base.pathname.replace(/\/$/, '')}/`));
  if (apiEndpoint && unsafe.has(method.toUpperCase()) && csrfToken) headers.set('X-CSRF-Token', csrfToken);
  return headers;
}

/** Fetch wrapper: credentials and CSRF are attached only to the configured API origin. */
export async function apiFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const target = new URL(url, window.location.href);
  const base = new URL(API_URL, window.location.href);
  const trustedApiOrigin = target.origin === base.origin;
  const method = (options.method || 'GET').toUpperCase();
  const headers = new Headers(options.headers);
  addCsrfHeader(headers, url, method);
  return fetch(url, { ...options, headers, credentials: trustedApiOrigin ? 'include' : (options.credentials || 'omit') });
}

export function toAuthUser(u: ServerUser, company?: ServerCompany | null): AuthUser {
  return { uid: u._id, email: u.email, displayName: u.fullName || u.name || '', emailVerified: true,
    role: (u.role === 'admin' || u.role === 'superadmin' ? u.role : 'staff') as AuthUser['role'],
    companyId: u.companyId ?? company?.id ?? null, company: company ? { ...company } : null };
}

function fetchWithTimeout(url: string, options: RequestInit, timeoutMs = CLOUD_TIMEOUT_MS): Promise<Response> {
  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  return apiFetch(url, { ...options, signal: ctrl.signal }).finally(() => clearTimeout(timer));
}

export async function postJson(endpoint: string, body: Record<string, unknown>, _credentials: RequestCredentials = 'include'): Promise<ApiResponse> {
  const res = await fetchWithTimeout(`${API_URL}${endpoint}`, { method: 'POST', headers: { 'Content-Type': 'application/json;charset=utf-8' }, body: JSON.stringify(body) });
  if (!res.ok) return { ok: false, code: 'GENERIC', error: `HTTP ${res.status}` };
  return await res.json() as ApiResponse;
}

export async function authedFetch(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', endpoint: string, body?: Record<string, unknown>): Promise<ApiResponse> {
  let res: Response;
  try { res = await fetchWithTimeout(`${API_URL}${endpoint}`, { method, headers: { 'Content-Type': 'application/json;charset=utf-8' }, body: body ? JSON.stringify(body) : undefined }); }
  catch (err) { return { ok: false, code: 'NETWORK_ERROR', error: err instanceof Error ? err.message : 'Network error' }; }
  const json = await res.json().catch(() => null) as ApiResponse | null;
  if (!res.ok || !json) return { ok: false, code: json?.code || 'GENERIC', error: json?.error || `HTTP ${res.status}`, authRequired: json?.authRequired };
  return json;
}

export async function loginRequest(email: string, password: string): Promise<LoginResponse> {
  let res: Response;
  try { res = await fetchWithTimeout(`${API_URL}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json;charset=utf-8' }, body: JSON.stringify({ email, password }) }); }
  catch (err) { return { ok: false, code: 'NETWORK_ERROR', error: err instanceof Error ? err.message : 'Network error' }; }
  if (!res.ok) { const json = await res.json().catch(() => null) as ApiResponse | null; return { ok: false, code: json?.code || 'GENERIC', error: json?.error || `HTTP ${res.status}` }; }
  const json = await res.json() as LoginResponse; setCsrfToken(json.csrfToken); return json;
}

export async function currentUserRequest(): Promise<{ ok: boolean; user?: ServerUser; company?: ServerCompany | null }> {
  try {
    const res = await fetchWithTimeout(`${API_URL}/auth/me`, {});
    if (!res.ok) { setCsrfToken(''); return { ok: false }; }
    const json = await res.json() as { ok?: boolean; user?: ServerUser; company?: ServerCompany | null; csrfToken?: string };
    setCsrfToken(json.csrfToken); return { ok: Boolean(json.ok && json.user), user: json.user, company: json.company };
  } catch { setCsrfToken(''); return { ok: false }; }
}

export async function logoutRequest(): Promise<void> {
  try { await postJson('/auth/logout', {}); } catch { /* local sign-out still completes offline */ } finally { setCsrfToken(''); }
}

