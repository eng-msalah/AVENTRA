import { createHash } from 'node:crypto';

/** Stable canonical JSON so identical configs always hash identically. */
function canonical(cfg) {
  return JSON.stringify(
    {
      security: {
        mfaEnabled: Boolean(cfg.security?.mfaEnabled),
        sessionTimeoutMinutes: Number(cfg.security?.sessionTimeoutMinutes) || 15,
        impersonationEnabled: Boolean(cfg.security?.impersonationEnabled),
        cidrRules: Array.isArray(cfg.security?.cidrRules)
          ? cfg.security.cidrRules.map((r) => ({
              country: String(r.country || ''),
              cidr: String(r.cidr || ''),
              label: String(r.label || ''),
            }))
          : [],
      },
      featureFlags: {
        whatsappAutomation: Boolean(cfg.featureFlags?.whatsappAutomation),
        tenantBranding: Boolean(cfg.featureFlags?.tenantBranding),
        readOnlyFreeze: Boolean(cfg.featureFlags?.readOnlyFreeze),
        publicSandbox: Boolean(cfg.featureFlags?.publicSandbox),
      },
      retentionYears: Number(cfg.retentionYears) || 7,
      version: String(cfg.version || ''),
    },
    Object.keys(cfg).sort(),
  );
}

function commitSha(cfg) {
  return createHash('sha256').update(canonical(cfg)).digest('hex');
}

export { canonical, commitSha };
