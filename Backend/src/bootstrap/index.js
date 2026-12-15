import dotenv from 'dotenv';
import { fileURLToPath, pathToFileURL } from 'node:url';

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });

import { initializeBackend } from './startup.js';
import { registerShutdownHandlers } from './shutdown.js';
import { flushErrorTracking, reportError } from '../modules/monitoring/services/errorTracking.js';

export function installProcessErrorHandlers() {
  process.on('unhandledRejection', (reason) => {
    reportError(reason, { process: 'unhandledRejection' });
  });
  process.on('uncaughtException', async (error) => {
    reportError(error, { process: 'uncaughtException', fatal: true });
    await flushErrorTracking();
    process.exit(1);
  });
}

export async function startApplication() {
  installProcessErrorHandlers();
  const runtime = await initializeBackend();
  registerShutdownHandlers(runtime);
  return runtime;
}

export function isDirectExecution() {
  return process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url;
}

if (isDirectExecution()) {
  startApplication().catch((error) => {
    reportError(error, { source: 'index.js', phase: 'startup' });
    process.exit(1);
  });
}
