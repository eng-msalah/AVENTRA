import { Router } from 'express';
import { requireAuth, requireRole } from '../../../http/middleware/auth.js';
import { uploadLogo, removeLogo } from '../controllers/companyLogoController.js';
import { validate } from '../../../http/middleware/validation.js';
import { companyLogoBodySchema } from '../validators/companyLogoValidators.js';

const router = Router();
router.use(requireAuth());
router.use(requireRole('admin'));
router.post('/logo', validate(companyLogoBodySchema), uploadLogo);
router.delete('/logo', removeLogo);

export { router as companyRouter };
export default router;
