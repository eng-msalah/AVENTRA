import UploadService from '../services/uploadService.js';
import { sendSuccess, sendError } from '../../../http/responses.js';

function uploadFailure(res, err) {
  // Legacy upload transport answers 200 even on failure; clients branch on
  // the `ok` flag rather than the HTTP status.
  sendError(res, 200, err instanceof Error ? err.message : 'Upload failed', {
    code: 'UPLOAD_FAILED',
  });
}

/** Writes a hotel photo data URL and returns its public URL. */
export function saveHotelPhoto(req, res) {
  try {
    const { id, url } = UploadService.saveHotelPhoto(req, req.body?.dataUrl, req.body?.filename);
    sendSuccess(res, { id, url });
  } catch (err) {
    uploadFailure(res, err);
  }
}

/** Lays several rate sheet images out into a single PDF and returns its URL. */
export async function mergeRateSheetImages(req, res) {
  try {
    const { id, url } = await UploadService.mergeRateSheetImages(req, req.body?.images);
    sendSuccess(res, { id, url });
  } catch (err) {
    uploadFailure(res, err);
  }
}

/** Writes a hotel rate sheet PDF data URL and returns its public URL. */
export function saveRateSheetPdf(req, res) {
  try {
    const { id, url } = UploadService.saveRateSheetPdf(req, req.body?.dataUrl);
    sendSuccess(res, { id, url });
  } catch (err) {
    uploadFailure(res, err);
  }
}
