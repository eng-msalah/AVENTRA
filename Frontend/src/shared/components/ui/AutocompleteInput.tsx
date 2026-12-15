import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useI18n } from '@/shared/hooks/useI18n';
import { IconCheck, IconClock, IconSearch } from './Icons';
import { Popover } from './Popover';
import { useCloseOnScroll } from './useCloseOnScroll';
import { useClickOutside } from './useClickOutside';
import { usePopupPlacement } from './usePopupPlacement';

interface AutocompleteInputProps {
  label: ReactNode;
  value: string;
  onChange: (value: string) => void;
  suggestions: string[];
  placeholder?: string;
  required?: boolean;
  error?: string;
  hint?: string;
  disabled?: boolean;
  dir?: 'ltr' | 'rtl';
  /** Applies the "flash" highlight used when a field is auto-filled. */
  highlighted?: boolean;
}

const MAX_SUGGESTIONS = 6;

/**
 * Text input with a dropdown of previously-used values (autocomplete with
 * memory). The stored field stays a plain string — the dropdown is purely an
 * input convenience. Case-insensitive filtering; matches are ranked by
 * prefix-match first, then substring.
 */
export function AutocompleteInput({
  label,
  value,
  onChange,
  suggestions,
  placeholder,
  required,
  error,
  hint,
  disabled,
  dir,
  highlighted,
}: AutocompleteInputProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);

  const { up, dx, dy } = usePopupPlacement(open, rootRef, menuRef, { fixed: true });
  useCloseOnScroll(open, rootRef, () => setOpen(false), menuRef);
  useClickOutside(open, rootRef, () => setOpen(false), menuRef);

  const query = value.trim().toLocaleLowerCase();

  const matches = useMemo(() => {
    if (!query) return suggestions.slice(0, MAX_SUGGESTIONS);
    const starts: string[] = [];
    const contains: string[] = [];
    for (const s of suggestions) {
      const lower = s.toLocaleLowerCase();
      if (lower === query) continue;
      if (lower.startsWith(query)) starts.push(s);
      else if (lower.includes(query)) contains.push(s);
    }
    return [...starts, ...contains].slice(0, MAX_SUGGESTIONS);
  }, [suggestions, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [matches]);

  const select = (item: string) => {
    onChange(item);
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (matches.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActiveIndex((i) => (i + 1) % matches.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => (i - 1 + matches.length) % matches.length);
    } else if (e.key === 'Enter' && open && matches[activeIndex]) {
      e.preventDefault();
      select(matches[activeIndex]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div ref={rootRef} className="autocomplete">
      <span className="field-label">
        {label}
        {required && <span className="field__required">*</span>}
      </span>
      <input
        className={`input ${error ? 'input--error' : ''}${highlighted ? ' field-flash' : ''}`}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        disabled={disabled}
        dir={dir}
        autoComplete="off"
      />
      {open && (
        <Popover open={open} triggerRef={rootRef}>
          <ul
            ref={menuRef}
            role="listbox"
            className={`autocomplete__menu ${up ? 'autocomplete__menu--up' : ''}`}
            style={dx || dy ? { transform: `translate(${dx}px, ${dy}px)` } : undefined}
          >
          {matches.length === 0 ? (
            <li className="autocomplete__no-match">
              <IconSearch className="icon--sm autocomplete__no-match-icon" />
              <span>{t('common.noSuggestions')}</span>
            </li>
          ) : (
            matches.map((item, i) => {
              const selected =
                item.toLocaleLowerCase() === value.trim().toLocaleLowerCase();
              return (
                <li key={item}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      select(item);
                    }}
                    onMouseEnter={() => setActiveIndex(i)}
                    className={`autocomplete__option ${
                      i === activeIndex ? 'autocomplete__option--active' : ''
                    }`}
                  >
                    <IconClock className="icon--sm autocomplete__option-icon" />
                    <span className="autocomplete__option-text">{item}</span>
                    {selected && (
                      <IconCheck className="icon--sm autocomplete__check" />
                    )}
                  </button>
                </li>
              );
            })
          )}
          </ul>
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
