import { Router } from 'express';
import { requireAuth } from '../../../http/middleware/auth.js';
import { validate } from '../../../http/middleware/validation.js';
import { uploadDir } from '../services/uploadService.js';
import {
  saveHotelPhoto,
  mergeRateSheetImages,
  saveRateSheetPdf,
} from '../controllers/photoController.js';
import {
  hotelPhotoBodySchema,
  mergeRateSheetImagesBodySchema,
  rateSheetPdfBodySchema,
} from '../validators/uploadValidators.js';

/**
 * Hotel photo and rate sheet upload.
 *
 * The frontend already downscales/compresses the image (1600px JPEG) and sends
 * it as a base64 `dataUrl` (see src/features/hotels/hotelPhotos.ts). The
 * controller writes it to the uploads directory and returns a public URL served
 * back via express.static.
 *
 * Legacy auth mode (HTTP 200 + authRequired) to match the existing transport.
 *
 * Directory layout, decoding and file-system writes live in
 * services/uploadService.js. `uploadDir` is re-exported because the app
 * composition root mounts it as express.static.
 */

const router = Router();

router.post('/photos', requireAuth({ legacy: true }), validate(hotelPhotoBodySchema), saveHotelPhoto);

router.post(
  '/rate-sheets/merge-images',
  requireAuth({ legacy: true }),
  validate(mergeRateSheetImagesBodySchema),
  mergeRateSheetImages,
);

router.post('/rate-sheets', requireAuth({ legacy: true }), validate(rateSheetPdfBodySchema), saveRateSheetPdf);

export { router as photoRouter, uploadDir };
export default router;
