import { Schema, model } from 'mongoose';
import { configureSchema } from '../../../database/helpers.js';

const citySchema = new Schema({
  companyId: { type: Schema.Types.ObjectId, ref: 'Company', index: true },
  nameEn: { type: String, required: true },
  nameAr: { type: String },
  createdAt: { type: String },
  updatedAt: { type: String },
});

configureSchema(citySchema);

export default model('City', citySchema);
