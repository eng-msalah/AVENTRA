import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { setSessionCookie, clearSessionCookie, sessionCookieName } from './sessionCookie.js';

test('production session cookie uses __Host-, Secure, HttpOnly, SameSite, Path=/ and no Domain', () => {
  const original = { NODE_ENV: process.env.NODE_ENV, COOKIE_SECURE: process.env.COOKIE_SECURE, COOKIE_SAMESITE: process.env.COOKIE_SAMESITE };
  process.env.NODE_ENV = 'production';
  process.env.COOKIE_SECURE = '0';
  process.env.COOKIE_SAMESITE = 'lax';
  try {
    assert.equal(sessionCookieName(), '__Host-st_session');
    const calls = [];
    const res = { cookie: (...args) => calls.push(['set', ...args]), clearCookie: (...args) => calls.push(['clear', ...args]) };
    const token = jwt.sign({ sub: 'u1' }, 'test', { expiresIn: '1h' });
    setSessionCookie({}, res, token);
    clearSessionCookie({}, res);
    const [, , , attrs] = calls[0];
    assert.equal(attrs.httpOnly, true);
    assert.equal(attrs.secure, true);
    assert.equal(attrs.sameSite, 'lax');
    assert.equal(attrs.path, '/');
    assert.equal(Object.hasOwn(attrs, 'domain'), false);
    assert.equal(calls[1][1], '__Host-st_session');
    assert.equal(calls[2][1], 'st_session'); // clear pre-prefix rollout cookie too
  } finally {
    for (const [key, value] of Object.entries(original)) value === undefined ? delete process.env[key] : process.env[key] = value;
  }
});
