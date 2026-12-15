import test from 'node:test';
import assert from 'node:assert/strict';
import { notificationListQuerySchema, notificationIdParamsSchema } from './notificationValidators.js';

test('notification list query normalizes supported values', () => {
  const result = notificationListQuerySchema.parse({ limit: '25', unreadOnly: 'true' });
  assert.deepEqual(result, { limit: 25, unreadOnly: 'true' });
});

test('notification list query rejects out-of-range limits', () => {
  assert.equal(notificationListQuerySchema.safeParse({ limit: '201' }).success, false);
});

test('notification id params require a MongoDB object id', () => {
  assert.equal(notificationIdParamsSchema.safeParse({ id: '507f1f77bcf86cd799439011' }).success, true);
  assert.equal(notificationIdParamsSchema.safeParse({ id: 'not-an-id' }).success, false);
});
