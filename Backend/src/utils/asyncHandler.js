/**
 * Wrapper for Express route handlers to catch async errors.
 * Eliminates the need for try-catch in every route handler.
 * 
 * Usage:
 * router.get('/path', asyncHandler(async (req, res) => {
 *   const data = await db.find();
 *   res.json({ ok: true, data });
 * }));
 */
export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export default asyncHandler;
