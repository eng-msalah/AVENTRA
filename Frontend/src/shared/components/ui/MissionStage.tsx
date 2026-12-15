import { memo, useId } from 'react';

/**
 * The converted loading design: a radar / mission-control stage.
 *
 * Ported from the source mock (`LoadingScreen.html`) into plain JSX —
 * no iframe, no `dangerouslySetInnerHTML`, no Tailwind, no new
 * dependencies. Everything the mock expressed as Tailwind utility
 * classes now lives in `loading.css`, scoped under `.ld-*`, or as plain
 * SVG presentation attributes exactly as the mock wrote them.
 *
 * Deliberately TEXT-FREE: the mock carries no copy, so the whole scene
 * is decorative. It is therefore `aria-hidden` and never announced —
 * same behaviour as the loading UI it replaces.
 *
 * Motion is pure CSS (`loading.css`), so there are no timers, no
 * listeners and no state: nothing to leak, nothing to re-render. The
 * only React work here is `useId`, which keeps the gradient/filter ids
 * unique when several loaders are mounted at once.
 *
 * The scene is rotationally symmetric and uses logical/centred
 * positioning, so it needs no RTL or LTR variants.
 */

/**
 * Telemetry beacons sitting on the flight track.
 * [x, y] position · ring stroke · hot-centre fill · ping delay.
 */
const BEACONS = [
  { x: 465, y: 270, ring: '#71f8e4', dot: '#ffffff', delay: '0s' },
  { x: 408, y: 408, ring: '#38bdf8', dot: '#71f8e4', delay: '0.75s' },
  { x: 270, y: 465, ring: '#2dd4bf', dot: '#ffffff', delay: '1.5s' },
  { x: 132, y: 408, ring: '#4fdbc8', dot: '#93ccff', delay: '2.25s' },
  { x: 75, y: 270, ring: '#38bdf8', dot: '#ffffff', delay: '3s' },
  { x: 132, y: 132, ring: '#93ccff', dot: '#71f8e4', delay: '0.38s' },
  { x: 270, y: 75, ring: '#71f8e4', dot: '#ffffff', delay: '1.12s' },
  { x: 408, y: 132, ring: '#2dd4bf', dot: '#cce5ff', delay: '1.88s' },
] as const;

function MissionStageBase() {
  // Fragment ids are referenced from url(#…); strip React's separators
  // so the values stay tidy.
  const uid = useId().replace(/:/g, '');
  const coreGlowId = `ldCore-${uid}`;
  const arcGradId = `ldArc-${uid}`;
  const planeGlowId = `ldPlane-${uid}`;
  const beaconGlowId = `ldBeacon-${uid}`;

  return (
    <div className="ld-stage" aria-hidden="true">
      {/* ---------- Radar canvas ---------- */}
      <div className="ld-radar">
        {/* Range rings + crosshair coordinate lines */}
        <div className="ld-radar__rings">
          <span className="ld-radar__ring ld-radar__ring--1" />
          <span className="ld-radar__ring ld-radar__ring--2" />
          <span className="ld-radar__ring ld-radar__ring--3" />
          <span className="ld-radar__ring ld-radar__ring--4" />
          <span className="ld-radar__cross ld-radar__cross--h" />
          <span className="ld-radar__cross ld-radar__cross--v" />
          <span className="ld-radar__cross ld-radar__cross--d1" />
          <span className="ld-radar__cross ld-radar__cross--d2" />
        </div>

        {/* Rotating conic sweep beam */}
        <div className="ld-radar__sweep" />

        {/* Sonar beacon waves emanating from the centre nav point */}
        <div className="ld-radar__sonar">
          <span className="ld-radar__wave ld-radar__wave--1" />
          <span className="ld-radar__wave ld-radar__wave--2" />
          <span className="ld-radar__wave ld-radar__wave--3" />
        </div>

        {/* ---------- Precision SVG: orbits, flight track, beacons, jet ---------- */}
        <svg className="ld-art" viewBox="0 0 540 540" fill="none" focusable="false">
          <defs>
            {/* Centre beacon glow */}
            <radialGradient id={coreGlowId} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
              <stop offset="30%" stopColor="#71f8e4" stopOpacity="0.95" />
              <stop offset="65%" stopColor="#009bd1" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#0b1326" stopOpacity="0" />
            </radialGradient>

            {/* Flight-track gradient */}
            <linearGradient id={arcGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.85" />
              <stop offset="35%" stopColor="#2dd4bf" stopOpacity="0.95" />
              <stop offset="70%" stopColor="#71f8e4" stopOpacity="1" />
              <stop offset="100%" stopColor="#93ccff" stopOpacity="0.85" />
            </linearGradient>

            {/* Jet / plume / track glow */}
            <filter id={planeGlowId} x="-60%" y="-60%" width="220%" height="220%">
              <feGaussianBlur result="blur" stdDeviation="4" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>

            {/* Telemetry beacon glow */}
            <filter id={beaconGlowId} x="-60%" y="-60%" width="220%" height="220%">
              <feGaussianBlur result="blur" stdDeviation="3" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Static range calibration: rings + dashed axes */}
          <g opacity="0.5">
            <circle cx="270" cy="270" r="240" stroke="#7bd0ff" strokeOpacity="0.35" strokeWidth="1" />
            <circle cx="270" cy="270" r="140" stroke="#38bdf8" strokeDasharray="6 6" strokeOpacity="0.4" strokeWidth="1.2" />
            <circle cx="270" cy="270" r="85" stroke="#4fdbc8" strokeDasharray="4 6" strokeOpacity="0.5" strokeWidth="1.2" />
            <line x1="270" x2="270" y1="20" y2="520" stroke="#71f8e4" strokeDasharray="3 7" strokeOpacity="0.2" strokeWidth="1" />
            <line x1="20" x2="520" y1="270" y2="270" stroke="#71f8e4" strokeDasharray="3 7" strokeOpacity="0.2" strokeWidth="1" />
          </g>

          {/* Slow orbital shells */}
          <g className="ld-art__spin ld-art__spin--slow" opacity="0.65">
            <ellipse
              cx="270"
              cy="270"
              rx="140"
              ry="70"
              stroke="#7bd0ff"
              strokeDasharray="4 8"
              strokeWidth="1.2"
              transform="rotate(-30 270 270)"
            />
            <ellipse
              cx="270"
              cy="270"
              rx="140"
              ry="70"
              stroke="#4fdbc8"
              strokeDasharray="6 6"
              strokeWidth="1.2"
              transform="rotate(45 270 270)"
            />
            <circle cx="270" cy="270" r="115" stroke="#38bdf8" strokeDasharray="3 9" strokeWidth="1" />
          </g>
          <g className="ld-art__spin ld-art__spin--mid" opacity="0.8">
            <circle
              cx="270"
              cy="270"
              r="165"
              stroke="#009bd1"
              strokeDasharray="16 12 4 12"
              strokeWidth="1.5"
            />
          </g>

          {/* Flight track + flowing contrail */}
          <circle cx="270" cy="270" r="195" stroke={`url(#${arcGradId})`} strokeWidth="2" opacity="0.7" />
          <circle
            className="ld-art__contrail"
            cx="270"
            cy="270"
            r="195"
            filter={`url(#${planeGlowId})`}
            stroke="#ffffff"
            strokeOpacity="0.95"
            strokeWidth="2.5"
          />

          {/* Telemetry beacons on the track */}
          {BEACONS.map((b) => (
            <g key={`${b.x}-${b.y}`} filter={`url(#${beaconGlowId})`}>
              <circle cx={b.x} cy={b.y} r="6.5" fill="#0b1326" stroke={b.ring} strokeWidth="2" />
              <circle cx={b.x} cy={b.y} r="2.8" fill={b.dot} />
              <circle
                className="ld-art__ping"
                cx={b.x}
                cy={b.y}
                r="6"
                fill="none"
                stroke={b.ring}
                strokeWidth="2"
                style={{ animationDelay: b.delay }}
              />
            </g>
          ))}

          {/* Centre station: breathing core sonar */}
          <g className="ld-art__core">
            <circle cx="270" cy="270" r="44" fill={`url(#${coreGlowId})`} filter={`url(#${planeGlowId})`} />
            <circle cx="270" cy="270" r="22" fill="#131b2e" stroke="#4fdbc8" strokeOpacity="0.9" strokeWidth="2" />
            <circle
              className="ld-art__spin ld-art__spin--fast"
              cx="270"
              cy="270"
              r="15"
              fill="#171f33"
              stroke="#93ccff"
              strokeDasharray="3 4"
              strokeWidth="1.5"
            />
            <circle className="ld-art__core-pulse" cx="270" cy="270" r="5" fill="#ffffff" />
            <circle cx="270" cy="270" r="2.5" fill="#71f8e4" />
          </g>

          {/* Jet riding the track: the group spins the craft around the
              radar centre, the nested group parks it at the top of the
              circle where the silhouette already points along the
              direction of travel. */}
          <g className="ld-art__spin ld-art__spin--fast">
            <g transform="translate(270 75)">
              {/* Engine plume, trailing behind the tail */}
              <ellipse
                cx="-18"
                cy="0"
                rx="11"
                ry="3.5"
                fill="#71f8e4"
                filter={`url(#${planeGlowId})`}
                opacity="0.95"
              />
              <ellipse cx="-13" cy="0" rx="6" ry="2" fill="#ffffff" opacity="0.95" />
              <g filter={`url(#${planeGlowId})`}>
                {/* Fuselage, swept wings, tail */}
                <path
                  className="ld-art__craft"
                  fill="#ffffff"
                  stroke="#71f8e4"
                  strokeLinejoin="round"
                  strokeWidth="1"
                  d="M 18,0
                     C 14,-1.8 7,-2.8 0,-2.8
                     L -7,-19
                     L -10.5,-19
                     L -7.5,-2.8
                     L -14,-2.8
                     L -18,-8.5
                     L -20.5,-8.5
                     L -19,0
                     L -20.5,8.5
                     L -18,8.5
                     L -14,2.8
                     L -7.5,2.8
                     L -10.5,19
                     L -7,19
                     L 0,2.8
                     C 7,2.8 14,1.8 18,0 Z"
                />
                {/* Cockpit */}
                <ellipse cx="11" cy="0" rx="2.5" ry="1.2" fill="#00354a" />
                {/* Wingtip navigation lights */}
                <circle cx="-8" cy="-18" r="1.5" fill="#4fdbc8" />
                <circle cx="-8" cy="18" r="1.5" fill="#ffb4ab" />
                {/* Aura */}
                <circle cx="0" cy="0" r="16" fill="none" stroke="#71f8e4" strokeWidth="1" opacity="0.45" />
              </g>
            </g>
          </g>
        </svg>

        {/* Ambient floating sparkle nodes */}
        <div className="ld-radar__sparkles">
          <span className="ld-sparkle ld-sparkle--1" />
          <span className="ld-sparkle ld-sparkle--2" />
          <span className="ld-sparkle ld-sparkle--3" />
          <span className="ld-sparkle ld-sparkle--4" />
        </div>
      </div>
    </div>
  );
}

/**
 * The converted design itself. Exported for the two containers
 * (`LoadingScreen`, `LoadingGate`) that decide how it is framed; not
 * part of the public `@/components/ui` barrel.
 */
export const MissionStage = memo(MissionStageBase);