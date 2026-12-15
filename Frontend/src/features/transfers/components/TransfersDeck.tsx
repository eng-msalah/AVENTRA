import type { SortDirection, TransferFilters, TransferSortKey } from '@/shared/types';
import { Msi } from '@/shared/components/ui';
import { useI18n } from '@/shared/hooks/useI18n';
import { formatNumber } from '@/shared/utils/format';
import { SORT_OPTIONS, type TransferAnalytics } from '../transfersView';

interface TransfersDeckProps {
  filters: TransferFilters;
  onFilterChange: (key: keyof TransferFilters, value: string) => void;
  showArchived: boolean;
  onToggleArchived: () => void;
  archivedCount: number;
  hasFilters: boolean;
  onClearFilters: () => void;
  sortedCount: number;
  transfersCount: number;
  currencyOptions: string[];
  carOptions: { id: string; label: string }[];
  driverOptions: string[];
  sortKey: TransferSortKey;
  onSortKeyChange: (key: TransferSortKey) => void;
  sortDir: SortDirection;
  onToggleSortDir: () => void;
  analytics: TransferAnalytics;
}

export function TransfersDeck({
  filters,
  onFilterChange,
  showArchived,
  onToggleArchived,
  archivedCount,
  hasFilters,
  onClearFilters,
  sortedCount,
  transfersCount,
  currencyOptions,
  carOptions,
  driverOptions,
  sortKey,
  onSortKeyChange,
  sortDir,
  onToggleSortDir,
  analytics,
}: TransfersDeckProps) {
  const { t } = useI18n();

  return (
    <div className="trf-deck">
      <div className="trf-deck__row">
        <div className="trf-search">
          <Msi name="search" size={20} cls="trf-search__icon" />
          <input
            type="search"
            className="trf-search__input"
            value={filters.search}
            onChange={(e) => onFilterChange('search', e.target.value)}
            placeholder={t('transfers.searchPlaceholder')}
          />
          <span className="trf-search__kbd">⌘ K</span>
        </div>
        <div className="trf-pills">
          <button
            type="button"
            className={`trf-pill${filters.serviceType === '' ? ' trf-pill--active' : ''}`}
            onClick={() => onFilterChange('serviceType', '')}
          >
            {t('common.all')} ({formatNumber(analytics.count, 0)})
          </button>
          <button
            type="button"
            className={`trf-pill${filters.serviceType === 'VIP' ? ' trf-pill--active' : ''}`}
            onClick={() => onFilterChange('serviceType', 'VIP')}
          >
            {t('transfer.serviceTypeVip')} ({formatNumber(analytics.vip, 0)})
          </button>
          <button
            type="button"
            className={`trf-pill${filters.serviceType === 'regular' ? ' trf-pill--active' : ''}`}
            onClick={() => onFilterChange('serviceType', 'regular')}
          >
            {t('transfer.serviceTypeRegular')} ({formatNumber(analytics.regular, 0)})
          </button>
        </div>
      </div>

      <div className="trf-deck__row2">
        <div className="trf-fields">
          <span className="trf-field">
            <select
              value={filters.currency}
              onChange={(e) => onFilterChange('currency', e.target.value)}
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
            </select>
            <Msi name="expand_more" size={16} cls="trf-field__caret" />
          </span>
          <span className="trf-field">
            <select
              value={filters.carId}
              onChange={(e) => onFilterChange('carId', e.target.value)}
              aria-label={t('filters.car')}
            >
              <option value="">
                {t('filters.car')}: {t('common.all')}
              </option>
              {carOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
            <Msi name="expand_more" size={16} cls="trf-field__caret" />
          </span>
          <span className="trf-field">
            <select
              value={filters.driver}
              onChange={(e) => onFilterChange('driver', e.target.value)}
              aria-label={t('filters.driver')}
            >
              <option value="">
                {t('filters.driver')}: {t('common.all')}
              </option>
              {driverOptions.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <Msi name="expand_more" size={16} cls="trf-field__caret" />
          </span>
          <span className="trf-dates">
            <span className="trf-field">
              <input
                type="date"
                value={filters.dateFrom}
                onChange={(e) => onFilterChange('dateFrom', e.target.value)}
                aria-label={t('filters.dateRange')}
              />
            </span>
            <span className="trf-field">
              <input
                type="date"
                value={filters.dateTo}
                onChange={(e) => onFilterChange('dateTo', e.target.value)}
                aria-label={t('filters.dateRange')}
              />
            </span>
          </span>
          <span className="trf-field">
            <select
              value={sortKey}
              onChange={(e) => onSortKeyChange(e.target.value as TransferSortKey)}
              aria-label={t('filters.sortBy')}
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {t(o.labelKey)}
                </option>
              ))}
            </select>
            <Msi name="expand_more" size={16} cls="trf-field__caret" />
          </span>
          <button
            type="button"
            className="trf-sortbtn"
            onClick={onToggleSortDir}
            title={t('filters.sortDir')}
            aria-label={t('filters.sortDir')}
          >
            <Msi name={sortDir === 'asc' ? 'arrow_upward' : 'arrow_downward'} size={15} />
            {t(sortDir === 'asc' ? 'filters.asc' : 'filters.desc')}
          </button>
        </div>

        <div className="trf-statuses">
          <span className="trf-status trf-status--ok">
            {t('table.paidFull')} ({formatNumber(analytics.paidCount, 0)})
          </span>
          <span className="trf-status trf-status--warn">
            {t('table.paidPartial')} ({formatNumber(analytics.partialCount, 0)})
          </span>
          <span className="trf-status trf-status--err">
            {t('table.unpaid')} ({formatNumber(analytics.unpaidCount, 0)})
          </span>
        </div>
      </div>

      <div className="trf-deck__tools">
        <label className="trf-check">
          <input type="checkbox" checked={showArchived} onChange={onToggleArchived} />
          {t('transfer.archived')} ({archivedCount})
        </label>
        {hasFilters && (
          <button type="button" className="trf-linkbtn" onClick={onClearFilters}>
            <Msi name="close" size={15} />
            {t('common.clearFilters')}
          </button>
        )}
        <span className="trf-code" style={{ color: 'var(--c-outline)' }}>
          {formatNumber(sortedCount, 0)} / {formatNumber(transfersCount, 0)}{' '}
          {t('common.transfersCount')}
        </span>
      </div>
    </div>
  );
}
