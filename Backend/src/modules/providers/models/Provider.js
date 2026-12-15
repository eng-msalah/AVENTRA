import { Schema, model } from 'mongoose';
import { configureSchema } from '../../../database/helpers.js';

const providerSchema = new Schema({
  companyId: { type: Schema.Types.ObjectId, ref: 'Company', index: true },
  providerName: { type: String, required: true },
  contactPerson: { type: String },
  contactPhone: { type: String },
  notes: { type: String },
  archived: { type: Boolean },
  createdAt: { type: String },
  updatedAt: { type: String },
});

configureSchema(providerSchema);

export default model('Provider', providerSchema);
