import { COLORS, PAGE, CONTENT_W, LABELS, formatDate, useFont } from './pdfReportTheme.js';
import { drawLogoMark } from './pdfReportDrawing.js';

/* ── Header section ─────────────────────────────────────────────── */
export function drawHeader(doc, opts) {
  const { agency = {}, date, lang = 'en', qrDataUrl } = opts;
  const isAR = lang === 'ar';
  const L = LABELS[lang];
  const headerH = 100;

  // Navy header bar
  doc.save();
  doc.rect(0, 0, PAGE.width, headerH).fill(COLORS.navy);
  doc.restore();

  // QR code
  const qrSize = 48;
  if (qrDataUrl) {
    const qrX = isAR ? PAGE.marginL : PAGE.width - PAGE.marginR - qrSize;
    const qrY = 6;

    doc.save();
    doc.roundedRect(qrX - 3, qrY - 3, qrSize + 6, qrSize + 6, 4).fill(COLORS.white);
    doc.restore();

    const buf = Buffer.from(qrDataUrl.split(',')[1], 'base64');
    doc.image(buf, qrX, qrY, { width: qrSize, height: qrSize });
  }

  // Logo mark
  const logoSize = 28;
  if (isAR) {
    drawLogoMark(doc, PAGE.marginL + 4, 62, logoSize);
  } else {
    drawLogoMark(doc, PAGE.width - PAGE.marginR - logoSize - 4, 62, logoSize);
  }

  // Agency name
  useFont(doc, 'bold', lang);
  doc.fontSize(18).fillColor(COLORS.white);
  if (isAR) {
    doc.text(agency.name || '', PAGE.width - PAGE.marginR, 14, {
      align: 'right',
      width: CONTENT_W - 60,
    });
  } else {
    doc.text(agency.name || '', PAGE.marginL, 14, {
      align: 'left',
      width: CONTENT_W - 60,
    });
  }

  // Contact info
  useFont(doc, 'normal', lang);
  doc.fontSize(8.5).fillColor('#cccccc');
  const contactParts = [
    agency.address,
    [agency.phone, agency.email, agency.website].filter(Boolean).join('  •  '),
  ].filter(Boolean);
  let cy = 36;
  for (const line of contactParts) {
    if (isAR) {
      doc.text(line, PAGE.width - PAGE.marginR, cy, {
        align: 'right',
        width: CONTENT_W - 60,
      });
    } else {
      doc.text(line, PAGE.marginL, cy, {
        align: 'left',
        width: CONTENT_W - 60,
      });
    }
    cy += 11;
  }

  // Report title
  useFont(doc, 'bold', lang);
  doc.fontSize(14).fillColor(COLORS.white);
  const titleY = 68;
  if (isAR) {
    doc.text(L.report, PAGE.width - PAGE.marginR, titleY, {
      align: 'right',
      width: CONTENT_W - 60,
    });
  } else {
    doc.text(L.report, PAGE.marginL, titleY, {
      align: 'left',
      width: CONTENT_W - 60,
    });
  }

  // Travel & Tourism tagline
  useFont(doc, 'normal', lang);
  doc.fontSize(7).fillColor('#cccccc');
  if (isAR) {
    doc.text(L.travelTourism, PAGE.width - PAGE.marginR, titleY + 18, {
      align: 'right',
      width: CONTENT_W - 60,
    });
  } else {
    doc.text(L.travelTourism, PAGE.marginL, titleY + 18, {
      align: 'left',
      width: CONTENT_W - 60,
    });
  }

  // Date
  useFont(doc, 'normal', lang);
  doc.fontSize(9).fillColor('#cccccc');
  const dateStr = `${L.date}: ${formatDate(date, lang)}`;
  if (isAR) {
    doc.text(dateStr, PAGE.marginL, titleY + 2, {
      align: 'left',
      width: CONTENT_W - 60,
    });
  } else {
    doc.text(dateStr, PAGE.width - PAGE.marginR, titleY + 2, {
      align: 'right',
      width: CONTENT_W - 60,
    });
  }

  return headerH + 12;
}

/* ── Info bar ───────────────────────────────────────────────────── */
export function drawInfoBar(doc, opts) {
  const {
    reportNo,
    clientName,
    clientAddress,
    period,
    periodDetails,
    lang = 'en',
    startY,
  } = opts;
  const isAR = lang === 'ar';
  const L = LABELS[lang];

  const barX = PAGE.marginL;
  const barY = startY != null ? startY + 18 : 130;
  const barH = 55;
  const barW = CONTENT_W;

  // Light gray rounded background
  doc.save();
  doc.fill(COLORS.lightGray);
  doc.roundedRect(barX, barY, barW, barH, 4);
  doc.fill();
  doc.restore();

  const textY = barY + 8;

  if (isAR) {
    // Report number — right side
    doc.save();
    doc.font('Helvetica').fontSize(7).fillColor(COLORS.textGray);
    doc.text(L.reportNo, barX + barW - 12, textY, {
      width: 160,
      align: 'right',
      lineBreak: false,
    });
    doc.font('Arabic-Bold').fontSize(11).fillColor(COLORS.textDark);
    doc.text(reportNo || '—', barX + barW - 12, textY + 13, {
      width: 160,
      align: 'right',
      lineBreak: false,
    });
    doc.restore();

    // Divider — mirrored
    const dividerX = barX + barW - 200;
    doc.save();
    doc.strokeColor(COLORS.blue);
    doc.lineWidth(1.2);
    doc.moveTo(dividerX, barY + 8);
    doc.lineTo(dividerX, barY + barH - 8);
    doc.stroke();
    doc.restore();

    // Period — right of divider
    const periodX = dividerX + 14;
    doc.save();
    doc.font('Arabic').fontSize(7).fillColor(COLORS.textGray);
    doc.text(L.period + ':', periodX, textY, {
      width: 130,
      lineBreak: false,
    });
    doc.font('Arabic-Bold').fontSize(10).fillColor(COLORS.textDark);
    doc.text(period || periodDetails || '—', periodX, textY + 13, {
      width: 130,
      lineBreak: false,
    });
    doc.restore();

    // For — left of divider
    const forX = barX + 12;
    doc.save();
    doc.font('Arabic').fontSize(7).fillColor(COLORS.textGray);
    doc.text(L.for + ':', forX, textY, {
      width: dividerX - barX - 26,
      lineBreak: false,
    });
    doc.font('Arabic-Bold').fontSize(10).fillColor(COLORS.textDark);
    doc.text(clientName || '—', forX, textY + 13, {
      width: dividerX - barX - 26,
      lineBreak: false,
    });
    if (clientAddress) {
      doc.font('Arabic').fontSize(7).fillColor(COLORS.textGray);
      doc.text(clientAddress, forX, textY + 27, {
        width: dividerX - barX - 26,
        lineBreak: false,
      });
    }
    doc.restore();
  } else {
    // Report number — left side
    doc.save();
    doc.font('Helvetica').fontSize(7).fillColor(COLORS.textGray);
    doc.text(L.reportNo, barX + 12, textY, {
      width: 100,
      lineBreak: false,
    });
    doc.font('Helvetica-Bold').fontSize(11).fillColor(COLORS.textDark);
    doc.text(reportNo || '—', barX + 12, textY + 13, {
      width: 160,
      lineBreak: false,
    });
    doc.restore();

    // Divider
    const dividerX = barX + 200;
    doc.save();
    doc.strokeColor(COLORS.blue);
    doc.lineWidth(1.2);
    doc.moveTo(dividerX, barY + 8);
    doc.lineTo(dividerX, barY + barH - 8);
    doc.stroke();
    doc.restore();

    // For — left of right section
    const colLeftX = dividerX + 14;
    doc.save();
    doc.font('Helvetica').fontSize(7).fillColor(COLORS.textGray);
    doc.text(L.for + ':', colLeftX, textY, {
      width: 130,
      lineBreak: false,
    });
    doc.font('Helvetica-Bold').fontSize(10).fillColor(COLORS.textDark);
    doc.text(clientName || '—', colLeftX, textY + 13, {
      width: 130,
      lineBreak: false,
    });
    if (clientAddress) {
      doc.font('Helvetica').fontSize(7).fillColor(COLORS.textGray);
      doc.text(clientAddress, colLeftX, textY + 27, {
        width: 130,
        lineBreak: false,
      });
    }
    doc.restore();

    // Period — right side
    const colRightX = barX + 340;
    doc.save();
    doc.font('Helvetica').fontSize(7).fillColor(COLORS.textGray);
    doc.text(L.period + ':', colRightX, textY, {
      width: 140,
      lineBreak: false,
    });
    doc.font('Helvetica-Bold').fontSize(10).fillColor(COLORS.textDark);
    doc.text(period || '—', colRightX, textY + 13, {
      width: 140,
      lineBreak: false,
    });
    if (periodDetails) {
      doc.font('Helvetica').fontSize(7).fillColor(COLORS.textGray);
      doc.text(periodDetails, colRightX, textY + 27, {
        width: 140,
        lineBreak: false,
      });
    }
    doc.restore();
  }

  return barY + barH + 12;
}
