/**
 * Leads (inquiries) and their conversion into service records.
 *
 * Part of the `@/types` barrel - import from `@/types` (never from this
 * file directly) so the public import surface stays stable.
 */

/** What kind of service an inquiry (lead) is about. */
export type InquiryType = 'hotel' | 'transfer' | 'excursion' | 'flight' | 'other';

/** Lifecycle state of an inquiry / lead. */
export type InquiryStatus = 'new' | 'contacted' | 'quoted' | 'won' | 'lost';

/** The service record an inquiry was converted into. */
export type InquiryConvertKind = 'booking' | 'transfer' | 'excursion' | 'flight';

/**
 * A lead / inquiry — a client asking about a service before anything is
 * booked. Linking pattern mirrors the other records: `clientId` points at the
 * canonical Client document (source of truth) while `clientName`/`clientPhone`
 * are denormalized snapshots kept for fast reads. When an inquiry converts, a
 * real Booking / Transfer / Excursion / Flight is created from it, this record
 * moves to `won` and `converted` holds the link (the converted record reflects
 * the reverse link in its `convertedInquiryId`).
 */
export interface Inquiry {
  /** Mongo ObjectId-compatible document id (24-char hex string). */
  _id: string;
  /** Reference to the canonical Client document (source of truth). */
  clientId?: string;
  /** Denormalized snapshot of the linked Client's name (kept for fast reads). */
  clientName: string;
  /** Optional client phone (digits, +, spaces, dashes allowed). */
  clientPhone?: string;
  /** Denormalized client country code for WhatsApp normalization. */
  clientDefaultCountryCode?: string;
  /** Client nationality snapshot (optional). */
  clientNationality?: string;
  /** What the client is asking about — drives which convert target is offered. */
  inquiryType: InquiryType;
  /** Reference to the linked Hotel document (hotel inquiries only). */
  hotelId?: string;
  /** Cached hotel name — set for custom/manual hotels, else snapshot of the linked Hotel. */
  hotelName?: string;
  /** Reference to the room type within the linked Hotel (hotel inquiries only). */
  roomTypeId?: string;
  /** Display name of the room type — set for custom/manual picks. */
  roomType?: string;
  /** ISO date (yyyy-MM-dd) — requested check-in / start of service. */
  desiredCheckIn?: string;
  /** ISO date (yyyy-MM-dd) — requested check-out (hotel inquiries only). */
  desiredCheckOut?: string;
  /** Number of guests the inquiry is for. */
  numberOfGuests?: number;
  /** Number of rooms (hotel inquiries only). */
  numberOfRooms?: number;
  /** Amount the client already paid toward the hotel (hotel inquiries only). */
  amountPaid?: number;
  /** Date the hotel payment was/will be made (hotel inquiries only). */
  hotelPaymentDate?: string;
  notes: string;
  status: InquiryStatus;
  /** Why the lead was lost (set when status = `lost`). */
  lostReason?: string;
  /** Primary assigned employee — name snapshot cached for fast reads. */
  assignedTo: string;
  /** Reference to the canonical Employee document for assignedTo. */
  assignedToId?: string;
  /** The converted service record built from this lead (set when status = won). */
  converted?: { kind: InquiryConvertKind; id: string };
  /** Archived inquiries are hidden from the active list but keep their history. */
  archived?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface InquiryFilters {
  search: string;
  status: '' | InquiryStatus;
  inquiryType: '' | InquiryType;
  assignedTo: string;
  dateFrom: string;
  dateTo: string;
}

export type InquirySortKey = 'createdAt' | 'clientName' | 'desiredCheckIn' | 'status';
