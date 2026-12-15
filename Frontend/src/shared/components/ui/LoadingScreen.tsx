import { memo } from 'react';
import { MissionStage } from './MissionStage';
import './loading.css';

/**
 * Full-screen loading state — application boot, session restoration and
 * the route-level fallbacks that render outside the app shell (`/login`,
 * `/superadmin`).
 *
 * Frames the converted radar design full-bleed: its own deep-navy
 * atmosphere (dotted radar grid plus two soft glows) behind the centred
 * stage, exactly as the source mock presented it. Opaque and centred in
 * the viewport, so the scene always sits on a stable backdrop.
 *
 * Takes no props and holds no state, and the root element is a stable
 * reference in `App.tsx`, so it never re-renders. All motion is CSS in
 * `loading.css` — no timers, no listeners, nothing to leak.
 *
 * The stage is decorative and text-free, so it is hidden from assistive
 * technology instead of announcing an empty status.
 */
export const LoadingScreen = memo(function LoadingScreen() {
  return (
    <div className="ld-screen" aria-hidden="true">
      <div className="ld-atmos">
        <span className="ld-atmos__grid" />
        <span className="ld-atmos__glow" />
        <span className="ld-atmos__halo" />
      </div>
      <MissionStage />
    </div>
  );
});