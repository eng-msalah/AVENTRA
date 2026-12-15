import { useEffect, useMemo, useRef, useState } from 'react';
import type { Client } from '@/shared/types';
import { useAppDispatch, useAppSelector } from '@/shared/store/hooks';
import { addClient } from '@/features/clients/clientsSlice';
import { useI18n } from '@/shared/hooks/useI18n';
import { generateObjectId } from '@/shared/utils/ids/mongoId';
import { findDuplicatePhoneClient, normalizePhoneE164 } from '@/shared/utils/clientProfile';
import { COUNTRIES, countryByCode } from '@/shared/utils/geo/countries';
import {
  IconUsers,
  IconSearch,
  IconCheck,
  IconChevronDown,
  IconPlus,
  IconClose,
  IconWarning,
  ModernSelect,
} from '@/shared/components/ui';
import { Popover } from '@/shared/components/ui/Popover';
import { useCloseOnScroll } from '@/shared/components/ui/useCloseOnScroll';
import { usePopupPlacement } from '@/shared/components/ui/usePopupPlacement';
import '@/features/excursions/components/excursions.css';
import './clients.css';

interface ClientSelectFieldProps {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  /** Selected client id */
  value: string;
  /** Legacy typed name shown when no client is selected yet. */
  fallbackName?: string;
  /** Called with the selected client's id (existing or freshly created). */
  onChange: (clientId: string) => void;
  /** Called with the full selected client so the caller can cache its fields. */
  onSelect?: (client: Client) => void;
  /** Visual highlight used by the forms' auto-fill flash. */
  highlighted?: boolean;
}

export function clientLabel(c: Client): string {
  return c.fullName + (c.phone ? ` · ${c.phone}` : '');
}

function clientInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return parts
    .slice(0, 2)
    .map((p) => p[0] ?? '')
    .join('')
    .toUpperCase();
}

function avatarTone(name: string): number {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return (h % 4) + 1;
}

/**
 * Searchable client picker backed by the canonical `clients` collection.
 * Picking a client sets its `_id`; the caller derives the cached
 * clientName/clientPhone. A "+ New client" quick-add form creates a Client
 * document (ObjectId `_id`) and selects it immediately.
 */
export function ClientSelectField({
  label,
  required,
  error,
  hint,
  value,
  fallbackName,
  onChange,
  onSelect,
  highlighted,
}: ClientSelectFieldProps) {
  const { t, lang } = useI18n();
  const dispatch = useAppDispatch();
  const clients = useAppSelector((s) => s.clients.clients);

  const [open, setOpen] = useState(false);
  const [show, setShow] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [quickAdd, setQuickAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newCountryCode, setNewCountryCode] = useState('');
  const [newError, setNewError] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selected = clients.find((c) => c._id === value) ?? null;

  const { up, dx, dy } = usePopupPlacement(open, wrapRef, menuRef, { fixed: true });
  useCloseOnScroll(open, wrapRef, () => setOpen(false), menuRef);

  // Hard duplicate check: same normalized phone on an existing client →
  // disables the "Add" button.
  const duplicatePhoneClient = useMemo(() => {
    if (!newPhone.trim()) return null;
    return findDuplicatePhoneClient(clients, newPhone, newCountryCode);
  }, [clients, newPhone, newCountryCode]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pool = clients.filter((c) => !c.archived || c._id === value);
    if (!q) return pool;
    return pool.filter((c) =>
      [c.fullName, c.phone ?? '', c.nationality ?? '']
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }, [clients, query, value]);

  // Render at most this many rows to keep opening/searching snappy even with
  // thousands of clients; a footer notes how many matches were hidden.
  const VISIBLE_OPTIONS = 50;
  const visible = useMemo(() => filtered.slice(0, VISIBLE_OPTIONS), [filtered]);
  const hiddenCount = filtered.length - visible.length;

  useEffect(() => {
    if (!open) return;
    const onDocMouseDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      // The menu is portaled to <body> (Popover), so it is no longer a DOM
      // descendant of wrapRef; clicks inside it must not dismiss the picker.
      if (menuRef.current?.contains(target)) return;
      // Nested ModernSelect menus render through a portal to <body> (so they
      // aren't DOM descendants of wrapRef). Clicks on them must NOT dismiss the
      // whole picker — e.g. picking a country in the quick-add country select.
      const inNestedSelect =
        target instanceof Element && target.closest('.msel__menu') !== null;
      if (wrapRef.current && !wrapRef.current.contains(target) && !inNestedSelect) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, [open]);

  useEffect(() => {
    if (open) {
      setActive(0);
      // Defer the menu's first paint to the frame after the click so the
      // trigger responds instantly even on slow devices with big datasets.
      const raf = requestAnimationFrame(() => setShow(true));
      return () => cancelAnimationFrame(raf);
    }
    setShow(false);
    return undefined;
  }, [open]);

  useEffect(() => {
    if (show && !quickAdd) searchRef.current?.focus();
  }, [show, quickAdd]);

  useEffect(() => {
    if (quickAdd) requestAnimationFrame(() => nameRef.current?.focus());
  }, [quickAdd]);

  const choose = (client: Client) => {
    onChange(client._id);
    onSelect?.(client);
    setOpen(false);
    setQuery('');
    setQuickAdd(false);
    resetQuickAdd();
  };

  const resetQuickAdd = () => {
    setNewName('');
    setNewPhone('');
    setNewCountryCode('');
    setNewError('');
  };

  const submitQuickAdd = (e?: React.FormEvent) => {
    e?.preventDefault();
    const fullName = newName.trim();
    if (!fullName) {
      setNewError(t('client.quickAddError'));
      return;
    }
    if (duplicatePhoneClient) return;
    const country = countryByCode(newCountryCode);
    const dialCode = country ? `+${country.dial}` : '';
    const nationality = country ? (lang === 'ar' ? country.nameAr : country.nameEn) : '';
    const isoCode = newCountryCode || undefined;
    const created: Client = {
      _id: generateObjectId(),
      fullName,
      phone: newPhone.trim() || undefined,
      defaultCountryCode: dialCode || undefined,
      phoneNormalized: newPhone.trim() ? normalizePhoneE164(newPhone, isoCode) : undefined,
      nationality: nationality || undefined,
      createdAt: new Date().toISOString(),
    };
    dispatch(addClient(created));
    choose(created);
  };

  const handleQuickAddKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submitQuickAdd();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (quickAdd) return;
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
      setActive((a) => Math.min(a + 1, visible.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const item = visible[active];
      if (item) choose(item);
    }
  };

  return (
    <div
      ref={wrapRef}
      className={`ex-provider-select cl-select ${highlighted ? 'field-flash' : ''}`}
    >
      <span className="field-label">
        {label}
        {required && <span className="ex-provider-select__required">*</span>}
      </span>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`input ex-provider-select__trigger cl-select__trigger ${
          error ? 'input--error' : ''
        } ${selected ? '' : 'ex-provider-select__trigger--placeholder'}`}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="ex-provider-select__value cl-select__value">
          {selected ? (
            <span className="cl-select__avatar" aria-hidden="true">
              {clientInitials(selected.fullName)}
            </span>
          ) : (
            <span className="cl-select__avatar cl-select__avatar--empty" aria-hidden="true">
              <IconUsers className="icon--sm" />
            </span>
          )}
          <span className="cl-select__text">
            {selected ? (
              <>
                <span className="cl-select__name">{selected.fullName}</span>
                {selected.phone && <span className="cl-select__meta">{selected.phone}</span>}
              </>
            ) : fallbackName ? (
              <span className="cl-select__name">{fallbackName}</span>
            ) : (
              <>
                <span className="cl-select__name">{t('client.selectClient')}</span>
                <span className="cl-select__meta">{t('client.selectClientHint')}</span>
              </>
            )}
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
          {clients.length === 0 && !quickAdd ? (
            <div className="ex-provider-select__empty">
              <IconUsers className="icon--lg ex-provider-select__empty-icon" />
              <p className="ex-provider-select__empty-text">{t('client.noClients')}</p>
              <button
                type="button"
                onClick={() => setQuickAdd(true)}
                className="btn btn--primary btn--sm"
              >
                <IconPlus className="ex-icon--xs" />
                {t('client.addFirst')}
              </button>
            </div>
          ) : quickAdd ? (
            <div className="cl-quick-add">
              <div className="cl-quick-add__head">
                <IconUsers className="icon--sm" />
                <span>{t('client.newClient')}</span>
                <button
                  type="button"
                  className="cl-quick-add__close"
                  onClick={() => {
                    setQuickAdd(false);
                    resetQuickAdd();
                  }}
                  aria-label={t('common.cancel')}
                >
                  <IconClose className="icon--sm" />
                </button>
              </div>
              <input
                ref={nameRef}
                className="input"
                placeholder={t('clientProfile.fullName')}
                value={newName}
                onChange={(e) => {
                  setNewName(e.target.value);
                  if (newError) setNewError('');
                }}
                onKeyDown={handleQuickAddKeyDown}
              />
              <input
                className="input"
                dir="ltr"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder={t('clientProfile.phone')}
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                onKeyDown={handleQuickAddKeyDown}
              />
              <ModernSelect
                block
                className="input"
                value={newCountryCode}
                onChange={(e) => setNewCountryCode(e.target.value)}
                searchable
                searchPlaceholder={t('client.countrySearch')}
                noMatchText={t('client.countryNotFound')}
              >
                <option value="">{t('clientProfile.countryPlaceholder')}</option>
                {COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {lang === 'ar' ? c.nameAr : c.nameEn}
                  </option>
                ))}
              </ModernSelect>
              <input
                className="input"
                placeholder={t('clientProfile.defaultCountryCode')}
                value={countryByCode(newCountryCode) ? `+${countryByCode(newCountryCode)!.dial}` : ''}
                disabled
                onKeyDown={handleQuickAddKeyDown}
              />
              {newError && <p className="field__error">{newError}</p>}
              {duplicatePhoneClient && (
                <p className="cl-quick-add__dup">
                  <IconWarning className="icon--sm cl-quick-add__dup-icon" />
                  {t('client.phoneDuplicateHint').replace('{name}', duplicatePhoneClient.fullName)}
                </p>
              )}
              <p className="cl-quick-add__hint">{t('client.quickAddHint')}</p>
              <div className="cl-quick-add__actions">
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => {
                    setQuickAdd(false);
                    resetQuickAdd();
                  }}
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="button"
                  onClick={submitQuickAdd}
                  disabled={!!duplicatePhoneClient}
                  className="btn btn--primary btn--sm"
                >
                  <IconPlus className="ex-icon--xs" />
                  {t('client.addNew')}
                </button>
              </div>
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
                  placeholder={t('client.searchPlaceholder')}
                  className="input ex-provider-select__search-input"
                />
                {filtered.length > 0 && (
                  <span className="cl-select__count">{filtered.length}</span>
                )}
              </div>
              <ul role="listbox" className="ex-provider-select__options">
                {visible.length === 0 ? (
                  <li className="ex-provider-select__no-match">
                    {t('client.noMatch')}
                  </li>
                ) : (
                  <>
                    {visible.map((c, i) => (
                      <li key={c._id} role="option" aria-selected={c._id === value}>
                      <button
                        type="button"
                        onClick={() => choose(c)}
                        onMouseEnter={() => setActive(i)}
                        className={`ex-provider-select__option cl-select__option ${
                          i === active ? 'ex-provider-select__option--active' : ''
                        }`}
                      >
                        <span
                          className={`cl-select__option-avatar cl-select__option-avatar--t${avatarTone(c.fullName)}`}
                          aria-hidden="true"
                        >
                          {clientInitials(c.fullName)}
                        </span>
                        <span className="ex-provider-select__option-body">
                          <span className="ex-provider-select__option-name cl-select__option-name">
                            {c.fullName}
                          </span>
                          {(c.phone || c.nationality) && (
                            <span className="ex-provider-select__option-contact cl-select__option-contact">
                              {[c.phone, c.nationality].filter(Boolean).join(' · ')}
                            </span>
                          )}
                        </span>
                        {c._id === value && (
                          <IconCheck className="icon--sm ex-provider-select__check" />
                        )}
                      </button>
                      </li>
                    ))}
                    {hiddenCount > 0 && (
                      <li className="ex-provider-select__more">
                        {t('client.moreMatches').replace(
                          '{count}',
                          String(hiddenCount),
                        )}
                      </li>
                    )}
                  </>
                )}
              </ul>
              <div className="cl-quick-add__foot">
                <button
                  type="button"
                  className="btn btn--sm cl-select__new-btn"
                  onClick={() => setQuickAdd(true)}
                >
                  <IconPlus className="ex-icon--xs" />
                  {t('client.newClient')}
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
