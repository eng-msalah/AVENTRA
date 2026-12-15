import { useEffect, useLayoutEffect, useRef, type MutableRefObject, type RefObject } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '@/shared/hooks/useI18n';
import { IconBadgeCheck, IconChevronLeft, IconLock, IconUser } from '@/shared/components/ui/Icons';
import { PUBLIC_NAV } from '@/shared/components/layout/publicNav';

/** Shared chrome for every signed-out page.
 *
 *  The legal documents and the FAQ are separate documents with separate routes,
 *  but they must present as one site: the header bar, the reading-progress line
 *  and the footer are rendered here once so a change lands on all of them at
 *  once. The header deliberately carries no document links - only the brand, the
 *  archive label and the language toggle - so it stays identical everywhere;
 *  `PUBLIC_NAV` is walked by the footer, which is the one place the documents
 *  are cross-linked.
 *
 *  Styling lives in `termsPage.css` (`.tp-header*`, `.tp__footer*`,
 *  `.tp-top-progress`) because the palette is the `--tp-*` token set declared on
 *  the `.tp` root that every document mounts. */

/** Reading-progress line pinned to the top of the document.
 *
 *  `fillRef` is the element the scroll handler sizes directly; see
 *  `useRevealSweep` for why the write bypasses React state. */
export function ReadingProgress({ fillRef }: { fillRef: RefObject<HTMLDivElement> }) {
  return (
    <div className="tp-top-progress reading-progress" aria-hidden="true">
      <div ref={fillRef} className="tp-top-progress__fill" />
    </div>
  );
}

/** Reveals `.tp__reveal` descendants as they scroll into view.
 *
 *  A rAF-throttled sweep rather than IntersectionObserver: an instant jump (End
 *  key, deep link, find-in-page) can skip every intermediate intersection, which
 *  would leave whole sections stuck at opacity 0. */
export function useRevealSweep<T extends HTMLElement>(deps: unknown[] = []) {
  const rootRef = useRef<T>(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let pending = Array.from(root.querySelectorAll<HTMLElement>('.tp__reveal'));
    if (!pending.length) return;
    root.classList.add('tp--motion');
    let frame = 0;
    const sweep = () => {
      frame = 0;
      const limit = window.innerHeight * 0.92;
      const remaining: HTMLElement[] = [];
      for (const el of pending) {
        if (el.getBoundingClientRect().top < limit) el.classList.add('tp__reveal--in');
        else remaining.push(el);
      }
      pending = remaining;
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(sweep);
    };
    sweep();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      root.classList.remove('tp--motion');
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return rootRef;
}

/** Drives the reading-progress fill. Kept separate from the reveal sweep so the
 *  page can decide how much of the document counts as "read". */
export function useProgressFill(fillRef: MutableRefObject<HTMLDivElement | null>, deps: unknown[] = []) {
  const frame = useRef(0);

  useEffect(() => {
    const update = () => {
      frame.current = 0;
      const root = document.documentElement;
      const scrollable = root.scrollHeight - root.clientHeight;
      const pct = scrollable > 0 ? Math.min(100, Math.max(0, (window.scrollY / scrollable) * 100)) : 0;
      // Written straight to the DOM instead of through state: this runs on every
      // animation frame while scrolling, and a setState here re-rendered the
      // whole page 60x a second. The rAF callback is already aligned to the frame
      // the scroll is painted on, so no CSS transition is needed either.
      const fill = fillRef.current;
      if (fill) fill.style.inlineSize = `${pct}%`;
    };
    const onScroll = () => {
      if (frame.current) return;
      frame.current = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame.current) window.cancelAnimationFrame(frame.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

export function PublicHeader() {
  const { t, lang, changeLanguage } = useI18n();

  return (
    <header className="tp-header">
      <div className="tp-header__bar">
        <div className="tp-header__lead">
          <div className="tp-header__brand">
            <span className="tp-header__mark">
              <span className="tp-header__mark-letter" aria-hidden="true">A</span>
            </span>
            <span className="tp-header__brand-name">AVENTRA</span>
          </div>

          <span className="tp-header__divider" aria-hidden="true" />

          <div className="tp-header__archive">
            <span className="tp__type-label tp-header__archive-label">{t('terms.header.archive')}</span>
            <span className="tp-header__effective tp__type-label">
              <span className="tp-header__effective-dot" />
              {t('terms.header.effective')}
            </span>
          </div>
        </div>

        <div className="tp-header__actions">
          <div className="tp-header__lang">
            {(['en', 'ar'] as const).map((code) => (
              <button
                key={code}
                type="button"
                className={`tp-header__lang-btn${lang === code ? ' tp-header__lang-btn--active' : ''}`}
                onClick={() => changeLanguage(code)}
                aria-pressed={lang === code}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>
          <span className="tp-header__avatar">
            <IconUser width="18" height="18" color="var(--tp-on-primary)" />
          </span>
        </div>
      </div>
    </header>
  );
}

export function PublicFooter({ currentPath }: { currentPath: string }) {
  const { t } = useI18n();
  const isNavActive = (path: string) => path === currentPath;

  return (
    <footer className="tp__footer tp__reveal">
      <div className="tp__footer-wrap">
        <div className="tp__footer-top">
          <div className="tp__footer-intro">
            <div className="tp__footer-brand">
              <IconBadgeCheck width="16" height="16" color="var(--tp-secondary)" />
              <span className="tp__type-code tp__footer-brand-label">{t('terms.footer.brand')}</span>
            </div>
            <p className="tp__type-body-sm tp__footer-note">{t('terms.footer.note')}</p>
          </div>
          <div className="tp__footer-aside">
            <span className="tp__footer-chip">
              <IconLock width="14" height="14" color="var(--tp-secondary)" />
              {t('terms.footer.audit')}
            </span>
          </div>
        </div>

        <div className="tp__footer-bottom tp__type-body-sm">
          <p>{t('terms.footer.copyright')}</p>
          <div className="tp__footer-links">
            <Link to="/" className="tp__footer-link tp__footer-back">
              <IconChevronLeft className="tp__footer-back-icon" width="14" height="14" />
              {t('terms.backToApp')}
            </Link>
            {PUBLIC_NAV.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                aria-current={isNavActive(item.path) ? 'page' : undefined}
                className={`tp__footer-link${isNavActive(item.path) ? ' tp__footer-link--active' : ''}`}
              >
                {t(item.labelKey)}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
