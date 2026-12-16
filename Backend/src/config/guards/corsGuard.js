/**
 * CORS origin policy (SEC-004).
 *
 * By default the API reflected any Origin: when CORS_ORIGIN was unset the
 * callback returned true for every origin, so a misconfigured deployment
 * silently accepted cross-origin calls from any website. JWT travels in the
 * credentialed cookie sessions require this allowlist for both CORS and CSRF;
 * unrestricted cross-origin reads are still an unnecessary exposure and the
 * permissive default is easy to ship unnoticed.
 *
 * Policy (default-deny):
 *   - CORS_ORIGIN set      -> only the listed origins are allowed, in every env.
 *   - CORS_ORIGIN empty:
 *       NODE_ENV=production  -> refuse to boot (assertCorsConfigured throws).
 *       NODE_ENV=test        -> allow all (hermetic suite; browsers not involved).
 *       NODE_ENV=development -> allow localhost/127.0.0.1/[::1] (any port).
 *       NODE_ENV unset/other -> allow localhost only, with a loud warning.
 *
 * Requests with no Origin header (curl, server-to-server, same-origin) are
 * always allowed: CORS is a browser concept and those callers are not subject
 * to it.
 *
 * The helpers are pure and env-injectable so they can be unit tested without
 * guarding process.env.
 */

import { envSource } from '../env.js';
import { AppError } from '../../errors/AppError.js';
import { HTTP } from '../constants.js';

export const CORS_ORIGIN_ENV_VAR = 'CORS_ORIGIN';

function isProduction(env) {
  return env.NODE_ENV === 'production';
}

function isTestEnv(env) {
  return env.NODE_ENV === 'test';
}

// Any localhost spelling, optional port: http(s)://localhost, 127.0.0.1 or [::1].
const LOCALHOST_ORIGIN_RE = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;

/** Parse CORS_ORIGIN into a trimmed, blank-free list. */
export function parseAllowedOrigins(env = envSource()) {
  return (env[CORS_ORIGIN_ENV_VAR] || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
}

/** True for a localhost/127.0.0.1/[::1] origin on any port. */
export function isLocalhostOrigin(origin) {
  return typeof origin === 'string' && LOCALHOST_ORIGIN_RE.test(origin);
}

/**
 * Fail closed at boot: production must declare its allowed web origin(s).
 * No-op in every other environment so local dev and the test suite keep working.
 */
export function assertCorsConfigured(env = envSource()) {
  if (!isProduction(env)) return;
  if (parseAllowedOrigins(env).length > 0) return;

  throw new Error(
    `Refusing to start: ${CORS_ORIGIN_ENV_VAR} must list the allowed web origin(s) in production. ` +
      'With no allowlist the API reflects any origin, so a deployed frontend would have to be ' +
      `explicitly allowed. Set ${CORS_ORIGIN_ENV_VAR} to a comma-separated list ` +
      '(e.g. https://app.example.com).',
  );
}

/**
 * Pure decision for the cors() origin callback.
 * `origin` is undefined/empty for non-browser or same-origin requests.
 */
export function isOriginAllowed(origin, allowedOrigins = [], env = envSource()) {
  if (!origin) return true; // not a browser cross-origin request
  if (allowedOrigins.length > 0) return allowedOrigins.includes(origin);
  // No allowlist configured. Default-deny in production (belt-and-braces: the
  // boot guard already refuses to start an unconfigured production server).
  if (isProduction(env)) return false;
  if (isTestEnv(env)) return true;
  return isLocalhostOrigin(origin);
}

/** Error code carried by a CORS origin rejection (HTTP 403). */
export const CORS_ORIGIN_DENIED_CODE = 'CORS_ORIGIN_DENIED';

/**
 * Error passed to the cors() origin callback for a disallowed origin.
 *
 * It must be an AppError with statusCode 403: a plain Error reaches the global
 * errorHandler without a status and becomes HTTP 500. Passing `cb(null, false)`
 * instead is unsafe: cors then skips its headers and calls next(), so the
 * request still reaches routing and application handlers. The message is
 * deliberately generic and does not echo the attacker-supplied Origin.
 */
export function corsOriginDeniedError() {
  return new AppError('Origin not allowed', HTTP.STATUS_FORBIDDEN, CORS_ORIGIN_DENIED_CODE);
}

/**
 * Builds the `origin` option for cors(). Allowed origins (and requests with no
 * Origin header) pass through; every other origin is refused with a 403 error
 * so the request never reaches a route handler.
 */
export function corsOriginCallback(allowedOrigins = [], env = envSource()) {
  return function origin(requestOrigin, cb) {
    if (isOriginAllowed(requestOrigin, allowedOrigins, env)) return cb(null, true);
    return cb(corsOriginDeniedError());
  };
}

/**
 * A loud, non-fatal warning to log when CORS_ORIGIN is empty in a non-test
 * environment that is allowed to boot. Returns null when there is nothing to
 * warn about (configured, test, or the production refusal path).
 */
export function corsMisconfigWarning(env = envSource()) {
  if (parseAllowedOrigins(env).length > 0) return null;
  if (isTestEnv(env) || isProduction(env)) return null;
  return (
    `${CORS_ORIGIN_ENV_VAR} is empty: the API will only accept browser requests from localhost. ` +
    `Set ${CORS_ORIGIN_ENV_VAR} to the web app origin(s) to allow a deployed frontend ` +
    '(required in production).'
  );
}
