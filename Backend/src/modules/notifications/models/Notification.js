import { Schema, model } from 'mongoose';
import { configureSchema } from '../../../database/helpers.js';

const notificationSchema = new Schema({
  /** Tenant scope — notifications are only visible within their company. */
  companyId: { type: Schema.Types.ObjectId, ref: 'Company', index: true },
  /** The recipient Employee (Employee._id — accounts live in `employees`). */
  userId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
  /** Notification category. Only "client arriving in 2 days" is produced. */
  type: {
    type: String,
    required: true,
    enum: ['check_in_reminder', 'booking_created', 'transfer_created', 'excursion_created', 'flight_created'],
  },
  /** Short heading, e.g. "Check-in in 2 days". */
  title: { type: String, required: true },
  /** Human-readable body with booking details. */
  body: { type: String, required: true },
  /** Reference to the Booking that triggered this notification. */
  bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', default: null },
  /** Operational source record for create-time notifications. */
  recordType: { type: String, enum: ['bookings', 'transfers', 'excursions', 'flights'] },
  recordId: { type: Schema.Types.ObjectId },
  recordNumber: { type: String },
  scheduledDate: { type: String },
  scheduledTime: { type: String },
  /** Booking number for display. */
  bookingNumber: { type: String },
  /** Reference to the Client — populated on fetch for live name resolution. */
  clientId: { type: Schema.Types.ObjectId, ref: 'Client', default: null },
  /** Client name for display (denormalized snapshot). */
  clientName: { type: String },
  /** Reference to the Hotel — populated on fetch for live name resolution. */
  hotelId: { type: Schema.Types.ObjectId, ref: 'Hotel', default: null },
  /** Hotel name for display (denormalized snapshot). */
  hotelName: { type: String },
  /** Check-in date for display (yyyy-MM-dd). */
  checkIn: { type: String },
  /** Employee phone number for WhatsApp reminder. */
  employeePhone: { type: String },
  /** Employee country code for phone normalization (e.g. "+20"). */
  employeeCountryCode: { type: String },
  /** Pre-built WhatsApp link the employee can use to message the client. */
  whatsappLink: { type: String },
  /** Agency (company) WhatsApp number as backup when the employee has no phone. */
  agencyPhone: { type: String },
  /** Agency country code for phone normalization (e.g. "+20"). */
  agencyCountryCode: { type: String },
  /** Pre-built WhatsApp link to the agency (fallback when the employee has no phone on file). */
  agencyWhatsappLink: { type: String },
  /** Whether the WhatsApp message was sent from this notification. */
  whatsappSent: { type: Boolean, default: false },
  /** Whether the user has read/dismissed this notification. */
  read: { type: Boolean, default: false },
  createdAt: { type: Date },
  updatedAt: { type: Date },
});

configureSchema(notificationSchema);

// Notification identity is (companyId, bookingId, type): the tenant is part of
// the dedupe key rather than inferred from the payload (TENANT-004). bookingId
// is a globally unique Booking ObjectId that already implies its company, but
// including companyId makes the scope explicit so a wrong/absent tenant can
// never match another company's card.
//
// Exactly ONE "client arriving in 2 days" card per booking, regardless of how
// many admin recipients the company has. Three code paths call
// processSingleBooking concurrently (CRUD afterSave, startup cron, scheduled
// cron) — this index makes duplicates impossible at the database level.
//
// The partial filter indexes only booking-scoped reminders (bookingId is an
// ObjectId), so free-standing notifications are not constrained by this key.
notificationSchema.index(
  { companyId: 1, bookingId: 1, type: 1 },
  {
    unique: true,
    name: 'uq_notifications_companyId_bookingId_type',
    partialFilterExpression: { bookingId: { $type: 'objectId' } },
  },
);

notificationSchema.index(
  { companyId: 1, recordType: 1, recordId: 1 },
  {
    unique: true,
    name: 'uq_notifications_companyId_recordType_recordId',
    partialFilterExpression: { recordId: { $type: 'objectId' } },
  },
);

export default model('Notification', notificationSchema);
