import { Schema, model } from 'mongoose';
import { configureSchema } from '../../../database/helpers.js';

const emailTemplateSchema = new Schema({
  companyId: { type: Schema.Types.ObjectId, ref: 'Company', index: true },
  name: { type: String, required: true },
  kind: { type: String, default: 'booking' },
  subject: { type: String, required: true },
  body: { type: String, required: true },
  subjectAr: { type: String },
  bodyAr: { type: String },
  archived: { type: Boolean },
  createdAt: { type: String },
  updatedAt: { type: String },
});

configureSchema(emailTemplateSchema);

export default model('EmailTemplate', emailTemplateSchema);
