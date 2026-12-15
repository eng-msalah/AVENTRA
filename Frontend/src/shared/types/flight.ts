import type { CurrencyCode, ProfitSplitMode } from './common';

/**
 * Flights, tickets and the airlines selling them.
 *
 * Part of the `@/types` barrel - import from `@/types` (never from this
 * file directly) so the public import surface stays stable.
 */

/** A company/person supplying flight tickets. */
export interface Airline {
  /** Mongo ObjectId-compatible document id (24-char hex string). */
  _id: string;
  /** Company / brand name, e.g. "EgyptAir" */
  airlineName: string;
  /** Optional contact person name */
  contactPerson?: string;
  /** Optional contact phone */
  contactPhone?: string;
  /** Country code for phone normalization (e.g. "+20"). */
  defaultCountryCode?: string;
  notes?: string;
  /** Archived airlines are hidden from new flights but keep their history */
  archived?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface Flight {
  /** Mongo ObjectId-compatible document id (24-char hex string). */
  _id: string;
  /** Auto-generated, unique reference number, e.g. "9302489861" */
  flightNumber?: string;
  /** Reference to the canonical Client document (source of truth). */
  clientId?: string;
  /** Denormalized snapshot of the linked Client's name (kept for fast reads). */
  clientName: string;
  /** Optional client phone (digits, +, spaces, dashes allowed) */
  clientPhone?: string;
  /** Denormalized client country code for WhatsApp normalization */
  clientDefaultCountryCode?: string;
  /** Which airline sells this ticket (live-linked to the Airlines panel) */
  airlineId: string;
  /** Airline booking reference / PNR, e.g. "ABCDEF" */
  pnr?: string;
  /** Airline flight code, e.g. "MS555" */
  flightCode?: string;
  /** Departure city / airport */
  from: string;
  /** Arrival city / airport */
  to: string;
  /** ISO date (yyyy-MM-dd) */
  departureDate: string;
  /** Time of departure, e.g. "14:30" */
  departureTime: string;
  /** Time of arrival (optional), e.g. "18:45" */
  arrivalTime?: string;
  /** Trip type: one-way or round-trip (optional, defaults to one-way). */
  flightType?: 'one-way' | 'round-trip';
  /** ISO date (yyyy-MM-dd) of the return leg (round-trip only). */
  returnDate?: string;
  /** Return leg departure time, e.g. "09:15" (round-trip only). */
  returnTime?: string;
  /** Ticket class booked (economy / business / first, optional). */
  ticketClass?: 'economy' | 'business' | 'first';
  passengers: number;
  /** Amount charged to the client */
  clientPrice: number;
  clientCurrency: CurrencyCode;
  /** Cost charged by the airline for the ticket(s) */
  ticketCost: number;
  ticketCostCurrency: CurrencyCode;
  /** ISO date (yyyy-MM-dd) the airline was / will be paid */
  ticketPaymentDate: string;
  /** Amount the client has paid so far (same currency as clientPrice) */
  amountPaid: number;
  /** Primary employee (booked by). */
  bookedBy: string;
  /** Reference to the canonical Employee document for bookedBy. */
  bookedById?: string;
  /** Optional second employee for profit sharing. */
  secondEmployee?: string;
  /** Reference to the canonical Employee document for secondEmployee. */
  secondEmployeeId?: string;
  /** Profit split mode between bookedBy and secondEmployee. */
  profitSplitMode?: ProfitSplitMode;
  /** Employee 1 (bookedBy) profit share percentage (defaults to 100). */
  employee1ProfitShare?: number;
  /** Employee 2 (secondEmployee) profit share percentage (defaults to 0). */
  employee2ProfitShare?: number;
  /** Optional: reference to a Booking this flight is linked to */
  linkedBookingId?: string;
  /** Reference to the Inquiry this record was converted from (fast badge lookup). */
  convertedInquiryId?: string;
  notes: string;
  /** Archived flights are hidden from the active list but keep their history. */
  archived?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface FlightTotals {
  /** Client price converted to base currency */
  priceBase: number;
  /** Ticket cost converted to base currency */
  costBase: number;
  /** Profit (price - cost) in base currency */
  profitBase: number;
  /** Amount paid converted to base currency */
  paidBase: number;
  /** Remaining amount in the flight's original currency */
  remaining: number;
  /** Remaining amount converted to base currency */
  remainingBase: number;
}

export interface FlightFilters {
  search: string;
  airlineId: string;
  bookedBy: string;
  currency: string;
  dateFrom: string;
  dateTo: string;
}

export type FlightSortKey =
  | 'createdAt'
  | 'clientName'
  | 'departureDate'
  | 'priceBase'
  | 'remainingBase';
