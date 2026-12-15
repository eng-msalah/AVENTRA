import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { enumValues } from '../config/envSchema.js';

/** HttpOnly, host-only browser session cookie. Non-browser clients may use an explicit Bearer header. */

export const SESSION_COOKIE_NAME = 'st_session';
export function sessionCookieName() {
  return env.server.isProduction() ? '__Host-st_session' : SESSION_COOKIE_NAME;
}

const SAMESITE_VALUES = new Set(enumValues('COOKIE_SAMESITE'));

/** Production is always Secure; local development may use HTTP. SameSite is
 * explicit and defaults to Lax; configure None only for truly cross-site APIs. */
function cookieAttributes(req) {
  const raw = env.server.cookieSameSite();
  const sameSite = SAMESITE_VALUES.has(raw) ? raw : 'lax';
  const secure = env.server.isProduction() || env.server.cookieSecure() || req?.secure === true || sameSite === 'none';
  return { httpOnly: true, sameSite, secure, path: '/' };
}

/**
 * Issues the cookie for `token`. `maxAge` is derived from the JWT `exp` so the
 * cookie never outlives the credential it carries.
 */
export function setSessionCookie(req, res, token) {
  if (!token) return;
  const attributes = cookieAttributes(req);
  const exp = jwt.decode(token)?.exp;
  if (Number.isFinite(exp)) {
    // Never persist a cookie shorter than a second, and never a 1970 one.
    attributes.maxAge = Math.min(Math.max(exp * 1000 - Date.now(), 1000), 10 * 365 * 24 * 3600 * 1000);
  }
  res.cookie(sessionCookieName(), token, attributes);
}

/** Expires the cookie (logout). Attributes must match the ones used to set it. */
export function clearSessionCookie(req, res) {
  const attributes = cookieAttributes(req);
  delete attributes.maxAge;
  res.clearCookie(sessionCookieName(), attributes);
  if (sessionCookieName() !== SESSION_COOKIE_NAME) res.clearCookie(SESSION_COOKIE_NAME, attributes);
}

/** Reads the session cookie from the raw `Cookie` header (no cookie-parser). */
export function readSessionCookie(req) {
  const header = req?.headers?.cookie;
  if (!header) return '';
  for (const pair of String(header).split(';')) {
    const eq = pair.indexOf('=');
    if (eq === -1) continue;
    if (pair.slice(0, eq).trim() !== sessionCookieName() && pair.slice(0, eq).trim() !== SESSION_COOKIE_NAME) continue;
    try {
      return decodeURIComponent(pair.slice(eq + 1).trim());
    } catch {
      return '';
    }
  }
  return '';
}
