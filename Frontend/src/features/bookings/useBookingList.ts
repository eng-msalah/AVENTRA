import { useMemo } from 'react';
import type {
  Booking,
  BookingFilters,
  BookingTotals,
  Currency,
  CurrencyCode,
  Employee,
  Hotel,
} from '@/shared/types';
import type { RateMap } from '@/shared/utils/finance/currency';
import { bookingTotals } from '@/shared/utils/finance/bookingTotals';
import { PAGE_SIZE, type SortSel, type StatusTab } from './bookingsView';

export interface BookingRow {
  b: Booking;
  t: BookingTotals;
}

export interface UseBookingListParams {
  bookings: Booking[];
  filters: BookingFilters;
  showArchived: boolean;
  sortSel: SortSel;
  statusTab: StatusTab;
  page: number;
  base: CurrencyCode;
  rates: RateMap;
  hotels: Hotel[];
  employees: Employee[];
  currencies: Currency[];
}

/**
 * FRONTEND-001: filtering, sorting, pagination and filter-option derivation for
 * the Bookings screen. Extracted verbatim from `pages/bookings/BookingsPage.tsx` so the
 * page stays a thin container. All memos keep their original dependency arrays.
 */
export function useBookingList(params: UseBookingListParams) {
  const {
    bookings,
    filters,
    showArchived,
    sortSel,
    statusTab,
    page,
    base,
    rates,
    hotels,
    employees,
    currencies,
  } = params;

  const bookedByOptions = useMemo(
    () =>
      [...new Set([...employees.map((e) => e.fullName), ...bookings.map((b) => b.bookedBy)].filter(Boolean))].sort(),
    [employees, bookings],
  );
  const hotelOptions = useMemo(
    () =>
      [...new Set([...hotels.map((h) => h.hotelName), ...bookings.map((b) => b.hotelName)].filter(Boolean))].sort(),
    [hotels, bookings],
  );
  const currencyOptions = useMemo(
    () =>
      [
        ...new Set(
          [...currencies.map((c) => c.code), ...bookings.flatMap((b) => [b.totalCurrency, b.hotelCostCurrency])].filter(
            Boolean,
          ),
        ),
      ].sort(),
    [currencies, bookings],
  );
  const bookingSourceOptions = useMemo(
    () =>
      [...new Set(bookings.map((b) => b.bookingSource).filter((s): s is string => Boolean(s?.trim())))].sort((a, b) =>
        a.localeCompare(b),
      ),
    [bookings],
  );

  const filtered = useMemo(() => {
    let list = bookings;
    if (!showArchived) list = list.filter((b) => !b.archived);
    const q = filters.search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (b) =>
          b.clientName.toLowerCase().includes(q) ||
          b.hotelName.toLowerCase().includes(q) ||
          b.bookedBy.toLowerCase().includes(q) ||
          (b.bookingNumber ?? '').toLowerCase().includes(q) ||
          (b.clientPhone ?? '').toLowerCase().includes(q) ||
          (b._id ?? '').toLowerCase().includes(q) ||
          b.notes.toLowerCase().includes(q),
      );
    }
    if (filters.bookedBy) list = list.filter((b) => b.bookedBy === filters.bookedBy);
    if (filters.hotel) list = list.filter((b) => b.hotelName === filters.hotel);
    if (filters.currency) {
      list = list.filter((b) => b.totalCurrency === filters.currency || b.hotelCostCurrency === filters.currency);
    }
    if (filters.bookingSource) {
      list = list.filter((b) =>
        filters.bookingSource === '__none__' ? !b.bookingSource?.trim() : b.bookingSource === filters.bookingSource,
      );
    }
    if (filters.stayStatus) {
      list = list.filter((b) => (b.stayStatus || 'Scheduled') === filters.stayStatus);
    }
    if (filters.mealPlan) {
      list = list.filter((b) =>
        filters.mealPlan === '__none__' ? !b.mealPlan?.trim() : b.mealPlan === filters.mealPlan,
      );
    }
    if (filters.dateFrom) list = list.filter((b) => b.checkIn >= filters.dateFrom);
    if (filters.dateTo) list = list.filter((b) => b.checkIn <= filters.dateTo);
    return list;
  }, [bookings, filters, showArchived]);

  const archivedCount = useMemo(() => bookings.filter((b) => b.archived).length, [bookings]);

  const statusCounts = useMemo(() => {
    let paid = 0;
    let partial = 0;
    let unpaid = 0;
    for (const booking of filtered) {
      const tt = bookingTotals(booking, base, rates);
      if (booking.amountPaid <= 0.001) unpaid += 1;
      else if (tt.remaining <= 0.001) paid += 1;
      else partial += 1;
    }
    return { paid, partial, unpaid };
  }, [filtered, base, rates]);

  const typedRows = useMemo(() => filtered.map((b) => ({ b, t: bookingTotals(b, base, rates) })), [filtered, base, rates]);

  const sorted = useMemo<BookingRow[]>(() => {
    let list = typedRows;
    if (statusTab === 'paid') list = list.filter((x) => x.t.remaining <= 0.001);
    else if (statusTab === 'partial') list = list.filter((x) => x.t.remaining > 0.001 && x.b.amountPaid > 0);
    else if (statusTab === 'unpaid') list = list.filter((x) => x.b.amountPaid <= 0.001);
    const rows = [...list];
    switch (sortSel) {
      case 'checkIn':
        rows.sort((a, z) => a.b.checkIn.localeCompare(z.b.checkIn) || a.b.clientName.localeCompare(z.b.clientName));
        break;
      case 'totalBase':
        rows.sort((a, z) => z.t.totalBase - a.t.totalBase || a.b.clientName.localeCompare(z.b.clientName));
        break;
      case 'clientName':
        rows.sort((a, z) => a.b.clientName.localeCompare(z.b.clientName));
        break;
      default:
        rows.sort((a, z) => z.b.createdAt.localeCompare(a.b.createdAt) || z.b.checkIn.localeCompare(a.b.checkIn));
    }
    return rows;
  }, [typedRows, statusTab, sortSel]);

  const pageCount = useMemo(() => Math.max(1, Math.ceil(sorted.length / PAGE_SIZE)), [sorted.length]);

  const pageItems = useMemo(() => {
    if (pageCount <= 7) return Array.from({ length: pageCount }, (_, i) => i + 1);
    const items: (number | 'gap')[] = [1];
    if (page > 3) items.push('gap');
    const start = Math.max(2, page - 1);
    const end = Math.min(pageCount - 1, page + 1);
    for (let i = start; i <= end; i += 1) items.push(i);
    if (page < pageCount - 2) items.push('gap');
    items.push(pageCount);
    return items;
  }, [page, pageCount]);

  const first = (page - 1) * PAGE_SIZE;
  const pageItemsSlice = sorted.slice(first, first + PAGE_SIZE);

  return {
    bookedByOptions,
    hotelOptions,
    currencyOptions,
    bookingSourceOptions,
    filtered,
    archivedCount,
    statusCounts,
    sorted,
    pageCount,
    pageItems,
    first,
    pageItemsSlice,
  };
}
