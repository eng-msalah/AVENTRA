import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assertAuthDisabledAllowed,
  authDisabledWarning,
  isAuthDisabled,
  isProduction,
  isTestEnv,
} from './authGuard.js';

test('allows AUTH_DISABLED=1 in test (the only permitted environment)', () => {
  assert.doesNotThrow(() =>
    assertAuthDisabledAllowed({ NODE_ENV: 'test', AUTH_DISABLED: '1' }),
  );
});

test('rejects AUTH_DISABLED=1 in production', () => {
  assert.throws(
    () => assertAuthDisabledAllowed({ NODE_ENV: 'production', AUTH_DISABLED: '1' }),
    /Refusing to start/,
  );
});

test('rejects AUTH_DISABLED=1 in development (promoted dev .env is unsafe)', () => {
  assert.throws(
    () => assertAuthDisabledAllowed({ NODE_ENV: 'development', AUTH_DISABLED: '1' }),
    /Refusing to start/,
  );
});

test('rejects AUTH_DISABLED=1 when NODE_ENV is unset (fail closed)', () => {
  assert.throws(
    () => assertAuthDisabledAllowed({ AUTH_DISABLED: '1' }),
    /Refusing to start/,
  );
});

test('allows any environment when AUTH_DISABLED is not enabled', () => {
  assert.doesNotThrow(() => assertAuthDisabledAllowed({}));
  assert.doesNotThrow(() => assertAuthDisabledAllowed({ NODE_ENV: 'production' }));
  assert.doesNotThrow(() => assertAuthDisabledAllowed({ NODE_ENV: 'development' }));
});

test('allows production when AUTH_DISABLED has any other value', () => {
  assert.doesNotThrow(() =>
    assertAuthDisabledAllowed({ NODE_ENV: 'production', AUTH_DISABLED: '0' }),
  );
});

test('helpers report state correctly', () => {
  assert.equal(isTestEnv({ NODE_ENV: 'test' }), true);
  assert.equal(isTestEnv({ NODE_ENV: 'development' }), false);
  assert.equal(isProduction({ NODE_ENV: 'production' }), true);
  assert.equal(isProduction({}), false);
  assert.equal(isAuthDisabled({ AUTH_DISABLED: '1' }), true);
  assert.equal(isAuthDisabled({ AUTH_DISABLED: 'true' }), false);
  assert.equal(isAuthDisabled({}), false);
  assert.match(authDisabledWarning(), /TEST ONLY/);
});
