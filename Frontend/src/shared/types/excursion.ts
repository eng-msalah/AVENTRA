import type { CurrencyCode, ProfitSplitMode } from './common';

/**
 * Excursions, their multi-stop itineraries and the providers running them.
 *
 * Part of the `@/types` barrel - import from `@/types` (never from this
 * file directly) so the public import surface stays stable.
 */

/** A company/person supplying excursion trips (safari, Nile cruise, ...). */
export interface ExcursionProvider {
  /** Mongo ObjectId-compatible document id (24-char hex string). */
  _id: string;
  /** Company / brand name, e.g. "Sunrise Safaris" */
  providerName: string;
  /** Optional contact person name */
  contactPerson?: string;
  /** Optional contact phone */
  contactPhone?: string;
  /** Country code for phone normalization (e.g. "+20"). */
  defaultCountryCode?: string;
  notes?: string;
  /** Archived providers are hidden from new excursions but keep their history */
  archived?: boolean;
  createdAt: string;
  updatedAt?: string;
}

/** A single stop of an excursion itinerary (multi-stop / multi-day tours). */
export interface ExcursionTrip {
  /** Trip type / destination, e.g. "Pyramids & Sphinx". */
  tripType: string;
  /** ISO date (yyyy-MM-dd). */
  tripDate: string;
  /** Time of departure, e.g. "08:00". */
  tripTime: string;
}

export interface Excursion {
  /** Mongo ObjectId-compatible document id (24-char hex string). */
  _id: string;
  /** Auto-generated, unique reference number, e.g. "9302489861" */
  excursionNumber?: string;
  /** Reference to the canonical Client document (source of truth). */
  clientId?: string;
  /** Denormalized snapshot of the linked Client's name (kept for fast reads). */
  clientName: string;
  /** Optional client phone (digits, +, spaces, dashes allowed) */
  clientPhone?: string;
  /** Denormalized client country code for WhatsApp normalization */
  clientDefaultCountryCode?: string;
  /** Primary trip type, e.g. "Pyramids & Sphinx" (editable dropdown, remembered). */
  tripType: string;
  /** Which provider runs this excursion (live-linked to the Providers panel) */
  providerId: string;
  /** ISO date (yyyy-MM-dd) */
  tripDate: string;
  /** Time of departure, e.g. "08:00" */
  tripTime: string;
  guests: number;
  /** Amount charged to the client */
  clientPrice: number;
  clientCurrency: CurrencyCode;
  /** Cost charged by the provider */
  providerCost: number;
  providerCostCurrency: CurrencyCode;
  /** ISO date (yyyy-MM-dd) the provider was / will be paid */
  providerPaymentDate: string;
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
  /** Optional: reference to a Booking this excursion is linked to */
  linkedBookingId?: string;
  /** Reference to the Inquiry this record was converted from (fast badge lookup). */
  convertedInquiryId?: string;
  /** Hotel name where the client is staying during this excursion */
  hotelName?: string;
  /** Room number at the hotel */
  roomNumber?: string;
  /** Multi-stop / multi-day itinerary. When present it drives all displays;
   *  the primary `tripType`/`tripDate`/`tripTime` fields mirror the first stop. */
  trips?: ExcursionTrip[];
  notes: string;
  /** Archived excursions are hidden from the active list but keep their history. */
  archived?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface ExcursionTotals {
  /** Client price converted to base currency */
  priceBase: number;
  /** Provider cost converted to base currency */
  costBase: number;
  /** Profit (price - cost) in base currency */
  profitBase: number;
  /** Amount paid converted to base currency */
  paidBase: number;
  /** Remaining amount in the excursion's original currency */
  remaining: number;
  /** Remaining amount converted to base currency */
  remainingBase: number;
}

export interface ExcursionFilters {
  search: string;
  tripType: string;
  providerId: string;
  bookedBy: string;
  currency: string;
  dateFrom: string;
  dateTo: string;
}

export type ExcursionSortKey =
  | 'createdAt'
  | 'clientName'
  | 'tripDate'
  | 'priceBase'
  | 'remainingBase';
