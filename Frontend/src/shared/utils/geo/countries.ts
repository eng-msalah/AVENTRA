import type { Language } from '@/shared/i18n';
import { COUNTRIES as SHARED_COUNTRIES } from '@shared/validation/phone.js';

export interface Country {
  /** ISO 3166-1 alpha-2 code, e.g. "EG" */
  code: string;
  /** Dialling code without the "+" prefix, e.g. "20" */
  dial: string;
  nameEn: string;
  nameAr: string;
}

/**
 * Shared searchable country list used by the nationality fields on bookings.
 * Order roughly reflects relevance for the resort's incoming tourism.
 */
export const COUNTRIES: Country[] = SHARED_COUNTRIES;

/**
 * Lookup the first country matching a dialling code (with or without leading "+").
 * Returns `undefined` when the code isn't found (e.g. shared +1 entries beyond
 * the first match).
 */
export function countryByDial(dialCode: string): Country | undefined {
  const raw = dialCode.startsWith('+') ? dialCode.slice(1) : dialCode;
  return COUNTRIES.find((c) => c.dial === raw);
}

/** Lookup by ISO 3166-1 alpha-2 code (e.g. "EG", "SA"). */
export function countryByCode(code: string): Country | undefined {
  return COUNTRIES.find((c) => c.code === code);
}

/**
 * Lookup by localized country name (matches either nameEn or nameAr, case-insensitive).
 * Used to resolve existing free-text nationality values to a known country.
 */
export function countryByName(name: string): Country | undefined {
  const trimmed = name.trim().toLowerCase();
  if (!trimmed) return undefined;
  return COUNTRIES.find(
    (c) => c.nameEn.toLowerCase() === trimmed || c.nameAr.toLowerCase() === trimmed,
  );
}

/** Country display names localized for the current UI language. */
export function countryNames(lang: Language): string[] {
  return COUNTRIES.map((c) => (lang === 'ar' ? c.nameAr : c.nameEn));
}

/** Returns the stored value as-is if it exists in the localized list. */
export function normalizeCountry(
  value: string | undefined,
  lang: Language,
): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const names = lang === 'ar' ? COUNTRIES.map((c) => c.nameAr) : COUNTRIES.map((c) => c.nameEn);
  return names.includes(trimmed) ? trimmed : undefined;
}
