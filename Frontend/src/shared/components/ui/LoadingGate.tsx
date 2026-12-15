import { memo } from 'react';
import { MissionStage } from './MissionStage';

/**
 * Inline loading state for content areas — Suspense route fallbacks
 * inside the app/superadmin shell (below the fixed header) and pages
 * waiting on their initial data.
 *
 * Renders the same converted radar design as `LoadingScreen`, but
 * without the fixed full-viewport atmosphere (which would cover the
 * shell) and at a more compact scale. `className` lets a caller keep
 * its own layout box — e.g. the profile pages' `.card .ep-center`;
 * any of those rules can shorten the gate by setting `--ld-gate-min`
 * instead of the default viewport-filling height.
 *
 * As with `LoadingScreen`, this is decorative and text-free, so the
 * region is hidden from assistive technology.
 */
export const LoadingGate = memo(function LoadingGate({ className }: { className?: string }) {
  return (
    <div className={`ld-gate${className ? ` ${className}` : ''}`} aria-hidden="true">
      <MissionStage />
    </div>
  );
});