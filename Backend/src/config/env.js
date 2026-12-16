import {
  parseEnvBoolean as parseEnvBooleanFrom,
  parseEnvEnum as parseEnvEnumFrom,
  parseEnvInteger as parseEnvIntegerFrom,
  parseEnvString as parseEnvStringFrom,
  readEnv,
} from './envSchema.js';

/**
 * The single place where the server reads its environment.
 *
 * Every runtime module (routes, services, middleware, jobs, migrations and the
 * operator tooling) takes its configuration from here instead of reaching for
 * `process.env` itself. That gives one answer to "where does this value come
 * from" and one place to change when a variable is renamed or re-defaulted.
 *
 * The values are exposed as accessor functions rather than as constants on
 * purpose: `process.env` is mutable (the test suite sets JWT_SECRET, the
 * error-tracking tests delete SENTRY_DSN, the tooling writes into it), so a
 * value has to be read when it is used — exactly as the inline
 * `process.env.X` reads were before. A module that needs a value only once
 * evaluates the accessor once, at the same point in time as before.
 *
 * Every accessor keeps the exact default and the exact parse rule of the
 * `process.env` read it replaces. A value read here is the value that was
 * read before, never a re-interpretation of it.
 *
 * The boot guards (config/guards/envGuard.js, config/guards/corsGuard.js,
 * config/guards/authGuard.js) deliberately keep their own env-injectable signatures:
 * they must stay unit-testable without mutating `process.env`, and they
 * decide whether the process is allowed to start at all. They read the
 * environment through `envSource()` like everything else, so `process.env` is
 * read in this file and nowhere else in the server.
 */

/**
 * The raw environment object.
 *
 * Exposed so that env-injectable helpers can keep their `env = process.env`
 * default without reading `process.env` themselves.
 */
export const envSource = () => process.env;

/**
 * True when the environment already defines the key.
 *
 * Used by the CLI scripts that load a .env file into the process: a real
 * environment variable always wins over the file.
 */
export const hasEnv = (key) => key in process.env;

/**
 * Sets an environment variable. Used by the CLI scripts that load a .env file
 * into the process.
 */
export const setEnv = (key, value) => {
  process.env[key] = value;
};

/**
 * Reads a typed setting from the raw environment. The schema owns every parse
 * rule and default; these wrappers only bind the process environment.
 */
const parseEnvInteger = (name, fallback) => parseEnvIntegerFrom(name, fallback, envSource());
const parseEnvBoolean = (name, fallback) => parseEnvBooleanFrom(name, fallback, envSource());
const parseEnvEnum = (name, fallback) => parseEnvEnumFrom(name, fallback, envSource());
const parseEnvString = (name, fallback) => parseEnvStringFrom(name, fallback, envSource());

export const env = {
  /**
   * Server-level configuration: the listen port, the process lifecycle, the
   * runtime environment name and the session-cookie flags.
   */
  server: {
    /** The port the HTTP server listens on (default: 8000). */
    port: () => parseEnvInteger('PORT'),

    /**
     * How long a graceful shutdown may drain before the process force-exits
     * (default: 10000 ms).
     */
    shutdownTimeoutMs: () => parseEnvInteger('SHUTDOWN_TIMEOUT_MS'),

    /**
     * The runtime environment name (default: 'development'). Used where the
     * environment has to be reported — the health endpoints and the admin
     * diagnostics panel.
     */
    nodeEnv: () => parseEnvEnum('NODE_ENV'),

    /** True in production. */
    isProduction: () => process.env.NODE_ENV === 'production',

    /**
     * True outside production: stack traces and error details are included in
     * API responses.
     */
    isDev: () => process.env.NODE_ENV !== 'production',

    /**
     * The package version reported by the admin diagnostics panel. npm sets
     * `npm_package_version` when the process is started through an npm script;
     * a bare `node bootstrap/index.js` does not, hence the fallback.
     */
    packageVersion: () => parseEnvString('npm_package_version'),

    /**
     * The requested SameSite policy for the session cookie, lower-cased
     * (default: 'lax'). The caller validates it against the accepted set.
     */
    cookieSameSite: () => parseEnvEnum('COOKIE_SAMESITE'),

    /** Whether the session cookie must carry the Secure flag. */
    cookieSecure: () => parseEnvBoolean('COOKIE_SECURE'),
  },

  /**
   * The MongoDB connection.
   */
  db: {
    /** MONGODB_URI exactly as configured; undefined when it is not set. */
    mongoUri: () => parseEnvString('MONGODB_URI'),

    /**
     * MONGODB_URI with a fallback, for the callers that cannot start without a
     * URI.
     */
    mongoUriWithFallback: (fallback) => parseEnvString('MONGODB_URI', fallback),

    /**
     * The URI the migration scripts connect to: MONGO_URI wins over
     * MONGODB_URI, then the caller's own fallback. The fallback stays at the
     * call site because the scripts disagree on it (localhost vs 127.0.0.1) and
     * that difference is part of their existing behaviour.
     */
    migrationUri: (fallback) => parseEnvString('MONGO_URI') || parseEnvString('MONGODB_URI') || fallback,

    /** How long MongoDB waits for a usable server during a connection attempt. */
    serverSelectionTimeoutMs: (fallback) => parseEnvInteger('MONGODB_SERVER_SELECTION_TIMEOUT_MS', fallback),

    /** Optional comma-separated DNS servers for mongodb+srv SRV/TXT lookup (e.g. 8.8.8.8,1.1.1.1). */
    dnsServers: () => parseEnvString('MONGODB_DNS_SERVERS'),
  },

  /**
   * Authentication and session tokens.
   */
  auth: {
    /** The token signing secret; empty when it is not configured. */
    jwtSecret: () => parseEnvString('JWT_SECRET'),

    /** How long a session token stays valid (default: '7d'). */
    jwtExpiresIn: () => parseEnvString('JWT_EXPIRES_IN'),

    /**
     * True when the automated-tests-only escape hatch is on. The fail-closed
     * boot guard (config/guards/authGuard.js) refuses to start with it enabled
     * outside a test environment.
     */
    authDisabled: () => parseEnvBoolean('AUTH_DISABLED'),
  },

  /**
   * Rate limiting.
   */
  rateLimit: {
    /** Requests per window allowed for the general API (default: 100). */
    maxRequests: () => parseEnvInteger('RATE_LIMIT_MAX_REQUESTS'),

    /** Requests per window allowed for the login route (default: 20). */
    loginMaxRequests: () => parseEnvInteger('LOGIN_RATE_LIMIT_MAX_REQUESTS'),
  },

  /**
   * The upload storage root.
   */
  upload: {
    /**
     * The configured upload directory. Undefined when it is not set — the
     * callers keep their own default directory and their own path resolution.
     */
    dir: () => parseEnvString('UPLOAD_DIR'),
  },

  /**
   * The HTML -> PDF renderer.
   */
  pdf: {
    /** The explicit Chromium executable path, when configured. */
    chromePath: () => parseEnvString('CHROME_PATH'),

    /** The Playwright browsers cache root, when configured. */
    playwrightBrowsersPath: () => parseEnvString('PLAYWRIGHT_BROWSERS_PATH'),

    /**
     * The maximum size of the client-supplied HTML (default: 5 MB). The
     * renderer parses the value with parseInt semantics.
     */
    htmlMaxBytes: (fallback) => parseEnvInteger('PDF_HTML_MAX_BYTES', fallback),

    /** The upper bound for a single render (default: 20000 ms). */
    renderTimeoutMs: (fallback) => parseEnvInteger('PDF_RENDER_TIMEOUT_MS', fallback),

    /** Concurrent Chromium renders per process (default: 2). */
    maxConcurrentRenders: (fallback) => parseEnvInteger('PDF_MAX_CONCURRENT_RENDERS', fallback),

    /** Renders queued behind the concurrency cap (default: 8). */
    maxQueuedRenders: (fallback) => parseEnvInteger('PDF_MAX_QUEUED_RENDERS', fallback),
  },

  /**
   * Logging.
   */
  logging: {
    /**
     * The active log level. `LOG_LEVEL` always wins; tests are silenced and
     * everything else defaults to 'info'. The environment object is
     * injectable so the logger stays unit-testable.
     */
    level: (source = envSource()) => {
      if (source.LOG_LEVEL) return source.LOG_LEVEL;
      // Node's test runner marks every test child process with NODE_TEST_CONTEXT.
      if (source.NODE_TEST_CONTEXT || source.NODE_ENV === 'test') return 'silent';
      return 'info';
    },
  },

  /**
   * Error tracking (Sentry) and the error-rate alert.
   */
  errorTracking: {
    /** The Sentry DSN; undefined when error tracking is off. */
    dsn: () => parseEnvString('SENTRY_DSN'),

    /** The Sentry environment; falls back to NODE_ENV. */
    environment: () => parseEnvString('SENTRY_ENVIRONMENT') || readEnv('NODE_ENV', envSource()),

    /** The Sentry release. */
    release: () => parseEnvString('SENTRY_RELEASE'),

    /**
     * The number of errors in the window that triggers an alert (default: 5).
     * The value is read with Number semantics: '5.5' is floored to 5.
     */
    alertThreshold: (fallback) => parseEnvInteger('ERROR_ALERT_THRESHOLD', fallback),

    /** The length of the alert window in ms (default: 60000). */
    alertWindowMs: (fallback) => parseEnvInteger('ERROR_ALERT_WINDOW_MS', fallback),
  },

  /**
   * The operator tooling: the audit scripts, the backup/restore helpers and
   * the test harness.
   */
  tooling: {
    /** The base URL the audit scripts drive (default: 'http://localhost:5173'). */
    auditBaseUrl: () => parseEnvString('BASE'),

    /** The account the audit scripts sign in with (default: 'audit@silver.local'). */
    auditEmail: () => parseEnvString('AUDIT_EMAIL'),

    /** The password the audit scripts sign in with (default: 'Password123'). */
    auditPassword: () => parseEnvString('AUDIT_PASSWORD'),

    /** The Chromium executable the audit scripts drive. */
    auditChrome: () => parseEnvString('AUDIT_CHROME'),

    /** True when the audit scripts must not take screenshots. */
    skipShots: () => parseEnvBoolean('SKIP_SHOTS'),

    /** The base URL the deploy smoke test drives (default: 'http://127.0.0.1:8000'). */
    smokeBaseUrl: () => parseEnvString('SMOKE_BASE_URL'),

    /** The email of the account the admin scripts create (default: ''). */
    adminEmail: () => parseEnvString('ADMIN_EMAIL'),

    /** How many daily backups are kept (default: 14). */
    backupRetention: () => parseEnvInteger('BACKUP_RETENTION'),

    /** The mongod binary the test harness runs. */
    mongodBin: () => parseEnvString('MONGOD_BIN'),

    /** The URI of the shared test MongoDB. */
    testMongoUri: () => parseEnvString('TEST_MONGODB_URI'),
  },
};

export default { envSource, hasEnv, setEnv, env };
