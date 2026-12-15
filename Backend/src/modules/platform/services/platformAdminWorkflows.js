import { reportError } from '../../monitoring/services/errorTracking.js';
import SuperAdminService from './superAdminService.js';
import {
  createAnnouncement as createAnnouncementRecord,
  updateAnnouncement as updateAnnouncementRecord,
  deleteAnnouncement as deleteAnnouncementRecord,
} from './announcementWorkflows.js';
import { updatePlatformSettings } from './platformConfigWrite.js';
import {
  appendAuditLog,
  actorFromAuth,
  companyTarget,
} from './auditService.js';

const AUDIT_ACTION = {
  publish: 'announcement.published',
  archive: 'announcement.archived',
  killswitch: 'announcement.killswitched',
  reschedule: 'announcement.scheduled',
  edit: 'announcement.updated',
};

const AUDIT_DETAIL = {
  publish: 'Published',
  archive: 'Archived',
  killswitch: 'Killswitched',
  reschedule: 'Rescheduled',
  edit: 'Updated',
};

function logAudit(entry, req) {
  void appendAuditLog(entry, req).catch((err) => {
    reportError(err, { hook: 'appendAuditLog' });
  });
}

export async function updatePlatformSettingsWithAudit(input, { auth, req }) {
  const data = await updatePlatformSettings(input, actorFromAuth(auth));
  const flagsTouched = input?.featureFlags?.readOnlyFreeze !== undefined;

  logAudit(
    {
      action: 'platform.config_updated',
      severity: flagsTouched ? 'elevated' : 'info',
      actor: actorFromAuth(auth),
      target: { kind: 'platform', label: 'Platform Settings', ref: `v${data.config.version}` },
      detail: `Committed platform config v${data.config.version} · ${data.config.commitHash.slice(0, 12)}`,
      meta: { ...input, commitHash: data.config.commitHash },
    },
    req,
  );

  return data;
}

export async function createAnnouncementWithAudit(input, { auth, req }) {
  const row = await createAnnouncementRecord(input, actorFromAuth(auth));
  const live = row.status === 'published';

  logAudit(
    {
      action: live ? 'announcement.published' : 'announcement.created',
      severity: live ? 'elevated' : 'info',
      actor: actorFromAuth(auth),
      target: { kind: 'announcement', label: row.title, ref: row.code },
      detail: `${live ? 'Published' : 'Created'} broadcast ${row.code} · ${row.title}`,
      meta: {
        code: row.code,
        type: row.type,
        status: row.status,
        channels: row.channels,
        requireAck: row.requireAck,
        pinned: row.pinned,
        scheduledAt: row.scheduledAt,
      },
    },
    req,
  );

  return row;
}

export async function updateAnnouncementWithAudit(id, input, { auth, req }) {
  const { row, kind } = await updateAnnouncementRecord(id, input);
  const severe = kind === 'publish' || kind === 'killswitch';

  logAudit(
    {
      action: AUDIT_ACTION[kind] ?? 'announcement.updated',
      severity: severe ? 'elevated' : 'info',
      actor: actorFromAuth(auth),
      target: { kind: 'announcement', label: row.title, ref: row.code },
      detail: `${AUDIT_DETAIL[kind] ?? 'Updated'} broadcast ${row.code} · ${row.title}`,
      meta: {
        code: row.code,
        type: row.type,
        status: row.status,
        action: kind,
        expireAt: row.expireAt,
        scheduledAt: row.scheduledAt,
      },
    },
    req,
  );

  return row;
}

export async function deleteAnnouncementWithAudit(id, { auth, req }) {
  const result = await deleteAnnouncementRecord(id);

  logAudit(
    {
      action: 'announcement.deleted',
      severity: 'elevated',
      actor: actorFromAuth(auth),
      target: { kind: 'announcement', label: result.code, ref: result.id },
      detail: `Deleted broadcast ${result.code}`,
      meta: { code: result.code },
    },
    req,
  );

  return result;
}

export async function createCompanyWithAudit(input, { auth, req }) {
  const { company, admin } = await SuperAdminService.createCompany(input);

  logAudit(
    {
      action: 'company.created',
      severity: 'elevated',
      actor: actorFromAuth(auth),
      target: { kind: 'company', label: company.name, ref: String(company._id) },
      detail: `Tenant created — ${company.name}`,
      meta: { name: company.name, adminEmail: admin?.email, active: true },
    },
    req,
  );

  return { company, admin };
}

export async function subscribeCompanyWithAudit(companyId, input, { auth, req }) {
  const data = await SuperAdminService.subscribeCompany(companyId, {
    plan: input.plan,
    price: input.price,
    currency: input.currency,
    period: input.period,
    quantity: input.quantity,
    paymentMethod: input.paymentMethod,
    paymentStatus: input.paymentStatus,
    userLimit: input.userLimit,
    notes: input.notes,
  });

  logAudit(
    {
      action: 'subscription.subscribed',
      severity: 'elevated',
      actor: actorFromAuth(auth),
      target: await companyTarget(companyId),
      detail: `Subscribed — ${data?.plan ?? 'Standard'} plan · ${data?.expiresAt ?? ''}`,
      meta: {
        plan: input.plan,
        price: input.price,
        currency: input.currency,
        period: input.period,
        quantity: input.quantity,
        paymentMethod: input.paymentMethod,
        paymentStatus: input.paymentStatus,
      },
    },
    req,
  );

  return data;
}

export async function renewSubscriptionWithAudit(companyId, input, { auth, req }) {
  const data = await SuperAdminService.renewSubscription(companyId, {
    period: input.period,
    quantity: input.quantity,
    amount: input.amount,
    paymentReference: input.paymentReference,
    by: auth?.email || auth?.name || '',
  });

  logAudit(
    {
      action: 'subscription.renewed',
      severity: 'elevated',
      actor: actorFromAuth(auth),
      target: await companyTarget(companyId),
      detail: `Renewed +${input.quantity ?? 1} ${input.period} — expires ${data?.expiresAt ?? ''}`,
      meta: {
        period: input.period,
        quantity: input.quantity,
        amount: input.amount,
        paymentReference: input.paymentReference,
      },
    },
    req,
  );

  return data;
}

export async function updateSubscriptionWithAudit(companyId, input, { auth, req }) {
  const data = await SuperAdminService.updateSubscription(companyId, input);

  logAudit(
    {
      action: 'subscription.updated',
      severity: input.state || input.paymentStatus ? 'elevated' : 'info',
      actor: actorFromAuth(auth),
      target: await companyTarget(companyId),
      detail: `Subscription updated — ${data?.plan ?? 'Standard'} plan`,
      meta: input,
    },
    req,
  );

  return data;
}

export async function deleteSubscriptionWithAudit(companyId, { auth, req }) {
  const data = await SuperAdminService.deleteSubscription(companyId);

  logAudit(
    {
      action: 'subscription.deleted',
      severity: 'elevated',
      actor: actorFromAuth(auth),
      target: await companyTarget(companyId),
      detail: 'Subscription removed',
      meta: {},
    },
    req,
  );

  return data;
}

export async function updateCompanyWithAudit(id, input, { auth, req }) {
  const company = await SuperAdminService.updateCompany(id, input);

  logAudit(
    {
      action: 'company.updated',
      severity: input.active !== undefined ? 'elevated' : 'info',
      actor: actorFromAuth(auth),
      target: { kind: 'company', label: company.name, ref: String(company._id) },
      detail: `Tenant updated — ${company.name}`,
      meta: input,
    },
    req,
  );

  return company;
}

export async function resetCompanyPasswordWithAudit(id, newPassword, { auth, req }) {
  const result = await SuperAdminService.resetCompanyPassword(id, newPassword);

  logAudit(
    {
      action: 'account.password_reset',
      severity: 'elevated',
      actor: actorFromAuth(auth),
      target: await companyTarget(id),
      detail: 'Tenant admin password reset',
      meta: {},
    },
    req,
  );

  return result;
}

export async function deleteCompanyWithAudit(id, { auth, req }) {
  const result = await SuperAdminService.deleteCompany(id);

  logAudit(
    {
      action: 'company.deleted',
      severity: 'elevated',
      actor: actorFromAuth(auth),
      target: await companyTarget(id),
      detail: 'Tenant permanently deleted',
      meta: {},
    },
    req,
  );

  return result;
}
