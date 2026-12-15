import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import type {
  InquiryFilters,
  InquirySortKey,
  InquiryStatus,
  InquiryType,
  SortDirection,
} from '@/shared/types';
import { Msi } from '@/shared/components/ui';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatNumber } from '@/shared/utils/format';
import { SORT_KEYS, STATUSES, TYPES, type InquiryStats } from '../inquiriesView';
import { DateRangeButton } from './DateRangeButton';

interface InquiriesFiltersProps {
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
}

export function InquiriesFilters({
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
}: InquiriesFiltersProps) {
  const { t } = useI18n();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const pillsRef = useRef<HTMLDivElement>(null);

  const hasActiveFilters =
    !!filters.search ||
    !!filters.status ||
    !!filters.inquiryType ||
    !!filters.assignedTo ||
    !!filters.dateFrom ||
    !!filters.dateTo ||
    showArchived;

  const activeFilterCount =
    (filters.search ? 1 : 0) +
    (filters.inquiryType ? 1 : 0) +
    (filters.assignedTo ? 1 : 0) +
    (filters.dateFrom || filters.dateTo ? 1 : 0) +
    (showArchived ? 1 : 0);

  useEffect(() => {
    const strip = pillsRef.current;
    if (!strip || strip.scrollWidth <= strip.clientWidth + 1) return;
    const active = strip.querySelector<HTMLElement>('.iq-pill--on');
    if (!active) return;
    const rect = strip.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    active.scrollIntoView({
      behavior: reduced ? 'auto' : 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }, [filters.status]);

  const labelForType = (type: InquiryType) => t(`inquiries.type.${type}`);
  const labelForStatus = (status: InquiryStatus) => t(`inquiries.status.${status}`);

  return (
    <>
      <div className="iq-search">
        <div className="iq-search__input-wrap">
          <Msi name="search" size={16} cls="iq-search__icon" />
          <input
            className="iq-search__input"
            placeholder={t('inquiries.searchPlaceholder')}
            value={filters.search}
            onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
          />
          <span className="iq-search__kbd">⌘K</span>
        </div>

        <div
          ref={pillsRef}
          className="iq-pills"
          role="tablist"
          aria-label={t('inquiries.filters.status')}
        >
          <button
            type="button"
            role="tab"
            aria-selected={!filters.status}
            className={`iq-pill${!filters.status ? ' iq-pill--on' : ''}`}
            onClick={() => setFilters((f) => ({ ...f, status: '' }))}
          >
            {t('common.all')}
            <span className="iq-pill__count">{formatNumber(stats.activeCount, 0)}</span>
          </button>
          {STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              role="tab"
              aria-selected={filters.status === s}
              className={`iq-pill${filters.status === s ? ' iq-pill--on' : ''}`}
              onClick={() => setFilters((f) => ({ ...f, status: s }))}
            >
              {labelForStatus(s)}
              <span className="iq-pill__count">{formatNumber(stats.statusCounts[s], 0)}</span>
            </button>
          ))}
        </div>
      </div>

      <div
        id="iq-filter-panel"
        className={`iq-filters${filtersOpen ? ' iq-filters--open' : ''}`}
      >
        <button
          type="button"
          className="iq-filters__toggle"
          aria-expanded={filtersOpen}
          aria-controls="iq-filter-panel"
          onClick={() => setFiltersOpen((o) => !o)}
        >
          <Msi name="tune" size={16} />
          <span>{t('common.filters')}</span>
          {activeFilterCount > 0 && (
            <span className="iq-filters__badge">{formatNumber(activeFilterCount, 0)}</span>
          )}
          <Msi
            name="expand_more"
            size={18}
            cls={`iq-filters__chev${filtersOpen ? ' iq-filters__chev--on' : ''}`}
          />
        </button>

        <div className="iq-fselect">
          <select
            value={filters.inquiryType}
            onChange={(e) =>
              setFilters((f) => ({
                ...f,
                inquiryType: e.target.value as InquiryFilters['inquiryType'],
              }))
            }
            aria-label={t('inquiries.filters.type')}
          >
            <option value="">
              {t('inquiries.filters.type')}: {t('common.all')}
            </option>
            {TYPES.map((ty) => (
              <option key={ty} value={ty}>
                {labelForType(ty)}
              </option>
            ))}
          </select>
          <Msi name="expand_more" size={16} cls="iq-fselect__caret" />
        </div>

        {assignedOptions.length > 0 && (
          <div className="iq-fselect">
            <select
              value={filters.assignedTo}
              onChange={(e) => setFilters((f) => ({ ...f, assignedTo: e.target.value }))}
              aria-label={t('inquiries.filters.assigned')}
            >
              <option value="">
                {t('inquiries.filters.assigned')}: {t('common.all')}
              </option>
              {assignedOptions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            <Msi name="expand_more" size={16} cls="iq-fselect__caret" />
          </div>
        )}

        <DateRangeButton
          from={filters.dateFrom}
          to={filters.dateTo}
          onChange={(from, to) => setFilters((f) => ({ ...f, dateFrom: from, dateTo: to }))}
        />

        <div className="iq-fselect">
          <select
            value={sortKey}
            onChange={(e) => onSort(e.target.value as InquirySortKey)}
            aria-label={t('filters.sortBy')}
          >
            {SORT_KEYS.map((k) => (
              <option key={k.key} value={k.key}>
                {t('filters.sortBy')}: {t(k.labelKey)}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="iq-fselect__toggle"
            onClick={onToggleSortDir}
            title={sortDir === 'asc' ? t('filters.asc') : t('filters.desc')}
          >
            <Msi name={sortDir === 'asc' ? 'arrow_upward' : 'arrow_downward'} size={16} />
          </button>
        </div>

        <label className="iq-check">
          <input type="checkbox" checked={showArchived} onChange={onToggleArchived} />
          {t('inquiries.archived')}
          {archivedCount > 0 && (
            <span className="iq-pill__count">({formatNumber(archivedCount, 0)})</span>
          )}
        </label>

        {hasActiveFilters && (
          <button type="button" className="iq-filters__reset" onClick={onReset}>
            <Msi name="restart_alt" size={14} />
            {t('common.reset')}
          </button>
        )}
      </div>
    </>
  );
}
