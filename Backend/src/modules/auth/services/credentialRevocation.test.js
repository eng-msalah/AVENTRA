import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import Employee from '../../employees/models/Employee.js';
import AuthSession from '../models/AuthSession.js';
import { changePassword, deleteUser, updateUserProfile } from './accountWorkflows.js';
import { deleteUserById, resetPassword, updateUser } from './userManagementWorkflows.js';
import { employeesAfterDelete } from '../../../data-foundation/crudHooks.js';

const originalBcryptCompare = bcrypt.compare;
const originalBcryptHash = bcrypt.hash;
const originalFindById = Employee.findById;
const originalFindOne = Employee.findOne;
const originalFindOneAndUpdate = Employee.findOneAndUpdate;
const originalFindByIdAndUpdate = Employee.findByIdAndUpdate;
const originalSessionsUpdateMany = AuthSession.updateMany;

after(() => {
  bcrypt.compare = originalBcryptCompare;
  bcrypt.hash = originalBcryptHash;
  Employee.findById = originalFindById;
  Employee.findOne = originalFindOne;
  Employee.findOneAndUpdate = originalFindOneAndUpdate;
  Employee.findByIdAndUpdate = originalFindByIdAndUpdate;
  AuthSession.updateMany = originalSessionsUpdateMany;
});

function employee(overrides = {}) {
  return {
    _id: '0123456789abcdef01234567',
    email: 'staff@example.test',
    passwordHash: 'old-hash',
    role: 'staff',
    active: true,
    companyId: null,
    ...overrides,
  };
}

test('self-service password change revokes sessions before atomically changing hash/version', async () => {
  const calls = [];
  const user = employee();
  Employee.findById = async () => user;
  bcrypt.compare = async () => true;
  bcrypt.hash = async () => 'new-hash';
  AuthSession.updateMany = async (filter, update) => {
    calls.push(['revoke', filter, update]);
    return { modifiedCount: 2 };
  };
  Employee.findOneAndUpdate = async (filter, update) => {
    calls.push(['password', filter, update]);
    return user;
  };

  const result = await changePassword(user._id, 'OldPassword123', 'NewPassword123');
  assert.equal(result.ok, true);
  assert.equal(calls[0][0], 'revoke');
  assert.equal(calls[0][1].employeeId, user._id);
  assert.equal(calls[0][2].$set.revocationReason, 'password-change');
  assert.equal(calls[1][0], 'password');
  assert.equal(calls[1][1].passwordHash, 'old-hash');
  assert.equal(calls[1][2].$set.passwordHash, 'new-hash');
  assert.equal(calls[1][2].$inc.sessionVersion, 1);
});

test('password change does not update the credential when revocation fails', async () => {
  let credentialWrite = false;
  Employee.findById = async () => employee();
  bcrypt.compare = async () => true;
  bcrypt.hash = async () => 'new-hash';
  AuthSession.updateMany = async () => { throw new Error('session store unavailable'); };
  Employee.findOneAndUpdate = async () => { credentialWrite = true; };

  await assert.rejects(
    () => changePassword('0123456789abcdef01234567', 'OldPassword123', 'NewPassword123'),
    /session store unavailable/,
  );
  assert.equal(credentialWrite, false);
});

test('administrator password reset revokes only the target account sessions and bumps its version', async () => {
  const target = employee({ _id: '111111111111111111111111', companyId: 'aaaaaaaaaaaaaaaaaaaaaaaa' });
  const calls = [];
  Employee.findById = async () => target;
  bcrypt.hash = async () => 'reset-hash';
  AuthSession.updateMany = async (filter, update) => { calls.push(['revoke', filter, update]); return { modifiedCount: 1 }; };
  Employee.findByIdAndUpdate = async (id, update) => { calls.push(['write', id, update]); return target; };

  const result = await resetPassword(target._id, 'NewPassword123', target.companyId);
  assert.equal(result.ok, true);
  assert.equal(calls[0][1].employeeId, target._id);
  assert.equal(calls[0][2].$set.revocationReason, 'password-reset');
  assert.equal(calls[1][1], target._id);
  assert.equal(calls[1][2].$inc.sessionVersion, 1);
  assert.equal(calls[1][2].$set.active, true);
});

test('administrator disable and delete revoke target sessions and increment session version', async () => {
  const target = employee({ _id: '222222222222222222222222', companyId: 'bbbbbbbbbbbbbbbbbbbbbbbb' });
  const calls = [];
  Employee.findById = async () => target;
  AuthSession.updateMany = async (filter, update) => { calls.push(['revoke', filter, update]); return { modifiedCount: 1 }; };
  Employee.findByIdAndUpdate = async (id, update) => { calls.push(['write', id, update]); return target; };

  await updateUser(target._id, { active: false }, target.companyId);
  assert.equal(calls[0][0], 'revoke');
  assert.equal(calls[0][1].employeeId, target._id);
  assert.equal(calls[0][2].$set.revocationReason, 'account-disabled');
  assert.equal(calls[1][2].$set.active, false);
  assert.equal(calls[1][2].$inc.sessionVersion, 1);

  calls.length = 0;
  await deleteUserById(target._id, target.companyId);
  assert.equal(calls[0][2].$set.revocationReason, 'account-deleted');
  assert.equal(calls[1][2].$unset.passwordHash, '');
  assert.equal(calls[1][2].$inc.sessionVersion, 1);
});

test('self account deletion and login email changes revoke prior sessions', async () => {
  const user = employee();
  const calls = [];
  Employee.findById = async () => user;
  bcrypt.compare = async () => true;
  AuthSession.updateMany = async (filter, update) => { calls.push(['revoke', filter, update]); return { modifiedCount: 1 }; };
  Employee.findByIdAndUpdate = async (id, update) => { calls.push(['write', id, update]); return user; };

  await deleteUser(user._id, 'CurrentPassword123');
  assert.equal(calls[0][2].$set.revocationReason, 'account-deleted');
  assert.equal(calls[1][2].$inc.sessionVersion, 1);

  calls.length = 0;
  // Email normalization is exercised by the normal profile path; stub the
  // account lookup query chain used to resolve its company scope.
  Employee.findById = () => ({
    select() { return { lean: async () => ({ companyId: null, email: user.email }) }; },
  });
  Employee.findOne = () => ({ collation: async () => null });
  Employee.findByIdAndUpdate = async (id, update) => {
    calls.push(['write', id, update]);
    return { ...user, email: update.$set.email };
  };
  await updateUserProfile(user._id, { email: 'new-staff@example.test' });
  assert.equal(calls[0][2].$set.revocationReason, 'email-change');
  assert.equal(calls[1][2].$inc.sessionVersion, 1);
});

test('generic employee deletion revokes sessions in the delete transaction', async () => {
  const userId = '333333333333333333333333';
  const transaction = { id: 'transaction' };
  let filter;
  let update;
  let options;
  AuthSession.updateMany = async (f, u, opts) => {
    filter = f;
    update = u;
    options = opts;
    return { modifiedCount: 1 };
  };
  await employeesAfterDelete({ _id: userId }, transaction);
  assert.equal(String(filter.employeeId), userId);
  assert.equal(update.$set.revocationReason, 'account-deleted');
  assert.equal(options.session, transaction);
});
