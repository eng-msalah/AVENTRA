// Infrastructure defaults for database connections.
// Runtime overrides are parsed and exposed through config/env.js.
export const DATABASE_DEFAULTS = Object.freeze({
  SERVER_SELECTION_TIMEOUT_MS: 10_000,
  RETRY_COUNT: 3,
  RETRY_DELAY_MS: 1_000,
});
