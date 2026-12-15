import { Schema, model } from 'mongoose';
import { configureSchema } from '../../../database/helpers.js';

/**
 * Immutable, hash-chained super-admin audit ledger.
 *
 * One row per governance event (tenant created/updated/deleted, subscription
 * subscribed/renewed/updated/deleted, password reset). Each row is a "block"
 * that cryptographically binds to the previous one:
 *
 *   hash = sha256(seq | action | severity | actor | target | detail | meta |
 *                 ip | userAgent | timestamp | previousHash)
 *
 * The `seg` counter grows monotonically and is unique, so the chain cannot be
 * replayed/rewritten without invalidating every subsequent hash — the ledger
 * root (last block) is exactly what the Audit panel verifies.
 *
 * The ledger is seeded once from the *real* tenant lifecycle documents
 * (companies, subscriptions + their renewals arrays) — timestamps and actors
 * are copied verbatim, never invented — and grows with every real action.
 */
const actorSchema = new Schema(
  {
    name: { type: String, default: '' },
    email: { type: String, default: '' },
    role: { type: String, default: 'system' },
  },
  { _id: false },
);

const targetSchema = new Schema(
  {
    kind: { type: String, default: 'system' },
    label: { type: String, default: '' },
    ref: { type: String, default: '' },
  },
  { _id: false },
);

const auditLogSchema = new Schema({
  /** Monotonic block number (unique). */
  seq: { type: Number, required: true },
  /** Dot-namespaced action key, e.g. 'subscription.renewed'. */
  action: { type: String, required: true },
  /** 'info' | 'system' | 'elevated' — drives the severity chips/filters. */
  severity: { type: String, default: 'info' },
  /** Who performed the action (identity copied from req.auth when known). */
  actor: { type: actorSchema, default: () => ({}) },
  /** The record the action touched (company / subscription / account). */
  target: { type: targetSchema, default: () => ({}) },
  /** One-line human summary rendered in the ledger. */
  detail: { type: String, default: '' },
  /** Structured payload of the action (real plan/period/base/payout fields). */
  meta: { type: Schema.Types.Mixed, default: undefined },
  /** Real request origin when the action came over the API. */
  ip: { type: String, default: '' },
  userAgent: { type: String, default: '' },
  /** Hash of the previous block ('0' for the genesis block). */
  previousHash: { type: String, default: '0' },
  /** sha256 of this block's full payload + `previousHash`. */
  hash: { type: String, required: true },
  /** ISO timestamp the event happened (string, matching the rest of the app). */
  timestamp: { type: String, default: () => new Date().toISOString() },
});

auditLogSchema.index({ seq: 1 }, { unique: true });
auditLogSchema.index({ timestamp: 1, severity: 1 });
auditLogSchema.index({ 'target.ref': 1, action: 1, timestamp: 1 });

configureSchema(auditLogSchema);

export default model('AuditLog', auditLogSchema);