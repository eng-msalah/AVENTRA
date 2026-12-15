import test from 'node:test';
import assert from 'node:assert/strict';
import limiterExports from './rateLimiter.js';

const { RateLimiter } = limiterExports;
const { loginRateLimit } = limiterExports;

test('rate-limit identity uses a validated framework/socket IP and ignores untrusted X-Forwarded-For', () => {
  const limiter = new RateLimiter(60_000, 2);
  assert.equal(limiter.getKey({
    ip: '198.51.100.7',
    socket: { remoteAddress: '203.0.113.4' },
    headers: { 'x-forwarded-for': '192.0.2.99' },
  }), '198.51.100.7');
  assert.equal(limiter.getKey({
    ip: undefined,
    socket: { remoteAddress: '203.0.113.4' },
    headers: { 'x-forwarded-for': '192.0.2.99' },
  }), '203.0.113.4');
});

test('missing or malformed peer addresses do not use X-Forwarded-For or a shared unknown bucket', () => {
  const limiter = new RateLimiter(60_000, 2);
  assert.equal(limiter.getKey({ ip: 'not-an-ip', socket: { remoteAddress: 'also-invalid' }, headers: { 'x-forwarded-for': '192.0.2.99' } }), null);
  assert.equal(limiter.getKey({ headers: { 'x-forwarded-for': '192.0.2.99' } }), null);
});

test('login limiting fails closed when no valid peer identity exists', () => {
  const response = { statusCode: null, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
  let nextCalled = false;
  loginRateLimit()(
    { headers: { 'x-forwarded-for': '198.51.100.9' } },
    response,
    () => { nextCalled = true; },
  );
  assert.equal(nextCalled, false);
  assert.equal(response.statusCode, 503);
  assert.equal(response.body.code, 'RATE_LIMIT_IDENTITY_UNAVAILABLE');
});
