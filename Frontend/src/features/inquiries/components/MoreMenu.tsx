import { useRef, type ReactNode } from 'react';
import { Msi } from '@/shared/components/ui';
import { Popover } from '@/shared/components/ui/Popover';
import { useCloseOnScroll } from '@/shared/components/ui/useCloseOnScroll';
import { useClickOutside } from '@/shared/components/ui/useClickOutside';
import { usePopupPlacement } from '@/shared/components/ui/usePopupPlacement';

export function MoreMenu({
  open,
  onToggle,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const { up, dx, dy } = usePopupPlacement(open, wrapRef, menuRef, { fixed: true, anchor: 'end' });
  useCloseOnScroll(open, wrapRef, onClose, menuRef);
  useClickOutside(open, wrapRef, onClose, menuRef);

  return (
    <div className="iq-menu" ref={wrapRef}>
      <button
        type="button"
        className="iq-act-icon"
        aria-haspopup="menu"
        aria-expanded={open}
        title={title}
        aria-label={title}
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
      >
        <Msi name="more_vert" size={16} />
      </button>
      {open && (
        <Popover open={open} triggerRef={wrapRef}>
        <div
          ref={menuRef}
          className={`iq-menu__list ${up ? 'iq-menu__list--up' : ''}`}
          style={dx || dy ? { transform: `translate(${dx}px, ${dy}px)` } : undefined}
          role="menu"
        >
          {children}
        </div>
        </Popover>
      )}
    </div>
  );
}
