import test from 'node:test';
import assert from 'node:assert/strict';
import { syncStateBodySchema, stateSnapshotQuerySchema } from './stateValidators.js';

test('sync state accepts legacy-compatible payload fields', () => {
  const result = syncStateBodySchema.safeParse({ data: { hotels: [] }, force: true, custom: 1 });
  assert.equal(result.success, true);
});

test('sync state rejects arrays and missing data payloads', () => {
  assert.equal(syncStateBodySchema.safeParse({}).success, false);
  assert.equal(syncStateBodySchema.safeParse({ data: [] }).success, false);
});

test('snapshot query validates pagination values without rejecting slices', () => {
  assert.equal(stateSnapshotQuerySchema.safeParse({ slices: 'hotels,bookings', limit: '25' }).success, true);
  assert.equal(stateSnapshotQuerySchema.safeParse({ limit: '-1' }).success, false);
});
