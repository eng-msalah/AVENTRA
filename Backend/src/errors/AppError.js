import { HTTP } from '../config/constants.js';

/**
 * Base application error class with HTTP status code.
 * All API errors should extend this class for consistent error handling.
 */
export class AppError extends Error {
  constructor(message, statusCode = HTTP.STATUS_INTERNAL_ERROR, code = 'ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.timestamp = new Date();
    this.isOperational = true;

    // Maintain prototype chain for instanceof checks
    Object.setPrototypeOf(this, AppError.prototype);
  }

  toJSON() {
    return {
      ok: false,
      error: this.message,
      code: this.code,
      statusCode: this.statusCode,
      timestamp: this.timestamp.toISOString(),
    };
  }
}

/**
 * Validation error (400 Bad Request).
 * Use when input validation fails.
 */
export class ValidationError extends AppError {
  constructor(message, details = null) {
    super(message, HTTP.STATUS_BAD_REQUEST, 'VALIDATION_ERROR');
    this.details = details;
  }

  toJSON() {
    return {
      ...super.toJSON(),
      details: this.details,
    };
  }
}

/**
 * Not found error (404 Not Found).
 * Use when a requested resource doesn't exist.
 */
export class NotFoundError extends AppError {
  constructor(resource = 'Resource', id = null) {
    const message = id ? `${resource} with id "${id}" not found` : `${resource} not found`;
    super(message, HTTP.STATUS_NOT_FOUND, 'NOT_FOUND');
    this.resource = resource;
    this.id = id;
  }
}

/**
 * Authentication error (401 Unauthorized).
 * Use when authentication fails or is missing.
 */
export class AuthenticationError extends AppError {
  constructor(message = 'Authentication required') {
    super(message, HTTP.STATUS_UNAUTHORIZED, 'AUTHENTICATION_ERROR');
  }
}

/**
 * Authorization error (403 Forbidden).
 * Use when user lacks required permissions.
 */
export class AuthorizationError extends AppError {
  constructor(message = 'Access forbidden') {
    super(message, HTTP.STATUS_FORBIDDEN, 'AUTHORIZATION_ERROR');
  }
}

/**
 * Conflict error (409 Conflict).
 * Use when there's a resource conflict (e.g., duplicate, constraint violation).
 */
export class ConflictError extends AppError {
  constructor(message, details = null) {
    super(message, HTTP.STATUS_CONFLICT, 'CONFLICT_ERROR');
    this.details = details;
  }
}

/**
 * Reference error (409 Conflict).
 * Use when a resource cannot be deleted due to references.
 */
export class ReferenceError extends ConflictError {
  constructor(resource, references) {
    const message = `Cannot delete ${resource}: it is referenced by ${references.join(', ')}`;
    super(message);
    this.code = 'REFERENCE_EXISTS';
    this.references = references;
  }
}

/**
 * Rate limit error (429 Too Many Requests).
 * Use when rate limit is exceeded.
 */
export class RateLimitError extends AppError {
  constructor(message = 'Too many requests', retryAfter = null) {
    super(message, 429, 'RATE_LIMIT_EXCEEDED');
    this.retryAfter = retryAfter;
  }

  toJSON() {
    const json = super.toJSON();
    if (this.retryAfter) json.retryAfter = this.retryAfter;
    return json;
  }
}

/**
 * Database error (500 Internal Server Error).
 * Use for database operation failures.
 */
export class DatabaseError extends AppError {
  constructor(message = 'Database operation failed', operation = null) {
    super(message, HTTP.STATUS_INTERNAL_ERROR, 'DATABASE_ERROR');
    this.operation = operation;
  }
}

/**
 * External service error (503 Service Unavailable).
 * Use when an external service (e.g., email, payment gateway) fails.
 */
export class ExternalServiceError extends AppError {
  constructor(serviceName, message) {
    super(
      `${serviceName} service failed: ${message}`,
      HTTP.STATUS_SERVICE_UNAVAILABLE,
      'EXTERNAL_SERVICE_ERROR',
    );
    this.serviceName = serviceName;
  }
}

/**
 * Unprocessable entity error (422).
 * Use for validation errors that are more semantic than syntactic.
 */
export class UnprocessableEntityError extends AppError {
  constructor(message, details = null) {
    super(message, HTTP.STATUS_UNPROCESSABLE_ENTITY, 'UNPROCESSABLE_ENTITY');
    this.details = details;
  }
}

export default {
  AppError,
  ValidationError,
  NotFoundError,
  AuthenticationError,
  AuthorizationError,
  ConflictError,
  ReferenceError,
  RateLimitError,
  DatabaseError,
  ExternalServiceError,
  UnprocessableEntityError,
};
