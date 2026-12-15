import { Msi } from '@/shared/components/ui';
import { useI18n } from '@/shared/hooks/useI18n';
import type { FilterKey } from '../airlinesView';

interface AirlinesToolbarProps {
  search: string;
  onSearchChange: (value: string) => void;
  filter: FilterKey;
  onFilterChange: (filter: FilterKey) => void;
  counts: Record<FilterKey, number>;
}

export function AirlinesToolbar({
  search,
  onSearchChange,
  filter,
  onFilterChange,
  counts,
}: AirlinesToolbarProps) {
  const { t } = useI18n();

  const pills: { key: FilterKey; label: string; alert?: boolean }[] = [
    { key: 'all', label: t('airlines.ops.f.all') },
    { key: 'active', label: t('airlines.ops.f.active') },
    { key: 'archived', label: t('airlines.ops.f.archived') },
    { key: 'unlinked', label: t('airlines.ops.f.unlinked'), alert: true },
  ];

  return (
    <div className="alc-toolbar">
      <div className="alc-search">
        <Msi name="search" size={18} cls="alc-search__ic" />
        <input
          type="text"
          className="alc-search__input"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={t('airlines.ops.searchPlaceholder')}
        />
        <span className="alc-search__kbd" aria-hidden="true">
          ⌘K
        </span>
      </div>
      <div className="alc-filters">
        {pills.map((p) => (
          <button
            key={p.key}
            type="button"
            className={`alc-filter${filter === p.key ? ' alc-filter--active' : ''}${
              p.alert && filter !== p.key ? ' alc-filter--alert' : ''
            }`}
            onClick={() => onFilterChange(p.key)}
          >
            {p.alert && <span className="alc-filter__dot" aria-hidden="true" />}
            <span>{p.label}</span>
            <span className="alc-filter__n">({counts[p.key]})</span>
          </button>
        ))}
      </div>
    </div>
  );
}
