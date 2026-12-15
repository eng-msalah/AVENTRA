import { useCallback, useEffect, useState } from 'react';
import { translate, loadLanguage, type Language, type TranslationKey } from '@/shared/i18n';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import { setLanguage } from '@/features/settings/settingsSlice';

export function useI18n() {
  const lang = useAppSelector((s) => s.settings.lang);
  const dispatch = useAppDispatch();
  // Render in the previously active language until the newly selected one is
  // actually loaded, so a language switch never flashes raw translation keys.
  const [activeLang, setActiveLang] = useState<Language>(lang);

  useEffect(() => {
    if (activeLang === lang) return;
    let alive = true;
    void loadLanguage(lang).then(() => {
      if (alive) setActiveLang(lang);
    });
    return () => {
      alive = false;
    };
  }, [lang, activeLang]);

  const t = useCallback(
    (key: TranslationKey | (string & {})) => translate(activeLang, key),
    [activeLang],
  );
  const dir: 'rtl' | 'ltr' = activeLang === 'ar' ? 'rtl' : 'ltr';
  const changeLanguage = useCallback(
    (next: Language) => dispatch(setLanguage(next)),
    [dispatch],
  );
  return { lang, t, dir, changeLanguage };
}
