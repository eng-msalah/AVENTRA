import type { CurrencyCode } from './common';

/**
 * The fleet: vehicles and their operational costs.
 *
 * Part of the `@/types` barrel - import from `@/types` (never from this
 * file directly) so the public import surface stays stable.
 */

/** Operational cost categories attached to a car. */
export type CostType = 'fuel' | 'wash' | 'toll' | 'parking' | 'maintenance' | 'other';

export interface OperationalCost {
  id: string;
  type: CostType;
  /** Free-text detail, e.g. needed when type is "other" */
  description?: string;
  amount: number;
  currency: CurrencyCode;
  /** ISO date (yyyy-MM-dd), defaults to today but editable */
  date: string;
}

/**
 * A vehicle in the fleet. Operational costs (fuel, wash, tolls, parking,
 * maintenance, ...) belong to the car itself — not to a client or a trip.
 */
export interface Car {
  /** Mongo ObjectId-compatible document id (24-char hex string). */
  _id: string;
  /** Car type / model, e.g. "Hyundai Sonata" */
  carType: string;
  /** Optional plate number */
  plateNumber?: string;
  /** Default driver; can be overridden per trip */
  driverName?: string;
  /** Optional default driver phone */
  driverPhone?: string;
  /** Reference to the canonical Employee document for the driver. */
  driverEmployeeId?: string;
  /** Country code for driver phone normalization (e.g. "+20"). */
  defaultCountryCode?: string;
  /** Running log of vehicle expenses, independent of any trip */
  operationalCosts: OperationalCost[];
  notes?: string;
  /** Archived cars are hidden from new transfers but keep their trip history */
  archived?: boolean;
  createdAt: string;
  updatedAt?: string;
}
