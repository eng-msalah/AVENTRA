// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';

const createAnnouncement = vi.hoisted(() =>
  vi.fn(() => ({ unwrap: () => Promise.resolve({ ok: true }) })),
);

vi.mock('@/features/superadmin/pages/SuperAdminShell', () => ({
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/shared/hooks/useI18n', () => ({
  useI18n: () => ({ t: (key: string) => key, lang: 'en', dir: 'ltr' }),
}));

vi.mock('@/shared/hooks/useCurrencies', () => ({
  useCurrencies: () => [],
}));

vi.mock('@/features/superadmin/useAgencyReport', () => ({
  useAgencyReport: () => ({
    report: {
      bookingCount: 2,
      transferCount: 1,
      excursionCount: 1,
      flightCount: 0,
      employeeCount: 3,
      hotelCount: 1,
      clientCount: 4,
      bookingRevenue: 500,
      bookingCost: 200,
      transferRevenue: 100,
      excursionRevenue: 150,
      excursionCost: 50,
      flightRevenue: 0,
      flightCost: 0,
      totalRevenue: 750,
      totalCost: 250,
      totalProfit: 500,
      profitMargin: 66,
      totalPaid: 600,
      totalRemaining: 150,
      empList: [],
      hotelList: [],
      totalClients: 4,
      repeatClients: 1,
      newClients: 3,
      topClients: [],
      fullyPaid: 1,
      partiallyPaid: 1,
      unpaid: 1,
      monthTrend: [{ key: '2026-10', revenue: 750 }],
      perAgency: [
        {
          companyId: 'c1',
          name: 'Alpha Travel',
          bookingCount: 2,
          transferCount: 1,
          excursionCount: 1,
          flightCount: 0,
          totalRevenue: 750,
          totalCost: 250,
          totalProfit: 500,
          margin: 66,
        },
      ],
      agencyCount: 1,
    },
    status: 'ready',
    error: '',
    base: 'USD',
    refresh: vi.fn(),
  }),
}));

vi.mock('@/features/superadmin/useCompanies', () => ({
  useCompanies: () => ({
    companies: [
      {
        _id: 'c1',
        name: 'Alpha Travel',
        active: true,
        userCount: 3,
        adminEmail: 'admin@alpha.test',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    ],
    status: 'ready',
    error: '',
    reload: vi.fn(),
  }),
}));

vi.mock('@/features/superadmin/useSubscriptions', () => ({
  useSubscriptions: () => ({
    subs: [
      {
        companyId: 'c1',
        companyName: 'Alpha Travel',
        companyActive: true,
        plan: 'Growth',
        price: 99,
        currency: 'USD',
        subscribedAt: '2026-01-01T00:00:00.000Z',
        expiresAt: '2027-01-01T00:00:00.000Z',
        state: 'active',
        status: 'active',
        daysLeft: 60,
        notes: null,
        paymentMethod: null,
        paymentStatus: null,
        userLimit: 5,
        renewals: [],
      },
    ],
    status: 'ready',
    error: '',
    reload: vi.fn(),
  }),
}));

vi.mock('@/features/superadmin/superAdminApi', () => ({
  apiErrorMessage: (_error: unknown, fallback: string) => fallback,
  useCreateAnnouncementMutation: () => [createAnnouncement, { isLoading: false }],
  useGetPlatformSettingsQuery: () => ({
    data: {
      config: {
        security: {
          mfaEnabled: true,
          sessionTimeoutMinutes: 15,
          impersonationEnabled: false,
          cidrRules: [],
        },
        featureFlags: {
          whatsappAutomation: false,
          tenantBranding: true,
          readOnlyFreeze: false,
          publicSandbox: false,
        },
        retentionYears: 7,
        version: '4.9.0',
        commitHash: 'ABCDEF1234567890',
        updatedBy: 'system',
        updatedAt: '2026-10-01T00:00:00.000Z',
      },
      live: {
        companies: 1,
        employees: 3,
        admins: 1,
        subscriptions: 1,
        bookings: 2,
        clients: 4,
        hotels: 1,
        excursions: 1,
        cities: 1,
        sockets: 0,
        geoRules: 0,
        audit: null,
        expiring: null,
        connectors: [],
        quotas: [],
        scheduledMaintenance: [],
        environment: 'test',
        node: 'node-1',
        health: {
          status: 'operational',
          pingMs: 1,
          mongodVersion: '7.0',
          collections: 10,
          objects: 100,
          dataSize: 1000,
          storageSize: 1000,
          totalSize: 2000,
          indexes: 10,
          fsUsedPct: 1,
          connections: '1',
        },
        tenantPlacement: [],
      },
    },
    isLoading: false,
    isFetching: false,
    error: null,
    refetch: vi.fn(),
  }),
  useUpdatePlatformSettingsMutation: () => [vi.fn(), { isLoading: false }],
}));

import SuperAdminDashboardPage from '../SuperAdminDashboardPage';
import SuperAdminAgenciesPage from '../SuperAdminAgenciesPage';
import SuperAdminPlatformSettingsPage from '../SuperAdminPlatformSettingsPage';
import { enSuperadmin } from '@/shared/i18n/en/superadmin';
import { arSuperadmin } from '@/shared/i18n/ar/superadmin';

function renderPage(page: ReactNode) {
  return render(<MemoryRouter>{page}</MemoryRouter>);
}

function unavailableControls(container: HTMLElement) {
  return Array.from(container.querySelectorAll<HTMLElement>('[data-unavailable="true"]'));
}

function expectExplained(container: HTMLElement, minimum: number) {
  const controls = unavailableControls(container);
  expect(controls.length).toBeGreaterThanOrEqual(minimum);

  for (const control of controls) {
    expect(control.getAttribute('title')).toBeTruthy();
    expect(control.getAttribute('title')).toContain(':');

    const describedBy = control.getAttribute('aria-describedby');
    expect(describedBy).toBeTruthy();
    expect(document.getElementById(describedBy as string)?.textContent?.trim()).toBeTruthy();

    if (control.tagName === 'BUTTON') {
      expect(control).toBeDisabled();
    } else {
      expect(control).toHaveAttribute('aria-disabled', 'true');
    }
  }
}

afterEach(() => cleanup());

describe('UI-01 unavailable superadmin controls', () => {
  it('explains dashboard placeholders while wiring broadcast and audit', async () => {
    const { container } = renderPage(<SuperAdminDashboardPage />);

    expectExplained(container, 3);

    const broadcast = screen.getByRole('button', { name: 'sad.broadcast' });
    expect(broadcast).toBeEnabled();
    fireEvent.click(broadcast);

    expect(screen.getByRole('dialog', { name: 'ov.bdTitle' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('ov.bdTitleLabel'), {
      target: { value: 'Scheduled maintenance' },
    });
    fireEvent.change(screen.getByLabelText('ov.bdBodyLabel'), {
      target: { value: 'The platform pauses at 22:00 UTC.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'ov.bdPublish' }));

    expect(await screen.findByText('ov.bdSuccess')).toBeInTheDocument();
    expect(createAnnouncement).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Scheduled maintenance',
        body: 'The platform pauses at 22:00 UTC.',
        status: 'published',
      }),
    );

    expect(screen.getByRole('link', { name: 'sad.viewAudit' })).toHaveAttribute(
      'href',
      '/superadmin/audit',
    );
  });

  it('explains agency row and bulk placeholders', () => {
    const { container } = renderPage(<SuperAdminAgenciesPage />);

    expectExplained(container, 2);

    fireEvent.click(screen.getByRole('button', { name: 'saa.viewTable' }));
    const rowCheckbox = container.querySelector<HTMLInputElement>('.saa-table tbody input[type="checkbox"]');
    expect(rowCheckbox).not.toBeNull();
    fireEvent.click(rowCheckbox as HTMLInputElement);

    expectExplained(container, 4);
    expect(container.querySelector('.saa-dock')).not.toBeNull();
  });

  it('explains platform settings checkpoint placeholders', () => {
    const { container } = renderPage(<SuperAdminPlatformSettingsPage />);

    expectExplained(container, 2);
  });

  it('ships every UI-01 reason in English and Arabic', () => {
    const keys = Object.keys(enSuperadmin).filter((key) => key.startsWith('ui01.reason.'));

    expect(keys).toHaveLength(10);
    for (const key of keys) {
      const typed = key as keyof typeof enSuperadmin;
      expect(enSuperadmin[typed]).toBeTruthy();
      expect(arSuperadmin[typed]).toBeTruthy();
      expect(arSuperadmin[typed]).not.toBe(enSuperadmin[typed]);
    }
  });
});
