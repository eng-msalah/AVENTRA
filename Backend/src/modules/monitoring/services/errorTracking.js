import { logger } from '../../../utils/logger.js';
import { env } from '../../../config/env.js';
import { envDefault } from '../../../config/envSchema.js';
import { sanitizeErrorForReporting, sanitizeSensitiveText } from '../../../utils/sanitizeError.js';

/**
 * OPS-003: central error reporting + error-rate alerting.
 *
 * The server had no error tracker: unexpected exceptions were only written to
 * the log, and the "best effort" async side effects (afterSave hooks,
 * notification sync) swallowed their failures behind a single log line. This
 * module gives every failure one reporting path:
 *
 *   reportError(err, context)  ->  structured log (OPS-002)
 *                                  + tracker sink.captureException(...)
 *                                  + error-rate monitor.record()
 *
 * The tracker is a pluggable sink. In production it is Sentry, activated ONLY
 * when `SENTRY_DSN` is set (`@sentry/node` is an optional dependency, so the
 * SDK is never required to boot). In tests / local runs, `initErrorTracking({
 * sink })` injects a fake sink so the reporting path is fully exercised without
 * any network or secret.
 *
 * Redaction is inherited from the logger: contexts passed here are small,
 * non-sensitive scalars (hook name, collection, id, requestId, path, method).
 * Never pass request bodies, tokens or credentials.
 */

/** Tracker the module calls when no real sink is configured. */
const noopSink = {
  captureException() {},
  captureMessage() {},
};

export const DEFAULT_ALERT_THRESHOLD = envDefault('ERROR_ALERT_THRESHOLD');
export const DEFAULT_ALERT_WINDOW_MS = envDefault('ERROR_ALERT_WINDOW_MS');

/** Wraps a non-Error thrown value so the sink/logger always get an Error. */
function toError(value) {
  if (value instanceof Error) return value;
  let detail;
  try {
    detail = typeof value === 'string' ? value : JSON.stringify(value);
  } catch {
    detail = String(value);
  }
  return new Error(`Non-error thrown: ${detail}`);
}

/**
 * Sliding-window error counter. Calls `onAlert({ count, threshold, windowMs })`
 * once the number of recorded errors within `windowMs` reaches `threshold`, and
 * suppresses repeat alerts for a further `windowMs` so a sustained error storm
 * does not spam the tracker. `now` is injectable for deterministic tests.
 */
export function createErrorRateMonitor({
  threshold = DEFAULT_ALERT_THRESHOLD,
  windowMs = DEFAULT_ALERT_WINDOW_MS,
  now = () => Date.now(),
  onAlert,
} = {}) {
  const timestamps = [];
  let lastAlertAt = -Infinity;

  return {
    record() {
      const t = now();
      timestamps.push(t);
      const cutoff = t - windowMs;
      while (timestamps.length > 0 && timestamps[0] < cutoff) timestamps.shift();

      const count = timestamps.length;
      if (count >= threshold && t - lastAlertAt >= windowMs) {
        lastAlertAt = t;
        if (typeof onAlert === 'function') onAlert({ count, threshold, windowMs });
      }
      return count;
    },
    get count() {
      return timestamps.length;
    },
    reset() {
      timestamps.length = 0;
      lastAlertAt = -Infinity;
    },
  };
}

/** Module-level active sink/monitor (set by initErrorTracking). */
let activeSink = noopSink;
let activeMonitor = createErrorRateMonitor();

/** The default alert: log at error level and forward to the tracker. */
function defaultOnAlert(info) {
  logger.error(info, `[error-rate] ${info.count} error(s) in ${info.windowMs}ms (threshold ${info.threshold})`);
  try {
    activeSink.captureMessage('Error rate threshold exceeded', {
      level: 'error',
      extra: info,
    });
  } catch {
    // An alert must never itself throw.
  }
}

/**
 * Reports one failure. Never throws: logging, the tracker and the monitor are
 * each isolated so a reporting failure can never take down the calling request
 * or background task.
 */
export function reportError(err, context = {}) {
  const error = toError(err);
  const safeError = sanitizeErrorForReporting(error);
  const rawCtx = context && typeof context === 'object' ? context : {};
  const safeCtx = sanitizeErrorForReporting(rawCtx);

  try {
    logger.error({ err: safeError, ...safeCtx }, safeError?.message || sanitizeSensitiveText(error.message) || 'Unhandled error');
  } catch {
    // Logging must never throw.
  }

  try {
    activeSink.captureException(safeError, { extra: safeCtx });
  } catch {
    // A tracker outage must never cascade into the application.
  }

  try {
    activeMonitor.record();
  } catch {
    // Rate monitoring must never throw.
  }

  return error;
}

/** Loads and initializes the Sentry adapter. Returns a sink (noop on failure). */
async function loadSentrySink(dsn, { environment, release }) {
  try {
    const Sentry = await import('@sentry/node');
    Sentry.init({
      dsn,
      environment,
      release,
      // Errors only; performance tracing is out of scope for OPS-003.
      tracesSampleRate: 0,
    });
    return {
      captureException(error, ctx) {
        Sentry.captureException(error, ctx);
      },
      captureMessage(message, ctx) {
        Sentry.captureMessage(message, ctx);
      },
      async flush(timeout = 2000) {
        return typeof Sentry.flush === 'function' ? Sentry.flush(timeout) : true;
      },
    };
  } catch (err) {
    logger.error(
      { err },
      '[errorTracking] SENTRY_DSN is set but @sentry/node could not be loaded; error tracking disabled',
    );
    return noopSink;
  }
}

/**
 * Initializes error tracking.
 *
 *   initErrorTracking({ sink })                 // tests: inject a fake tracker
 *   await initErrorTracking()                   // production: Sentry if SENTRY_DSN, else no-op
 *
 * Configurable via `SENTRY_DSN`, `SENTRY_ENVIRONMENT`, `SENTRY_RELEASE`,
 * `ERROR_ALERT_THRESHOLD` and `ERROR_ALERT_WINDOW_MS`.
 */
export async function initErrorTracking({
  sink,
  monitor,
  dsn = env.errorTracking.dsn(),
  environment = env.errorTracking.environment(),
  release = env.errorTracking.release(),
  threshold = env.errorTracking.alertThreshold(),
  windowMs = env.errorTracking.alertWindowMs(),
} = {}) {
  activeMonitor =
    monitor || createErrorRateMonitor({ threshold, windowMs, onAlert: defaultOnAlert });

  if (sink) {
    activeSink = sink;
  } else if (dsn) {
    activeSink = await loadSentrySink(dsn, { environment, release });
    logger.info({ environment, release }, '[errorTracking] Sentry error tracking enabled');
  } else {
    activeSink = noopSink;
  }

  return { sink: activeSink, monitor: activeMonitor };
}

/** Restores the module defaults (test helper). */
export function resetErrorTracking() {
  activeSink = noopSink;
  activeMonitor = createErrorRateMonitor();
}

/** The currently active tracker sink (diagnostics/test helper). */
export function getErrorSink() {
  return activeSink;
}

/** The currently active error-rate monitor (diagnostics/test helper). */
export function getErrorRateMonitor() {
  return activeMonitor;
}

/**
 * Flushes the tracker sink (if it supports flushing) before a fatal exit, so a
 * captured exception is not lost when the process is about to terminate.
 * Resolves to `true` when there is nothing to flush.
 */
export async function flushErrorTracking(timeoutMs = 2000) {
  try {
    if (activeSink && typeof activeSink.flush === 'function') {
      return await activeSink.flush(timeoutMs);
    }
  } catch {
    // A flush failure must never block shutdown.
  }
  return true;
}
