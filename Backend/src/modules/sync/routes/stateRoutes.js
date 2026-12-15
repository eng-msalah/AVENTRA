import { Router } from 'express';
import { requireAuth } from '../../../http/middleware/auth.js';
import { getState, syncStateSnapshot } from '../controllers/stateController.js';
import { validate, validateQuery } from '../../../http/middleware/validation.js';
import { stateSnapshotQuerySchema, syncStateBodySchema } from '../validators/stateValidators.js';

const router = Router();
router.get('/', requireAuth({ legacy: true }), validateQuery(stateSnapshotQuerySchema), getState);
router.post('/', requireAuth({ legacy: true }), validate(syncStateBodySchema), syncStateSnapshot);

export { router as stateRouter };
export default router;
