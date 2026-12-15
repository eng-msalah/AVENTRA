/* ============================================================
   FlightBannerArt — compact flat "plan a trip" artwork for the
   FlightForm banner header. A navy sky, dotted route arcs, cloud
   puffs, a warm orange sun accent and a white/orange jet banking
   toward the destination. Purely decorative: aria-hidden, and it
   never carries text.
   ============================================================ */

export function FlightBannerArt({
  className = 'ff-banner__art',
}: {
  className?: string;
}) {
  return (
    <svg
      className={className}
      viewBox="0 0 240 150"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="ffb-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2a5079" />
          <stop offset="55%" stopColor="#1e3a5f" />
          <stop offset="100%" stopColor="#162c49" />
        </linearGradient>
        <g id="ffb-cloud">
          <circle cx="-8" cy="-3" r="6" />
          <circle cx="0" cy="-8" r="8" />
          <circle cx="9" cy="-3" r="6" />
          <rect x="-13" y="-4" width="28" height="7" rx="3.5" />
        </g>
      </defs>

      <rect width="240" height="150" fill="url(#ffb-sky)" />

      {/* Sun accent */}
      <circle cx="206" cy="30" r="22" fill="#f59a3b" opacity="0.9" />
      <circle cx="206" cy="30" r="30" fill="none" stroke="#f59a3b" strokeOpacity="0.35" strokeWidth="3" />
      <circle cx="206" cy="30" r="40" fill="none" stroke="#f59a3b" strokeOpacity="0.18" strokeWidth="3" />

      {/* Dotted route arcs */}
      <g fill="none" strokeLinecap="round">
        <path
          d="M 8 120 C 60 70 150 110 228 58"
          stroke="#ffffff"
          strokeWidth="2"
          strokeDasharray="0.5 9"
          opacity="0.85"
        />
        <path
          d="M -6 150 C 40 130 120 150 210 118"
          stroke="#f59a3b"
          strokeWidth="1.8"
          strokeDasharray="0.5 9"
          opacity="0.55"
        />
      </g>

      {/* Cloud puffs */}
      <g fill="#ffffff">
        <use href="#ffb-cloud" transform="translate(34 44) scale(1.6)" opacity="0.22" />
        <use href="#ffb-cloud" transform="translate(178 96) scale(1.25)" opacity="0.18" />
        <use href="#ffb-cloud" transform="translate(96 24) scale(1.05)" opacity="0.16" />
        <use href="#ffb-cloud" transform="translate(12 94) scale(1.2)" opacity="0.18" />
      </g>

      {/* Jet banking toward the route (end-side, away from the headline text) */}
      <g transform="translate(196 90) rotate(-9) scale(0.5)">
        <path d="M -64 -20 L -96 -66 L -82 -70 L -46 -24 Z" fill="#f59a3b" />
        <path d="M -16 -22 L -46 -78 L -60 -68 L -26 -18 Z" fill="#e8862b" />
        <path d="M -84 4 L -120 -10 L -114 -4 L -78 8 Z" fill="#ffd8a8" />
        <path
          d="M 120 0 C 116 -14 98 -26 66 -30 C 20 -34 -40 -30 -78 -20 C -104 -13 -116 -4 -118 2 C -120 8 -112 14 -96 16 C -52 24 8 24 44 18 C 92 10 116 -2 120 0 Z"
          fill="#ffffff"
        />
        <path
          d="M -78 14 C -44 22 8 22 40 16 C 60 13 74 9 86 4 C 72 13 52 19 30 21 C -6 24 -52 20 -80 12 Z"
          fill="#f1e3d2"
          opacity="0.85"
        />
        <path
          d="M 120 0 C 116 -12 102 -22 82 -27 C 104 -16 116 -8 120 0 Z"
          fill="#ffd8a8"
          opacity="0.55"
        />
        <g fill="#142a47">
          <circle cx="-52" cy="-6" r="3.2" />
          <circle cx="-34" cy="-8" r="3.2" />
          <circle cx="-16" cy="-9" r="3.2" />
          <circle cx="2" cy="-9" r="3.2" />
          <circle cx="20" cy="-8" r="3.2" />
          <circle cx="38" cy="-6" r="3.2" />
          <circle cx="54" cy="-3" r="3.2" />
        </g>
        <rect x="16" y="18" width="36" height="15" rx="7.5" fill="#ffd8a8" />
        <circle cx="23" cy="25.5" r="4.5" fill="#142a47" />
        <path d="M 8 12 L 40 74 L 66 68 L 28 14 Z" fill="#fff7ec" />
      </g>
    </svg>
  );
}
