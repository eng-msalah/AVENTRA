import { Schema, model } from 'mongoose';
import { configureSchema } from '../../../database/helpers.js';

const operationalCostSchema = new Schema(
  {
    id: { type: String },
    type: { type: String, enum: ['fuel', 'wash', 'toll', 'parking', 'maintenance', 'other'] },
    description: { type: String },
    amount: { type: Number },
    currency: { type: String },
    date: { type: String },
  },
  { strict: false, _id: false },
);

const carSchema = new Schema({
  companyId: { type: Schema.Types.ObjectId, ref: 'Company', index: true },
  carType: { type: String, required: true },
  plateNumber: { type: String },
  driverName: { type: String },
  driverPhone: { type: String },
  driverEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee', default: null },
  operationalCosts: { type: [operationalCostSchema], default: [] },
  notes: { type: String },
  archived: { type: Boolean },
  createdAt: { type: String },
  updatedAt: { type: String },
});

configureSchema(carSchema);

export default model('Car', carSchema);
