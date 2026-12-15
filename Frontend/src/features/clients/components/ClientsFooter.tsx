import { useI18n } from '@/shared/hooks/useI18n';
import { formatNumber } from '@/shared/utils/format';

interface ClientsFooterProps {
  shownText: string;
  sortedCount: number;
  syncOk: boolean;
  syncLabelKey: string;
  page: number;
  pageCount: number;
  pageItems: (number | 'gap')[];
  onPrev: () => void;
  onNext: () => void;
  onPage: (page: number) => void;
}

export function ClientsFooter({
  shownText,
  sortedCount,
  syncOk,
  syncLabelKey,
  page,
  pageCount,
  pageItems,
  onPrev,
  onNext,
  onPage,
}: ClientsFooterProps) {
  const { t } = useI18n();

  return (
    <footer className="cld-foot">
      <p className="cld-foot__meta">
        <strong>
          {t('clients.showingVerified')
            .replace('{shown}', shownText)
            .replace('{total}', formatNumber(sortedCount, 0))}
        </strong>
        <span className="cld-foot__sep">·</span>
        <span className={`cld-sys ${syncOk ? 'cld-sys--ok' : ''}`}>
          <span className="cld-sys__dot" />
          {t(syncLabelKey)}
        </span>
      </p>
      <nav className="cld-pager" aria-label={t('clients.prevPage')}>
        <button
          type="button"
          className="cld-pager__nav"
          onClick={onPrev}
          disabled={page <= 1}
        >
          {t('clients.prevPage')}
        </button>
        {pageItems.map((it, idx) =>
          it === 'gap' ? (
            <span key={`gap-${idx}`} className="cld-pager__gap">
              …
            </span>
          ) : (
            <button
              key={it}
              type="button"
              className={`cld-pager__num ${it === page ? 'cld-pager__num--active' : ''}`}
              onClick={() => onPage(it)}
              aria-current={it === page ? 'page' : undefined}
            >
              {it}
            </button>
          ),
        )}
        <button
          type="button"
          className="cld-pager__nav"
          onClick={onNext}
          disabled={page >= pageCount}
        >
          {t('clients.nextPage')}
        </button>
      </nav>
    </footer>
  );
}
