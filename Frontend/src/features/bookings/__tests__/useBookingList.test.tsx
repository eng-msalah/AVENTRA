// @vitest-environment happy-dom
import { describe, it, expect, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { Booking, Currency, Employee, Hotel } from '@/shared/types';
import { EMPTY_FILTERS, type SortSel, type StatusTab } from '../bookingsView';
import { useBookingList, type UseBookingListParams } from '../useBookingList';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type ListResult = ReturnType<typeof useBookingList>;
let captured: ListResult | null = null;

function Probe(props: UseBookingListParams) {
  captured = useBookingList(props);
  return null;
}

let roots: Root[] = [];

function run(patch: Partial<UseBookingListParams> = {}): ListResult {
  const props: UseBookingListParams = {
    bookings: [],
    filters: { ...EMPTY_FILTERS },
    showArchived: false,
    sortSel: 'latest',
    statusTab: 'all',
    page: 1,
    base: 'USD',
    rates: {},
    hotels: [],
    employees: [],
    currencies: [],
    ...patch,
  };
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => {
    root.render(<Probe {...props} />);
  });
  if (!captured) throw new Error('hook did not run');
  return captured;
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
    totalAmount: 100,
    totalCurrency: 'USD',
    hotelCost: 0,
    hotelCostCurrency: 'USD',
    amountPaid: 0,
    bookedBy: 'Sam',
    hotelPaymentDate: '2026-01-01',
    notes: '',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...patch,
  };
}

afterEach(() => {
  act(() => {
    roots.forEach((root) => root.unmount());
  });
  roots = [];
  captured = null;
  document.body.innerHTML = '';
});

describe('useBookingList — options', () => {
  it('merges directory and booking values into sorted unique option lists', () => {
    const employees: Employee[] = [
      { _id: 'e1', fullName: 'Zara' },
      { _id: 'e2', fullName: 'Adam' },
    ] as Employee[];
    const hotels: Hotel[] = [{ _id: 'h1', hotelName: 'Marina Inn' }] as Hotel[];
    const currencies: Currency[] = [{ code: 'EUR', symbol: '€', name: 'Euro' }];

    const r = run({
      employees,
      hotels,
      currencies,
      bookings: [
        booking({ bookedBy: 'Zara' }),
        booking({ bookedBy: 'Adam' }),
        booking({ hotelName: 'Marina Inn' }),
        booking({ hotelName: 'Sunrise', totalCurrency: 'EGP', hotelCostCurrency: 'USD', bookingSource: 'Web' }),
        booking({ bookingSource: 'Direct' }),
      ],
    });

    expect(r.bookedByOptions).toEqual(['Adam', 'Sam', 'Zara']);
    expect(r.hotelOptions).toEqual(['H1', 'Marina Inn', 'Sunrise']);
    expect(r.currencyOptions).toEqual(['EGP', 'EUR', 'USD']);
    expect(r.bookingSourceOptions).toEqual(['Direct', 'Web']);
  });
});

describe('useBookingList — filtering', () => {
  it('hides archived bookings unless showArchived is set', () => {
    const bookings = [booking({ _id: 'a', archived: true }), booking({ _id: 'b' })];
    expect(run({ bookings }).filtered.map((b) => b._id)).toEqual(['b']);
    expect(run({ bookings, showArchived: true }).filtered.map((b) => b._id)).toEqual(['a', 'b']);
  });

  it('counts archived bookings independently of the active filter', () => {
    const bookings = [booking({ archived: true }), booking({ archived: true }), booking({})];
    expect(run({ bookings }).archivedCount).toBe(2);
  });

  it('matches the search term across client, hotel, notes and reference fields', () => {
    const bookings = [
      booking({ _id: 'a', clientName: 'Ada Lovelace' }),
      booking({ _id: 'b', hotelName: 'Sunrise' }),
      booking({ _id: 'c', notes: 'vip request' }),
      booking({ _id: 'd', bookingNumber: 'BK-88412' }),
    ];
    const r = run({ bookings, filters: { ...EMPTY_FILTERS, search: 'ada' } });
    expect(r.filtered.map((b) => b._id)).toEqual(['a']);
  });

  it('filters by hotel and by currency (either side of the booking)', () => {
    const bookings = [
      booking({ _id: 'a', hotelName: 'H1', totalCurrency: 'USD' }),
      booking({ _id: 'b', hotelName: 'H2', totalCurrency: 'EGP', hotelCostCurrency: 'EUR' }),
    ];
    expect(run({ bookings, filters: { ...EMPTY_FILTERS, hotel: 'H2' } }).filtered.map((b) => b._id)).toEqual(['b']);
    expect(run({ bookings, filters: { ...EMPTY_FILTERS, currency: 'EUR' } }).filtered.map((b) => b._id)).toEqual(['b']);
  });

  it('matches the __none__ sentinel for missing source and meal plan', () => {
    const bookings = [
      booking({ _id: 'a', bookingSource: 'Web', mealPlan: 'Half Board' }),
      booking({ _id: 'b' }),
    ];
    expect(
      run({ bookings, filters: { ...EMPTY_FILTERS, bookingSource: '__none__' } }).filtered.map((b) => b._id),
    ).toEqual(['b']);
    expect(run({ bookings, filters: { ...EMPTY_FILTERS, mealPlan: '__none__' } }).filtered.map((b) => b._id)).toEqual([
      'b',
    ]);
  });

  it('normalises a legacy booking with no stay status to Scheduled', () => {
    const bookings = [booking({ _id: 'a' }), booking({ _id: 'b', stayStatus: 'Checked In' })];
    expect(
      run({ bookings, filters: { ...EMPTY_FILTERS, stayStatus: 'Scheduled' } }).filtered.map((b) => b._id),
    ).toEqual(['a']);
  });

  it('filters by check-in date range', () => {
    const bookings = [
      booking({ _id: 'a', checkIn: '2026-01-01' }),
      booking({ _id: 'b', checkIn: '2026-02-15' }),
      booking({ _id: 'c', checkIn: '2026-03-20' }),
    ];
    const r = run({ bookings, filters: { ...EMPTY_FILTERS, dateFrom: '2026-02-01', dateTo: '2026-02-28' } });
    expect(r.filtered.map((b) => b._id)).toEqual(['b']);
  });
});

describe('useBookingList — status tab, sorting and pagination', () => {
  const paidBookings = [
    booking({ _id: 'unpaid', totalAmount: 100, amountPaid: 0 }),
    booking({ _id: 'partial', totalAmount: 100, amountPaid: 40 }),
    booking({ _id: 'paid', totalAmount: 100, amountPaid: 100 }),
  ];

  function withTab(statusTab: StatusTab) {
    return run({ bookings: paidBookings, statusTab, rates: {} });
  }

  it('filters the status tab and reports per-status counts', () => {
    expect(withTab('paid').sorted.map((r) => r.b._id)).toEqual(['paid']);
    expect(withTab('partial').sorted.map((r) => r.b._id)).toEqual(['partial']);
    expect(withTab('unpaid').sorted.map((r) => r.b._id)).toEqual(['unpaid']);
    expect(withTab('all').statusCounts).toEqual({ paid: 1, partial: 1, unpaid: 1 });
  });

  it('sorts by client name ascending', () => {
    const r = run({
      bookings: [booking({ _id: 'b', clientName: 'Zara' }), booking({ _id: 'a', clientName: 'Adam' })],
      sortSel: 'clientName' as SortSel,
    });
    expect(r.sorted.map((x) => x.b._id)).toEqual(['a', 'b']);
  });

  it('paginates 6 per page and clamps the page items to a compact list', () => {
    const many = Array.from({ length: 7 }, (_, i) => booking({ _id: String(i) }));
    const r = run({ bookings: many, page: 1 });
    expect(r.pageCount).toBe(2);
    expect(r.pageItemsSlice).toHaveLength(6);
    expect(r.first).toBe(0);
    expect(r.pageItems).toEqual([1, 2]);

    const r2 = run({ bookings: many, page: 2 });
    expect(r2.first).toBe(6);
    expect(r2.pageItemsSlice).toHaveLength(1);
  });

  it('inserts gap markers for long pagers', () => {
    const many = Array.from({ length: 60 }, (_, i) => booking({ _id: String(i) }));
    const r = run({ bookings: many, page: 5 });
    expect(r.pageItems).toContain('gap');
    expect(r.pageItems[0]).toBe(1);
    expect(r.pageItems[r.pageItems.length - 1]).toBe(r.pageCount);
  });
});
