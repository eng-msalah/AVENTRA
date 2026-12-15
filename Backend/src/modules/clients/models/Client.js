import { Schema, model } from 'mongoose';
import { configureSchema, isObjectIdHex } from '../../../database/helpers.js';

const clientSchema = new Schema({
  /** Tenant scope — clients are private per company. */
  companyId: { type: Schema.Types.ObjectId, ref: 'Company', index: true },
  _id: {
    type: Schema.Types.ObjectId,
    validate: (v) => (typeof v === 'string' ? isObjectIdHex(v) : true),
  },
  fullName: { type: String, required: true },
  phone: { type: String },
  defaultCountryCode: { type: String },
  phoneNormalized: { type: String },
  nationality: { type: String },
  companionName: { type: String },
  companionNationality: { type: String },
  notes: { type: String },
  /** Employee who originally created this client record. Drives edit/delete
   *  scoping: salespersons may only modify clients they created themselves.
   *  Legacy records (null/absent) are admin-editable until reviewed. */
  createdById: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
  archived: { type: Boolean },
  createdAt: { type: String },
  updatedAt: { type: String },
});

configureSchema(clientSchema);

export default model('Client', clientSchema);
