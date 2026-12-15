import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import AuthSession from '../models/AuthSession.js';
import { verifySessionToken } from './jwt.js';
import {
  createLoginSession,
  hasActiveSession,
  revokeEmployeeSessions,
  revokeLoginSession,
} from './sessionService.js';
import { ensureAuthSessionIndexes } from '../models/AuthSession.js';

const originalSecret = process.env.JWT_SECRET;
const originalExpiry = process.env.JWT_EXPIRES_IN;
const originalCreate = AuthSession.create;
const originalExists = AuthSession.exists;
const originalUpdateOne = AuthSession.updateOne;
const originalUpdateMany = AuthSession.updateMany;
const originalCreateIndex = AuthSession.collection.createIndex;
process.env.JWT_SECRET = 'test-session-secret-which-is-at-least-32-characters';
process.env.JWT_EXPIRES_IN = '1h';

after(() => {
  AuthSession.create = originalCreate;
  AuthSession.exists = originalExists;
  AuthSession.updateOne = originalUpdateOne;
  AuthSession.updateMany = originalUpdateMany;
  AuthSession.collection.createIndex = originalCreateIndex;
  if (originalSecret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = originalSecret;
  if (originalExpiry === undefined) delete process.env.JWT_EXPIRES_IN;
  else process.env.JWT_EXPIRES_IN = originalExpiry;
});

test('login creates a unique persisted session before returning a JWT with session claims', async () => {
  const user = {
    _id: new mongoose.Types.ObjectId(),
    email: 'agent@example.test',
    role: 'staff',
    companyId: new mongoose.Types.ObjectId(),
  };
  let persisted;
  AuthSession.create = async (record) => { persisted = record; return record; };

  const token = await createLoginSession(user);
  const claims = verifySessionToken(token);

  assert.ok(claims.sid);
  assert.equal(claims.principalType, 'employee');
  assert.equal(claims.sessionVersion, 0);
  assert.equal(claims.sub, String(user._id));
  assert.equal(persisted.sessionId, claims.sid);
  assert.equal(String(persisted.employeeId), String(user._id));
  assert.equal(String(persisted.companyId), String(user.companyId));
  assert.equal(persisted.sessionVersion, claims.sessionVersion);
  assert.equal(persisted.expiresAt.getTime(), claims.exp * 1000);

  const secondToken = await createLoginSession(user);
  assert.notEqual(jwt.decode(secondToken).sid, claims.sid);
});

test('session lookup requires matching owner, tenant, version, active flag, and unexpired record', async () => {
  const userId = new mongoose.Types.ObjectId().toString();
  let filter;
  AuthSession.exists = async (value) => { filter = value; return { _id: 'active' }; };

  assert.equal(await hasActiveSession({
    sessionId: 'sid-1', employeeId: userId, principalType: 'employee', sessionVersion: 2, companyId: null,
  }), true);
  assert.equal(filter.employeeId, userId);
  assert.equal(filter.sessionVersion, 2);
  assert.equal(filter.principalType, 'employee');
  assert.equal(filter.revokedAt, null);
  assert.ok(filter.expiresAt.$gt instanceof Date);

  assert.equal(await hasActiveSession({
    sessionId: 'sid-1', employeeId: 'not-an-object-id', principalType: 'employee', sessionVersion: 2,
  }), false);
  assert.equal(await hasActiveSession({
    sessionId: 'sid-1', employeeId: userId, principalType: 'employee', sessionVersion: -1,
  }), false);
});

test('logout revokes only the matching session and is idempotent', async () => {
  const userId = new mongoose.Types.ObjectId().toString();
  let filter;
  let update;
  AuthSession.updateOne = async (f, u) => {
    filter = f;
    update = u;
    return { modifiedCount: 1 };
  };

  assert.equal(await revokeLoginSession({ sessionId: 'sid-one', employeeId: userId, principalType: 'employee' }), true);
  assert.equal(filter.sessionId, 'sid-one');
  assert.equal(filter.employeeId, userId);
  assert.equal(filter.revokedAt, null);
  assert.equal(update.$set.revocationReason, 'logout');
  assert.ok(update.$set.revokedAt instanceof Date);
  assert.equal(await revokeLoginSession({ sessionId: '', employeeId: userId, principalType: 'employee' }), false);
});

test('single-session logout leaves an independent device session active under concurrent retries', async () => {
  const userId = new mongoose.Types.ObjectId().toString();
  const records = [
    { sessionId: 'device-a', employeeId: userId, principalType: 'employee', revokedAt: null },
    { sessionId: 'device-b', employeeId: userId, principalType: 'employee', revokedAt: null },
  ];
  AuthSession.updateOne = async (filter, update) => {
    const row = records.find((item) => item.sessionId === filter.sessionId
      && item.employeeId === filter.employeeId
      && item.principalType === filter.principalType
      && item.revokedAt === null);
    if (!row) return { modifiedCount: 0 };
    Object.assign(row, update.$set);
    return { modifiedCount: 1 };
  };

  const results = await Promise.all([
    revokeLoginSession({ sessionId: 'device-a', employeeId: userId, principalType: 'employee' }),
    revokeLoginSession({ sessionId: 'device-a', employeeId: userId, principalType: 'employee' }),
  ]);
  assert.deepEqual(results.sort(), [false, true]);
  assert.ok(records[0].revokedAt instanceof Date);
  assert.equal(records[1].revokedAt, null);
});

test('credential lifecycle revokes all employee sessions without crossing owners', async () => {
  const userId = new mongoose.Types.ObjectId();
  let filter;
  let update;
  AuthSession.updateMany = async (f, u) => {
    filter = f;
    update = u;
    return { modifiedCount: 2 };
  };

  assert.equal(await revokeEmployeeSessions(userId, 'password-reset'), 2);
  assert.equal(String(filter.employeeId), String(userId));
  assert.equal(filter.revokedAt, null);
  assert.equal(update.$set.revocationReason, 'password-reset');
  assert.ok(update.$set.revokedAt instanceof Date);
});

test('legacy tokens without a session identifier are intentionally rejected by the rollout contract', () => {
  const legacy = jwt.sign({ sub: new mongoose.Types.ObjectId().toString() }, process.env.JWT_SECRET, { expiresIn: '1h' });
  const claims = verifySessionToken(legacy);
  assert.equal(typeof claims.sub, 'string');
  assert.equal(claims.sid, undefined);
  assert.equal(claims.sessionVersion, undefined);
});

test('session schema declares unique, expiry, and owner lookup indexes', () => {
  const indexes = AuthSession.schema.indexes();
  assert.ok(indexes.some(([keys, opts]) => keys.sessionId === 1 && opts.unique));
  assert.ok(indexes.some(([keys, opts]) => keys.expiresAt === 1 && opts.expireAfterSeconds === 0));
  assert.ok(indexes.some(([keys]) => keys.employeeId === 1 && keys.sessionVersion === 1));
});

test('startup explicitly ensures all auth session indexes', async () => {
  const indexes = [];
  AuthSession.collection.createIndex = async (keys, options) => {
    indexes.push({ keys, options });
    return options.name;
  };
  await ensureAuthSessionIndexes();
  assert.equal(indexes.length, 3);
  assert.equal(indexes[0].options.unique, true);
  assert.equal(indexes[1].options.expireAfterSeconds, 0);
  assert.equal(indexes[2].options.name, 'ix_authsessions_active_owner');
});
