import type { CurrencyCode, ProfitSplitMode } from './common';

/**
 * Hotel reservations: lifecycle, complimentary pickups, totals and filters.
 *
 * Part of the `@/types` barrel - import from `@/types` (never from this
 * file directly) so the public import surface stays stable.
 */

/**
 * Complimentary airport pickup (free of charge to the client) that is
 * automatically mirrored as a linked Transfer with client price 0. The
 * internal cost is charged against the booking's profit and counted as an
 * operational cost of the assigned car — it is never shown to the client.
 */
export interface ComplimentaryPickup {
  /** Which car performs the pickup (the linked transfer's car). */
  carId: string;
  /** Driver override for this pickup (defaults to the car's driver). */
  driverName?: string;
  driverPhone?: string;
  from: string;
  to: string;
  /** ISO date (yyyy-MM-dd), defaults to the booking's check-in date. */
  date: string;
  /** Pickup time, e.g. "14:30". */
  time: string;
  /** Internal cost charged to the company (same currency as currency). */
  internalCost: number;
  currency: CurrencyCode;
  /** Id of the auto-created linked complimentary-pickup transfer. */
  transferId?: string;
}

/** Lifecycle of a reservation after it was created — independent of payment. */
export type StayStatus = 'Scheduled' | 'Checked In' | 'Cancelled' | 'No Show';

export interface Booking {
  /** Mongo ObjectId-compatible document id (24-char hex string). */
  _id: string;
  /** Auto-generated, unique reference number, e.g. "9302489861" */
  bookingNumber?: string;
  /** Reference to the canonical Client document (source of truth). */
  clientId?: string;
  /** Denormalized snapshot of the linked Client's name (kept for fast reads). */
  clientName: string;
  /** Optional client phone (digits, +, spaces, dashes allowed) */
  clientPhone?: string;
  /** Denormalized client country code for WhatsApp normalization */
  clientDefaultCountryCode?: string;
  hotelName: string;
  /**
   * Reference to the canonical Hotel document (live-linked to the Hotels
   * panel). Optional: legacy free-text hotel names carry no link.
   */
  hotelId?: string;
  /**
   * Reference to the room type within the linked Hotel. Room-type ids are
   * ObjectId-format values generated per hotel document.
   */
  roomTypeId?: string;
  /** Denormalized snapshot of the room type name (kept for fast reads). */
  roomTypeName?: string;
  /** Hotel confirmation/booking reference number, e.g. "BK-88412" */
  hotelBookingNo?: string;
  /** Room type booked, e.g. "Deluxe Sea View" */
  roomType?: string;
  /**
   * Meal plan / board basis, e.g. "Half Board". Auto-filled from the linked
   * hotel room type when created, but editable in the booking form. Missing
   * on legacy bookings (rendered/exported as empty).
   */
  mealPlan?: string;
  /** Where this booking came from, e.g. "Booking.com", "Direct", "Visit Egypt" */
  bookingSource?: string;
  guests: number;
  rooms: number;
  /** Number of children staying (defaults to 0). */
  numberOfChildren?: number;
  /** Ages of the children, one entry per child (defaults to []). */
  childrenAges?: number[];
  /** Client nationality (searchable country list, optional). */
  clientNationality?: string;
  /** Public URL of the client's passport / ID photo (optional). */
  passportPhoto?: string;
  /** Traveling companion of a different nationality (optional). */
  companionName?: string;
  companionNationality?: string;
  /** Free airport pickup linked to this booking (optional). */
  complimentaryPickup?: ComplimentaryPickup;
  /** ISO date (yyyy-MM-dd) */
  checkIn: string;
  /** ISO date (yyyy-MM-dd) */
  checkOut: string;
  /** Amount charged to the client */
  totalAmount: number;
  totalCurrency: CurrencyCode;
  /** Amount paid to the hotel */
  hotelCost: number;
  hotelCostCurrency: CurrencyCode;
  /** Amount the client has paid so far (same currency as totalAmount) */
  amountPaid: number;
  /** Primary employee (booked by).
   *  Name snapshot cached on the record (kept for fast reads/export). The
   *  directory link lives in `bookedById`; legacy free-text names carry no
   *  link, so `bookedBy` remains the source of truth for display. */
  bookedBy: string;
  /** Reference to the canonical Employee document (live-linked to the
   *  Employees panel). Optional: legacy free-text names carry no link. */
  bookedById?: string;
  /** Optional second employee for profit sharing. */
  secondEmployee?: string;
  /** Reference to the canonical Employee document for the second employee. */
  secondEmployeeId?: string;
  /** Profit split mode between bookedBy and secondEmployee. */
  profitSplitMode?: ProfitSplitMode;
  /** Employee 1 (bookedBy) profit share percentage (defaults to 100). */
  employee1ProfitShare?: number;
  /** Employee 2 (secondEmployee) profit share percentage (defaults to 0). */
  employee2ProfitShare?: number;
  /** ISO date (yyyy-MM-dd) */
  hotelPaymentDate: string;
  notes: string;
  /** Security PIN / verification code for the booking (optional). */
  secretCode?: string;
  /** Log of emails prepared (mailto links opened) for this booking's hotel. */
  hotelEmailsSent?: { preparedAt: string; preparedBy: string; template: string; toEmail: string; toLabel?: string; subject: string }[];
  /** Reference to the Inquiry this record was converted from (fast badge lookup). */
  convertedInquiryId?: string;
  /**
   * Actual lifecycle of the reservation after creation — tracks whether the
   * client stayed, cancelled before check-in, or never showed up. Independent
   * of payment status (e.g. a fully-paid booking can still be cancelled).
   * Missing values on legacy bookings default to 'Scheduled' on load.
   */
  stayStatus?: StayStatus;
  /** Optional free-text context shown only when stayStatus is 'Cancelled'. */
  cancellationReason?: string;
  /** Archived bookings are hidden from the active list but keep their history. */
  archived?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface BookingTotals {
  /** Remaining amount in the booking's original currency */
  remaining: number;
  /** Total amount converted to base currency */
  totalBase: number;
  /** Hotel cost converted to base currency */
  costBase: number;
  /** Complimentary pickup internal cost converted to base currency */
  pickupCostBase: number;
  /** Profit (revenue - hotel cost - pickup cost) in base currency */
  profitBase: number;
  /** Amount paid converted to base currency */
  paidBase: number;
  /** Remaining amount converted to base currency */
  remainingBase: number;
}

export type BookingSortKey =
  | 'createdAt'
  | 'clientName'
  | 'hotelName'
  | 'checkIn'
  | 'totalBase'
  | 'profitBase'
  | 'remaining';

export interface BookingFilters {
  search: string;
  bookedBy: string;
  hotel: string;
  currency: string;
  bookingSource: string;
  stayStatus: string;
  mealPlan: string;
  dateFrom: string;
  dateTo: string;
}
