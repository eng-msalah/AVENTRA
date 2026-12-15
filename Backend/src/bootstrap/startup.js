import { logger } from '../utils/logger.js';
import { initErrorTracking, reportError } from '../modules/monitoring/services/errorTracking.js';
import { createApp } from './app.js';
import { connectDatabase } from '../database.js';
import { isJwtConfigured } from '../modules/auth/services/jwt.js';
import { startCheckInReminderCron } from '../modules/bookings/services/checkInReminderLifecycle.js';
import { initWebSocket } from '../realtime/ws.js';
import { ensureUniqueIndexes } from '../data-foundation/ensureIndexes.js';
import { ensureAuthSessionIndexes } from '../modules/auth/models/AuthSession.js';
import { seedEmailTemplates } from '../seeds/seedEmailTemplates.js';
import { getApplied, planMigrations } from '../migrations/runner.js';
import { migrations } from '../migrations/registry.js';
import {
  assertAuthDisabledAllowed,
  authDisabledWarning,
  isAuthDisabled,
} from '../config/guards/authGuard.js';
import { assertEnvConfigured, envWarnings } from '../config/guards/envGuard.js';
import { env } from '../config/env.js';
import { listen } from './server.js';

export async function initializeBackend(overrides = {}) {
  const dependencies = {
    initErrorTracking,
    createApp,
    connectDatabase,
    startCheckInReminderCron,
    initWebSocket,
    ensureUniqueIndexes,
    ensureAuthSessionIndexes,
    seedEmailTemplates,
    getApplied,
    planMigrations,
    migrations,
    listen,
    reportError,
    exit: (code) => process.exit(code),
    assertAuthDisabledAllowed,
    assertEnvConfigured,
    envWarnings,
    isAuthDisabled,
    isJwtConfigured,
    serverPort: () => env.server.port(),
    ...overrides,
  };

  await dependencies.initErrorTracking();
  dependencies.assertAuthDisabledAllowed();
  dependencies.assertEnvConfigured();
  for (const warning of dependencies.envWarnings()) logger.warn(`[config] ${warning}`);

  const connection = await dependencies.connectDatabase();
  logger.info('MongoDB connected');
  await dependencies.seedEmailTemplates();

  try {
    const applied = await dependencies.getApplied(connection.db);
    const { pending } = dependencies.planMigrations(dependencies.migrations, applied.keys());
    if (pending.length > 0) {
      logger.warn(`[migrations] ${pending.length} pending migration(s): ${pending.map((migration) => migration.id).join(', ')}. Run migrations before startup index creation.`);
    } else {
      logger.info(`[migrations] ledger up to date (${dependencies.migrations.length} applied).`);
    }
  } catch (error) {
    logger.warn({ err: error }, '[migrations] could not read the migration ledger');
  }

  try {
    await dependencies.ensureUniqueIndexes();
  } catch (error) {
    logger.error({ err: error }, '[indexes] Boot-time index setup failed');
  }

  // Session indexes are security-critical: the TTL index bounds retained
  // records and the lookup indexes keep every-authenticated-request check fast.
  // Fail startup when they cannot be ensured instead of claiming revocation is ready.
  await dependencies.ensureAuthSessionIndexes();

  if (dependencies.isAuthDisabled()) {
    logger.warn(authDisabledWarning());
  } else if (dependencies.isJwtConfigured()) {
    logger.info('JWT auth configured — requests are authenticated via configured credentials');
  }

  const app = dependencies.createApp();
  const port = dependencies.serverPort();
  const server = await dependencies.listen(app, port);
  logger.info(`SilverTours API listening on http://0.0.0.0:${port}/api`);
  dependencies.initWebSocket(server);

  const reminderTask = await dependencies.startCheckInReminderCron();
  server.on('error', (error) => {
    dependencies.reportError(error, { source: 'startup.js', phase: 'runtime' });
    dependencies.exit(1);
  });

  return { connection, server, reminderTask };
}
