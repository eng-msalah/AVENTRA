import { z } from 'zod';
import { schemas } from '../../../http/middleware/validation.js';

export const notificationListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional().default(50),
  unreadOnly: z.enum(['true', 'false']).optional().default('false'),
});

export const notificationIdParamsSchema = z.object({
  id: schemas.mongoId,
});
