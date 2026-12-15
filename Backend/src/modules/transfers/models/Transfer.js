import { Schema, model } from 'mongoose';
import { configureSchema } from '../../../database/helpers.js';

const transferSchema = new Schema({
  companyId: { type: Schema.Types.ObjectId, ref: 'Company', index: true },
  transferNumber: { type: String },
  clientId: { type: Schema.Types.ObjectId, ref: 'Client', default: null },
  clientName: { type: String, required: true },
  clientPhone: { type: String },
  clientDefaultCountryCode: { type: String },
  serviceDescription: { type: String },
  from: { type: String },
  to: { type: String },
  carType: { type: String },
  carId: { type: Schema.Types.ObjectId, ref: 'Car', default: null },
  driverName: { type: String },
  driverPhone: { type: String },
  driverEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
  serviceType: { type: String, enum: ['VIP', 'regular'] },
  date: { type: String },
  timeFrom: { type: String },
  timeTo: { type: String },
  waitingDuration: { type: String },
  price: { type: Number },
  currency: { type: String },
  paidAmount: { type: Number },
  linkedBookingId: { type: Schema.Types.ObjectId, ref: 'Booking', default: null },
  /** Primary employee (booked by). Name snapshot cached for fast reads/export. */
  bookedBy: { type: String },
  /** Reference to the canonical Employee document for bookedBy. Used for
   *  ownership scoping: salespersons only see/edit their own transfers. */
  bookedById: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
  origin: { type: String, enum: ['regular', 'complimentary_pickup'] },
  internalRevenue: { type: Number },
  notes: { type: String },
  archived: { type: Boolean },
  createdAt: { type: String },
  updatedAt: { type: String },
});

configureSchema(transferSchema, { listOwnerField: 'bookedById' });

export default model('Transfer', transferSchema);
