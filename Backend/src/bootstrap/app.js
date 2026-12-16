import express from 'express';
import { logger } from '../utils/logger.js';
import cors from 'cors';
import { assertAuthDisabledAllowed } from '../config/guards/authGuard.js';
import {
  assertCorsConfigured,
  parseAllowedOrigins,
  isOriginAllowed,
  corsMisconfigWarning,
} from '../config/guards/corsGuard.js';
import { notFound, errorHandler } from '../http/middleware/errors.js';
import { rateLimit } from '../http/middleware/rateLimiter.js';
import { securityHeaders, requestId, requestLogger } from '../http/middleware/security.js';
import { DEFAULT_JSON_LIMIT, LARGE_JSON_LIMIT, LARGE_BODY_PATHS } from '../config/httpLimits.js';
import { registerRoutes } from './routes.js';

export function createApp() {
  // Fail closed at the app boundary, not only in index.js: any entry point that
  // builds the app (custom server, serverless wrapper) must not be able to run
  // with the insecure AUTH_DISABLED bypass outside automated tests.
  assertAuthDisabledAllowed();

  // Same fail-closed philosophy for CORS: production must declare its allowed
  // web origin(s) rather than reflecting every Origin (SEC-004).
  assertCorsConfigured();

  const app = express();

  // Behind Railway/other reverse proxies, trust the first proxy hop so
  // req.secure, req.ip, and secure-cookie handling reflect the real client
  // connection (TLS terminates at the proxy).
  app.set('trust proxy', 1);

  const allowedOrigins = parseAllowedOrigins();

  const corsWarning = corsMisconfigWarning();
  if (corsWarning) logger.warn(`[cors] ${corsWarning}`);

  // ============================================================================
  // MIDDLEWARE STACK
  // ============================================================================

  // Security & Request tracking middleware
  app.use(securityHeaders);
  app.use(requestId);
  app.use(requestLogger);

  // CORS middleware. With CORS_ORIGIN unset the API only accepts localhost in
  // development (any Origin in the test suite); production must configure an
  // explicit allowlist (enforced above), so unlisted origins are rejected.
  app.use(
    cors({
      origin(origin, cb) {
        if (isOriginAllowed(origin, allowedOrigins)) return cb(null, true);
        return cb(new Error(`Origin ${origin} not allowed by CORS`));
      },
      // Browser API and protected media requests carry the HttpOnly session cookie.
      credentials: true,
    }),
  );

  // Body parser middleware. API-004: large-payload routes opt into a bigger
  // JSON parser; every other route uses the small default. These path-scoped
  // parsers MUST be registered before the default parser so the first matching
  // one wins (body-parser marks the request as parsed afterwards).
  for (const routePath of LARGE_BODY_PATHS) {
    app.use(routePath, express.json({ limit: LARGE_JSON_LIMIT }));
  }
  app.use(express.json({ limit: DEFAULT_JSON_LIMIT }));

  // Rate limiting middleware. Scoped to the API so that static media served
  // from /uploads (hotel photos, company logos) does not consume the same
  // per-IP budget as real API calls — a single photo-heavy page could
  // otherwise exhaust it.
  app.use('/api', rateLimit());

  registerRoutes(app);

  // Error handling middleware is registered after every application route.
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
