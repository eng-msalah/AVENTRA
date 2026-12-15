import { z } from 'zod';
import { schemas } from '../../../http/middleware/validation.js';

/* ── Companies (tenants) ────────────────────────────────────────── */

export const createCompanySchema = z.object({
  name: z.string().min(1, 'Company name is required').max(255),
  logoText: z.string().max(10).optional().default(''),
  adminName: z.string().max(255).optional().default(''),
  adminEmail: schemas.email,
  adminPassword: schemas.password,
});

export const updateCompanySchema = z.object({
  name: z.string().min(1).max(255).optional(),
  logoText: z.string().max(10).optional(),
  logoUrl: z.string().max(2000).optional(),
  active: z.boolean().optional(),
});

export const resetPasswordSchema = z.object({
  newPassword: schemas.password,
});

export const idParamsSchema = z.object({ id: schemas.mongoId });
export const companyIdParamsSchema = z.object({ companyId: schemas.mongoId });

/* ── Reporting ──────────────────────────────────────────────────── */

export const reportSchema = z.object({
  base: z.string().min(3).max(10).optional().default('USD'),
  rates: z.record(z.string(), z.number()).optional().default({}),
  companyId: schemas.mongoId.optional().nullable(),
});

/* ── Announcements ──────────────────────────────────────────────── */

const announcementTypeSchema = z.enum(['critical', 'maintenance', 'feature', 'compliance', 'informational']);
const announcementChannelSchema = z.enum(['banner', 'modal', 'email', 'webhook', 'feed']);
const announcementScopeSchema = z.object({
  mode: z.enum(['all', 'specific']),
  companyIds: z.array(schemas.mongoId).optional(),
});
const isoDate = (label) =>
  z.string().trim().refine((v) => !Number.isNaN(new Date(v).getTime()), `Invalid ${label}`);

export const createAnnouncementSchema = z.object({
  title: z.string().trim().min(1, 'Announcement title is required').max(255),
  body: z.string().trim().max(5000).optional(),
  type: announcementTypeSchema.optional(),
  tag: z.string().trim().max(80).optional(),
  channels: z.array(announcementChannelSchema).max(8).optional(),
  requireAck: z.boolean().optional(),
  pinned: z.boolean().optional(),
  scope: announcementScopeSchema.optional(),
  expireAt: isoDate('expiry date').nullable().optional(),
  scheduledAt: isoDate('schedule date').nullable().optional(),
  status: z.enum(['draft', 'scheduled', 'published']).optional().default('draft'),
});

export const updateAnnouncementSchema = z.object({
  action: z.enum(['edit', 'publish', 'archive', 'killswitch', 'reschedule']).optional().default('edit'),
  title: z.string().trim().min(1).max(255).optional(),
  body: z.string().trim().max(5000).optional(),
  type: announcementTypeSchema.optional(),
  tag: z.string().trim().max(80).optional(),
  channels: z.array(announcementChannelSchema).max(8).optional(),
  requireAck: z.boolean().optional(),
  pinned: z.boolean().optional(),
  scope: announcementScopeSchema.optional(),
  expireAt: isoDate('expiry date').nullable().optional(),
  scheduledAt: isoDate('schedule date').nullable().optional(),
});

/* ── Subscriptions ──────────────────────────────────────────────── */

const subscriptionPeriodSchema = z.enum(['week', 'month', 'year']);

const subscriptionPaymentStatusSchema = z.enum(['paid', 'unpaid', 'partial']);
const subscriptionStateSchema = z.enum(['active', 'suspended', 'cancelled']);

export const createSubscriptionSchema = z.object({
  companyId: schemas.mongoId,
  plan: z.string().trim().min(1).max(100).optional(),
  price: z.coerce.number().min(0).max(1e9).optional(),
  currency: z.string().trim().min(3).max(10).optional(),
  period: subscriptionPeriodSchema,
  quantity: z.coerce.number().int().min(1).max(120).optional(),
  paymentMethod: z.string().trim().max(100).optional(),
  paymentStatus: subscriptionPaymentStatusSchema.optional(),
  userLimit: z.coerce.number().int().min(0).max(1_000_000).optional(),
  notes: z.string().trim().max(2000).optional(),
});

export const renewSubscriptionSchema = z.object({
  companyId: schemas.mongoId,
  period: subscriptionPeriodSchema,
  quantity: z.coerce.number().int().min(1).max(120).optional(),
  amount: z.coerce.number().min(0).max(1e9).optional(),
  paymentReference: z.string().trim().max(200).optional(),
});

export const updateSubscriptionSchema = z.object({
  plan: z.string().trim().min(1).max(100).optional(),
  price: z.coerce.number().min(0).max(1e9).optional(),
  currency: z.string().trim().min(3).max(10).optional(),
  expiresAt: z
    .string()
    .trim()
    .refine((v) => !Number.isNaN(new Date(v).getTime()), 'Invalid date')
    .optional(),
  state: subscriptionStateSchema.optional(),
  paymentMethod: z.string().trim().max(100).optional(),
  paymentStatus: subscriptionPaymentStatusSchema.optional(),
  userLimit: z.coerce.number().int().min(0).max(1_000_000).optional(),
  notes: z.string().trim().max(2000).optional(),
});

/* ── Platform settings ──────────────────────────────────────────── */

const cidrRuleSchema = z.object({
  country: z.string().trim().max(8).optional().default(''),
  cidr: z.string().trim().max(64).optional().default(''),
  label: z.string().trim().max(200).optional().default(''),
});

export const platformSettingsPatchSchema = z.object({
  security: z
    .object({
      mfaEnabled: z.boolean().optional(),
      sessionTimeoutMinutes: z.coerce.number().int().min(1).max(1440).optional(),
      impersonationEnabled: z.boolean().optional(),
      cidrRules: z.array(cidrRuleSchema).max(40).optional(),
    })
    .optional(),
  featureFlags: z
    .object({
      whatsappAutomation: z.boolean().optional(),
      tenantBranding: z.boolean().optional(),
      readOnlyFreeze: z.boolean().optional(),
      publicSandbox: z.boolean().optional(),
    })
    .optional(),
  retentionYears: z.coerce.number().int().min(0).max(30).optional(),
  version: z.string().trim().max(40).optional(),
});
