import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import {
  UpdateValidationError,
  schemaIssues,
  assertValidUpdate,
  isSchemaValidationError,
} from './updateValidation.js';

/**
 * DB-001 unit tests for the pre-write bulkWrite guard. These pin the exact
 * semantics the whole-state sync relies on and that match Mongoose's own
 * `runValidators: true` on updates (verified against Mongoose 8):
 *
 *   - only the paths present in the payload are validated (absent required
 *     fields never block a partial write);
 *   - known paths are cast while validating, so a castable string passes and an
 *     uncastable one is reported;
 *   - unknown keys pass through untouched (models are `strict: false`).
 *
 * No database connection is needed: `Model.validate` compiles a throwaway
 * document and never touches the server.
 */

const schema = new mongoose.Schema({
  name: { type: String, required: true },
  status: { type: String, enum: ['a', 'b'], default: 'a' },
  seats: { type: Number, min: 0 },
  flag: { type: Boolean },
}, { strict: false, minimize: false });

const Probe = mongoose.models.Db001Probe || mongoose.model('Db001Probe', schema);

test('schemaIssues returns no problems for a valid payload', async () => {
  assert.deepEqual(await schemaIssues(Probe, { status: 'a', seats: 3, flag: true }), []);
});

test('schemaIssues reports an out-of-enum value', async () => {
  const issues = await schemaIssues(Probe, { status: 'nope' });
  assert.equal(issues.length, 1);
  assert.equal(issues[0].field, 'status');
  assert.match(issues[0].message, /enum|valid enum value|`nope`/i);
});

test('schemaIssues only validates the paths it is given (absent required is fine)', async () => {
  // `name` is required but absent — a partial update must not fail on it.
  assert.deepEqual(await schemaIssues(Probe, { status: 'b' }), []);
});

test('schemaIssues enforces a present-but-invalid required value', async () => {
  const issues = await schemaIssues(Probe, { name: '' });
  assert.equal(issues.length, 1);
  assert.equal(issues[0].field, 'name');
});

test('schemaIssues enforces the min range only for the supplied path', async () => {
  const issues = await schemaIssues(Probe, { seats: -1 });
  assert.equal(issues.length, 1);
  assert.equal(issues[0].field, 'seats');
});

test('schemaIssues accepts a castable value but rejects an uncastable one', async () => {
  assert.deepEqual(await schemaIssues(Probe, { seats: '7' }), []);
  const issues = await schemaIssues(Probe, { seats: 'abc' });
  assert.equal(issues.length, 1);
  assert.equal(issues[0].field, 'seats');
});

test('schemaIssues ignores unknown keys (strict:false pass-through)', async () => {
  assert.deepEqual(await schemaIssues(Probe, { mealPlan: 'HB', arbitrary: { a: 1 } }), []);
});

test('schemaIssues ignores _id present in the payload (stripped before write)', async () => {
  // The helper validates the values of the keys it is given; a valid ObjectId
  // string for _id casts cleanly, so a stray _id never causes a false failure.
  assert.deepEqual(await schemaIssues(Probe, { _id: new mongoose.Types.ObjectId() }), []);
});

test('schemaIssues attaches the batch index to each problem', async () => {
  const issues = await schemaIssues(Probe, { status: 'nope' }, 4);
  assert.equal(issues.length, 1);
  assert.equal(issues[0].index, 4);
});

test('assertValidUpdate resolves silently for a valid payload', async () => {
  await assert.doesNotReject(assertValidUpdate(Probe, { status: 'a' }));
});

test('assertValidUpdate throws a 400 UpdateValidationError with details', async () => {
  await assert.rejects(
    assertValidUpdate(Probe, { status: 'nope', seats: -2 }, { index: 1 }),
    (err) => {
      assert.ok(err instanceof UpdateValidationError);
      assert.equal(err.status, 400);
      assert.equal(err.code, 'VALIDATION_ERROR');
      assert.equal(err.isOperational, true);
      assert.ok(Array.isArray(err.details));
      assert.deepEqual(
        err.details.map((d) => d.field).sort(),
        ['seats', 'status'],
      );
      assert.ok(err.details.every((d) => d.index === 1));
      return true;
    },
  );
});

test('isSchemaValidationError matches Mongoose errors only, never AppError', async () => {
  const { ValidationError } = await import('../errors/AppError.js');
  assert.equal(isSchemaValidationError(new ValidationError('nope')), false);
  try {
    await Probe.validate({ status: 'nope' });
    assert.fail('expected validation to throw');
  } catch (err) {
    assert.equal(isSchemaValidationError(err), true);
  }
});
