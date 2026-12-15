import { z } from 'zod';
import { schemas } from '../../../http/middleware/validation.js';

export const statsQuerySchema = z.object({
  range: z.enum(['monthly', 'weekly', 'daily', 'yearly']).default('monthly'),
});

export const employeeIdParamsSchema = z.object({ id: schemas.mongoId });
