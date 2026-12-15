import { Schema, model } from 'mongoose';
import { configureSchema } from '../../../database/helpers.js';

const roomTypeSchema = new Schema(
  {
    id: { type: String },
    name: { type: String },
    cost: { type: Number },
    costCurrency: { type: String },
    pricingBasis: { type: String, enum: ['night', 'person'] },
    mealPlan: { type: String },
    maxOccupancy: { type: Number },
    notes: { type: String },
    expiresAt: { type: String },
    pricePeriods: {
      type: [
        {
          id: { type: String },
          startDate: { type: String },
          endDate: { type: String },
          cost: { type: Number },
          costCurrency: { type: String },
        },
      ],
      default: [],
    },
  },
  { strict: false, _id: false },
);

const photoSchema = new Schema(
  {
    id: { type: String },
    url: { type: String },
    caption: { type: String },
  },
  { strict: false, _id: false },
);

const markupSchema = new Schema(
  {
    mode: { type: String, enum: ['percentage', 'fixed'] },
    value: { type: Number },
  },
  { strict: false, _id: false },
);

const emailEntrySchema = new Schema(
  {
    label: { type: String },
    address: { type: String },
  },
  { strict: false, _id: false },
);

const rateSheetSchema = new Schema(
  {
    id: { type: String },
    name: { type: String },
    url: { type: String },
    kind: { type: String, enum: ['link', 'pdf'] },
    createdAt: { type: String },
    expiresAt: { type: String },
  },
  { strict: false, _id: false },
);

const hotelSchema = new Schema({
  companyId: { type: Schema.Types.ObjectId, ref: 'Company', index: true },
  hotelName: { type: String, required: true },
  city: { type: String },
  phone: { type: String },
  emails: { type: [emailEntrySchema], default: [] },
  contactPerson: { type: String },
  roomTypes: { type: [roomTypeSchema], default: [] },
  markupOverride: { type: markupSchema },
  photos: { type: [photoSchema], default: [] },
  rateSheets: { type: [rateSheetSchema], default: [] },
  notes: { type: String },
  archived: { type: Boolean },
  expiresAt: { type: String },
  createdAt: { type: String },
  updatedAt: { type: String },
});

configureSchema(hotelSchema);

export default model('Hotel', hotelSchema);
