import { isConnected } from '../../../database.js';
import { supportsTransactions } from '../../../data-foundation/transactionSupport.js';
import { env } from '../../../config/env.js';
import { sendSuccess, sendError } from '../../../http/responses.js';

/**
 * Health check endpoint (LIVENESS). Cheap and dependency-free: it answers
 * "is the process up and serving?" and is safe to poll on a tight interval
 * (a Docker HEALTHCHECK / process manager uses it to decide on a restart).
 */
export function liveness(req, res) {
  sendSuccess(res, {
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    environment: env.server.nodeEnv(),
  });
}

/**
 * Readiness endpoint (OPS-004). Answers "can this instance serve real
 * traffic?" — 200 only while the MongoDB connection is up, 503 otherwise, so
 * a load balancer / orchestrator can keep an un-ready instance out of
 * rotation. `transactions` reports whether the deployment is a replica set
 * (ARCH-001): transactions are DISABLED on a standalone server, where the
 * sync/CRUD paths fall back to non-transactional behaviour. That degraded
 * mode is surfaced here but does NOT make the instance un-ready.
 */
export async function readiness(req, res) {
  const db = isConnected();
  let transactions = false;
  if (db) {
    try {
      transactions = await supportsTransactions();
    } catch {
      transactions = false;
    }
  }

  const snapshot = {
    db,
    transactions,
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    environment: env.server.nodeEnv(),
  };

  if (db) return sendSuccess(res, snapshot);
  return sendError(res, 503, 'Database unavailable', {
    code: 'SERVICE_UNAVAILABLE',
    ...snapshot,
  });
}
