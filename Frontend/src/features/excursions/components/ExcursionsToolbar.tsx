import type { ExcursionSortKey, SortDirection } from '@/shared/types';
import { Msi } from '@/shared/components/ui';
import { useI18n } from '@/shared/hooks/useI18n';
import type { FilterKey } from '../excursionsView';

interface ExcursionsToolbarProps {
  search: string;
  onSearchChange: (value: string) => void;
  filter: FilterKey;
  onFilterChange: (filter: FilterKey) => void;
  counts: Record<FilterKey, number>;
  providerHubs: { id: string; label: string; count: number }[];
  activeCount: number;
  providerFilter: string;
  onProviderFilterChange: (value: string) => void;
  tripTypeHubs: { label: string; count: number }[];
  tripTypeFilter: string;
  onTripTypeFilterChange: (value: string) => void;
  sortKey: ExcursionSortKey;
  onSortKeyChange: (value: ExcursionSortKey) => void;
  sortDir: SortDirection;
  onToggleSortDir: () => void;
  exporting: boolean;
  sortedCount: number;
  onExport: () => void;
}

export function ExcursionsToolbar({
  search,
  onSearchChange,
  filter,
  onFilterChange,
  counts,
  providerHubs,
  activeCount,
  providerFilter,
  onProviderFilterChange,
  tripTypeHubs,
  tripTypeFilter,
  onTripTypeFilterChange,
  sortKey,
  onSortKeyChange,
  sortDir,
  onToggleSortDir,
  exporting,
  sortedCount,
  onExport,
}: ExcursionsToolbarProps) {
  const { t } = useI18n();

  const pills: { key: FilterKey; label: string; alert?: boolean }[] = [
    { key: 'all', label: t('excursions.ops.f.all') },
    { key: 'upcoming', label: t('excursions.ops.f.upcoming') },
    { key: 'today', label: t('excursions.ops.f.today') },
    { key: 'unpaid', label: t('excursions.ops.f.unpaid'), alert: true },
    { key: 'archived', label: t('excursions.ops.f.archived') },
  ];

  const sortOptions: { value: ExcursionSortKey; labelKey: string }[] = [
    { value: 'createdAt', labelKey: 'filters.sortCreated' },
    { value: 'clientName', labelKey: 'table.client' },
    { value: 'tripDate', labelKey: 'table.tripDate' },
    { value: 'priceBase', labelKey: 'excursion.clientPrice' },
    { value: 'remainingBase', labelKey: 'table.remaining' },
  ];

  return (
    <div className="exo-toolbar">
      <div className="exo-toolbar__row">
        <div className="exo-search">
          <Msi name="search" size={18} cls="exo-search__ic" />
          <input
            type="text"
            className="exo-search__input"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t('excursions.ops.searchPlaceholder')}
          />
          <span className="exo-search__kbd" aria-hidden="true">
            ⌘K
          </span>
        </div>
        <div className="exo-filters">
          {pills.map((p) => (
            <button
              key={p.key}
              type="button"
              className={`exo-filter${filter === p.key ? ' exo-filter--active' : ''}${
                p.alert && filter !== p.key ? ' exo-filter--alert' : ''
              }`}
              onClick={() => onFilterChange(p.key)}
            >
              {p.alert && <span className="exo-filter__dot" aria-hidden="true" />}
              <span>{p.label}</span>
              <span className="exo-filter__n">({counts[p.key]})</span>
            </button>
          ))}
        </div>
      </div>

      <div className="exo-toolbar__row exo-toolbar__row--split">
        <div className="exo-hubs">
          <span className="exo-hubs__label exo-label">{t('excursions.ops.hubs')}</span>
          <button
            type="button"
            className={`exo-hub${!providerFilter ? ' exo-hub--active' : ''}`}
            onClick={() => onProviderFilterChange('')}
          >
            {t('common.all')} ({activeCount})
          </button>
          {providerHubs.map((h) => (
            <button
              key={h.id}
              type="button"
              className={`exo-hub${providerFilter === h.id ? ' exo-hub--active' : ''}`}
              onClick={() => onProviderFilterChange(providerFilter === h.id ? '' : h.id)}
            >
              {h.label} ({h.count})
            </button>
          ))}
        </div>
        <div className="exo-tools">
          <select
            className="exo-select"
            value={tripTypeFilter}
            onChange={(e) => onTripTypeFilterChange(e.target.value)}
            aria-label={t('excursions.ops.category')}
          >
            <option value="">
              {t('excursions.ops.category')}: {t('common.all')}
            </option>
            {tripTypeHubs.map((h) => (
              <option key={h.label} value={h.label}>
                {h.label} ({h.count})
              </option>
            ))}
          </select>
          <select
            className="exo-select"
            value={sortKey}
            onChange={(e) => onSortKeyChange(e.target.value as ExcursionSortKey)}
            aria-label={t('filters.sortBy')}
          >
            {sortOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {t(o.labelKey)}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="exo-tool"
            onClick={onToggleSortDir}
            title={t('filters.sortDir')}
            aria-label={t('filters.sortDir')}
          >
            <Msi name={sortDir === 'asc' ? 'arrow_upward' : 'arrow_downward'} size={16} />
          </button>
          <button
            type="button"
            className="exo-tool"
            onClick={onExport}
            disabled={exporting || sortedCount === 0}
          >
            <Msi name="ios_share" size={16} />
            {t('excursions.ops.export')}
          </button>
        </div>
      </div>
    </div>
  );
}
