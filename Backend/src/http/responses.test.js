import test from 'node:test';
import assert from 'node:assert/strict';
import { sendSuccess, sendError, errorCodeFor } from './responses.js';

function fakeRes() {
  return {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test('sendSuccess uses the standard success envelope and defaults to 200', () => {
  const res = fakeRes();
  sendSuccess(res, { data: [1] });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { ok: true, data: [1] });
});

test('sendSuccess honours an explicit status code', () => {
  const res = fakeRes();
  sendSuccess(res, { user: { id: 'u1' } }, 201);
  assert.equal(res.statusCode, 201);
  assert.deepEqual(res.body, { ok: true, user: { id: 'u1' } });
});

test('sendError uses the standard failure envelope with a derived code', () => {
  const res = fakeRes();
  sendError(res, 404, 'Not found');
  assert.equal(res.statusCode, 404);
  assert.deepEqual(res.body, { ok: false, error: 'Not found', code: 'NOT_FOUND' });
});

test('sendError carries validation errors and extra fields', () => {
  const res = fakeRes();
  sendError(res, 400, 'Invalid payload', {
    code: 'VALIDATION_ERROR',
    errors: [{ field: 'name', message: 'required' }],
    conflict: true,
  });
  assert.deepEqual(res.body, {
    ok: false,
    error: 'Invalid payload',
    code: 'VALIDATION_ERROR',
    errors: [{ field: 'name', message: 'required' }],
    conflict: true,
  });
});

test('sendError supports legacy non-standard statuses (e.g. 200 + ok:false)', () => {
  const res = fakeRes();
  sendError(res, 200, 'Upload failed');
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.ok, false);
  assert.equal(res.body.code, 'ERROR');
});

test('errorCodeFor falls back to ERROR for unknown statuses', () => {
  assert.equal(errorCodeFor(418), 'ERROR');
  assert.equal(errorCodeFor(403), 'FORBIDDEN');
});
