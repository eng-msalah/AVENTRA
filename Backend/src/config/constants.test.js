import test from 'node:test';
import assert from 'node:assert/strict';
import { API, AUTH, HTTP } from './constants.js';
import { DATABASE_DEFAULTS } from './database.js';
import { DEFAULT_JSON_LIMIT, LARGE_JSON_LIMIT, LARGE_BODY_PATHS } from './httpLimits.js';

test('application constants remain environment-independent', () => {
  assert.equal(API.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000);
  assert.equal(AUTH.BCRYPT_ROUNDS, 10);
  assert.equal(DATABASE_DEFAULTS.SERVER_SELECTION_TIMEOUT_MS, 10_000);
  assert.equal(Object.hasOwn(API, 'RATE_LIMIT_MAX_REQUESTS'), false);
  assert.equal(Object.hasOwn(API, 'REQUEST_TIMEOUT_MS'), false);
  assert.equal(Object.hasOwn(AUTH, 'DEFAULT_EXPIRES_IN'), false);
});

test('infrastructure defaults stay out of the application constants module', () => {
  assert.equal(Object.isFrozen(DATABASE_DEFAULTS), true);
  assert.equal(Object.hasOwn(API, 'SERVER_SELECTION_TIMEOUT_MS'), false);
  assert.equal(Object.hasOwn(API, 'RETRY_COUNT'), false);
  assert.equal(Object.hasOwn(HTTP, 'DEFAULT_JSON_LIMIT'), false);
  assert.equal(Object.hasOwn(HTTP, 'LARGE_JSON_LIMIT'), false);
  assert.equal(DEFAULT_JSON_LIMIT, '1mb');
  assert.equal(LARGE_JSON_LIMIT, '32mb');
  assert.equal(Object.isFrozen(LARGE_BODY_PATHS), true);
});


