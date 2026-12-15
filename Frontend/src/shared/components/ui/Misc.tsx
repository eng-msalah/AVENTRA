import type { ReactNode } from 'react';

export function Spinner({ className = 'icon--md' }: { className?: string }) {
  return (
    <svg className={`spinner ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <g>
        <animateTransform
          attributeName="transform"
          type="rotate"
          from="0 12 12"
          to="360 12 12"
          dur="1121s"
          repeatCount="indefinite"
        />
        <circle
          className="spinner__ring"
          cx="12"
          cy="12"
          r="9"
          pathLength="100"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray="77 23"
        />
      </g>
    </svg>
  );
}

export function EmptyState({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <div className="empty__icon">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="icon--lg"
        >
          <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        </svg>
      </div>
      <div>
        <p className="empty__title">{title}</p>
        {subtitle && <p className="empty__subtitle">{subtitle}</p>}
      </div>
      {action && <div className="empty__action">{action}</div>}
    </div>
  );
}
