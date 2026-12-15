import type {
  CurrencyCode,
  Employee,
  Hotel,
  Inquiry,
  InquiryConvertKind,
  InquiryFilters,
  InquirySortKey,
  SortDirection,
} from '@/shared/types';
import { Msi } from '@/shared/components/ui';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatNumber } from '@/shared/utils/format';
import { PAGE_SIZE, pagerPages, type InquiryStats } from '../inquiriesView';
import { InquiriesFilters } from './InquiriesFilters';
import { InquiryCard } from './InquiryCard';
import type { Dispatch, SetStateAction } from 'react';

interface InquiriesStreamProps {
  inquiriesCount: number;
  sorted: Inquiry[];
  visible: Inquiry[];
  selectedId: string | null;
  hotels: Hotel[];
  employees: Employee[];
  base: CurrencyCode;
  admin: boolean;
  menuOpenId: string | null;
  onMenuToggle: (id: string) => void;
  onMenuClose: () => void;
  onOpen: (inquiry: Inquiry) => void;
  onWhatsApp: (inquiry: Inquiry) => void;
  onConvert: (inquiry: Inquiry, kind: InquiryConvertKind) => void;
  onToggleArchive: (inquiry: Inquiry) => void;
  onDelete: (inquiry: Inquiry) => void;
  filters: InquiryFilters;
  setFilters: Dispatch<SetStateAction<InquiryFilters>>;
  showArchived: boolean;
  onToggleArchived: () => void;
  sortKey: InquirySortKey;
  sortDir: SortDirection;
  onSort: (key: InquirySortKey) => void;
  onToggleSortDir: () => void;
  assignedOptions: string[];
  stats: InquiryStats;
  archivedCount: number;
  onReset: () => void;
  onAdd: () => void;
  pageIndex: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

export function InquiriesStream({
  inquiriesCount,
  sorted,
  visible,
  selectedId,
  hotels,
  employees,
  base,
  admin,
  menuOpenId,
  onMenuToggle,
  onMenuClose,
  onOpen,
  onWhatsApp,
  onConvert,
  onToggleArchive,
  onDelete,
  filters,
  setFilters,
  showArchived,
  onToggleArchived,
  sortKey,
  sortDir,
  onSort,
  onToggleSortDir,
  assignedOptions,
  stats,
  archivedCount,
  onReset,
  onAdd,
  pageIndex,
  totalPages,
  onPageChange,
}: InquiriesStreamProps) {
  const { t } = useI18n();

  return (
    <div className="iq-grid__stream">
      <InquiriesFilters
        filters={filters}
        setFilters={setFilters}
        showArchived={showArchived}
        onToggleArchived={onToggleArchived}
        sortKey={sortKey}
        sortDir={sortDir}
        onSort={onSort}
        onToggleSortDir={onToggleSortDir}
        assignedOptions={assignedOptions}
        stats={stats}
        archivedCount={archivedCount}
        onReset={onReset}
      />

      {inquiriesCount === 0 ? (
        <div className="iq-empty">
          <span className="iq-empty__icon">
            <Msi name="inbox" size={24} />
          </span>
          <h2 className="iq-empty__title">{t('inquiries.empty.title')}</h2>
          <p className="iq-empty__sub">{t('inquiries.empty.subtitle')}</p>
          <button type="button" className="iq-btn iq-btn--grad" onClick={onAdd}>
            <Msi name="add" size={16} />
            {t('inquiries.empty.action')}
          </button>
        </div>
      ) : sorted.length === 0 ? (
        <div className="iq-empty">
          <span className="iq-empty__icon">
            <Msi name="filter_alt_off" size={24} />
          </span>
          <h2 className="iq-empty__title">{t('inquiries.empty.title')}</h2>
          <p className="iq-empty__sub">{t('inquiries.empty.subtitle')}</p>
          <button type="button" className="iq-btn iq-btn--soft" onClick={onReset}>
            <Msi name="restart_alt" size={16} />
            {t('common.reset')}
          </button>
        </div>
      ) : (
        <>
          <div className="iq-cards">
            {visible.map((q) => (
              <InquiryCard
                key={q._id}
                inquiry={q}
                selected={selectedId === q._id}
                hotels={hotels}
                employees={employees}
                base={base}
                admin={admin}
                menuOpen={menuOpenId === q._id}
                onMenuToggle={() => onMenuToggle(q._id)}
                onMenuClose={onMenuClose}
                onOpen={onOpen}
                onWhatsApp={onWhatsApp}
                onConvert={onConvert}
                onToggleArchive={onToggleArchive}
                onDelete={onDelete}
              />
            ))}
          </div>

          <div className="iq-footer">
            <span className="iq-footer__count">
              {t('inquiries.showingOf')
                .replace(
                  '{shown}',
                  formatNumber(Math.min(sorted.length, (pageIndex + 1) * PAGE_SIZE), 0),
                )
                .replace('{total}', formatNumber(sorted.length, 0))}
            </span>
            <div className="iq-pager">
              <button
                type="button"
                className="iq-pager__btn"
                disabled={pageIndex === 0}
                onClick={() => onPageChange(Math.max(0, pageIndex - 1))}
                aria-label={t('inquiries.console.prevPage')}
              >
                <Msi name="chevron_left" size={16} />
              </button>
              {pagerPages(pageIndex, totalPages).map((p, i) =>
                p === 'gap' ? (
                  <span key={`gap-${i}`} className="iq-pager__btn iq-pager__btn--gap">
                    …
                  </span>
                ) : (
                  <button
                    key={p}
                    type="button"
                    className={`iq-pager__btn${p === pageIndex ? ' iq-pager__btn--on' : ''}`}
                    onClick={() => onPageChange(p)}
                  >
                    {formatNumber(p + 1, 0)}
                  </button>
                ),
              )}
              <button
                type="button"
                className="iq-pager__btn"
                disabled={pageIndex >= totalPages - 1}
                onClick={() => onPageChange(Math.min(totalPages - 1, pageIndex + 1))}
                aria-label={t('inquiries.console.nextPage')}
              >
                <Msi name="chevron_right" size={16} />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
