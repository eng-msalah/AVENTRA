import { Schema, model } from 'mongoose';
import { configureSchema } from '../../../database/helpers.js';

const airlineSchema = new Schema({
  companyId: { type: Schema.Types.ObjectId, ref: 'Company', index: true },
  airlineName: { type: String, required: true },
  contactPerson: { type: String },
  contactPhone: { type: String },
  notes: { type: String },
  archived: { type: Boolean },
  createdAt: { type: String },
  updatedAt: { type: String },
});

configureSchema(airlineSchema);

export default model('Airline', airlineSchema);
