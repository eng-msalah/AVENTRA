import { useEffect, useRef, useState } from 'react';
import { useI18n } from '@/shared/hooks/useI18n';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import { rememberRole, removeRole } from '@/features/roles/rolesSlice';
import {
  IconBriefcase,
  IconCheck,
  IconChevronDown,
  IconClose,
  IconPlus,
  IconTrash,
} from '@/shared/components/ui';
import { Popover } from '@/shared/components/ui/Popover';
import { useCloseOnScroll } from '@/shared/components/ui/useCloseOnScroll';
import { useClickOutside } from '@/shared/components/ui/useClickOutside';
import { usePopupPlacement } from '@/shared/components/ui/usePopupPlacement';
import '@/features/excursions/components/excursions.css';
import '@/features/clients/components/clients.css';

export const PRESET_ROLES = ['Sales', 'Reservation'];

/** Lowercased names that have a dedicated i18n label (`employee.role.*`). */
export const PRESET_KEYS = new Set([...PRESET_ROLES.map((r) => r.toLowerCase()), 'admin']);

interface PositionRoleFieldProps {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
}

/**
 * Position / role picker styled exactly like the client selector: a button
 * trigger that opens a dropdown menu of preset roles (Sales, Reservation)
 * with a "Add new role..." quick-add panel for custom positions.
 */
export function PositionRoleField({
  label,
  required,
  error,
  hint,
  value,
  onChange,
}: PositionRoleFieldProps) {
  const { t } = useI18n();
  const dispatch = useAppDispatch();
  const roles = useAppSelector((s) => s.roles.roles);

  const [open, setOpen] = useState(false);
  const [show, setShow] = useState(false);
  const [active, setActive] = useState(0);
  const [addingNew, setAddingNew] = useState(false);
  const [newRole, setNewRole] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const isPreset = roles.includes(value);

  const { up, dx, dy } = usePopupPlacement(open, wrapRef, menuRef, { fixed: true });
  useCloseOnScroll(open, wrapRef, () => setOpen(false), menuRef);
  useClickOutside(open, wrapRef, () => setOpen(false), menuRef);

  // Preset roles render their localized label; custom roles show the raw name
  // (there is no i18n key for them).
  const roleLabel = (role: string) =>
    PRESET_KEYS.has(role.toLowerCase()) ? t(`employee.role.${role.toLowerCase()}`) : role;

  useEffect(() => {
    if (open) {
      setActive(0);
      setAddingNew(false);
      const raf = requestAnimationFrame(() => setShow(true));
      return () => cancelAnimationFrame(raf);
    }
    setShow(false);
    return undefined;
  }, [open]);

  useEffect(() => {
    if (addingNew) requestAnimationFrame(() => inputRef.current?.focus());
  }, [addingNew]);

  const choose = (role: string) => {
    onChange(role);
    setOpen(false);
    setNewRole('');
  };

  const submitNewRole = () => {
    const role = newRole.trim();
    if (!role) return;
    // Persist the custom role so it becomes reusable across the app.
    dispatch(rememberRole(role));
    choose(role);
  };

  /** Preset roles (Sales / Reservation / Admin) are always offered; only user-added custom roles can be removed. */
  const isCustom = (role: string) => !PRESET_KEYS.has(role.toLowerCase());

  const handleRemove = (role: string) => {
    dispatch(removeRole(role));
    // If the role being removed is currently selected, clear the selection so
    // the field no longer references a role that is no longer available.
    if (value === role) onChange('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (addingNew) {
      if (e.key === 'Enter') {
        e.preventDefault();
        submitNewRole();
      }
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      if (open) setOpen(false);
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
      setActive((a) => Math.min(a + 1, roles.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const role = roles[active];
      if (role) choose(role);
    }
  };

  return (
    <div ref={wrapRef} className="ex-provider-select cl-select">
      <span className="field-label">
        {label}
        {required && <span className="ex-provider-select__required">*</span>}
      </span>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        onKeyDown={handleKeyDown}
        className={`input ex-provider-select__trigger cl-select__trigger ${
          error ? 'input--error' : ''
        } ${value ? '' : 'ex-provider-select__trigger--placeholder'}`}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="ex-provider-select__value cl-select__value">
          <span
            className={`cl-select__avatar ${value ? '' : 'cl-select__avatar--empty'}`}
            aria-hidden="true"
          >
            <IconBriefcase className="icon--sm" />
          </span>
          <span className="cl-select__text">
            <span className="cl-select__name">
              {value || t('employee.role.selectPlaceholder')}
            </span>
            {value && <span className="cl-select__meta">{t('employee.position')}</span>}
          </span>
        </span>
        <span
          className={`cl-select__chevron ${open ? 'cl-select__chevron--open' : ''}`}
          aria-hidden="true"
        >
          <IconChevronDown className="icon--sm" />
        </span>
      </button>

      {open && show && (
        <Popover open={open} triggerRef={wrapRef}>
        <div
          ref={menuRef}
          className={`ex-provider-select__menu ${up ? 'ex-provider-select__menu--up' : ''}`}
          style={dx || dy ? { transform: `translate(${dx}px, ${dy}px)` } : undefined}
        >
          {addingNew ? (
            <div className="cl-quick-add">
              <div className="cl-quick-add__head">
                <IconBriefcase className="icon--sm" />
                <span>{t('employee.role.customLabel')}</span>
                <button
                  type="button"
                  className="cl-quick-add__close"
                  onClick={() => {
                    setAddingNew(false);
                    setNewRole('');
                  }}
                  aria-label={t('common.cancel')}
                >
                  <IconClose className="icon--sm" />
                </button>
              </div>
              {/* NOT a <form>: it renders inside the wrapping employee <form>
                  and nested forms are invalid HTML — a type="submit" button
                  there would natively submit the OUTER form and reload the
                  page. So this is a <div> and "Add role" is a plain button.
                  Enter is still handled by handleKeyDown. */}
              <div>
                <input
                  ref={inputRef}
                  className="input"
                  dir="auto"
                  placeholder={t('employee.positionPlaceholder')}
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                />
                <div className="cl-quick-add__actions">
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => {
                      setAddingNew(false);
                      setNewRole('');
                    }}
                  >
                    {t('common.cancel')}
                  </button>
                  <button
                    type="button"
                    className="btn btn--primary btn--sm"
                    onClick={() => submitNewRole()}
                  >
                    <IconPlus className="ex-icon--xs" />
                    {t('employee.role.addNewSave')}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              <ul role="listbox" className="ex-provider-select__options">
                {roles.map((role, i) => (
                  <li
                    key={role}
                    role="option"
                    aria-selected={role === value}
                    className={`prf-option${isCustom(role) ? ' prf-option--removable' : ''}`}
                  >
                    <button
                      type="button"
                      onClick={() => choose(role)}
                      onMouseEnter={() => setActive(i)}
                      className={`ex-provider-select__option ${
                        i === active ? 'ex-provider-select__option--active' : ''
                      }`}
                    >
                      <span className="ex-provider-select__option-body">
                        <span className="ex-provider-select__option-name">
                          {roleLabel(role)}
                        </span>
                      </span>
                      {role === value && (
                        <IconCheck className="icon--sm ex-provider-select__check" />
                      )}
                    </button>
                    {isCustom(role) && (
                      <button
                        type="button"
                        className="prf-remove"
                        onClick={() => handleRemove(role)}
                        aria-label={t('employee.role.removeRole')}
                        title={t('employee.role.removeRole')}
                      >
                        <IconTrash className="icon--sm" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
              <div className="cl-quick-add__foot">
                <button
                  type="button"
                  className="btn btn--sm cl-select__new-btn"
                  onClick={() => {
                    setNewRole(isPreset ? '' : value);
                    setAddingNew(true);
                  }}
                >
                  <IconPlus className="ex-icon--xs" />
                  {t('employee.role.addNew')}
                </button>
              </div>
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
