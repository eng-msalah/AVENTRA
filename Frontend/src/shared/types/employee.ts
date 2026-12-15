/**
 * Staff directory, per-employee statistics and the agency profile.
 *
 * Part of the `@/types` barrel - import from `@/types` (never from this
 * file directly) so the public import surface stays stable.
 */

/**
 * A staff member in the agency directory. The Employee document IS the login
 * account since the backend merge: `Employee._id` is both the auth `uid` and
 * the ownership key (`bookedById`/`secondEmployeeId`), so a primary/second
 * snapshot of the name is kept on bookings for historical display.
 */
export interface Employee {
  /** Mongo ObjectId-compatible document id (24-char hex string). */
  _id: string;
  /** Full name, e.g. "Ahmed Hassan". */
  fullName: string;
  /** Optional job title / role, e.g. "Sales Representative". */
  position?: string;
  /** Optional contact phone (digits, +, spaces, dashes allowed). */
  phone?: string;
  /** Country code for phone normalization (e.g. "+20"). */
  defaultCountryCode?: string;
  /** Optional work email. */
  email?: string;
  /**
   * Login-account role ('admin' | 'staff'). Accounts live in the same
   * collection, so the directory payload carries account fields when present.
   */
  role?: string;
  /** Login-account status; deactivated accounts cannot sign in. */
  active?: boolean;
  notes?: string;
  /** Archived employees are hidden from new bookings but keep their history. */
  archived?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface EmployeeStats {
  /** Total bookings linked to this employee (primary or second). */
  total: number;
  /** Counts by payment status (the app's booking status model). */
  byStatus: { paid: number; partial: number; unpaid: number };
  /** Bookings per period bucket, keys depend on the requested range. */
  overTime: { key: string; count: number }[];
  /** Sum of `totalAmount` grouped by the booking's own currency. */
  revenueByCurrency: Record<string, number>;
  /** Sum of `amountPaid` grouped by the booking's own currency. */
  paidByCurrency: Record<string, number>;
  /** Last 10 linked bookings, newest first. */
  recentBookings: EmployeeRecentBooking[];
}

export interface EmployeeRecentBooking {
  _id: string;
  bookingNumber?: string;
  clientName: string;
  hotelName: string;
  checkIn?: string;
  checkOut?: string;
  totalAmount?: number;
  totalCurrency?: string;
  amountPaid?: number;
  status: 'paid' | 'partial' | 'unpaid';
  createdAt?: string;
}

export interface EmployeeStatsResponse {
  ok: boolean;
  employee?: Employee;
  stats?: EmployeeStats;
  code?: string;
  error?: string;
}

export type EmployeeStatsRange = 'monthly' | 'weekly' | 'daily' | 'yearly';
