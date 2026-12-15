import test from 'node:test';
import assert from 'node:assert/strict';
import { closeServer, gracefulShutdown, registerShutdownHandlers } from './shutdown.js';

function createRuntime(calls) {
  return {
    reminderTask: { stop: () => calls.push('job') },
    server: {},
    connection: { close: async () => calls.push('database') },
  };
}

test('closeServer skips an HTTP server that is already stopped', async () => {
  await assert.doesNotReject(() => closeServer({ listening: false }));
});

test('gracefulShutdown stops jobs and closes runtime resources', async () => {
  const calls = [];
  let exitCode;
  await gracefulShutdown(createRuntime(calls), {
    closeWebSocketFn: () => calls.push('websocket'),
    closeServerFn: async () => calls.push('server'),
    flushErrorTrackingFn: async () => calls.push('error-tracking'),
    exit: (code) => {
      exitCode = code;
    },
    timeoutMs: 1000,
  });
  assert.deepEqual(calls.sort(), ['database', 'error-tracking', 'job', 'server', 'websocket']);
  assert.equal(exitCode, 0);
});

test('gracefulShutdown exits with status 1 when a cleanup step fails', async () => {
  const calls = [];
  let exitCode;
  await gracefulShutdown(createRuntime(calls), {
    closeWebSocketFn: () => calls.push('websocket'),
    closeServerFn: async () => {
      throw new Error('close failed');
    },
    flushErrorTrackingFn: async () => calls.push('error-tracking'),
    exit: (code) => {
      exitCode = code;
    },
    timeoutMs: 1000,
  });
  assert.equal(exitCode, 1);
});

test('gracefulShutdown exits with status 1 when cleanup exceeds the deadline', async () => {
  const calls = [];
  let exitCode;
  await gracefulShutdown(createRuntime(calls), {
    closeWebSocketFn: () => calls.push('websocket'),
    closeServerFn: () => new Promise(() => {}),
    flushErrorTrackingFn: async () => calls.push('error-tracking'),
    exit: (code) => {
      exitCode = code;
    },
    timeoutMs: 5,
  });
  assert.equal(exitCode, 1);
});

test('registerShutdownHandlers registers both signals and runs shutdown only once', async () => {
  const listeners = {};
  const processRef = {
    once: (signal, handler) => {
      listeners[signal] = handler;
    },
  };
  const calls = [];
  let exitCode;
  const shutdown = registerShutdownHandlers(createRuntime(calls), {
    processRef,
    closeWebSocketFn: () => calls.push('websocket'),
    closeServerFn: async () => calls.push('server'),
    flushErrorTrackingFn: async () => calls.push('error-tracking'),
    exit: (code) => {
      exitCode = code;
    },
    timeoutMs: 1000,
  });

  assert.deepEqual(Object.keys(listeners).sort(), ['SIGINT', 'SIGTERM']);

  const first = shutdown('SIGTERM');
  const second = shutdown('SIGTERM');
  await Promise.all([first, second]);

  assert.deepEqual(calls.sort(), ['database', 'error-tracking', 'job', 'server', 'websocket']);
  assert.equal(exitCode, 0);
});
