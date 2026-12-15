import { AppError } from '../../errors/AppError.js';
import { reportError } from '../../modules/monitoring/services/errorTracking.js';
import { MESSAGES, HTTP } from '../../config/constants.js';
import { env } from '../../config/env.js';
import { sendError } from '../responses.js';

/**
 * 404 handler for unmatched API routes.
 * Responds with JSON for API routes, passes through for others.
 */
export function notFound(req, res, next) {
  if (!req.path.startsWith('/api')) return next();
  return sendError(res, HTTP.STATUS_NOT_FOUND, MESSAGES.ERRORS.NOT_FOUND, {
    code: 'NOT_FOUND',
    path: req.path,
    method: req.method,
  });
}

/**
 * Central error handler: always answers JSON, never leaks stack traces in production.
 * Supports both AppError instances and generic Error objects.
 */
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  // Map MongoDB duplicate-key errors (unique index backstop) to a clean 409.
  if (err && (err.code === 11000 || err.code === 11001)) {
    return sendError(res, HTTP.STATUS_CONFLICT, 'Duplicate value prevented by a unique constraint.', {
      code: 'DUPLICATE_KEY',
    });
  }

  // Map Mongoose write-time validation/cast failures to a 400 with field-level
  // errors, so enabling runValidators (FIN-001) never surfaces as a 500.
  if (err && err.name === 'ValidationError') {
    const errors = Object.values(err.errors || {}).map((e) => ({
      field: e.path || e.name,
      message: e.message,
    }));
    return sendError(res, HTTP.STATUS_BAD_REQUEST, 'Invalid payload', {
      code: 'VALIDATION_ERROR',
      errors,
    });
  }
  if (err && err.name === 'CastError') {
    return sendError(res, HTTP.STATUS_BAD_REQUEST, 'Invalid payload', {
      code: 'VALIDATION_ERROR',
      errors: [{ field: err.path || '(root)', message: err.message }],
    });
  }

  const isDev = env.server.isDev();

  // Handle AppError instances (operational errors)
  if (err instanceof AppError) {
    const statusCode = err.statusCode || HTTP.STATUS_INTERNAL_ERROR;

    // Add retry-after header for rate limit errors
    if (err.retryAfter) {
      res.set('Retry-After', err.retryAfter);
    }

    return sendError(res, statusCode, err.message, {
      code: err.code,
      ...(err.details ? { errors: err.details } : {}),
    });
  }

  // Handle generic Error objects
  const statusCode = err.statusCode || err.status || HTTP.STATUS_INTERNAL_ERROR;
  const isClientError = statusCode >= 400 && statusCode < 500;

  // Report unexpected server errors (5xx) to the tracker. Client errors
  // (4xx) are expected, valid responses and are not reported.
  if (statusCode >= 500) {
    reportError(err, {
      requestId: req.id,
      path: req.path,
      method: req.method,
      statusCode,
      source: 'errorHandler',
    });
  }

  const errorMessage = isClientError
    ? err.message || MESSAGES.ERRORS.INVALID_INPUT
    : isDev
      ? err.message || MESSAGES.ERRORS.INTERNAL_ERROR
      : MESSAGES.ERRORS.INTERNAL_ERROR;

  return sendError(res, statusCode, errorMessage, {
    code: err.code || 'ERROR',
    // Include stack trace in development only
    ...(isDev && !isClientError ? { stack: err.stack } : {}),
  });
}
