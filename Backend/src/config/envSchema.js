import { DATABASE_DEFAULTS } from './database.js';

export const MONGO_URI_PATTERN = /^mongodb(\+srv)?:\/\/\S+$/i;
const HTTP_URL_PATTERN = /^https?:\/\/\S+$/i;
const DURATION_PATTERN = /^\d+(ms|s|m|h|d|w|y)?$/i;

/**
 * Single source of truth for every environment variable the server reads.
 *
 * Each entry declares its type, its default and the validation rule used both
 * at boot (config/guards/envGuard.js) and at read time (config/env.js). Adding a
 * variable here is enough for the accessor and the startup validation to agree.
 */
export const ENV_SCHEMA = Object.freeze({
  // Required secrets.
  MONGODB_URI: {
    type: 'string',
    pattern: MONGO_URI_PATTERN,
    label: 'a mongodb:// or mongodb+srv:// connection string',
    requiredInProduction: true,
  },
  JWT_SECRET: { type: 'string', minLength: 32, requiredInProduction: true, secret: true },
  MONGODB_DNS_SERVERS: { type: 'string', label: 'comma-separated DNS server IPs' },

  // Numeric settings.
  PORT: { type: 'integer', defaultValue: 8000, min: 0 },
  RATE_LIMIT_MAX_REQUESTS: { type: 'integer', defaultValue: 100, min: 1 },
  LOGIN_RATE_LIMIT_MAX_REQUESTS: { type: 'integer', defaultValue: 20, min: 1 },
  SHUTDOWN_TIMEOUT_MS: { type: 'integer', defaultValue: 10_000, min: 0 },
  MONGODB_SERVER_SELECTION_TIMEOUT_MS: {
    type: 'integer',
    defaultValue: DATABASE_DEFAULTS.SERVER_SELECTION_TIMEOUT_MS,
    min: 1,
  },
  PDF_HTML_MAX_BYTES: { type: 'integer', defaultValue: 5 * 1024 * 1024, min: 1 },
  PDF_RENDER_TIMEOUT_MS: { type: 'integer', defaultValue: 20_000, min: 1 },
  PDF_MAX_CONCURRENT_RENDERS: { type: 'integer', defaultValue: 2, min: 1 },
  PDF_MAX_QUEUED_RENDERS: { type: 'integer', defaultValue: 8, min: 0 },
  ERROR_ALERT_THRESHOLD: { type: 'integer', defaultValue: 5, min: 1 },
  ERROR_ALERT_WINDOW_MS: { type: 'integer', defaultValue: 60_000, min: 1 },
  BACKUP_RETENTION: { type: 'integer', defaultValue: 14, min: 0 },

  // Enumerated settings.
  LOG_LEVEL: { type: 'enum', values: ['trace', 'debug', 'info', 'warn', 'error', 'fatal', 'silent'] },
  COOKIE_SAMESITE: { type: 'enum', values: ['lax', 'strict', 'none'], ignoreCase: true, defaultValue: 'lax' },
  NODE_ENV: { type: 'enum', values: ['development', 'test', 'production'], defaultValue: 'development' },

  // Boolean flags (0/1).
  COOKIE_SECURE: { type: 'boolean', defaultValue: false },
  AUTH_DISABLED: { type: 'boolean', defaultValue: false },
  SKIP_SHOTS: { type: 'boolean', defaultValue: false },

  // Optional strings and URLs.
  MONGO_URI: { type: 'string', pattern: MONGO_URI_PATTERN, label: 'a mongodb:// or mongodb+srv:// connection string' },
  TEST_MONGODB_URI: {
    type: 'string',
    pattern: MONGO_URI_PATTERN,
    label: 'a mongodb:// or mongodb+srv:// connection string',
  },
  JWT_EXPIRES_IN: {
    type: 'string',
    pattern: DURATION_PATTERN,
    label: 'a duration such as 7d, 12h or 3600',
    defaultValue: '7d',
  },
  UPLOAD_DIR: { type: 'string' },
  CHROME_PATH: { type: 'string' },
  PLAYWRIGHT_BROWSERS_PATH: { type: 'string' },
  SENTRY_DSN: { type: 'string', pattern: HTTP_URL_PATTERN, label: 'an http(s) URL' },
  SENTRY_ENVIRONMENT: { type: 'string' },
  SENTRY_RELEASE: { type: 'string' },
  BASE: { type: 'string', pattern: HTTP_URL_PATTERN, label: 'an http(s) URL', defaultValue: 'http://localhost:5173' },
  AUDIT_EMAIL: { type: 'string', defaultValue: 'audit@silver.local' },
  AUDIT_PASSWORD: { type: 'string', defaultValue: 'Password123' },
  AUDIT_CHROME: { type: 'string' },
  SMOKE_BASE_URL: {
    type: 'string',
    pattern: HTTP_URL_PATTERN,
    label: 'an http(s) URL',
    defaultValue: 'http://127.0.0.1:8000',
  },
  ADMIN_EMAIL: { type: 'string', defaultValue: '' },
  MONGOD_BIN: { type: 'string' },
  npm_package_version: { type: 'string', defaultValue: '4.8.0' },
});

/** The schema entry for `name`, or a helpful TypeError for a typo. */
export function envSpec(name) {
  const spec = ENV_SCHEMA[name];
  if (!spec) throw new TypeError(`Unknown environment variable: ${name}`);
  return spec;
}

/** The declared default for `name`. */
export function envDefault(name) {
  return envSpec(name).defaultValue;
}

/** The accepted values for an enum variable. */
export function enumValues(name) {
  const spec = envSpec(name);
  if (spec.type !== 'enum') throw new TypeError(`${name} is not an enum environment variable`);
  return spec.values;
}

/** Variables the server cannot start without in production. */
export function requiredEnvVariables() {
  return Object.entries(ENV_SCHEMA)
    .filter(([, spec]) => spec.requiredInProduction)
    .map(([name]) => name);
}

/** Raw environment value without applying a default. */
export function readEnv(name, source) {
  return source?.[name];
}

export function parseEnvInteger(name, fallback, source) {
  const spec = envSpec(name);
  if (spec.type !== 'integer') throw new TypeError(`Unknown integer environment variable: ${name}`);
  const raw = String(source?.[name] ?? '').trim();
  if (!raw) return fallback ?? spec.defaultValue;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < (spec.min ?? Number.MIN_SAFE_INTEGER)) {
    return fallback ?? spec.defaultValue;
  }
  return value;
}

export function parseEnvBoolean(name, fallback, source) {
  const spec = envSpec(name);
  if (spec.type !== 'boolean') throw new TypeError(`Unknown boolean environment variable: ${name}`);
  const raw = String(source?.[name] ?? '').trim();
  if (!raw) return fallback ?? spec.defaultValue;
  if (raw === '1') return true;
  if (raw === '0') return false;
  return fallback ?? spec.defaultValue;
}

export function parseEnvEnum(name, fallback, source) {
  const spec = envSpec(name);
  if (spec.type !== 'enum') throw new TypeError(`Unknown enum environment variable: ${name}`);
  const raw = String(source?.[name] ?? '').trim();
  if (!raw) return fallback ?? spec.defaultValue;
  const value = spec.ignoreCase ? raw.toLowerCase() : raw;
  return spec.values.includes(value) ? value : (fallback ?? spec.defaultValue);
}

export function parseEnvString(name, fallback, source) {
  const spec = envSpec(name);
  if (spec.type !== 'string') throw new TypeError(`Unknown string environment variable: ${name}`);
  const raw = source?.[name];
  if (raw === undefined || raw === null || raw === '') return fallback ?? spec.defaultValue;
  return String(raw);
}

export function numericEnvVariables() {
  return Object.fromEntries(Object.entries(ENV_SCHEMA).filter(([, spec]) => spec.type === 'integer'));
}

export function enumEnvVariables() {
  return Object.fromEntries(Object.entries(ENV_SCHEMA).filter(([, spec]) => spec.type === 'enum'));
}

export function booleanEnvVariables() {
  return Object.fromEntries(Object.entries(ENV_SCHEMA).filter(([, spec]) => spec.type === 'boolean'));
}

export function stringEnvVariables() {
  return Object.fromEntries(Object.entries(ENV_SCHEMA).filter(([, spec]) => spec.type === 'string'));
}
