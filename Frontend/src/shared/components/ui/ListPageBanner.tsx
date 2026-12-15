import type { ReactNode, ElementType } from 'react';
import './listPageBanner.css';

interface ListPageBannerProps {
  /** Optional decorative art SVG component */
  art?: ElementType;
  /** Icon component for the eyebrow line */
  eyebrowIcon: ElementType;
  /** Left-side eyebrow text (e.g. "Excursions") */
  eyebrowText: string;
  /** Right-side text after the dot (e.g. today's date) */
  eyebrowMeta?: string;
  /** Page title heading (h2) */
  title: string;
  /** Optional subtitle / description */
  subtitle?: ReactNode;
  /** Action buttons row */
  actions?: ReactNode;
  /** Revenue hero slot — when provided, renders a split layout */
  hero?: ReactNode;
}

export function ListPageBanner({
  art: Art,
  eyebrowIcon: EyebrowIcon,
  eyebrowText,
  eyebrowMeta,
  title,
  subtitle,
  actions,
  hero,
}: ListPageBannerProps) {
  return (
    <div className="lpb-banner">
      {Art && <Art className="lpb-banner__art" />}
      <div className="lpb-banner__content">
        {hero ? (
          <div className="lpb-banner__split">
            <div className="lpb-banner__info">
              <EyebrowRow icon={EyebrowIcon} text={eyebrowText} meta={eyebrowMeta} />
              <h2 className="lpb-banner__title">{title}</h2>
              {subtitle && <p className="lpb-banner__sub">{subtitle}</p>}
              {actions && <div className="lpb-banner__actions">{actions}</div>}
            </div>
            <div className="lpb-banner__hero">{hero}</div>
          </div>
        ) : (
          <>
            <EyebrowRow icon={EyebrowIcon} text={eyebrowText} meta={eyebrowMeta} />
            <h2 className="lpb-banner__title">{title}</h2>
            {subtitle && <p className="lpb-banner__sub">{subtitle}</p>}
            {actions && <div className="lpb-banner__actions">{actions}</div>}
          </>
        )}
      </div>
    </div>
  );
}

function EyebrowRow({ icon: Icon, text, meta }: { icon: ElementType; text: string; meta?: string }) {
  return (
    <p className="lpb-banner__eyebrow">
      <Icon className="lpb-banner__eyebrow-icon icon--sm" />
      {text}
      {meta && (
        <>
          <span className="lpb-banner__eyebrow-dot" aria-hidden="true" />
          {meta}
        </>
      )}
    </p>
  );
}
