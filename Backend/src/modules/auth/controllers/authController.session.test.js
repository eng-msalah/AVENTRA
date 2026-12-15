import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import AuthSession from '../models/AuthSession.js';
import AuthService from '../services/authService.js';
import { login, logout } from './authController.js';
import { SESSION_COOKIE_NAME } from '../../../utils/sessionCookie.js';
import { csrfTokenForSession } from '../../../utils/csrf.js';

const originalSecret = process.env.JWT_SECRET;
const originalUpdateOne = AuthSession.updateOne;
const originalLoginUser = AuthService.loginUser;
const secret = 'test-session-secret-which-is-at-least-32-characters';
process.env.JWT_SECRET = secret;

after(() => {
  AuthSession.updateOne = originalUpdateOne;
  AuthService.loginUser = originalLoginUser;
  if (originalSecret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = originalSecret;
});

function tokenFor(sessionId) {
  return jwt.sign({
    sub: new mongoose.Types.ObjectId().toString(),
    sid: sessionId,
    principalType: 'employee',
    sessionVersion: 0,
  }, secret, { expiresIn: '1h' });
}

function responseHarness() {
  const state = { status: null, body: null, cleared: null, set: null };
  const res = {
    status(status) { state.status = status; return this; },
    json(body) { state.body = body; return this; },
    clearCookie(name, options) { state.cleared = { name, options }; return this; },
    cookie(name, value, options) { state.set = { name, value, options }; return this; },
  };
  return { res, state };
}

test('browser login sets an HttpOnly cookie and omits the JWT from its JSON response', async () => {
  AuthService.loginUser = async () => ({
    token: jwt.sign({ sub: new mongoose.Types.ObjectId().toString(), sid: 'login-session', principalType: 'employee', sessionVersion: 0 }, secret, { expiresIn: '1h' }),
    user: { _id: 'user', email: 'agent@example.test', name: 'Agent', role: 'staff' }, company: null, expiresIn: 3600,
  });
  const { res, state } = responseHarness();
  await login({ headers: { origin: 'http://localhost:5173' }, body: { email: 'agent@example.test', password: 'secret' } }, res);
  assert.equal(state.set.options.httpOnly, true);
  assert.equal(state.body.ok, true);
  assert.equal(Object.hasOwn(state.body, 'token'), false);
  assert.equal(typeof state.body.csrfToken, 'string');
});

test('logout revokes only the signed-in token and clears its cookie', async () => {
  const userId = new mongoose.Types.ObjectId().toString();
  const token = jwt.sign({ sub: userId, sid: 'logout-current', principalType: 'employee', sessionVersion: 0 }, secret, { expiresIn: '1h' });
  let filter;
  AuthSession.updateOne = async (f) => { filter = f; return { modifiedCount: 1 }; };
  const { res, state } = responseHarness();

  await logout({ headers: { authorization: `Bearer ${token}` }, secure: true }, res);

  assert.equal(filter.sessionId, 'logout-current');
  assert.equal(filter.employeeId, userId);
  assert.equal(filter.principalType, 'employee');
  assert.equal(state.cleared.name, SESSION_COOKIE_NAME);
  assert.equal(state.status, 200);
  assert.equal(state.body.ok, true);
});

test('logout is idempotent for already-revoked and missing credentials', async () => {
  let writes = 0;
  AuthSession.updateOne = async () => { writes += 1; return { modifiedCount: 0 }; };
  const second = responseHarness();
  await logout({ headers: { authorization: `Bearer ${tokenFor('already-revoked')}` } }, second.res);
  assert.equal(second.state.status, 200);
  assert.equal(writes, 1);

  const missing = responseHarness();
  await logout({ headers: {} }, missing.res);
  assert.equal(missing.state.status, 200);
  assert.equal(missing.state.cleared.name, SESSION_COOKIE_NAME);
  assert.equal(writes, 1);
});

test('logout accepts the HttpOnly cookie and requires its session-bound CSRF token', async () => {
  const token = tokenFor('cookie-session');
  let filter;
  AuthSession.updateOne = async (f) => { filter = f; return { modifiedCount: 1 }; };
  const { res, state } = responseHarness();
  const req = { method: 'POST', headers: {
    cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    origin: 'http://localhost:5173',
    'x-csrf-token': csrfTokenForSession('cookie-session'),
  } };
  assert.equal(req.headers.authorization, undefined);

  await logout(req, res);

  assert.equal(filter.sessionId, 'cookie-session');
  assert.equal(state.status, 200);
});

test('logout clears the cookie and does not claim success when revocation storage fails', async () => {
  AuthSession.updateOne = async () => { throw new Error('database unavailable'); };
  const { res, state } = responseHarness();
  await assert.rejects(
    () => logout({ headers: { authorization: `Bearer ${tokenFor('db-failure')}` } }, res),
    /database unavailable/,
  );
  assert.equal(state.cleared.name, SESSION_COOKIE_NAME);
  assert.equal(state.body, null);
});
