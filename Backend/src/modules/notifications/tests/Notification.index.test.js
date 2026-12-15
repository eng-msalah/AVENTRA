import test from 'node:test';
import assert from 'node:assert/strict';
import Notification from '../models/Notification.js';
import { INDEX_DEFS } from '../../../data-foundation/ensureIndexes.js';

/**
 * TENANT-004 index assertion: the notification dedupe key is tenant-scoped on
 * (companyId, bookingId, type), and the old globally-keyed (bookingId, type)
 * index is gone.
 */

test('Notification declares a unique (companyId, bookingId, type) index', () => {
  const indexes = Notification.schema.indexes();

  const scoped = indexes.find(
    ([keys]) => keys.companyId === 1 && keys.bookingId === 1 && keys.type === 1,
  );
  assert.ok(scoped, 'expected a compound index on companyId+bookingId+type');
  const [, opts] = scoped;
  assert.equal(opts.unique, true, 'the tenant-scoped index must be unique');
  assert.equal(opts.name, 'uq_notifications_companyId_bookingId_type');
  assert.deepEqual(
    opts.partialFilterExpression,
    { bookingId: { $type: 'objectId' } },
    'only booking-scoped reminders should participate in the key',
  );
});

test('Notification no longer declares a non-tenant-scoped (bookingId, type) index', () => {
  const indexes = Notification.schema.indexes();
  const legacy = indexes.find(
    ([keys]) =>
      keys.bookingId === 1 && keys.type === 1 && keys.companyId === undefined,
  );
  assert.equal(legacy, undefined, 'legacy (bookingId, type) index must be removed');
});

test('record-created notifications have a tenant-scoped idempotency index', () => {
  const scoped = Notification.schema.indexes().find(
    ([keys]) => keys.companyId === 1 && keys.recordType === 1 && keys.recordId === 1,
  );
  assert.ok(scoped, 'expected a compound index on companyId+recordType+recordId');
  assert.equal(scoped[1].unique, true);
  assert.equal(scoped[1].name, 'uq_notifications_companyId_recordType_recordId');
  assert.deepEqual(scoped[1].partialFilterExpression, { recordId: { $type: 'objectId' } });
  const bootIndex = INDEX_DEFS.find((entry) => entry.opts.name === scoped[1].name);
  assert.ok(bootIndex, 'expected the idempotency index to be created at boot');
  assert.equal(bootIndex.model, Notification);
});
