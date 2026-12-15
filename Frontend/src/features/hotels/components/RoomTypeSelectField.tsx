import { useEffect, useMemo, useRef, useState } from 'react';
import type { HotelRoomType } from '@/shared/types';
import { useI18n } from '@/shared/hooks/useI18n';
import { currentRoomPrice, isRoomPriceExpired } from '@/shared/utils/finance/roomPricing';
import { IconDoor, IconChevronDown, IconCheck, IconPlus } from '@/shared/components/ui';
import './hotels.css';

interface RoomTypeSelectFieldProps {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  /** Selected room type id ('custom' = free-text) */
  value: string;
  /** Room types of the linked hotel */
  roomTypes: HotelRoomType[];
  onChange: (roomTypeId: string) => void;
}

/**
 * Room-type picker for a selected hotel. Choosing "Custom / other" keeps the
 * legacy free-text room-type input visible in the booking form.
 */
export function RoomTypeSelectField({
  label,
  required,
  error,
  hint,
  value,
  roomTypes,
  onChange,
}: RoomTypeSelectFieldProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const selected = roomTypes.find((rt) => rt.id === value) ?? null;

  // Expired/closing prices are blocked from NEW bookings: hide them unless one
  // is already the selected room type (keeps editing an existing booking intact).
  const selectable = useMemo(
    () => roomTypes.filter((rt) => !isRoomPriceExpired(rt) || rt.id === value),
    [roomTypes, value],
  );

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

  const choose = (roomTypeId: string) => {
    onChange(roomTypeId);
    setOpen(false);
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
          <IconDoor className="icon--sm ht-select__trigger-icon" />
          {selected ? (
            <span className="ht-select__trigger-text">
              {selected.name}
              <span className="ht-select__trigger-sub">
                {(() => {
                  const eff = currentRoomPrice(selected);
                  const cost = eff?.cost ?? selected.cost;
                  const cur = eff?.costCurrency ?? selected.costCurrency;
                  return cost
                    ? `${cost.toLocaleString()} ${cur}`
                    : t('hotel.priceOnRequest');
                })()}
                {selected.mealPlan ? ` · ${selected.mealPlan}` : ''}
                {isRoomPriceExpired(selected) && (
                  <span className="ht-select__expired">{t('hotel.expired')}</span>
                )}
              </span>
            </span>
          ) : value === 'custom' ? (
            <span className="ht-select__trigger-text">
              {t('hotel.customRoomType')}
            </span>
          ) : (
            <span className="ht-select__trigger-placeholder">
              {t('hotel.selectRoomType')}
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
          {roomTypes.length === 0 ? (
            <div className="ht-select__empty">
              <p className="ht-select__empty-text">{t('hotel.noRoomTypes')}</p>
              <button
                type="button"
                className="btn btn--secondary ht-select__empty-action"
                onClick={() => choose('custom')}
              >
                <IconPlus className="ht-icon--xs" />
                {t('hotel.customRoomType')}
              </button>
            </div>
          ) : (
            <ul role="listbox" className="ht-select__list">
              {selectable.length === 0 && roomTypes.length > 0 && (
                <li className="ht-select__no-result">{t('hotel.allPricesExpired')}</li>
              )}
              {selectable.map((rt) => {
                const eff = currentRoomPrice(rt);
                const cost = eff?.cost ?? rt.cost;
                const cur = eff?.costCurrency ?? rt.costCurrency;
                return (
                  <li key={rt.id} role="option" aria-selected={rt.id === value}>
                    <button
                      type="button"
                      onClick={() => choose(rt.id)}
                      className={`ht-select__option ${
                        rt.id === value ? 'ht-select__option--selected' : ''
                      }`}
                    >
                      <span className="ht-select__option-body">
                        <span className="ht-select__option-title">
                          {rt.name}
                          {isRoomPriceExpired(rt) && (
                            <span className="ht-select__expired">{t('hotel.expired')}</span>
                          )}
                        </span>
                        <span className="ht-select__option-sub">
                          {cost
                            ? `${cost.toLocaleString()} ${cur}`
                            : t('hotel.priceOnRequest')}
                          {rt.maxOccupancy
                            ? ` · ${rt.maxOccupancy} ${t('hotel.guests')}`
                            : ''}
                          {rt.mealPlan ? ` · ${rt.mealPlan}` : ''}
                        </span>
                      </span>
                      {rt.id === value && (
                        <IconCheck className="icon--sm ht-select__option-check" />
                      )}
                    </button>
                  </li>
                );
              })}
              <li role="option" aria-selected={value === 'custom'}>
                <button
                  type="button"
                  onClick={() => choose('custom')}
                  className={`ht-select__option ${
                    value === 'custom' ? 'ht-select__option--selected' : ''
                  }`}
                >
                  <span className="ht-select__option-body">
                    <span className="ht-select__option-title">
                      {t('hotel.customRoomType')}
                    </span>
                    <span className="ht-select__option-sub">
                      {t('hotel.customRoomTypeHint')}
                    </span>
                  </span>
                  {value === 'custom' && (
                    <IconCheck className="icon--sm ht-select__option-check" />
                  )}
                </button>
              </li>
            </ul>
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
