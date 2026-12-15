import type { Car, CostType, OperationalCost } from '@/shared/types';
import { generateObjectId } from '@/shared/utils/ids/mongoId';
import { phoneError } from './primitives';

/* -------------------------------- Cars -------------------------------- */

/** Editable draft of one operational cost entry used by the transfer form. */
export interface OperationalCostFormValues {
  id: string;
  type: CostType;
  description: string;
  amount: string;
  currency: string;
  date: string;
}

export interface CarFormValues {
  carType: string;
  plateNumber: string;
  driverName: string;
  driverPhone: string;
  driverEmployeeId: string;
  defaultCountryCode: string;
  notes: string;
}

export type CarFormErrors = Partial<Record<keyof CarFormValues, string>>;

export const emptyCarFormValues: CarFormValues = {
  carType: '',
  plateNumber: '',
  driverName: '',
  driverPhone: '',
  driverEmployeeId: '',
  defaultCountryCode: '',
  notes: '',
};

export function carToFormValues(car: Car): CarFormValues {
  return {
    carType: car.carType,
    plateNumber: car.plateNumber ?? '',
    driverName: car.driverName ?? '',
    driverPhone: car.driverPhone ?? '',
    driverEmployeeId: car.driverEmployeeId ?? '',
    defaultCountryCode: car.defaultCountryCode ?? '',
    notes: car.notes ?? '',
  };
}

export function validateCarForm(values: CarFormValues): CarFormErrors {
  const errors: CarFormErrors = {};
  if (!values.carType.trim()) errors.carType = 'validation.required';
  const driverPhone = phoneError(values.driverPhone);
  if (driverPhone) errors.driverPhone = driverPhone;
  return errors;
}

export function formValuesToCar(
  values: CarFormValues,
  existing: Car | undefined,
): Car {
  const now = new Date().toISOString();
  const base: Car = {
    _id: existing?._id ?? generateObjectId(),
    carType: values.carType.trim(),
    plateNumber: values.plateNumber.trim() || undefined,
    driverName: values.driverName.trim() || undefined,
    driverPhone: values.driverPhone.trim() || undefined,
    driverEmployeeId: values.driverEmployeeId || undefined,
    defaultCountryCode: values.defaultCountryCode || undefined,
    operationalCosts: existing?.operationalCosts ?? [],
    archived: existing?.archived,
    notes: values.notes.trim() || undefined,
    createdAt: existing?.createdAt ?? now,
  };
  if (existing) base.updatedAt = now;
  return base;
}

export function emptyCostFormValues(currency: string, date: string): OperationalCostFormValues {
  return {
    id: generateObjectId(),
    type: 'fuel',
    description: '',
    amount: '',
    currency,
    date,
  };
}

export function validateCostForm(values: OperationalCostFormValues): { amount?: string } {
  const errors: { amount?: string } = {};
  const amount = Number(values.amount);
  if (values.amount.trim() === '' || isNaN(amount)) errors.amount = 'validation.required';
  else if (amount <= 0) errors.amount = 'validation.positiveNumber';
  return errors;
}

export function costFormValuesToCost(values: OperationalCostFormValues): OperationalCost {
  return {
    id: values.id,
    type: values.type,
    description: values.description.trim() || undefined,
    amount: Number(values.amount),
    currency: values.currency,
    date: values.date,
  };
}

export function costToFormValues(cost: OperationalCost): OperationalCostFormValues {
  return {
    id: cost.id,
    type: cost.type,
    description: cost.description ?? '',
    amount: String(cost.amount),
    currency: cost.currency,
    date: cost.date,
  };
}
