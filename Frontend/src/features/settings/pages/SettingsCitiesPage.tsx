import { useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import { addCity, deleteCity, updateCity } from '@/features/cities/citiesSlice';
import { useI18n } from '@/shared/hooks/useI18n';
import type { TouristCity } from '@/shared/types';
import { generateObjectId } from '@/shared/utils/ids/mongoId';
import {
  ConfirmDialog,
  IconEdit,
  IconPlus,
  IconTrash,
  TextField,
} from '@/shared/components/ui';

export default function SettingsCitiesPage() {
  const { t, lang } = useI18n();
  const dispatch = useAppDispatch();
  const cities = useAppSelector((s) => s.cities.cities);

  const [nameEn, setNameEn] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<TouristCity | null>(null);
  const [deleting, setDeleting] = useState<TouristCity | null>(null);

  const displayName = (c: TouristCity) =>
    lang === 'ar' && c.nameAr ? c.nameAr : c.nameEn;

  const reset = () => {
    setNameEn('');
    setNameAr('');
    setError('');
    setEditing(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const en = nameEn.trim();
    if (!en) {
      setError(t('settings.cityNameRequired'));
      return;
    }
    const dup = cities.some(
      (c) => c.nameEn.toLowerCase() === en.toLowerCase() && c._id !== editing?._id,
    );
    if (dup) {
      setError(t('settings.cityExists'));
      return;
    }
    const now = new Date().toISOString();
    if (editing) {
      dispatch(
        updateCity({
          ...editing,
          nameEn: en,
          nameAr: nameAr.trim() || undefined,
          updatedAt: now,
        }),
      );
    } else {
      dispatch(
        addCity({
          _id: generateObjectId(),
          nameEn: en,
          nameAr: nameAr.trim() || undefined,
          createdAt: now,
          updatedAt: now,
        }),
      );
    }
    reset();
  };

  const startEdit = (c: TouristCity) => {
    setEditing(c);
    setNameEn(c.nameEn);
    setNameAr(c.nameAr ?? '');
    setError('');
  };

  return (
    <>
      <section className="card st-card">
        <div>
          <h3 className="st-card__title">{t('settings.cities')}</h3>
          <p className="st-card__hint">{t('settings.citiesHint')}</p>
        </div>

        <form onSubmit={handleSubmit} className="st-currency-form">
          <div className="st-currency-form__field--wide">
            <TextField
              label={t('settings.cityNameEn')}
              value={nameEn}
              onChange={(e) => {
                setNameEn(e.target.value);
                setError('');
              }}
              placeholder={t('settings.cityNameEnPlaceholder')}
              required
            />
          </div>
          <div className="st-currency-form__field--wide">
            <TextField
              label={t('settings.cityNameAr')}
              value={nameAr}
              onChange={(e) => setNameAr(e.target.value)}
              placeholder={t('settings.cityNameArPlaceholder')}
              dir="rtl"
              lang="ar"
              hint={t('common.optional')}
            />
          </div>
          <button type="submit" className="btn btn--primary st-currency-form__submit">
            <IconPlus className="icon--sm" />
            {editing ? t('settings.updateCity') : t('settings.addCity')}
          </button>
          {editing && (
            <button type="button" onClick={reset} className="btn btn--secondary">
              {t('common.cancel')}
            </button>
          )}
        </form>

        {error && <p className="st-error">{error}</p>}

        {cities.length === 0 ? (
          <p className="st-table__note">{t('settings.citiesEmpty')}</p>
        ) : (
          <div className="st-table-wrap">
            <table className="st-table">
              <thead className="st-table__head">
                <tr>
                  <th className="st-table__head-cell">{t('settings.cityNameEn')}</th>
                  <th className="st-table__head-cell">{t('settings.cityNameAr')}</th>
                  <th className="st-table__head-cell--end">{t('settings.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {cities.map((c) => (
                  <tr key={c._id} className="st-table__row">
                    <td className="st-table__cell st-table__cell--strong" data-label={t('settings.cityNameEn')} data-primary="true">{c.nameEn}</td>
                    <td className="st-table__cell" data-label={t('settings.cityNameAr')}>{c.nameAr ?? '—'}</td>
                    <td className="st-table__cell st-table__cell--end" data-label={t('settings.actions')} data-actions="true">
                      <button
                        onClick={() => startEdit(c)}
                        className="btn--icon btn--icon--edit"
                        title={t('common.edit')}
                      >
                        <IconEdit className="icon--sm" />
                      </button>
                      <button
                        onClick={() => setDeleting(c)}
                        className="btn--icon btn--icon--danger"
                        title={t('common.delete')}
                      >
                        <IconTrash className="icon--sm" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={deleting !== null}
        title={t('settings.deleteCityTitle')}
        message={
          deleting
            ? t('settings.deleteCityMessage').replace('{city}', displayName(deleting))
            : ''
        }
        confirmLabel={t('settings.deleteCityConfirm')}
        onConfirm={() => {
          if (deleting) dispatch(deleteCity(deleting._id));
          setDeleting(null);
        }}
        onCancel={() => setDeleting(null)}
      />
    </>
  );
}
