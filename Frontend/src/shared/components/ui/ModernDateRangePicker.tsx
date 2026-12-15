import { useEffect, useMemo, useRef, useState } from 'react';
import type { ButtonHTMLAttributes, ChangeEvent, KeyboardEvent } from 'react';
import { IconCalendar, IconChevronLeft, IconChevronRight } from './Icons';
import { ModernSelect } from './ModernSelect';
import { Popover } from './Popover';
import {
  MONTHS_AR,
  MONTHS_EN,
  WEEKDAYS_AR,
  WEEKDAYS_EN,
} from './ModernDatePicker';
import { useCloseOnScroll } from './useCloseOnScroll';
import { useClickOutside } from './useClickOutside';
import { useMonthSwipe } from './useMonthSwipe';
import { usePopupPlacement } from './usePopupPlacement';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatDate, todayISO } from '@/shared/utils/format';
import './modernDatePicker.css';

const YEAR_SPAN = 20;

/** Selected date range as ISO `yyyy-mm-dd` strings. */
export interface DateRangeValue {
  from: string;
  to: string;
}

function parseISO(v: string | null | undefined): Date | null {
  if (!v || v.length !== 10) return null;
  const d = new Date(`${v}T00:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

function toISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function inRange(iso: string, min?: string, max?: string): boolean {
  if (min && iso < min) return false;
  if (max && iso > max) return false;
  return true;
}

export interface ModernDateRangePickerProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'value' | 'onChange' | 'type'> {
  /** Current range (`yyyy-mm-dd`). Either side may be empty while picking. */
  value?: Partial<DateRangeValue>;
  /** Fired after every pick; `from`/`to` are ISO `yyyy-mm-dd`. */
  onChange?: (range: DateRangeValue) => void;
  /** Earliest selectable date (ISO `yyyy-mm-dd`). */
  min?: string | number;
  /** Latest selectable date (ISO `yyyy-mm-dd`). */
  max?: string | number;
  /** Block layout: full-width trigger (form fields). */
  block?: boolean;
  /** Extra class names for the wrapper div (toolbar layout/sizing). */
  wrapClassName?: string;
  /** Optional labels for the two endpoints (e.g. "Check-in"/"Check-out").
   *  When both are given the trigger renders them as two labeled values
   *  instead of the single date-range string. */
  fromLabel?: string;
  toLabel?: string;
}

/**
 * Calenda range picker: From and To are chosen in one popup. The endpoints are
 * drawn as filled primary circles and the days between them as a tinted band.
 * Clicking picks From first, then To; clicking again starts a new range.
 */
export function ModernDateRangePicker({
  value,
  onChange,
  min,
  max,
  disabled,
  className,
  block,
  wrapClassName,
  fromLabel,
  toLabel,
  ...rest
}: ModernDateRangePickerProps) {
  const { dir, t } = useI18n();
  const isAr = dir === 'rtl';

  const [open, setOpen] = useState(false);
  const fromStr = value?.from ?? '';
  const toStr = value?.to ?? '';

  const wrapRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLButtonElement>(null);

  const { up, dx, dy, recompute } = usePopupPlacement(open, wrapRef, menuRef, { fixed: true });
  useCloseOnScroll(open, wrapRef, () => setOpen(false), menuRef);
  useClickOutside(open, wrapRef, () => setOpen(false), menuRef);

  const minStr = min == null ? undefined : String(min);
  const maxStr = max == null ? undefined : String(max);

  const monthLabels = isAr ? MONTHS_AR : MONTHS_EN;
  const weekdayLabels = isAr ? WEEKDAYS_AR : WEEKDAYS_EN;

  const startISO = fromStr || toStr;
  // Resolved once per render (not per cell) — 42 grid cells call this every
  // frame of the slide animation.
  const today = todayISO();

  const [focusISO, setFocusISO] = useState<string>(startISO || todayISO());
  const focusDate = useMemo(() => parseISO(focusISO) ?? new Date(), [focusISO]);
  const viewYear = focusDate.getFullYear();
  const viewMonth = focusDate.getMonth();

  // Re-clamp the popup after the displayed month changes (a wrap to an adjacent
  // month can shift where the grid lands), so it never drifts outside viewport.
  useEffect(() => {
    if (!open) return;
    recompute();
  }, [open, viewYear, viewMonth, recompute]);

  const label =
    fromStr && toStr
      ? `${formatDate(fromStr)} – ${formatDate(toStr)}`
      : fromStr
        ? formatDate(fromStr)
        : t('filters.dateRange');
  const isPlaceholder = !fromStr && !toStr;

  const cells = useMemo(() => {
    const lead = new Date(viewYear, viewMonth, 1).getDay();
    const dim = daysInMonth(viewYear, viewMonth);
    const prevDim = daysInMonth(viewYear, viewMonth - 1);
    // Precompute the day-of-month for every cell so the render loop never has
    // to construct a Date (or re-parse the ISO string) for each of the 42
    // buttons on every re-render — the grid re-renders on every slide-animation
    // frame, so this work is squarely in the interaction's critical path.
    const out: { iso: string; muted: boolean; day: number }[] = [];
    for (let i = 0; i < lead; i++) {
      out.push({
        iso: toISO(new Date(viewYear, viewMonth - 1, prevDim - lead + 1 + i)),
        muted: true,
        day: prevDim - lead + 1 + i,
      });
    }
    for (let d = 1; d <= dim; d++) {
      out.push({ iso: toISO(new Date(viewYear, viewMonth, d)), muted: false, day: d });
    }
    let t = 1;
    while (out.length < 42) {
      out.push({ iso: toISO(new Date(viewYear, viewMonth + 1, t)), muted: true, day: t });
      t++;
    }
    return out;
  }, [viewYear, viewMonth]);

  const yearOptions = useMemo(() => {
    const out: number[] = [];
    for (let y = viewYear - YEAR_SPAN; y <= viewYear + YEAR_SPAN; y++) out.push(y);
    return out;
  }, [viewYear]);

  // First pick sets From; second pick sets To (swapping if it lands before
  // From); a third pick starts a brand-new range.
  const apply = (iso: string) => {
    if (!fromStr) {
      onChange?.({ from: iso, to: '' });
    } else if (!toStr) {
      if (iso < fromStr) onChange?.({ from: iso, to: fromStr });
      else onChange?.({ from: fromStr, to: iso });
    } else {
      onChange?.({ from: iso, to: '' });
    }
  };

  useEffect(() => {
    if (!open) return;
    setFocusISO(startISO || todayISO());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open || !focusISO) return;
    const ae = document.activeElement as HTMLElement | null;
    const insideGrid =
      ae && (ae.classList?.contains('mdc__trigger') || ae.closest?.('.mdc__day'));
    if (!insideGrid) return;
    requestAnimationFrame(() => activeRef.current?.focus());
  }, [open, focusISO]);

  const shiftMonth = (delta: number) => {
    setFocusISO((prev) => {
      const d = parseISO(prev) ?? new Date();
      const y = d.getFullYear();
      const m = d.getMonth() + delta;
      return toISO(new Date(y, m, Math.min(d.getDate(), daysInMonth(y, m))));
    });
  };

  const swipe = useMonthSwipe({
    isAr,
    open,
    menuRef,
    shiftMonth,
  });

  const jumpTo = (mIdx: number, year: number) => {
    setFocusISO((prev) => {
      const d = parseISO(prev) ?? new Date();
      return toISO(new Date(year, mIdx, Math.min(d.getDate(), daysInMonth(year, mIdx))));
    });
  };

  const moveDay = (days: number) => {
    setFocusISO((prev) => {
      const d = parseISO(prev) ?? new Date();
      d.setDate(d.getDate() + days);
      return toISO(d);
    });
  };

  const handleTriggerKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setOpen(true);
    }
  };

  const handleMenuKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    switch (e.key) {
      case 'Escape':
        e.preventDefault();
        setOpen(false);
        break;
      case 'ArrowUp':
        e.preventDefault();
        moveDay(-7);
        break;
      case 'ArrowDown':
        e.preventDefault();
        moveDay(7);
        break;
      case 'ArrowLeft':
        e.preventDefault();
        moveDay(isAr ? 1 : -1);
        break;
      case 'ArrowRight':
        e.preventDefault();
        moveDay(isAr ? -1 : 1);
        break;
      case 'Home':
        e.preventDefault();
        jumpTo(viewMonth, viewYear);
        break;
      case 'End': {
        e.preventDefault();
        setFocusISO(toISO(new Date(viewYear, viewMonth, daysInMonth(viewYear, viewMonth))));
        break;
      }
      case 'Enter':
      case ' ':
        e.preventDefault();
        if (focusISO && inRange(focusISO, minStr, maxStr)) apply(focusISO);
        break;
      case 'Tab':
        setOpen(false);
        break;
      default:
        break;
    }
  };

  const onMonthChange = (e: ChangeEvent<HTMLSelectElement>) => {
    const m = Number(e.target.value) - 1;
    if (Number.isFinite(m) && m >= 0 && m <= 11) jumpTo(m, viewYear);
  };

  const onYearChange = (e: ChangeEvent<HTMLSelectElement>) => {
    const y = Number(e.target.value);
    if (Number.isFinite(y)) jumpTo(viewMonth, y);
  };

  const triggerClass = `mdc__trigger ${className ?? ''} ${open ? 'mdc__trigger--open' : ''}`;

  return (
    <div
      ref={wrapRef}
      dir={dir}
      className={`mdc${block ? ' mdc--block' : ''}${wrapClassName ? ` ${wrapClassName}` : ''}`}
    >
      <button
        type="button"
        {...rest}
        className={triggerClass}
        onClick={() => !disabled && setOpen((o) => !o)}
        onKeyDown={handleTriggerKeyDown}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        {fromLabel && toLabel ? (
          <span className={`mdc__value mdc__value--split ${isPlaceholder ? 'mdc__value--placeholder' : ''}`}>
            <span className="mdc__field">
              <span className="mdc__field-label">{fromLabel}</span>
              <span className="mdc__field-value">{fromStr ? formatDate(fromStr) : '—'}</span>
            </span>
            <span className="mdc__field-sep" aria-hidden="true">
              ·
            </span>
            <span className="mdc__field">
              <span className="mdc__field-label">{toLabel}</span>
              <span className="mdc__field-value">{toStr ? formatDate(toStr) : '—'}</span>
            </span>
          </span>
        ) : (
          <span className={`mdc__value ${isPlaceholder ? 'mdc__value--placeholder' : ''}`}>
            {label}
          </span>
        )}
        <span className="mdc__icon" aria-hidden="true">
          <IconCalendar className="icon--sm" />
        </span>
      </button>

      {open && (
        <Popover open={open} triggerRef={wrapRef}>
          <div
            ref={menuRef}
            className={`mdc__menu ${up ? 'mdc__menu--up' : ''}`}
            style={dx || dy ? { transform: `translate(${dx}px, ${dy}px)` } : undefined}
            role="dialog"
            aria-modal="false"
            onKeyDown={handleMenuKeyDown}
            onPointerDown={swipe.onPointerDown}
            onPointerUp={swipe.onPointerUp}
            onPointerCancel={swipe.onPointerCancel}
          >
          <div className="mdc__head">
            <button
              type="button"
              className="mdc__nav mdc__nav--prev"
              onClick={() => swipe.go(-1)}
              tabIndex={-1}
              aria-label={isAr ? 'الشهر السابق' : 'Previous month'}
            >
              <IconChevronLeft className="icon--sm" />
            </button>
            <ModernSelect
              value={String(viewMonth + 1)}
              onChange={onMonthChange}
              wrapClassName="mdc__jump mdc__jump--month"
              className="mdc__jump-select"
              aria-label={isAr ? 'الشهر' : 'Month'}
            >
              {monthLabels.map((lab, i) => (
                <option key={lab} value={String(i + 1)}>
                  {lab}
                </option>
              ))}
            </ModernSelect>
            <ModernSelect
              value={String(viewYear)}
              onChange={onYearChange}
              wrapClassName="mdc__jump mdc__jump--year"
              className="mdc__jump-select"
              aria-label={isAr ? 'السنة' : 'Year'}
            >
              {yearOptions.map((y) => (
                <option key={y} value={String(y)}>
                  {y}
                </option>
              ))}
            </ModernSelect>
            <button
              type="button"
              className="mdc__nav mdc__nav--next"
              onClick={() => swipe.go(1)}
              tabIndex={-1}
              aria-label={isAr ? 'الشهر التالي' : 'Next month'}
            >
              <IconChevronRight className="icon--sm" />
            </button>
          </div>

          <div className="mdc__weekdays" aria-hidden="true">
            {weekdayLabels.map((w) => (
              <span key={w} className="mdc__weekday">
                {w}
              </span>
            ))}
          </div>

          <div className="mdc__shelf">
            <div
              className={`mdc__grid${swipe.gridAnimClass ? ` ${swipe.gridAnimClass}` : ''}`}
              role="grid"
            >
              {cells.map((c) => {
                const { iso, muted, day } = c;
                const isToday = iso === today;
                const isFocus = iso === focusISO;
                const isFrom = iso === fromStr;
                const isTo = iso === toStr;
                const isSelected = isFrom || isTo;
                const isInRange =
                  Boolean(fromStr && toStr) && iso > fromStr && iso < toStr;
                const cellDisabled = !inRange(iso, minStr, maxStr);
                return (
                  <span key={iso} role="gridcell" className="mdc__cell">
                    <button
                      ref={isFocus ? activeRef : undefined}
                      type="button"
                      tabIndex={-1}
                      className={`mdc__day ${muted ? 'mdc__day--muted' : ''} ${
                        isSelected ? 'mdc__day--selected' : ''
                      } ${isInRange ? 'mdc__day--in-range' : ''} ${
                        isToday ? 'mdc__day--today' : ''
                      } ${isFocus ? 'mdc__day--focus' : ''}`}
                      disabled={cellDisabled}
                      aria-selected={isSelected || undefined}
                      aria-current={isToday ? 'date' : undefined}
                      aria-label={formatDate(iso)}
                      onClick={() => {
                        if (swipe.consumeSwipe()) return;
                        setFocusISO(iso);
                        apply(iso);
                      }}
                    >
                      {day}
                    </button>
                  </span>
                );
              })}
            </div>
          </div>
        </div>
        </Popover>
      )}
    </div>
  );
}