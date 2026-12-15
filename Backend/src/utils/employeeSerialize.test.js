import test from 'node:test';
import assert from 'node:assert/strict';
import { stripEmployeeSecrets, toEmployeeJson } from './employeeSerialize.js';

test('employee serialization never exposes the internal session version', () => {
  const employee = {
    _id: '0123456789abcdef01234567',
    companyId: null,
    fullName: 'Test Employee',
    passwordHash: 'private-hash',
    sessionVersion: 4,
  };
  const result = toEmployeeJson(employee);
  assert.equal(result.passwordHash, undefined);
  assert.equal(result.sessionVersion, undefined);
});

test('employee write sanitization removes a client-supplied session version', () => {
  const result = stripEmployeeSecrets({ fullName: 'Test Employee', sessionVersion: 100 });
  assert.equal(result.fullName, 'Test Employee');
  assert.equal(result.sessionVersion, undefined);
});
