import { Router } from 'express';
import { requireAuth } from '../../../http/middleware/auth.js';
import { validateParams, validateQuery } from '../../../http/middleware/validation.js';
import asyncHandler from '../../../utils/asyncHandler.js';
import { getHotelStats } from '../controllers/hotelStatsController.js';
import {
  statsQuerySchema,
  hotelIdParamsSchema,
} from '../validators/hotelStatsValidators.js';

/**
 * Hotel booking-statistics routes, mounted at /api/hotels.
 *
 *   GET /api/hotels/:id/stats      -> stats for one hotel
 *
 * All routes require a valid JWT. Registered before the generic CRUD router so
 * the `:id/stats` segment never falls through to `:id`.
 */

const router = Router();
router.use(requireAuth());

/** GET /api/hotels/:id/stats — one hotel's booking statistics. */
router.get(
  '/:id/stats',
  validateParams(hotelIdParamsSchema),
  validateQuery(statsQuerySchema),
  asyncHandler(getHotelStats),
);

export { router as hotelStatsRouter };
export default router;
