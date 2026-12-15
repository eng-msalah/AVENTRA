import test from 'node:test';
import assert from 'node:assert/strict';
import { createLogger, defaultLevel, REDACT_CENSOR } from './logger.js';

/** Collects pino's stdout writes so assertions can inspect the JSON records. */
function capture() {
  const chunks = [];
  const stream = { write: (s) => { chunks.push(String(s)); } };
  return { stream, lines: () => chunks.join('').split('\n').filter(Boolean) };
}

test('OPS-002: every emitted log line parses as JSON', () => {
  const { stream, lines } = capture();
  const log = createLogger({ level: 'info', destination: stream });
  log.info('hello');
  log.warn({ a: 1 }, 'with object');
  log.error({ err: new Error('boom') }, 'with error');

  const out = lines();
  assert.equal(out.length, 3);
  for (const line of out) {
    const parsed = JSON.parse(line);
    assert.equal(typeof parsed.level, 'number', 'level must be numeric');
    assert.equal(typeof parsed.msg, 'string', 'msg must be present');
  }
  assert.equal(JSON.parse(out[2]).err.message, 'boom', 'error serializer is applied');
});

test('OPS-002: sensitive fields are redacted (top-level and nested)', () => {
  const { stream, lines } = capture();
  const log = createLogger({ level: 'info', destination: stream });
  log.info(
    {
      password: 'p',
      token: 't',
      authorization: 'Bearer x',
      user: { email: 'a@b.com', phone: '123', password: 'nested' },
      req: { headers: { authorization: 'Bearer y', cookie: 'sid=1' } },
    },
    'sensitive',
  );

  const parsed = JSON.parse(lines()[0]);
  assert.equal(parsed.password, REDACT_CENSOR);
  assert.equal(parsed.token, REDACT_CENSOR);
  assert.equal(parsed.authorization, REDACT_CENSOR);
  assert.equal(parsed.user.email, REDACT_CENSOR);
  assert.equal(parsed.user.phone, REDACT_CENSOR);
  assert.equal(parsed.user.password, REDACT_CENSOR);
  assert.equal(parsed.req.headers.authorization, REDACT_CENSOR);
  assert.equal(parsed.req.headers.cookie, REDACT_CENSOR);
});

test('OPS-002: the configured level filters lower-severity records', () => {
  const { stream, lines } = capture();
  const log = createLogger({ level: 'warn', destination: stream });
  log.debug('d');
  log.info('i');
  log.warn('w');
  log.error('e');

  const msgs = lines().map((l) => JSON.parse(l).msg);
  assert.deepEqual(msgs, ['w', 'e']);
});

test('OPS-002: defaultLevel prefers LOG_LEVEL, silences tests, else info', () => {
  assert.equal(defaultLevel({ LOG_LEVEL: 'debug', NODE_TEST_CONTEXT: 'child' }), 'debug');
  assert.equal(defaultLevel({ NODE_TEST_CONTEXT: 'child-v8' }), 'silent');
  assert.equal(defaultLevel({ NODE_ENV: 'test' }), 'silent');
  assert.equal(defaultLevel({}), 'info');
});
