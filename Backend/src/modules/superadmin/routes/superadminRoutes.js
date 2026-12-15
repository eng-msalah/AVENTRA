import { Router } from 'express';
import { requireAuth, requireSuperadmin } from '../../../http/middleware/auth.js';
import { validate, validateParams } from '../../../http/middleware/validation.js';
import asyncHandler from '../../../utils/asyncHandler.js';
import {
  createCompanySchema,
  updateCompanySchema,
  resetPasswordSchema,
  idParamsSchema,
  companyIdParamsSchema,
  reportSchema,
  createAnnouncementSchema,
  updateAnnouncementSchema,
  createSubscriptionSchema,
  renewSubscriptionSchema,
  updateSubscriptionSchema,
  platformSettingsPatchSchema,
} from '../validators/superadminValidators.js';
import {
  report,
  health,
  audit,
  verify,
  getSettings,
  updateSettings,
  getAnnouncementsHandler,
  createAnnouncement,
  updateAnnouncement,
  deleteAnnouncement,
  listCompanies,
  createCompany,
  listSubscriptions,
  createSubscription,
  renewSubscription,
  updateSubscription,
  deleteSubscription,
  updateCompany,
  resetCompanyPassword,
  deleteCompany,
} from '../controllers/superadminController.js';

/**
 * Platform Super Admin routes — company (tenant) management.
 * Every endpoint requires a `superadmin` session; regular company admins
 * get 403 here (see requireSuperadmin in http/middleware/auth.js).
 *
 *   GET    /api/superadmin/companies      -> { ok, data }   (list + userCount)
 *   POST   /api/superadmin/companies      -> { ok, company, admin }
 *   PUT    /api/superadmin/companies/:id  -> { ok, company }  (branding / active)
 */

const router = Router();
router.use(requireAuth(), requireSuperadmin());

/* ── Reporting & platform health ────────────────────────────────── */

router.post('/report', validate(reportSchema), asyncHandler(report));
router.get('/health', asyncHandler(health));

/* ── Governance ledger ──────────────────────────────────────────── */

router.get('/audit', asyncHandler(audit));
router.post('/audit/verify', asyncHandler(verify));

/* ── Platform settings ──────────────────────────────────────────── */

router.get('/platform-settings', asyncHandler(getSettings));
router.patch('/platform-settings', validate(platformSettingsPatchSchema), asyncHandler(updateSettings));

/* ── Announcements ──────────────────────────────────────────────── */

router.get('/announcements', asyncHandler(getAnnouncementsHandler));
router.post('/announcements', validate(createAnnouncementSchema), asyncHandler(createAnnouncement));
router.patch(
  '/announcements/:id',
  validateParams(idParamsSchema),
  validate(updateAnnouncementSchema),
  asyncHandler(updateAnnouncement),
);
router.delete('/announcements/:id', validateParams(idParamsSchema), asyncHandler(deleteAnnouncement));

/* ── Companies (tenants) ────────────────────────────────────────── */

router.get('/companies', asyncHandler(listCompanies));
router.post('/companies', validate(createCompanySchema), asyncHandler(createCompany));
router.put(
  '/companies/:id',
  validateParams(idParamsSchema),
  validate(updateCompanySchema),
  asyncHandler(updateCompany),
);
router.post(
  '/companies/:id/reset-password',
  validateParams(idParamsSchema),
  validate(resetPasswordSchema),
  asyncHandler(resetCompanyPassword),
);
router.delete('/companies/:id', validateParams(idParamsSchema), asyncHandler(deleteCompany));

/* ── Subscriptions ──────────────────────────────────────────────── */

router.get('/subscriptions', asyncHandler(listSubscriptions));
router.post('/subscriptions', validate(createSubscriptionSchema), asyncHandler(createSubscription));
router.post('/subscriptions/renew', validate(renewSubscriptionSchema), asyncHandler(renewSubscription));
router.patch(
  '/subscriptions/:companyId',
  validateParams(companyIdParamsSchema),
  validate(updateSubscriptionSchema),
  asyncHandler(updateSubscription),
);
router.delete('/subscriptions/:companyId', validateParams(companyIdParamsSchema), asyncHandler(deleteSubscription));

export { router as superadminRouter };
export default router;
