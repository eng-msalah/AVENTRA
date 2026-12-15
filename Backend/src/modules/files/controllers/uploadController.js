import UploadService from '../services/uploadService.js';
import { sendSuccess, sendError } from '../../../http/responses.js';

/**
 * Client/passport photo upload.
 *
 * Same transport as hotel photos: the browser downscales/compresses the image
 * and sends it as a base64 `dataUrl`. The service writes it under
 * `uploads/c/<companyId>/passport-photos/` and returns a public URL persisted
 * on the Booking document.
 *
 * Legacy auth mode (HTTP 200 + authRequired) to match the existing transport.
 */
export function uploadPassportPhoto(req, res) {
  try {
    const { id, url } = UploadService.savePassportPhoto(
      req,
      req.body?.dataUrl,
      req.body?.filename,
    );
    sendSuccess(res, { id, url });
  } catch (err) {
    // Legacy upload transport answers 200 even on failure; clients branch on
    // the `ok` flag rather than the HTTP status.
    sendError(res, 200, err instanceof Error ? err.message : 'Upload failed', {
      code: 'UPLOAD_FAILED',
    });
  }
}
