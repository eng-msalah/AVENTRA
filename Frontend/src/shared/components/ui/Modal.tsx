import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { useI18n } from '@/shared/hooks/useI18n';
import { IconClose } from './Icons';

interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  /** Optional class added to the .modal element (e.g. custom header styling). */
  className?: string;
  /** Optional custom header content. When provided it replaces the default bar. */
  header?: ReactNode;
}

const SIZES = {
  sm: 'modal--sm',
  md: 'modal--md',
  lg: 'modal--lg',
} as const;

function getFocusable(el: HTMLElement): HTMLElement[] {
  return Array.from(
    el.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
  size = 'md',
  className,
  header,
}: ModalProps) {
  const { t } = useI18n();
  const dialogRef = useRef<HTMLDivElement>(null);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key !== 'Tab' || !dialogRef.current) return;
      const focusable = getFocusable(dialogRef.current);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    },
    [onClose],
  );

  // Latest keydown handler kept in a ref so changing callbacks (e.g. inline
  // arrows recreated on every parent render) do not re-trigger the focus
  // effect below — that used to steal focus from inputs while typing.
  const keyHandlerRef = useRef(handleKeyDown);
  keyHandlerRef.current = handleKeyDown;

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    // Lock background scrolling while the dialog is open.
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // Move focus into the dialog after paint.
    requestAnimationFrame(() => {
      if (!dialogRef.current) return;
      const focusable = getFocusable(dialogRef.current);
      const preferred = dialogRef.current.querySelector<HTMLElement>('[data-autofocus]');
      (preferred ?? focusable[0] ?? dialogRef.current).focus();
    });
    const onKeyDown = (e: KeyboardEvent) => keyHandlerRef.current(e);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
      prev?.focus();
    };
  }, [open]);

  if (!open) return null;
  return (
    <div className="modal-overlay" role="presentation">
      <div
        className="modal-backdrop"
        onClick={onClose}
        aria-hidden
      />
      <div className="modal-scroll">
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-label={title}
          tabIndex={-1}
          className={`modal ${SIZES[size]}${className ? ` ${className}` : ''}`}
        >
          {header ?? (
            <div className="modal__header">
              <h3 className="modal__title">{title}</h3>
              <button
                onClick={onClose}
                className="btn--icon"
                aria-label={t('common.close')}
              >
                <IconClose className="icon--md" />
              </button>
            </div>
          )}
          <div className="modal__body">{children}</div>
        </div>
      </div>
    </div>
  );
}
