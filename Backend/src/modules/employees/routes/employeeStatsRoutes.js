import { Router } from 'express';
import { requireAuth } from '../../../http/middleware/auth.js';
import { validateParams, validateQuery } from '../../../http/middleware/validation.js';
import asyncHandler from '../../../utils/asyncHandler.js';
import { getMyStats, getEmployeeStats } from '../controllers/employeeStatsController.js';
import {
  statsQuerySchema,
  employeeIdParamsSchema,
} from '../validators/employeeStatsValidators.js';

/**
 * Employee booking-statistics routes, mounted at /api/employees.
 *
 *   GET /api/employees/me/stats      -> own stats (any authenticated user)
 *   GET /api/employees/:id/stats     -> stats for one employee (admin or
 *                                        the account's owner)
 *
 * Login accounts ARE Employee records, so the signed-in user's account id is
 * their employee id — `/me` is a direct lookup, not a `userId` link.
 *
 * All routes require a valid JWT. Registered before the generic CRUD router so
 * the literal `me` segment never falls through to `:id`.
 */

const router = Router();
router.use(requireAuth());

/** GET /api/employees/me/stats — the signed-in user's own stats. */
router.get('/me/stats', validateQuery(statsQuerySchema), asyncHandler(getMyStats));

/** GET /api/employees/:id/stats — one employee's stats (admin or owner). */
router.get(
  '/:id/stats',
  validateParams(employeeIdParamsSchema),
  validateQuery(statsQuerySchema),
  asyncHandler(getEmployeeStats),
);

export { router as employeeStatsRouter };
export default router;
