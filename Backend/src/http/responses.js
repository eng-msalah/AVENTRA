import { HTTP } from '../config/constants.js';

const DEFAULT_CODES = {
  [HTTP.STATUS_BAD_REQUEST]: 'BAD_REQUEST',
  [HTTP.STATUS_UNAUTHORIZED]: 'UNAUTHORIZED',
  [HTTP.STATUS_FORBIDDEN]: 'FORBIDDEN',
  [HTTP.STATUS_NOT_FOUND]: 'NOT_FOUND',
  [HTTP.STATUS_CONFLICT]: 'CONFLICT',
  [HTTP.STATUS_UNPROCESSABLE_ENTITY]: 'UNPROCESSABLE_ENTITY',
  429: 'RATE_LIMIT_EXCEEDED',
  [HTTP.STATUS_INTERNAL_ERROR]: 'INTERNAL_ERROR',
  [HTTP.STATUS_SERVICE_UNAVAILABLE]: 'SERVICE_UNAVAILABLE',
};

/**
 * Canonical API response envelope:
 *
 *   success -> { ok: true, ...payload }
 *   failure -> { ok: false, error, code, errors? }
 *
 * Every controller/middleware uses these helpers so status codes and body
 * shapes stay consistent across features. Extra fields on an error response
 * (e.g. `authRequired`, `conflict`, `references`) are preserved.
 */
export function sendSuccess(res, payload = {}, status = HTTP.STATUS_OK) {
  return res.status(status).json({ ok: true, ...payload });
}

export function errorCodeFor(status) {
  return DEFAULT_CODES[status] || 'ERROR';
}

export function sendError(res, status, error, { code, errors, ...extra } = {}) {
  const body = {
    ok: false,
    error,
    code: code || errorCodeFor(status),
  };
  if (errors !== undefined) body.errors = errors;
  Object.assign(body, extra);
  return res.status(status).json(body);
}
