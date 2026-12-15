import PDFDocument from 'pdfkit';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PAGE, LABELS } from './pdfReportTheme.js';
import { generateQRDataUrl } from './pdfReportDrawing.js';
import { drawHeader, drawInfoBar } from './pdfReportHeaderInfo.js';
import { drawTable, drawTotals } from './pdfReportTableTotals.js';
import { drawSignature, drawPageFooter, drawFooter } from './pdfReportFooterSignature.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FONTS_DIR = path.join(__dirname, '..', 'assets');

/* ── Main: generateReport ───────────────────────────────────────── */
export async function generateReport(data, outputPath) {
  const lang = data.lang || 'en';
  const agency = data.agency || {};

  const doc = new PDFDocument({
    size: 'A4',
    margins: {
      top: PAGE.marginT,
      bottom: PAGE.marginB,
      left: PAGE.marginL,
      right: PAGE.marginR,
    },
    bufferPages: true,
    info: {
      Title: `${agency.name || 'Report'} - ${LABELS[lang].report} ${data.reportNo || ''}`,
      Author: agency.name || '',
      Creator: 'SilverTours PdfReportService',
    },
  });

  // Register Arabic font
  doc.registerFont('Arabic', path.join(FONTS_DIR, 'NotoSansArabic.ttf'));
  doc.registerFont('Arabic-Bold', path.join(FONTS_DIR, 'NotoSansArabic.ttf'));

  // Generate QR code asynchronously
  const qrDataUrl = await generateQRDataUrl(data.reportNo);

  // 1. Header
  let y = drawHeader(doc, {
    agency,
    date: data.date,
    lang,
    qrDataUrl,
  });

  // 2. Info bar
  y = drawInfoBar(doc, {
    reportNo: data.reportNo,
    clientName: data.clientName,
    clientAddress: data.clientAddress,
    period: data.period,
    periodDetails: data.periodDetails,
    lang,
    startY: y,
  });

  // 3. Table
  y = drawTable(doc, {
    headers: data.headers || [],
    rows: data.rows || [],
    alignEndColumns: data.alignEndColumns || [],
    lang,
    startY: y,
  });

  // 4. Totals
  y = drawTotals(doc, {
    rows: data.totals || [],
    lang,
    startY: y,
  });

  // 5. Signature
  y = drawSignature(doc, {
    approvedBy: data.approvedBy,
    lang,
    startY: y,
  });

  // 6. Footer
  drawFooter(doc, {
    notes: data.notes,
    notesTitle: data.notesTitle,
    footnote: data.footnote,
    generatedBy: data.generatedBy,
    lang,
    startY: y,
  });

  // Repeat the slim footer flush at the bottom of EVERY page (not just the last).
  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i++) {
    doc.switchToPage(i);
    drawPageFooter(doc, {
      footnote: data.footnote,
      lang,
    });
  }
  doc.switchToPage(0);

  // Pipe to file stream
  return new Promise((resolve, reject) => {
    const stream = fs.createWriteStream(outputPath);
    doc.pipe(stream);
    doc.end();
    stream.on('finish', () => resolve(outputPath));
    stream.on('error', reject);
  });
}

export default { generateReport };
