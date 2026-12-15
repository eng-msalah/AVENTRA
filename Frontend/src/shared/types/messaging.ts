/**
 * Message templates, email templates and WhatsApp sending.
 *
 * Part of the `@/types` barrel - import from `@/types` (never from this
 * file directly) so the public import surface stays stable.
 */

/** Which records a message template applies to. */
export type TemplateKind = 'booking' | 'transfer' | 'excursion' | 'flight' | 'inquiry' | 'both' | 'reminder';

/** A reusable WhatsApp message template with {placeholder} variables. */
export interface MessageTemplate {
  id: string;
  /** User-facing label, e.g. "Payment Reminder" */
  name: string;
  /** Applies to bookings, transfers, or both */
  kind: TemplateKind;
  /** Message body with {placeholders} that get auto-filled per client */
  message: string;
  /** Optional Arabic body, used (with the same placeholders) when the UI is in Arabic; falls back to `message`. */
  messageAr?: string;
}

/** Metadata record of a WhatsApp message that was opened/sent. */
export interface MessageLogEntry {
  id: string;
  /** ISO timestamp of when the link was opened */
  createdAt: string;
  clientName: string;
  /** The recipient phone number (normalized, without +) */
  phone: string;
  templateName: string;
  kind: 'booking' | 'transfer' | 'excursion' | 'flight' | 'inquiry';
  referenceNumber?: string;
  status: 'sent' | 'skipped' | 'failed' | 'no-phone';
}

/** A normalized recipient ready for the send modals. */
export interface WhatsAppRecipient {
  id: string;
  kind: 'booking' | 'transfer' | 'excursion' | 'flight' | 'inquiry';
  clientName: string;
  /** Normalized international number without "+", or null when missing/invalid */
  phone: string | null;
  /** Original phone as stored on the record */
  rawPhone: string;
  referenceNumber?: string;
  /** Placeholder values keyed by placeholder name for this recipient */
  data: Record<string, string>;
  /** Photos of the linked hotel, shown/sent alongside the WhatsApp message. */
  hotelPhotos?: { url: string; caption?: string }[];
  /** Hotel name of the linked hotel (for the photos banner). */
  hotelName?: string;
}

/** A customizable email template for hotel communication. */
export interface EmailTemplate {
  _id: string;
  name: string;
  /** Which entity type this template applies to */
  kind: TemplateKind;
  /** Subject template in English with {placeholders} */
  subject: string;
  /** Body template in English with {placeholders} */
  body: string;
  /** Subject template in Arabic with {placeholders} */
  subjectAr?: string;
  /** Body template in Arabic with {placeholders} */
  bodyAr?: string;
  archived?: boolean;
  createdAt: string;
  updatedAt?: string;
}
