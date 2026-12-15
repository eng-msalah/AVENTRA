import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  ChangeEvent,
  FocusEvent,
  FocusEventHandler,
  KeyboardEvent,
  ReactElement,
  ReactNode,
  SelectHTMLAttributes,
} from 'react';
import { IconCheck, IconChevronDown, IconSearch } from './Icons';
import { Popover } from './Popover';
import { useCloseOnScroll } from './useCloseOnScroll';
import { useClickOutside } from './useClickOutside';
import { usePopupPlacement } from './usePopupPlacement';
import './modernSelect.css';

interface SelectOptionNode {
  value: string;
  label: ReactNode;
  disabled?: boolean;
}

export interface ModernSelectProps
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'value' | 'onChange' | 'children'> {
  /** Mirrors native `select` semantics — compared against option values. */
  value?: string | number | readonly string[] | null;
  /** Receives a native-like change event so existing callers stay as-is. */
  onChange?: (e: ChangeEvent<HTMLSelectElement>) => void;
  /** Native `<option>` / `<optgroup>` children are flattened for the menu. */
  children?: ReactNode;
  /** Shown when `value` doesn't match any option. */
  placeholder?: ReactNode;
  /** Fired after a selection is applied (no focus event). */
  onBlur?: FocusEventHandler<HTMLSelectElement>;
  /** Block layout: full-width wrapper (form fields). */
  block?: boolean;
  /** Extra class names for the wrapper div (toolbar layout/sizing). */
  wrapClassName?: string;
  /** Renders a type-to-filter search box at the top of the open menu. */
  searchable?: boolean;
  /** Placeholder for the optional search box. */
  searchPlaceholder?: ReactNode;
  /** Message shown when a search query matches nothing. */
  noMatchText?: ReactNode;
}

/** Best-effort "visible label" of an option's ReactNode label. */
function nodeText(node: ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(nodeText).join(' ');
  if (
    typeof node === 'object' &&
    'props' in node &&
    node.props &&
    'children' in (node.props as object)
  ) {
    return nodeText((node.props as { children?: ReactNode }).children);
  }
  return '';
}

/**
 * Modern custom dropdown that keeps the exact `<select>` props contract
 * (value / onChange with `e.target.value`) so it can replace native selects
 * without touching callers. Renders a styled trigger that opens a themed
 * option menu with hover/active states, current-selection checkmark and
 * keyboard navigation.
 */
export function ModernSelect({
  value,
  onChange,
  children,
  placeholder,
  disabled,
  className,
  onBlur,
  name,
  id,
  block,
  wrapClassName,
  searchable,
  searchPlaceholder,
  noMatchText,
  ...rest
}: ModernSelectProps) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [query, setQuery] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);
  const activeRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const { up, dx, dy } = usePopupPlacement(open, wrapRef, menuRef, { fixed: true });
  useCloseOnScroll(open, wrapRef, () => setOpen(false), menuRef);
  useClickOutside(open, wrapRef, () => setOpen(false), menuRef);

  const options = useMemo<SelectOptionNode[]>(() => {
    const out: SelectOptionNode[] = [];
    const push = (node: unknown) => {
      if (!node || typeof node !== 'object' || !('type' in (node as object))) return;
      const el = node as ReactElement<{
        value?: unknown;
        disabled?: boolean;
        children?: ReactNode;
      }>;
      if (el.type !== 'option') return;
      out.push({
        value: String(el.props.value ?? ''),
        label: el.props.children,
        disabled: Boolean(el.props.disabled),
      });
    };
    const collect = (node: ReactNode) => {
      if (node == null || typeof node === 'boolean') return;
      if (Array.isArray(node)) {
        node.forEach(collect);
        return;
      }
      if (typeof node !== 'object' || !('type' in (node as object))) return;
      const el = node as ReactElement<{
        type?: unknown;
        children?: ReactNode;
      }>;
      if (el.type === 'option') {
        push(el);
      } else if (typeof el.type === 'symbol') {
        collect(el.props.children);
      } else {
        push(el);
      }
    };
    collect(children);
    return out;
  }, [children]);

  const normalized = String(value ?? '');
  const selected = options.find((o) => o.value === normalized);

  const filtered = useMemo(() => {
    if (!searchable || query.trim() === '') return options;
    const q = query.trim().toLocaleLowerCase();
    return options
      .map((o) => ({ o, label: nodeText(o.label).toLocaleLowerCase() }))
      .filter(({ label }) => label.includes(q))
      .map(({ o }) => o);
  }, [options, searchable, query]);

  const forwardProps = useMemo(() => {
    const out: Record<string, unknown> = {};
    const restRec = rest as Record<string, unknown>;
    for (const key of Object.keys(restRec)) {
      if (key.startsWith('aria-') || key.startsWith('data-')) out[key] = restRec[key];
    }
    if (restRec.style !== undefined) out.style = restRec.style;
    if (restRec.title !== undefined) out.title = restRec.title;
    return out;
  }, [rest]);

  const emitChange = useCallback(
    (v: string) => {
      onChange?.({ target: { value: v } } as unknown as ChangeEvent<HTMLSelectElement>);
      onBlur?.({} as FocusEvent<HTMLSelectElement>);
    },
    [onChange, onBlur],
  );

  const choose = useCallback(
    (v: string) => {
      setOpen(false);
      emitChange(v);
    },
    [emitChange],
  );

  useEffect(() => {
    if (!open) return;
    setActive(selected ? Math.max(0, filtered.findIndex((o) => o.value === normalized)) : 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Reset the type-to-filter query whenever the menu closes so reopening
  // always shows the full option list again.
  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const raf =
      typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (fn: () => void) => fn();
    if (searchable) {
      raf(() => searchRef.current?.focus());
    } else if (active >= 0) {
      raf(() => activeRef.current?.focus());
    }
  }, [open, searchable, active]);

  const handleTriggerKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setOpen(true);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
      setActive(options.length - 1);
    }
  };

  const handleMenuKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, filtered.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const opt = filtered[active];
      if (opt && !opt.disabled) choose(opt.value);
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  const handleSearchKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive(0);
      const raf =
        typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (fn: () => void) => fn();
      raf(() => activeRef.current?.focus());
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive(filtered.length - 1);
      const raf =
        typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (fn: () => void) => fn();
      raf(() => activeRef.current?.focus());
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const opt = filtered[active];
      if (opt && !opt.disabled) choose(opt.value);
    }
  };

  return (
    <div
      ref={wrapRef}
      className={`msel${block ? ' msel--block' : ''}${wrapClassName ? ` ${wrapClassName}` : ''}`}
    >
      <button
        type="button"
        id={id}
        name={name}
        {...forwardProps}
        className={`msel__trigger ${className ?? ''} ${open ? 'msel__trigger--open' : ''}`}
        onClick={() => !disabled && setOpen((o) => !o)}
        onKeyDown={handleTriggerKeyDown}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className={`msel__value ${selected ? '' : 'msel__value--placeholder'}`}>
          {selected ? selected.label : placeholder}
        </span>
        <span
          className={`msel__chevron ${open ? 'msel__chevron--open' : ''}`}
          aria-hidden="true"
        >
          <IconChevronDown className="icon--sm" />
        </span>
      </button>

      {open && (
        <Popover open={open} triggerRef={wrapRef}>
          <ul
            ref={menuRef}
            className={`msel__menu ${up ? 'msel__menu--up' : ''}`}
            style={dx || dy ? { transform: `translate(${dx}px, ${dy}px)` } : undefined}
            role="listbox"
            onKeyDown={handleMenuKeyDown}
          >
            {searchable && (
              <li className="msel__search" role="presentation">
                <IconSearch className="icon--sm msel__search-icon" />
                <input
                  ref={searchRef}
                  type="search"
                  className="msel__search-input"
                  value={query}
                  placeholder={typeof searchPlaceholder === 'string' ? searchPlaceholder : ''}
                  aria-label={typeof searchPlaceholder === 'string' ? searchPlaceholder : undefined}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActive(0);
                  }}
                  onKeyDown={handleSearchKeyDown}
                />
              </li>
            )}
            {filtered.length === 0 ? (
              <li className="msel__no-match" role="presentation">
                <IconSearch className="icon--sm msel__no-match-icon" />
                <span>{noMatchText ?? 'No matches found'}</span>
              </li>
            ) : (
              filtered.map((o, i) => (
                <li key={i} role="option" aria-selected={o.value === normalized}>
                  <button
                    type="button"
                    ref={i === active ? activeRef : undefined}
                    className={`msel__option ${
                      o.value === normalized ? 'msel__option--selected' : ''
                    } ${i === active ? 'msel__option--active' : ''}`}
                    disabled={o.disabled}
                    onMouseEnter={() => setActive(i)}
                    onFocus={() => setActive(i)}
                    onClick={() => choose(o.value)}
                  >
                    <span className="msel__option-label">{o.label}</span>
                    {o.value === normalized && (
                      <IconCheck className="icon--sm msel__option-check" />
                    )}
                  </button>
                </li>
              ))
            )}
          </ul>
        </Popover>
      )}
    </div>
  );
}