import path from 'node:path';
import PDFDocument from 'pdfkit';
import {
  companyUploadDir,
  decodeImageDataUrl,
  sanitizeName,
  writeCompanyFile,
} from './fileStorage.js';

export { uploadDir, companyUploadDir, newHexId, sanitizeName, uploadPath } from './fileStorage.js';

/**
 * Upload storage operations — hotel photos, rate sheets and passport photos.
 *
 * Extracted from `modules/files/routes/photoRoutes.js`. Owns the upload directory layout, the
 * base64 decoding, the file-system writes and the rate-sheet PDF assembly so
 * route handlers only perform transport and response shaping. Behaviour is
 * unchanged from the original inline implementation.
 *
 * Client/passport photos use the same per-company transport via
 * `modules/files/controllers/uploadController.js`.
 */

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const MAX_PDF_BYTES = 8 * 1024 * 1024;
export const MAX_IMAGES_PER_SHEET = 8;

/**
 * Builds a single A4 PDF where each image gets its own page (landscape for
 * wider-than-tall images so rate sheet scans/photos keep their aspect ratio).
 * Images are centered with a fixed margin and fit within the printable area.
 */
export function buildMergedPdfBuffer(items) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ autoFirstPage: false });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const MARGIN = 28;

    for (const item of items) {
      // Note: pdfkit's addPage does NOT inherit the document's default size, so
      // 'A4' must be passed on every page. Actual dims are then read back from
      // doc.page so the image is fitted/centered against the real page box.
      const landscape = item.width > item.height;
      doc.addPage({ size: 'A4', layout: landscape ? 'landscape' : 'portrait' });
      const contentW = doc.page.width - MARGIN * 2;
      const contentH = doc.page.height - MARGIN * 2;
      const scale = Math.min(contentW / item.width, contentH / item.height);
      const w = item.width * scale;
      const h = item.height * scale;
      const x = MARGIN + (contentW - w) / 2;
      const y = MARGIN + (contentH - h) / 2;
      doc.image(item.buffer, x, y, { width: w, height: h });
    }

    doc.end();
  });
}

export class UploadService {
  /**
   * Writes a hotel photo (base64 image dataUrl) under
   * uploads/c/<companyId>/hotel-photos and returns its public URL.
   * Throws an Error with a caller-facing message on invalid input.
   */
  static saveHotelPhoto(req, dataUrl, rawFilename) {
    if (!companyUploadDir(req)) {
      throw new Error('Company context required');
    }
    const { buffer } = decodeImageDataUrl(dataUrl, {
      maxBytes: MAX_IMAGE_BYTES,
      tooLargeMessage: 'Image too large (max 8 MB)',
    });
    const ext = path.extname(sanitizeName(rawFilename)) || '.jpg';
    return writeCompanyFile(req, 'hotel-photos', buffer, ext);
  }

  /**
   * Writes a client/passport photo (base64 image dataUrl) under
   * uploads/c/<companyId>/passport-photos and returns its public URL.
   * Throws an Error with a caller-facing message on invalid input.
   */
  static savePassportPhoto(req, dataUrl, rawFilename) {
    if (!companyUploadDir(req)) {
      throw new Error('Company context required');
    }
    const { buffer } = decodeImageDataUrl(dataUrl, {
      maxBytes: MAX_IMAGE_BYTES,
      tooLargeMessage: 'Image too large (max 8 MB)',
    });
    const ext = path.extname(sanitizeName(rawFilename)) || '.jpg';
    return writeCompanyFile(req, 'passport-photos', buffer, ext);
  }

  /**
   * Merges several uploaded rate sheet images into a single PDF, stores it
   * under uploads/c/<companyId>/hotel-rate-sheets and returns its public URL.
   * Throws an Error with a caller-facing message on invalid input.
   */
  static async mergeRateSheetImages(req, images) {
    if (!companyUploadDir(req)) {
      throw new Error('Company context required');
    }

    const list = Array.isArray(images) ? images : [];
    if (list.length === 0) {
      throw new Error('No images provided');
    }
    if (list.length > MAX_IMAGES_PER_SHEET) {
      throw new Error(`Too many images (max ${MAX_IMAGES_PER_SHEET})`);
    }

    const items = [];
    for (const img of list) {
      if (!img || typeof img.dataUrl !== 'string') {
        throw new Error('Invalid dataUrl (expected a base64 image)');
      }
      const match = /^data:image\/(jpeg|png);base64,(.+)$/.exec(img.dataUrl);
      if (!match) {
        throw new Error('Invalid dataUrl (expected a base64 image)');
      }
      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.length === 0) throw new Error('Empty image data');
      if (buffer.length > MAX_IMAGE_BYTES) {
        throw new Error('Image too large (max 8 MB)');
      }
      const width = Math.max(1, Number(img.width) || 1);
      const height = Math.max(1, Number(img.height) || 1);
      items.push({ buffer, width, height });
    }

    const pdf = await buildMergedPdfBuffer(items);
    return writeCompanyFile(req, 'hotel-rate-sheets', pdf, '.pdf');
  }

  /**
   * Writes a rate sheet PDF (base64 dataUrl) under
   * uploads/c/<companyId>/hotel-rate-sheets and returns its public URL.
   * Throws an Error with a caller-facing message on invalid input.
   */
  static saveRateSheetPdf(req, dataUrl) {
    if (!companyUploadDir(req)) {
      throw new Error('Company context required');
    }
    const value = typeof dataUrl === 'string' ? dataUrl : '';
    if (!value) {
      throw new Error('Missing dataUrl');
    }
    const match = /^data:application\/pdf;base64,(.+)$/.exec(value);
    if (!match) {
      throw new Error('Invalid dataUrl (expected a base64 PDF)');
    }

    const buffer = Buffer.from(match[1], 'base64');
    if (buffer.length === 0) throw new Error('Empty PDF data');
    if (buffer.length > MAX_PDF_BYTES) {
      throw new Error('PDF too large (max 8 MB)');
    }
    if (buffer.subarray(0, 4).toString('ascii') !== '%PDF') {
      throw new Error('Not a valid PDF file');
    }

    return writeCompanyFile(req, 'hotel-rate-sheets', buffer, '.pdf');
  }
}

export default UploadService;
