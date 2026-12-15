import pino from 'pino';
import { env, envSource } from '../config/env.js';
import { sanitizeErrorForReporting, sanitizeSensitiveText } from './sanitizeError.js';

/**
 * OPS-002: single structured logger for the server runtime.
 *
 * Replaces ad-hoc `console.*` calls in the application code (app/middleware/
 * routes/services/jobs/ws) with one pino instance that provides:
 *   - JSON output on stdout (every line parses as JSON),
 *   - level control via `LOG_LEVEL` (debug|info|warn|error; `silent` to mute),
 *   - request correlation via `logger.child({ requestId })`,
 *   - redaction of sensitive fields (passwords, tokens, cookies, PII).
 *
 * CLI utilities (migrations/, scripts/) and the test harness keep using
 * `console.*` on purpose: their output is human-readable operator/CLI text, not
 * application telemetry, so routing it through a JSON logger would be a
 * regression. `no-console` in eslint.config.js enforces this split.
 */

/** Field paths scrubbed from every log record. `*.x` covers nested objects. */
export const REDACT_PATHS = [
  'password',
  '*.password',
  'passwordHash',
  '*.passwordHash',
  'token',
  '*.token',
  'accessToken',
  '*.accessToken',
  'refreshToken',
  '*.refreshToken',
  'authorization',
  '*.authorization',
  'headers.authorization',
  'req.headers.authorization',
  'cookie',
  '*.cookie',
  'req.headers.cookie',
  'secret',
  '*.secret',
  'apiKey',
  '*.apiKey',
  'api_key',
  '*.api_key',
  'email',
  '*.email',
  'phone',
  '*.phone',
  'phoneNumber',
  '*.phoneNumber',
  'employeePhone',
  '*.employeePhone',
];

/** The redaction placeholder. */
export const REDACT_CENSOR = '[REDACTED]';

/**
 * Resolves the active log level from the environment. `LOG_LEVEL` always wins;
 * otherwise tests are silenced and everything else defaults to `info`.
 */
export function defaultLevel(source = envSource()) {
  return env.logging.level(source);
}

/**
 * Builds a pino logger. `destination` defaults to stdout; tests pass a
 * writable stream to capture output.
 */
function sanitizeLogArg(arg) {
  if (typeof arg === 'string') return sanitizeSensitiveText(arg);
  if (arg instanceof Error) return sanitizeErrorForReporting(arg);
  if (arg && typeof arg === 'object') return sanitizeErrorForReporting(arg);
  return arg;
}

export function createLogger({ level, destination, redactPaths = REDACT_PATHS } = {}) {
  const options = {
    level: level ?? defaultLevel(),
    base: undefined,
    timestamp: pino.stdTimeFunctions.isoTime,
    redact: { paths: redactPaths, censor: REDACT_CENSOR },
    serializers: {
      err: (value) => pino.stdSerializers.err(sanitizeErrorForReporting(value)),
      error: (value) => pino.stdSerializers.err(sanitizeErrorForReporting(value)),
    },
    hooks: {
      logMethod(args, method) {
        for (let i = 0; i < args.length; i += 1) args[i] = sanitizeLogArg(args[i]);
        method.apply(this, args);
      },
    },
  };
  return destination ? pino(options, destination) : pino(options);
}

export const logger = createLogger();

export default logger;
