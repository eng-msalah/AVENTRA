import { useEffect, useRef, useState } from 'react';
import { Msi } from '@/shared/components/ui/Msi';
import { Popover } from '@/shared/components/ui/Popover';
import { useCloseOnScroll } from '@/shared/components/ui/useCloseOnScroll';
import { useClickOutside } from '@/shared/components/ui/useClickOutside';
import { usePopupPlacement } from '@/shared/components/ui/usePopupPlacement';

/**
 * FRONTEND-001: overflow menu tucking destructive actions (archive / delete)
 * away. Extracted verbatim from `pages/bookings/BookingsPage.tsx`.
 */
export function CardMoreMenu({
  archived,
  onArchive,
  onDelete,
  t,
}: {
  archived: boolean;
  onArchive: () => void;
  onDelete: () => void;
  t: (key: string) => string;
}) {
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

  return (
    <div className="bkd-menu" ref={wrapRef}>
      <button
        type="button"
        className="bkd-act-icon"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-haspopup="menu"
        aria-expanded={open}
        title={t('common.actions')}
        aria-label={t('common.actions')}
      >
        <Msi name="more_vert" size={16} />
      </button>
      {open && (
        <Popover open={open} triggerRef={wrapRef}>
        <div
          ref={menuRef}
          className={`bkd-menu__list ${up ? 'bkd-menu__list--up' : ''}`}
          style={dx || dy ? { transform: `translate(${dx}px, ${dy}px)` } : undefined}
          role="menu"
        >
          <button
            type="button"
            role="menuitem"
            className="bkd-menu__item"
            onClick={(e) => {
              e.stopPropagation();
              setOpen(false);
              onArchive();
            }}
          >
            <Msi name={archived ? 'restore' : 'archive'} size={16} />
            <span>{t(archived ? 'booking.restore' : 'booking.archive')}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            className="bkd-menu__item bkd-menu__item--danger"
            onClick={(e) => {
              e.stopPropagation();
              setOpen(false);
              onDelete();
            }}
          >
            <Msi name="delete" size={16} />
            <span>{t('common.delete')}</span>
          </button>
        </div>
        </Popover>
      )}
    </div>
  );
}
