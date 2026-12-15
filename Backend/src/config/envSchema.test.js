import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ENV_SCHEMA,
  booleanEnvVariables,
  enumEnvVariables,
  enumValues,
  envDefault,
  numericEnvVariables,
  parseEnvBoolean,
  parseEnvEnum,
  parseEnvInteger,
  parseEnvString,
  requiredEnvVariables,
  stringEnvVariables,
} from './envSchema.js';

test('the schema is the single source of truth for every runtime variable', () => {
  const groups = [
    numericEnvVariables(),
    enumEnvVariables(),
    booleanEnvVariables(),
    stringEnvVariables(),
  ];
  const declared = groups.reduce((total, group) => total + Object.keys(group).length, 0);
  assert.equal(declared, Object.keys(ENV_SCHEMA).length);

  assert.deepEqual(requiredEnvVariables(), ['MONGODB_URI', 'JWT_SECRET']);
  assert.equal(envDefault('ERROR_ALERT_THRESHOLD'), 5);
  assert.equal(envDefault('ERROR_ALERT_WINDOW_MS'), 60_000);
  assert.equal(envDefault('BACKUP_RETENTION'), 14);
  assert.equal(envDefault('JWT_EXPIRES_IN'), '7d');
  assert.equal(envDefault('COOKIE_SAMESITE'), 'lax');
  assert.equal(envDefault('NODE_ENV'), 'development');
});

test('parseEnvInteger applies the schema default and min without call-site fallbacks', () => {
  assert.equal(parseEnvInteger('PDF_RENDER_TIMEOUT_MS', undefined, {}), 20_000);
  assert.equal(parseEnvInteger('PDF_RENDER_TIMEOUT_MS', undefined, { PDF_RENDER_TIMEOUT_MS: '1500' }), 1500);
  assert.equal(parseEnvInteger('PDF_RENDER_TIMEOUT_MS', undefined, { PDF_RENDER_TIMEOUT_MS: '0' }), 20_000);
  assert.equal(parseEnvInteger('BACKUP_RETENTION', undefined, { BACKUP_RETENTION: '30' }), 30);
});

test('parseEnvBoolean only accepts 0 and 1', () => {
  assert.equal(parseEnvBoolean('COOKIE_SECURE', undefined, {}), false);
  assert.equal(parseEnvBoolean('COOKIE_SECURE', undefined, { COOKIE_SECURE: '1' }), true);
  assert.equal(parseEnvBoolean('COOKIE_SECURE', undefined, { COOKIE_SECURE: '0' }), false);
  assert.equal(parseEnvBoolean('SKIP_SHOTS', undefined, { SKIP_SHOTS: 'true' }), false);
  assert.equal(parseEnvBoolean('AUTH_DISABLED', true, { AUTH_DISABLED: 'yes' }), true);
});

test('parseEnvEnum normalizes case and falls back to the schema default', () => {
  assert.equal(parseEnvEnum('COOKIE_SAMESITE', undefined, { COOKIE_SAMESITE: 'None' }), 'none');
  assert.equal(parseEnvEnum('COOKIE_SAMESITE', undefined, { COOKIE_SAMESITE: 'off' }), 'lax');
  assert.deepEqual(enumValues('COOKIE_SAMESITE'), ['lax', 'strict', 'none']);
  assert.equal(parseEnvEnum('NODE_ENV', undefined, {}), 'development');
});

test('parseEnvString applies schema defaults but preserves blank optional values', () => {
  assert.equal(parseEnvString('JWT_EXPIRES_IN', undefined, {}), '7d');
  assert.equal(parseEnvString('UPLOAD_DIR', undefined, {}), undefined);
  assert.equal(parseEnvString('UPLOAD_DIR', undefined, { UPLOAD_DIR: './files' }), './files');
  assert.equal(parseEnvString('ADMIN_EMAIL', undefined, {}), '');
});

test('unknown variables fail loudly instead of silently using undefined', () => {
  assert.throws(() => parseEnvInteger('NOT_A_VARIABLE', 1, {}), /Unknown environment variable/);
  assert.throws(() => parseEnvBoolean('NOT_A_VARIABLE', false, {}), /Unknown environment variable/);
  assert.throws(() => parseEnvString('NOT_A_VARIABLE', undefined, {}), /Unknown environment variable/);
});
