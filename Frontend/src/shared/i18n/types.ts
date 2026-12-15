export type Language = 'ar' | 'en';

export type Dictionary = Record<string, string>;

export const DEFAULT_LANGUAGE: Language = 'ar';

export const LANGUAGE_NAMES: Record<Language, string> = {
  ar: 'العربية',
  en: 'English',
};
