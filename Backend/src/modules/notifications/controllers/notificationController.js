import { logger } from '../../../utils/logger.js';
import NotificationService from '../services/notificationService.js';
import { pushUnreadCount, pushUnreadCountToAdmins } from '../../../realtime/ws.js';
import { sendSuccess, sendError } from '../../../http/responses.js';

function notificationContext(req) {
  return { userId: req.auth.uid, role: req.auth.role || 'staff', companyId: req.auth?.companyId };
}

async function refreshUnread(context, isAdmin) {
  const unreadCount = await NotificationService.countOwnUnread(context.userId);
  pushUnreadCount(context.userId, unreadCount);
  if (isAdmin) await pushUnreadCountToAdmins(context.companyId);
}

export async function listNotifications(req, res) {
  try {
    const context = notificationContext(req);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 200);
    const result = await NotificationService.listNotifications({ ...context, limit, unreadOnly: req.query.unreadOnly === 'true' });
    logger.info(`[notifications] GET userId=${context.userId}, role=${context.role}, found=${result.notifications.length}, unread=${result.unreadCount}, totalInDb=${result.totalInDb}`);
    sendSuccess(res, { notifications: result.notifications, unreadCount: result.unreadCount });
  } catch (err) {
    logger.error({ err }, '[notifications] GET error');
    sendError(res, 500, 'Failed to fetch notifications');
  }
}

export async function unreadCount(req, res) {
  try {
    const context = notificationContext(req);
    const count = await NotificationService.countUnread(context);
    sendSuccess(res, { unreadCount: count });
  } catch (err) {
    logger.error({ err }, '[notifications] unread-count error');
    sendError(res, 500, 'Failed to count notifications');
  }
}

export async function markAllRead(req, res) {
  try {
    const context = notificationContext(req);
    await NotificationService.markAllRead(context);
    pushUnreadCount(context.userId, 0);
    if (context.role === 'admin') await pushUnreadCountToAdmins(context.companyId);
    sendSuccess(res);
  } catch (err) {
    logger.error({ err }, '[notifications] PATCH mark-all-read error');
    sendError(res, 500, 'Failed to mark all as read');
  }
}

export async function markRead(req, res) {
  try {
    const context = notificationContext(req);
    const { invalid, notification } = await NotificationService.markOneRead({ id: req.params.id, ...context });
    if (invalid) return sendError(res, 400, 'Invalid notification id');
    if (!notification) return sendError(res, 404, 'Notification not found');
    await refreshUnread(context, context.role === 'admin');
    sendSuccess(res, { notification });
  } catch (err) {
    logger.error({ err }, '[notifications] PATCH read error');
    sendError(res, 500, 'Failed to update notification');
  }
}

export async function clearPast(req, res) {
  try {
    const context = notificationContext(req);
    const { deletedCount } = await NotificationService.clearPast(context);
    logger.info(`[notifications] Cleared ${deletedCount} past notification(s) (userId=${context.userId}, role=${context.role})`);
    await refreshUnread(context, context.role === 'admin');
    sendSuccess(res, { deletedCount });
  } catch (err) {
    logger.error({ err }, '[notifications] DELETE clear-past error');
    sendError(res, 500, 'Failed to clear past notifications');
  }
}

export async function deleteNotification(req, res) {
  try {
    const context = notificationContext(req);
    const { invalid, notif } = await NotificationService.deleteOne({ id: req.params.id, ...context });
    if (invalid) return sendError(res, 400, 'Invalid notification id');
    if (!notif) return sendError(res, 404, 'Notification not found');
    logger.info(`[notifications] Deleted notification ${req.params.id} (checkIn=${notif.checkIn || 'n/a'})`);
    await refreshUnread(context, context.role === 'admin');
    sendSuccess(res);
  } catch (err) {
    logger.error({ err }, '[notifications] DELETE error');
    sendError(res, 500, 'Failed to delete notification');
  }
}
