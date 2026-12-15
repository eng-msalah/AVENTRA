/**
 * FIN-003 — server entry point for the canonical profit specification.
 *
 * The rules live in `shared/finance/profit.js` so the server and the web app
 * share one implementation (see the module header there for the full spec).
 * Server code imports from this file so the server has a conventional
 * `services/` home; the web app imports the shared file directly via `@shared`.
 *
 * Nothing here does currency conversion or I/O — callers pass base-currency
 * amounts (the report already converts via `toBase`).
 */
export {
  SPLIT_TOLERANCE,
  lineProfit,
  resolveProfitSplit,
  splitProfit,
} from '../../../../../shared/finance/profit.js';
