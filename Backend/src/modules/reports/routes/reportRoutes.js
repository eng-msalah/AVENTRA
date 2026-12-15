import { Router } from 'express';
import { requireAuth } from '../../../http/middleware/auth.js';
import { validate } from '../../../http/middleware/validation.js';
import {
  reportDataBodySchema,
  reportPdfBodySchema,
  voucherPdfBodySchema,
} from '../validators/reportValidators.js';
import {
  getReportData,
  getReportPdf,
  getVoucherPdf,
} from '../controllers/reportController.js';

/**
 * Report routes. Request handling lives in controllers/reportController.js; the
 * router only declares endpoints, authentication and validation.
 *
 *   POST /api/reports/data        -> JSON report data for client-side rendering
 *   POST /api/reports/pdf         -> legacy server-rendered report PDF
 *   POST /api/reports/voucher/pdf -> HTML-to-PDF voucher / invoice download
 */

const router = Router();

router.post('/data', requireAuth(), validate(reportDataBodySchema), getReportData);
router.post('/pdf', requireAuth(), validate(reportPdfBodySchema), getReportPdf);
router.post('/voucher/pdf', requireAuth(), validate(voucherPdfBodySchema), getVoucherPdf);

export { router as reportRouter };
export default router;
