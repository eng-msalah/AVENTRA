import mongoose from 'mongoose';

/**
 * Shared multi-document transaction helpers (ARCH-001).
 *
 * MongoDB transactions require a replica set (or mongos). The capability is
 * probed once per process and cached; a standalone deployment reports `false`
 * so callers fall back to the previous non-transactional behaviour (which keeps
 * local dev working but loses the all-or-nothing guarantee). The sync path
 * still audits every bulk delete; the CRUD path keeps hooks idempotent.
 */

let transactionSupportPromise = null;

/** True when the connected deployment can run multi-document transactions. */
export function supportsTransactions() {
  if (!transactionSupportPromise) {
    transactionSupportPromise = mongoose.connection.db
      .admin()
      .command({ hello: 1 })
      .then((info) => Boolean(info && (info.setName || info.msg === 'isdbgrid')))
      .catch(() => false);
  }
  return transactionSupportPromise;
}

/**
 * Runs `fn(session)` inside a multi-document transaction when the server
 * supports one, otherwise calls `fn(null)` (no session) so the caller stays
 * functional on standalone MongoDB. `withTransaction` retries the callback on
 * transient write conflicts, so callbacks must be safe to run more than once.
 */
export async function runInTransaction(fn) {
  if (!(await supportsTransactions())) {
    return fn(null);
  }
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

/** Attaches a session to a Mongoose query when one is active. */
export function withSession(query, session) {
  return session ? query.session(session) : query;
}

export default { supportsTransactions, runInTransaction, withSession };
