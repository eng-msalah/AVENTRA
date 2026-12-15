/**
 * Backend API configuration for MERN stack.
 * Set via environment variable VITE_API_URL (see .env.example) to pin a fixed
 * or remote backend. Without it, production builds default to the Railway
 * deployment and development derives the API base from the host the page is
 * served from (same host, port 8000), so local dev keeps working whether you
 * browse via `localhost` or any machine IP.
 *
 * This module is the only place the web app reads the environment: every
 * build-time flag and every `VITE_*` value is resolved here and handed to the
 * rest of the app as a plain constant.
 */

/**
 * True when the app runs in Vite's development mode.
 *
 * Vite exposes it as a build-time flag; the app reads it from here so this
 * module stays the single place that touches the environment.
 */
export const IS_DEV: boolean = Boolean(import.meta.env?.DEV);

const PRODUCTION_API_URL = 'https://aventra.up.railway.app/api';

function detectApiUrl(): string {
  if (import.meta.env.PROD) {
    return PRODUCTION_API_URL;
  }
  if (typeof window !== 'undefined') {
    return `${window.location.protocol}//${window.location.hostname}:8000/api`;
  }
  return 'http://localhost:8000/api';
}

export const API_URL: string =
  (import.meta.env.VITE_API_URL as string | undefined)?.trim() || detectApiUrl();

/** WebSocket URL derived from the API URL (replaces /api with /ws). */
export const WS_URL: string =
  API_URL.replace(/\/api\/?$/, '').replace(/^http/, 'ws') + '/ws';

/** Timeout for a single cloud request before we assume we are offline. */
export const CLOUD_TIMEOUT_MS = 20000;

/**
 * Public FAQ support/resource destinations.
 *
 * These are intentionally opt-in: the public FAQ is reachable signed-out, so
 * it must never advertise a contact channel or document that the deployment
 * has not actually provisioned. An empty value renders the matching CTA as
 * unavailable rather than leaving a dead enabled button.
 */
function publicEnv(name: keyof ImportMetaEnv): string {
  return ((import.meta.env[name] as string | undefined) ?? '').trim();
}

export const FAQ_SUPPORT_EMAIL = publicEnv('VITE_SUPPORT_EMAIL');
export const FAQ_SUPPORT_WHATSAPP = publicEnv('VITE_SUPPORT_WHATSAPP');
export const FAQ_HANDBOOK_URL = publicEnv('VITE_HANDBOOK_URL');
export const FAQ_API_DOCS_URL = publicEnv('VITE_API_DOCS_URL');

/**
 * ARCH-006 / FRONTEND-005: per-collection delta sync.
 *
 * On (default) ï¿½?" pushes send only the collections that changed since the last
 * successful push, and `state_updated` pings carry the changed slices so a
 * client re-fetches only those via `GET /api/state?slices=...` instead of the
 * whole dataset.
 * Off (`VITE_DELTA_SYNC=0/false/no/off`) ï¿½?" the app falls back to the legacy
 * whole-state behaviour: every push sends the full snapshot and every ping
 * re-pulls it. The server treats both shapes identically, so the two modes are
 * wire-compatible and the fallback stays available.
 */
const DELTA_SYNC_RAW: string = (
  (import.meta.env.VITE_DELTA_SYNC as string | undefined)?.trim() ?? ''
).toLowerCase();
export const DELTA_SYNC: boolean = !['0', 'false', 'no', 'off'].includes(DELTA_SYNC_RAW);

/**
 * Rebases any stored upload URL onto the current API origin.
 *
 * Uploads are persisted as host-independent `/uploads/...` paths (see
 * server/routes/photos.js and company.js). Older rows may still hold absolute
 * URLs with a previous backend host baked in; this resolves both so images keep
 * working when the backend host/IP changes.
 */
export function resolveUploadUrl(url?: string | null): string {
  const value = (url ?? '').trim();
  if (!value) return '';
  if (value.startsWith('/')) {
    return `${new URL(API_URL).origin}${value}`;
  }
  try {
    const parsed = new URL(value);
    if (parsed.pathname.startsWith('/uploads')) {
      return `${new URL(API_URL).origin}${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
  } catch {
    // Not a parseable absolute URL ï¿½?" leave untouched.
  }
  return value;
}
