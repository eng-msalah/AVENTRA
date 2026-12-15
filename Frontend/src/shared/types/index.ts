/**
 * Public type surface of the web app.
 *
 * The declarations live in per-domain modules next to this file; this barrel
 * re-exports them so every consumer keeps importing from `@/types`.
 *
 * Shape:
 *   common        shared primitives (currencies, sorting, profit split)
 *   auth          login accounts, tenant context, signed-in user
 *   client        customers
 *   booking       hotel reservations
 *   hotel         hotel inventory
 *   employee      staff directory and statistics
 *   car           fleet and operational costs
 *   transfer      ground transfers
 *   excursion     excursions and providers
 *   flight        flights and airlines
 *   inquiry       leads
 *   exchangeRates exchange-rate snapshots
 *   messaging     message / email / WhatsApp templates
 *   notification  in-app notifications
 */
export * from './common';
export * from './auth';
export * from './client';
export * from './booking';
export * from './hotel';
export * from './employee';
export * from './car';
export * from './transfer';
export * from './excursion';
export * from './flight';
export * from './inquiry';
export * from './exchangeRates';
export * from './messaging';
export * from './notification';
