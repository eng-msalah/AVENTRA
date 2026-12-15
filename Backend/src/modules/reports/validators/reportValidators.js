import { z } from 'zod';
import { schemas } from '../../../http/middleware/validation.js';

/**
 * Report request bodies.
 *
 * `/data` and `/pdf` accept a mix of filters, period parameters and display
 * settings. Every field is optional because the service applies its own
 * defaults (daily / English / all time); the validators bound the shape and
 * size of the untrusted input without narrowing legitimate values.
 *
 * `/voucher/pdf` carries fully-built HTML from the web app, which the PDF
 * service treats as untrusted (SSRF-locked renderer + byte cap). The validator
 * only guarantees a non-empty string reaches that service.
 */

const optionalText = (max) => z.string().trim().max(max).optional();
const optionalDate = z.string().trim().max(32).optional();

const periodSchema = z.enum(['day', 'month', 'year']).optional();
const monthOrYearSchema = z.union([
  z.number().finite(),
  z.string().trim().max(10),
]).optional();

const ratesSchema = z
  .record(
    z.string().trim().max(16),
    z.union([
      z.number().finite(),
      z.string().trim().regex(/^-?\d+(?:\.\d+)?$/, 'Invalid rate'),
    ]),
  )
  .optional();

const reportFiltersShape = {
  type: z.string().trim().max(32).optional(),
  lang: z.enum(['en', 'ar']).optional(),
  periodMode: periodSchema,
  date: optionalDate,
  month: monthOrYearSchema,
  year: monthOrYearSchema,
  serviceType: z.string().trim().max(32).optional(),
  employeeId: schemas.mongoId.optional(),
  employeeName: optionalText(255),
  clientId: schemas.mongoId.optional(),
  clientName: optionalText(255),
  approvedBy: optionalText(255),
  baseCurrency: z.string().trim().min(3).max(10).optional(),
  rates: ratesSchema,
};

/** POST /api/reports/data — JSON report data. */
export const reportDataBodySchema = z
  .object(reportFiltersShape)
  .passthrough()
  .optional()
  .default({});

/** POST /api/reports/pdf — legacy PDF request (explicit date range allowed). */
export const reportPdfBodySchema = z
  .object({
    ...reportFiltersShape,
    dateFrom: optionalDate,
    dateTo: optionalDate,
  })
  .passthrough()
  .optional()
  .default({});

/** POST /api/reports/voucher/pdf — untrusted HTML document to render. */
export const voucherPdfBodySchema = z
  .object({
    html: z.string().min(1, 'html is required'),
    filename: z.string().trim().max(255).optional(),
  })
  .passthrough();
