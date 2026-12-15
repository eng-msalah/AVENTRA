import type { ExcursionFilters, ExcursionSortKey, SortDirection } from '@/shared/types';
import { useI18n } from '@/shared/hooks/useI18n';
import { IconSearch, IconClose, IconDownload, ModernDateRangePicker, ModernSelect, Spinner } from '@/shared/components/ui';
import './excursions.css';

interface ExcursionsFiltersBarProps {
  filters: ExcursionFilters;
  onChange: (next: ExcursionFilters) => void;
  onExport: () => void;
  exporting: boolean;
  filteredCount: number;
  totalCount: number;
  sortKey: ExcursionSortKey;
  sortDir: SortDirection;
  onSort: (key: ExcursionSortKey) => void;
  onToggleSortDir: () => void;
  tripTypeOptions: string[];
  providerOptions: { id: string; label: string }[];
  bookedByOptions: string[];
  currencyOptions: string[];
  showArchived: boolean;
  onToggleShowArchived: () => void;
  archivedCount: number;
}

const SORT_OPTIONS: { value: ExcursionSortKey; labelKey: string }[] = [
  { value: 'createdAt', labelKey: 'filters.sortCreated' },
  { value: 'clientName', labelKey: 'table.client' },
  { value: 'tripDate', labelKey: 'table.tripDate' },
  { value: 'priceBase', labelKey: 'excursion.clientPrice' },
  { value: 'remainingBase', labelKey: 'table.remaining' },
];

export function ExcursionsFiltersBar({
  filters,
  onChange,
  onExport,
  exporting,
  filteredCount,
  totalCount,
  sortKey,
  sortDir,
  onSort,
  onToggleSortDir,
  tripTypeOptions,
  providerOptions,
  bookedByOptions,
  currencyOptions,
  showArchived,
  onToggleShowArchived,
  archivedCount,
}: ExcursionsFiltersBarProps) {
  const { t } = useI18n();

  const set = <K extends keyof ExcursionFilters>(key: K, value: string) =>
    onChange({ ...filters, [key]: value });

  const hasFilters =
    Boolean(filters.search) ||
    Boolean(filters.tripType) ||
    Boolean(filters.providerId) ||
    Boolean(filters.bookedBy) ||
    Boolean(filters.currency) ||
    Boolean(filters.dateFrom) ||
    Boolean(filters.dateTo);

  return (
    <div className="card ex-filters">
      <div className="ex-filters__row">
        <div className="input-wrap ex-filters__search">
          <IconSearch className="input-wrap__icon icon--sm" />
          <input
            type="search"
            value={filters.search}
            onChange={(e) => set('search', e.target.value)}
            placeholder={t('excursions.searchPlaceholder')}
            className="input"
          />
        </div>
        <ModernSelect
          value={filters.tripType}
          onChange={(e) => set('tripType', e.target.value)}
          className="input"
          wrapClassName="ex-filters__field"
          aria-label={t('excursion.tripType')}
        >
          <option value="">
            {t('excursion.tripType')}: {t('common.all')}
          </option>
          {tripTypeOptions.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </ModernSelect>
        <ModernSelect
          value={filters.providerId}
          onChange={(e) => set('providerId', e.target.value)}
          className="input"
          wrapClassName="ex-filters__field"
          aria-label={t('excursion.provider')}
        >
          <option value="">
            {t('excursion.provider')}: {t('common.all')}
          </option>
          {providerOptions.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </ModernSelect>
        <ModernSelect
          value={filters.bookedBy}
          onChange={(e) => set('bookedBy', e.target.value)}
          className="input"
          wrapClassName="ex-filters__field"
          aria-label={t('table.bookedBy')}
        >
          <option value="">
            {t('table.bookedBy')}: {t('common.all')}
          </option>
          {bookedByOptions.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </ModernSelect>
        <ModernSelect
          value={filters.currency}
          onChange={(e) => set('currency', e.target.value)}
          className="input"
          wrapClassName="ex-filters__field"
          aria-label={t('filters.currency')}
        >
          <option value="">
            {t('filters.currency')}: {t('common.all')}
          </option>
          {currencyOptions.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </ModernSelect>
        <div className="ex-filters__dates">
          <ModernDateRangePicker
            block
            value={{ from: filters.dateFrom, to: filters.dateTo }}
            onChange={(r) => onChange({ ...filters, dateFrom: r.from, dateTo: r.to })}
            className="input"
            aria-label={t('filters.dateRange')}
          />
        </div>
        <div className="ex-filters__sort">
          <ModernSelect
            value={sortKey}
            onChange={(e) => onSort(e.target.value as ExcursionSortKey)}
            className="input"
            wrapClassName="ex-filters__sort-select"
            aria-label={t('filters.sortBy')}
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {t(o.labelKey)}
              </option>
            ))}
          </ModernSelect>
          <button
            onClick={onToggleSortDir}
            className="btn btn--secondary ex-filters__sort-dir"
            title={t('filters.sortDir')}
            aria-label={t('filters.sortDir')}
          >
            <span className="ex-filters__sort-arrow">
              {sortDir === 'asc' ? '↑' : '↓'}
            </span>
            {t(sortDir === 'asc' ? 'filters.asc' : 'filters.desc')}
          </button>
        </div>
      </div>

      <div className="ex-filters__footer">
        <div className="ex-filters__footer-start">
          <p className="ex-filters__count">
            {filteredCount} / {totalCount} {t('excursions.countLabel')}
          </p>
          <label className="ex-filters__archived">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={onToggleShowArchived}
              className="ex-checkbox"
            />
            {t('excursion.archived')} ({archivedCount})
          </label>
          {hasFilters && (
            <button
              onClick={() =>
                onChange({
                  search: '',
                  tripType: '',
                  providerId: '',
                  bookedBy: '',
                  currency: '',
                  dateFrom: '',
                  dateTo: '',
                })
              }
              className="ex-filters__clear"
            >
              <IconClose className="ex-icon--xs" />
              {t('common.clearFilters')}
            </button>
          )}
        </div>
        <button
          onClick={onExport}
          disabled={filteredCount === 0 || exporting}
          className="btn btn--secondary ex-filters__export"
        >
          {exporting ? <Spinner className="icon--sm" /> : <IconDownload className="icon--sm" />}
          {t('excursions.exportTitle')}
        </button>
      </div>
    </div>
  );
}
