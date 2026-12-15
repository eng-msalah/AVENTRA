import type { CurrencyCode } from '@/shared/types';
import { Msi } from '@/shared/components/ui';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatNumber } from '@/shared/utils/format';
import type { FilterKey, SortKey } from '../providersView';

interface ProvidersToolbarProps {
  search: string;
  onSearchChange: (value: string) => void;
  filter: FilterKey;
  onFilterChange: (filter: FilterKey) => void;
  counts: Record<FilterKey, number>;
  sort: SortKey;
  onSortChange: (sort: SortKey) => void;
  sortedCount: number;
  totalCount: number;
  base: CurrencyCode;
}

export function ProvidersToolbar({
  search,
  onSearchChange,
  filter,
  onFilterChange,
  counts,
  sort,
  onSortChange,
  sortedCount,
  totalCount,
  base,
}: ProvidersToolbarProps) {
  const { t } = useI18n();

  const pills: { key: FilterKey; label: string; alert?: boolean }[] = [
    { key: 'all', label: t('providers.ops.f.all') },
    { key: 'active', label: t('providers.ops.f.active') },
    { key: 'unlinked', label: t('providers.ops.f.unlinked'), alert: true },
    { key: 'archived', label: t('providers.ops.f.archived') },
  ];

  const sorts: { key: SortKey; label: string }[] = [
    { key: 'revenue', label: t('providers.ops.sort.revenue') },
    { key: 'excursions', label: t('providers.ops.sort.excursions') },
    { key: 'guests', label: t('providers.ops.sort.guests') },
    { key: 'name', label: t('providers.ops.sort.name') },
  ];

  return (
    <>
      <div className="prv-toolbar">
        <div className="prv-search">
          <Msi name="search" size={18} cls="prv-search__ic" />
          <input
            type="text"
            className="prv-search__input"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t('providers.ops.searchPlaceholder')}
          />
          <span className="prv-search__kbd" aria-hidden="true">
            ⌘K
          </span>
        </div>
        <div className="prv-filters">
          {pills.map((p) => (
            <button
              key={p.key}
              type="button"
              className={`prv-filter${filter === p.key ? ' prv-filter--active' : ''}${
                p.alert && filter !== p.key ? ' prv-filter--alert' : ''
              }`}
              onClick={() => onFilterChange(p.key)}
            >
              {p.alert && <span className="prv-filter__dot" aria-hidden="true" />}
              <span>{p.label}</span>
              <span className="prv-filter__n">({counts[p.key]})</span>
            </button>
          ))}
        </div>
      </div>

      <div className="prv-meta prv-label">
        <div className="prv-meta__left">
          <span>
            {t('providers.ops.meta.showing')
              .replace('{shown}', formatNumber(sortedCount, 0))
              .replace('{total}', formatNumber(totalCount, 0))}
          </span>
          <span className="prv-stat__sep">•</span>
          <strong dir="ltr">{base}</strong>
        </div>
        <div className="prv-meta__right">
          <span>{t('providers.ops.meta.sort')}:</span>
          {sorts.map((s) => (
            <button
              key={s.key}
              type="button"
              className={`prv-meta__sortbtn${sort === s.key ? ' prv-meta__sortbtn--active' : ''}`}
              onClick={() => onSortChange(s.key)}
            >
              {s.label}
              {sort === s.key && <Msi name="arrow_drop_down" size={14} />}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
