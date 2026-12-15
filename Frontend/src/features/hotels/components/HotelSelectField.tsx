import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Hotel } from '@/shared/types';
import { useAppSelector } from '@/shared/store/hooks';
import { useI18n } from '@/shared/hooks/useI18n';
import { isAdmin } from '@/shared/utils/auth/permissions';
import { cityLabel } from '@/shared/utils/geo/egyptCities';
import { isExpired } from '@/shared/utils/auth/expiry';
import { IconBuilding, IconSearch, IconCheck, IconChevronDown, IconPlus } from '@/shared/components/ui';
import './hotels.css';

interface HotelSelectFieldProps {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  /** Selected hotel id */
  value: string;
  /** Selectable hotels (archived filtered by the caller) */
  hotels: Hotel[];
  onChange: (hotel: Hotel | null) => void;
  /** Shown in the empty state and used to open the manual-name path. */
  onUseCustom: () => void;
}

/**
 * Searchable hotel picker backed by the Hotels panel. Selecting a hotel sets
 * its id and the caller syncs the cached name. The "Other hotel" option keeps
 * the legacy free-text path available.
 */
export function HotelSelectField({
  label,
  required,
  error,
  hint,
  value,
  hotels,
  onChange,
  onUseCustom,
}: HotelSelectFieldProps) {
  const { t, lang } = useI18n();
  const user = useAppSelector((s) => s.auth.user);
  const cities = useAppSelector((s) => s.cities.cities);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const selected = hotels.find((h) => h._id === value) ?? null;

  // Expired hotels are blocked from NEW bookings: hide them from the list
  // unless one is already selected (so editing an existing booking keeps it
  // reachable and marked as expired).
  const selectable = useMemo(
    () => hotels.filter((h) => !isExpired(h.expiresAt) || h._id === value),
    [hotels, value],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return selectable;
    return selectable.filter((h) =>
      [h.hotelName, h.city ?? '', h.contactPerson ?? '']
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }, [selectable, query]);

  useEffect(() => {
    if (!open) return;
    const onDocMouseDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, [open]);

  useEffect(() => {
    if (open) {
      setActive(0);
      requestAnimationFrame(() => searchRef.current?.focus());
    }
  }, [open]);

  const choose = (hotel: Hotel) => {
    onChange(hotel);
    setOpen(false);
    setQuery('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      return;
    }
    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, filtered.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (active === filtered.length) {
        chooseCustom();
      } else {
        const item = filtered[active];
        if (item) choose(item);
      }
    }
  };

  const chooseCustom = () => {
    setOpen(false);
    setQuery('');
    onUseCustom();
  };

  return (
    <div ref={wrapRef} className="ht-select">
      <span className="field-label">
        {label}
        {required && <span className="field__required">*</span>}
      </span>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`input ht-select__trigger ${
          error ? 'input--error' : ''
        } ${selected ? 'ht-select__trigger--filled' : 'ht-select__trigger--empty'}`}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="ht-select__trigger-value">
          <IconBuilding className="icon--sm ht-select__trigger-icon" />
          {selected ? (
            <span className="ht-select__trigger-text">
              {selected.hotelName}
              {selected.city ? ` · ${cityLabel(selected.city, lang, cities)}` : ''}
              {isExpired(selected.expiresAt) && (
                <span className="ht-select__expired">{t('hotel.expired')}</span>
              )}
            </span>
          ) : (
            <span className="ht-select__trigger-placeholder">
              {t('hotel.selectHotel')}
            </span>
          )}
        </span>
        <IconChevronDown
          className={`icon--sm ht-select__chevron ${
            open ? 'ht-select__chevron--open' : ''
          }`}
        />
      </button>

      {open && (
        <div className="ht-select__menu">
          {hotels.length === 0 ? (
            <div className="ht-select__empty">
              <IconBuilding className="icon--lg ht-select__empty-icon" />
              <p className="ht-select__empty-text">{t('hotel.noHotels')}</p>
              {isAdmin(user) && (
                <Link
                  to="/hotels"
                  onClick={() => setOpen(false)}
                  className="btn btn--primary ht-select__empty-action"
                >
                  <IconPlus className="ht-icon--xs" />
                  {t('hotel.addHotelFirst')}
                </Link>
              )}
              <button
                type="button"
                className="btn btn--secondary ht-select__empty-action"
                onClick={chooseCustom}
              >
                {t('hotel.useCustomName')}
              </button>
            </div>
          ) : (
            <>
              <div className="ht-select__search">
                <IconSearch className="ht-select__search-icon" />
                <input
                  ref={searchRef}
                  type="search"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActive(0);
                  }}
                  onKeyDown={handleKeyDown}
                  placeholder={t('hotel.searchHotelPlaceholder')}
                  className="input ht-select__search-input"
                />
              </div>
              <ul role="listbox" className="ht-select__list">
                {filtered.length === 0 ? (
                  <li className="ht-select__no-result">
                    {t('hotel.noHotelMatch')}
                  </li>
                ) : (
                  filtered.map((hotel, i) => (
                    <li key={hotel._id} role="option" aria-selected={hotel._id === value}>
                      <button
                        type="button"
                        onClick={() => choose(hotel)}
                        onMouseEnter={() => setActive(i)}
                        className={`ht-select__option ${
                          i === active ? 'ht-select__option--active' : ''
                        }`}
                      >
                        <span className="ht-select__option-body">
                          <span className="ht-select__option-title">
                            {hotel.hotelName}
                            {isExpired(hotel.expiresAt) && (
                              <span className="ht-select__expired">
                                {t('hotel.expired')}
                              </span>
                            )}
                          </span>
                          <span className="ht-select__option-sub">
                            {[hotel.city ? cityLabel(hotel.city, lang, cities) : '', hotel.contactPerson ? `${t('hotel.contactPerson')}: ${hotel.contactPerson}` : '']
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                        </span>
                        {hotel._id === value && (
                          <IconCheck className="icon--sm ht-select__option-check" />
                        )}
                      </button>
                    </li>
                  ))
                )}
              </ul>
              <button
                type="button"
                className="ht-select__custom"
                onClick={chooseCustom}
              >
                {t('hotel.useCustomName')}
              </button>
            </>
          )}
        </div>
      )}

      {error ? (
        <p className="field__error">{error}</p>
      ) : hint ? (
        <p className="field__hint">{hint}</p>
      ) : null}
    </div>
  );
}
