import { logger } from '../utils/logger.js';
import { closeWebSocket } from '../realtime/ws.js';
import { flushErrorTracking, reportError } from '../modules/monitoring/services/errorTracking.js';
import { env } from '../config/env.js';

export async function closeServer(server) {
  if (!server?.listening) return;
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}

export async function gracefulShutdown(runtime, options = {}) {
  const {
    closeWebSocketFn = closeWebSocket,
    closeServerFn = closeServer,
    flushErrorTrackingFn = flushErrorTracking,
    exit = (code) => process.exit(code),
    timeoutMs = env.server.shutdownTimeoutMs(),
  } = options;
  let timer;

  try {
    logger.info('[shutdown] draining');
    if (runtime.reminderTask?.stop) runtime.reminderTask.stop();
    closeWebSocketFn();
    await Promise.race([
      Promise.all([
        closeServerFn(runtime.server),
        runtime.connection.close(),
        flushErrorTrackingFn(),
      ]),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('shutdown timed out')), timeoutMs);
        timer.unref?.();
      }),
    ]);
    if (timer) clearTimeout(timer);
    logger.info('[shutdown] complete — exiting');
    exit(0);
  } catch (error) {
    if (timer) clearTimeout(timer);
    reportError(error, { phase: 'shutdown' });
    logger.error({ err: error }, '[shutdown] failed — forcing exit');
    exit(1);
  }
}

export function registerShutdownHandlers(runtime, options = {}) {
  const { processRef = process, ...dependencies } = options;
  let shuttingDown = false;
  const shutdown = (signal) => {
    if (shuttingDown) return Promise.resolve();
    shuttingDown = true;
    logger.info(`[shutdown] ${signal} received`);
    return gracefulShutdown(runtime, dependencies);
  };
  processRef.once('SIGTERM', () => void shutdown('SIGTERM'));
  processRef.once('SIGINT', () => void shutdown('SIGINT'));
  return shutdown;
}
