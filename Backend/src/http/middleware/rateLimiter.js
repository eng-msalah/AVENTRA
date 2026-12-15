import { isIP } from 'node:net';
import { RateLimitError } from '../../errors/AppError.js';
import { API } from '../../config/constants.js';
import { env } from '../../config/env.js';
import { sendError } from '../responses.js';

/**
 * Process-local limiter. Cross-process protection requires an explicitly
 * configured shared store; deployment topology is not defined in this repo.
 */
class RateLimiter {
  constructor(windowMs = API.RATE_LIMIT_WINDOW_MS, maxRequests = env.rateLimit.maxRequests()) {
    this.windowMs = windowMs;
    this.maxRequests = maxRequests;
    this.store = new Map();
  }

  getKey(req) {
    const candidates = [req.ip, req.socket?.remoteAddress, req.connection?.remoteAddress];
    return candidates.find((address) => typeof address === 'string' && isIP(address)) || null;
  }

  increment(key) {
    const now = Date.now();
    const record = this.store.get(key) || { count: 0, resetTime: now + this.windowMs };

    if (now > record.resetTime) {
      record.count = 1;
      record.resetTime = now + this.windowMs;
    } else {
      record.count += 1;
    }

    this.store.set(key, record);
    return record;
  }

  isLimited(key) {
    const record = this.store.get(key);
    if (!record) return false;
    const now = Date.now();
    if (now > record.resetTime) return false;
    return record.count > this.maxRequests;
  }

  getRetryAfter(key) {
    const record = this.store.get(key);
    if (!record) return 0;
    const now = Date.now();
    return Math.ceil((record.resetTime - now) / 1000);
  }

  reset(key) {
    this.store.delete(key);
  }

  // Cleanup old entries periodically
  cleanup() {
    const now = Date.now();
    for (const [key, record] of this.store.entries()) {
      if (now > record.resetTime + this.windowMs) {
        this.store.delete(key);
      }
    }
  }
}

// Global rate limiters
const globalLimiter = new RateLimiter(API.RATE_LIMIT_WINDOW_MS, env.rateLimit.maxRequests());
const loginLimiter = new RateLimiter(API.LOGIN_RATE_LIMIT_WINDOW_MS, env.rateLimit.loginMaxRequests());

// Periodic cleanup (every hour). Unref'd so importing the middleware for tests
// does not keep the process alive after the suite finishes.
const cleanupTimer = setInterval(() => {
  globalLimiter.cleanup();
  loginLimiter.cleanup();
}, 60 * 60 * 1000);
cleanupTimer.unref?.();

/**
 * Rate limiting middleware for general API routes.
 * Usage: app.use(rateLimit())
 */
export function rateLimit() {
  return (req, res, next) => {
    const key = globalLimiter.getKey(req);
    if (!key) return sendError(res, 503, 'Rate limit identity unavailable', { code: 'RATE_LIMIT_IDENTITY_UNAVAILABLE' });
    globalLimiter.increment(key);

    if (globalLimiter.isLimited(key)) {
      const retryAfter = globalLimiter.getRetryAfter(key);
      res.set('Retry-After', retryAfter);
      return next(new RateLimitError(`Rate limit exceeded. Retry after ${retryAfter}s`, retryAfter));
    }

    next();
  };
}

/**
 * Stricter rate limiting for login attempts.
 * Usage: app.post('/api/auth/login', loginRateLimit(), handler)
 */
export function loginRateLimit() {
  return (req, res, next) => {
    const key = loginLimiter.getKey(req);
    if (!key) return sendError(res, 503, 'Login rate limit identity unavailable', { code: 'RATE_LIMIT_IDENTITY_UNAVAILABLE' });
    loginLimiter.increment(key);

    if (loginLimiter.isLimited(key)) {
      const retryAfter = loginLimiter.getRetryAfter(key);
      res.set('Retry-After', retryAfter);
      return next(new RateLimitError(
        `Too many login attempts. Please try again in ${retryAfter}s`,
        retryAfter,
      ));
    }

    next();
  };
}

/**
 * Reset rate limit for a specific IP (useful for testing or unbanning).
 * Usage: resetRateLimit(req)
 */
export function resetRateLimit(req, mode = 'all') {
  const key = globalLimiter.getKey(req);
  if (mode === 'global' || mode === 'all') globalLimiter.reset(key);
  if (mode === 'login' || mode === 'all') loginLimiter.reset(key);
}

export default {
  rateLimit,
  loginRateLimit,
  resetRateLimit,
  RateLimiter,
};
