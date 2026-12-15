import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { ExcursionProvider } from '@/shared/types';
import { useAppSelector } from '@/shared/store/hooks';
import { useI18n } from '@/shared/hooks/useI18n';
import { isAdmin } from '@/shared/utils/auth/permissions';
import {
  IconCompass,
  IconSearch,
  IconCheck,
  IconChevronDown,
  IconPlus,
} from '@/shared/components/ui';
import { Popover } from '@/shared/components/ui/Popover';
import { useCloseOnScroll } from '@/shared/components/ui/useCloseOnScroll';
import { useClickOutside } from '@/shared/components/ui/useClickOutside';
import { usePopupPlacement } from '@/shared/components/ui/usePopupPlacement';
import './excursions.css';

interface ProviderSelectFieldProps {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  /** Selected provider id */
  value: string;
  /** Selectable providers (archived providers are filtered out by the caller) */
  providers: ExcursionProvider[];
  onChange: (providerId: string) => void;
}

export function providerLabel(p: ExcursionProvider): string {
  let label = p.providerName;
  if (p.contactPerson) label += ` · ${p.contactPerson}`;
  if (p.contactPhone) label += ` · ${p.contactPhone}`;
  return label;
}

/**
 * Searchable provider picker backed by the Providers panel. Selecting a
 * provider sets its id; the caller is responsible for deriving defaults.
 */
export function ProviderSelectField({
  label,
  required,
  error,
  hint,
  value,
  providers,
  onChange,
}: ProviderSelectFieldProps) {
  const { t } = useI18n();
  const user = useAppSelector((s) => s.auth.user);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selected = providers.find((p) => p._id === value) ?? null;

  const { up, dx, dy } = usePopupPlacement(open, wrapRef, menuRef, { fixed: true });
  useCloseOnScroll(open, wrapRef, () => setOpen(false), menuRef);
  useClickOutside(open, wrapRef, () => setOpen(false), menuRef);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return providers;
    return providers.filter((p) =>
      [p.providerName, p.contactPerson ?? '', p.contactPhone ?? '']
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }, [providers, query]);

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
    <div ref={wrapRef} className="ex-provider-select">
      <span className="field-label">
        {label}
        {required && <span className="ex-provider-select__required">*</span>}
      </span>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`input ex-provider-select__trigger ${
          error ? 'input--error' : ''
        } ${selected ? '' : 'ex-provider-select__trigger--placeholder'}`}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="ex-provider-select__value">
          <IconCompass className="icon--sm ex-provider-select__value-icon" />
          {selected ? (
            <span className="ex-provider-select__value-name">
              {selected.providerName}
            </span>
          ) : (
            <span className="ex-provider-select__placeholder">{t('excursion.selectProvider')}</span>
          )}
        </span>
        <IconChevronDown
          className={`icon--sm ex-provider-select__chevron ${
            open ? 'ex-provider-select__chevron--open' : ''
          }`}
        />
      </button>

      {open && (
        <Popover open={open} triggerRef={wrapRef}>
        <div
          ref={menuRef}
          className={`ex-provider-select__menu ${up ? 'ex-provider-select__menu--up' : ''}`}
          style={dx || dy ? { transform: `translate(${dx}px, ${dy}px)` } : undefined}
        >
          {providers.length === 0 ? (
            <div className="ex-provider-select__empty">
              <IconCompass className="icon--lg ex-provider-select__empty-icon" />
              <p className="ex-provider-select__empty-text">{t('excursion.noProviders')}</p>
              {isAdmin(user) && (
                <Link
                  to="/providers"
                  onClick={() => setOpen(false)}
                  className="btn btn--primary btn--sm"
                >
                  <IconPlus className="ex-icon--xs" />
                  {t('excursion.addProviderFirst')}
                </Link>
              )}
            </div>
          ) : (
            <>
              <div className="ex-provider-select__search">
                <IconSearch className="icon--sm ex-provider-select__search-icon" />
                <input
                  ref={searchRef}
                  type="search"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActive(0);
                  }}
                  onKeyDown={handleKeyDown}
                  placeholder={t('excursion.searchProviderPlaceholder')}
                  className="input ex-provider-select__search-input"
                />
              </div>
              <ul role="listbox" className="ex-provider-select__options">
                {filtered.length === 0 ? (
                  <li className="ex-provider-select__no-match">
                    {t('excursion.noProviderMatch')}
                  </li>
                ) : (
                  filtered.map((p, i) => (
                    <li key={p._id} role="option" aria-selected={p._id === value}>
                      <button
                        type="button"
                        onClick={() => choose(p._id)}
                        onMouseEnter={() => setActive(i)}
                        className={`ex-provider-select__option ${
                          i === active ? 'ex-provider-select__option--active' : ''
                        }`}
                      >
                        <span className="ex-provider-select__option-body">
                          <span className="ex-provider-select__option-name">
                            {p.providerName}
                          </span>
                          {p.contactPerson && (
                            <span className="ex-provider-select__option-contact">
                              {p.contactPerson}
                              {p.contactPhone ? ` · ${p.contactPhone}` : ''}
                            </span>
                          )}
                        </span>
                        {p._id === value && (
                          <IconCheck className="icon--sm ex-provider-select__check" />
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
