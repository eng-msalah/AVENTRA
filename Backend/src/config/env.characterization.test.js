import test from 'node:test';
import assert from 'node:assert/strict';
import { env } from './env.js';

const ORIGINAL = { ...process.env };

test('env.server.port keeps the prior parse semantics and default fallback', () => {
  const previous = process.env.PORT;
  process.env.PORT = '4500';
  try {
    assert.equal(env.server.port(), 4500);
    delete process.env.PORT;
    assert.equal(env.server.port(), 8000);
  } finally {
    if (previous === undefined) delete process.env.PORT;
    else process.env.PORT = previous;
  }
});

test('env.db.migrationUri preserves the caller fallback and precedence', () => {
  const prevMongo = process.env.MONGO_URI;
  const prevMongoDb = process.env.MONGODB_URI;
  process.env.MONGO_URI = 'mongodb://localhost:27017/tenant-override';
  process.env.MONGODB_URI = 'mongodb://localhost:27017/tenant-db';
  try {
    assert.equal(env.db.migrationUri('mongodb://localhost:27017/fallback'), 'mongodb://localhost:27017/tenant-override');
    delete process.env.MONGO_URI;
    assert.equal(env.db.migrationUri('mongodb://localhost:27017/fallback'), 'mongodb://localhost:27017/tenant-db');
  } finally {
    if (prevMongo === undefined) delete process.env.MONGO_URI; else process.env.MONGO_URI = prevMongo;
    if (prevMongoDb === undefined) delete process.env.MONGODB_URI; else process.env.MONGODB_URI = prevMongoDb;
  }
});

test('env.db.serverSelectionTimeoutMs uses the positive integer override or caller fallback', () => {
  const previous = process.env.MONGODB_SERVER_SELECTION_TIMEOUT_MS;
  process.env.MONGODB_SERVER_SELECTION_TIMEOUT_MS = '25000';
  try {
    assert.equal(env.db.serverSelectionTimeoutMs(10_000), 25_000);
    process.env.MONGODB_SERVER_SELECTION_TIMEOUT_MS = 'invalid';
    assert.equal(env.db.serverSelectionTimeoutMs(10_000), 10_000);
  } finally {
    if (previous === undefined) delete process.env.MONGODB_SERVER_SELECTION_TIMEOUT_MS;
    else process.env.MONGODB_SERVER_SELECTION_TIMEOUT_MS = previous;
  }
});

test('env.server.nodeEnv reads NODE_ENV through the enum parser', () => {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = 'test';
  try {
    assert.equal(env.server.nodeEnv(), 'test');
    process.env.NODE_ENV = 'staging';
    assert.equal(env.server.nodeEnv(), 'development');
    delete process.env.NODE_ENV;
    assert.equal(env.server.nodeEnv(), 'development');
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  }
});

test('env.logging.level preserves the prior test/production behavior', () => {
  const previous = { ...process.env };
  process.env.LOG_LEVEL = 'warn';
  process.env.NODE_ENV = 'test';
  try {
    assert.equal(env.logging.level(), 'warn');
    delete process.env.LOG_LEVEL;
    assert.equal(env.logging.level(), 'silent');
  } finally {
    for (const key of Object.keys(process.env)) {
      if (!(key in previous)) delete process.env[key];
    }
    Object.assign(process.env, previous);
  }
});

process.on('exit', () => {
  Object.keys(process.env).forEach((key) => {
    if (!(key in ORIGINAL)) delete process.env[key];
  });
  Object.assign(process.env, ORIGINAL);
});
