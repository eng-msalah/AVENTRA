import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { listen } from './server.js';
import { initializeBackend } from './startup.js';

function createRuntimeDependencies(calls, overrides = {}) {
  const connection = { close: async () => {} };
  const server = new EventEmitter();
  const reminderTask = { stop: () => {} };

  return {
    initErrorTracking: async () => calls.push('telemetry'),
    assertAuthDisabledAllowed: () => {},
    assertEnvConfigured: () => {},
    envWarnings: () => [],
    isAuthDisabled: () => false,
    isJwtConfigured: () => false,
    connectDatabase: async () => {
      calls.push('database');
      return connection;
    },
    seedEmailTemplates: async () => calls.push('seed'),
    getApplied: async () => {
      calls.push('ledger');
      return { keys: () => new Set() };
    },
    planMigrations: () => {
      calls.push('plan');
      return { pending: [], applied: [] };
    },
    migrations: [],
    ensureUniqueIndexes: async () => calls.push('indexes'),
    ensureAuthSessionIndexes: async () => calls.push('auth-session-indexes'),
    createApp: () => {
      calls.push('app');
      return {};
    },
    serverPort: () => 8000,
    listen: async () => {
      calls.push('listen');
      return server;
    },
    initWebSocket: () => calls.push('websocket'),
    startCheckInReminderCron: async () => {
      calls.push('reminders');
      return reminderTask;
    },
    reportError: () => {},
    exit: () => {},
    ...overrides,
  };
}

test('listen resolves when the HTTP server starts listening', async () => {
  const server = new EventEmitter();
  server.off = EventEmitter.prototype.off;
  server.listen = () => {
    queueMicrotask(() => server.emit('listening'));
    return server;
  };
  const app = { listen: () => server.listen() };

  const result = await listen(app, 8000);
  assert.equal(result, server);
});

test('listen rejects when the HTTP server emits a startup error', async () => {
  const server = new EventEmitter();
  server.off = EventEmitter.prototype.off;
  server.listen = () => {
    queueMicrotask(() => server.emit('error', new Error('address in use')));
    return server;
  };
  const app = { listen: () => server.listen() };

  await assert.rejects(() => listen(app, 8000), /address in use/);
});

test('initializeBackend runs startup phases in order and returns the runtime', async () => {
  const calls = [];
  const dependencies = createRuntimeDependencies(calls);

  const runtime = await initializeBackend(dependencies);

  assert.deepEqual(calls, [
    'telemetry',
    'database',
    'seed',
    'ledger',
    'plan',
    'indexes',
    'auth-session-indexes',
    'app',
    'listen',
    'websocket',
    'reminders',
  ]);
  assert.equal(runtime.connection.close instanceof Function, true);
  assert.ok(runtime.server instanceof EventEmitter);
  assert.ok(runtime.reminderTask);
});

test('initializeBackend continues when the migration ledger cannot be read', async () => {
  const calls = [];
  const runtime = await initializeBackend(
    createRuntimeDependencies(calls, {
      getApplied: async () => {
        throw new Error('ledger unavailable');
      },
    }),
  );

  assert.ok(runtime.server);
  assert.ok(calls.includes('indexes'));
  assert.ok(calls.includes('listen'));
});

test('initializeBackend refuses to serve when auth session indexes cannot be ensured', async () => {
  const calls = [];
  await assert.rejects(
    () => initializeBackend(createRuntimeDependencies(calls, {
      ensureAuthSessionIndexes: async () => {
        calls.push('auth-session-index-failure');
        throw new Error('session index failure');
      },
    })),
    /session index failure/,
  );
  assert.ok(calls.includes('auth-session-index-failure'));
  assert.ok(!calls.includes('app'));
  assert.ok(!calls.includes('listen'));
});

test('initializeBackend continues when boot-time index setup fails', async () => {
  const calls = [];
  const runtime = await initializeBackend(
    createRuntimeDependencies(calls, {
      ensureUniqueIndexes: async () => {
        throw new Error('index failure');
      },
    }),
  );

  assert.ok(runtime.server);
  assert.ok(calls.includes('app'));
  assert.ok(calls.includes('listen'));
});

test('initializeBackend aborts startup when the database connection fails', async () => {
  const calls = [];
  await assert.rejects(
    () =>
      initializeBackend(
        createRuntimeDependencies(calls, {
          connectDatabase: async () => {
            throw new Error('database down');
          },
        }),
      ),
    /database down/,
  );
  assert.ok(!calls.includes('seed'));
  assert.ok(!calls.includes('listen'));
});

test('initializeBackend reports runtime server errors and exits', async () => {
  const calls = [];
  let reported;
  let exitCode;

  const runtime = await initializeBackend(
    createRuntimeDependencies(calls, {
      reportError: (error, context) => {
        reported = { error, context };
      },
      exit: (code) => {
        exitCode = code;
      },
    }),
  );

  const error = new Error('runtime failure');
  runtime.server.emit('error', error);

  assert.equal(reported.error, error);
  assert.equal(reported.context.phase, 'runtime');
  assert.equal(exitCode, 1);
});
