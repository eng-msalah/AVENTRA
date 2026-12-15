import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Car } from '@/shared/types';
import { useAppSelector } from '@/shared/store/hooks';
import { useI18n } from '@/shared/hooks/useI18n';
import { isAdmin } from '@/shared/utils/auth/permissions';
import { IconCar, IconSearch, IconCheck, IconChevronDown, IconPlus } from '@/shared/components/ui';
import { Popover } from '@/shared/components/ui/Popover';
import { useCloseOnScroll } from '@/shared/components/ui/useCloseOnScroll';
import { useClickOutside } from '@/shared/components/ui/useClickOutside';
import { usePopupPlacement } from '@/shared/components/ui/usePopupPlacement';
import './transfers.css';

interface CarSelectFieldProps {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  /** Selected car id */
  value: string;
  /** Selectable cars (archived cars are filtered out by the caller) */
  cars: Car[];
  onChange: (carId: string) => void;
}

export function carLabel(car: Car, t: (k: string) => string): string {
  let label = car.carType;
  if (car.plateNumber) label += ` · ${t('cars.plateNumber')}: ${car.plateNumber}`;
  if (car.driverName) label += ` · ${t('cars.defaultDriver')}: ${car.driverName}`;
  return label;
}

/**
 * Searchable car picker backed by the Cars panel. Selecting a car sets its id;
 * the caller is responsible for deriving carType/driver defaults.
 */
export function CarSelectField({
  label,
  required,
  error,
  hint,
  value,
  cars,
  onChange,
}: CarSelectFieldProps) {
  const { t } = useI18n();
  const user = useAppSelector((s) => s.auth.user);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selected = cars.find((c) => c._id === value) ?? null;

  const { up, dx, dy } = usePopupPlacement(open, wrapRef, menuRef, { fixed: true });
  useCloseOnScroll(open, wrapRef, () => setOpen(false), menuRef);
  useClickOutside(open, wrapRef, () => setOpen(false), menuRef);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return cars;
    return cars.filter((c) =>
      [c.carType, c.plateNumber ?? '', c.driverName ?? '']
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }, [cars, query]);

  useEffect(() => {
    if (open) {
      setActive(0);
      requestAnimationFrame(() => searchRef.current?.focus());
    }
  }, [open]);

  const choose = (id: string) => {
    onChange(id);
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
      setActive((a) => Math.min(a + 1, filtered.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const item = filtered[active];
      if (item) choose(item._id);
    }
  };

  return (
    <div ref={wrapRef} className="xf-car-select">
      <span className="field-label">
        {label}
        {required && <span className="field__required">*</span>}
      </span>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`input xf-car-select__trigger ${
          error ? 'input--error' : ''
        } ${selected ? 'xf-car-select__trigger--filled' : 'xf-car-select__trigger--empty'}`}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="xf-car-select__trigger-value">
          <IconCar className="icon--sm xf-car-select__trigger-icon" />
          {selected ? (
            <span className="xf-car-select__trigger-text">
              {carLabel(selected, t)}
            </span>
          ) : (
            <span className="xf-car-select__trigger-placeholder">{t('transfer.selectCar')}</span>
          )}
        </span>
        <IconChevronDown
          className={`icon--sm xf-car-select__chevron ${
            open ? 'xf-car-select__chevron--open' : ''
          }`}
        />
      </button>

      {open && (
        <Popover open={open} triggerRef={wrapRef}>
        <div
          ref={menuRef}
          className={`xf-car-select__menu ${up ? 'xf-car-select__menu--up' : ''}`}
          style={dx || dy ? { transform: `translate(${dx}px, ${dy}px)` } : undefined}
        >
          {cars.length === 0 ? (
            <div className="xf-car-select__empty">
              <IconCar className="icon--lg xf-car-select__empty-icon" />
              <p className="xf-car-select__empty-text">{t('transfer.noCars')}</p>
              {isAdmin(user) && (
                <Link
                  to="/cars"
                  onClick={() => setOpen(false)}
                  className="btn btn--primary xf-car-select__empty-action"
                >
                  <IconPlus className="xf-icon--xs" />
                  {t('transfer.addCarFirst')}
                </Link>
              )}
            </div>
          ) : (
            <>
              <div className="xf-car-select__search">
                <IconSearch className="xf-car-select__search-icon" />
                <input
                  ref={searchRef}
                  type="search"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActive(0);
                  }}
                  onKeyDown={handleKeyDown}
                  placeholder={t('transfer.searchCarPlaceholder')}
                  className="input xf-car-select__search-input"
                />
              </div>
              <ul role="listbox" className="xf-car-select__list">
                {filtered.length === 0 ? (
                  <li className="xf-car-select__no-result">
                    {t('transfer.noCarMatch')}
                  </li>
                ) : (
                  filtered.map((car, i) => (
                    <li key={car._id} role="option" aria-selected={car._id === value}>
                      <button
                        type="button"
                        onClick={() => choose(car._id)}
                        onMouseEnter={() => setActive(i)}
                        className={`xf-car-select__option ${
                          i === active ? 'xf-car-select__option--active' : ''
                        }`}
                      >
                        <span className="xf-car-select__option-body">
                          <span className="xf-car-select__option-title">
                            {car.carType}
                          </span>
                          <span className="xf-car-select__option-sub">
                            {car.plateNumber
                              ? `${t('cars.plateNumber')}: ${car.plateNumber}`
                              : ''}
                            {car.plateNumber && car.driverName ? ' · ' : ''}
                            {car.driverName
                              ? `${t('cars.defaultDriver')}: ${car.driverName}`
                              : ''}
                          </span>
                        </span>
                        {car._id === value && (
                          <IconCheck className="icon--sm xf-car-select__option-check" />
                        )}
                      </button>
                    </li>
                  ))
                )}
              </ul>
            </>
          )}
        </div>
        </Popover>
      )}

      {error ? (
        <p className="field__error">{error}</p>
      ) : hint ? (
        <p className="field__hint">{hint}</p>
      ) : null}
    </div>
  );
}
