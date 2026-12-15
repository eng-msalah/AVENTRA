import { Schema, model } from 'mongoose';
import { configureSchema } from '../../../database/helpers.js';

/**
 * Message templates are keyed by their frontend `id` string (not a Mongo
 * `_id`), so the array is stored as its own collection and replaced by
 * `id` on state saves.
 */
const messageTemplateSchema = new Schema({
  /** Tenant scope — templates are private per company. */
  companyId: { type: Schema.Types.ObjectId, ref: 'Company', index: true },
  id: { type: String, required: true },
  name: { type: String },
  kind: { type: String, enum: ['booking', 'transfer', 'excursion', 'flight', 'both', 'reminder'] },
  message: { type: String },
});

configureSchema(messageTemplateSchema);

export default model('MessageTemplate', messageTemplateSchema);
