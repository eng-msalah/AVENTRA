import type { ReactNode, ElementType } from 'react';
import './profileBanner.css';

interface ProfileBannerProps {
  /** Optional decorative art SVG component */
  art?: ElementType;
  /** Icon component for the eyebrow line */
  eyebrowIcon: ElementType;
  /** Left-side eyebrow text (e.g. "Client Profile") */
  eyebrowText: string;
  /** Right-side eyebrow text (e.g. "Client since Jan 2024") */
  eyebrowMeta: string;
  /** Content inside the avatar circle — first letter or an icon */
  avatar: ReactNode;
  /** Primary name heading */
  name: string;
  /** Subtitle/meta line below the name */
  meta: ReactNode;
  /** Badge element shown at top-right (optional) */
  badge?: ReactNode;
  /** Action buttons row shown below the badge (optional) */
  actions?: ReactNode;
}

export function ProfileBanner({
  art: Art,
  eyebrowIcon: EyebrowIcon,
  eyebrowText,
  eyebrowMeta,
  avatar,
  name,
  meta,
  badge,
  actions,
}: ProfileBannerProps) {
  return (
    <div className="pb-banner">
      {Art && <Art className="pb-banner__art" />}
      <div className="pb-banner__content">
        <p className="pb-banner__eyebrow">
          <EyebrowIcon className="pb-banner__eyebrow-icon icon--sm" />
          {eyebrowText}
          <span className="pb-banner__eyebrow-dot" aria-hidden="true" />
          {eyebrowMeta}
        </p>
        <div className="pb-banner__head">
          <div className="pb-banner__identity">
            <div className="pb-avatar">{avatar}</div>
            <div className="pb-banner__identity-text">
              <h2 className="pb-banner__title">{name}</h2>
              <p className="pb-banner__meta">{meta}</p>
            </div>
          </div>
          {(badge || actions) && (
            <div className="pb-banner__side">
              {badge}
              {actions && <div className="pb-banner__actions">{actions}</div>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
