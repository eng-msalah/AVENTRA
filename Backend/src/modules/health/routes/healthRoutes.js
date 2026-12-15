import { Router } from 'express';
import { liveness, readiness } from '../controllers/healthController.js';

const router = Router();

router.get('/health', liveness);
router.get('/health/ready', readiness);

export { router as healthRouter };
export default router;
