import { z } from 'zod';
import { ValidationError } from '../../errors/AppError.js';

/**
 * Zod 4 exposes failures as `issues` (the v3 `errors` alias was removed). Keep
 * both so this mapping cannot silently degrade into a 500 on a validation error.
 */
function zodErrorDetails(err) {
  const issues = Array.isArray(err?.issues) ? err.issues : Array.isArray(err?.errors) ? err.errors : [];
  return issues.map((e) => ({
    field: Array.isArray(e.path) ? e.path.join('.') : String(e.path ?? ''),
    message: e.message,
    code: e.code,
  }));
}

/**
 * Express 5 exposes `req.query` as a prototype getter with no setter, so a plain
 * assignment throws. Define an own property instead; this works for every
 * request property and keeps the parsed value visible to downstream handlers.
 */
function setRequestValue(req, key, value) {
  Object.defineProperty(req, key, {
    value,
    writable: true,
    configurable: true,
    enumerable: true,
  });
}

/**
 * Middleware factory for validating request body against a Zod schema.
 * Use: app.post('/route', validate(mySchema), handler)
 */
export function validate(schema) {
  return async (req, res, next) => {
    try {
      // Parse and transform the request body
      const validated = await schema.parseAsync(req.body);
      setRequestValue(req, 'body', validated);
      next();
    } catch (err) {
      if (err instanceof z.ZodError) {
        return next(new ValidationError('Validation failed', zodErrorDetails(err)));
      }
      return next(err);
    }
  };
}

/**
 * Middleware factory for validating query parameters.
 * Use: app.get('/route', validateQuery(mySchema), handler)
 */
export function validateQuery(schema) {
  return async (req, res, next) => {
    try {
      const validated = await schema.parseAsync(req.query);
      setRequestValue(req, 'query', validated);
      next();
    } catch (err) {
      if (err instanceof z.ZodError) {
        return next(new ValidationError('Invalid query parameters', zodErrorDetails(err)));
      }
      return next(err);
    }
  };
}

/**
 * Middleware factory for validating params.
 * Use: app.get('/route/:id', validateParams(mySchema), handler)
 */
export function validateParams(schema) {
  return async (req, res, next) => {
    try {
      const validated = await schema.parseAsync(req.params);
      setRequestValue(req, 'params', validated);
      next();
    } catch (err) {
      if (err instanceof z.ZodError) {
        return next(new ValidationError('Invalid URL parameters', zodErrorDetails(err)));
      }
      return next(err);
    }
  };
}

/**
 * Pre-defined Zod schemas for common validation patterns.
 */
export const schemas = {
  // IDs
  mongoId: z.string().regex(/^[0-9a-f]{24}$/i, 'Invalid MongoDB ID'),

  // Authentication
  email: z.string().email('Invalid email format').max(255, 'Email too long'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password too long'),

  // User/Person info
  name: z.string().min(1, 'Name required').max(255, 'Name too long'),
  phone: z.string().max(20, 'Phone number too long').optional(),
  url: z.string().url('Invalid URL').max(2048, 'URL too long').optional(),

  // Pagination
  pageNumber: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),

  // Common
  id: z.string().regex(/^[0-9a-f]{24}$/i, 'Invalid ID format'),
  ids: z
    .string()
    .transform((val) => val.split(',').map((v) => v.trim()).filter(Boolean))
    .refine((ids) => ids.every((id) => /^[0-9a-f]{24}$/i.test(id)), 'Invalid ID in list'),
};

export default {
  validate,
  validateQuery,
  validateParams,
  schemas,
};
