import type { RefObject } from 'react';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatNumber } from '@/shared/utils/format';
import {
  SERVICE_OPTIONS,
  SORT_OPTIONS,
  STATUS_TABS,
  type ServiceFilter,
  type SortKey,
  type StatusFilter,
} from '../clientsView';
import { Msi } from '@/shared/components/ui';

interface ClientsFilterBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  searchRef: RefObject<HTMLInputElement>;
  serviceFilter: ServiceFilter;
  onServiceFilterChange: (value: ServiceFilter) => void;
  sortBy: SortKey;
  onSortByChange: (value: SortKey) => void;
  statusFilter: StatusFilter;
  onStatusFilterChange: (value: StatusFilter) => void;
  statusCounts: Record<StatusFilter, number>;
  showArchived: boolean;
  onToggleArchived: () => void;
  archivedCount: number;
}

export function ClientsFilterBar({
  search,
  onSearchChange,
  searchRef,
  serviceFilter,
  onServiceFilterChange,
  sortBy,
  onSortByChange,
  statusFilter,
  onStatusFilterChange,
  statusCounts,
  showArchived,
  onToggleArchived,
  archivedCount,
}: ClientsFilterBarProps) {
  const { t } = useI18n();

  return (
    <div className="cld-filterbar">
      <div className="cld-filterbar__row">
        <label className="cld-search">
          <Msi name="search" size={20} cls="cld-search__icon" />
          <input
            ref={searchRef}
            type="search"
            className="cld-search__input"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t('clients.searchPlaceholder')}
          />
          <span className="cld-search__kbd">⌘K</span>
        </label>
        <div className="cld-filterbar__selects">
          <label className="cld-fselect">
            <select
              value={serviceFilter}
              onChange={(e) => onServiceFilterChange(e.target.value as ServiceFilter)}
              aria-label={t('clients.serviceAll')}
            >
              {SERVICE_OPTIONS.map((o) => (
                <option key={o.key} value={o.key}>
                  {t(o.labelKey)}
                </option>
              ))}
            </select>
            <Msi name="expand_more" size={18} cls="cld-fselect__caret" />
          </label>
          <label className="cld-fselect cld-fselect--narrow">
            <select
              value={sortBy}
              onChange={(e) => onSortByChange(e.target.value as SortKey)}
              aria-label={t('clients.sortRecent')}
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.key} value={o.key}>
                  {t(o.labelKey)}
                </option>
              ))}
            </select>
            <Msi name="expand_more" size={18} cls="cld-fselect__caret" />
          </label>
        </div>
      </div>
      <div className="cld-caps" role="tablist" aria-label={t('clients.filterAll')}>
        {STATUS_TABS.map((s) => (
          <button
            key={s.key}
            type="button"
            role="tab"
            aria-selected={statusFilter === s.key}
            className={`cld-caps__btn ${statusFilter === s.key ? 'cld-caps__btn--on' : ''}`}
            onClick={() => onStatusFilterChange(s.key)}
          >
            {t(s.labelKey)} ({formatNumber(statusCounts[s.key], 0)})
          </button>
        ))}
        <button
          type="button"
          role="tab"
          aria-selected={showArchived}
          className={`cld-caps__btn cld-caps__btn--archived ${showArchived ? 'cld-caps__btn--on' : ''}`}
          onClick={onToggleArchived}
        >
          {t('clients.filterArchived')} ({formatNumber(archivedCount, 0)})
        </button>
      </div>
    </div>
  );
}
