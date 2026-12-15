import type { Dispatch, SetStateAction } from 'react';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatNumber } from '@/shared/utils/format';
import { Msi } from '@/shared/components/ui/Msi';

/**
 * FRONTEND-001: the list footer (showing-count + sync/SSL telemetry) and the
 * pagination nav. Extracted verbatim from `pages/bookings/BookingsPage.tsx`; the page
 * hands over its `setPage` state setter so the functional updates are
 * byte-identical.
 */
export function BookingsFooter({
  shown,
  total,
  syncOk,
  syncLabelKey,
  page,
  pageCount,
  pageItems,
  setPage,
}: {
  shown: number;
  total: number;
  syncOk: boolean;
  syncLabelKey: string;
  page: number;
  pageCount: number;
  pageItems: (number | 'gap')[];
  setPage: Dispatch<SetStateAction<number>>;
}) {
  const { t } = useI18n();

  return (
    <footer className="bkd-foot">
      <p className="bkd-foot__meta">
        <span className="bkd-foot__tele">
          {t('bookings.showingCount')
            .replace('{shown}', formatNumber(shown, 0))
            .replace('{total}', formatNumber(total, 0))}
        </span>
        <span className="bkd-foot__tele">â€¢</span>
        <span className={`bkd-foot__tele${syncOk ? ' bkd-foot__tele--s' : ''}`}>
          <Msi name={syncOk ? 'cloud_done' : 'cloud_off'} size={14} />
          {t(syncLabelKey)}
        </span>
        <span className="bkd-foot__tele bkd-foot__tele--s">â€¢</span>
        <span className="bkd-foot__tele">{t('bookings.sslActive')}</span>
      </p>
      <nav className="bkd-pager" aria-label={t('bookings.prevPage')}>
        <button
          type="button"
          className="bkd-pager__nav"
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          disabled={page <= 1}
          aria-label={t('bookings.prevPage')}
        >
          <Msi name="chevron_left" size={16} />
        </button>
        {pageItems.map((it, idx) =>
          it === 'gap' ? (
            <span key={`gap-${idx}`} className="bkd-pager__gap">â€¦</span>
          ) : (
            <button
              key={it}
              type="button"
              className={`bkd-pager__num ${it === page ? 'bkd-pager__num--active' : ''}`}
              onClick={() => setPage(it)}
              aria-current={it === page ? 'page' : undefined}
            >
              {it}
            </button>
          ),
        )}
        <button
          type="button"
          className="bkd-pager__nav"
          onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
          disabled={page >= pageCount}
          aria-label={t('bookings.nextPage')}
        >
          <Msi name="chevron_right" size={16} />
        </button>
      </nav>
    </footer>
  );
}
