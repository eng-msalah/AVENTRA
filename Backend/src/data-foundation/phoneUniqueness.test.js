import test from 'node:test';
import assert from 'node:assert/strict';
import Client from '../modules/clients/models/Client.js';
import { normalizeClientPhone, findClientPhoneConflict } from './phoneUniqueness.js';

/**
 * TENANT-002 unit tests for the shared phone-uniqueness helper.
 *
 * Client.findOne is replaced with a tiny in-memory stand-in that honours the
 * exact operators the helper emits (companyId equality, phoneNormalized $in,
 * _id $nin). This lets us assert the tenant scoping directly and prove that a
 * client belonging to another company can never be returned — and therefore
 * its name can never end up in an error message.
 */

let rows = [];
let lastFilter = null;
const realFindOne = Client.findOne;

Client.findOne = (filter) => {
  lastFilter = filter;
  return {
    lean: async () =>
      rows.find(
        (r) =>
          String(r.companyId) === String(filter.companyId) &&
          filter.phoneNormalized.$in.includes(r.phoneNormalized) &&
          !(filter._id && filter._id.$nin.map(String).includes(String(r._id))),
      ) || null,
  };
};

test.after(() => {
  Client.findOne = realFindOne;
});

const COMPANY_A = 'ffffffffffffffffff00000a';
const COMPANY_B = 'ffffffffffffffffff00000b';

test('normalizeClientPhone trims strings and blanks non-strings', () => {
  assert.equal(normalizeClientPhone('  20100  '), '20100');
  assert.equal(normalizeClientPhone('   '), '');
  assert.equal(normalizeClientPhone(null), '');
  assert.equal(normalizeClientPhone(undefined), '');
  assert.equal(normalizeClientPhone(42), '');
});

test('no phones -> null, no query issued', async () => {
  lastFilter = null;
  assert.equal(await findClientPhoneConflict({ companyId: COMPANY_A, phones: ['', '   '] }), null);
  assert.equal(lastFilter, null);
});

test('scopes the lookup to the caller company and excludes the writing ids', async () => {
  rows = [];
  await findClientPhoneConflict({
    companyId: COMPANY_A,
    phones: ['20100', '20100', ''],
    excludeIds: ['ffffffffffffffffff0000aa', 'not-an-id'],
  });
  assert.equal(String(lastFilter.companyId), COMPANY_A);
  assert.deepEqual(lastFilter.phoneNormalized.$in, ['20100']);
  assert.deepEqual(lastFilter._id.$nin.map(String), ['ffffffffffffffffff0000aa']);
});

test('returns the conflicting doc when it belongs to the same company', async () => {
  rows = [{ _id: 'AAAAAAAAAAAAAAAAAAAAAAAA', companyId: COMPANY_A, phoneNormalized: '20100', fullName: 'Same Co' }];
  const hit = await findClientPhoneConflict({ companyId: COMPANY_A, phones: ['20100'] });
  assert.equal(hit.fullName, 'Same Co');
});

test('never returns a client from another company (name cannot leak)', async () => {
  // The phone exists in COMPANY_B only; the caller belongs to COMPANY_A.
  rows = [{ _id: 'BBBBBBBBBBBBBBBBBBBBBBBB', companyId: COMPANY_B, phoneNormalized: '20100', fullName: 'Other Tenant' }];
  const hit = await findClientPhoneConflict({ companyId: COMPANY_A, phones: ['20100'] });
  assert.equal(hit, null);
  assert.ok(!JSON.stringify(hit).includes('Other Tenant'));
});

test('fails closed without a valid company scope', async () => {
  await assert.rejects(() => findClientPhoneConflict({ phones: ['20100'] }), /companyId/);
  await assert.rejects(() => findClientPhoneConflict({ companyId: 'nope', phones: ['20100'] }), /companyId/);
});
