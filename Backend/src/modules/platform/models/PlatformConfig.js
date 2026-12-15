import { Schema, model } from 'mongoose';
import { configureSchema } from '../../../database/helpers.js';

/** Fixed ObjectId that anchors the single platform-wide config document. */
export const PLATFORM_CONFIG_ID = '000000000000000000000009';

const cidrRuleSchema = new Schema(
  {
    /** ISO country key, e.g. 'EG', 'SA'. */
    country: { type: String, default: '' },
    /** Network scope shown on the geo-fence pill. */
    cidr: { type: String, default: '' },
    /** Human label for the rule. */
    label: { type: String, default: '' },
  },
  { _id: false, strict: false },
);

const platformConfigSchema = new Schema({
  /** Zero-trust identity defaults. */
  security: {
    mfaEnabled: { type: Boolean, default: true },
    sessionTimeoutMinutes: { type: Number, default: 15 },
    impersonationEnabled: { type: Boolean, default: true },
    cidrRules: { type: [cidrRuleSchema], default: [] },
  },
  /** Real shipped platform features + operational circuit breakers. */
  featureFlags: {
    whatsappAutomation: { type: Boolean, default: true },
    tenantBranding: { type: Boolean, default: true },
    readOnlyFreeze: { type: Boolean, default: false },
    publicSandbox: { type: Boolean, default: false },
  },
  /** Data retention policy (years) for the archive store. */
  retentionYears: { type: Number, default: 7 },
  /** Semantic config revision shipped to the console hero. */
  version: { type: String, default: '4.9' },
  /** sha256 fingerprint of the last committed config. */
  commitHash: { type: String, default: '' },
  /** Who committed the last change (superadmin email). */
  updatedBy: { type: String, default: '' },
  createdAt: { type: Date },
  updatedAt: { type: Date },
});

configureSchema(platformConfigSchema, { includeId: false });

export default model('PlatformConfig', platformConfigSchema);