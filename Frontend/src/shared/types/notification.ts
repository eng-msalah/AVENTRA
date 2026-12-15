/**
 * In-app notifications and the summaries they embed.
 *
 * Part of the `@/types` barrel - import from `@/types` (never from this
 * file directly) so the public import surface stays stable.
 */

/**
 * Summary of a linked Booking, populated on the notification.
 */
export interface NotificationBooking {
  _id: string;
  bookingNumber?: string;
  clientName?: string;
  hotelName?: string;
  hotelBookingNo?: string;
  bookedBy?: string;
  checkIn?: string;
  checkOut?: string;
  rooms?: number;
  guests?: number;
  totalAmount?: number;
  totalCurrency?: string;
  amountPaid?: number;
}

/**
 * Summary of a linked Client, populated on the notification.
 */
export interface NotificationClient {
  _id: string;
  fullName?: string;
  phone?: string;
  defaultCountryCode?: string;
}

/**
 * Summary of a linked Hotel, populated on the notification.
 */
export interface NotificationHotel {
  _id: string;
  hotelName?: string;
  city?: string;
}

/**
 * A single in-app notification. Notifications are scoped per user and
 * created server-side when an operational record is saved.
 */
export interface Notification {
  _id: string;
  /** Employee._id — the notification recipient (accounts live in `employees`). */
  userId: string;
  /** Notification category. */
  type: string;
  /** Short heading, e.g. "Check-in in 2 days — John Smith". */
  title: string;
  /** Human-readable body with booking details. */
  body: string;
  /** Booking._id (ObjectId ref) — populated with booking summary on fetch. */
  bookingId?: string | NotificationBooking | null;
  recordType?: 'bookings' | 'transfers' | 'excursions' | 'flights';
  recordId?: string;
  recordNumber?: string | null;
  scheduledDate?: string | null;
  scheduledTime?: string | null;
  bookingNumber?: string;
  /** Client._id (ObjectId ref) — populated with client summary on fetch. */
  clientId?: string | NotificationClient | null;
  clientName?: string;
  /** Hotel._id (ObjectId ref) — populated with hotel summary on fetch. */
  hotelId?: string | NotificationHotel | null;
  hotelName?: string;
  checkIn?: string;
  /** Employee phone number for WhatsApp reminder. */
  employeePhone?: string;
  /** Employee country code for phone normalization. */
  employeeCountryCode?: string;
  /** Pre-built WhatsApp URL for quick client messaging. */
  whatsappLink?: string;
  /** Agency (company) WhatsApp number as backup when the employee has no phone. */
  agencyPhone?: string;
  /** Agency country code for phone normalization. */
  agencyCountryCode?: string;
  /** Pre-built WhatsApp URL to the agency (fallback when the employee has no phone on file). */
  agencyWhatsappLink?: string;
  /** Whether the WhatsApp message was sent from this notification. */
  whatsappSent?: boolean;
  /** Whether the user has read/dismissed this notification. */
  read: boolean;
  createdAt: string;
  updatedAt?: string;
}
