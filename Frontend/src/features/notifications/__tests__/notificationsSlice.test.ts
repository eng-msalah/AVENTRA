import { describe, expect, it } from 'vitest';
import reducer, { addNotification, setNotifications } from '../notificationsSlice';
import type { Notification } from '@/shared/types';

const notification = (id: string, read = false) => ({
  _id: id,
  read,
  type: 'check_in_reminder',
  title: `Reminder ${id}`,
  createdAt: '2026-01-01T00:00:00.000Z',
} as Notification);

describe('notifications reducer', () => {
  it('hydrates persisted notifications and derives their unread count', () => {
    const state = reducer(undefined, setNotifications([notification('n1'), notification('n2', true)]));

    expect(state.notifications.map(({ _id }) => _id)).toEqual(['n1', 'n2']);
    expect(state.unreadCount).toBe(1);
    expect(state.loading).toBe(false);
    expect(state.error).toBeNull();
  });

  it('adds an incoming notification once and increments unread count once', () => {
    const incoming = notification('n1');
    const once = reducer(undefined, addNotification(incoming));
    const twice = reducer(once, addNotification(incoming));

    expect(twice.notifications).toHaveLength(1);
    expect(twice.notifications[0]._id).toBe('n1');
    expect(twice.unreadCount).toBe(1);
  });

  it('clears notification state on local logout', () => {
    const populated = reducer(undefined, addNotification(notification('n1')));
    const signedOut = reducer(populated, { type: 'auth/authLogoutLocal' });

    expect(signedOut.notifications).toEqual([]);
    expect(signedOut.unreadCount).toBe(0);
  });
});
