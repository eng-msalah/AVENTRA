import { COLORS, PAGE, CONTENT_W, useFont } from './pdfReportTheme.js';

/* ── Table ──────────────────────────────────────────────────────── */
export function drawTable(doc, opts) {
  const { headers = [], rows = [], alignEndColumns = [], lang = 'en', startY } = opts;
  if (!headers.length) return startY || 205;

  const isAR = lang === 'ar';
  const tableX = PAGE.marginL;
  const tableW = CONTENT_W;
  const rowH = 22;
  const headerH = 28;
  const padX = 8;
  const padY = 7;
  const colCount = headers.length;

  const colWidths = [];
  const defaultW = tableW / colCount;
  for (let i = 0; i < colCount; i++) {
    colWidths.push(defaultW);
  }

  let y = startY || 205;

  // Header row — navy background
  doc.save();
  doc.fill(COLORS.navy);
  doc.rect(tableX, y, tableW, headerH);
  doc.fill();
  doc.restore();

  let cx = tableX;
  for (let i = 0; i < colCount; i++) {
    let align = isAR ? 'right' : 'left';
    if (alignEndColumns && alignEndColumns.includes(i)) {
      align = isAR ? 'left' : 'right';
    }
    useFont(doc, 'bold', lang);
    doc.fontSize(8).fillColor(COLORS.white);
    doc.text(headers[i] || '', cx + padX, y + padY + 1, {
      width: colWidths[i] - padX * 2,
      align,
      lineBreak: false,
    });
    cx += colWidths[i];
  }

  y += headerH;

  // Blue accent line below header
  doc.save();
  doc.strokeColor(COLORS.blue);
  doc.lineWidth(1.5);
  doc.moveTo(tableX, y + 1);
  doc.lineTo(tableX + tableW, y + 1);
  doc.stroke();
  doc.restore();

  // Data rows — zebra-striped
  for (let r = 0; r < rows.length; r++) {
    if (r % 2 === 0) {
      doc.save();
      doc.fill(COLORS.zebraRow);
      doc.rect(tableX, y, tableW, rowH);
      doc.fill();
      doc.restore();
    }

    cx = tableX;
    for (let c = 0; c < colCount; c++) {
      let align = isAR ? 'right' : 'left';
      if (alignEndColumns && alignEndColumns.includes(c)) {
        align = isAR ? 'left' : 'right';
      }
      useFont(doc, 'normal', lang);
      doc.fontSize(8).fillColor(COLORS.textDark);
      doc.text(rows[r][c] || '—', cx + padX, y + padY + 1, {
        width: colWidths[c] - padX * 2,
        align,
        lineBreak: false,
      });
      cx += colWidths[c];
    }

    y += rowH;
  }

  return y + 10;
}

/* ── Totals section ─────────────────────────────────────────────── */
export function drawTotals(doc, opts) {
  const { rows = [], lang = 'en', startY } = opts;
  if (!rows.length) return startY;

  const isAR = lang === 'ar';
  const totalW = 220;
  const startX = isAR ? PAGE.marginL : PAGE.width - PAGE.marginR - totalW;
  const rowH = 20;
  let y = startY;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const isGrand = i === rows.length - 1;

    if (isGrand) {
      // Grand total box — navy background, white text
      doc.save();
      doc.fill(COLORS.navy);
      doc.roundedRect(startX - 10, y - 3, totalW + 20, rowH + 6, 3);
      doc.fill();
      doc.restore();

      useFont(doc, 'bold', lang);
      doc.fontSize(11).fillColor(COLORS.white);
      doc.text(row.label || '', startX, y + 2, {
        width: totalW * 0.55,
        align: isAR ? 'right' : 'left',
        lineBreak: false,
      });
      doc.text(row.value || '', startX + totalW * 0.45, y + 2, {
        width: totalW * 0.55,
        align: isAR ? 'left' : 'right',
        lineBreak: false,
      });

      y += rowH + 10;
    } else {
      let color = COLORS.textDark;
      if (row.tone === 'paid' || row.tone === 'green') color = COLORS.green;
      else if (row.tone === 'unpaid' || row.tone === 'red') color = COLORS.red;
      else if (row.tone === 'base') color = COLORS.textGray;

      useFont(doc, 'normal', lang);
      doc.fontSize(9).fillColor(color);
      doc.text(row.label || '', startX, y + 2, {
        width: totalW * 0.55,
        align: isAR ? 'right' : 'left',
        lineBreak: false,
      });

      useFont(doc, 'bold', lang);
      doc.fontSize(9).fillColor(color);
      doc.text(row.value || '', startX + totalW * 0.45, y + 2, {
        width: totalW * 0.55,
        align: isAR ? 'left' : 'right',
        lineBreak: false,
      });

      y += rowH;
    }
  }

  return y + 8;
}
