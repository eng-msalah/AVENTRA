import type { CurrencyCode } from './common';

/**
 * Ground transfers between two points, with their totals and filters.
 *
 * Part of the `@/types` barrel - import from `@/types` (never from this
 * file directly) so the public import surface stays stable.
 */

export type TransferServiceType = 'VIP' | 'regular';

export interface Transfer {
  /** Mongo ObjectId-compatible document id (24-char hex string). */
  _id: string;
  /** Auto-generated, unique reference number, e.g. "9302489861" */
  transferNumber?: string;
  /** Reference to the canonical Client document (source of truth). */
  clientId?: string;
  /** Denormalized snapshot of the linked Client's name (kept for fast reads). */
  clientName: string;
  /** Optional client phone (digits, +, spaces, dashes allowed) */
  clientPhone?: string;
  /** Denormalized client country code for WhatsApp normalization */
  clientDefaultCountryCode?: string;
  /** Short service description, e.g. "Airport transfer" */
  serviceDescription: string;
  from: string;
  to: string;
  carType: string;
  /** Which car performed this trip (a transfer is always linked to a car) */
  carId: string;
  /** Optional driver override for this trip (defaults to the car's driver) */
  driverName?: string;
  /** Optional driver phone for contacting the driver */
  driverPhone?: string;
  /** Reference to the canonical Employee document for the driver. */
  driverEmployeeId?: string;
  serviceType: TransferServiceType;
  /** ISO date (yyyy-MM-dd) */
  date: string;
  /** Time of pickup, e.g. "14:30" */
  timeFrom: string;
  /** Time of drop-off (optional), e.g. "18:00" */
  timeTo: string;
  /** Free-text waiting duration, e.g. "2 hours" */
  waitingDuration: string;
  /** Amount charged to the client */
  price: number;
  currency: CurrencyCode;
  /** Amount the client has paid so far (same currency as price) */
  paidAmount: number;
  /** Optional: reference to a Booking this transfer is linked to */
  linkedBookingId?: string;
  /** Reference to the Inquiry this record was converted from (fast badge lookup). */
  convertedInquiryId?: string;
  /** Primary employee (booked by) — name snapshot cached for fast reads. */
  bookedBy?: string;
  /** Reference to the canonical Employee document for bookedBy. Drives
   *  ownership scoping (salespersons see/edit only their own transfers). */
  bookedById?: string;
  /** 'complimentary_pickup' marks a free airport pickup auto-created from a booking. */
  origin?: 'regular' | 'complimentary_pickup';
  /**
   * Internal revenue (same currency as `price`) credited to the car/driver for
   * a complimentary-pickup transfer. Client price stays 0 (free to the client);
   * this value represents the internal "sale" from the Booking side to the
   * Car/Transfers side. Staff-only — never shown on client-facing documents.
   */
  internalRevenue?: number;
  notes: string;
  /** Archived transfers are hidden from the active list but keep their history. */
  archived?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface TransferTotals {
  /** Price converted to base currency */
  priceBase: number;
  /** Paid amount converted to base currency */
  paidBase: number;
  /** Remaining amount in the transfer's original currency */
  remaining: number;
  /** Remaining amount converted to base currency */
  remainingBase: number;
}

export interface TransferFilters {
  search: string;
  serviceType: '' | TransferServiceType;
  currency: string;
  carId: string;
  driver: string;
  dateFrom: string;
  dateTo: string;
}

export type TransferSortKey =
  | 'createdAt'
  | 'clientName'
  | 'driverName'
  | 'date'
  | 'priceBase'
  | 'remainingBase';
