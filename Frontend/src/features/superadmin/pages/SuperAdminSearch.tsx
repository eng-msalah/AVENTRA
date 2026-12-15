import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { FocusEvent, KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { IconArrowRight, IconSearch } from '@/shared/components/ui';
import { useClickOutside } from '@/shared/components/ui/useClickOutside';
import { useGetCompaniesQuery } from '@/features/superadmin/superAdminApi';
import { useI18n } from '@/shared/hooks/useI18n';

const SEARCH_LINKS = [
  { key: 'sa.overview', to: '/superadmin/overview' },
  { key: 'spa.navDashboard', to: '/superadmin/dashboard' },
  { key: 'sa.agencies', to: '/superadmin/agencies' },
  { key: 'spa.navHealth', to: '/superadmin/health' },
  { key: 'spa.navAudit', to: '/superadmin/audit' },
  { key: 'spa.navAnnounce', to: '/superadmin/announcements' },
  { key: 'spa.navSettings', to: '/superadmin/platform-settings' },
] as const;

interface SearchResult {
  id: string;
  label: string;
  meta?: string;
  to: string;
  query?: string;
}

const IS_MAC =
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

/**
 * Global search for the Super Admin shell. Searches the console's real pages
 * and the authorized tenant directory, with a controlled combobox/listbox
 * keyboard interaction and the advertised Ctrl/Cmd K shortcut.
 */
export default function SuperAdminSearch() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const { data: companies = [], isLoading, isError, refetch } = useGetCompaniesQuery(undefined, {
    skip: !open,
  });

  const normalized = query.trim().toLowerCase();

  const pageResults = useMemo<SearchResult[]>(() => {
    if (!normalized) return [];
    return SEARCH_LINKS.map((link) => ({
      id: `page:${link.to}`,
      label: t(link.key),
      to: link.to,
    })).filter((result) => result.label.toLowerCase().includes(normalized));
  }, [normalized, t]);

  const agencyResults = useMemo<SearchResult[]>(() => {
    if (!normalized) return [];
    return companies
      .filter((company) =>
        `${company.name} ${company.adminEmail ?? ''} ${company._id}`
          .toLowerCase()
          .includes(normalized),
      )
      .slice(0, 5)
      .map((company) => ({
        id: `agency:${company._id}`,
        label: company.name,
        meta: company.adminEmail ?? undefined,
        to: '/superadmin/agencies',
        query: company.name,
      }));
  }, [companies, normalized]);

  const results = useMemo(
    () => [...pageResults, ...agencyResults],
    [pageResults, agencyResults],
  );
  const activeIndex =
    results.length === 0 ? -1 : Math.min(Math.max(active, 0), results.length - 1);

  const close = useCallback(() => {
    setOpen(false);
    setActive(0);
  }, []);

  useClickOutside(open, rootRef, close);

  useEffect(() => {
    const onShortcut = (event: globalThis.KeyboardEvent) => {
      if (
        !(event.ctrlKey || event.metaKey) ||
        event.altKey ||
        event.key.toLowerCase() !== 'k'
      ) {
        return;
      }
      event.preventDefault();
      setOpen(true);
      inputRef.current?.focus();
      inputRef.current?.select();
    };
    window.addEventListener('keydown', onShortcut);
    return () => window.removeEventListener('keydown', onShortcut);
  }, []);

  useEffect(() => {
    setActive((current) => {
      if (results.length === 0) return -1;
      return Math.min(Math.max(current, 0), results.length - 1);
    });
  }, [results.length]);

  const optionId = (index: number) => `${listId}-option-${index}`;

  const choose = useCallback(
    (result: SearchResult) => {
      setOpen(false);
      setQuery('');
      setActive(0);
      navigate({
        pathname: result.to,
        search: result.query ? `?q=${encodeURIComponent(result.query)}` : '',
      });
    },
    [navigate],
  );

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      return;
    }
    if (!open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      setOpen(true);
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((current) =>
        results.length === 0 ? -1 : (Math.max(current, -1) + 1) % results.length,
      );
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((current) =>
        results.length === 0
          ? -1
          : (Math.max(current, 0) - 1 + results.length) % results.length,
      );
      return;
    }
    if (event.key === 'Enter' && activeIndex >= 0) {
      event.preventDefault();
      choose(results[activeIndex]);
    }
  };

  const onBlur = (event: FocusEvent<HTMLInputElement>) => {
    if (!rootRef.current?.contains(event.relatedTarget as Node | null)) {
      setOpen(false);
    }
  };

  const renderOption = (result: SearchResult, index: number) => (
    <div
      key={result.id}
      id={optionId(index)}
      role="option"
      aria-selected={index === activeIndex}
      className={`spa-search__option ${index === activeIndex ? 'spa-search__option--active' : ''}`}
      onMouseDown={(event) => event.preventDefault()}
      onMouseEnter={() => setActive(index)}
      onClick={() => choose(result)}
    >
      <span className="spa-search__option-main">
        <span className="spa-search__option-label">{result.label}</span>
        {result.meta ? <span className="spa-search__option-meta">{result.meta}</span> : null}
      </span>
      <IconArrowRight className="icon--xs spa-search__option-arrow" />
    </div>
  );

  return (
    <div className="spa-search" ref={rootRef}>
      <IconSearch className="icon--sm" />
      <input
        ref={inputRef}
        type="text"
        className="spa-search__input"
        placeholder={t('spa.searchPlaceholder')}
        aria-label={t('spa.searchPlaceholder')}
        role="combobox"
        aria-autocomplete="list"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open && results.length > 0 ? listId : undefined}
        aria-activedescendant={
          open && activeIndex >= 0 ? optionId(activeIndex) : undefined
        }
        autoComplete="off"
        spellCheck={false}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
          setActive(0);
        }}
        onFocus={() => setOpen(true)}
        onBlur={onBlur}
        onKeyDown={onKeyDown}
      />
      <span className="spa-search__kbd">{IS_MAC ? '⌘K' : 'Ctrl K'}</span>

      {open ? (
        <div className="spa-search__panel" aria-busy={isLoading || undefined}>
          {!normalized ? (
            <div className="spa-search__hint">{t('spa.searchHint')}</div>
          ) : (
            <>
              {results.length > 0 ? (
                <div
                  id={listId}
                  className="spa-search__list"
                  role="listbox"
                  aria-label={t('spa.searchList')}
                >
                  {pageResults.length > 0 ? (
                    <div role="group" aria-label={t('spa.searchPages')}>
                      <div className="spa-search__group-label" role="presentation">
                        {t('spa.searchPages')}
                      </div>
                      {pageResults.map((result, index) => renderOption(result, index))}
                    </div>
                  ) : null}
                  {agencyResults.length > 0 ? (
                    <div role="group" aria-label={t('spa.searchAgencies')}>
                      <div className="spa-search__group-label" role="presentation">
                        {t('spa.searchAgencies')}
                      </div>
                      {agencyResults.map((result, index) =>
                        renderOption(result, pageResults.length + index),
                      )}
                    </div>
                  ) : null}
                </div>
              ) : null}

              {isLoading ? (
                <div className="spa-search__status" role="status">
                  {t('spa.searchLoading')}
                </div>
              ) : null}

              {isError ? (
                <div className="spa-search__status spa-search__status--error" role="alert">
                  <span>{t('spa.searchError')}</span>
                  <button
                    type="button"
                    className="spa-search__retry"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => void refetch()}
                  >
                    {t('sa.retry')}
                  </button>
                </div>
              ) : null}

              {!isLoading && !isError && results.length === 0 ? (
                <div className="spa-search__empty" role="status">
                  <span className="spa-search__empty-title">{t('spa.searchEmpty')}</span>
                  <span className="spa-search__empty-hint">{t('spa.searchEmptyHint')}</span>
                </div>
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
