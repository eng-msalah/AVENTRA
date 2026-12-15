import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { normalizePhoneE164 } from './phone.js';

const golden = JSON.parse(
  readFileSync(
    fileURLToPath(new URL('../../../shared/validation/phone.golden.json', import.meta.url)),
    'utf8',
  ),
);

test('server phone normalization matches the shared golden cases', () => {
  assert.ok(Array.isArray(golden), 'phone fixture must be an array');
  assert.ok(golden.length > 0, 'phone fixture must contain cases');
  const ids = golden.map((entry) => entry.id);
  assert.ok(ids.every((id) => typeof id === 'string' && id.length > 0), 'every phone case needs an id');
  assert.equal(new Set(ids).size, ids.length, 'phone case ids must be unique');

  for (const entry of golden) {
    assert.ok(Object.hasOwn(entry, 'phone'), `${entry.id}: phone`);
    assert.equal(typeof entry.expected, 'string', `${entry.id}: expected`);
    if (Object.hasOwn(entry, 'countryCode')) {
      assert.equal(typeof entry.countryCode, 'string', `${entry.id}: countryCode`);
    }
    assert.equal(
      normalizePhoneE164(entry.phone, entry.countryCode ?? undefined),
      entry.expected,
      entry.id,
    );
  }
});
