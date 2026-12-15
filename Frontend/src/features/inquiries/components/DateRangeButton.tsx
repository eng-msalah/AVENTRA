import { useRef, useState } from 'react';
import { Msi } from '@/shared/components/ui';
import { Popover } from '@/shared/components/ui/Popover';
import { useCloseOnScroll } from '@/shared/components/ui/useCloseOnScroll';
import { useClickOutside } from '@/shared/components/ui/useClickOutside';
import { usePopupPlacement } from '@/shared/components/ui/usePopupPlacement';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatDate } from '@/shared/utils/format';

export function DateRangeButton({
  from,
  to,
  onChange,
}: {
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const { up, dx, dy } = usePopupPlacement(open, wrapRef, menuRef, { fixed: true });
  useCloseOnScroll(open, wrapRef, () => setOpen(false), menuRef);
  useClickOutside(open, wrapRef, () => setOpen(false), menuRef);

  const label =
    from || to
      ? t('inquiries.dateFilterRange')
          .replace('{from}', from ? formatDate(from) : '…')
          .replace('{to}', to ? formatDate(to) : '…')
      : t('inquiries.dateFilterAll');

  return (
    <div className="iq-datewrap" ref={wrapRef}>
      <button type="button" className="iq-datebtn" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <Msi name="calendar_today" size={14} />
        <span>{label}</span>
      </button>
      {open && (
        <Popover open={open} triggerRef={wrapRef}>
        <div
          ref={menuRef}
          className={`iq-dates ${up ? 'iq-dates--up' : ''}`}
          style={dx || dy ? { transform: `translate(${dx}px, ${dy}px)` } : undefined}
          role="dialog"
          aria-label={t('filters.dateRange')}
        >
          <label>
            {t('filters.dateFrom')}
            <input
              type="date"
              value={from}
              onChange={(e) => onChange(e.target.value, to)}
            />
          </label>
          <label>
            {t('filters.dateTo')}
            <input
              type="date"
              value={to}
              onChange={(e) => onChange(from, e.target.value)}
            />
          </label>
        </div>
        </Popover>
      )}
    </div>
  );
}
