import { authedFetch } from '@/shared/api/client';

/**
 * Transport for the platform Super Admin panel (`/api/superadmin/*`).
 * All endpoints require a `superadmin` session; company admins get 403.
 */

export interface ManagedCompany {
  _id: string;
  name: string;
  logoText?: string;
  logoUrl?: string;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
  /** Present on list responses — number of login accounts in the tenant. */
  userCount?: number;
  /** Present on list responses — email of the tenant's primary admin login. */
  adminEmail?: string | null;
}

export function listCompanies(): Promise<{
  ok: boolean;
  error?: string;
  data?: ManagedCompany[];
}> {
  return authedFetch('GET', '/superadmin/companies') as Promise<{
    ok: boolean;
    error?: string;
    data?: ManagedCompany[];
  }>;
}

export interface CreateCompanyInput extends Record<string, unknown> {
  name: string;
  logoText?: string;
  adminName?: string;
  adminEmail: string;
  adminPassword: string;
}

export function createCompany(
  input: CreateCompanyInput,
): Promise<{ ok: boolean; error?: string }> {
  return authedFetch('POST', '/superadmin/companies', input);
}

export interface UpdateCompanyInput extends Record<string, unknown> {
  name?: string;
  logoText?: string;
  active?: boolean;
}

export function updateCompany(
  id: string,
  input: UpdateCompanyInput,
): Promise<{ ok: boolean; error?: string }> {
  return authedFetch('PUT', `/superadmin/companies/${id}`, input);
}

export function resetCompanyPassword(
  id: string,
  newPassword: string,
): Promise<{ ok: boolean; error?: string; message?: string }> {
  return authedFetch('POST', `/superadmin/companies/${id}/reset-password`, { newPassword }) as Promise<{
    ok: boolean;
    error?: string;
    message?: string;
  }>;
}

export interface DeleteCompanyResult {
  ok: boolean;
  error?: string;
  message?: string;
  /** Present on success — what the permanent wipe removed. */
  removed?: {
    company: number;
    rows: number;
    tableNames: string[];
    uploadDirectoryRemoved: boolean;
    uploadBytesRemoved: number;
  };
}

export function deleteCompany(
  id: string,
): Promise<DeleteCompanyResult> {
  return authedFetch('DELETE', `/superadmin/companies/${id}`) as Promise<DeleteCompanyResult>;
}

/** Billing period used to (re)subscribe an agency: week, month or year. */
export type SubscriptionPeriod = 'week' | 'month' | 'year';

/** Payment settlement for the current cycle. */
export type SubscriptionPaymentStatus = 'paid' | 'unpaid' | 'partial';

/** Manual lifecycle choice the superadmin can enforce on a subscription. */
export type SubscriptionLifecycle = 'active' | 'suspended' | 'cancelled';

/** Renewal entry recorded against a subscription. */
export interface SubscriptionRenewal {
  period: SubscriptionPeriod;
  quantity: number;
  from?: string;
  to?: string;
  amount?: number;
  paymentReference?: string;
  renewedAt?: string;
  by?: string;
}

/**
 * One agency's subscription state (present on every company row of
 * GET /api/superadmin/subscriptions). `plan`/`price`/`expiresAt` are null
 * when the agency has never been subscribed.
 */
export interface ManagedSubscription {
  companyId: string;
  companyName: string;
  logoText?: string;
  /** The tenant's own enable flag — distinct from subscription status. */
  companyActive: boolean;
  plan: string | null;
  price: number | null;
  currency: string | null;
  subscribedAt: string | null;
  expiresAt: string | null;
  /** Manual lifecycle: 'active' | 'suspended' | 'cancelled'. */
  state: SubscriptionLifecycle;
  /**
   * Derived status: 'none' | 'active' | 'expired' | 'suspended' | 'cancelled'.
   */
  status: 'none' | 'active' | 'expired' | 'suspended' | 'cancelled';
  /** Whole days until expiry; negative when lapsed. Null when unsubscribed. */
  daysLeft: number | null;
  notes: string | null;
  paymentMethod: string | null;
  paymentStatus: SubscriptionPaymentStatus | null;
  /** Max login accounts the tenant may hold; 0 = unlimited. */
  userLimit: number;
  renewals: SubscriptionRenewal[];
}

export function listSubscriptions(): Promise<{
  ok: boolean;
  error?: string;
  data?: ManagedSubscription[];
}> {
  return authedFetch('GET', '/superadmin/subscriptions') as Promise<{
    ok: boolean;
    error?: string;
    data?: ManagedSubscription[];
  }>;
}

export interface SubscribeCompanyInput extends Record<string, unknown> {
  companyId: string;
  plan?: string;
  price?: number;
  currency?: string;
  period: SubscriptionPeriod;
  quantity?: number;
  paymentMethod?: string;
  paymentStatus?: SubscriptionPaymentStatus;
  userLimit?: number;
  notes?: string;
}

export function subscribeCompany(
  input: SubscribeCompanyInput,
): Promise<{ ok: boolean; error?: string; data?: ManagedSubscription }> {
  return authedFetch('POST', '/superadmin/subscriptions', input) as Promise<{
    ok: boolean;
    error?: string;
    data?: ManagedSubscription;
  }>;
}

export interface RenewSubscriptionInput extends Record<string, unknown> {
  companyId: string;
  period: SubscriptionPeriod;
  quantity?: number;
  amount?: number;
  paymentReference?: string;
}

export function renewSubscription(
  input: RenewSubscriptionInput,
): Promise<{ ok: boolean; error?: string; data?: ManagedSubscription }> {
  return authedFetch('POST', '/superadmin/subscriptions/renew', input) as Promise<{
    ok: boolean;
    error?: string;
    data?: ManagedSubscription;
  }>;
}

export interface UpdateSubscriptionInput extends Record<string, unknown> {
  plan?: string;
  price?: number;
  currency?: string;
  /** ISO datetime or `YYYY-MM-DD` (valid through end of that day). */
  expiresAt?: string;
  state?: SubscriptionLifecycle;
  paymentMethod?: string;
  paymentStatus?: SubscriptionPaymentStatus;
  userLimit?: number;
  notes?: string;
}

export function updateSubscription(
  companyId: string,
  input: UpdateSubscriptionInput,
): Promise<{ ok: boolean; error?: string; data?: ManagedSubscription }> {
  return authedFetch('PATCH', `/superadmin/subscriptions/${companyId}`, input) as Promise<{
    ok: boolean;
    error?: string;
    data?: ManagedSubscription;
  }>;
}

export function deleteSubscription(
  companyId: string,
): Promise<{ ok: boolean; error?: string }> {
  return authedFetch('DELETE', `/superadmin/subscriptions/${companyId}`) as Promise<{
    ok: boolean;
    error?: string;
  }>;
}

/**
 * Cross-tenant analytics for the system dashboard (POST /api/superadmin/report).
 * `rates` is a base-currency-relative map (same shape used by the web app's
 * financial utils); `companyId` optionally scopes the report to one agency.
 */
export interface AgencyEmployeeStat {
  name: string;
  count: number;
  revenue: number;
  id?: string;
}

export interface AgencyHotelStat {
  name: string;
  count: number;
  revenue: number;
  id?: string;
}

export interface AgencyClientStat {
  name: string;
  clientId?: string;
  bookings: number;
}

/** One point of the revenue trend — `key` is a `YYYY-MM` calendar month. */
export interface AgencyMonthPoint {
  key: string;
  revenue: number;
}

/** Revenue/cost/profit ranked per agency (platform scope) or one row (scoped). */
export interface AgencyPerAgency {
  companyId?: string;
  name: string;
  bookingCount: number;
  transferCount: number;
  excursionCount: number;
  flightCount: number;
  clientCount?: number;
  paid?: number;
  totalRevenue: number;
  totalCost: number;
  totalProfit: number;
  margin: number;
}

export interface AgencyReportInput extends Record<string, unknown> {
  base: string;
  rates: Record<string, number>;
  companyId?: string;
}

export interface AgencyReport {
  bookingCount: number;
  transferCount: number;
  excursionCount: number;
  flightCount: number;
  employeeCount: number;
  hotelCount: number;
  clientCount: number;
  bookingRevenue: number;
  bookingCost: number;
  transferRevenue: number;
  excursionRevenue: number;
  excursionCost: number;
  flightRevenue: number;
  flightCost: number;
  totalRevenue: number;
  totalCost: number;
  totalProfit: number;
  profitMargin: number;
  totalPaid: number;
  totalRemaining: number;
  empList: AgencyEmployeeStat[];
  hotelList: AgencyHotelStat[];
  totalClients: number;
  repeatClients: number;
  newClients: number;
  topClients: AgencyClientStat[];
  fullyPaid: number;
  partiallyPaid: number;
  unpaid: number;
  /** Trailing 12 months of revenue, present on every report. */
  monthTrend?: AgencyMonthPoint[];
  /** Per-agency breakdown, present when the report spans the platform. */
  perAgency?: AgencyPerAgency[];
  /** Number of agencies represented in the report scope. */
  agencyCount?: number;
}

export function getAgencyReport(
  input: AgencyReportInput,
): Promise<{ ok: boolean; error?: string; data?: AgencyReport }> {
  return authedFetch('POST', '/superadmin/report', input) as Promise<{
    ok: boolean;
    error?: string;
    data?: AgencyReport;
  }>;
}
