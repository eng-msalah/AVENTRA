import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { API_URL } from '@/shared/config';
import { addCsrfHeader } from '@/shared/api/client';
import type {
  AgencyReport,
  AgencyReportInput,
  CreateCompanyInput,
  DeleteCompanyResult,
  ManagedCompany,
  ManagedSubscription,
  RenewSubscriptionInput,
  SubscribeCompanyInput,
  UpdateCompanyInput,
  UpdateSubscriptionInput,
} from '@/features/superadmin/superAdminRequests';

/**
 * Redux data layer for the platform Super Admin panel (`/api/superadmin/*`).
 *
 * Centralizes every read (companies / subscriptions / cross-agency report) in
 * the RTK Query cache so navigating between Super Admin pages reuses in-flight
 * or already-fetched data instead of re-issuing identical requests. Mutations
 * invalidate the relevant tags, so any mounted list refreshes itself.
 *
 * Requests use the HttpOnly cookie and attach in-memory CSRF protection to
 * unsafe methods.
 */
export const superAdminApi = createApi({
  reducerPath: 'superAdminApi',
  baseQuery: async (args, api, extraOptions) => {
    const request = typeof args === 'string' ? { url: args } : args;
    const method = (request.method || 'GET').toUpperCase();
    const headers = new Headers(request.headers);
    headers.set('Content-Type', 'application/json;charset=utf-8');
    addCsrfHeader(headers, `${API_URL}${request.url}`, method);
    return fetchBaseQuery({ baseUrl: API_URL, credentials: 'include' })({ ...request, headers }, api, extraOptions);
  },
  tagTypes: ['Company', 'Subscription', 'Report', 'Health', 'Audit', 'Announcement', 'PlatformSettings'],
  endpoints: (builder) => ({
    /** GET /api/superadmin/companies — all tenants with account counts. */
    getCompanies: builder.query<ManagedCompany[], void>({
      query: () => '/superadmin/companies',
      transformResponse: (res: { data?: ManagedCompany[] }) => res.data ?? [],
      providesTags: ['Company'],
    }),

    /** GET /api/superadmin/subscriptions — every agency's subscription state. */
    getSubscriptions: builder.query<ManagedSubscription[], void>({
      query: () => '/superadmin/subscriptions',
      transformResponse: (res: { data?: ManagedSubscription[] }) => res.data ?? [],
      providesTags: ['Subscription'],
    }),

    /** POST /api/superadmin/report — cross-tenant (or single-agency) analytics. */
    getAgencyReport: builder.query<AgencyReport, AgencyReportInput>({
      query: (body) => ({ url: '/superadmin/report', method: 'POST', body }),
      transformResponse: (res: { data?: AgencyReport }) => res.data as AgencyReport,
      providesTags: ['Report'],
    }),

    /** GET /api/superadmin/health — live host/process/DB health snapshot. */
    getSystemHealth: builder.query<SystemHealth, void>({
      query: () => '/superadmin/health',
      transformResponse: (res: { data?: SystemHealth }) => res.data as SystemHealth,
      providesTags: ['Health'],
    }),

    /** GET /api/superadmin/audit — hash-chained governance ledger snapshot. */
    getAuditLog: builder.query<AuditTrail, void>({
      query: () => '/superadmin/audit',
      transformResponse: (res: { data?: AuditTrail }) => res.data as AuditTrail,
      providesTags: ['Audit'],
    }),

    /** POST /api/superadmin/audit/verify — recompute + check the hash chain. */
    verifyAuditChain: builder.mutation<AuditVerify, void>({
      query: () => ({ url: '/superadmin/audit/verify', method: 'POST' }),
      transformResponse: (res: { data?: AuditVerify }) => res.data as AuditVerify,
      invalidatesTags: ['Audit'],
    }),

    /** GET /api/superadmin/announcements — broadcast manifest + dispatch stats. */
    getAnnouncements: builder.query<AnnouncementsPayload, void>({
      query: () => '/superadmin/announcements',
      transformResponse: (res: { data?: AnnouncementsPayload }) =>
        res.data as AnnouncementsPayload,
      providesTags: ['Announcement'],
    }),

    /** POST /api/superadmin/announcements — compose a broadcast. */
    createAnnouncement: builder.mutation<{ ok: boolean; data?: AnnouncementRow }, AnnouncementInput>({
      query: (body) => ({ url: '/superadmin/announcements', method: 'POST', body }),
      invalidatesTags: ['Announcement', 'Audit'],
    }),

    /** PATCH /api/superadmin/announcements/:id — edit + life-cycle actions. */
    updateAnnouncement: builder.mutation<
      { ok: boolean; data?: AnnouncementRow },
      { id: string; body: AnnouncementUpdateInput }
    >({
      query: ({ id, body }) => ({
        url: `/superadmin/announcements/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Announcement', 'Audit'],
    }),

    /** DELETE /api/superadmin/announcements/:id — remove a non-live broadcast. */
    deleteAnnouncement: builder.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/superadmin/announcements/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Announcement', 'Audit'],
    }),

    /** POST /api/superadmin/companies — create a tenant + its first admin. */
    createCompany: builder.mutation<
      { ok: boolean; company?: ManagedCompany; admin?: unknown },
      CreateCompanyInput
    >({
      query: (body) => ({ url: '/superadmin/companies', method: 'POST', body }),
      invalidatesTags: ['Company', 'Subscription', 'Report', 'Audit'],
    }),

    /** PUT /api/superadmin/companies/:id — rename / rebrand / (de)activate. */
    updateCompany: builder.mutation<
      { ok: boolean; company?: ManagedCompany },
      { id: string } & UpdateCompanyInput
    >({
      query: ({ id, ...body }) => ({
        url: `/superadmin/companies/${id}`,
        method: 'PUT',
        body,
      }),
      invalidatesTags: ['Company', 'Report', 'Audit'],
    }),

    /** POST /api/superadmin/companies/:id/reset-password — reset tenant admin. */
    resetCompanyPassword: builder.mutation<
      { ok: boolean; message?: string },
      { id: string; newPassword: string }
    >({
      query: ({ id, newPassword }) => ({
        url: `/superadmin/companies/${id}/reset-password`,
        method: 'POST',
        body: { newPassword },
      }),
      invalidatesTags: ['Audit'],
    }),

    /** DELETE /api/superadmin/companies/:id — permanently wipe the tenant. */
    deleteCompany: builder.mutation<DeleteCompanyResult, string>({
      query: (id) => ({ url: `/superadmin/companies/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Company', 'Subscription', 'Report', 'Audit'],
    }),

    /** POST /api/superadmin/subscriptions — subscribe an agency. */
    subscribeCompany: builder.mutation<
      { ok: boolean; data?: ManagedSubscription },
      SubscribeCompanyInput
    >({
      query: (body) => ({ url: '/superadmin/subscriptions', method: 'POST', body }),
      invalidatesTags: ['Subscription', 'Company', 'Report', 'Audit'],
    }),

    /** POST /api/superadmin/subscriptions/renew — extend an agency. */
    renewSubscription: builder.mutation<
      { ok: boolean; data?: ManagedSubscription },
      RenewSubscriptionInput
    >({
      query: (body) => ({
        url: '/superadmin/subscriptions/renew',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Subscription', 'Report', 'Audit'],
    }),

    /** PATCH /api/superadmin/subscriptions/:companyId — edit plan/price/expiry. */
    updateSubscription: builder.mutation<
      { ok: boolean; data?: ManagedSubscription },
      { companyId: string; body: UpdateSubscriptionInput }
    >({
      query: ({ companyId, body }) => ({
        url: `/superadmin/subscriptions/${companyId}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Subscription', 'Report', 'Audit'],
    }),

    /** DELETE /api/superadmin/subscriptions/:companyId — drop a subscription. */
    deleteSubscription: builder.mutation<{ ok: boolean; data?: unknown }, string>({
      query: (companyId) => ({
        url: `/superadmin/subscriptions/${companyId}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Subscription', 'Report', 'Audit'],
    }),

    /** GET /api/superadmin/platform-settings — governance deck (config + live snapshot). */
    getPlatformSettings: builder.query<PlatformSettingsPayload, void>({
      query: () => '/superadmin/platform-settings',
      transformResponse: (res: { data?: PlatformSettingsPayload }) =>
        res.data as PlatformSettingsPayload,
      providesTags: ['PlatformSettings'],
    }),

    /** PATCH /api/superadmin/platform-settings — commit policy changes (audit-logged). */
    updatePlatformSettings: builder.mutation<
      { ok: boolean; data?: PlatformSettingsPayload },
      PlatformSettingsPatch
    >({
      query: (body) => ({ url: '/superadmin/platform-settings', method: 'PATCH', body }),
      invalidatesTags: ['PlatformSettings', 'Audit'],
    }),
  }),
});

/**
 * Live infrastructure snapshot returned by `GET /api/superadmin/health`.
 * Mirrors `SuperAdminService.systemHealth()` on the server.
 */
export interface SystemHealth {
  status: 'operational' | 'degraded';
  timestamp: string;
  startedAt: string;
  uptimeSeconds: number;
  environment: string;
  version: string;
  process: {
    pid: number;
    node: string;
    platform: string;
    arch: string;
    cpuPct: number;
    memory: {
      rss: number;
      heapUsed: number;
      heapTotal: number;
      external: number;
    };
  };
  host: {
    cpus: number;
    loadAvg: number[];
    totalMem: number;
    freeMem: number;
    usedMemPct: number;
    uptimeSeconds: number;
  };
  database: {
    connected: boolean;
    readyState: number;
    name: string | null;
    host: string | null;
    pingMs: number | null;
    mongod: {
      host: string | null;
      version: string | null;
      uptimeSeconds: number;
      memMb: { resident: number; virtual: number };
      connections: {
        current: number;
        available: number;
        totalCreated: number;
      };
      opcounters: {
        insert: number;
        query: number;
        update: number;
        delete: number;
        command: number;
      };
    } | null;
    stats: {
      collections: number;
      objects: number;
      dataSize: number;
      storageSize: number;
      indexes: number;
      indexSize: number;
      totalSize: number;
      fsUsedSize: number;
      fsTotalSize: number;
    } | null;
  };
  collections: {
    name: string;
    count: number;
    size: number;
    storageSize: number;
    avgObjSize: number;
    nindexes: number;
    totalIndexSize: number;
  }[];
  data: {
    companies: number;
    employees: number;
    bookings: number;
    transfers: number;
    excursions: number;
    flights: number;
    clients: number;
    hotels: number;
    providers: number;
    cities: number;
    airlines: number;
    subscriptions: number;
  };
}

export interface AuditActor {
  name: string;
  email: string;
  role: string;
}

export interface AuditTarget {
  kind: string;
  label: string;
  ref: string;
}

export interface AuditEvent {
  _id: string;
  seq: number;
  action: string;
  severity: 'info' | 'system' | 'elevated';
  actor: AuditActor;
  target: AuditTarget;
  detail: string;
  meta?: Record<string, unknown>;
  ip: string;
  userAgent: string;
  previousHash: string;
  hash: string;
  timestamp: string;
}

export interface DayBucket {
  date: string;
  count: number;
}

export interface AuditVerify {
  valid: boolean;
  blocksChecked: number;
  rootSeq: number | null;
  rootHash: string | null;
  verifiedAt: string | null;
}

export interface AuditStats {
  totalEvents: number;
  events30d: number;
  elevated24h: number;
  elevated30d: number;
  renewalsTotal: number;
  renewals30d: number;
  companiesTotal: number;
  companiesCreated30d: number;
  days: DayBucket[];
  elevatedDays: DayBucket[];
  renewalsDays: DayBucket[];
  root: { seq: number; hash: string; updatedAt: string | null };
  verify: AuditVerify;
}

export interface AuditTrail {
  events: AuditEvent[];
  stats: AuditStats;
}

export type AnnouncementType =
  | 'critical'
  | 'maintenance'
  | 'feature'
  | 'compliance'
  | 'informational';

export type AnnouncementStatus = 'draft' | 'scheduled' | 'published' | 'archived';

export type AnnouncementChannel = 'banner' | 'modal' | 'email' | 'webhook' | 'feed';

export interface AnnouncementRow {
  _id: string;
  code: string;
  title: string;
  body: string;
  type: AnnouncementType;
  status: AnnouncementStatus;
  tag: string | null;
  pinned: boolean;
  killed: boolean;
  requireAck: boolean;
  channels: AnnouncementChannel[];
  scope: { mode: 'all' | 'specific'; companyIds: string[] };
  audienceLabel: string;
  delivered: number;
  ackCount: number;
  opened: number;
  ackRate: number;
  readRate: number;
  pendingAck: number;
  author: AuditActor;
  expireAt: string | null;
  scheduledAt: string | null;
  publishedAt: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AnnouncementStats {
  total: number;
  broadcasts30d: number;
  broadcastsTotal: number;
  active: number;
  pinned: number;
  scheduled: number;
  drafts: number;
  archived: number;
  criticalActive: number;
  maintenanceActive: number;
  maintenanceUpcoming: number;
  requiresAck: number;
  delivered: number;
  acks: number;
  ackRate: number;
  readRate: number;
  companies: number;
  admins: number;
  delays: number;
  pingMs: number;
  sockets: number;
  days: DayBucket[];
}

export interface AnnouncementsPayload {
  announcements: AnnouncementRow[];
  stats: AnnouncementStats;
}

export interface AnnouncementScope {
  mode: 'all' | 'specific';
  companyIds?: string[];
}

export interface AnnouncementInput {
  title: string;
  body?: string;
  type?: AnnouncementType;
  tag?: string;
  channels?: AnnouncementChannel[];
  requireAck?: boolean;
  pinned?: boolean;
  scope?: AnnouncementScope;
  expireAt?: string | null;
  scheduledAt?: string | null;
  status?: 'draft' | 'scheduled' | 'published';
}

export interface AnnouncementUpdateInput {
  action?: 'edit' | 'publish' | 'archive' | 'killswitch' | 'reschedule';
  title?: string;
  body?: string;
  type?: AnnouncementType;
  tag?: string;
  channels?: AnnouncementChannel[];
  requireAck?: boolean;
  pinned?: boolean;
  scope?: AnnouncementScope;
  expireAt?: string | null;
  scheduledAt?: string | null;
}

export interface PlatformCidrRule {
  country: string;
  cidr: string;
  label: string;
}

export interface PlatformSecurity {
  mfaEnabled: boolean;
  sessionTimeoutMinutes: number;
  impersonationEnabled: boolean;
  cidrRules: PlatformCidrRule[];
}

export interface PlatformFeatureFlags {
  whatsappAutomation: boolean;
  tenantBranding: boolean;
  readOnlyFreeze: boolean;
  publicSandbox: boolean;
}

export interface PlatformConfig {
  security: PlatformSecurity;
  featureFlags: PlatformFeatureFlags;
  retentionYears: number;
  version: string;
  commitHash: string;
  updatedBy: string;
  updatedAt: string | null;
}

export interface PlatformAuditRoot {
  seq: number;
  hash: string;
  timestamp: string | null;
  blocks: number;
}

export interface PlatformExpiring {
  name: string;
  plan: string;
  price: number;
  currency: string;
  expiresAt: string | null;
}

export interface PlatformConnector {
  key: 'database' | 'whatsapp' | 'email' | 'billing';
  name: string;
  state: 'operational' | 'degraded' | 'verified';
  metric: string;
  endpoint: string;
  detail: string;
}

export interface PlatformQuota {
  company: string;
  plan: string;
  price: number;
  currency: string;
  expiresAt: string | null;
  state: string;
  seats: number;
  total: number;
}

export interface PlatformScheduledMaintenance {
  code: string;
  title: string;
  status: AnnouncementStatus;
  scheduledAt: string | null;
  publishedAt: string | null;
}

export interface PlatformHealthSnapshot {
  status: 'operational' | 'degraded';
  pingMs: number | null;
  mongodVersion: string | null;
  collections: number;
  objects: number;
  dataSize: number;
  storageSize: number;
  totalSize: number;
  indexes: number;
  fsUsedPct: number;
  connections: string;
}

export interface PlatformTenantPlacement {
  name: string;
  seats: number;
  total: number;
}

export interface PlatformLiveSnapshot {
  companies: number;
  employees: number;
  admins: number;
  subscriptions: number;
  bookings: number;
  clients: number;
  hotels: number;
  excursions: number;
  cities: number;
  sockets: number;
  geoRules: number;
  audit: PlatformAuditRoot | null;
  expiring: PlatformExpiring | null;
  connectors: PlatformConnector[];
  quotas: PlatformQuota[];
  scheduledMaintenance: PlatformScheduledMaintenance[];
  environment: string;
  node: string;
  health: PlatformHealthSnapshot;
  tenantPlacement: PlatformTenantPlacement[];
}

export interface PlatformSettingsPayload {
  config: PlatformConfig;
  live: PlatformLiveSnapshot;
}

export interface PlatformSettingsPatch {
  security?: Partial<{
    mfaEnabled: boolean;
    sessionTimeoutMinutes: number;
    impersonationEnabled: boolean;
    cidrRules: PlatformCidrRule[];
  }>;
  featureFlags?: Partial<{
    whatsappAutomation: boolean;
    tenantBranding: boolean;
    readOnlyFreeze: boolean;
    publicSandbox: boolean;
  }>;
  retentionYears?: number;
  version?: string;
}

export const {
  useGetCompaniesQuery,
  useGetSubscriptionsQuery,
  useGetAgencyReportQuery,
  useGetSystemHealthQuery,
  useGetAuditLogQuery,
  useVerifyAuditChainMutation,
  useGetAnnouncementsQuery,
  useCreateAnnouncementMutation,
  useUpdateAnnouncementMutation,
  useDeleteAnnouncementMutation,
  useCreateCompanyMutation,
  useUpdateCompanyMutation,
  useResetCompanyPasswordMutation,
  useDeleteCompanyMutation,
  useSubscribeCompanyMutation,
  useRenewSubscriptionMutation,
  useUpdateSubscriptionMutation,
  useDeleteSubscriptionMutation,
  useGetPlatformSettingsQuery,
  useUpdatePlatformSettingsMutation,
} = superAdminApi;

/**
 * Pulls a human-readable message out of an RTK Query error. The backend returns
 * `{ ok:false, error, code }` for failures, so `error.data.error` is the most
 * useful value; falls back to network/parse messages otherwise.
 */
export function apiErrorMessage(err: unknown, fallback: string): string {
  if (!err) return fallback;
  const e = err as { data?: unknown; error?: unknown };
  const data = e.data as { error?: unknown; message?: unknown } | undefined;
  if (data && typeof data.error === 'string' && data.error) return data.error;
  if (data && typeof data.message === 'string' && data.message) return data.message;
  if (typeof e.error === 'string' && e.error) return e.error;
  return fallback;
}
