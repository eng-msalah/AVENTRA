// @vitest-environment happy-dom
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import settingsReducer from '@/features/settings/settingsSlice';
import { DEFAULT_LANGUAGE, loadLanguage } from '@/shared/i18n';
import type { Booking } from '@/shared/types';
import {
  useBookingsAnalytics,
  type BookingsAnalyticsValue,
} from '../useBookingsAnalytics';

let captured: BookingsAnalyticsValue | null = null;

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function Probe({
  bookings,
  base,
  rates,
}: {
  bookings: Booking[];
  base: string;
  rates: Record<string, number>;
}) {
  captured = useBookingsAnalytics(bookings, base, rates);
  return null;
}

function makeStore() {
  return configureStore({ reducer: { settings: settingsReducer } });
}

let roots: Root[] = [];

function mount(bookings: Booking[]): void {
  const store = makeStore();
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => {
    root.render(
      <Provider store={store}>
        <Probe bookings={bookings} base="USD" rates={{}} />
      </Provider>,
    );
  });
}

function booking(patch: Partial<Booking>): Booking {
  return {
    _id: 'b',
    clientName: 'Client',
    hotelName: 'H1',
    guests: 1,
    rooms: 1,
    checkIn: '2026-01-01',
    checkOut: '2026-01-03',
    totalAmount: 0,
    totalCurrency: 'USD',
    hotelCost: 0,
    hotelCostCurrency: 'USD',
    amountPaid: 0,
    bookedBy: 'Sam',
    hotelPaymentDate: '2026-01-01',
    notes: '',
    createdAt: new Date().toISOString(),
    ...patch,
  };
}

const SAMPLE: Booking[] = [
  booking({ _id: 'b1', totalAmount: 100, amountPaid: 100, hotelName: 'H1', bookingSource: 'Direct', guests: 2 }),
  booking({ _id: 'b2', totalAmount: 200, amountPaid: 50, hotelName: 'H1', guests: 3, stayStatus: 'Checked In' }),
  booking({ _id: 'b3', totalAmount: 300, amountPaid: 0, hotelName: 'H2', bookingSource: 'Web', guests: 1, stayStatus: 'Cancelled' }),
];

describe('useBookingsAnalytics (base === booking currency)', () => {
  beforeAll(async () => {
    await loadLanguage(DEFAULT_LANGUAGE);
  });

  afterEach(() => {
    act(() => {
      roots.forEach((root) => root.unmount());
    });
    roots = [];
    captured = null;
    document.body.innerHTML = '';
  });

  it('sums revenue, costs, paid and outstanding across the full list', () => {
    mount(SAMPLE);
    expect(captured?.totals).toEqual({ revenue: 600, costs: 0, paid: 150, outstanding: 450 });
    expect(captured?.profit).toBe(600);
    expect(captured?.margin).toBe(100);
    expect(captured?.outstandingShare).toBe(75);
    expect(captured?.settledShare).toBe(25);
  });

  it('buckets bookings by payment status', () => {
    mount(SAMPLE);
    expect(captured?.statusCounts).toEqual({ paid: 1, partial: 1, unpaid: 1 });
  });

  it('counts by stay status, active properties, feeds and pax', () => {
    mount(SAMPLE);
    expect(captured?.byStay).toEqual([
      { name: 'Scheduled', value: 1 },
      { name: 'Checked In', value: 1 },
      { name: 'Cancelled', value: 1 },
      { name: 'No Show', value: 0 },
    ]);
    expect(captured?.activeProperties).toBe(2);
    expect(captured?.pipelineFeeds).toBe(2);
    expect(captured?.paxTotal).toBe(6);
  });

  it('ranks top hotels and sources by contributed revenue', () => {
    mount(SAMPLE);
    expect(captured?.byHotel).toEqual([
      { name: 'H1', value: 300 },
      { name: 'H2', value: 300 },
    ]);
    expect(captured?.topSourceShare).toBe(50);
  });

  it('builds a 12-month series and puts the current month last', () => {
    mount(SAMPLE);
    expect(captured?.monthly).toHaveLength(12);
    expect(captured?.monthly[11].total).toBe(600);
  });

  it('reports no trend when the previous month is empty', () => {
    mount(SAMPLE);
    expect(captured?.trend).toBeNull();
  });
});
