import { Router } from 'express';
import { requireAuth } from '../../../http/middleware/auth.js';
import { validate } from '../../../http/middleware/validation.js';
import { passportPhotoBodySchema } from '../validators/uploadValidators.js';
import { uploadPassportPhoto } from '../controllers/uploadController.js';

/**
 * Client/passport photo upload.
 *
 * The request body (base64 dataUrl + filename) is handled by
 * controllers/uploadController.js, which delegates decoding and storage to
 * services/uploadService.js. This router only declares the endpoint.
 *
 * Legacy auth mode (HTTP 200 + authRequired) to match the existing transport.
 */

const router = Router();

router.post(
  '/passport-photo',
  requireAuth({ legacy: true }),
  validate(passportPhotoBodySchema),
  uploadPassportPhoto,
);

export { router as uploadRouter };
export default router;
