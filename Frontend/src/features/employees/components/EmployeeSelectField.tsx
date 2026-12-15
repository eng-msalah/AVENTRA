import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Employee } from '@/shared/types';
import { useAppSelector } from '@/shared/store/hooks';
import { useI18n } from '@/shared/hooks/useI18n';
import { isAdmin } from '@/shared/utils/auth/permissions';
import {
  IconBriefcase,
  IconSearch,
  IconCheck,
  IconChevronDown,
  IconPlus,
  Popover,
} from '@/shared/components/ui';
import { useClickOutside } from '@/shared/components/ui/useClickOutside';
import { useCloseOnScroll } from '@/shared/components/ui/useCloseOnScroll';
import { usePopupPlacement } from '@/shared/components/ui/usePopupPlacement';
import '@/features/hotels/components/hotels.css';

interface EmployeeSelectFieldProps {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  /** Selected employee id */
  value: string;
  /** Legacy typed name shown in the trigger when no employee is selected. */
  fallbackName?: string;
  /** Selectable employees (archived filtered by the caller) */
  employees: Employee[];
  onChange: (employee: Employee | null) => void;
  /**
   * When false the "Type a custom name instead" option is hidden and the
   * selection must come from an employee in the system.
   */
  allowCustom?: boolean;
  /** Shown in the empty state and used to open the manual-name path. */
  onUseCustom?: () => void;
  /**
   * When set, a dedicated "Agency" option is listed below the employees so a
   * booking can be attributed to the agency itself (no linked staff).
   */
  agencyOption?: { name: string } | null;
  /** Marks the agency option as the current selection in the trigger/list. */
  agencySelected?: boolean;
  /** Fired when the agency option is chosen (by click or keyboard). */
  onSelectAgency?: () => void;
}

/**
 * Searchable employee picker backed by the Employees panel. Selecting an
 * employee sets its id and the caller syncs the cached name. The "custom name"
 * option keeps the legacy free-text path available unless `allowCustom=false`.
 */
export function EmployeeSelectField({
  label,
  required,
  error,
  hint,
  value,
  fallbackName,
  employees,
  onChange,
  allowCustom = true,
  onUseCustom,
  agencyOption,
  agencySelected,
  onSelectAgency,
}: EmployeeSelectFieldProps) {
  const { t } = useI18n();
  const user = useAppSelector((s) => s.auth.user);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const selected = employees.find((e) => e._id === value) ?? null;

  // When a staff account shares its name with the agency (e.g. an owner-admin
  // named after the company), the agency option is redundant — collapse to the
  // single employee row so the picker never looks like a duplicate agency.
  const agencyOptionHidden = Boolean(
    agencyOption &&
      employees.some(
        (e) => (e.fullName || '').trim() === (agencyOption.name || '').trim(),
      ),
  );
  const showAgencyOption = Boolean(agencyOption) && !agencyOptionHidden;

  const selectAgency = () => {
    setOpen(false);
    setQuery('');
    onSelectAgency?.();
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter((e) =>
      [e.fullName, e.position ?? '']
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }, [employees, query]);

  const { up, dx, dy } = usePopupPlacement(open, wrapRef, menuRef, { fixed: true });
  useCloseOnScroll(open, wrapRef, () => setOpen(false), menuRef);
  useClickOutside(open, wrapRef, () => setOpen(false), menuRef);

  useEffect(() => {
    if (open) {
      setActive(0);
      requestAnimationFrame(() => searchRef.current?.focus());
    }
  }, [open]);

  const choose = (employee: Employee) => {
    onChange(employee);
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
      setActive((a) => Math.min(a + 1, agencyOption ? filtered.length : filtered.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (showAgencyOption && active === filtered.length) {
        selectAgency();
      } else if (allowCustom && active === filtered.length) {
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
    onUseCustom?.();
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
        } ${
          selected || agencySelected || fallbackName
            ? 'ht-select__trigger--filled'
            : 'ht-select__trigger--empty'
        }`}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="ht-select__trigger-value">
          <IconBriefcase className="icon--sm ht-select__trigger-icon" />
          {selected ? (
            <span className="ht-select__trigger-text">
              {selected.fullName}
              {selected.position ? ` · ${selected.position}` : ''}
            </span>
          ) : agencySelected ? (
            <span className="ht-select__trigger-text">
              {agencyOption?.name}
              {agencyOption ? ` · ${t('form.agency')}` : ''}
            </span>
          ) : fallbackName ? (
            <span className="ht-select__trigger-text">{fallbackName}</span>
          ) : (
            <span className="ht-select__trigger-placeholder">
              {t('employee.selectEmployee')}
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
        <Popover open={open} triggerRef={wrapRef}>
          <div
            ref={menuRef}
            className={`ht-select__menu ${up ? 'ht-select__menu--up' : ''}`}
            style={dx || dy ? { transform: `translate(${dx}px, ${dy}px)` } : undefined}
          >
            {employees.length === 0 && !showAgencyOption ? (
              <div className="ht-select__empty">
                <IconBriefcase className="icon--lg ht-select__empty-icon" />
                <p className="ht-select__empty-text">{t('employee.noEmployees')}</p>
                {isAdmin(user) && (
                  <Link
                    to="/employees"
                    onClick={() => setOpen(false)}
                    className="btn btn--primary ht-select__empty-action"
                  >
                    <IconPlus className="ht-icon--xs" />
                    {t('employee.addEmployeeFirst')}
                  </Link>
                )}
                {allowCustom && (
                  <button
                    type="button"
                    className="btn btn--secondary ht-select__empty-action"
                    onClick={chooseCustom}
                  >
                    {t('employee.useCustomName')}
                  </button>
                )}
              </div>
            ) : (
              <>
                {employees.length > 0 && (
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
                      placeholder={t('employee.searchEmployeePlaceholder')}
                      className="input ht-select__search-input"
                    />
                  </div>
                )}
                <ul role="listbox" className="ht-select__list">
                  {filtered.length === 0 && (
                    <li className="ht-select__no-result">
                      {t('employee.noEmployeeMatch')}
                    </li>
                  )}
                  {filtered.map((employee, i) => (
                    <li key={employee._id} role="option" aria-selected={employee._id === value}>
                      <button
                        type="button"
                        onClick={() => choose(employee)}
                        onMouseEnter={() => setActive(i)}
                        className={`ht-select__option ${
                          i === active ? 'ht-select__option--active' : ''
                        }`}
                      >
                        <span className="ht-select__option-body">
                          <span className="ht-select__option-title">
                            {employee.fullName}
                          </span>
                          {employee.position && (
                            <span className="ht-select__option-sub">
                              {employee.position}
                            </span>
                          )}
                        </span>
                        {employee._id === value && (
                          <IconCheck className="icon--sm ht-select__option-check" />
                        )}
                      </button>
                    </li>
                  ))}
                  {showAgencyOption && (
                    <li key="__agency__" role="option" aria-selected={Boolean(agencySelected)}>
                      <button
                        type="button"
                        onClick={selectAgency}
                        onMouseEnter={() => setActive(filtered.length)}
                        className={`ht-select__option ${
                          active === filtered.length ? 'ht-select__option--active' : ''
                        }`}
                      >
                        <span className="ht-select__option-body">
                          <span className="ht-select__option-title">
                            {agencyOption?.name}
                          </span>
                          <span className="ht-select__option-sub">
                            {t('form.agency')}
                          </span>
                        </span>
                        {agencySelected && (
                          <IconCheck className="icon--sm ht-select__option-check" />
                        )}
                      </button>
                    </li>
                  )}
                </ul>
                {allowCustom && (
                  <button
                    type="button"
                    className="ht-select__custom"
                    onClick={chooseCustom}
                  >
                    {t('employee.useCustomName')}
                  </button>
                )}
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
