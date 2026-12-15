import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type { BookingFilters } from '@/shared/types';
import { MEAL_PLANS, mealPlanKey } from '@/shared/utils/mealPlan';
import { formatNumber } from '@/shared/utils/format';
import { STAY_STATUSES } from '@/shared/utils/stayStatus';
import {
  SORT_OPTIONS,
  STATUS_TABS,
  STAY_LABELS,
  type SortSel,
  type StatusTab,
} from '@/features/bookings/bookingsView';
import { useI18n } from '@/shared/hooks/useI18n';
import { DateRangeButton } from './DateRangeButton';
import { Msi } from '@/shared/components/ui';

/**
 * FRONTEND-001: the search/filter bar and the status tab strip. Extracted
 * verbatim from `pages/bookings/BookingsPage.tsx`. The ⌘K shortcut still focuses the
 * search input via the ref owned by the page.
 */
export function BookingsFilters({
  filters,
  searchRef,
  updateFilter,
  onDateRange,
  sortSel,
  onSortChange,
  showArchived,
  onShowArchivedChange,
  onReset,
  archivedCount,
  filteredCount,
  bookedByOptions,
  hotelOptions,
  currencyOptions,
  bookingSourceOptions,
  statusTab,
  onStatusTabChange,
  statusCounts,
}: {
  filters: BookingFilters;
  searchRef: RefObject<HTMLInputElement>;
  updateFilter: <K extends keyof BookingFilters>(key: K, value: string) => void;
  onDateRange: (from: string, to: string) => void;
  sortSel: SortSel;
  onSortChange: (value: SortSel) => void;
  showArchived: boolean;
  onShowArchivedChange: (value: boolean) => void;
  onReset: () => void;
  archivedCount: number;
  filteredCount: number;
  bookedByOptions: string[];
  hotelOptions: string[];
  currencyOptions: string[];
  bookingSourceOptions: string[];
  statusTab: StatusTab;
  onStatusTabChange: (value: StatusTab) => void;
  statusCounts: { paid: number; partial: number; unpaid: number };
}) {
  const { t } = useI18n();
  const [panelOpen, setPanelOpen] = useState(false);
  const statusRef = useRef<HTMLDivElement>(null);

  const activeCount =
    (filters.search.trim() ? 1 : 0) +
    (filters.bookedBy ? 1 : 0) +
    (filters.hotel ? 1 : 0) +
    (filters.currency ? 1 : 0) +
    (filters.bookingSource ? 1 : 0) +
    (filters.stayStatus ? 1 : 0) +
    (filters.mealPlan ? 1 : 0) +
    (filters.dateFrom || filters.dateTo ? 1 : 0) +
    (showArchived ? 1 : 0);

  useEffect(() => {
    const strip = statusRef.current;
    if (!strip || strip.scrollWidth <= strip.clientWidth + 1) return;
    const active = strip.querySelector<HTMLElement>('.bkd-status__btn--on');
    if (!active) return;
    const rect = strip.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    active.scrollIntoView({
      behavior: reduced ? 'auto' : 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }, [statusTab]);

  return (
    <>
      <section className={`bkd-filters${panelOpen ? ' bkd-filters--open' : ''}`}>
        <div className="bkd-search">
          <Msi name="search" size={20} cls="bkd-search__icon" />
          <input
            ref={searchRef}
            type="search"
            className="bkd-search__input"
            value={filters.search}
            onChange={(e) => updateFilter('search', e.target.value)}
            placeholder={t('bookings.searchConsolePlaceholder')}
          />
          <span className="bkd-search__kbd">⌘K</span>
        </div>

        <button
          type="button"
          className="bkd-filters__toggle"
          aria-expanded={panelOpen}
          aria-controls="bkd-filter-panel"
          onClick={() => setPanelOpen((o) => !o)}
        >
          <Msi name="tune" size={18} />
          <span>{t('common.filters')}</span>
          {activeCount > 0 && (
            <span className="bkd-filters__badge">{formatNumber(activeCount, 0)}</span>
          )}
          <Msi name="expand_more" size={18} cls={`bkd-filters__chev${panelOpen ? ' bkd-filters__chev--on' : ''}`} />
        </button>

        <div className="bkd-filters__panel" id="bkd-filter-panel">
        <div className="bkd-fgrid">
          <label className="bkd-fselect">
            <select value={filters.bookedBy} onChange={(e) => updateFilter('bookedBy', e.target.value)} aria-label={t('filters.bookedBy')}>
              <option value="">
                {t('filters.bookedBy')}: {t('common.all')}
              </option>
              {bookedByOptions.map((o) => (
                <option key={o} value={o}>{o}</option>
              ))}
            </select>
            <Msi name="expand_more" size={16} cls="bkd-fselect__caret" />
          </label>

          <label className="bkd-fselect">
            <select value={filters.hotel} onChange={(e) => updateFilter('hotel', e.target.value)} aria-label={t('filters.hotel')}>
              <option value="">
                {t('filters.hotel')}: {t('common.all')}
              </option>
              {hotelOptions.map((o) => (
                <option key={o} value={o}>{o}</option>
              ))}
            </select>
            <Msi name="expand_more" size={16} cls="bkd-fselect__caret" />
          </label>

          <label className="bkd-fselect">
            <select value={filters.currency} onChange={(e) => updateFilter('currency', e.target.value)} aria-label={t('filters.currency')}>
              <option value="">
                {t('filters.currency')}: {t('common.all')}
              </option>
              {currencyOptions.map((o) => (
                <option key={o} value={o}>{o}</option>
              ))}
            </select>
            <Msi name="expand_more" size={16} cls="bkd-fselect__caret" />
          </label>

          <label className="bkd-fselect">
            <select value={filters.bookingSource} onChange={(e) => updateFilter('bookingSource', e.target.value)} aria-label={t('filters.bookingSource')}>
              <option value="">
                {t('table.bookingSource')}: {t('common.all')}
              </option>
              <option value="__none__">{t('booking.sourceNotSpecified')}</option>
              {bookingSourceOptions.map((o) => (
                <option key={o} value={o}>{o}</option>
              ))}
            </select>
            <Msi name="expand_more" size={16} cls="bkd-fselect__caret" />
          </label>

          <label className="bkd-fselect">
            <select value={filters.stayStatus} onChange={(e) => updateFilter('stayStatus', e.target.value)} aria-label={t('filters.stayStatus')}>
              <option value="">
                {t('stayStatus.label')}: {t('common.all')}
              </option>
              {STAY_STATUSES.map((s) => (
                <option key={s} value={s}>{t(STAY_LABELS[s])}</option>
              ))}
            </select>
            <Msi name="expand_more" size={16} cls="bkd-fselect__caret" />
          </label>

          <label className="bkd-fselect">
            <select value={filters.mealPlan} onChange={(e) => updateFilter('mealPlan', e.target.value)} aria-label={t('filters.mealPlan')}>
              <option value="">
                {t('filters.mealPlan')}: {t('common.all')}
              </option>
              <option value="__none__">{t('mealPlan.none')}</option>
              {MEAL_PLANS.map((plan) => (
                <option key={plan} value={plan}>{t(mealPlanKey(plan))}</option>
              ))}
            </select>
            <Msi name="expand_more" size={16} cls="bkd-fselect__caret" />
          </label>

          <DateRangeButton from={filters.dateFrom} to={filters.dateTo} onChange={onDateRange} />

          <label className="bkd-fselect">
            <select value={sortSel} onChange={(e) => onSortChange(e.target.value as SortSel)} aria-label={t('filters.sortBy')}>
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  Sort: {t(o.labelKey)}
                </option>
              ))}
            </select>
            <Msi name="expand_more" size={16} cls="bkd-fselect__caret" />
          </label>
        </div>

        <div className="bkd-filters__subrow">
          <label className="bkd-check">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => onShowArchivedChange(e.target.checked)}
            />
            {t('bookings.includeArchivedBookings')} ({formatNumber(archivedCount, 0)})
          </label>
          <div className="bkd-filters__tools">
            <button type="button" onClick={onReset}>
              {t('bookings.resetFilters')}
            </button>
            <span className="bkd-filters__sep">•</span>
            <span className="bkd-match">
              {t('bookings.matchesCount').replace('{count}', formatNumber(filteredCount, 0))}
            </span>
          </div>
        </div>
        </div>
      </section>

      <div ref={statusRef} className="bkd-status" role="tablist" aria-label={t('bookings.segmentAll')}>
        {STATUS_TABS.map((s) => {
          const count = s.value === 'all' ? filteredCount : statusCounts[s.value];
          const active = statusTab === s.value;
          const tone =
            s.value === 'paid' ? ' bkd-status__count--s' : s.value === 'unpaid' ? ' bkd-status__count--err' : s.value === 'partial' ? ' bkd-status__count--dim' : '';
          return (
            <button
              key={s.value}
              type="button"
              role="tab"
              aria-selected={active}
              className={`bkd-status__btn ${active ? 'bkd-status__btn--on' : ''}`}
              onClick={() => onStatusTabChange(s.value)}
            >
              {t(s.labelKey)}
              <span className={`bkd-status__count${tone}`}>{formatNumber(count, 0)}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}
