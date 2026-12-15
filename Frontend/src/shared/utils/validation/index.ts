/**
 * FRONTEND-004 — domain-split validation barrel.
 *
 * The single 1800-line `validation.ts` monolith was split by domain. This
 * barrel re-exports every symbol so the 12 form components and the inquiries
 * page keep importing from `@/utils/validation` unchanged.
 */

export * from './primitives';
export * from './booking';
export * from './transfer';
export * from './car';
export * from './excursion';
export * from './provider';
export * from './airline';
export * from './flight';
export * from './employee';
export * from './hotel';
export * from './inquiry';
