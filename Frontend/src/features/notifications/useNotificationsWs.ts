import { useEffect, useRef, useCallback } from 'react';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import { WS_URL, API_URL } from '@/shared/config';
import { apiFetch } from '@/shared/api/client';
import {
  setNotifications,
  setNotificationLoading,
  setNotificationError,
  addNotification,
  setUnreadCount,
} from '@/features/notifications/notificationsSlice';
import { requestCloudRefresh } from '@/shared/store/cloudSync';
import type { Notification } from '@/shared/types';

const POLL_INTERVAL_MS = 30_000;

/**
 * Fetch all notifications from the REST API as a one-time initial load.
 * This is a belt-and-suspenders fallback in case the WS "init" message
 * is delayed or the connection drops briefly.
 */
async function fetchAllNotifications(
  dispatch: ReturnType<typeof useAppDispatch>,
  isCurrent: () => boolean = () => true,
) {
  if (!isCurrent()) return;
  dispatch(setNotificationLoading(true));
  try {
    const res = await apiFetch(`${API_URL}/notifications?limit=50`);
    const data = await res.json();
    if (!isCurrent()) return;
    if (res.ok && data.ok) {
      dispatch(setNotifications(data.notifications as Notification[]));
      dispatch(setUnreadCount(data.unreadCount as number));
    } else {
      dispatch(setNotificationError(data.error || `HTTP ${res.status}`));
    }
  } catch (err) {
    if (isCurrent()) {
      dispatch(setNotificationError(err instanceof Error ? err.message : 'Network error'));
    }
  }
}

/**
 * Establishes a WebSocket connection for real-time notifications.
 *
 * On connect the server pushes the full notification list (the "init" message).
 * When the WS disconnects, a 30-second REST poll takes over so the bell stays
 * current even without a live socket. Keeping one initial snapshot source avoids
 * a late REST response replacing a newer WebSocket notification.
 */
export function useNotificationsWs() {
  const dispatch = useAppDispatch();
  const authStatus = useAppSelector((s) => s.auth.status);
  const authUserId = useAppSelector((s) => s.auth.user?.uid ?? null);
  const wsRef = useRef<WebSocket | null>(null);
  const connectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const backoff = useRef(1000);
  const generationRef = useRef(0);
  const socketRevisionRef = useRef(0);
  const stoppedRef = useRef(true);

  const isConnected = useCallback(() => {
    const ws = wsRef.current;
    return ws !== null && ws.readyState === WebSocket.OPEN;
  }, []);

  const refreshNotifications = useCallback(() => {
    const generation = generationRef.current;
    const socketRevision = socketRevisionRef.current;
    void fetchAllNotifications(dispatch, () =>
      !stoppedRef.current &&
      generationRef.current === generation &&
      socketRevisionRef.current === socketRevision,
    );
  }, [dispatch]);

  const startPolling = useCallback(() => {
    if (pollTimer.current) return; // already running
    pollTimer.current = setInterval(() => {
      if (!isConnected()) {
        refreshNotifications();
      }
    }, POLL_INTERVAL_MS);
  }, [isConnected, refreshNotifications]);

  const stopPolling = useCallback(() => {
    if (pollTimer.current) {
      clearInterval(pollTimer.current);
      pollTimer.current = null;
    }
  }, []);

  const connect = useCallback((generation: number) => {
    if (stoppedRef.current || generation !== generationRef.current) return;
    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;

    ws.onopen = () => {
      if (wsRef.current !== ws || generation !== generationRef.current) return;
      backoff.current = 1000;
      stopPolling(); // WS is live, no need to poll
    };

    ws.onmessage = (evt) => {
      if (wsRef.current !== ws || generation !== generationRef.current) return;
      try {
        const msg = JSON.parse(String(evt.data));

        if (msg.type === 'init') {
          socketRevisionRef.current++;
          dispatch(setNotifications(msg.payload.notifications as Notification[]));
          dispatch(setUnreadCount(msg.payload.unreadCount as number));
        } else if (msg.type === 'notification') {
          socketRevisionRef.current++;
          dispatch(addNotification(msg.payload as Notification));
        } else if (msg.type === 'unread_count') {
          socketRevisionRef.current++;
          dispatch(setUnreadCount(msg.payload.unreadCount as number));
        } else if (msg.type === 'state_updated') {
          // ARCH-006: the ping may name the changed collections so we only
          // re-pull those; older servers omit it and we fall back to a full
          // refresh (requestCloudRefresh ignores the field when delta is off).
          requestCloudRefresh(msg.payload?.slices);
        }
        // 'pong' — heartbeat response, no action needed
      } catch {
        // Malformed message — ignore
      }
    };

    ws.onclose = (event) => {
      if (wsRef.current !== ws || generation !== generationRef.current) return;
      wsRef.current = null;

      // The server uses these codes for rejected sessions and untrusted origins.
      // Retrying them cannot succeed until authentication/origin state changes.
      if (event.code === 4001 || event.code === 4003) {
        refreshNotifications();
        stopPolling();
        return;
      }

      refreshNotifications();
      startPolling(); // WS dropped, activate REST polling
      if (stoppedRef.current || reconnectTimer.current !== null) return;
      reconnectTimer.current = setTimeout(() => {
        reconnectTimer.current = null;
        backoff.current = Math.min(backoff.current * 2, 30_000);
        connect(generation);
      }, backoff.current);
    };

  }, [dispatch, refreshNotifications, startPolling, stopPolling]);

  useEffect(() => {
    const generation = generationRef.current + 1;
    generationRef.current = generation;
    if (authStatus !== 'authenticated') {
      stoppedRef.current = true;
      stopPolling();
      dispatch(setNotificationLoading(false));
      return () => {
        if (generationRef.current === generation) generationRef.current++;
      };
    }

    stoppedRef.current = false;
    refreshNotifications();
    // Defer creation one task so React StrictMode's development-only
    // setup→cleanup→setup probe can cancel the first setup before it opens a
    // socket that cleanup would immediately close while CONNECTING.
    connectTimer.current = setTimeout(() => {
      connectTimer.current = null;
      connect(generation);
    }, 0);

    return () => {
      stoppedRef.current = true;
      if (generationRef.current === generation) generationRef.current++;
      stopPolling();
      dispatch(setNotificationLoading(false));
      if (connectTimer.current !== null) {
        clearTimeout(connectTimer.current);
        connectTimer.current = null;
      }
      if (reconnectTimer.current !== null) {
        clearTimeout(reconnectTimer.current);
        reconnectTimer.current = null;
      }
      const ws = wsRef.current;
      wsRef.current = null;
      if (ws) {
        ws.onclose = null;
        ws.onerror = null;
        ws.onmessage = null;
        ws.onopen = null;
        ws.close();
      }
    };
  }, [authStatus, authUserId, connect, dispatch, refreshNotifications, stopPolling]);
}
