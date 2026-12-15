import test from 'node:test';
import assert from 'node:assert/strict';
import { companyLogoBodySchema } from './companyLogoValidators.js';

test('company logo validator accepts a base64 image', () => {
  assert.equal(companyLogoBodySchema.safeParse({ dataUrl: 'data:image/png;base64,aGVsbG8=' }).success, true);
});

test('company logo validator rejects non-image and empty payloads', () => {
  assert.equal(companyLogoBodySchema.safeParse({}).success, false);
  assert.equal(companyLogoBodySchema.safeParse({ dataUrl: 'data:text/plain;base64,aGVsbG8=' }).success, false);
  assert.equal(companyLogoBodySchema.safeParse({ dataUrl: 'data:image/png;base64,' }).success, false);
});
