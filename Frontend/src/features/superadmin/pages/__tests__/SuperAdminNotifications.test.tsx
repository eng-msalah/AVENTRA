// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import SuperAdminNotifications from '../SuperAdminNotifications';
import type { AnnouncementRow } from '@/features/superadmin/superAdminApi';

const mocks = vi.hoisted(() => ({
  data: undefined as { announcements: AnnouncementRow[] } | undefined,
  isLoading: false,
  isError: false,
  refetch: vi.fn(),
}));

vi.mock('@/features/superadmin/superAdminApi', () => ({
  useGetAnnouncementsQuery: () => ({
    data: mocks.data,
    isLoading: mocks.isLoading,
    isError: mocks.isError,
    refetch: mocks.refetch,
  }),
}));

vi.mock('@/shared/hooks/useI18n', () => {
  const labels: Record<string, string> = {
    'spa.notifications': 'Notifications',
    'spa.notifFeed': 'Platform broadcasts',
    'spa.notifEmpty': 'No active platform broadcasts.',
    'spa.notifLoading': 'Loading broadcasts…',
    'spa.notifError': 'Broadcasts are unavailable.',
    'spa.notifViewAll': 'View all announcements',
    'saan.typeLabel.critical': 'CRITICAL ADVISORY',
    'saan.typeLabel.maintenance': 'SCHEDULED MAINTENANCE',
    'saan.typeLabel.feature': 'NEW FEATURE RELEASE',
    'saan.typeLabel.compliance': 'REGULATORY COMPLIANCE',
    'saan.typeLabel.informational': 'INFORMATIONAL',
    'saan.pinned': 'Pinned Top',
    'common.close': 'Close',
    'sa.retry': 'Retry',
  };
  return {
    useI18n: () => ({
      t: (key: string) => labels[key] ?? key,
      lang: 'en',
    }),
  };
});

const makeAnnouncement = (overrides: Partial<AnnouncementRow>): AnnouncementRow => ({
  _id: 'announcement-1',
  code: 'BC-1',
  title: 'Announcement',
  body: '',
  type: 'informational',
  status: 'published',
  tag: null,
  pinned: false,
  killed: false,
  requireAck: false,
  channels: ['feed'],
  scope: { mode: 'all', companyIds: [] },
  audienceLabel: 'All agencies',
  delivered: 0,
  ackCount: 0,
  opened: 0,
  ackRate: 0,
  readRate: 0,
  pendingAck: 0,
  author: { name: 'Root', email: 'root@example.com', role: 'superadmin' },
  expireAt: null,
  scheduledAt: null,
  publishedAt: '2026-10-20T10:00:00.000Z',
  archivedAt: null,
  createdAt: '2026-10-20T10:00:00.000Z',
  updatedAt: '2026-10-20T10:00:00.000Z',
  ...overrides,
});

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname}</div>;
}

function renderNotifications() {
  return render(
    <MemoryRouter initialEntries={['/superadmin/overview']}>
      <SuperAdminNotifications />
      <LocationProbe />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  mocks.data = { announcements: [] };
  mocks.isLoading = false;
  mocks.isError = false;
  mocks.refetch.mockClear();
});

describe('SuperAdminNotifications', () => {
  it('opens a read-only feed of active broadcasts without an unread dot', () => {
    mocks.data = {
      announcements: [
        makeAnnouncement({
          _id: 'newer',
          title: 'Newest broadcast',
          publishedAt: '2026-10-24T10:00:00.000Z',
        }),
        makeAnnouncement({
          _id: 'pinned',
          title: 'Pinned broadcast',
          pinned: true,
          type: 'critical',
          publishedAt: '2026-10-10T10:00:00.000Z',
        }),
        makeAnnouncement({
          _id: 'draft',
          title: 'Draft broadcast',
          status: 'draft',
          publishedAt: null,
        }),
        makeAnnouncement({
          _id: 'expired',
          title: 'Expired broadcast',
          expireAt: '2020-01-01T00:00:00.000Z',
        }),
        makeAnnouncement({
          _id: 'killed',
          title: 'Killed broadcast',
          killed: true,
        }),
        makeAnnouncement({
          _id: 'archived',
          title: 'Archived broadcast',
          status: 'archived',
        }),
      ],
    };

    const { container } = renderNotifications();
    const bell = screen.getByRole('button', { name: 'Notifications' });

    expect(bell).toHaveAttribute('aria-expanded', 'false');
    expect(bell).toHaveAttribute('aria-haspopup', 'dialog');
    expect(bell.querySelector('.spa-icon-btn__dot')).toBeNull();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(bell);

    expect(bell).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('dialog', { name: 'Notifications' })).toBeInTheDocument();
    expect(screen.getByText('Platform broadcasts')).toBeInTheDocument();
    expect(screen.getByText('CRITICAL ADVISORY')).toBeInTheDocument();
    expect(screen.getByText('Pinned Top')).toBeInTheDocument();
    expect(screen.getByText('Newest broadcast')).toBeInTheDocument();

    const titles = [...container.querySelectorAll('.spa-notif__item-title')].map(
      (node) => node.textContent,
    );
    expect(titles).toEqual(['Pinned broadcast', 'Newest broadcast']);
    expect(screen.queryByText('Draft broadcast')).not.toBeInTheDocument();
    expect(screen.queryByText('Expired broadcast')).not.toBeInTheDocument();
    expect(screen.queryByText('Killed broadcast')).not.toBeInTheDocument();
    expect(screen.queryByText('Archived broadcast')).not.toBeInTheDocument();
  });

  it('keeps the feed to five items and opens the full announcement center', () => {
    mocks.data = {
      announcements: Array.from({ length: 6 }, (_, index) =>
        makeAnnouncement({
          _id: `announcement-${index}`,
          title: `Broadcast ${index}`,
          publishedAt: `2026-10-${String(20 + index).padStart(2, '0')}T10:00:00.000Z`,
        }),
      ),
    };

    const { container } = renderNotifications();
    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));

    expect(container.querySelectorAll('.spa-notif__item')).toHaveLength(5);
    expect(screen.getByText('Broadcast 5')).toBeInTheDocument();
    expect(screen.queryByText('Broadcast 0')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: 'View all announcements' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/superadmin/announcements');
  });

  it('closes on Escape, the close button, and an outside pointer press', () => {
    renderNotifications();
    const bell = screen.getByRole('button', { name: 'Notifications' });

    bell.focus();
    fireEvent.click(bell);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(bell).toHaveFocus();

    fireEvent.click(bell);
    const close = screen.getByRole('button', { name: 'Close' });
    close.focus();
    fireEvent.click(close);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(bell).toHaveFocus();

    fireEvent.click(bell);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('renders loading, empty, and error-with-retry states', () => {
    const { rerender } = renderNotifications();
    const bell = screen.getByRole('button', { name: 'Notifications' });

    mocks.isLoading = true;
    fireEvent.click(bell);
    expect(screen.getByRole('status')).toHaveTextContent('Loading broadcasts…');

    mocks.isLoading = false;
    mocks.isError = true;
    rerender(
      <MemoryRouter initialEntries={['/superadmin/overview']}>
        <SuperAdminNotifications />
      </MemoryRouter>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Broadcasts are unavailable.');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(mocks.refetch).toHaveBeenCalledTimes(1);

    mocks.isError = false;
    mocks.data = { announcements: [] };
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    fireEvent.click(bell);
    expect(screen.getByText('No active platform broadcasts.')).toBeInTheDocument();
  });
});
