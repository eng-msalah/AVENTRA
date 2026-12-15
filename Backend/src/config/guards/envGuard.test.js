import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assertEnvConfigured,
  BOOLEAN_ENV_VARS,
  ENUM_ENV_VARS,
  MIN_JWT_SECRET_LENGTH,
  NUMERIC_ENV_VARS,
  REQUIRED_IN_PRODUCTION,
  STRING_ENV_VARS,
  envWarnings,
  validateEnv,
} from './envGuard.js';

const GOOD_SECRET = 'x'.repeat(MIN_JWT_SECRET_LENGTH);
const PROD_OK = {
  NODE_ENV: 'production',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/silvertours',
  JWT_SECRET: GOOD_SECRET,
  CORS_ORIGIN: 'https://app.example.com',
};

test('documents the required-in-production set', () => {
  assert.deepEqual(REQUIRED_IN_PRODUCTION, ['MONGODB_URI', 'JWT_SECRET']);
});

test('production: accepts a fully configured environment', () => {
  const { errors, warnings } = validateEnv(PROD_OK);
  assert.deepEqual(errors, []);
  assert.deepEqual(warnings, []);
  assert.doesNotThrow(() => assertEnvConfigured(PROD_OK));
});

test('production: rejects a missing MONGODB_URI', () => {
  const env = { ...PROD_OK, MONGODB_URI: '' };
  const { errors } = validateEnv(env);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /MONGODB_URI is required in production/);
  assert.throws(() => assertEnvConfigured(env), /Refusing to start/);
});

test('production: rejects a missing JWT_SECRET', () => {
  const env = { ...PROD_OK, JWT_SECRET: '' };
  const { errors } = validateEnv(env);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /JWT_SECRET is required in production/);
  assert.throws(() => assertEnvConfigured(env), /JWT_SECRET/);
});

test('production: rejects a JWT_SECRET shorter than the minimum', () => {
  const env = { ...PROD_OK, JWT_SECRET: 'too-short' };
  const { errors } = validateEnv(env);
  assert.equal(errors.length, 1);
  assert.match(errors[0], new RegExp(`at least ${MIN_JWT_SECRET_LENGTH} characters`));
});

test('production: reports every problem at once', () => {
  const env = { NODE_ENV: 'production' };
  const { errors } = validateEnv(env);
  assert.equal(errors.length, 2);
  assert.throws(() => assertEnvConfigured(env), /MONGODB_URI[\s\S]*JWT_SECRET/);
});

test('production: treats whitespace-only values as missing', () => {
  const env = { ...PROD_OK, MONGODB_URI: '   ', JWT_SECRET: '   ' };
  assert.equal(validateEnv(env).errors.length, 2);
});

test('development: missing values are warnings, not errors', () => {
  const env = { NODE_ENV: 'development' };
  const { errors, warnings } = validateEnv(env);
  assert.deepEqual(errors, []);
  assert.equal(warnings.length, 2);
  assert.doesNotThrow(() => assertEnvConfigured(env));
  assert.equal(envWarnings(env).length, 2);
});

test('development: a short JWT_SECRET is only a warning', () => {
  const env = { NODE_ENV: 'development', JWT_SECRET: 'short', MONGODB_URI: 'mongodb://x' };
  const { errors, warnings } = validateEnv(env);
  assert.deepEqual(errors, []);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /shorter than the recommended/);
});

test('test env: MONGODB_URI warning is suppressed (suite injects TEST_MONGODB_URI)', () => {
  const { errors, warnings } = validateEnv({ NODE_ENV: 'test', JWT_SECRET: GOOD_SECRET });
  assert.deepEqual(errors, []);
  assert.deepEqual(warnings, []);
});

test('AUTH_DISABLED=1 suppresses the JWT_SECRET requirement when not in production', () => {
  // In production authGuard.js rejects AUTH_DISABLED=1 outright, so this only
  // matters for the test escape hatch.
  const { errors, warnings } = validateEnv({ NODE_ENV: 'test', AUTH_DISABLED: '1' });
  assert.deepEqual(errors, []);
  assert.deepEqual(warnings, []);
});

test('non-production warning messages point at .env.example', () => {
  const warnings = envWarnings({ NODE_ENV: 'development' });
  assert.ok(warnings.every((w) => /\.env\.example/.test(w)));
});

// DOC-003: optional numeric and enum settings.

test('documents the optional settings it validates', () => {
  assert.deepEqual(Object.keys(NUMERIC_ENV_VARS), [
    'PORT',
    'RATE_LIMIT_MAX_REQUESTS',
    'LOGIN_RATE_LIMIT_MAX_REQUESTS',
    'SHUTDOWN_TIMEOUT_MS',

    'MONGODB_SERVER_SELECTION_TIMEOUT_MS',
    'PDF_HTML_MAX_BYTES',
    'PDF_RENDER_TIMEOUT_MS',
    'PDF_MAX_CONCURRENT_RENDERS',
    'PDF_MAX_QUEUED_RENDERS',
    'ERROR_ALERT_THRESHOLD',
    'ERROR_ALERT_WINDOW_MS',
    'BACKUP_RETENTION',
  ]);
  assert.deepEqual(Object.keys(ENUM_ENV_VARS), ['LOG_LEVEL', 'COOKIE_SAMESITE', 'NODE_ENV']);
  assert.deepEqual(Object.keys(BOOLEAN_ENV_VARS), ['COOKIE_SECURE', 'AUTH_DISABLED', 'SKIP_SHOTS']);
});

test('DOC-003: a well-formed optional configuration produces no warnings', () => {
  const env = {
    ...PROD_OK,
    PORT: '8000',
    RATE_LIMIT_MAX_REQUESTS: '100',
    LOGIN_RATE_LIMIT_MAX_REQUESTS: '20',
    SHUTDOWN_TIMEOUT_MS: '10000',
    LOG_LEVEL: 'info',
    COOKIE_SAMESITE: 'lax',
  };
  const { errors, warnings } = validateEnv(env);
  assert.deepEqual(errors, []);
  assert.deepEqual(warnings, []);
  assert.doesNotThrow(() => assertEnvConfigured(env));
});

test('DOC-003: unset optional settings are skipped', () => {
  const { warnings } = validateEnv(PROD_OK);
  assert.deepEqual(warnings, []);
});

test('DOC-003: a non-numeric PORT is reported instead of propagating NaN', () => {
  const { warnings } = validateEnv({ ...PROD_OK, PORT: 'abc' });
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /^PORT must be a number \(got "abc"/);
});

test('DOC-003: a fractional rate limit is reported (parseInt consumers need integers)', () => {
  const { warnings } = validateEnv({ ...PROD_OK, RATE_LIMIT_MAX_REQUESTS: '5.5' });
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /RATE_LIMIT_MAX_REQUESTS must be a whole number \(got "5\.5"/);
});

test('DOC-003: a rate limit below 1 is reported', () => {
  const env = { ...PROD_OK, LOGIN_RATE_LIMIT_MAX_REQUESTS: '0' };
  const { warnings } = validateEnv(env);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /LOGIN_RATE_LIMIT_MAX_REQUESTS must be at least 1 \(got "0"/);
});

test('DOC-003: PORT=0 stays valid (ephemeral port)', () => {
  const { warnings } = validateEnv({ ...PROD_OK, PORT: '0' });
  assert.deepEqual(warnings, []);
});

test('DOC-003: a negative shutdown timeout is reported', () => {
  const { warnings } = validateEnv({ ...PROD_OK, SHUTDOWN_TIMEOUT_MS: '-1' });
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /SHUTDOWN_TIMEOUT_MS must be at least 0/);
});

test('DOC-003: an unknown LOG_LEVEL is reported with the accepted values', () => {
  const { warnings } = validateEnv({ ...PROD_OK, LOG_LEVEL: 'verbose' });
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /^LOG_LEVEL must be one of /);
  assert.match(warnings[0], /got "verbose"/);
});

test('DOC-003: LOG_LEVEL is case-sensitive, matching how it is handed to pino', () => {
  assert.equal(validateEnv({ ...PROD_OK, LOG_LEVEL: 'INFO' }).warnings.length, 1);
  assert.equal(validateEnv({ ...PROD_OK, LOG_LEVEL: 'silent' }).warnings.length, 0);
});

test('DOC-003: COOKIE_SAMESITE is case-insensitive, matching sessionCookie.js', () => {
  assert.equal(validateEnv({ ...PROD_OK, COOKIE_SAMESITE: 'None' }).warnings.length, 0);
  assert.equal(validateEnv({ ...PROD_OK, COOKIE_SAMESITE: 'Strict' }).warnings.length, 0);
  const { warnings } = validateEnv({ ...PROD_OK, COOKIE_SAMESITE: 'off' });
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /COOKIE_SAMESITE must be one of lax, strict, none/);
});

test('DOC-003: every reported problem names the variable, the value and .env.example', () => {
  const env = { ...PROD_OK, PORT: 'abc', LOG_LEVEL: 'verbose' };
  const { warnings } = validateEnv(env);
  assert.equal(warnings.length, 2);
  assert.ok(warnings.every((w) => /\.env\.example/.test(w)));
  assert.ok(warnings.every((w) => /\(got "/.test(w)));
});

test('DOC-003: optional-setting problems are warnings, never boot-fatal', () => {
  // Backward compatibility: a typo in an optional setting must not turn a
  // working deployment into one that refuses to start.
  const env = { ...PROD_OK, PORT: 'abc', LOG_LEVEL: 'verbose', RATE_LIMIT_MAX_REQUESTS: 'x' };
  const { errors, warnings } = validateEnv(env);
  assert.deepEqual(errors, []);
  assert.equal(warnings.length, 3);
  assert.doesNotThrow(() => assertEnvConfigured(env));
});

test('startup: MongoDB timeout is validated precisely', () => {
  const { warnings } = validateEnv({ ...PROD_OK, MONGODB_SERVER_SELECTION_TIMEOUT_MS: 'fast' });
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /^MONGODB_SERVER_SELECTION_TIMEOUT_MS must be a number \(got "fast"/);
});

test('startup: boolean-style environment flags accept only 0 or 1', () => {
  const { warnings } = validateEnv({ ...PROD_OK, COOKIE_SECURE: 'true', AUTH_DISABLED: 'yes' });
  assert.equal(warnings.length, 2);
  assert.ok(warnings.every((warning) => /zero or one/.test(warning)));
});

// Required-variable formats and free-form optional settings.

test('startup: documents the free-form settings it validates', () => {
  for (const name of ['JWT_EXPIRES_IN', 'SENTRY_DSN', 'MONGO_URI', 'TEST_MONGODB_URI', 'BASE', 'SMOKE_BASE_URL']) {
    assert.ok(Object.hasOwn(STRING_ENV_VARS, name), `${name} should be in the schema`);
  }
  assert.ok(Object.hasOwn(STRING_ENV_VARS, 'JWT_SECRET'));
  assert.ok(Object.hasOwn(STRING_ENV_VARS, 'MONGODB_URI'));
});

test('startup: accepts mongodb:// and mongodb+srv:// connection strings', () => {
  const srv = { ...PROD_OK, MONGODB_URI: 'mongodb+srv://user:pass@cluster.example.com/db' };
  assert.deepEqual(validateEnv(srv), { errors: [], warnings: [] });
});

test('startup: a malformed MONGODB_URI is a boot-fatal production error', () => {
  const env = { ...PROD_OK, MONGODB_URI: 'postgres://localhost/db' };
  const { errors } = validateEnv(env);
  assert.equal(errors.length, 1);
  assert.match(
    errors[0],
    /^MONGODB_URI must be a mongodb:\/\/ or mongodb\+srv:\/\/ connection string \(got "postgres/,
  );
  assert.throws(() => assertEnvConfigured(env), /MONGODB_URI/);
});

test('startup: a malformed MONGODB_URI is only a warning outside production', () => {
  const env = { NODE_ENV: 'development', MONGODB_URI: 'not-a-uri', JWT_SECRET: GOOD_SECRET };
  const { errors, warnings } = validateEnv(env);
  assert.deepEqual(errors, []);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /^MONGODB_URI must be a mongodb:\/\//);
  assert.doesNotThrow(() => assertEnvConfigured(env));
});

test('startup: JWT_EXPIRES_IN accepts jsonwebtoken duration forms', () => {
  for (const value of ['3600', '7d', '12h', '30m']) {
    assert.deepEqual(validateEnv({ ...PROD_OK, JWT_EXPIRES_IN: value }).warnings, []);
  }
});

test('startup: a malformed JWT_EXPIRES_IN is reported precisely', () => {
  const { warnings } = validateEnv({ ...PROD_OK, JWT_EXPIRES_IN: 'one week' });
  assert.equal(warnings.length, 1);
  assert.match(
    warnings[0],
    /^JWT_EXPIRES_IN must be a duration such as 7d, 12h or 3600 \(got "one week"; see \.env\.example\)\.$/,
  );
});

test('startup: a valid SENTRY_DSN is accepted', () => {
  const env = { ...PROD_OK, SENTRY_DSN: 'https://key@sentry.example.com/1' };
  assert.deepEqual(validateEnv(env), { errors: [], warnings: [] });
});

test('startup: a malformed SENTRY_DSN is reported precisely', () => {
  const { warnings } = validateEnv({ ...PROD_OK, SENTRY_DSN: 'ftp://sentry.example.com/1' });
  assert.equal(warnings.length, 1);
  assert.match(
    warnings[0],
    /^SENTRY_DSN must be an http\(s\) URL \(got "ftp:\/\/sentry\.example\.com\/1"; see \.env\.example\)\.$/,
  );
});
