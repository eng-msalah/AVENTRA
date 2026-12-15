import test from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { validate, validateQuery, validateParams } from './validation.js';
import { AppError } from '../../errors/AppError.js';

function run(middleware, req) {
  return new Promise((resolve) => {
    middleware(req, {}, (err) => resolve(err));
  });
}

function queryWithGetter(raw) {
  const req = {};
  Object.defineProperty(req, 'query', {
    get() { return raw; },
    configurable: true,
  });
  return req;
}

test('validateQuery replaces the Express 5 query getter with parsed values', async () => {
  const req = queryWithGetter({ limit: '25' });
  const err = await run(validateQuery(z.object({ limit: z.coerce.number().int() })), req);
  assert.equal(err, undefined);
  assert.deepEqual(req.query, { limit: 25 });
});

test('validateQuery reports Zod 4 validation details as a 400', async () => {
  const req = queryWithGetter({ limit: '999' });
  const err = await run(validateQuery(z.object({ limit: z.coerce.number().max(100) })), req);
  assert.ok(err instanceof AppError);
  assert.equal(err.statusCode, 400);
  assert.equal(err.details[0].field, 'limit');
  assert.equal(typeof err.details[0].message, 'string');
  assert.equal(typeof err.details[0].code, 'string');
});

test('validate reports body validation details without throwing a TypeError', async () => {
  const req = { body: { email: 'not-an-email' } };
  const err = await run(validate(z.object({ email: z.string().email() })), req);
  assert.ok(err instanceof AppError);
  assert.equal(err.details[0].field, 'email');
});

test('validateParams replaces params with parsed values', async () => {
  const req = { params: { id: 'abc' } };
  const err = await run(validateParams(z.object({ id: z.string().min(3) })), req);
  assert.equal(err, undefined);
  assert.deepEqual(req.params, { id: 'abc' });
});

test('validateParams reports invalid params as a 400', async () => {
  const req = { params: { id: 'ab' } };
  const err = await run(validateParams(z.object({ id: z.string().min(3) })), req);
  assert.ok(err instanceof AppError);
  assert.equal(err.details[0].field, 'id');
});
