import { Schema, model } from 'mongoose';
import { configureSchema } from '../../../database/helpers.js';

const convertedSchema = new Schema(
  {
    kind: { type: String },
    id: { type: String },
  },
  { strict: false, _id: false },
);

const inquirySchema = new Schema({
  companyId: { type: Schema.Types.ObjectId, ref: 'Company', index: true },
  clientId: { type: Schema.Types.ObjectId, ref: 'Client', default: null },
  clientName: { type: String },
  clientPhone: { type: String },
  clientDefaultCountryCode: { type: String },
  clientNationality: { type: String },
  inquiryType: { type: String },
  hotelId: { type: Schema.Types.ObjectId, ref: 'Hotel', default: null },
  hotelName: { type: String },
  roomTypeId: { type: String },
  roomType: { type: String },
  desiredCheckIn: { type: String },
  desiredCheckOut: { type: String },
  numberOfGuests: { type: Number },
  numberOfRooms: { type: Number },
  amountPaid: { type: Number },
  hotelPaymentDate: { type: String },
  notes: { type: String },
  status: { type: String },
  lostReason: { type: String },
  assignedTo: { type: String },
  assignedToId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
  converted: { type: convertedSchema, default: undefined },
  archived: { type: Boolean },
  createdAt: { type: String },
  updatedAt: { type: String },
});

configureSchema(inquirySchema);

inquirySchema.index({ companyId: 1, assignedToId: 1, status: 1 });

export default model('Inquiry', inquirySchema);