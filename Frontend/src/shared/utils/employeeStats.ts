import type { Booking, CurrencyCode, Employee } from '@/shared/types';
import type { RateMap } from '@/shared/utils/finance/currency';
import { bookingTotals } from '@/shared/utils/finance/bookingTotals';
import { bookingProfitSplit } from '@/shared/utils/finance/bookingSplit';

export interface EmployeeStats {
  /** Bookings this employee is assigned to (as primary or second employee). */
  bookingsCount: number;
  /** The employee's cumulative profit share in EGP (0 when a rate is missing). */
  profitEGP: number;
  /** The employee's cumulative profit share in USD (0 when a rate is missing). */
  profitUSD: number;
}

/**
 * Whether a booking is linked to this employee. Id links (the directory) are
 * authoritative; legacy bookings carry no id, so the cached name snapshot is
 * matched as a fallback.
 */
export function isEmployeeBooking(employee: Employee, b: Booking): boolean {
  return (
    b.bookedById === employee._id ||
    b.bookedBy === employee.fullName ||
    b.secondEmployeeId === employee._id ||
    b.secondEmployee === employee.fullName
  );
}

export function employeeStats(
  employee: Employee,
  bookings: Booking[],
  base: CurrencyCode,
  rates: RateMap,
): EmployeeStats {
  let bookingsCount = 0;
  let profitEGP = 0;
  let profitUSD = 0;
  for (const b of bookings) {
    const isPrimary =
      b.bookedById === employee._id ||
      (b.bookedBy && b.bookedBy === employee.fullName);
    const isSecond =
      b.secondEmployeeId === employee._id ||
      (b.secondEmployee && b.secondEmployee === employee.fullName);
    if (!isPrimary && !isSecond) continue;
    bookingsCount += 1;
    const { profitBase } = bookingTotals(b, base, rates);
    const split = bookingProfitSplit(b, profitBase, base, rates);
    if (isPrimary) {
      profitEGP += split.amount1EGP ?? 0;
      profitUSD += split.amount1USD ?? 0;
    }
    if (isSecond) {
      profitEGP += split.amount2EGP ?? 0;
      profitUSD += split.amount2USD ?? 0;
    }
  }
  return { bookingsCount, profitEGP, profitUSD };
}

export function linkedBookingsCount(
  employees: Employee[],
  bookings: Booking[],
): number {
  const ids = new Set(employees.map((e) => e._id));
  const names = new Set(employees.map((e) => e.fullName));
  return bookings.filter(
    (b) =>
      (b.bookedById && ids.has(b.bookedById)) ||
      (b.secondEmployeeId && ids.has(b.secondEmployeeId)) ||
      (b.bookedBy && names.has(b.bookedBy)) ||
      (b.secondEmployee && names.has(b.secondEmployee)),
  ).length;
}
