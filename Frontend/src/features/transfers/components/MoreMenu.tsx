import { useEffect, useRef, useState } from 'react';
import { Msi } from '@/shared/components/ui';

export function MoreMenu({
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
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="trf-more" ref={ref}>
      <button
        type="button"
        className="trf-iconbtn trf-iconbtn--icon"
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
        <div className="trf-more__list" role="menu">
          <button
            type="button"
            className="trf-more__item"
            role="menuitem"
            onClick={(e) => {
              e.stopPropagation();
              setOpen(false);
              onArchive();
            }}
          >
            <Msi name={archived ? 'undo' : 'archive'} size={16} />
            <span>{t(archived ? 'transfer.restore' : 'transfer.archive')}</span>
          </button>
          <button
            type="button"
            className="trf-more__item trf-more__item--danger"
            role="menuitem"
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
      )}
    </div>
  );
}
