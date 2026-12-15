import { useEffect, useRef, useState } from 'react';
import type { Booking, StayStatus } from '@/shared/types';
import { useI18n } from '@/shared/hooks/useI18n';
import { STAY_STATUSES } from '@/shared/utils/stayStatus';
import { STAY_DOT_COLORS, STAY_LABELS } from '@/features/bookings/bookingsView';
import { Msi } from '@/shared/components/ui/Msi';
import { Popover } from '@/shared/components/ui/Popover';
import { useCloseOnScroll } from '@/shared/components/ui/useCloseOnScroll';
import { useClickOutside } from '@/shared/components/ui/useClickOutside';
import { usePopupPlacement } from '@/shared/components/ui/usePopupPlacement';

/**
 * FRONTEND-001: editable in-card stay-status pill (menu mirrors the old
 * control). Extracted verbatim from `pages/bookings/BookingsPage.tsx`.
 */
export function StayStatusSwitch({
  booking,
  stayStatus,
  onApply,
}: {
  booking: Booking;
  stayStatus: StayStatus;
  onApply: (status: StayStatus) => void;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const { up, dx, dy } = usePopupPlacement(open, wrapRef, menuRef, { fixed: true, anchor: 'end' });
  useCloseOnScroll(open, wrapRef, () => setOpen(false), menuRef);
  useClickOutside(open, wrapRef, () => setOpen(false), menuRef);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const checkedIn = stayStatus === 'Checked In';
  const cancelled = stayStatus === 'Cancelled' || stayStatus === 'No Show';

  return (
    <div className="bkd-card__stay-wrap" ref={wrapRef}>
      <button
        type="button"
        className={`bkd-pill bkd-pill--stay${checkedIn ? '' : ' bkd-pill--stay-muted'}${cancelled ? ' bkd-pill--stay-cancelled' : ''}`}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-haspopup="menu"
        aria-expanded={open}
        title={t('bookings.changeStayStatus')}
        aria-label={`${t('bookings.changeStayStatus')} ${booking.clientName}`}
      >
        {checkedIn && <span className="bkd-live-dot" aria-hidden="true" />}
        {t(STAY_LABELS[stayStatus])}
      </button>
      {open && (
        <Popover open={open} triggerRef={wrapRef}>
        <div
          ref={menuRef}
          className={`bkd-menu__list bkd-menu__list--card ${up ? 'bkd-menu__list--up' : ''}`}
          style={dx || dy ? { transform: `translate(${dx}px, ${dy}px)` } : undefined}
          role="menu"
        >
          {STAY_STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              role="menuitem"
              className="bkd-menu__item"
              onClick={(e) => {
                e.stopPropagation();
                setOpen(false);
                onApply(s);
              }}
            >
              <span className="bkd-menu__dot" style={{ backgroundColor: STAY_DOT_COLORS[s] }} aria-hidden="true" />
              <span>{t(STAY_LABELS[s])}</span>
              {s === stayStatus && <Msi name="check" size={16} cls="bkd-menu__check" />}
            </button>
          ))}
        </div>
        </Popover>
      )}
    </div>
  );
}
