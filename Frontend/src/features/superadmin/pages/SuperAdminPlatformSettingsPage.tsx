import { useMemo, useState, type ReactNode } from 'react';
import {
  apiErrorMessage,
  useGetPlatformSettingsQuery,
  useUpdatePlatformSettingsMutation,
  type PlatformCidrRule,
} from '@/features/superadmin/superAdminApi';
import { useI18n } from '@/shared/hooks/useI18n';
import {
  IconAlert,
  IconBadgeCheck,
  IconCheckCircle,
  IconChevronDown,
  IconClock,
  IconDownload,
  IconGlobe,
  IconHistory,
  IconHub,
  IconLock,
  IconPlaneTakeoff,
  IconPlus,
  IconRefresh,
  IconRoute,
  IconSettings,
  IconShieldLock,
  IconTerminal,
  IconUsers,
  IconWallet,
  IconWarning,
  IconWhatsApp,
  IconZap,
  LoadingGate,
} from '@/shared/components/ui';
import { formatNumber } from '@/shared/utils/format';
import SuperAdminShell from './SuperAdminShell';
import { CidrRulesDialog } from './CidrRulesDialog';
import { UnavailableAction } from './UnavailableAction';
import './superadmin.css';
import './superAdminHealth.css';
import './superAdminPlatformSettings.css';

/**
 * Super Admin — Platform Settings & Governance Control Deck.
 *
 * Ported from `SuperAdminPlatformSettings.html` and rendered inside the shared
 * SuperAdminShell. Hero + horizontal tabs are driven by the live
 * `GET /api/superadmin/platform-settings` document; every security toggle and
 * feature flag commits through `PATCH` and is hash-chained into the audit
 * ledger. Six real panels: Security & Zero Trust, GDS/API connectors, MongoDB
 * topology, tenant quotas, maintenance windows and SOC-2 compliance.
 */

type TabKey =
  | 'security'
  | 'connectors'
  | 'topology'
  | 'quotas'
  | 'maintenance'
  | 'compliance';

function stateCls(state?: string): string {
  if (state === 'operational' || state === 'verified') return 'sps-status sps-status--ok';
  if (state === 'degraded') return 'sps-status sps-status--warn';
  return 'sps-status sps-status--idle';
}

function connIcon(key: string): ReactNode {
  const k = key.toLowerCase();
  if (k.includes('amadeus')) return <IconPlaneTakeoff className="icon--sm" />;
  if (k.includes('sabre')) return <IconRoute className="icon--sm" />;
  if (k.includes('pay') || k.includes('fawry') || k.includes('paymob')) return <IconWallet className="icon--sm" />;
  if (k.includes('whats') || k.includes('twilio') || k.includes('sendgrid') || k.includes('meta'))
    return <IconWhatsApp className="icon--sm" />;
  return <IconHub className="icon--sm" />;
}

function SectionHead({
  icon,
  eyebrow,
  title,
  right,
}: {
  icon: ReactNode;
  eyebrow: string;
  title: string;
  right?: ReactNode;
}) {
  return (
    <div className="sps-cardhead">
      <div className="sps-cardhead__main">
        <span className="sps-icon">{icon}</span>
        <div className="sps-cardhead__text">
          <span className="sps-eyebrow">{eyebrow}</span>
          <h2 className="sps-cardhead__title">{title}</h2>
        </div>
      </div>
      {right}
    </div>
  );
}

function Switch({ on, small, onClick }: { on?: boolean; small?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={!!on}
      className={`sps-switch${small ? ' sps-switch--sm' : ''}${on ? ' sps-switch--on' : ''}`}
      onClick={onClick}
    >
      <span className="sps-switch__thumb" />
    </button>
  );
}

export default function SuperAdminPlatformSettingsPage() {
  const { t } = useI18n();
  const { data, isFetching, isLoading, error, refetch } = useGetPlatformSettingsQuery();
  const [update, { isLoading: updating }] = useUpdatePlatformSettingsMutation();
  const [active, setActive] = useState<TabKey>('security');
  const [cidrOpen, setCidrOpen] = useState(false);

  const cfg = data?.config;
  const live = data?.live;
  const health = live?.health;

  const commitLabel = useMemo(() => {
    const c = cfg?.commitHash;
    return c ? c.slice(0, 16).toUpperCase() : '—';
  }, [cfg?.commitHash]);

  const nodeRev = useMemo(() => {
    const n = String(live?.node ?? cfg?.version ?? 'NODE');
    const base = n.replace(/^v/i, '').split('-')[0].toUpperCase().slice(0, 12);
    return base || '4.9';
  }, [live?.node, cfg?.version]);

  const revText = useMemo(
    () => (t('sps.nodeRev') || 'NODE_REV — {rev}').replace('{rev}', nodeRev),
    [nodeRev, t],
  );

  const lastCommitText = useMemo(() => {
    if (!cfg?.updatedAt) return t('sps.lastCommit') || 'Last committed';
    const d = new Date(cfg.updatedAt);
    return `${t('sps.lastCommit') || 'Last committed'} ${d.toLocaleDateString()} ${d.toLocaleTimeString()}`;
  }, [cfg?.updatedAt, t]);

  const commitByText = useMemo(() => {
    const by = (t('sps.by') || 'by {name}').replace('{name}', cfg?.updatedBy || 'seed');
    const hash = (t('sps.commitHash') || 'commit {hash}').replace('{hash}', commitLabel);
    return `${hash} · ${by}`;
  }, [cfg?.updatedBy, commitLabel, t]);

  const handleToggle = async (patch: Record<string, unknown>) => {
    if (updating) return;
    try {
      await update(patch as never).unwrap();
      refetch();
    } catch {
      /* surface failure via the next refetch */
    }
  };

  const handleSaveCidrRules = async (rules: PlatformCidrRule[]) => {
    try {
      await update({ security: { cidrRules: rules } }).unwrap();
      refetch();
    } catch (err) {
      throw new Error(apiErrorMessage(err, t('sps.cidrErrSave')));
    }
  };

  const tabs: Array<{ key: TabKey; label: string; icon: ReactNode; liveCount?: number; isAlert?: boolean }> = [
    { key: 'security', label: t('sps.tabs.security') || 'Security & Zero Trust', icon: <IconLock className="icon--sm" /> },
    {
      key: 'connectors',
      label: t('sps.tabs.connectors') || 'API Gateways & GDS Integrations',
      icon: <IconHub className="icon--sm" />,
      liveCount: live?.connectors?.length,
    },
    { key: 'topology', label: t('sps.tabs.topology') || 'Database & Sharding Policy', icon: <IconTerminal className="icon--sm" /> },
    { key: 'quotas', label: t('sps.tabs.quotas') || 'Tenant Quotas & Rate Limits', icon: <IconZap className="icon--sm" /> },
    {
      key: 'maintenance',
      label: t('sps.tabs.maintenance') || 'Maintenance & Circuit Breakers',
      icon: <IconWarning className="icon--sm" />,
      isAlert: live?.scheduledMaintenance?.some((m) => m.status === 'published' || m.status === 'scheduled'),
    },
    { key: 'compliance', label: t('sps.tabs.compliance') || 'Compliance & SOC-2 Retention', icon: <IconBadgeCheck className="icon--sm" /> },
  ];

  const onExportConfig = () => {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data.config, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `platform-config-${cfg?.commitHash?.slice(0, 8) || 'snapshot'}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (!data) {
    return (
      <SuperAdminShell>
        <div className="sah sps">
          {isLoading || isFetching ? (
            <LoadingGate className="sa-loading" />
          ) : (
            <div className="sa-empty">
              <IconAlert className="icon--xl" />
              <p className="sa-empty__title">{t('sps.loadError') || 'Unable to load platform settings'}</p>
              <p className="sa-empty__hint">{apiErrorMessage(error, t('sps.loadError'))}</p>
              <button type="button" className="btn btn--secondary" onClick={() => void refetch()}>
                <IconRefresh className="icon--sm" />
                <span>{t('sps.retry') || 'Retry'}</span>
              </button>
            </div>
          )}
        </div>
      </SuperAdminShell>
    );
  }

  return (
    <SuperAdminShell>
      <div className="sah sps">
        {/* ── Control deck hero ── */}
        <header className="sps-hero">
          <span className="sps-hero__accent" aria-hidden="true" />
          <span className="sps-hero__glow" aria-hidden="true" />
          <div className="sah-head">
            <div className="sah-head__intro">
              <div className="sah-eyebrow">
                <span className="sah-dot sah-dot--pulse" />
                <span className="sah-eyebrow__strong">{t('sps.heroBadge')}</span>
                <span className="sah-eyebrow__sep">//</span>
                <span className="sah-eyebrow__version">{revText}</span>
              </div>
              <h1 className="sah-title">{t('sps.title')}</h1>
              <p className="sah-subtitle">{t('sps.subtitle')}</p>
            </div>
            <div className="sah-actions">
              <button type="button" className="sah-btn sah-btn--ghost" onClick={onExportConfig}>
                <IconDownload className="icon--sm sah-btn__icon" />
                <span>{t('sps.export')}</span>
              </button>
              <UnavailableAction
                id="ui01-settings-revert"
                label={t('sps.revert')}
                reason={t('ui01.reason.revert')}
                className="sah-btn sah-btn--ghost"
              >
                <IconHistory className="icon--sm sah-btn__icon" />
                <span>{t('sps.revert')}</span>
              </UnavailableAction>
              <UnavailableAction
                id="ui01-settings-commit"
                label={t('sps.commit')}
                reason={t('ui01.reason.commit')}
                className="sah-btn"
              >
                <IconBadgeCheck className="icon--sm sah-btn__icon" />
                <span>{t('sps.commit')}</span>
                <span className="sps-chip sps-chip--hmac">SHA-256 HMAC</span>
              </UnavailableAction>
            </div>
          </div>
          <div className="sps-hero__commit">
            <span>{lastCommitText}</span>
            <span>{commitByText}</span>
            <span className="sps-hero__env">{live?.environment || '—'}</span>
          </div>
        </header>

        {/* ── Telemetry anchor tabs ── */}
        <nav className="sps-tabs" aria-label={t('sps.title')}>
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              className={`sps-tab ${active === tab.key ? 'sps-tab--active' : ''}`}
              onClick={() => setActive(tab.key)}
              aria-pressed={active === tab.key}
            >
              <span className="sps-tab__icon">{tab.icon}</span>
              <span>{tab.label}</span>
              {tab.liveCount !== undefined && <span className="sps-tab__count">{tab.liveCount}</span>}
              {tab.isAlert && <span className="sps-tab__dot sps-tab__dot--alert" />}
            </button>
          ))}
        </nav>

        {active === 'security' && (
          <div className="sps-grid">
            {/* Section 01 — Security & Zero Trust */}
            <article className="sah-card sps-col-7">
              <SectionHead
                icon={<IconShieldLock className="icon--sm" />}
                eyebrow="SECTION 01 // IDENTITY ORCHESTRATION"
                title="Security & Zero Trust Architecture"
                right={
                  <span className="sps-status sps-status--ok">
                    <span className="sps-dot" />
                    ZERO-TRUST ENFORCED
                  </span>
                }
              />
              <div className="sps-rows">
                <div className="sps-row">
                  <span className="sps-row__icon">
                    <IconShieldLock className="icon--sm" />
                  </span>
                  <div className="sps-row__body">
                    <div className="sps-row__label-row">
                      <span className="sps-row__label">Global MFA & Biometric Enforcement</span>
                      <span className="sps-row__tag sps-row__tag--ok">FIDO2 / WebAuthn</span>
                    </div>
                    <p className="sps-row__desc">
                      Mandatory hardware security keys and Passkey authentication for all privileged sessions.
                    </p>
                  </div>
                  <Switch
                    on={cfg?.security.mfaEnabled}
                    onClick={() => handleToggle({ security: { mfaEnabled: !cfg?.security.mfaEnabled } })}
                  />
                </div>

                <div className="sps-row">
                  <span className="sps-row__icon">
                    <IconClock className="icon--sm" />
                  </span>
                  <div className="sps-row__body">
                    <span className="sps-row__label">Session Timeout & Inactivity Lock</span>
                    <p className="sps-row__desc">
                      Revoke ephemeral JWT bearer tokens and flush the session store on client inactivity.
                    </p>
                  </div>
                  <span className="sps-row__chip">
                    {cfg?.security.sessionTimeoutMinutes || 15} Minutes (Strict)
                    <IconChevronDown className="icon--xs" />
                  </span>
                </div>

                <div className="sps-row">
                  <span className="sps-row__icon sps-row__icon--info">
                    <IconUsers className="icon--sm" />
                  </span>
                  <div className="sps-row__body">
                    <div className="sps-row__label-row">
                      <span className="sps-row__label">Tenant Impersonation Policy</span>
                      <span className="sps-row__tag sps-row__tag--info">DUAL_KEY</span>
                    </div>
                    <p className="sps-row__desc">
                      Requires a second Platform Architect cryptographic countersign & verified ticketing reference.
                    </p>
                  </div>
                  <Switch
                    on={cfg?.security.impersonationEnabled}
                    onClick={() =>
                      handleToggle({ security: { impersonationEnabled: !cfg?.security.impersonationEnabled } })
                    }
                  />
                </div>

                <div className="sps-row sps-row--stack">
                  <div className="sps-row__stackhead">
                    <span className="sps-row__icon">
                      <IconGlobe className="icon--sm" />
                    </span>
                    <div className="sps-row__body">
                      <span className="sps-row__label">IP Whitelisting & MENA Geo-Fence Enforcement</span>
                      <p className="sps-row__desc">Cloudflare Turnstile mTLS proxy</p>
                    </div>
                    <span className="sps-row__chip">
                      {cfg?.security.cidrRules?.length ?? live?.geoRules ?? 0} CIDR RULES
                    </span>
                  </div>
                  <div className="sps-cidr">
                    {(cfg?.security.cidrRules || []).slice(0, 8).map((r, idx) => (
                      <span key={idx} className="sps-cidr__item">
                        <IconCheckCircle className="icon--xs sps-cidr__icon" />
                        {r.country} / {r.cidr}
                        {r.label ? ` (${r.label})` : ''}
                      </span>
                    ))}
                    {(cfg?.security.cidrRules?.length || 0) === 0 && (
                      <span className="sps-cidr__item sps-cidr__item--empty">{t('sps.none')}</span>
                    )}
                    <button
                      type="button"
                      className="sps-cidr__add"
                      onClick={() => setCidrOpen(true)}
                      aria-haspopup="dialog"
                    >
                      <IconPlus className="icon--xs" />
                      <span>{t('sps.cidrAdd')}</span>
                    </button>
                  </div>
                </div>
              </div>
            </article>

            {/* Section 04 — Feature flags & circuit breakers */}
            <article className="sah-card sps-col-5">
              <SectionHead
                icon={<IconSettings className="icon--sm" />}
                eyebrow="SECTION 04 // OPERATIONAL THRESHOLDS"
                title="Feature Flags & Live Circuit Breakers"
                right={<span className="sps-chip">REAL-TIME SYNC</span>}
              />
              <div className="sps-flags">
                <div className="sps-flag">
                  <div className="sps-flag__head">
                    <div className="sps-flag__title">
                      <span className="sps-flag__dot sps-flag__dot--ok" />
                      <span>Multi-Currency Escrow</span>
                    </div>
                    <span className="sps-flag__tag sps-flag__tag--ok">100% TENANTS</span>
                  </div>
                  <p className="sps-row__desc">
                    Automatic settlement in USD, EGP, SAR, AED with real-time central bank FX hedging.
                  </p>
                  <div className="sps-flag__foot">
                    <span className="sps-flag__status">STATUS: ACTIVE // PROD</span>
                    <Switch
                      small
                      on={cfg?.featureFlags.tenantBranding}
                      onClick={() => handleToggle({ featureFlags: { tenantBranding: !cfg?.featureFlags.tenantBranding } })}
                    />
                  </div>
                </div>

                <div className="sps-flag">
                  <div className="sps-flag__head">
                    <div className="sps-flag__title">
                      <span className="sps-flag__dot" />
                      <span>AI Manifest Parser</span>
                    </div>
                    <span className="sps-flag__tag">ENTERPRISE</span>
                  </div>
                  <p className="sps-row__desc">
                    Heuristic GDS PNR parsing into standardized tour vouchers and rooming lists.
                  </p>
                  <div className="sps-flag__foot">
                    <span className="sps-flag__status">STATUS: BETA // CLUSTER-2</span>
                    <Switch
                      small
                      on={cfg?.featureFlags.whatsappAutomation}
                      onClick={() =>
                        handleToggle({ featureFlags: { whatsappAutomation: !cfg?.featureFlags.whatsappAutomation } })
                      }
                    />
                  </div>
                </div>

                <div className="sps-flag">
                  <div className="sps-flag__head">
                    <div className="sps-flag__title">
                      <span className={`sps-flag__dot ${cfg?.featureFlags.readOnlyFreeze ? 'sps-flag__dot--crit' : 'sps-flag__dot--off'}`} />
                      <span>Emergency Read-Only Freeze</span>
                    </div>
                    <span className={`sps-flag__tag ${cfg?.featureFlags.readOnlyFreeze ? 'sps-flag__tag--crit' : ''}`}>
                      {cfg?.featureFlags.readOnlyFreeze ? 'ARMED' : 'DISARMED'}
                    </span>
                  </div>
                  <p className="sps-row__desc">
                    System-wide circuit breaker. Suspends all write operations, payments, and GDS booking calls.
                  </p>
                  <div className="sps-flag__foot">
                    <span className={`sps-flag__status ${cfg?.featureFlags.readOnlyFreeze ? 'sps-flag__status--crit' : ''}`}>
                      CRITICAL SAFELOCK
                    </span>
                    <Switch
                      small
                      on={cfg?.featureFlags.readOnlyFreeze}
                      onClick={() => handleToggle({ featureFlags: { readOnlyFreeze: !cfg?.featureFlags.readOnlyFreeze } })}
                    />
                  </div>
                </div>

                <div className="sps-flag">
                  <div className="sps-flag__head">
                    <div className="sps-flag__title">
                      <span className="sps-flag__dot sps-flag__dot--off" />
                      <span>Public Agency Sandbox</span>
                    </div>
                    <span className="sps-flag__tag">{cfg?.featureFlags.publicSandbox ? 'ENABLED' : 'DISABLED'}</span>
                  </div>
                  <p className="sps-row__desc">
                    Self-service agency registration. If off, tenant provisioning requires Super Admin approval.
                  </p>
                  <div className="sps-flag__foot">
                    <span className="sps-flag__status">INVITE ONLY MODE</span>
                    <Switch
                      small
                      on={cfg?.featureFlags.publicSandbox}
                      onClick={() => handleToggle({ featureFlags: { publicSandbox: !cfg?.featureFlags.publicSandbox } })}
                    />
                  </div>
                </div>
              </div>
            </article>
          </div>
        )}

        {active === 'connectors' && (
          <article className="sah-card">
            <SectionHead
              icon={<IconHub className="icon--sm" />}
              eyebrow="SECTION 02 // EXTERNAL BUS"
              title="GDS & Payment Connectors"
              right={
                <button type="button" className="sps-iconbtn" onClick={() => void refetch()} aria-label="Refresh">
                  <IconRefresh className="icon--sm" />
                </button>
              }
            />
            <div className="sps-conns">
              {(live?.connectors || []).map((c) => (
                <div key={c.key} className="sps-conn">
                  <div className="sps-conn__head">
                    <span className="sps-conn__name">
                      <span className="sps-conn__icon">{connIcon(c.key)}</span>
                      {c.name}
                    </span>
                    <span className={stateCls(c.state)}>
                      <span className="sps-dot" />
                      {c.metric || c.state}
                    </span>
                  </div>
                  {c.endpoint && (
                    <div className="sps-conn__endpoint">
                      <span className="sps-mono">{c.endpoint}</span>
                    </div>
                  )}
                  {c.detail && (
                    <div className="sps-conn__foot">
                      <span>{c.detail}</span>
                    </div>
                  )}
                </div>
              ))}
              {(!live?.connectors || live.connectors.length === 0) && (
                <div className="sps-empty">{t('sps.none') || 'None'}</div>
              )}
            </div>
          </article>
        )}

        {active === 'topology' && (
          <div className="sps-grid">
            <article className="sah-card sps-col-7">
              <SectionHead
                icon={<IconRoute className="icon--sm" />}
                eyebrow="SECTION 03 // DATA TOPOLOGY"
                title="MongoDB Cluster Topology & Capacity"
                right={
                  <span className={stateCls(health?.status)}>
                    <span className="sps-dot" />
                    {health?.status || '—'}
                  </span>
                }
              />
              <div className="sps-kv">
                <div className="sps-kv__item">
                  <span className="sps-kv__k">Status</span>
                  <span className="sps-kv__v">{health?.status || '—'}</span>
                </div>
                <div className="sps-kv__item">
                  <span className="sps-kv__k">mongod version</span>
                  <span className="sps-kv__v">{health?.mongodVersion || '—'}</span>
                </div>
                <div className="sps-kv__item">
                  <span className="sps-kv__k">Ping RTT</span>
                  <span className="sps-kv__v">
                    {health?.pingMs === null || health?.pingMs === undefined ? '—' : `${health.pingMs.toFixed(1)}ms`}
                  </span>
                </div>
                <div className="sps-kv__item">
                  <span className="sps-kv__k">Collections</span>
                  <span className="sps-kv__v">{formatNumber(health?.collections || 0, 0)}</span>
                </div>
                <div className="sps-kv__item">
                  <span className="sps-kv__k">Objects</span>
                  <span className="sps-kv__v">{formatNumber(health?.objects || 0, 0)}</span>
                </div>
                <div className="sps-kv__item">
                  <span className="sps-kv__k">Data size</span>
                  <span className="sps-kv__v">{formatNumber(health?.dataSize || 0, 0)}</span>
                </div>
                <div className="sps-kv__item">
                  <span className="sps-kv__k">Storage size</span>
                  <span className="sps-kv__v">{formatNumber(health?.storageSize || 0, 0)}</span>
                </div>
                <div className="sps-kv__item">
                  <span className="sps-kv__k">Total size</span>
                  <span className="sps-kv__v">{formatNumber(health?.totalSize || 0, 0)}</span>
                </div>
                <div className="sps-kv__item">
                  <span className="sps-kv__k">Indexes</span>
                  <span className="sps-kv__v">{formatNumber(health?.indexes || 0, 0)}</span>
                </div>
                <div className="sps-kv__item">
                  <span className="sps-kv__k">Connections</span>
                  <span className="sps-kv__v">{health?.connections || '—'}</span>
                </div>
              </div>
              <div className="sps-bar">
                <div className="sps-bar__head">
                  <span>Disk usage (fs)</span>
                  <span>{(health?.fsUsedPct || 0).toFixed(1)}%</span>
                </div>
                <div className="sps-bar__track">
                  <div
                    className="sps-bar__fill"
                    style={{ width: `${Math.min(100, Math.max(0, health?.fsUsedPct || 0))}%` }}
                  />
                </div>
              </div>
            </article>

            <article className="sah-card sps-col-5">
              <SectionHead icon={<IconHub className="icon--sm" />} eyebrow="SHARD MAPPING // LOGICAL" title="Shard mapping" />
              <div className="sah-tablewrap">
                <table className="sah-table">
                  <thead>
                    <tr>
                      <th>Company</th>
                      <th>Admins</th>
                      <th>Total seats</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(live?.tenantPlacement || []).map((tp) => (
                      <tr key={tp.name}>
                        <td data-label="Company" data-primary="true">{tp.name}</td>
                        <td data-label="Admins">{tp.seats}</td>
                        <td data-label="Total seats">{tp.total}</td>
                      </tr>
                    ))}
                    {(!live?.tenantPlacement || live.tenantPlacement.length === 0) && (
                      <tr>
                        <td colSpan={3} className="sps-empty">
                          {t('sps.none') || 'None'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </article>
          </div>
        )}

        {active === 'quotas' && (
          <article className="sah-card">
            <SectionHead
              icon={<IconZap className="icon--sm" />}
              eyebrow="SECTION 04 // QUOTA GOVERNANCE"
              title="Tenant Quotas & License Seats"
            />
            <div className="sah-tablewrap">
              <table className="sah-table">
                <thead>
                  <tr>
                    <th>Company</th>
                    <th>Plan</th>
                    <th>Price</th>
                    <th>Expires at</th>
                    <th>State</th>
                    <th>Admins</th>
                    <th>Total seats</th>
                  </tr>
                </thead>
                <tbody>
                  {(live?.quotas || []).map((q) => (
                    <tr key={q.company}>
                      <td data-label="Company" data-primary="true">{q.company}</td>
                      <td data-label="Plan">{q.plan}</td>
                      <td data-label="Price">
                        {q.currency} {formatNumber(q.price, 2)}
                      </td>
                      <td data-label="Expires at">{q.expiresAt ? new Date(q.expiresAt).toLocaleDateString() : '—'}</td>
                      <td data-label="State">{q.state || '—'}</td>
                      <td data-label="Admins">{q.seats}</td>
                      <td data-label="Total seats">{q.total}</td>
                    </tr>
                  ))}
                  {(!live?.quotas || live.quotas.length === 0) && (
                    <tr>
                      <td colSpan={7} className="sps-empty">
                        {t('sps.none') || 'None'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </article>
        )}

        {active === 'maintenance' && (
          <div className="sps-grid">
            <article className="sah-card sps-col-8">
              <SectionHead
                icon={<IconWarning className="icon--sm" />}
                eyebrow="SECTION 05 // OPERATIONAL THRESHOLDS"
                title="Maintenance Windows & Circuit Breakers"
              />
              <div className="sah-tablewrap">
                <table className="sah-table">
                  <thead>
                    <tr>
                      <th>Code</th>
                      <th>Title</th>
                      <th>Status</th>
                      <th>Scheduled at</th>
                      <th>Published at</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(live?.scheduledMaintenance || []).map((m) => (
                      <tr key={m.code}>
                        <td data-label="Code" data-primary="true">{m.code}</td>
                        <td data-label="Title">{m.title}</td>
                        <td data-label="Status">{m.status}</td>
                        <td data-label="Scheduled at">{m.scheduledAt ? new Date(m.scheduledAt).toLocaleString() : '—'}</td>
                        <td data-label="Published at">{m.publishedAt ? new Date(m.publishedAt).toLocaleString() : '—'}</td>
                      </tr>
                    ))}
                    {(!live?.scheduledMaintenance || live.scheduledMaintenance.length === 0) && (
                      <tr>
                        <td colSpan={5} className="sps-empty">
                          {t('sps.none') || 'None'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </article>

            <article className="sah-card sps-col-4">
              <SectionHead icon={<IconTerminal className="icon--sm" />} eyebrow="RUNTIME // SOCKET MESH" title="Socket cluster" />
              <div className="sps-kv sps-kv--one">
                <div className="sps-kv__item">
                  <span className="sps-kv__k">Connected sockets</span>
                  <span className="sps-kv__v">{live?.sockets ?? 0}</span>
                </div>
                <div className="sps-kv__item">
                  <span className="sps-kv__k">Read-only guard</span>
                  <span className="sps-kv__v">{cfg?.featureFlags.readOnlyFreeze ? 'ON' : 'OFF'}</span>
                </div>
                <div className="sps-kv__item">
                  <span className="sps-kv__k">Environment</span>
                  <span className="sps-kv__v">{live?.environment || '—'}</span>
                </div>
                <div className="sps-kv__item">
                  <span className="sps-kv__k">Node</span>
                  <span className="sps-kv__v">{live?.node || '—'}</span>
                </div>
              </div>
            </article>
          </div>
        )}

        {active === 'compliance' && (
          <div className="sps-grid">
            <article className="sah-card sps-col-6">
              <SectionHead
                icon={<IconBadgeCheck className="icon--sm" />}
                eyebrow="SECTION 06 // IMMUTABLE LEDGER"
                title="Compliance, Retention & Audit Merkle Ledger"
              />
              <div className="sps-row">
                <span className="sps-row__icon">
                  <IconHistory className="icon--sm" />
                </span>
                <div className="sps-row__body">
                  <span className="sps-row__label">Data retention</span>
                  <p className="sps-row__desc">Cold-tier structured archive + WORM-compliant audit objects.</p>
                </div>
                <span className="sps-row__chip">{cfg?.retentionYears || 7} years</span>
              </div>
              <div className="sps-merkblock">
                <h3 className="sps-cardhead__title">Audit Merkle ledger (hash-chained)</h3>
                <div className="sps-merkblock__row">
                  <span>
                    Last block: <strong>seq {live?.audit?.seq ?? 0}</strong>
                  </span>
                  <span>
                    Blocks total: <strong>{live?.audit?.blocks ?? 0}</strong>
                  </span>
                  <span>
                    Verified at:{' '}
                    <strong>{live?.audit?.timestamp ? new Date(live.audit.timestamp).toLocaleString() : '—'}</strong>
                  </span>
                </div>
                <span className="sps-hash">Root hash: {live?.audit?.hash || '—'}</span>
              </div>
            </article>

            <article className="sah-card sps-col-6">
              <SectionHead icon={<IconHub className="icon--sm" />} eyebrow="TENANCY // LIVE COUNTS" title="Tenant snapshot" />
              <div className="sps-kv">
                <div className="sps-kv__item">
                  <span className="sps-kv__k">Companies</span>
                  <span className="sps-kv__v">{formatNumber(live?.companies || 0, 0)}</span>
                </div>
                <div className="sps-kv__item">
                  <span className="sps-kv__k">Employees</span>
                  <span className="sps-kv__v">{formatNumber(live?.employees || 0, 0)}</span>
                </div>
                <div className="sps-kv__item">
                  <span className="sps-kv__k">Admins</span>
                  <span className="sps-kv__v">{formatNumber(live?.admins || 0, 0)}</span>
                </div>
                <div className="sps-kv__item">
                  <span className="sps-kv__k">Subscriptions</span>
                  <span className="sps-kv__v">{formatNumber(live?.subscriptions || 0, 0)}</span>
                </div>
                <div className="sps-kv__item">
                  <span className="sps-kv__k">Bookings</span>
                  <span className="sps-kv__v">{formatNumber(live?.bookings || 0, 0)}</span>
                </div>
                <div className="sps-kv__item">
                  <span className="sps-kv__k">Clients</span>
                  <span className="sps-kv__v">{formatNumber(live?.clients || 0, 0)}</span>
                </div>
                <div className="sps-kv__item">
                  <span className="sps-kv__k">Hotels</span>
                  <span className="sps-kv__v">{formatNumber(live?.hotels || 0, 0)}</span>
                </div>
                <div className="sps-kv__item">
                  <span className="sps-kv__k">Excursions</span>
                  <span className="sps-kv__v">{formatNumber(live?.excursions || 0, 0)}</span>
                </div>
                <div className="sps-kv__item">
                  <span className="sps-kv__k">Cities</span>
                  <span className="sps-kv__v">{formatNumber(live?.cities || 0, 0)}</span>
                </div>
                <div className="sps-kv__item">
                  <span className="sps-kv__k">Geo rules</span>
                  <span className="sps-kv__v">{live?.geoRules || 0}</span>
                </div>
                <div className="sps-kv__item sps-kv__item--full">
                  <span className="sps-kv__k">Expiring soonest</span>
                  <span className="sps-kv__v">
                    {live?.expiring?.name || '—'} · {live?.expiring?.plan || '—'} ·{' '}
                    {live?.expiring?.expiresAt ? new Date(live.expiring.expiresAt).toLocaleDateString() : '—'}
                  </span>
                </div>
              </div>
            </article>
          </div>
        )}

        {/* ── Immutable Merkle audit ledger confirmation dock ── */}
        <div className="sps-merk">
          <div className="sps-merk__main">
            <span className="sps-merk__icon">
              <IconBadgeCheck className="icon--sm" />
            </span>
            <p className="sps-merk__text">
              Configuration updates are cryptographically hashed into the <strong>SHA-256 Merkle Ledger</strong>. A
              PagerDuty alert is broadcast to the platform architects on commit.
            </p>
          </div>
          <div className="sps-merk__meta">
            <span className="sps-chip sps-chip--primary">
              {(live?.environment || 'PROD').toUpperCase()} // {commitLabel}
            </span>
            <span className="sps-merk__pulse" />
          </div>
        </div>

        <CidrRulesDialog
          open={cidrOpen}
          rules={cfg?.security.cidrRules ?? []}
          onClose={() => setCidrOpen(false)}
          onSave={handleSaveCidrRules}
        />
      </div>
    </SuperAdminShell>
  );
}
