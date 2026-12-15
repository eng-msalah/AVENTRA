import test from 'node:test';
import assert from 'node:assert/strict';

import {
  slugifyName,
  entityKeyOf,
  ENTITY_CONFIG,
  REFERENCE_ENTITY_KEYS,
  UNIQUE_ENTITY_KEYS,
  assertNoEntityDuplicates,
} from './uniqueness.js';
import { INDEX_DEFS } from './ensureIndexes.js';

/**
 * DB-005 unit tests: the cross-entity uniqueness registry is coherent and the
 * DB indexes it points at actually exist. The DB-dependent behaviour (friendly
 * 409s on both write paths) is covered by routes/db005.uniqueness.test.js.
 */

test('slugifyName trims, collapses whitespace and lowercases', () => {
  assert.equal(slugifyName('  Grand   Nile  Hotel '), 'grand nile hotel');
  assert.equal(slugifyName('CAIRO'), 'cairo');
  assert.equal(slugifyName(''), '');
  assert.equal(slugifyName(null), '');
  assert.equal(slugifyName(42), '');
});

test('entityKeyOf joins slugged fields with a pipe', () => {
  assert.equal(entityKeyOf({ hotelName: 'Grand Nile', city: 'Cairo' }, ['hotelName', 'city']), 'grand nile|cairo');
  assert.equal(entityKeyOf({ nameEn: 'Cairo' }, ['nameEn']), 'cairo');
  assert.equal(entityKeyOf({}, ['nameEn']), '');
});

test('the registry covers every unique entity with the required shape', () => {
  assert.deepEqual(UNIQUE_ENTITY_KEYS, [...REFERENCE_ENTITY_KEYS, 'clients']);
  assert.deepEqual(REFERENCE_ENTITY_KEYS, ['hotels', 'cities', 'airlines', 'providers']);
  for (const key of UNIQUE_ENTITY_KEYS) {
    const cfg = ENTITY_CONFIG[key];
    assert.ok(cfg, `missing registry entry for ${key}`);
    assert.ok(cfg.model, `${key}: model`);
    assert.equal(typeof cfg.keyOf, 'function', `${key}: keyOf`);
    assert.equal(typeof cfg.describe, 'function', `${key}: describe`);
    assert.equal(typeof cfg.indexName, 'string', `${key}: indexName`);
    assert.ok(Array.isArray(cfg.selectFields) && cfg.selectFields.length > 0, `${key}: selectFields`);
    assert.equal(typeof cfg.messages.batch, 'function', `${key}: messages.batch`);
    assert.equal(typeof cfg.messages.conflict, 'function', `${key}: messages.conflict`);
  }
});

test('every registry indexName matches a UNIQUE index in ensureIndexes', () => {
  for (const key of UNIQUE_ENTITY_KEYS) {
    const cfg = ENTITY_CONFIG[key];
    const def = INDEX_DEFS.find((d) => d.opts && d.opts.name === cfg.indexName);
    assert.ok(def, `${key}: no DB index named ${cfg.indexName}`);
    assert.equal(def.model, cfg.model, `${key}: index model mismatch`);
    assert.equal(def.opts.unique, true, `${key}: index is not unique`);
    assert.ok('companyId' in def.spec, `${key}: index is not tenant-scoped`);
  }
});

test('client messages are preserved verbatim for the app', () => {
  const { messages } = ENTITY_CONFIG.clients;
  assert.equal(
    messages.batch({}),
    'Phone number conflict: two clients share the same phone.',
  );
  assert.equal(
    messages.conflict({ existing: { fullName: 'Alice Alpha' } }),
    'Phone number conflict: "Alice Alpha" already uses this phone.',
  );
});

test('name-entity messages name the conflicting identity', () => {
  const hotel = ENTITY_CONFIG.hotels.messages;
  assert.equal(
    hotel.batch({ describe: 'Grand Nile / Cairo' }),
    'Two hotels in this batch share the same identity: "Grand Nile / Cairo".',
  );
  assert.equal(
    hotel.conflict({ describe: 'Grand Nile / Cairo' }),
    'A hotel with this identity already exists: "Grand Nile / Cairo". Rename it or reuse the existing record.',
  );
});

test('assertNoEntityDuplicates fails closed without a tenant scope', async () => {
  await assert.rejects(
    () => assertNoEntityDuplicates('clients', [{ phoneNormalized: '20100' }], undefined),
    (err) => err.status === 403,
  );
  await assert.rejects(
    () => assertNoEntityDuplicates('hotels', [{ hotelName: 'X' }], 'not-an-objectid'),
    (err) => err.status === 403,
  );
});

test('assertNoEntityDuplicates is a no-op for empty batches and unknown keys', async () => {
  assert.equal(await assertNoEntityDuplicates('clients', [], undefined), null);
  assert.equal(await assertNoEntityDuplicates('hotels', [], undefined), null);
  assert.equal(await assertNoEntityDuplicates('nope', [{ a: 1 }], undefined), null);
});
