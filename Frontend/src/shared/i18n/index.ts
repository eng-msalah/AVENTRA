import type { Dictionary, Language } from './types';
import type { TranslationKey } from './en';
import { IS_DEV } from '@/shared/config';

export { DEFAULT_LANGUAGE, LANGUAGE_NAMES } from './types';
export type { Dictionary, Language } from './types';
export type { TranslationKey } from './en';

/**
 * Language dictionaries are code-split per language (`ar.ts` / `en.ts`) and
 * fetched on demand. `translate()` reads from the in-memory registry, so
 * lookups stay synchronous everywhere; `loadLanguage()` populates the active
 * dictionary (called at boot from `main.tsx` and on every language switch).
 * Until a dictionary is loaded, `translate` falls back to the raw key.
 */
const registry: Partial<Record<Language, Dictionary>> = {};

const dictLoaders: Record<Language, () => Promise<{ default: Dictionary }>> = {
  ar: () => import('./ar'),
  en: () => import('./en'),
};

export async function loadLanguage(lang: Language): Promise<Dictionary> {
  const mod = await dictLoaders[lang]();
  registry[lang] = mod.default;
  return mod.default;
}

/**
 * Resolves `key` for `lang`. The parameter is `TranslationKey | (string & {})`
 * so editors autocomplete every known key while the 700+ dynamically-built keys
 * (e.g. ``t(`inquiries.type.${type}`)``) keep working. Literal keys are
 * additionally verified against the dictionaries by `__tests__/i18n.test.ts`.
 *
 * If the dictionary is not loaded yet (pre-boot / mid language switch) the raw
 * key is returned silently. If the dictionary IS loaded but the key is missing,
 * the key is returned and — in dev only — a warning is logged so drift surfaces
 * during development instead of silently rendering a raw key in production.
 */
export function translate(lang: Language, key: TranslationKey | (string & {})): string {
  const dict = registry[lang];
  if (!dict) return key;
  const value = dict[key];
  if (value === undefined) {
    if (IS_DEV) {
      console.warn(`[i18n] Missing translation key "${key}" for "${lang}"`);
    }
    return key;
  }
  return value;
}
