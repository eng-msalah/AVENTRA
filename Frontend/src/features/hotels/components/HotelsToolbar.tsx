import type { SortDirection } from '@/shared/types';
import { Msi } from '@/shared/components/ui';
import { useI18n } from '@/shared/hooks/useI18n';
import type { FilterKey, HotelSortKey } from '../hotelsView';

interface CityHub {
  id: string;
  label: string;
  count: number;
}

interface HotelsToolbarProps {
  search: string;
  onSearchChange: (value: string) => void;
  filter: FilterKey;
  onFilterChange: (filter: FilterKey) => void;
  counts: Record<FilterKey, number>;
  cityFilter: string;
  onCityFilterChange: (city: string) => void;
  cityHubs: CityHub[];
  activeCount: number;
  sortKey: HotelSortKey;
  onSortKeyChange: (key: HotelSortKey) => void;
  sortDir: SortDirection;
  onToggleSortDir: () => void;
}

export function HotelsToolbar({
  search,
  onSearchChange,
  filter,
  onFilterChange,
  counts,
  cityFilter,
  onCityFilterChange,
  cityHubs,
  activeCount,
  sortKey,
  onSortKeyChange,
  sortDir,
  onToggleSortDir,
}: HotelsToolbarProps) {
  const { t } = useI18n();

  const pills: { key: FilterKey; label: string; alert?: boolean }[] = [
    { key: 'all', label: t('hotels.ops.f.all') },
    { key: 'active', label: t('hotels.ops.f.active') },
    { key: 'expired', label: t('hotels.ops.f.expired'), alert: true },
    { key: 'archived', label: t('hotels.ops.f.archived') },
  ];

  const sortOptions: { value: HotelSortKey; labelKey: string }[] = [
    { value: 'createdAt', labelKey: 'filters.sortCreated' },
    { value: 'hotelName', labelKey: 'hotel.hotelName' },
    { value: 'city', labelKey: 'hotel.city' },
    { value: 'roomTypes', labelKey: 'hotels.stats.roomTypes' },
    { value: 'bookings', labelKey: 'hotels.stats.linkedBookings' },
  ];

  return (
    <div className="htl-toolbar">
      <div className="htl-toolbar__row">
        <div className="htl-search">
          <Msi name="search" size={18} cls="htl-search__ic" />
          <input
            type="text"
            className="htl-search__input"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t('hotels.ops.searchPlaceholder')}
          />
          <span className="htl-search__kbd" aria-hidden="true">
            ⌘K
          </span>
        </div>
        <div className="htl-filters">
          {pills.map((p) => (
            <button
              key={p.key}
              type="button"
              className={`htl-filter${filter === p.key ? ' htl-filter--active' : ''}${
                p.alert && filter !== p.key ? ' htl-filter--alert' : ''
              }`}
              onClick={() => onFilterChange(p.key)}
            >
              {p.alert && <span className="htl-filter__dot" aria-hidden="true" />}
              <span>{p.label}</span>
              <span className="htl-filter__n">({counts[p.key]})</span>
            </button>
          ))}
        </div>
      </div>

      <div className="htl-toolbar__row htl-toolbar__row--split">
        <div className="htl-hubs">
          <span className="htl-hubs__label htl-label">{t('hotels.ops.hubs')}</span>
          <button
            type="button"
            className={`htl-hub${!cityFilter ? ' htl-hub--active' : ''}`}
            onClick={() => onCityFilterChange('')}
          >
            {t('common.all')} ({activeCount})
          </button>
          {cityHubs.map((h) => (
            <button
              key={h.id}
              type="button"
              className={`htl-hub${cityFilter === h.id ? ' htl-hub--active' : ''}`}
              onClick={() => onCityFilterChange(cityFilter === h.id ? '' : h.id)}
            >
              {h.label} ({h.count})
            </button>
          ))}
        </div>
        <div className="htl-tools">
          <span className="htl-livechip">
            <span className="htl-livechip__dot" aria-hidden="true" />
            {t('hotels.ops.live')}
          </span>
          <select
            className="htl-select"
            value={sortKey}
            onChange={(e) => onSortKeyChange(e.target.value as HotelSortKey)}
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
            className="htl-tool"
            onClick={onToggleSortDir}
            title={t('filters.sortDir')}
            aria-label={t('filters.sortDir')}
          >
            <Msi name={sortDir === 'asc' ? 'arrow_upward' : 'arrow_downward'} size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
