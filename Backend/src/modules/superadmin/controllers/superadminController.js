import SuperAdminService from '../../platform/services/superAdminService.js';
import { getAnnouncements } from '../../platform/services/announcementMetrics.js';
import { getPlatformSettings } from '../../platform/services/platformConfigRead.js';
import {
  getAuditTrail,
  verifyAuditChain,
} from '../../platform/services/auditService.js';
import * as PlatformAdminWorkflows from '../../platform/services/platformAdminWorkflows.js';
import { sendSuccess } from '../../../http/responses.js';

export async function report(req, res) {
  const data = await SuperAdminService.agencyReport({
    base: req.body.base,
    rates: req.body.rates,
    companyId: req.body.companyId || undefined,
  });
  sendSuccess(res, { data });
}

export async function health(_req, res) {
  const data = await SuperAdminService.systemHealth();
  sendSuccess(res, { data });
}

export async function audit(_req, res) {
  const data = await getAuditTrail();
  sendSuccess(res, { data });
}

export async function verify(_req, res) {
  const data = await verifyAuditChain();
  sendSuccess(res, { data });
}

export async function getSettings(_req, res) {
  const data = await getPlatformSettings();
  sendSuccess(res, { data });
}

export async function updateSettings(req, res) {
  const data = await PlatformAdminWorkflows.updatePlatformSettingsWithAudit(req.body, {
    auth: req.auth,
    req,
  });
  sendSuccess(res, { data });
}

export async function getAnnouncementsHandler(_req, res) {
  const data = await getAnnouncements();
  sendSuccess(res, { data });
}

export async function createAnnouncement(req, res) {
  const row = await PlatformAdminWorkflows.createAnnouncementWithAudit(req.body, {
    auth: req.auth,
    req,
  });
  sendSuccess(res, { data: row }, 201);
}

export async function updateAnnouncement(req, res) {
  const row = await PlatformAdminWorkflows.updateAnnouncementWithAudit(
    req.params.id,
    req.body,
    { auth: req.auth, req },
  );
  sendSuccess(res, { data: row });
}

export async function deleteAnnouncement(req, res) {
  const result = await PlatformAdminWorkflows.deleteAnnouncementWithAudit(
    req.params.id,
    { auth: req.auth, req },
  );
  sendSuccess(res, result);
}

export async function listCompanies(_req, res) {
  const data = await SuperAdminService.listCompanies();
  sendSuccess(res, { data });
}

export async function createCompany(req, res) {
  const result = await PlatformAdminWorkflows.createCompanyWithAudit(req.body, {
    auth: req.auth,
    req,
  });
  sendSuccess(res, result, 201);
}

export async function listSubscriptions(_req, res) {
  const data = await SuperAdminService.listSubscriptions();
  sendSuccess(res, { data });
}

export async function createSubscription(req, res) {
  const data = await PlatformAdminWorkflows.subscribeCompanyWithAudit(
    req.body.companyId,
    req.body,
    { auth: req.auth, req },
  );
  sendSuccess(res, { data }, 201);
}

export async function renewSubscription(req, res) {
  const data = await PlatformAdminWorkflows.renewSubscriptionWithAudit(
    req.body.companyId,
    req.body,
    { auth: req.auth, req },
  );
  sendSuccess(res, { data });
}

export async function updateSubscription(req, res) {
  const data = await PlatformAdminWorkflows.updateSubscriptionWithAudit(
    req.params.companyId,
    req.body,
    { auth: req.auth, req },
  );
  sendSuccess(res, { data });
}

export async function deleteSubscription(req, res) {
  const data = await PlatformAdminWorkflows.deleteSubscriptionWithAudit(
    req.params.companyId,
    { auth: req.auth, req },
  );
  sendSuccess(res, { data });
}

export async function updateCompany(req, res) {
  const company = await PlatformAdminWorkflows.updateCompanyWithAudit(
    req.params.id,
    req.body,
    { auth: req.auth, req },
  );
  sendSuccess(res, { company });
}

export async function resetCompanyPassword(req, res) {
  const result = await PlatformAdminWorkflows.resetCompanyPasswordWithAudit(
    req.params.id,
    req.body.newPassword,
    { auth: req.auth, req },
  );
  sendSuccess(res, result);
}

export async function deleteCompany(req, res) {
  const result = await PlatformAdminWorkflows.deleteCompanyWithAudit(
    req.params.id,
    { auth: req.auth, req },
  );
  sendSuccess(res, result);
}
