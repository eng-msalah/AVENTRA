import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import type { Notification } from '@/shared/types';
import { apiFetch } from '@/shared/api/client';
import { API_URL } from '@/shared/config';

/**
 * Notifications slice â€” manages in-app notifications fetched from the server.
 *
 * Real-time push is handled by the WebSocket hook (useNotificationsWs).
 * A 30-second REST polling fallback activates when the socket disconnects.
 */

export type NotificationsConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'reconnecting';

export interface NotificationsState {
  notifications: Notification[];
  unreadCount: number;
  loading: boolean;
  error: string | null;
  /** Latest notification received via WebSocket ? used by the toast component. */
  toastNotification: Notification | null;
  connectionStatus: NotificationsConnectionStatus;
}

const initialState: NotificationsState = {
  notifications: [],
  unreadCount: 0,
  loading: false,
  error: null,
  toastNotification: null,
  connectionStatus: 'connecting',
};

export const fetchNotifications = createAsyncThunk(
  'notifications/fetch',
  async (_, { rejectWithValue }) => {
    try {
      const res = await apiFetch(`${API_URL}/notifications?limit=50`);
      const data = await res.json();
      if (!data.ok) return rejectWithValue(data.error || 'Failed to fetch');
      return data as { notifications: Notification[]; unreadCount: number };
    } catch (err) {
      return rejectWithValue(err instanceof Error ? err.message : 'Network error');
    }
  },
);


export const fetchUnreadCount = createAsyncThunk(
  'notifications/unreadCount',
  async (_, { rejectWithValue }) => {
    try {
      const res = await apiFetch(`${API_URL}/notifications/unread-count`);
      const data = await res.json();
      if (!data.ok) return rejectWithValue(data.error || 'Failed to fetch');
      return data as { unreadCount: number };
    } catch (err) {
      return rejectWithValue(err instanceof Error ? err.message : 'Network error');
    }
  },
);

export const markNotificationRead = createAsyncThunk(
  'notifications/markRead',
  async (id: string, { rejectWithValue }) => {
    try {
      const res = await apiFetch(`${API_URL}/notifications/${id}/read`, {
        method: 'PATCH',
      });
      const data = await res.json();
      if (!data.ok) return rejectWithValue(data.error || 'Failed to mark read');
      return data as { notification: Notification };
    } catch (err) {
      return rejectWithValue(err instanceof Error ? err.message : 'Network error');
    }
  },
);

export const markAllNotificationsRead = createAsyncThunk(
  'notifications/markAllRead',
  async (_, { rejectWithValue }) => {
    try {
      const res = await apiFetch(`${API_URL}/notifications/mark-all-read`, {
        method: 'PATCH',
      });
      const data = await res.json();
      if (!data.ok) return rejectWithValue(data.error || 'Failed');
      return data as { ok: true };
    } catch (err) {
      return rejectWithValue(err instanceof Error ? err.message : 'Network error');
    }
  },
);

export const deleteNotification = createAsyncThunk(
  'notifications/delete',
  async (id: string, { dispatch, rejectWithValue }) => {
    try {
      const res = await apiFetch(`${API_URL}/notifications/${id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!data.ok) return rejectWithValue(data.error || 'Failed to delete');
      // Re-fetch the full list so the UI stays consistent (unread count, admin view, etc.)
      dispatch(fetchNotifications());
      return { id };
    } catch (err) {
      return rejectWithValue(err instanceof Error ? err.message : 'Network error');
    }
  },
);

export const clearPastNotifications = createAsyncThunk(
  'notifications/clearPast',
  async (_, { dispatch, rejectWithValue }) => {
    try {
      const res = await apiFetch(`${API_URL}/notifications/clear-past`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!data.ok) return rejectWithValue(data.error || 'Failed to clear past');
      // Re-fetch the full list so the UI stays consistent (unread count, admin view, etc.)
      dispatch(fetchNotifications());
      return { deletedCount: data.deletedCount ?? 0 };
    } catch (err) {
      return rejectWithValue(err instanceof Error ? err.message : 'Network error');
    }
  },
);

const notificationsSlice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {
    clearNotifications() {
      return initialState;
    },
    setNotifications(state, action) {
      state.notifications = action.payload as Notification[];
      state.unreadCount = state.notifications.filter((n) => !n.read).length;
      state.loading = false;
      state.error = null;
    },
    setNotificationLoading(state, action) {
      state.loading = action.payload as boolean;
      if (state.loading) state.error = null;
    },
    setNotificationError(state, action) {
      state.loading = false;
      state.error = action.payload as string;
    },
    addNotification(state, action) {
      const n = action.payload as Notification;
      const existingIndex = state.notifications.findIndex((x) => x._id === n._id);
      if (existingIndex !== -1) {
        const wasUnread = !state.notifications[existingIndex].read;
        state.notifications[existingIndex] = { ...state.notifications[existingIndex], ...n };
        if (wasUnread && n.read) state.unreadCount = Math.max(0, state.unreadCount - 1);
        if (!wasUnread && !n.read) state.unreadCount += 1;
        return;
      }

      state.notifications.unshift(n);
      state.notifications.sort((a, b) => {
        const ad = Date.parse(a.scheduledDate || a.checkIn || a.createdAt || a.updatedAt || '') || 0;
        const bd = Date.parse(b.scheduledDate || b.checkIn || b.createdAt || b.updatedAt || '') || 0;
        if (bd !== ad) return bd - ad;
        return (Date.parse(b.createdAt || b.updatedAt || '') || 0) - (Date.parse(a.createdAt || a.updatedAt || '') || 0);
      });

      if (!n.read) state.unreadCount += 1;
      state.toastNotification = n;
    },
    clearToast(state) {
      state.toastNotification = null;
    },
    setUnreadCount(state, action) {
      state.unreadCount = action.payload as number;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchNotifications.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchNotifications.fulfilled, (state, action) => {
        state.loading = false;
        state.notifications = action.payload.notifications;
        state.unreadCount = action.payload.unreadCount;
      })
      .addCase(fetchNotifications.rejected, (state, action) => {
        state.loading = false;
        state.error = (action.payload as string) || 'Unknown error';
      })
      .addCase(fetchUnreadCount.fulfilled, (state, action) => {
        state.unreadCount = action.payload.unreadCount;
      })
      .addCase(markNotificationRead.fulfilled, (state, action) => {
        const updated = action.payload.notification;
        const idx = state.notifications.findIndex((n) => n._id === updated._id);
        if (idx !== -1) {
          const wasUnread = !state.notifications[idx].read;
          state.notifications[idx] = updated;
          // The backend always returns read: true. Decrement the count exactly
          // once for the notification that was actually unread before this action.
          if (wasUnread && state.unreadCount > 0) {
            state.unreadCount = Math.max(0, state.unreadCount - 1);
          }
        }
      })
      .addCase(markAllNotificationsRead.fulfilled, (state) => {
        state.unreadCount = 0;
        state.notifications = state.notifications.map((n) => ({ ...n, read: true }));
      })
      .addCase(deleteNotification.fulfilled, (state, action) => {
        const removed = state.notifications.find((n) => n._id === action.payload.id);
        state.notifications = state.notifications.filter((n) => n._id !== action.payload.id);
        if (removed && !removed.read && state.unreadCount > 0) {
          state.unreadCount = Math.max(0, state.unreadCount - 1);
        }
      })
      .addMatcher((action) => action.type === 'auth/authLogoutLocal', () => initialState);
  },
});

export const {
  clearNotifications,
  setNotifications,
  setNotificationLoading,
  setNotificationError,
  addNotification,
  setUnreadCount,
  clearToast,
} = notificationsSlice.actions;
export default notificationsSlice.reducer;


