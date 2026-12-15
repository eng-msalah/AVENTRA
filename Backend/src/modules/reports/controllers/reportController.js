import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { randomBytes } from 'node:crypto';
import { logger } from '../../../utils/logger.js';
import { generateReport } from '../../pdf/services/pdfReportService.js';
import { htmlToPdfBuffer } from '../../pdf/services/pdfVoucherService.js';
import { AppError } from '../../../errors/AppError.js';
import { ReportWorkflowService } from '../services/reportWorkflowService.js';
import { sendSuccess, sendError } from '../../../http/responses.js';

function sendReportFailure(res, err, fallbackMessage) {
  if (err instanceof AppError) {
    return sendError(res, err.statusCode || 500, err.message, {
      code: err.code,
      ...(err.details ? { errors: err.details } : {}),
    });
  }
  return sendError(res, 500, err.message || fallbackMessage);
}

/* ── JSON data endpoint (client-side rendering) ─────────────────── */

export async function getReportData(req, res) {
  try {
    const prepared = await ReportWorkflowService.prepare(req.auth, req.body || {});
    sendSuccess(res, { data: ReportWorkflowService.toDataPayload(prepared) });
  } catch (err) {
    logger.error({ err }, 'Report data error');
    if (!res.headersSent) {
      sendReportFailure(res, err, 'Failed to generate report data');
    }
  }
}

/* ── Legacy PDF endpoint (kept for backward compatibility) ──────── */

export async function getReportPdf(req, res) {
  let tmpFile = null;
  try {
    const prepared = await ReportWorkflowService.prepare(req.auth, req.body || {}, {
      explicitDateRange: true,
    });
    const tmpDir = os.tmpdir();
    const tmpName = `report-${randomBytes(8).toString('hex')}.pdf`;
    tmpFile = path.join(tmpDir, tmpName);

    await generateReport(ReportWorkflowService.toPdfOptions(prepared), tmpFile);

    const stat = fs.statSync(tmpFile);
    const safeName = `report-${prepared.type}-${Date.now()}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Length', stat.size);
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
    // Provenance of the monetary conversion (FIN-002). The PDF body is binary,
    // so the rate set/version is surfaced as response metadata instead.
    res.setHeader('X-Rate-Source', prepared.currency.rateSource);
    if (prepared.currency.ratesVersion) res.setHeader('X-Rates-Version', prepared.currency.ratesVersion);
    res.setHeader('X-Rates-Validated', String(prepared.currency.ratesValidated));

    const stream = fs.createReadStream(tmpFile);
    stream.pipe(res);
    stream.on('end', () => {
      try { fs.unlinkSync(tmpFile); } catch {}
    });
    stream.on('error', () => {
      try { fs.unlinkSync(tmpFile); } catch {}
      if (!res.headersSent) sendError(res, 500, 'Failed to stream PDF');
    });
  } catch (err) {
    logger.error({ err }, 'PDF report error');
    if (tmpFile) try { fs.unlinkSync(tmpFile); } catch {}
    if (!res.headersSent) {
      sendReportFailure(res, err, 'Failed to generate report');
    }
  }
}

/* ── Generic HTML → PDF (voucher / invoices / statements) ───────── */

/**
 * Renders a fully-built HTML document (created by the web app's voucher and
 * invoice components) into a downloadable A4 PDF via headless Chromium.
 *
 * Body: { html: string, filename?: string }
 *
 * The server treats the HTML as an opaque, authenticated payload — it already
 * contains all the styled markup the user sees in the browser, so the printed
 * file matches the on-screen design exactly.
 */
export async function getVoucherPdf(req, res) {
  const { html, filename } = req.body || {};
  if (!html || typeof html !== 'string') {
    return sendError(res, 400, 'html is required', { code: 'VALIDATION_ERROR' });
  }

  try {
    const buffer = await htmlToPdfBuffer(html);

    // The raw (possibly non-ASCII) download name, made safe for a filesystem.
    const baseName = String(filename || 'document.pdf').replace(/\.pdf$/i, '');
    const safeUnicode = baseName
      .replace(/[^\p{L}\p{N}\-_ ]+/gu, '-')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .concat('.pdf');

    // RFC 5987 encoded name preserves the readable (e.g. Arabic) filename.
    const asciiFallback = 'voucher.pdf';
    const encoded = encodeURIComponent(safeUnicode).replace(/'/g, '%27');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Length', buffer.length);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encoded}`,
    );
    res.setHeader('Cache-Control', 'no-store');
    res.end(buffer);
  } catch (err) {
    logger.error({ err }, 'Voucher PDF error');
    if (!res.headersSent) {
      // PdfRenderError carries a precise status (413 too large, 503 busy,
      // 504 timeout); anything else stays a generic 500.
      sendError(res, err.status || 500, err.message || 'Failed to generate PDF');
    }
  }
}
