/* ============================================================
   AirlineBannerArt — compact flat "airline network" artwork for
   the Airlines page banner header. A navy sky, dotted clouds, a
   warm orange sun accent, a flying plane silhouette and a dashed
   flight path. Purely decorative: aria-hidden, never carries text.
   ============================================================ */

export function AirlineBannerArt({
  className = 'lpb-banner__art',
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
        <linearGradient id="al-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2a5079" />
          <stop offset="55%" stopColor="#1e3a5f" />
          <stop offset="100%" stopColor="#162c49" />
        </linearGradient>
        <g id="al-cloud">
          <circle cx="-8" cy="-3" r="6" />
          <circle cx="0" cy="-8" r="8" />
          <circle cx="9" cy="-3" r="6" />
          <rect x="-13" y="-4" width="28" height="7" rx="3.5" />
        </g>
      </defs>

      <rect width="240" height="150" fill="url(#al-sky)" />

      {/* Sun accent */}
      <circle cx="210" cy="28" r="18" fill="#f59a3b" opacity="0.9" />
      <circle cx="210" cy="28" r="26" fill="none" stroke="#f59a3b" strokeOpacity="0.35" strokeWidth="3" />
      <circle cx="210" cy="28" r="35" fill="none" stroke="#f59a3b" strokeOpacity="0.18" strokeWidth="3" />

      {/* Cloud puffs */}
      <g fill="#ffffff">
        <use href="#al-cloud" transform="translate(30 42) scale(1.5)" opacity="0.22" />
        <use href="#al-cloud" transform="translate(104 16) scale(1.05)" opacity="0.16" />
        <use href="#al-cloud" transform="translate(8 92) scale(1.2)" opacity="0.18" />
      </g>

      {/* Dashed flight path */}
      <path
        d="M 8 118 C 48 102, 88 60, 140 52 S 220 46, 232 40"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.5"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray="2 7"
      />

      {/* Destination pin */}
      <g>
        <path
          d="M 168 38 c -8 0 -13 6 -13 12 c 0 8 11 19 13 21 c 2 -2 13 -13 13 -21 c 0 -6 -5 -12 -13 -12 Z"
          fill="#f59a3b"
        />
        <circle cx="168" cy="50" r="4.5" fill="#162c49" />
      </g>

      {/* Plane silhouette */}
      <g transform="translate(52 40) rotate(14)">
        <path
          d="M 78 6 L 2 26 L 2 32 L 34 42 L 34 52 L 26 64 L 32 66 L 40 56 L 60 60 L 66 72 L 72 72 L 68 56 L 88 48 C 96 44, 96 10, 78 6 Z"
          fill="#f59a3b"
          opacity="0.95"
        />
        <rect x="2" y="26" width="76" height="6" rx="3" fill="#ffffff" opacity="0.35" />
      </g>

      {/* Ground */}
      <rect x="0" y="120" width="240" height="30" fill="#0e1a30" opacity="0.6" />
      <line x1="16" y1="128" x2="34" y2="128" stroke="#f59a3b" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
      <line x1="84" y1="128" x2="102" y2="128" stroke="#f59a3b" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
      <line x1="152" y1="128" x2="170" y2="128" stroke="#f59a3b" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
      <line x1="216" y1="128" x2="230" y2="128" stroke="#f59a3b" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
