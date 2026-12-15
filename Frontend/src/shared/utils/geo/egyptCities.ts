import type { Language } from '@/shared/i18n';
import type { TouristCity } from '@/shared/types';
import { generateObjectId } from '@/shared/utils/ids/mongoId';

export interface EgyptCity {
  /** Canonical stored value (English). */
  en: string;
  /** Arabic display name. */
  ar: string;
}

/**
 * Default Egyptian tourist cities / areas shipped on a fresh install. These
 * seed the editable cities collection (Settings → Cities); users can add,
 * rename, or remove cities afterwards.
 */
export const EGYPT_TOURIST_CITIES: EgyptCity[] = [
  { en: 'Sharm El Sheikh', ar: 'شرم الشيخ' },
  { en: 'North Coast', ar: 'الساحل الشمالي' },
  { en: 'El Alamein', ar: 'العلمين' },
  { en: 'Hurghada', ar: 'الغردقة' },
  { en: 'Marsa Matruh', ar: 'مرسى مطروح' },
  { en: 'El Gouna', ar: 'الجونة' },
  { en: 'Sahl Hasheesh', ar: 'سهل حشيش' },
  { en: 'Makadi Bay', ar: 'خليج مكادي' },
  { en: 'Soma Bay', ar: 'سوما باي' },
  { en: 'Safaga', ar: 'سفاجا' },
  { en: 'Marsa Alam', ar: 'مرسى علم' },
  { en: 'Dahab', ar: 'دهب' },
  { en: 'Nuweiba', ar: 'نويبع' },
  { en: 'Taba', ar: 'طابا' },
  { en: 'Saint Catherine', ar: 'سانت كاترين' },
  { en: 'El Tor', ar: 'الطور' },
  { en: 'Ain Sokhna', ar: 'عين السخنة' },
  { en: 'Ras El Bar', ar: 'رأس البر' },
  { en: 'Alexandria', ar: 'الإسكندرية' },
  { en: 'Port Said', ar: 'بورسعيد' },
  { en: 'Ismailia', ar: 'الإسماعيلية' },
  { en: 'Cairo', ar: 'القاهرة' },
  { en: 'Giza', ar: 'الجيزة' },
  { en: 'Fayoum', ar: 'الفيوم' },
  { en: 'Luxor', ar: 'الأقصر' },
  { en: 'Aswan', ar: 'أسوان' },
  { en: 'Siwa Oasis', ar: 'واحة سيوة' },
];

/** Sentinel select value meaning "custom city" (never a real stored city). */
export const EGYPT_CITY_OTHER = '__other__';

/** Builds the seeded TouristCity documents for a fresh install. */
export function defaultEgyptCities(): TouristCity[] {
  const now = new Date().toISOString();
  return EGYPT_TOURIST_CITIES.map((c) => ({
    _id: generateObjectId(),
    nameEn: c.en,
    nameAr: c.ar,
    createdAt: now,
    updatedAt: now,
  }));
}

/** Returns the localized display name for a stored city value. */
export function cityLabel(city: string, lang: Language, cities: TouristCity[]): string {
  const found = cities.find((c) => c.nameEn === city);
  if (found) return lang === 'ar' && found.nameAr ? found.nameAr : found.nameEn;
  return city;
}

/** True when the stored city matches one of the managed city list values. */
export function isManagedCity(city: string, cities: TouristCity[]): boolean {
  return cities.some((c) => c.nameEn === city);
}

/** Seed Arabic names keyed by lowercase English name. */
const SEED_AR_BY_EN = new Map(
  EGYPT_TOURIST_CITIES.map((c) => [c.en.toLowerCase(), c.ar] as const),
);

/**
 * Outdated Arabic translations shipped by earlier versions of the seed list.
 * Stored records carrying these exact strings are migrated to the corrected
 * names; anything else the user typed is left untouched.
 */
const LEGACY_AR_NAMES = new Set(['ساحل الهاشيشة', 'العين السخنة']);

/**
 * Aligns a stored city with the current seed: fills in a missing Arabic name
 * (older installs predate the field) and replaces known-outdated translations,
 * so fixes reach existing data on load, not just fresh installs.
 */
export function fixCityArabicName(city: TouristCity): TouristCity {
  const seedAr = SEED_AR_BY_EN.get(city.nameEn.trim().toLowerCase());
  if (!seedAr) return city;
  const current = city.nameAr?.trim();
  if (!current || LEGACY_AR_NAMES.has(current) || /^[\?\s]+$/.test(current)) {
    return { ...city, nameAr: seedAr };
  }
  return city;
}
