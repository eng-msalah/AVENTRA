import PlatformConfig, { PLATFORM_CONFIG_ID } from '../models/PlatformConfig.js';
import { bootstrapPlatformConfig, seedDefaults } from './platformConfigSeed.js';
import { commitSha } from './platformConfigHash.js';
import { getPlatformSettings } from './platformConfigRead.js';

/** Whitelisted PATCH — merges into the persisted config and re-hashes. */
export async function updatePlatformSettings(patch, actor) {
  await bootstrapPlatformConfig();
  const doc = await PlatformConfig.findById(PLATFORM_CONFIG_ID);
  if (!doc) {
    await seedDefaults();
    throw new Error('Platform config missing');
  }

  if (patch.security) {
    if (patch.security.mfaEnabled !== undefined) doc.security.mfaEnabled = Boolean(patch.security.mfaEnabled);
    if (patch.security.sessionTimeoutMinutes !== undefined)
      doc.security.sessionTimeoutMinutes = Number(patch.security.sessionTimeoutMinutes);
    if (patch.security.impersonationEnabled !== undefined)
      doc.security.impersonationEnabled = Boolean(patch.security.impersonationEnabled);
    if (patch.security.cidrRules !== undefined)
      doc.security.cidrRules = patch.security.cidrRules.map((r) => ({
        country: String(r.country || ''),
        cidr: String(r.cidr || ''),
        label: String(r.label || ''),
      }));
  }
  if (patch.featureFlags) {
    if (patch.featureFlags.whatsappAutomation !== undefined)
      doc.featureFlags.whatsappAutomation = Boolean(patch.featureFlags.whatsappAutomation);
    if (patch.featureFlags.tenantBranding !== undefined)
      doc.featureFlags.tenantBranding = Boolean(patch.featureFlags.tenantBranding);
    if (patch.featureFlags.readOnlyFreeze !== undefined)
      doc.featureFlags.readOnlyFreeze = Boolean(patch.featureFlags.readOnlyFreeze);
    if (patch.featureFlags.publicSandbox !== undefined)
      doc.featureFlags.publicSandbox = Boolean(patch.featureFlags.publicSandbox);
  }
  if (patch.retentionYears !== undefined) doc.retentionYears = Number(patch.retentionYears);
  if (patch.version !== undefined) doc.version = String(patch.version).slice(0, 40);

  doc.updatedBy = actor?.email || actor?.name || 'superadmin';
  doc.updatedAt = new Date();
  doc.commitHash = commitSha(doc);
  await doc.save();

  return getPlatformSettings();
}
