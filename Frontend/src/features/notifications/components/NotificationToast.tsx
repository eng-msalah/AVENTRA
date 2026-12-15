import { useEffect, useCallback } from 'react';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import { useI18n } from '@/shared/hooks/useI18n';
import { clearToast } from '@/features/notifications/notificationsSlice';

/**
 * Floating toast that appears when a new notification arrives via WebSocket.
 * Auto-dismisses after 5 seconds. User can also click to dismiss.
 *
 * Rendered once in the app shell (Layout), sits above everything with z-index.
 */
export function NotificationToast() {
  const { t } = useI18n();
  const dispatch = useAppDispatch();
  const toast = useAppSelector((s) => s.notifications.toastNotification);

  const dismiss = useCallback(() => {
    dispatch(clearToast());
  }, [dispatch]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(dismiss, 5000);
    return () => clearTimeout(timer);
  }, [toast, dismiss]);

  if (!toast) return null;

  const title = toast.recordType
    ? t(`notifications.created.${toast.recordType}`)
    : toast.title;

  return (
    <div className="notif-toast" onClick={dismiss} role="alert">
      <div className="notif-toast__icon">&#128276;</div>
      <div className="notif-toast__content">
        <div className="notif-toast__title">{title}</div>
        <div className="notif-toast__body">{toast.body}</div>
      </div>
      <button className="notif-toast__close" onClick={dismiss} aria-label={t('common.dismiss')}>
        &times;
      </button>
    </div>
  );
}
