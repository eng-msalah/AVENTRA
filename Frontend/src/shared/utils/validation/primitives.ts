import { clientMatchKey } from '@/shared/utils/clientProfile';
import { toObjectId } from '@/shared/utils/ids/mongoId';
import {
  BOOKING_MONEY_FIELDS,
  EMAIL_RE,
  PHONE_RE,
  PROFIT_SPLIT_MODE_VALUES,
  STAY_STATUS_VALUES,
  isFiniteNumber,
  isNonNegativeMoney,
  isProfitSplitMode,
  isRequiredString,
  isStayStatus,
  isValidEmail,
  isValidPhone,
} from '@shared/validation/booking-rules.js';

/**
 * FRONTEND-004 — primitives shared by every domain validator.
 *
 * The canonical booking rules (money/number/required/enum predicates, enum
 * values and the email/phone patterns) live in
 * `shared/validation/booking-rules.js` so the server and the web app share one
 * definition. They are re-exported here so domain validators and tests have a
 * single import point.
 */
export {
  BOOKING_MONEY_FIELDS,
  EMAIL_RE,
  PHONE_RE,
  PROFIT_SPLIT_MODE_VALUES,
  STAY_STATUS_VALUES,
  isFiniteNumber,
  isNonNegativeMoney,
  isProfitSplitMode,
  isRequiredString,
  isStayStatus,
  isValidEmail,
  isValidPhone,
};

/**
 * Optional client identity used to pre-fill a new service form opened from a
 * Client profile, so the saved record links straight to that client.
 */
export interface ServicePrefill {
  clientId?: string;
  clientName?: string;
  clientNationality?: string;
  /** Client phone snapshot used to initialize the selected-client phone ref. */
  clientPhone?: string;
  clientDefaultCountryCode?: string;
}

/**
 * Guarantees every saved record carries a Mongo-ObjectId-style `clientId`.
 * When the form did not pick an existing Client, a stable ObjectId is derived
 * from the client's own name/phone key — the same key the migration/lookup
 * logic uses — so the record links to the same Client across reloads.
 */
export function autoClientId(values: { clientName: string }): string | undefined {
  const name = values.clientName.trim();
  if (!name) return undefined;
  const key = clientMatchKey(undefined, name, undefined);
  return key ? toObjectId(`client:${key}`) : undefined;
}

/**
 * Parses a form string to a number: `null` when blank, `NaN` when the text is
 * not numeric, otherwise the (possibly non-finite) numeric value.
 */
export function toNumber(value: string): number | null {
  if (value.trim() === '') return null;
  const n = Number(value);
  return isFinite(n) ? n : NaN;
}

/** Validates an optional phone number: blank is allowed, otherwise a pattern. */
export function phoneError(phone: string): string | undefined {
  const trimmed = phone.trim();
  if (!trimmed) return undefined;
  return PHONE_RE.test(trimmed) ? undefined : 'validation.phoneFormat';
}

/** Validates an optional email: blank is allowed, otherwise a basic pattern. */
export function emailError(email: string): string | undefined {
  const trimmed = email.trim();
  if (!trimmed) return undefined;
  return EMAIL_RE.test(trimmed) ? undefined : 'validation.emailFormat';
}
