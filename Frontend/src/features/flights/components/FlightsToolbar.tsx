import { Msi } from '@/shared/components/ui';
import { useI18n } from '@/shared/hooks/useI18n';
import type { FilterKey } from '../flightsView';

interface FlightsToolbarProps {
  search: string;
  onSearchChange: (value: string) => void;
  filter: FilterKey;
  onFilterChange: (filter: FilterKey) => void;
  counts: Record<FilterKey, number>;
}

export function FlightsToolbar({
  search,
  onSearchChange,
  filter,
  onFilterChange,
  counts,
}: FlightsToolbarProps) {
  const { t } = useI18n();

  const pills: { key: FilterKey; label: string; alert?: boolean }[] = [
    { key: 'all', label: t('flights.ops.f.all') },
    { key: 'upcoming', label: t('flights.ops.f.upcoming') },
    { key: 'today', label: t('flights.ops.f.today') },
    { key: 'unpaid', label: t('flights.ops.f.unpaid'), alert: true },
    { key: 'archived', label: t('flights.ops.f.archived') },
  ];

  return (
    <div className="flc-toolbar">
      <div className="flc-search">
        <Msi name="search" size={18} cls="flc-search__ic" />
        <input
          type="text"
          className="flc-search__input"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={t('flights.ops.searchPlaceholder')}
        />
        <span className="flc-search__kbd" aria-hidden="true">
          ⌘K
        </span>
      </div>
      <div className="flc-filters">
        {pills.map((p) => (
          <button
            key={p.key}
            type="button"
            className={`flc-filter${filter === p.key ? ' flc-filter--active' : ''}${
              p.alert && filter !== p.key ? ' flc-filter--alert' : ''
            }`}
            onClick={() => onFilterChange(p.key)}
          >
            {p.alert && <span className="flc-filter__dot" aria-hidden="true" />}
            <span>{p.label}</span>
            <span className="flc-filter__n">({counts[p.key]})</span>
          </button>
        ))}
      </div>
    </div>
  );
}
