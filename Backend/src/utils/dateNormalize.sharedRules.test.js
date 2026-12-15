import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { normalizeCheckIn } from './dateNormalize.js';

const golden = JSON.parse(
  readFileSync(
    fileURLToPath(new URL('../../../shared/validation/dateNormalize.golden.json', import.meta.url)),
    'utf8',
  ),
);

test('server date normalization matches the shared golden cases', () => {
  assert.ok(Array.isArray(golden), 'date fixture must be an array');
  assert.ok(golden.length > 0, 'date fixture must contain cases');
  const ids = golden.map((entry) => entry.id);
  assert.ok(ids.every((id) => typeof id === 'string' && id.length > 0), 'every date case needs an id');
  assert.equal(new Set(ids).size, ids.length, 'date case ids must be unique');

  for (const entry of golden) {
    assert.ok(Object.hasOwn(entry, 'input'), `${entry.id}: input`);
    assert.ok(Object.hasOwn(entry, 'expectedServer'), `${entry.id}: expectedServer`);
    const input = entry.input && typeof entry.input === 'object' && '$date' in entry.input
      ? new Date(entry.input.$date)
      : entry.input && typeof entry.input === 'object' && '$undefined' in entry.input
        ? undefined
        : entry.input;
    assert.deepEqual(normalizeCheckIn(input), entry.expectedServer, entry.id);
  }
});
