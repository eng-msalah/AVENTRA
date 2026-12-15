/**
 * Boot-time safety guard for the AUTH_DISABLED escape hatch.
 *
 * With AUTH_DISABLED=1, `requireAuth` (middleware/auth.js) injects a fixed
 * admin session for the default tenant WITHOUT checking any credential. That is
 * useful for automated tests, but dangerous if it reaches a real deployment: a
 * leaked/committed .env, or a staging setting promoted to production, would
 * silently expose the API as an open admin endpoint.
 *
 * Policy (fail-closed): the bypass is permitted ONLY for automated tests
 * (NODE_ENV=test). Every other environment — including production, an unset
 * NODE_ENV, or any unexpected value such as a dev/staging .env copied to a
 * server — refuses to boot. A denylist that allowed "anything except
 * production" could not stop a promoted `NODE_ENV=development` .env; an
 * allowlist can. The guard is pure and env-injectable so it can be unit tested
 * without touching `process.env`.
 */

import { envSource } from '../env.js';
import { parseEnvBoolean } from '../envSchema.js';

export const AUTH_DISABLED_ENV_VAR = 'AUTH_DISABLED';

/** True when the process is running the automated test suite. */
export function isTestEnv(env = envSource()) {
  return env.NODE_ENV === 'test';
}

/** True when the process is explicitly running in production. */
export function isProduction(env = envSource()) {
  return env.NODE_ENV === 'production';
}

/** True when the insecure "treat every request as authenticated" bypass is on. */
export function isAuthDisabled(env = envSource()) {
  return parseEnvBoolean(AUTH_DISABLED_ENV_VAR, false, env);
}

/**
 * Throws unless AUTH_DISABLED is either unset or running the automated tests.
 * Call this before the server begins serving — and at the app-creation
 * boundary (createApp) — so a misconfigured deployment exits instead of
 * exposing open admin endpoints.
 */
export function assertAuthDisabledAllowed(env = envSource()) {
  if (!isAuthDisabled(env)) return;
  if (isTestEnv(env)) return;

  const where = env.NODE_ENV ? `NODE_ENV=${env.NODE_ENV}` : 'NODE_ENV is unset';
  throw new Error(
    `Refusing to start: ${AUTH_DISABLED_ENV_VAR}=1 disables all authentication ` +
      `and is allowed ONLY for automated tests, but ${where}. ` +
      'Unset AUTH_DISABLED (dev and production must authenticate normally), ' +
      `or run the test suite with NODE_ENV=test.`,
  );
}

/** Loud warning to log when the bypass is active (tests only). */
export function authDisabledWarning() {
  return (
    `${AUTH_DISABLED_ENV_VAR}=1 — every request is treated as an ` +
    'authenticated admin. TEST ONLY; forbidden outside NODE_ENV=test.'
  );
}
