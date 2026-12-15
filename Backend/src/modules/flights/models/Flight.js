import { Schema, model } from 'mongoose';
import { configureSchema } from '../../../database/helpers.js';

const flightSchema = new Schema({
  companyId: { type: Schema.Types.ObjectId, ref: 'Company', index: true },
  flightNumber: { type: String },
  clientId: { type: Schema.Types.ObjectId, ref: 'Client', default: null },
  clientName: { type: String, required: true },
  clientPhone: { type: String },
  clientDefaultCountryCode: { type: String },
  airlineId: { type: Schema.Types.ObjectId, ref: 'Airline', default: null },
  pnr: { type: String },
  flightCode: { type: String },
  from: { type: String },
  to: { type: String },
  departureDate: { type: String },
  departureTime: { type: String },
  arrivalTime: { type: String },
  flightType: { type: String, enum: ['one-way', 'round-trip'] },
  returnDate: { type: String },
  returnTime: { type: String },
  ticketClass: { type: String, enum: ['economy', 'business', 'first'] },
  passengers: { type: Number },
  clientPrice: { type: Number },
  clientCurrency: { type: String },
  ticketCost: { type: Number },
  ticketCostCurrency: { type: String },
  ticketPaymentDate: { type: String },
  amountPaid: { type: Number },
  bookedBy: { type: String },
  bookedById: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
  secondEmployee: { type: String },
  secondEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
  profitSplitMode: { type: String, enum: ['single', 'equal', 'manual'] },
  employee1ProfitShare: { type: Number },
  employee2ProfitShare: { type: Number },
  linkedBookingId: { type: Schema.Types.ObjectId, ref: 'Booking', default: null },
  notes: { type: String },
  archived: { type: Boolean },
  createdAt: { type: String },
  updatedAt: { type: String },
});

configureSchema(flightSchema, { listOwnerField: 'bookedById' });

export default model('Flight', flightSchema);
