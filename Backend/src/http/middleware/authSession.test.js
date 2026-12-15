import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import Employee from '../../modules/employees/models/Employee.js';
import AuthSession from '../../modules/auth/models/AuthSession.js';
import { requireAuth } from './auth.js';
import { SESSION_COOKIE_NAME } from '../../utils/sessionCookie.js';
import { csrfTokenForSession } from '../../utils/csrf.js';

const originalSecret = process.env.JWT_SECRET;
const originalNodeEnv = process.env.NODE_ENV;
const originalFindById = Employee.findById;
const originalExists = AuthSession.exists;
const secret = 'test-session-secret-which-is-at-least-32-characters';
process.env.JWT_SECRET = secret;
process.env.NODE_ENV = 'test';

after(() => {
  Employee.findById = originalFindById;
  AuthSession.exists = originalExists;
  if (originalSecret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = originalSecret;
  if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = originalNodeEnv;
});

function issueToken(claims = {}) {
  return jwt.sign({
    sub: '0123456789abcdef01234567',
    sid: 'device-session-1',
    principalType: 'employee',
    sessionVersion: 0,
    companyId: null,
    ...claims,
  }, secret, { expiresIn: '1h' });
}

function invoke(token) {
  const req = { headers: { authorization: `Bearer ${token}` } };
  const response = { statusCode: null, body: null };
  const res = {
    status(code) { response.statusCode = code; return this; },
    json(body) { response.body = body; return this; },
  };
  let nextCalled = false;
  return requireAuth()(req, res, () => { nextCalled = true; }).then(() => ({ req, response, nextCalled }));
}

test('valid active session authenticates and exposes its revocation identity', async () => {
  const previous = AuthSession.exists;
  const userPrevious = Employee.findById;
  AuthSession.exists = async (filter) => {
    assert.equal(filter.sessionId, 'device-session-1');
    assert.equal(filter.employeeId, '0123456789abcdef01234567');
    assert.equal(filter.sessionVersion, 0);
    assert.equal(filter.companyId, null);
    return { _id: 'session-record' };
  };
  Employee.findById = () => ({
    select() { return this; },
    lean: async () => ({ role: 'admin', active: true, companyId: null, sessionVersion: 0 }),
  });

  try {
    const result = await invoke(issueToken());
    assert.equal(result.nextCalled, true);
    assert.equal(result.req.auth.sessionId, 'device-session-1');
    assert.equal(result.req.auth.sessionVersion, 0);
    assert.equal(result.req.auth.role, 'admin');
  } finally {
    AuthSession.exists = previous;
    Employee.findById = userPrevious;
  }
});

test('HttpOnly cookie authenticates through SEC-001 and unsafe cookie requests require CSRF', async () => {
  const existsPrevious = AuthSession.exists;
  const findPrevious = Employee.findById;
  AuthSession.exists = async () => ({ _id: 'session-record' });
  Employee.findById = () => ({ select() { return this; }, lean: async () => ({ role: 'staff', active: true, companyId: null, sessionVersion: 0 }) });
  const token = issueToken();
  const response = () => ({ statusCode: null, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } });
  try {
    const safeReq = { method: 'GET', headers: { cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}` } };
    let safeNext = false;
    await requireAuth()(safeReq, response(), () => { safeNext = true; });
    assert.equal(safeNext, true);
    assert.equal(safeReq.auth.authMethod, 'cookie');

    const unsafeReq = { method: 'POST', headers: { cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`, origin: 'http://localhost:5173' } };
    const denied = response();
    await requireAuth()(unsafeReq, denied, () => assert.fail('missing CSRF token must reject'));
    assert.equal(denied.statusCode, 403);
    assert.equal(denied.body.code, 'CSRF_INVALID');

    unsafeReq.headers['x-csrf-token'] = csrfTokenForSession('device-session-1');
    let unsafeNext = false;
    await requireAuth()(unsafeReq, response(), () => { unsafeNext = true; });
    assert.equal(unsafeNext, true);
  } finally { AuthSession.exists = existsPrevious; Employee.findById = findPrevious; }
});

test('revoked or missing session records reject an otherwise valid JWT', async () => {
  const previous = AuthSession.exists;
  const userPrevious = Employee.findById;
  AuthSession.exists = async () => null;
  Employee.findById = () => ({
    select() { return this; },
    lean: async () => ({ role: 'staff', active: true, companyId: null, sessionVersion: 0 }),
  });

  try {
    const result = await invoke(issueToken());
    assert.equal(result.nextCalled, false);
    assert.equal(result.response.statusCode, 401);
    assert.equal(result.response.body.authRequired, true);
  } finally {
    AuthSession.exists = previous;
    Employee.findById = userPrevious;
  }
});

test('legacy token without session claims is rejected and never reaches account lookup', async () => {
  const previous = Employee.findById;
  let lookedUp = false;
  Employee.findById = () => { lookedUp = true; throw new Error('must not query'); };
  try {
    const token = jwt.sign({ sub: '0123456789abcdef01234567' }, secret, { expiresIn: '1h' });
    const result = await invoke(token);
    assert.equal(result.nextCalled, false);
    assert.equal(result.response.statusCode, 401);
    assert.equal(lookedUp, false);
  } finally {
    Employee.findById = previous;
  }
});

test('malformed and expired session JWTs are rejected', async () => {
  const previous = Employee.findById;
  let lookedUp = false;
  Employee.findById = () => { lookedUp = true; throw new Error('must not query'); };
  try {
    const malformed = await invoke(issueToken({ sid: '', sessionVersion: -1 }));
    assert.equal(malformed.response.statusCode, 401);

    const expired = jwt.sign({
      sub: '0123456789abcdef01234567', sid: 'expired', principalType: 'employee',
      sessionVersion: 0, companyId: null,
    }, secret, { expiresIn: '-1s' });
    const expiredResult = await invoke(expired);
    assert.equal(expiredResult.response.statusCode, 401);
    assert.equal(lookedUp, false);
  } finally {
    Employee.findById = previous;
  }
});

test('changed account session version and changed tenant reject old session claims', async () => {
  const existsPrevious = AuthSession.exists;
  const findPrevious = Employee.findById;
  let sessionLookups = 0;
  AuthSession.exists = async () => { sessionLookups += 1; return { _id: 'session' }; };
  Employee.findById = () => ({
    select() { return this; },
    lean: async () => ({ role: 'staff', active: true, companyId: null, sessionVersion: 1 }),
  });
  try {
    const versionMismatch = await invoke(issueToken({ sessionVersion: 0 }));
    assert.equal(versionMismatch.response.statusCode, 401);
    assert.equal(sessionLookups, 0);

    Employee.findById = () => ({
      select() { return this; },
      lean: async () => ({ role: 'staff', active: true, companyId: 'fedcba987654321001234567', sessionVersion: 0 }),
    });
    const tenantMismatch = await invoke(issueToken({ companyId: null }));
    assert.equal(tenantMismatch.response.statusCode, 401);
    assert.equal(sessionLookups, 0);
  } finally {
    AuthSession.exists = existsPrevious;
    Employee.findById = findPrevious;
  }
});
