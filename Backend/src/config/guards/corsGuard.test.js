import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CORS_ORIGIN_ENV_VAR,
  assertCorsConfigured,
  corsMisconfigWarning,
  isLocalhostOrigin,
  isOriginAllowed,
  parseAllowedOrigins,
} from './corsGuard.js';

// ---------------------------------------------------------------------------
// parseAllowedOrigins
// ---------------------------------------------------------------------------

test('parseAllowedOrigins splits, trims and drops blanks', () => {
  assert.deepEqual(parseAllowedOrigins({ CORS_ORIGIN: 'https://a.com, https://b.com' }), [
    'https://a.com',
    'https://b.com',
  ]);
  assert.deepEqual(parseAllowedOrigins({ CORS_ORIGIN: '  https://a.com ,, ' }), ['https://a.com']);
  assert.deepEqual(parseAllowedOrigins({ CORS_ORIGIN: '' }), []);
  assert.deepEqual(parseAllowedOrigins({}), []);
});

// ---------------------------------------------------------------------------
// isOriginAllowed - the required "origin callback" decision
// ---------------------------------------------------------------------------

test('no Origin header is always allowed (non-browser / same-origin)', () => {
  assert.equal(isOriginAllowed(undefined, [], { NODE_ENV: 'production' }), true);
  assert.equal(isOriginAllowed('', [], { NODE_ENV: 'production' }), true);
});

test('configured allowlist: listed origin allowed, unlisted rejected', () => {
  const env = { NODE_ENV: 'production', CORS_ORIGIN: 'https://app.example.com' };
  const allowed = parseAllowedOrigins(env);
  assert.equal(isOriginAllowed('https://app.example.com', allowed, env), true);
  assert.equal(isOriginAllowed('https://evil.example.com', allowed, env), false);
});

test('empty CORS_ORIGIN in production rejects every unlisted origin', () => {
  const env = { NODE_ENV: 'production' };
  assert.equal(isOriginAllowed('https://any.example.com', [], env), false);
  assert.equal(isOriginAllowed('http://localhost:5173', [], env), false);
});

test('empty CORS_ORIGIN in development allows localhost only', () => {
  const env = { NODE_ENV: 'development' };
  assert.equal(isOriginAllowed('http://localhost:5173', [], env), true);
  assert.equal(isOriginAllowed('https://127.0.0.1:3000', [], env), true);
  assert.equal(isOriginAllowed('http://[::1]:8080', [], env), true);
  assert.equal(isOriginAllowed('https://evil.example.com', [], env), false);
});

test('empty CORS_ORIGIN in test allows all (hermetic suite)', () => {
  const env = { NODE_ENV: 'test' };
  assert.equal(isOriginAllowed('https://anything.example.com', [], env), true);
});

test('empty CORS_ORIGIN with NODE_ENV unset restricts to localhost', () => {
  assert.equal(isOriginAllowed('http://localhost:5173', [], {}), true);
  assert.equal(isOriginAllowed('https://evil.example.com', [], {}), false);
});

// ---------------------------------------------------------------------------
// isLocalhostOrigin
// ---------------------------------------------------------------------------

test('isLocalhostOrigin matches localhost spellings and rejects lookalikes', () => {
  assert.equal(isLocalhostOrigin('http://localhost'), true);
  assert.equal(isLocalhostOrigin('https://localhost:443'), true);
  assert.equal(isLocalhostOrigin('http://127.0.0.1:5173'), true);
  assert.equal(isLocalhostOrigin('http://[::1]'), true);
  assert.equal(isLocalhostOrigin('http://localhost.evil.com'), false);
  assert.equal(isLocalhostOrigin('http://127.0.0.1.evil.com'), false);
  assert.equal(isLocalhostOrigin(undefined), false);
});

// ---------------------------------------------------------------------------
// assertCorsConfigured - boot-time guard
// ---------------------------------------------------------------------------

test('refuses to boot in production when CORS_ORIGIN is empty', () => {
  assert.throws(
    () => assertCorsConfigured({ NODE_ENV: 'production' }),
    /Refusing to start/,
  );
  assert.throws(
    () => assertCorsConfigured({ NODE_ENV: 'production', CORS_ORIGIN: '  ' }),
    /Refusing to start/,
  );
});

test('allows production boot when CORS_ORIGIN is set', () => {
  assert.doesNotThrow(() =>
    assertCorsConfigured({ NODE_ENV: 'production', CORS_ORIGIN: 'https://app.example.com' }),
  );
});

test('does not refuse in development, test, or unset environments', () => {
  assert.doesNotThrow(() => assertCorsConfigured({ NODE_ENV: 'development' }));
  assert.doesNotThrow(() => assertCorsConfigured({ NODE_ENV: 'test' }));
  assert.doesNotThrow(() => assertCorsConfigured({}));
});

// ---------------------------------------------------------------------------
// corsMisconfigWarning
// ---------------------------------------------------------------------------

test('corsMisconfigWarning is emitted only for an empty allowlist outside production/test', () => {
  assert.match(corsMisconfigWarning({ NODE_ENV: 'development' }), /CORS_ORIGIN is empty/);
  assert.match(corsMisconfigWarning({}), /CORS_ORIGIN is empty/);
  assert.equal(corsMisconfigWarning({ NODE_ENV: 'test' }), null);
  assert.equal(corsMisconfigWarning({ NODE_ENV: 'production' }), null);
  assert.equal(
    corsMisconfigWarning({ NODE_ENV: 'development', CORS_ORIGIN: 'http://localhost:5173' }),
    null,
  );
});

test('exposes the env var name', () => {
  assert.equal(CORS_ORIGIN_ENV_VAR, 'CORS_ORIGIN');
});

// ---------------------------------------------------------------------------
// Origin rejection: explicit 403, never a plain Error (which became HTTP 500)
// ---------------------------------------------------------------------------

test('corsOriginDeniedError is a 403 AppError with the CORS_ORIGIN_DENIED code', async () => {
  const { corsOriginDeniedError, CORS_ORIGIN_DENIED_CODE } = await import('./corsGuard.js');
  const { AppError } = await import('../../errors/AppError.js');
  const err = corsOriginDeniedError();
  assert.ok(err instanceof AppError);
  assert.equal(err.statusCode, 403);
  assert.equal(err.code, CORS_ORIGIN_DENIED_CODE);
  assert.equal(CORS_ORIGIN_DENIED_CODE, 'CORS_ORIGIN_DENIED');
});

test('corsOriginDeniedError message does not echo the attacker-supplied origin', async () => {
  const { corsOriginDeniedError } = await import('./corsGuard.js');
  assert.doesNotMatch(corsOriginDeniedError().message, /evil\.example/);
});

test('corsOriginCallback allows listed origins and origin-less requests', async () => {
  const { corsOriginCallback } = await import('./corsGuard.js');
  const env = { NODE_ENV: 'production' };
  const cb = corsOriginCallback(['https://app.example.com'], env);
  const results = [];
  cb('https://app.example.com', (err, ok) => results.push(['listed', err, ok]));
  cb(undefined, (err, ok) => results.push(['no-origin', err, ok]));
  assert.deepEqual(results, [
    ['listed', null, true],
    ['no-origin', null, true],
  ]);
});

test('corsOriginCallback passes a 403 error (not a plain Error) for unlisted origins', async () => {
  const { corsOriginCallback } = await import('./corsGuard.js');
  const env = { NODE_ENV: 'production' };
  const cb = corsOriginCallback(['https://app.example.com'], env);
  let received;
  cb('https://evil.example.com', (err, ok) => {
    received = { err, ok };
  });
  assert.equal(received.ok, undefined, 'must not allow the origin');
  assert.equal(received.err.statusCode, 403);
  assert.equal(received.err.code, 'CORS_ORIGIN_DENIED');
});

test('exact origin matching: scheme, port, case and trailing slash are all significant', () => {
  const env = { NODE_ENV: 'production' };
  const allowed = ['https://app.example.com'];
  assert.equal(isOriginAllowed('https://app.example.com', allowed, env), true);
  assert.equal(isOriginAllowed('http://app.example.com', allowed, env), false, 'scheme');
  assert.equal(isOriginAllowed('https://app.example.com:8443', allowed, env), false, 'port');
  assert.equal(isOriginAllowed('https://APP.example.com', allowed, env), false, 'case');
  assert.equal(isOriginAllowed('https://app.example.com/', allowed, env), false, 'trailing slash');
  assert.equal(isOriginAllowed('https://app.example.com.evil.com', allowed, env), false, 'suffix');
});

test('exact matching rejects Vercel preview domains unless listed explicitly', () => {
  const env = { NODE_ENV: 'production' };
  const allowed = ['https://aventra-orpin.vercel.app'];
  assert.equal(isOriginAllowed('https://aventra-orpin.vercel.app', allowed, env), true);
  assert.equal(isOriginAllowed('https://aventra-git-feature-x.vercel.app', allowed, env), false);
});

test('parseAllowedOrigins keeps a comma-separated multi-origin list exact', () => {
  assert.deepEqual(
    parseAllowedOrigins({ CORS_ORIGIN: 'https://a.example.com,https://b.example.com/' }),
    ['https://a.example.com', 'https://b.example.com/'],
  );
});
