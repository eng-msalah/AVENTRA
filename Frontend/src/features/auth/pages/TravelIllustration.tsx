/* ============================================================
   TravelMapArt — the login screen's "mission control" flight
   map: a gridded globe with an animated great-circle arc, a
   plane travelling along it (SVG <animateMotion>), radar pings
   at both gateways, waypoint pulses and telemetry labels.

   Straight JSX conversion of the artwork in the new design.
   The animations are pure CSS classes (`flight-trail`,
   `beacon-ping`, `arc-shimmer`, `waypoint-pulse`) declared in
   auth.css so the whole page stays animation-CSS-driven.

   `color` on the wrapper resolves to `--login-primary-fixed-dim`
   so the `currentColor` strokes match the design's grid/ellipses.
   The SVG is forced LTR — the telemetry labels are airport codes
   and must not be reordered in the Arabic layout.
   ============================================================ */

/** Great-circle route shared by the arc, the dashed trail and the plane. */
export const FLIGHT_PATH = 'M 60 230 C 140 70, 390 50, 480 210';

export function TravelMapArt() {
  return (
    <div className="login-map" dir="ltr">
      <svg
        className="login-map__svg"
        fill="none"
        viewBox="0 0 540 320"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <linearGradient gradientUnits="userSpaceOnUse" id="loginArcGradient" x1="60" x2="480" y1="230" y2="210">
            <stop stopColor="#4fdbc8" />
            <stop offset="0.5" stopColor="#93ccff" />
            <stop offset="1" stopColor="#04b4a2" />
          </linearGradient>
          <filter height="200%" id="loginGlowPlane" width="200%" x="-50%" y="-50%">
            <feGaussianBlur in="SourceGraphic" result="blur" stdDeviation="3" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Radar grid */}
        <g opacity="0.25" stroke="currentColor" strokeWidth="1">
          <line strokeDasharray="2 4" x1="20" x2="20" y1="40" y2="280" />
          <line strokeDasharray="1 6" x1="140" x2="140" y1="20" y2="300" />
          <line strokeDasharray="3 3" x1="270" x2="270" y1="10" y2="310" />
          <line strokeDasharray="1 6" x1="400" x2="400" y1="20" y2="300" />
          <line strokeDasharray="2 4" x1="520" x2="520" y1="40" y2="280" />
          <line strokeDasharray="4 4" x1="30" x2="510" y1="160" y2="160" />
        </g>

        {/* Globe latitude rings */}
        <ellipse cx="270" cy="160" rx="190" ry="90" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1.2" />
        <ellipse cx="270" cy="160" rx="140" ry="65" stroke="currentColor" strokeDasharray="4 2" strokeOpacity="0.3" strokeWidth="1" />
        <ellipse cx="270" cy="160" rx="85" ry="40" stroke="currentColor" strokeOpacity="0.4" strokeWidth="1" />

        {/* Expanding radar pings on both gateways */}
        <circle className="beacon-ping" cx="60" cy="230" fill="none" r="4" stroke="#4fdbc8" />
        <circle className="beacon-ping-delay" cx="60" cy="230" fill="none" r="4" stroke="#71f8e4" />
        <circle className="beacon-ping" cx="480" cy="210" fill="none" r="5" stroke="#4fdbc8" />
        <circle className="beacon-ping-delay" cx="480" cy="210" fill="none" r="5" stroke="#93ccff" />

        {/* The route: a shimmering gradient arc plus a flowing dashed trail */}
        <path
          className="arc-shimmer"
          d={FLIGHT_PATH}
          stroke="url(#loginArcGradient)"
          strokeLinecap="round"
          strokeWidth="2.5"
        />
        <path className="flight-trail" d={FLIGHT_PATH} stroke="#71f8e4" strokeLinecap="round" strokeOpacity="0.45" strokeWidth="1.8" />

        {/* Departure gateway */}
        <circle cx="60" cy="230" fill="#4fdbc8" r="4" />
        <circle cx="60" cy="230" r="8" stroke="#4fdbc8" strokeOpacity="0.5" />

        {/* Mid-route waypoints. The coordinates are the points where the
            flight arc crosses x=230 / x=370, so the markers sit ON the
            path rather than floating under it. */}
        <circle className="waypoint-pulse" cx="230" cy="104.7" fill="#93ccff" r="3.5" />
        <circle cx="230" cy="104.7" r="9" stroke="#93ccff" strokeDasharray="2 2" strokeOpacity="0.5" />
        <circle className="waypoint-pulse" cx="370" cy="115.5" fill="#7bd0ff" r="3.5" />
        <circle cx="370" cy="115.5" r="9" stroke="#7bd0ff" strokeDasharray="2 2" strokeOpacity="0.5" />

        {/* Arrival gateway */}
        <circle cx="480" cy="210" fill="#4fdbc8" r="5" />
        <circle cx="480" cy="210" r="11" stroke="#4fdbc8" strokeOpacity="0.5" />

        {/* Aircraft riding the arc (glow filter + engine trail + motion path) */}
        <g filter="url(#loginGlowPlane)">
          <g fill="#cce5ff" stroke="#003351" strokeLinejoin="round" strokeWidth="0.75" transform="scale(0.85)">
            <path
              d="M 0 -10 C 1 -7 1.5 -3 1.5 0 L 11 4.5 L 11 6.5 L 1.5 5 L 1.5 10 L 4 12 L 4 13.5 L 0 12.5 L -4 13.5 L -4 12 L -1.5 10 L -1.5 5 L -11 6.5 L -11 4.5 L -1.5 0 C -1.5 -3 -1 -7 0 -10 Z"
              transform="rotate(90)"
            />
            <circle cx="10" cy="0" fill="#4fdbc8" r="1.5" />
          </g>
          <circle cx="-10" cy="0" fill="#71f8e4" opacity="0.65" r="2.5" />
          <animateMotion
            dur="7.5s"
            fill="freeze"
            keyPoints="0;1"
            keyTimes="0;1"
            path={FLIGHT_PATH}
            repeatCount="indefinite"
            rotate="auto"
          />
        </g>

        {/* Telemetry labels. The copy lives in JS string literals so the
            unicode escapes are decoded — JSX text children would render
            them literally ("WP-01 \\u2022 36,000 FT").

            Each label is anchored to its marker instead of using the
            design's raw coordinates: the gateway codes sit below their
            halo, clear of it, and the two waypoint codes sit centred
            above the arc apex (where they no longer collide with the
            flight path and the aircraft riding it). */}
        <text className="login-map__label" x="74" y="250">{"LON 00\u00b007'W \u2022 LHR"}</text>
        <text className="login-map__label" textAnchor="middle" x="230" y="86">{"WP-01 \u2022 36,000 FT"}</text>
        <text className="login-map__label" textAnchor="middle" x="370" y="86">{"WP-02 \u2022 MACH 0.84"}</text>
        <text className="login-map__label" textAnchor="end" x="470" y="236">{"LAT 25\u00b015'N \u2022 DXB"}</text>
      </svg>
    </div>
  );
}
