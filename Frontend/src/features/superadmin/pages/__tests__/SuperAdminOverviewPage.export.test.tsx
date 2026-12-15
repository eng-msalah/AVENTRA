// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../SuperAdminShell', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock('recharts', () => ({
  Area: () => null,
  AreaChart: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  CartesianGrid: () => null,
  DefaultZIndexes: { scatter: 600 },
  ReferenceDot: ({ x, y, zIndex, isFront }: {
    x?: string | number;
    y?: string | number;
    zIndex?: number;
    isFront?: boolean;
  }) => (
    <span
      data-testid="overview-reference-dot"
      data-x={x}
      data-y={y}
      data-z-index={zIndex}
      data-legacy-is-front={isFront === undefined ? 'absent' : 'present'}
    />
  ),
  ResponsiveContainer: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  Tooltip: () => null,
  XAxis: () => null,
  YAxis: () => null,
}));

vi.mock('@/shared/hooks/useI18n', () => ({
  useI18n: () => ({ t: (key: string) => key, lang: 'en' }),
}));

vi.mock('@/shared/hooks/useCurrencies', () => ({
  useCurrencies: () => [],
}));

vi.mock('@/features/superadmin/useAgencyReport', () => ({
  useAgencyReport: () => ({
    report: {
      bookingCount: 1,
      transferCount: 0,
      excursionCount: 0,
      flightCount: 0,
      employeeCount: 1,
      hotelCount: 0,
      clientCount: 1,
      bookingRevenue: 100,
      bookingCost: 50,
      transferRevenue: 0,
      excursionRevenue: 0,
      excursionCost: 0,
      flightRevenue: 0,
      flightCost: 0,
      totalRevenue: 100,
      totalCost: 50,
      totalProfit: 50,
      profitMargin: 50,
      totalPaid: 100,
      totalRemaining: 0,
      empList: [],
      hotelList: [],
      totalClients: 1,
      repeatClients: 0,
      newClients: 1,
      topClients: [],
      fullyPaid: 1,
      partiallyPaid: 0,
      unpaid: 0,
      monthTrend: [{ key: '2026-10', revenue: 100 }],
      perAgency: [
        {
          companyId: 'a1',
          name: 'Alpha Travel',
          bookingCount: 1,
          transferCount: 0,
          excursionCount: 0,
          flightCount: 0,
          totalRevenue: 100,
          totalCost: 50,
          totalProfit: 50,
          margin: 50,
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
        _id: 'a1',
        name: 'Alpha Travel',
        active: true,
        createdAt: '2026-10-20T00:00:00.000Z',
        userCount: 1,
        adminEmail: 'alpha@example.com',
      },
    ],
  }),
}));

vi.mock('@/features/superadmin/useSubscriptions', () => ({
  useSubscriptions: () => ({
    subs: [
      {
        companyId: 'a1',
        companyName: 'Alpha Travel',
        companyActive: true,
        plan: 'Pro',
        price: 100,
        currency: 'USD',
        subscribedAt: '2026-01-01T00:00:00.000Z',
        expiresAt: '2026-11-01T00:00:00.000Z',
        state: 'active',
        status: 'active',
        daysLeft: 7,
        notes: null,
        paymentMethod: 'card',
        paymentStatus: 'paid',
        userLimit: 5,
        renewals: [],
      },
    ],
  }),
}));

vi.mock('@/features/superadmin/superAdminApi', () => ({
  apiErrorMessage: (_error: unknown, fallback: string) => fallback,
  useCreateAnnouncementMutation: () => [vi.fn()],
  useGetSystemHealthQuery: () => ({ data: undefined }),
  useGetAuditLogQuery: () => ({ data: undefined }),
}));

vi.mock('@/features/superadmin/overviewExport', () => ({
  exportOverviewToExcel: vi.fn(),
}));

import { exportOverviewToExcel } from '@/features/superadmin/overviewExport';
import SuperAdminOverviewPage from '@/features/superadmin/pages/SuperAdminOverviewPage';

function renderPage() {
  return render(
    <MemoryRouter>
      <SuperAdminOverviewPage />
    </MemoryRouter>,
  );
}

describe('SuperAdminOverviewPage export action', () => {
  beforeEach(() => {
    vi.mocked(exportOverviewToExcel).mockReset();
  });

  it('places the latest-point marker in Recharts’ foreground scatter layer', () => {
    renderPage();

    const marker = screen.getByTestId('overview-reference-dot');
    expect(marker).toHaveAttribute('data-x', 'Oct 26');
    expect(marker).toHaveAttribute('data-y', '100');
    expect(marker).toHaveAttribute('data-z-index', '600');
    expect(marker).toHaveAttribute('data-legacy-is-front', 'absent');
  });

  it('exports the current range and shows a success notice', async () => {
    vi.mocked(exportOverviewToExcel).mockResolvedValue({ status: 'exported' });
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'ov.f7' }));
    fireEvent.click(screen.getByRole('button', { name: 'ov.export' }));

    await waitFor(() => {
      expect(exportOverviewToExcel).toHaveBeenCalledWith(
        expect.objectContaining({
          base: 'USD',
          range: 'ov.f7',
          rangeLabel: 'ov.f7',
          companies: expect.arrayContaining([
            expect.objectContaining({ name: 'Alpha Travel' }),
          ]),
        }),
      );
    });
    expect(await screen.findByText('ov.exportSuccess')).toBeTruthy();
    expect(exportOverviewToExcel).toHaveBeenCalledTimes(1);
  });

  it('shows the empty-range notice instead of a silent no-op', async () => {
    vi.mocked(exportOverviewToExcel).mockResolvedValue({ status: 'empty' });
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'ov.export' }));

    expect(await screen.findByText('ov.exportEmpty')).toBeTruthy();
  });

  it('shows an error notice when workbook generation fails', async () => {
    vi.mocked(exportOverviewToExcel).mockRejectedValue(new Error('boom'));
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'ov.export' }));

    expect(await screen.findByText('ov.exportFailed')).toBeTruthy();
  });
});
