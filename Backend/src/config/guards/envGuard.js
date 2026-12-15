/**
 * Boot-time environment validation (OPS-005).
 *
 * The server reads its configuration from `Backend/.env` via dotenv. Historically
 * a missing required value only surfaced as a runtime failure much later (a
 * rejected login, a mongoose connection error) or not at all, and some
 * documented variables were never read. This guard makes the required set
 * explicit and fails closed in production so a misconfigured deployment refuses
 * to start with a message that names every problem at once.
 *
 * Policy (mirrors config/guards/authGuard.js and config/guards/corsGuard.js — production is
 * strict, everything else is permissive but loud):
 *   - NODE_ENV=production -> MONGODB_URI and JWT_SECRET are REQUIRED and a
 *     short JWT_SECRET is rejected; `validateEnv().errors` is non-empty and
 *     `assertEnvConfigured()` throws.
 *   - any other environment -> the same problems are returned as WARNINGS so
 *     local development and the test suite keep working. (The test suite never
 *     sets MONGODB_URI; it injects TEST_MONGODB_URI instead.)
 *
 * CORS_ORIGIN is validated separately by config/guards/corsGuard.js, and the
 * AUTH_DISABLED escape hatch by config/guards/authGuard.js. This module covers the
 * remaining required secrets.
 *
 * DOC-003 additionally validates the OPTIONAL settings that are easy to
 * misconfigure without noticing: numeric values, 0/1 flags, enum values, and
 * format-sensitive strings (connection strings, durations, URLs) declared in
 * config/envSchema.js. Those are reported as warnings in every environment:
 * they all have working defaults, so a previously-booting deployment must never
 * start failing to boot over an optional setting.
 *
 * The helpers are pure and env-injectable so they can be unit tested without
 * mutating `process.env`.
 */

import { envSource } from '../env.js';
import {
  ENV_SCHEMA,
  booleanEnvVariables,
  enumEnvVariables,
  numericEnvVariables,
  requiredEnvVariables,
  stringEnvVariables,
} from '../envSchema.js';
import { isAuthDisabled, isProduction, isTestEnv } from './authGuard.js';

/** Secrets/secrets-like values that MUST be present in production. */
export const REQUIRED_IN_PRODUCTION = requiredEnvVariables();

/** Minimum acceptable JWT_SECRET length (see .env.example). */
export const MIN_JWT_SECRET_LENGTH = ENV_SCHEMA.JWT_SECRET.minLength;

export const NUMERIC_ENV_VARS = numericEnvVariables();
export const ENUM_ENV_VARS = enumEnvVariables();
export const BOOLEAN_ENV_VARS = booleanEnvVariables();
export const STRING_ENV_VARS = stringEnvVariables();

function read(env, key) {
  return (env[key] || '').trim();
}

/**
 * Validates the environment. Returns `{ errors, warnings }` — errors are fatal
 * (assertEnvConfigured throws), warnings are only logged. Never throws itself.
 */
export function validateEnv(env = envSource()) {
  const errors = [];
  const warnings = [];

  // The running server connects with MONGODB_URI only (database.js); the migration
  // runner's legacy MONGO_URI alias does not make a deployment bootable, so it
  // is intentionally not accepted here.
  const mongoUri = read(env, 'MONGODB_URI');
  const jwtSecret = read(env, 'JWT_SECRET');
  const authDisabled = isAuthDisabled(env);
  const shortSecret = jwtSecret.length > 0 && jwtSecret.length < MIN_JWT_SECRET_LENGTH;

  if (isProduction(env)) {
    if (!mongoUri) {
      errors.push(
        'MONGODB_URI is required in production (a MongoDB replica-set connection string).',
      );
    }
    if (!jwtSecret && !authDisabled) {
      errors.push(
        'JWT_SECRET is required in production. Generate one with: ' +
          'node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"',
      );
    } else if (shortSecret) {
      errors.push(`JWT_SECRET must be at least ${MIN_JWT_SECRET_LENGTH} characters in production.`);
    }
  } else {
    if (!mongoUri && !isTestEnv(env)) {
      warnings.push(
        'MONGODB_URI is not set: the server cannot connect to MongoDB (see .env.example).',
      );
    }
    if (!jwtSecret && !authDisabled) {
      warnings.push(
        'JWT_SECRET is not set: all protected requests will be rejected (see .env.example).',
      );
    } else if (shortSecret && !isTestEnv(env)) {
      warnings.push(`JWT_SECRET is shorter than the recommended ${MIN_JWT_SECRET_LENGTH} characters.`);
    }
  }

  if (mongoUri && !ENV_SCHEMA.MONGODB_URI.pattern.test(mongoUri)) {
    const message =
      `MONGODB_URI must be a mongodb:// or mongodb+srv:// connection string ` +
      `(got "${mongoUri}"; see .env.example).`;
    if (isProduction(env)) errors.push(message);
    else warnings.push(message);
  }

  // Optional settings (DOC-003): report a malformed value instead of letting it
  // fail silently at runtime. Warnings only, in every environment — see the
  // header note on why these are never fatal.
  for (const [name, spec] of Object.entries(NUMERIC_ENV_VARS)) {
    const raw = read(env, name);
    if (raw === '') continue;
    const value = Number(raw);
    if (!Number.isFinite(value)) {
      warnings.push(`${name} must be a number (got "${raw}"; see .env.example).`);
    } else if (spec.type === 'integer' && !Number.isInteger(value)) {
      warnings.push(`${name} must be a whole number (got "${raw}"; see .env.example).`);
    } else if (spec.min !== undefined && value < spec.min) {
      warnings.push(
        `${name} must be at least ${spec.min} (got "${raw}"; see .env.example).`,
      );
    }
  }
  for (const [name, spec] of Object.entries(ENUM_ENV_VARS)) {
    const raw = read(env, name);
    if (raw === '') continue;
    const value = spec.ignoreCase ? raw.toLowerCase() : raw;
    if (!spec.values.includes(value)) {
      const expected = spec.label || 'one of ' + spec.values.join(', ');
      warnings.push(name + ' must be ' + expected + ' (got "' + raw + '"; see .env.example).');
    }
  }
  for (const name of Object.keys(BOOLEAN_ENV_VARS)) {
    const raw = read(env, name);
    if (raw === '') continue;
    if (raw !== '0' && raw !== '1') {
      warnings.push(`${name} must be zero or one (got "${raw}"; see .env.example).`);
    }
  }
  for (const [name, spec] of Object.entries(STRING_ENV_VARS)) {
    if (REQUIRED_IN_PRODUCTION.includes(name)) continue;
    const raw = read(env, name);
    if (raw === '' || !spec.pattern) continue;
    if (!spec.pattern.test(raw)) {
      warnings.push(`${name} must be ${spec.label} (got "${raw}"; see .env.example).`);
    }
  }

  return { errors, warnings };
}

/**
 * Fail closed at boot: throws a single error listing every missing/invalid
 * required value. No-op when nothing is wrong. Safe to call unconditionally —
 * it only rejects in NODE_ENV=production.
 */
export function assertEnvConfigured(env = envSource()) {
  const { errors } = validateEnv(env);
  if (errors.length === 0) return;

  throw new Error(
    'Refusing to start: invalid environment configuration.\n' +
      errors.map((e) => `  - ${e}`).join('\n') +
      '\nSet the values in Backend/.env (see Backend/.env.example).',
  );
}

/** Non-fatal configuration warnings to log at boot ([] when there are none). */
export function envWarnings(env = envSource()) {
  return validateEnv(env).warnings;
}

export default { validateEnv, assertEnvConfigured, envWarnings };
