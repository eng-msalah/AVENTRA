import { Schema, model } from 'mongoose';
import { configureSchema } from '../../../database/helpers.js';

const excursionTripSchema = new Schema(
  {
    tripType: { type: String },
    tripDate: { type: String },
    tripTime: { type: String },
  },
  { strict: false, _id: false },
);

const excursionSchema = new Schema({
  companyId: { type: Schema.Types.ObjectId, ref: 'Company', index: true },
  excursionNumber: { type: String },
  clientId: { type: Schema.Types.ObjectId, ref: 'Client', default: null },
  clientName: { type: String, required: true },
  clientPhone: { type: String },
  clientDefaultCountryCode: { type: String },
  tripType: { type: String },
  providerId: { type: Schema.Types.ObjectId, ref: 'Provider', default: null },
  tripDate: { type: String },
  tripTime: { type: String },
  guests: { type: Number },
  clientPrice: { type: Number },
  clientCurrency: { type: String },
  providerCost: { type: Number },
  providerCostCurrency: { type: String },
  providerPaymentDate: { type: String },
  amountPaid: { type: Number },
  bookedBy: { type: String },
  bookedById: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
  secondEmployee: { type: String },
  secondEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
  profitSplitMode: { type: String, enum: ['single', 'equal', 'manual'] },
  employee1ProfitShare: { type: Number },
  employee2ProfitShare: { type: Number },
  linkedBookingId: { type: Schema.Types.ObjectId, ref: 'Booking', default: null },
  hotelName: { type: String },
  roomNumber: { type: String },
  trips: { type: [excursionTripSchema], default: undefined },
  notes: { type: String },
  archived: { type: Boolean },
  createdAt: { type: String },
  updatedAt: { type: String },
});

configureSchema(excursionSchema, { listOwnerField: 'bookedById' });

export default model('Excursion', excursionSchema);
