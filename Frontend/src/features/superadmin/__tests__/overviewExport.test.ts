import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/shared/utils/documents/excel', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/utils/documents/excel')>();
  return { ...actual, writeXlsxWorkbook: vi.fn() };
});

import {
  buildOverviewExportSheets,
  exportOverviewToExcel,
  overviewExportFilename,
  OVERVIEW_EXPORT_BASENAME,
  type OverviewExportInput,
} from '@/features/superadmin/overviewExport';
import { writeXlsxWorkbook, xlsxFilename } from '@/shared/utils/documents/excel';
import type {
  AgencyReport,
  ManagedCompany,
  ManagedSubscription,
} from '@/features/superadmin/superAdminRequests';

const now = new Date('2026-10-25T12:00:00.000Z');

const report: AgencyReport = {
  bookingCount: 12,
  transferCount: 3,
  excursionCount: 4,
  flightCount: 5,
  employeeCount: 9,
  hotelCount: 2,
  clientCount: 7,
  bookingRevenue: 4200,
  bookingCost: 2100,
  transferRevenue: 300,
  excursionRevenue: 250,
  excursionCost: 100,
  flightRevenue: 150,
  flightCost: 50,
  totalRevenue: 4900,
  totalCost: 2250,
  totalProfit: 2650,
  profitMargin: 54.08,
  totalPaid: 4000,
  totalRemaining: 900,
  empList: [],
  hotelList: [],
  totalClients: 7,
  repeatClients: 2,
  newClients: 5,
  topClients: [],
  fullyPaid: 2,
  partiallyPaid: 1,
  unpaid: 4,
  monthTrend: [
    { key: '2026-09', revenue: 1000 },
    { key: '2026-10', revenue: 3900 },
  ],
  perAgency: [
    {
      companyId: 'a1',
      name: 'Alpha Travel',
      bookingCount: 8,
      transferCount: 2,
      excursionCount: 1,
      flightCount: 3,
      clientCount: 5,
      paid: 3000,
      totalRevenue: 3500,
      totalCost: 1500,
      totalProfit: 2000,
      margin: 57.14,
    },
    {
      companyId: 'a2',
      name: 'Beta Tours',
      bookingCount: 4,
      transferCount: 1,
      excursionCount: 3,
      flightCount: 2,
      clientCount: 2,
      paid: 1000,
      totalRevenue: 1400,
      totalCost: 750,
      totalProfit: 650,
      margin: 46.43,
    },
  ],
  agencyCount: 2,
};

const companies: ManagedCompany[] = [
  {
    _id: 'a1',
    name: 'Alpha Travel',
    active: true,
    createdAt: '2026-10-24T09:00:00.000Z',
    userCount: 3,
    adminEmail: 'alpha@example.com',
  },
  {
    _id: 'a2',
    name: 'Beta Tours',
    active: true,
    createdAt: '2026-01-10T09:00:00.000Z',
    userCount: 2,
    adminEmail: 'beta@example.com',
  },
];

const subs: ManagedSubscription[] = [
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
    renewals: [
      {
        period: 'month',
        quantity: 1,
        amount: 100,
        paymentReference: 'REF-1',
        renewedAt: '2026-10-23T08:00:00.000Z',
      },
      {
        period: 'month',
        quantity: 1,
        amount: 100,
        paymentReference: 'REF-OLD',
        renewedAt: '2026-01-15T08:00:00.000Z',
      },
    ],
  },
];

function input(overrides: Partial<OverviewExportInput> = {}): OverviewExportInput {
  return {
    report,
    companies,
    subs,
    base: 'USD',
    range: 'ov.f7',
    rangeLabel: '7 days',
    now,
    ...overrides,
  };
}

describe('overviewExport', () => {
  beforeEach(() => {
    vi.mocked(writeXlsxWorkbook).mockReset();
    vi.mocked(writeXlsxWorkbook).mockResolvedValue(undefined);
  });

  it('builds summary, agency, trend and subscription rows from the current report', () => {
    const sheets = buildOverviewExportSheets(input());
    expect(sheets.map((sheet) => sheet.name)).toEqual([
      'Summary',
      'Agencies',
      'Monthly Trend',
      'Activity',
      'Subscriptions',
    ]);

    const summary = sheets[0].rows;
    const summaryValue = (metric: string) =>
      summary.find((row) => row[0] === metric)?.[1];
    expect(summaryValue('Selected range')).toBe('7 days');
    expect(summaryValue('Agencies')).toBe(2);
    expect(summaryValue('Total revenue')).toBe(4900);
    expect(summaryValue('Active contract value')).toBe(100);

    const agencies = sheets[1].rows;
    expect(agencies[1]).toEqual([
      'a1',
      'Alpha Travel',
      8,
      2,
      1,
      3,
      5,
      3500,
      1500,
      2000,
      57.14,
      3000,
    ]);
    expect(agencies[2][1]).toBe('Beta Tours');

    const trend = sheets[2].rows;
    expect(trend[1]).toEqual(['2026-09', 1000, 1]);
    expect(trend[2]).toEqual(['2026-10', 3900, 2]);

    const subscriptions = sheets[4].rows;
    expect(subscriptions[1]).toEqual([
      'Alpha Travel',
      'Pro',
      'active',
      'paid',
      'USD',
      100,
      5,
      2,
      '2026-01-01T00:00:00.000Z',
      '2026-11-01T00:00:00.000Z',
    ]);
  });

  it('filters the activity sheet to the selected reporting range', () => {
    const sevenDays = buildOverviewExportSheets(input())[3].rows;
    expect(sevenDays).toEqual([
      ['Timestamp', 'Event', 'Details'],
      [
        '2026-10-24T09:00:00.000Z',
        'Agency onboarded',
        'Alpha Travel | alpha@example.com | 3 users',
      ],
      [
        '2026-10-23T08:00:00.000Z',
        'Subscription renewed',
        'Alpha Travel | 100 USD | REF-1',
      ],
    ]);

    const year = buildOverviewExportSheets(input({ range: 'ov.f12' }))[3].rows;
    expect(year.some((row) => String(row[2]).includes('REF-OLD'))).toBe(true);
    expect(year.some((row) => row[2] === 'Beta Tours | beta@example.com | 2 users')).toBe(
      true,
    );
  });

  it('triggers the shared workbook writer for a non-empty report', async () => {
    await expect(exportOverviewToExcel(input())).resolves.toEqual({
      status: 'exported',
    });
    expect(writeXlsxWorkbook).toHaveBeenCalledTimes(1);
    const [sheets, filename] = vi.mocked(writeXlsxWorkbook).mock.calls[0];
    expect(filename).toBe(OVERVIEW_EXPORT_BASENAME);
    expect(sheets.map((sheet) => sheet.name)).toContain('Activity');
  });

  it('returns empty without writing a file when there is nothing to export', async () => {
    const emptyReport: AgencyReport = {
      ...report,
      bookingCount: 0,
      transferCount: 0,
      excursionCount: 0,
      flightCount: 0,
      employeeCount: 0,
      clientCount: 0,
      totalRevenue: 0,
      totalCost: 0,
      totalProfit: 0,
      totalPaid: 0,
      totalRemaining: 0,
      monthTrend: [],
      perAgency: [],
      agencyCount: 0,
    };
    await expect(
      exportOverviewToExcel(
        input({ report: emptyReport, companies: [], subs: [] }),
      ),
    ).resolves.toEqual({ status: 'empty' });
    expect(writeXlsxWorkbook).not.toHaveBeenCalled();
  });

  it('uses the shared date-stamped filename convention', () => {
    expect(overviewExportFilename(now)).toBe(
      'aviora-platform-overview-2026-10-25.xlsx',
    );
    expect(overviewExportFilename(now)).toBe(xlsxFilename(OVERVIEW_EXPORT_BASENAME, now));
  });
});
