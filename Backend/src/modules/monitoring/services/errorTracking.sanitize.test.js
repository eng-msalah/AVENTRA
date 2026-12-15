import test from 'node:test';
import assert from 'node:assert/strict';
import pino from 'pino';
import { Writable } from 'node:stream';
import { createLogger } from '../../../utils/logger.js';
import { initErrorTracking, reportError, resetErrorTracking } from './errorTracking.js';

function fakeSink() {
  const calls = { exceptions: [], messages: [] };
  return {
    calls,
    captureException(err, ctx) { calls.exceptions.push({ err, ctx }); },
    captureMessage(msg, ctx) { calls.messages.push({ msg, ctx }); },
  };
}

function captureLogger() {
  let out = '';
  const stream = new Writable({ write(chunk, _enc, cb) { out += chunk.toString(); cb(); } });
  const logger = createLogger({ level: 'info', destination: stream });
  return { logger, read: () => out };
}

const FAKE_URI = 'mongodb://admin:SuperSecret123@cluster0.example.com:27017/aventra?retryWrites=true';
const FAKE_SRV = 'mongodb+srv://user%40name:P%40ss%3Aword@cluster.example.net/mydb';

test('reportError sanitizes MongoDB URI credentials in logger and Sentry payloads', async () => {
  const sink = fakeSink();
  const cap = captureLogger();
  await initErrorTracking({ sink, threshold: 1000, monitor: undefined, dsn: undefined });
  // use a logger instance indirectly by temporarily replacing? easier: call reportError and inspect sink plus rely on sanitizeError tests via logger below.
  // reportError uses module logger; instead validate sanitize behavior through exported logger by emitting directly.
  cap.logger.error({ err: new Error('connect failed: ' + FAKE_URI) }, 'db error');
  const logged = cap.read();
  assert.doesNotMatch(logged, /SuperSecret123/);
  assert.doesNotMatch(logged, /admin:SuperSecret123@/);
  assert.match(logged, /mongodb:\/\/\[REDACTED\]@cluster0\.example\.com:27017\/aventra/);

  const err = new Error('connect failed: ' + FAKE_URI);
  err.stack = 'MongoServerError: bad auth ' + FAKE_URI + '\n    at connect (/app/db.js:1:1)';
  err.cause = new Error('nested ' + FAKE_SRV);
  err.connectionString = FAKE_URI;
  const returned = reportError(err, { hook: 'startup', uri: FAKE_URI, nested: { cause: FAKE_SRV } });

  // original error not mutated
  assert.match(err.message, /SuperSecret123/);
  assert.match(err.stack, /SuperSecret123/);
  assert.match(err.cause.message, /P%40ss%3Aword/);
  assert.equal(err.connectionString, FAKE_URI);
  assert.equal(returned, err);

  // Sentry gets sanitized clone
  assert.equal(sink.calls.exceptions.length, 1);
  const sentErr = sink.calls.exceptions[0].err;
  const sentCtx = sink.calls.exceptions[0].ctx;
  assert.notEqual(sentErr, err);
  assert.doesNotMatch(sentErr.message, /SuperSecret123/);
  assert.doesNotMatch(sentErr.stack, /SuperSecret123/);
  assert.match(sentErr.message, /mongodb:\/\/\[REDACTED\]@/);
  assert.match(sentErr.stack, /mongodb:\/\/\[REDACTED\]@/);
  assert.doesNotMatch(sentErr.cause.message, /P%40ss%3Aword/);
  assert.match(sentErr.cause.message, /mongodb\+srv:\/\/\[REDACTED\]@/);
  assert.equal(sentErr.connectionString, 'mongodb://[REDACTED]@cluster0.example.com:27017/aventra?retryWrites=true');
  assert.equal(sentCtx.extra.uri, 'mongodb://[REDACTED]@cluster0.example.com:27017/aventra?retryWrites=true');
  assert.equal(sentCtx.extra.nested.cause, 'mongodb+srv://[REDACTED]@cluster.example.net/mydb');
  assert.doesNotMatch(JSON.stringify(sentCtx), /SuperSecret123|P%40ss%3Aword|admin:SuperSecret123|user%40name:P%40ss%3Aword/);

  resetErrorTracking();
});

test('sanitize preserves useful diagnostic info for ordinary errors', async () => {
  const sink = fakeSink();
  await initErrorTracking({ sink, threshold: 1000 });
  const err = new TypeError('bad input');
  err.code = 'BAD_INPUT';
  reportError(err, { requestId: 'req-1', path: '/api/x' });
  const sent = sink.calls.exceptions[0];
  assert.equal(sent.err.name, 'TypeError');
  assert.equal(sent.err.message, 'bad input');
  assert.equal(sent.err.code, 'BAD_INPUT');
  assert.match(sent.err.stack, /TypeError: bad input/);
  assert.deepEqual(sent.ctx.extra, { requestId: 'req-1', path: '/api/x' });
  resetErrorTracking();
});
