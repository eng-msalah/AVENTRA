import type { ReactNode } from 'react';

export interface UnavailableActionProps {
  id: string;
  label: string;
  reason: string;
  className?: string;
  children: ReactNode;
}

/**
 * UI-01 policy: an unfinished superadmin action stays disabled only when it
 * carries a visible tooltip and an accessible description. Never enable a
 * control until it has a real, authorized backend path.
 */
export function UnavailableAction({
  id,
  label,
  reason,
  className,
  children,
}: UnavailableActionProps) {
  return (
    <>
      <button
        type="button"
        className={`${className ?? ''} sa-unavailable-action`.trim()}
        disabled
        title={`${label}: ${reason}`}
        aria-label={label}
        aria-describedby={id}
        data-unavailable="true"
      >
        {children}
      </button>
      <span id={id} className="sa-sr-only">
        {reason}
      </span>
    </>
  );
}
