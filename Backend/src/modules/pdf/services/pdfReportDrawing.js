import QRCode from 'qrcode';
import { COLORS, PAGE } from './pdfReportTheme.js';

/* ── Decorative triangle graphic (bottom-right) ─────────────────── */
export function drawTriangleAccent(doc) {
  const bx = PAGE.width;
  const by = PAGE.height;

  doc.save();
  doc.fill('#8a8aa0');
  doc.moveTo(bx - 20, by - 220);
  doc.lineTo(bx - 260, by + 5);
  doc.lineTo(bx + 5, by + 5);
  doc.closePath();
  doc.fill();
  doc.restore();

  doc.save();
  doc.fill('#94c4f5');
  doc.moveTo(bx - 10, by - 170);
  doc.lineTo(bx - 190, by + 2);
  doc.lineTo(bx + 2, by + 2);
  doc.closePath();
  doc.fill();
  doc.restore();

  doc.save();
  doc.fill('#d8d8dc');
  doc.moveTo(bx - 5, by - 120);
  doc.lineTo(bx - 120, by);
  doc.lineTo(bx, by);
  doc.closePath();
  doc.fill();
  doc.restore();
}

/* ── Draw geometric logo mark (play-button / triangle) ──────────── */
export function drawLogoMark(doc, x, y, size) {
  doc.save();
  doc.fill(COLORS.blue);
  doc.moveTo(x, y);
  doc.lineTo(x + size, y + size / 2);
  doc.lineTo(x, y + size);
  doc.closePath();
  doc.fill();
  doc.restore();
}

/* ── QR code generator ──────────────────────────────────────────── */
export async function generateQRDataUrl(text) {
  try {
    return await QRCode.toDataURL(text || 'N/A', {
      color: { dark: COLORS.navy, light: COLORS.white },
      width: 200,
      margin: 1,
    });
  } catch {
    return null;
  }
}
