/**
 * Security middleware for setting protective HTTP headers.
 * Helps prevent XSS, clickjacking, MIME sniffing, and other common attacks.
 */

import { logger } from '../../utils/logger.js';

export function securityHeaders(req, res, next) {
  // Prevent MIME type sniffing
  res.set('X-Content-Type-Options', 'nosniff');

  // Enable XSS protection (deprecated but still useful for older browsers)
  res.set('X-XSS-Protection', '1; mode=block');

  // Prevent clickjacking
  res.set('X-Frame-Options', 'DENY');

  // Referrer policy
  res.set('Referrer-Policy', 'strict-origin-when-cross-origin');

  // Disable client-side caching for sensitive data
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');

  // Content Security Policy (basic, can be customized)
  res.set(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:;",
  );

  next();
}

/**
 * Middleware to add request ID for tracking.
 * Useful for debugging and logging.
 */
export function requestId(req, res, next) {
  req.id = `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
  res.set('X-Request-ID', req.id);
  next();
}

/**
 * Middleware for request/response logging.
 */
export function requestLogger(req, res, next) {
  const start = Date.now();

  // Log response completion
  res.on('finish', () => {
    const duration = Date.now() - start;
    logger.child({ requestId: req.id }).info(
      {
        method: req.method,
        path: req.originalUrl,
        status: res.statusCode,
        durationMs: duration,
        userAgent: req.get('User-Agent') || 'Unknown',
      },
      'request',
    );
  });

  next();
}

/**
 * Middleware for response compression setup.
 * Use with: app.use(compression())
 */
export function setupCompression() {
  return (req, res, next) => {
    // Set appropriate cache headers for static content
    if (req.path.match(/\.(js|css|png|jpg|jpeg|gif|svg|ico|json)$/)) {
      res.set('Cache-Control', 'public, max-age=3600'); // 1 hour for assets
    }
    next();
  };
}

export default {
  securityHeaders,
  requestId,
  requestLogger,
  setupCompression,
};
