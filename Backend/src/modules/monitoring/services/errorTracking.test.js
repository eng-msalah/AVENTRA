import test from 'node:test';
import assert from 'node:assert/strict';
import {
  reportError,
  initErrorTracking,
  resetErrorTracking,
  createErrorRateMonitor,
  getErrorRateMonitor,
} from './errorTracking.js';

/**
 * OPS-003 unit tests for the error reporter and error-rate monitor.
 *
 * A fake sink is injected so the reporting path is exercised with no network,
 * no DSN and no Sentry SDK initialisation.
 */

function fakeSink() {
  const calls = { exceptions: [], messages: [] };
  return {
    calls,
    captureException(err, ctx) {
      calls.exceptions.push({ err, ctx });
    },
    captureMessage(msg, ctx) {
      calls.messages.push({ msg, ctx });
    },
  };
}

test('OPS-003: reportError forwards to the configured tracker with context', async () => {
  const sink = fakeSink();
  await initErrorTracking({ sink, threshold: 1000 });
  reportError(new Error('boom'), { hook: 'afterSave', collection: 'cities' });

  assert.equal(sink.calls.exceptions.length, 1);
  assert.equal(sink.calls.exceptions[0].err.message, 'boom');
  assert.deepEqual(sink.calls.exceptions[0].ctx.extra, { hook: 'afterSave', collection: 'cities' });
  resetErrorTracking();
});

test('OPS-003: reportError wraps non-Error values and never throws', async () => {
  const sink = fakeSink();
  await initErrorTracking({ sink, threshold: 1000 });
  const wrapped = reportError('plain string failure');

  assert.ok(wrapped instanceof Error);
  assert.match(wrapped.message, /plain string failure/);
  assert.equal(sink.calls.exceptions[0].err.message, wrapped.message);
  resetErrorTracking();
});

test('OPS-003: a throwing tracker sink cannot break the caller', async () => {
  await initErrorTracking({
    sink: {
      captureException() {
        throw new Error('tracker down');
      },
      captureMessage() {},
    },
    threshold: 1000,
  });
  assert.doesNotThrow(() => reportError(new Error('x')));
  resetErrorTracking();
});

test('OPS-003: reportError increments the active error-rate monitor', async () => {
  await initErrorTracking({ sink: fakeSink(), threshold: 1000 });
  const monitor = getErrorRateMonitor();
  reportError(new Error('a'));
  reportError(new Error('b'));
  assert.equal(monitor.count, 2);
  resetErrorTracking();
});

test('OPS-003: the rate monitor alerts at the threshold, suppresses, then re-alerts', () => {
  const alerts = [];
  let t = 0;
  const monitor = createErrorRateMonitor({
    threshold: 3,
    windowMs: 1000,
    now: () => t,
    onAlert: (info) => alerts.push(info),
  });

  monitor.record();
  monitor.record();
  assert.equal(alerts.length, 0, 'below threshold must not alert');

  monitor.record();
  assert.equal(alerts.length, 1, 'reaching the threshold must alert');
  assert.equal(alerts[0].count, 3);

  monitor.record();
  assert.equal(alerts.length, 1, 'a sustained storm must not spam within the window');

  t = 500;
  monitor.record();
  assert.equal(alerts.length, 1);

  t = 1000;
  monitor.record();
  assert.equal(alerts.length, 2, 'a new window must alert again');
});

test('OPS-003: the sliding window evicts errors older than windowMs', () => {
  let t = 0;
  const monitor = createErrorRateMonitor({ threshold: 99, windowMs: 1000, now: () => t });
  monitor.record();
  t = 900;
  monitor.record();
  assert.equal(monitor.count, 2);
  t = 1900;
  monitor.record();
  assert.equal(monitor.count, 2, 'the t=0 sample must be evicted at t=1900');
});

test('OPS-003: initErrorTracking without a DSN stays a safe no-op', async () => {
  const previous = process.env.SENTRY_DSN;
  delete process.env.SENTRY_DSN;
  try {
    const { sink } = await initErrorTracking();
    assert.equal(typeof sink.captureException, 'function');
    assert.doesNotThrow(() => reportError(new Error('no dsn configured')));
  } finally {
    if (previous !== undefined) process.env.SENTRY_DSN = previous;
    resetErrorTracking();
  }
});
