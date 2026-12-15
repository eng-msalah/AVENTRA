import { z } from 'zod';

const resolveSchema = z.record(z.string(), z.record(z.string(), z.string())).optional();

export const stateSnapshotQuerySchema = z.object({
  slices: z.string().max(1000).optional(),
  limit: z.string().regex(/^\d*$/, 'Invalid limit').optional(),
  skip: z.string().regex(/^\d*$/, 'Invalid skip').optional(),
  cursor: z.string().regex(/^[0-9a-f]{24}$/i, 'Invalid cursor').optional(),
  all: z.enum(['true', 'false', '1', '0']).optional(),
}).passthrough();

export const syncStateBodySchema = z.object({
  data: z.record(z.string(), z.unknown()).refine((value) => !Array.isArray(value), 'Missing data payload'),
  lastSeenServerAt: z.string().optional(),
  force: z.boolean().optional(),
  perRecord: z.boolean().optional(),
  resolve: resolveSchema,
}).passthrough();
