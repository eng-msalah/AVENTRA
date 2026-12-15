import mongoose from 'mongoose';
import { logger } from '../../../utils/logger.js';
import PlatformConfig, { PLATFORM_CONFIG_ID } from '../models/PlatformConfig.js';
import { buildGeoRules } from './platformGeo.js';
import { commitSha } from './platformConfigHash.js';

let bootstrapped = false;
export function bootstrapPlatformConfig() {
  if (bootstrapped) return Promise.resolve({ seeded: false });
  bootstrapped = true;
  return seedDefaults();
}

/** Seeds the config once from REAL tenant-networking facts when absent. */
async function seedDefaults() {
  const existing = await PlatformConfig.findById(PLATFORM_CONFIG_ID).lean();
  if (existing) return { seeded: false };

  const rules = await buildGeoRules();
  const cfg = {
    _id: mongoose.Types.ObjectId.createFromHexString(PLATFORM_CONFIG_ID),
    security: {
      mfaEnabled: true,
      sessionTimeoutMinutes: 15,
      impersonationEnabled: true,
      cidrRules: rules,
    },
    featureFlags: {
      whatsappAutomation: true,
      tenantBranding: true,
      readOnlyFreeze: false,
      publicSandbox: false,
    },
    retentionYears: 7,
    version: '4.9',
    commitHash: '',
    updatedBy: 'seed',
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  cfg.commitHash = commitSha(cfg);
  await PlatformConfig.create(cfg);
  logger.info(
    `[platform] Seeded platform config — ${rules.length} geo rule(s) from real client telephony · retention ${cfg.retentionYears} years`,
  );
  return { seeded: true };
}

export { seedDefaults };
