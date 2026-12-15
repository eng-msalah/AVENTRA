import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import { setTermsAndConditions } from '@/features/settings/settingsSlice';
import { useI18n } from '@/shared/hooks/useI18n';
import { TextAreaField, IconCheck } from '@/shared/components/ui';

export default function SettingsTermsPage() {
  const { t } = useI18n();
  const dispatch = useAppDispatch();
  const terms = useAppSelector((s) => s.settings.termsAndConditions);
  const [termsDraft, setTermsDraft] = useState(terms);
  const [termsSaved, setTermsSaved] = useState(false);

  useEffect(() => {
    setTermsDraft(terms);
  }, [terms]);

  const setTermsField = (key: 'ar' | 'en', value: string) => {
    setTermsDraft((d) => ({ ...d, [key]: value }));
    setTermsSaved(false);
  };

  const handleSaveTerms = (e: React.FormEvent) => {
    e.preventDefault();
    dispatch(setTermsAndConditions(termsDraft));
    setTermsSaved(true);
  };

  return (
    <section className="card st-card">
      <div>
        <h3 className="st-card__title">{t('settings.termsSection')}</h3>
        <p className="st-card__hint">{t('settings.termsHint')}</p>
      </div>

      <form onSubmit={handleSaveTerms} className="st-form-stack">
        <TextAreaField
          label={t('settings.termsAr')}
          value={termsDraft.ar}
          onChange={(e) => setTermsField('ar', e.target.value)}
          dir="rtl"
          lang="ar"
          rows={10}
        />
        <TextAreaField
          label={t('settings.termsEn')}
          value={termsDraft.en}
          onChange={(e) => setTermsField('en', e.target.value)}
          dir="ltr"
          lang="en"
          rows={10}
        />
        <div className="st-form-actions">
          <button type="submit" className="btn btn--primary">
            {t('common.save')}
          </button>
          {termsSaved && (
            <span className="st-saved">
              <IconCheck className="icon--sm" />
              {t('settings.termsSaved')}
            </span>
          )}
        </div>
      </form>
    </section>
  );
}
