import { Router } from 'express';
import { requireAuth } from '../../../http/middleware/auth.js';
import { listNotifications, unreadCount, markAllRead, markRead, clearPast, deleteNotification } from '../controllers/notificationController.js';
import { validateParams, validateQuery } from '../../../http/middleware/validation.js';
import { notificationListQuerySchema, notificationIdParamsSchema } from '../validators/notificationValidators.js';

const router = Router();
router.use(requireAuth());
router.get('/', validateQuery(notificationListQuerySchema), listNotifications);
router.get('/unread-count', unreadCount);
router.patch('/mark-all-read', markAllRead);
router.patch('/:id/read', validateParams(notificationIdParamsSchema), markRead);
router.delete('/clear-past', clearPast);
router.delete('/:id', validateParams(notificationIdParamsSchema), deleteNotification);

export { router as notificationRouter };
export default router;
