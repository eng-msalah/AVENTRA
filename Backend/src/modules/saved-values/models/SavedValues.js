import { Schema, model } from 'mongoose';
import { configureSchema } from '../../../database/helpers.js';

/** Fixed ObjectId that anchors the single SavedValues document. */
export const SAVED_VALUES_ID = '000000000000000000000002';

const savedValuesSchema = new Schema({
  /** Tenant scope — one saved-values document per company. */
  companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true },
  clientNames: { type: [String], default: [] },
  hotelNames: { type: [String], default: [] },
  employeeNames: { type: [String], default: [] },
  driverNames: { type: [String], default: [] },
  carModels: { type: [String], default: [] },
  tripTypes: { type: [String], default: [] },
  bookingSources: { type: [String], default: [] },
  fromLocations: { type: [String], default: [] },
  toLocations: { type: [String], default: [] },
});

configureSchema(savedValuesSchema, { includeId: false });

// One saved-values document per company.
savedValuesSchema.index({ companyId: 1 }, { unique: true });

export default model('SavedValues', savedValuesSchema);
