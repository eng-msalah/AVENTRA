import { Schema, model } from 'mongoose';
import { configureSchema } from '../../../database/helpers.js';

const complimentaryPickupSchema = new Schema(
  {
    carId: { type: Schema.Types.ObjectId, ref: 'Car', default: null },
    driverName: { type: String },
    driverPhone: { type: String },
    from: { type: String },
    to: { type: String },
    date: { type: String },
    time: { type: String },
    internalCost: { type: Number },
    currency: { type: String },
    transferId: { type: Schema.Types.ObjectId, ref: 'Transfer', default: null },
  },
  { strict: false, _id: false },
);

/**
 * FIN-001: monetary amounts must be a finite number >= 0. The fields stay
 * optional (legacy documents may omit them) and accept null as "not set", but a
 * supplied value is guarded here — and, because these are update validators,
 * also enforced on findOneAndUpdate/bulk updates once `runValidators` is on.
 */
function moneyField() {
  return {
    type: Number,
    min: [0, 'Amount must be zero or greater'],
    validate: {
      validator: (v) => v == null || (typeof v === 'number' && Number.isFinite(v)),
      message: 'Amount must be a finite number',
    },
  };
}

const bookingSchema = new Schema({
  companyId: { type: Schema.Types.ObjectId, ref: 'Company', index: true },
  bookingNumber: { type: String },
  clientId: { type: Schema.Types.ObjectId, ref: 'Client', default: null },
  clientName: { type: String, required: true },
  clientPhone: { type: String },
  clientDefaultCountryCode: { type: String },
  hotelName: { type: String, required: true },
  hotelId: { type: Schema.Types.ObjectId, ref: 'Hotel', default: null },
  roomTypeId: { type: String },
  roomTypeName: { type: String },
  hotelBookingNo: { type: String },
  bookingSource: { type: String },
  roomType: { type: String },
  guests: { type: Number },
  rooms: { type: Number },
  numberOfChildren: { type: Number },
  childrenAges: { type: [Number] },
  clientNationality: { type: String },
  /** Public URL of the client's passport / ID photo (see modules/files/routes/uploadRoutes.js). */
  passportPhoto: { type: String },
  companionName: { type: String },
  companionNationality: { type: String },
  complimentaryPickup: { type: complimentaryPickupSchema },
  checkIn: { type: String },
  checkOut: { type: String },
  totalAmount: moneyField(),
  totalCurrency: { type: String },
  hotelCost: moneyField(),
  hotelCostCurrency: { type: String },
  amountPaid: moneyField(),
  bookedBy: { type: String },
  bookedById: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
  secondEmployee: { type: String },
  secondEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
  profitSplitMode: { type: String, enum: ['single', 'equal', 'manual'] },
  employee1ProfitShare: { type: Number },
  employee2ProfitShare: { type: Number },
  hotelPaymentDate: { type: String },
  /**
   * Lifecycle of the reservation after it was created — independent of payment
   * status. Tracks whether the client actually arrived, cancelled ahead of
   * check-in, or simply never showed up. Safe default 'Scheduled' keeps legacy
   * documents (created before this field existed) valid.
   */
  stayStatus: {
    type: String,
    enum: ['Scheduled', 'Checked In', 'Cancelled', 'No Show'],
    default: 'Scheduled',
  },
  /** Optional free-text context shown only when stayStatus === 'Cancelled'. */
  cancellationReason: { type: String },
  notes: { type: String },
  secretCode: { type: String },
  hotelEmailsSent: {
    type: [{
      preparedAt: { type: String },
      preparedBy: { type: String },
      template: { type: String },
      toEmail: { type: String },
      toLabel: { type: String },
      subject: { type: String },
    }],
    default: [],
  },
  /** Set to true once the 48-hour check-in reminder has been sent for this booking. */
  reminderSent: { type: Boolean, default: false },
  archived: { type: Boolean },
  createdAt: { type: String },
  updatedAt: { type: String },
});

configureSchema(bookingSchema, { listOwnerField: 'bookedById' });

bookingSchema.index({ reminderSent: 1, checkIn: 1 });

export default model('Booking', bookingSchema);
