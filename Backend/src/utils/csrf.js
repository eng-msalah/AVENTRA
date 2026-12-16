import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { parseAllowedOrigins, isLocalhostOrigin } from '../config/guards/corsGuard.js';

const HEADER = 'x-csrf-token';
const UNSAFE = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function csrfTokenForSession(sessionId) {
  const secret = env.auth.jwtSecret();
  if (!secret || !sessionId) return '';
  return crypto.createHmac('sha256', secret).update(`aventra-csrf:v1:${sessionId}`).digest('base64url');
}

export function isTrustedOrigin(origin) {
  if (!origin || origin === 'null') return false;
  const allowed = parseAllowedOrigins();
  if (allowed.length) return allowed.includes(origin);
  if (env.server.nodeEnv() === 'production') return false;
  return isLocalhostOrigin(origin);
}

function requestOrigin(req) {
  const origin = req.headers.origin;
  if (origin) return origin;
  const referer = req.headers.referer;
  if (!referer) return '';
  try { return new URL(referer).origin; } catch { return 'null'; }
}

export function validateLoginOrigin(req) {
  const origin = requestOrigin(req);
  return !origin || isTrustedOrigin(origin);
}

export function validateCookieCsrf(req, sessionId) {
  if (!UNSAFE.has(String(req.method || '').toUpperCase())) return true;
  const origin = requestOrigin(req);
  if (!origin || !isTrustedOrigin(origin)) return false;
  // Sec-Fetch-Site may be "cross-site" for legitimate deployments where the
  // frontend and API are on different sites (e.g. Vercel + Railway). The
  // explicit Origin allowlist + per-session CSRF token are the CSRF boundary.
  const supplied = req.headers[HEADER];
  const expected = csrfTokenForSession(sessionId);
  if (typeof supplied !== 'string' || !expected) return false;
  const a = Buffer.from(supplied);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export const CSRF_HEADER = HEADER;
