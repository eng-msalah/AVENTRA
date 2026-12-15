import { Schema, model } from 'mongoose';
import { configureSchema } from '../../../database/helpers.js';

const rolesSchema = new Schema({
  /** Tenant scope — one roles document per company. */
  companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true },
  /** Reusable position / role names (presets + custom). */
  roles: { type: [String], default: [] },
});

configureSchema(rolesSchema, { includeId: false });

// One roles document per company.
rolesSchema.index({ companyId: 1 }, { unique: true });

export default model('Roles', rolesSchema);