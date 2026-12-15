import { Schema, model } from 'mongoose';
import { configureSchema } from '../../../database/helpers.js';

/** Fixed ObjectId that anchors the concurrency/version metadata document. */
export const STATE_META_ID = '000000000000000000000003';

/**
 * Holds the single `updatedAt` timestamp used for whole-state optimistic
 * concurrency (the same guard the Apps Script backend applied to the Drive
 * file). Replaces the Drive file's `updatedAt` field.
 */
const stateMetaSchema = new Schema({
  /** Tenant scope — one version-timestamp document per company. */
  companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true },
  updatedAt: { type: String, default: null },
});

configureSchema(stateMetaSchema, { includeId: false });

// One version document per company.
stateMetaSchema.index({ companyId: 1 }, { unique: true });

export default model('StateMeta', stateMetaSchema);
