import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { pickWritableFields, writableFieldsFor } from './writableFields.js';

const schema = new mongoose.Schema({
  companyId: { type: mongoose.Schema.Types.ObjectId },
  name: { type: String, required: true },
  city: { type: String },
  passwordHash: { type: String },
  sessionVersion: { type: Number },
}, { strict: false });

const Probe = mongoose.models.WritableFieldsProbe
  || mongoose.model('WritableFieldsProbe', schema);

test('pickWritableFields accepts a partial payload without throwing', () => {
  assert.deepEqual(
    pickWritableFields({ name: 'Grand Nile' }, Probe, 'writable-probe'),
    { name: 'Grand Nile' },
  );
});

test('pickWritableFields keeps every supplied writable field', () => {
  assert.deepEqual(
    pickWritableFields({ name: 'Grand Nile', city: 'Cairo' }, Probe, 'writable-probe'),
    { name: 'Grand Nile', city: 'Cairo' },
  );
});

test('pickWritableFields strips unknown and server-owned fields', () => {
  const picked = pickWritableFields(
    { name: 'Grand Nile', extra: 1, companyId: 'x', passwordHash: 'h', sessionVersion: 99, _id: 'i' },
    Probe,
    'writable-probe',
  );
  assert.deepEqual(picked, { name: 'Grand Nile' });
});

test('pickWritableFields returns {} for non-object payloads', () => {
  for (const value of [null, undefined, 1, 'x', [], new Date()]) {
    assert.deepEqual(pickWritableFields(value, Probe, 'writable-probe'), {});
  }
});

test('writableFieldsFor includes audited pass-through fields', () => {
  const fields = writableFieldsFor(Probe, 'bookings');
  assert.ok(fields.includes('mealPlan'));
  assert.ok(fields.includes('convertedInquiryId'));
  assert.ok(!fields.includes('companyId'));
});
