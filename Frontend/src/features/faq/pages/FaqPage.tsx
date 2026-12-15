import { useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode, type SVGProps } from 'react';
import { useLocation } from 'react-router-dom';
import { useI18n } from '@/shared/hooks/useI18n';
import {
  FAQ_API_DOCS_URL,
  FAQ_HANDBOOK_URL,
  FAQ_SUPPORT_EMAIL,
  FAQ_SUPPORT_WHATSAPP,
} from '@/shared/config';
import {
  PublicFooter,
  PublicHeader,
  ReadingProgress,
  useProgressFill,
  useRevealSweep,
} from '@/shared/components/layout/PublicChrome';
import {
  IconArrowRight,
  IconBed,
  IconChevronDown,
  IconClose,
  IconCompass,
  IconDownload,
  IconFileText,
  IconHeadset,
  IconHistory,
  IconPlaneTakeoff,
  IconSearch,
  IconShieldLock,
  IconTerminal,
  IconWallet,
  IconWhatsApp,
  IconZap,
} from '@/shared/components/ui/Icons';
import { resolveFaqActions, type FaqAction } from './faqActions';
import '../../legal/pages/termsPage.css';
import './faqPage.css';

type IconType = ComponentType<SVGProps<SVGSVGElement>>;

type FaqId = 'hotels' | 'payments' | 'flights' | 'security';

type FaqItem = {
  id: string;
  questionKey: string;
  answerKey: string;
  /** UI-path breadcrumbs lifted out of the source answers, which rendered them
   *  as inline `<code>`; kept as chips so translations stay plain strings. */
  stepsKey?: string;
  chips?: string[];
};

type FaqGroup = {
  id: FaqId;
  icon: IconType;
  titleKey: string;
  tone: 'tertiary' | 'secondary' | 'primary' | 'error';
  items: FaqItem[];
};

/** The knowledge base, ported from `FAQ.html`.
 *
 *  Only the four groups that actually had questions were carried over. The
 *  source shipped seven filter pills but defined content for four, so the extra
 *  "Transfers & Cars" and "Invoicing & Escrow" pills would have led to an empty
 *  page; the filter row is generated from this list instead. */
const GROUPS: FaqGroup[] = [
  {
    id: 'hotels',
    icon: IconBed,
    titleKey: 'faq.group.hotels',
    tone: 'tertiary',
    items: [
      { id: 'hotels-1', questionKey: 'faq.q.hotels.1', answerKey: 'faq.a.hotels.1', stepsKey: 'faq.steps.hotels.1', chips: ['faq.chip.verified', 'faq.chip.hotels.policy', 'faq.chip.hotels.updated'] },
      { id: 'hotels-2', questionKey: 'faq.q.hotels.2', answerKey: 'faq.a.hotels.2' },
      { id: 'hotels-3', questionKey: 'faq.q.hotels.3', answerKey: 'faq.a.hotels.3' },
      { id: 'hotels-4', questionKey: 'faq.q.hotels.4', answerKey: 'faq.a.hotels.4' },
    ],
  },
  {
    id: 'payments',
    icon: IconWallet,
    titleKey: 'faq.group.payments',
    tone: 'secondary',
    items: [
      { id: 'payments-1', questionKey: 'faq.q.payments.1', answerKey: 'faq.a.payments.1' },
      { id: 'payments-2', questionKey: 'faq.q.payments.2', answerKey: 'faq.a.payments.2', chips: ['faq.chip.payments.sla', 'faq.chip.payments.reconciliation', 'faq.chip.payments.audit'] },
      { id: 'payments-3', questionKey: 'faq.q.payments.3', answerKey: 'faq.a.payments.3' },
      { id: 'payments-4', questionKey: 'faq.q.payments.4', answerKey: 'faq.a.payments.4' },
    ],
  },
  {
    id: 'flights',
    icon: IconPlaneTakeoff,
    titleKey: 'faq.group.flights',
    tone: 'primary',
    items: [
      { id: 'flights-1', questionKey: 'faq.q.flights.1', answerKey: 'faq.a.flights.1' },
      { id: 'flights-2', questionKey: 'faq.q.flights.2', answerKey: 'faq.a.flights.2' },
    ],
  },
  {
    id: 'security',
    icon: IconShieldLock,
    titleKey: 'faq.group.security',
    tone: 'error',
    items: [
      { id: 'security-1', questionKey: 'faq.q.security.1', answerKey: 'faq.a.security.1', stepsKey: 'faq.steps.security.1' },
      { id: 'security-2', questionKey: 'faq.q.security.2', answerKey: 'faq.a.security.2' },
    ],
  },
];

/** Expanded on load so the page never reads as an undifferentiated wall of
 *  collapsed rows; matches the two rows the source shipped open. */
const DEFAULT_OPEN = ['hotels-1', 'payments-2'];

const TOTAL_QUESTIONS = GROUPS.reduce((n, g) => n + g.items.length, 0);

const FAQ_ACTIONS = resolveFaqActions({
  supportEmail: FAQ_SUPPORT_EMAIL,
  supportWhatsapp: FAQ_SUPPORT_WHATSAPP,
  handbookUrl: FAQ_HANDBOOK_URL,
  apiDocsUrl: FAQ_API_DOCS_URL,
});

export default function FaqPage() {
  const { t } = useI18n();
  const { pathname } = useLocation();
  const currentPath = pathname.replace(/\/$/, '');

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<FaqId | 'all'>('all');
  const [open, setOpen] = useState<string[]>(DEFAULT_OPEN);
  const searchRef = useRef<HTMLInputElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);

  const rootRef = useRevealSweep<HTMLDivElement>();
  useProgressFill(fillRef);

  const needle = query.trim().toLowerCase();

  // The source registered a global "/" and Cmd/Ctrl+K handler that focused the
  // search box; kept, but it must not steal keys while a field is being typed.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (event.key === '/' && !typing) {
        event.preventDefault();
        searchRef.current?.focus();
        return;
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const visible = useMemo(() => {
    return GROUPS.map((group) => {
      const items = group.items.filter((item) => {
        if (category !== 'all' && group.id !== category) return false;
        if (!needle) return true;
        return `${t(item.questionKey)} ${t(item.answerKey)}`.toLowerCase().includes(needle);
      });
      return { group, items };
    }).filter(({ items }) => items.length > 0);
  }, [category, needle, t]);

  const visibleCount = visible.reduce((n, g) => n + g.items.length, 0);
  const totalText = t('faq.search.results').replace('{count}', String(visibleCount)).replace('{total}', String(TOTAL_QUESTIONS));

  const toggle = (id: string) =>
    setOpen((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const reset = () => {
    setQuery('');
    setCategory('all');
  };

  const supportUnavailable =
    FAQ_ACTIONS.supportEmail.kind === 'unavailable' ||
    FAQ_ACTIONS.supportWhatsapp.kind === 'unavailable';

  const renderAction = (
    action: FaqAction,
    className: string,
    content: ReactNode,
    describedBy: string,
  ) => {
    if (action.kind === 'unavailable') {
      return (
        <button
          type="button"
          className={className}
          disabled
          aria-describedby={describedBy}
        >
          {content}
        </button>
      );
    }
    if (action.kind === 'external') {
      return (
        <a className={className} href={action.href} target="_blank" rel="noopener noreferrer">
          {content}
        </a>
      );
    }
    return (
      <a className={className} href={action.href}>
        {content}
      </a>
    );
  };

  return (
    <div className="tp faq" ref={rootRef}>
      <PublicHeader />

      <div className="tp__wrap faq__wrap">
        <ReadingProgress fillRef={fillRef} />

        <header className="tp__hero faq__hero">
          <div className="tp__hero-rail tp__reveal">
            <div className="tp__hero-rail-brand">
              <span className="tp__brand-mark">
                <IconCompass width="18" height="18" />
              </span>
              <span className="tp__type-code tp__hero-rail-label">{t('faq.hero.badge')}</span>
            </div>
            <div className="tp__hero-rail-meta">
              <span className="tp__pill tp__type-code">
                <span className="tp__dot" />
                {t('faq.hero.sync')}
              </span>
              <span className="tp__rev tp__type-code">
                <IconHistory width="16" height="16" color="var(--tp-primary)" />
                {t('faq.hero.docRef')}
              </span>
            </div>
          </div>

          <div className="tp__hero-title-row tp__reveal">
            <div>
              <div className="tp__hero-heading">
                <span className="tp__hero-mark">
                  <IconZap width="32" height="32" color="var(--tp-secondary)" />
                </span>
                <h1 className="tp__type-display tp__hero-title">{t('faq.hero.title')}</h1>
              </div>
              <p className="tp__hero-subtitle">{t('faq.hero.subtitle')}</p>
            </div>
            <div className="tp__audit-pill">
              <span className="tp__audit-dot" />
              <span className="tp__type-label">{t('faq.hero.audit')}</span>
            </div>
          </div>

          <dl className="faq__stats tp__reveal">
            {(
              [
                ['faq.stat.sla', 'var(--tp-secondary)'],
                ['faq.stat.response', 'var(--tp-primary)'],
                ['faq.stat.sops', 'var(--tp-on-surface)'],
                ['faq.stat.escrow', 'var(--tp-tertiary)'],
              ] as const
            ).map(([key, color]) => (
              <div key={key} className="faq__stat">
                <dt className="tp__type-label faq__stat-label">{t(`${key}.label`)}</dt>
                <dd className="tp__type-headline-sm faq__stat-value" style={{ color }}>
                  {t(`${key}.value`)}
                </dd>
              </div>
            ))}
          </dl>
        </header>

        <section className="faq__searchbar tp__reveal" aria-label={t('faq.search.label')}>
          <span className="faq__search-icon" aria-hidden="true">
            <IconSearch width="20" height="20" />
          </span>
          <input
            ref={searchRef}
            type="search"
            className="faq__search-input"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('faq.search.placeholder')}
            aria-label={t('faq.search.label')}
          />
          {query ? (
            <button type="button" className="faq__search-clear" onClick={() => setQuery('')} aria-label={t('faq.search.clear')}>
              <IconClose width="16" height="16" />
            </button>
          ) : (
            <span className="faq__search-hint" aria-hidden="true">
              <kbd>/</kbd>
            </span>
          )}
        </section>

        <nav className="faq__filters tp__reveal" aria-label={t('faq.filter.label')}>
          {GROUPS.map((group) => {
            const active = category === group.id;
            return (
              <button
                key={group.id}
                type="button"
                className={`faq__filter${active ? ' faq__filter--active' : ''}`}
                aria-pressed={active}
                onClick={() => setCategory(active ? 'all' : group.id)}
              >
                <group.icon width="15" height="15" />
                {t(group.titleKey)}
              </button>
            );
          })}
        </nav>

        <div className="faq__resultbar tp__reveal" role="status">
          <span className="tp__type-code">{totalText}</span>
          {needle || category !== 'all' ? (
            <button type="button" className="faq__reset" onClick={reset}>
              {t('faq.search.reset')}
            </button>
          ) : null}
        </div>

        <main className="faq__main">
          {visible.length === 0 ? (
            <div className="faq__empty tp__reveal">
              <IconSearch width="28" height="28" color="var(--tp-secondary)" />
              <p className="tp__type-headline-sm">{t('faq.search.empty').replace('{query}', query.trim() || '—')}</p>
              <p className="tp__type-body-sm">{t('faq.search.emptyHint')}</p>
              <button type="button" className="faq__reset faq__reset--lg" onClick={reset}>
                {t('faq.search.reset')}
              </button>
            </div>
          ) : (
            visible.map(({ group, items }) => {
              const countText = t('faq.group.count').replace('{count}', String(items.length));
              return (
                <section key={group.id} className={`faq__group faq__group--${group.tone} tp__reveal`} aria-labelledby={`faq-${group.id}`}>
                  <div className="faq__group-head">
                    <span className="faq__group-mark">
                      <group.icon width="18" height="18" />
                    </span>
                    <h2 id={`faq-${group.id}`} className="tp__type-headline-md faq__group-title">
                      {t(group.titleKey)}
                    </h2>
                    <span className="faq__group-count tp__type-code">{countText}</span>
                  </div>

                  <div className="faq__items">
                    {items.map((item) => {
                      const expanded = open.includes(item.id);
                      return (
                        <article key={item.id} className={`faq__item${expanded ? ' faq__item--open' : ''}`}>
                          <h3 className="faq__q">
                            <button
                              type="button"
                              className="faq__trigger"
                              aria-expanded={expanded}
                              aria-controls={`faq-panel-${item.id}`}
                              onClick={() => toggle(item.id)}
                            >
                              <span className="faq__q-text tp__type-headline-sm">{t(item.questionKey)}</span>
                              <span className="faq__chevron" aria-hidden="true">
                                <IconChevronDown width="18" height="18" />
                              </span>
                            </button>
                          </h3>
                          <div id={`faq-panel-${item.id}`} className="faq__panel" hidden={!expanded}>
                            <div className="faq__panel-inner">
                              <p className="faq__answer tp__type-body-md">{t(item.answerKey)}</p>
                              {item.stepsKey ? (
                                <p className="faq__steps tp__type-code">{t(item.stepsKey)}</p>
                              ) : null}
                              {item.chips?.length ? (
                                <div className="faq__chips">
                                  {item.chips.map((chip) => (
                                    <span key={chip} className="faq__chip tp__type-code">
                                      {t(chip)}
                                    </span>
                                  ))}
                                </div>
                              ) : null}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              );
            })
          )}
        </main>

        <section className="faq__support tp__reveal">
          <div className="faq__support-lead">
            <span className="faq__support-mark">
              <IconHeadset width="26" height="26" />
            </span>
            <div>
              <div className="faq__support-title-row">
                <h2 className="tp__type-headline-sm faq__support-title">{t('faq.support.title')}</h2>
                <span className="faq__support-badge tp__type-code">{t('faq.support.badge')}</span>
              </div>
              <p className="tp__type-body-md faq__support-body">{t('faq.support.body')}</p>
              {supportUnavailable ? (
                <p id="faq-support-unavailable" className="tp__type-body-sm faq__support-unavailable">
                  {t('faq.support.unavailable')}
                </p>
              ) : null}
            </div>
          </div>
          <div className="faq__support-actions">
            {renderAction(
              FAQ_ACTIONS.supportEmail,
              'faq__cta faq__cta--primary',
              <>
                <IconHeadset width="18" height="18" />
                {t('faq.support.cta')}
              </>,
              'faq-support-unavailable',
            )}
            {renderAction(
              FAQ_ACTIONS.supportWhatsapp,
              'faq__cta faq__cta--ghost',
              <>
                <IconWhatsApp width="18" height="18" />
                {t('faq.support.whatsapp')}
              </>,
              'faq-support-unavailable',
            )}
          </div>
        </section>

        <section className="faq__resources tp__reveal">
          {(
            [
              ['faq.res.manual', IconFileText, 'faq.res.manual.tag', FAQ_ACTIONS.handbook, 'download'],
              ['faq.res.api', IconTerminal, 'faq.res.api.tag', FAQ_ACTIONS.apiDocs, 'external'],
              ['faq.res.sla', IconCompass, 'faq.res.sla.tag', FAQ_ACTIONS.sla, 'external'],
            ] as const
          ).map(([key, Icon, tagKey, action, iconKind]) => {
            const unavailable = action.kind === 'unavailable';
            const noteId = `faq-${key.replace(/^faq\.res\./, '').replace(/\./g, '-')}-unavailable`;
            return (
              <article key={key} className={`faq__resource${unavailable ? ' faq__resource--unavailable' : ''}`}>
                <div className="faq__resource-head">
                  <Icon width="24" height="24" />
                  <span className="tp__type-label faq__resource-tag">{t(tagKey)}</span>
                </div>
                <h3 className="tp__type-headline-sm faq__resource-title">{t(`${key}.title`)}</h3>
                <p className="tp__type-body-sm faq__resource-body">{t(`${key}.body`)}</p>
                {renderAction(
                  action,
                  'faq__resource-cta tp__type-code',
                  <>
                    {t(`${key}.cta`)}
                    {iconKind === 'download' ? <IconDownload width="14" height="14" /> : <IconArrowRight width="14" height="14" />}
                  </>,
                  noteId,
                )}
                {unavailable ? (
                  <p id={noteId} className="tp__type-body-sm faq__resource-unavailable">
                    {t('faq.resource.unavailable')}
                  </p>
                ) : null}
              </article>
            );
          })}
        </section>
      </div>

      <PublicFooter currentPath={currentPath} />
    </div>
  );
}