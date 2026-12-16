import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { csrfTokenForSession, validateCookieCsrf, validateLoginOrigin } from './csrf.js';

const originalEnv = { NODE_ENV: process.env.NODE_ENV, JWT_SECRET: process.env.JWT_SECRET, CORS_ORIGIN: process.env.CORS_ORIGIN };
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'csrf-test-secret-with-at-least-32-characters';
process.env.CORS_ORIGIN = 'https://app.example.test';
after(() => {
  for (const [key, value] of Object.entries(originalEnv)) value === undefined ? delete process.env[key] : process.env[key] = value;
});

test('CSRF token is bound to session and accepts only trusted unsafe browser requests', () => {
  const csrf = csrfTokenForSession('session-1');
  const request = { method: 'PATCH', headers: { origin: 'https://app.example.test', 'x-csrf-token': csrf } };
  assert.equal(validateCookieCsrf(request, 'session-1'), true);
  assert.equal(validateCookieCsrf(request, 'session-2'), false);
  assert.equal(validateCookieCsrf({ ...request, headers: { ...request.headers, 'x-csrf-token': '' } }, 'session-1'), false);
  assert.equal(validateCookieCsrf({ ...request, headers: { 'x-csrf-token': csrf } }, 'session-1'), false);
  assert.equal(validateCookieCsrf({ ...request, headers: { ...request.headers, origin: 'https://evil.example' } }, 'session-1'), false);
  // Cross-site is allowed when Origin is explicitly trusted and the CSRF token is valid
  // (needed for split frontend/API deployments, e.g. Vercel + Railway).
  assert.equal(validateCookieCsrf({ ...request, headers: { ...request.headers, 'sec-fetch-site': 'cross-site' } }, 'session-1'), true);
});

test('safe methods need no CSRF token; login origin allowlist rejects hostile sites', () => {
  assert.equal(validateCookieCsrf({ method: 'GET', headers: {} }, 'session-1'), true);
  assert.equal(validateLoginOrigin({ headers: { origin: 'https://app.example.test' } }), true);
  assert.equal(validateLoginOrigin({ headers: { referer: 'https://evil.example/login' } }), false);
});
