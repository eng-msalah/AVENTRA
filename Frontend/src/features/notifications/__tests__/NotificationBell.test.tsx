import { fireEvent, render, screen } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import reducer from '../notificationsSlice';
import { NotificationBell } from '../components/NotificationBell';
import type { Notification } from '@/shared/types';

const labels = vi.hoisted<Record<string, string>>(() => ({
  'home.notifications': 'Notifications',
  'notifications.created.transfers': 'New Transfer',
  'notifications.scheduledFor': 'Scheduled for',
  'notifications.filter.all': 'All',
  'notifications.filter.bookings': 'Bookings',
  'notifications.filter.settlements': 'Settlements',
  'notifications.filter.flights': 'Flights',
  'notifications.filter.system': 'System',
  'notifications.live': 'Live',
  'notifications.viewAllActivity': 'View activity',
  'common.close': 'Close',
}));

vi.mock('@/features/notifications/useNotificationsWs', () => ({ useNotificationsWs: vi.fn() }));
vi.mock('@/shared/hooks/useI18n', () => ({
  useI18n: () => ({
    lang: 'en',
    t: (key: string) => labels[key] ?? key,
  }),
}));
vi.mock('@/shared/hooks/useWhatsAppDeps', () => ({
  useWhatsAppDeps: () => ({ base: 'USD', rates: {}, currencies: [], lang: 'en' }),
}));

describe('NotificationBell', () => {
  it('renders a newly recorded transfer with its client and scheduled date', () => {
    const store = configureStore({
      reducer: { notifications: reducer, messages: (state = { templates: [] }) => state },
      preloadedState: {
        notifications: reducer(undefined, {
          type: 'notifications/setNotifications',
          payload: [{
            _id: 'notif-1',
            userId: 'employee-1',
            type: 'transfer_created',
            title: 'New transfer recorded',
            body: 'T-1 · Client One · Cairo → Giza · 2026-12-20 · 09:30',
            recordType: 'transfers',
            recordId: 'record-1',
            recordNumber: 'T-1',
            clientName: 'Client One',
            scheduledDate: '2026-12-20',
            scheduledTime: '09:30',
            read: false,
            createdAt: '2026-12-15T00:00:00.000Z',
          } as Notification],
        }),
      },
    });

    render(<Provider store={store}><MemoryRouter><NotificationBell /></MemoryRouter></Provider>);
    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));

    expect(screen.getAllByText(/New Transfer/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Client One/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/T-1/).length).toBeGreaterThan(0);
    expect(screen.getByText(/View activity/)).toBeInTheDocument();
  });
});
