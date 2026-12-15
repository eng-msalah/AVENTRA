import { Schema, model } from 'mongoose';
import { configureSchema } from '../../../database/helpers.js';

/** Fixed ObjectId that anchors the single Settings document. */
export const SETTINGS_ID = '000000000000000000000001';

const settingsSchema = new Schema({
  /** Tenant scope — one settings document per company (branding + prefs). */
  companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true },
  baseCurrency: { type: String },
  lang: { type: String },
  customCurrencies: { type: [Schema.Types.Mixed], default: undefined },
  agency: { type: Schema.Types.Mixed },
  defaultCountryCode: { type: String },
  whatsappDelaySeconds: { type: Number },
  termsAndConditions: { type: Schema.Types.Mixed },
  hotelMarkup: { type: Schema.Types.Mixed },
});

configureSchema(settingsSchema, { includeId: false });

// One settings/branding document per company.
settingsSchema.index({ companyId: 1 }, { unique: true });

export default model('Settings', settingsSchema);
