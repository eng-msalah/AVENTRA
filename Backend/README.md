# AVENTRA Backend

Production-oriented Node.js/Express backend for the AVENTRA travel-management SaaS. It uses MongoDB/Mongoose, JWT authentication, tenant-aware CRUD services, WebSocket updates, scheduled jobs, and shared business rules used by both backend and frontend validation.

## Requirements

- Node.js 20 or newer
- MongoDB
- A Chromium-compatible browser for PDF rendering features

## Installation and startup

```bash
cd Backend
npm install
cp .env.example .env
npm start
```

For development with automatic restarts:

```bash
npm run dev
```

Run tests:

```bash
npm test
```

The API listens on `http://localhost:8000/api` by default.

## Environment variables

| Variable | Required | Description |
|---|---:|---|
| `MONGODB_URI` | Production | MongoDB connection string |
| `JWT_SECRET` | Production | JWT signing secret; use at least 32 random characters |
| `PORT` | No | HTTP port, default `8000` |
| `NODE_ENV` | No | `development`, `test`, or `production` |
| `CORS_ORIGIN` | Production | Comma-separated allowed frontend origins |
| `JWT_EXPIRES_IN` | No | Token lifetime, default `7d` |
| `COOKIE_SAMESITE` | No | `lax`, `strict`, or `none` |
| `COOKIE_SECURE` | No | Set to `1` for secure HTTPS cookies |
| `UPLOAD_DIR` | No | Custom uploaded-file directory |
| `RATE_LIMIT_MAX_REQUESTS` | No | General API rate limit |
| `LOGIN_RATE_LIMIT_MAX_REQUESTS` | No | Login request rate limit |
| `SHUTDOWN_TIMEOUT_MS` | No | Graceful shutdown timeout |
| `SENTRY_DSN` | No | Optional Sentry error-tracking DSN |
| `PDF_*` | No | PDF browser, concurrency, timeout, and HTML-size settings |

`AUTH_DISABLED=1` is restricted to automated tests and must never be used in production.

Application constants in `src/config/constants.js` are environment-independent. Deployment-derived values such as port, shutdown timeout, JWT expiry, and rate limits are read through `src/config/env.js`; HTTP-specific static limits belong in `src/config/httpLimits.js`.

## Architecture

```text
src/
├── bootstrap/       Application creation, route registration, and startup lifecycle
├── config/          Environment access, constants, CORS, and HTTP limits
│   └── guards/      Authentication, environment, and startup safety guards
├── database/        Database helpers and schema conventions
├── data-foundation/ Generic CRUD router and shared data-access helpers
│                    (pagination, uniqueness, references, timestamps, transactions, indexes)
├── http/middleware  HTTP security, authentication, uploads, validation, and errors
├── errors/          Application error definitions
├── realtime/        WebSocket communication
├── migrations/      Database migration registry and runner
├── seeds/           Controlled database seed operations
├── utils/           Cross-feature reusable utilities
└── modules/         Tenant-aware business features
```

Each feature module under `src/modules/` contains only responsibilities owned by that feature. Common layouts are:

```text
modules/bookings/
├── models/       Mongoose schemas
├── routes/       Express route definitions
├── services/     Business and orchestration logic
├── validators/   Input validation where needed
└── tests/        Module-specific tests
```

Shared infrastructure remains outside feature modules. In particular, HTTP middleware is in `src/http/middleware`, generic CRUD composition and cross-feature data-access helpers are in `src/data-foundation`, database lifecycle is in `src/database.js`, and application composition is in `src/bootstrap`. Feature-specific code lives with its module: JWT helpers under `src/modules/auth/services`, the check-in reminder scheduler under `src/modules/bookings/services`, and PDF fonts under `src/modules/pdf/assets`.

## Request flow

1. `src/bootstrap/index.js` is the only runtime composition root; it loads configuration, registers process lifecycle, and starts infrastructure.
2. `src/bootstrap/app.js` creates the Express application and applies middleware.
3. `src/bootstrap/routes.js` composes feature routers and tenant-aware CRUD routers.
4. Feature routes delegate request handling and business workflows to services.
5. Services and generic CRUD code access models and enforce tenant isolation.
6. Central middleware converts failures into consistent API responses.

## Session revocation and rollout

Each successful login creates a persistent record in the `authsessions`
collection and a JWT containing that record's session ID and the employee's
session version. Protected requests check both the live employee/session
records. Logout revokes only the current session; password changes, password
resets, login-email changes, account disablement, and account deletion revoke
the affected employee's sessions. Expired records are removed by MongoDB's TTL
index.

There is no user-record backfill migration: an absent employee `sessionVersion`
is treated as version `0`. JWTs issued before this change have no session ID or
version and are rejected, so users must sign in again after the rollout. The
backend ensures the auth-session indexes at startup and will not serve requests
if those indexes cannot be created. Deploy this as an authentication cutover:
drain old backend instances before relying on immediate revocation, because an
old instance does not check the new session records.

## Lifecycle

Detailed startup, dependency initialization, runtime, and shutdown documentation is available in [docs/lifecycle.md](docs/lifecycle.md).

### Startup sequence

1. The composition root loads `Backend/.env`, then calls `startApplication()`, which installs process-level fatal-error handlers, initializes the backend, and registers shutdown handlers.
2. Startup initialization enables error tracking before applying authentication and environment guards.
3. MongoDB is connected, email templates are seeded, migration state is inspected, and required unique indexes are ensured.
4. The Express application is created, the HTTP listener is started, WebSockets are attached to the listener, and the reminder schedule starts afterward.

Startup dependencies can be overridden in tests by passing replacements to `initializeBackend()`. `gracefulShutdown()` and `registerShutdownHandlers()` likewise accept injected closers, exit logic, deadline, and process reference. Production configuration is fail closed, while development and test warnings remain environment-specific.

### Shutdown sequence

`SIGTERM` and `SIGINT` are handled by `registerShutdownHandlers()`. A shutdown guard prevents duplicate handling.

1. Scheduled reminder work is stopped.
2. WebSocket activity is closed.
3. The HTTP server stops accepting requests and drains active connections.
4. The MongoDB connection is closed.
5. Error-tracking telemetry is flushed.

Shutdown is bounded by `SHUTDOWN_TIMEOUT_MS`, which defaults to 10 seconds. Successful shutdown exits with code `0`; timeout or cleanup failures report the error, log a forced exit, and exit with code `1`.

## Project conventions

- Route modules use `*Routes.js` filenames and export a named router (for example, `authRouter`).
- Feature-owned files remain in the feature module.
- Relative imports use explicit `.js` extensions.
- Database schema changes must preserve tenant scoping and existing data.
- Tests use Node's built-in test runner and live beside relevant code or in module `tests/` folders.
- Local environment files are not committed.

## Health check

```text
GET /api/health
```

A successful response reports service status, uptime, timestamp, and environment.
