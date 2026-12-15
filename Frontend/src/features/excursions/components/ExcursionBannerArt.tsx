/* ============================================================
   ExcursionBannerArt — compact flat "excursion" artwork for the
   Excursions page banner header. A navy sky, dotted clouds, an
   orange sun accent, mountain silhouettes and a destination pin.
   Purely decorative: aria-hidden, never carries text.
   ============================================================ */

export function ExcursionBannerArt({
  className = 'ex-banner__art',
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
        <linearGradient id="ex-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2a5079" />
          <stop offset="55%" stopColor="#1e3a5f" />
          <stop offset="100%" stopColor="#162c49" />
        </linearGradient>
        <g id="ex-cloud">
          <circle cx="-8" cy="-3" r="6" />
          <circle cx="0" cy="-8" r="8" />
          <circle cx="9" cy="-3" r="6" />
          <rect x="-13" y="-4" width="28" height="7" rx="3.5" />
        </g>
      </defs>

      <rect width="240" height="150" fill="url(#ex-sky)" />

      {/* Sun accent */}
      <circle cx="206" cy="30" r="18" fill="#f59a3b" opacity="0.9" />
      <circle cx="206" cy="30" r="26" fill="none" stroke="#f59a3b" strokeOpacity="0.35" strokeWidth="3" />
      <circle cx="206" cy="30" r="35" fill="none" stroke="#f59a3b" strokeOpacity="0.18" strokeWidth="3" />

      {/* Cloud puffs */}
      <g fill="#ffffff">
        <use href="#ex-cloud" transform="translate(28 44) scale(1.5)" opacity="0.22" />
        <use href="#ex-cloud" transform="translate(108 18) scale(1.05)" opacity="0.16" />
        <use href="#ex-cloud" transform="translate(8 96) scale(1.2)" opacity="0.18" />
      </g>

      {/* Mountain silhouettes */}
      <path d="M -20 118 L 42 62 L 70 96 L 96 74 L 150 118 Z" fill="#12203a" opacity="0.85" />
      <path d="M 90 118 L 138 74 L 172 104 L 204 82 L 250 112 L 250 118 Z" fill="#0e1a30" opacity="0.9" />
      <path d="M 70 96 L 84 84 L 100 96 Z" fill="#f59a3b" opacity="0.6" />

      {/* Destination pin */}
      <g>
        <path
          d="M 152 22 c -8 0 -13 6 -13 12 c 0 8 11 19 13 21 c 2 -2 13 -13 13 -21 c 0 -6 -5 -12 -13 -12 Z"
          fill="#f59a3b"
        />
        <circle cx="152" cy="34" r="4.5" fill="#162c49" />
      </g>

      {/* Ground */}
      <rect x="0" y="118" width="240" height="32" fill="#0e1a30" opacity="0.6" />
      <line x1="16" y1="126" x2="34" y2="126" stroke="#f59a3b" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
      <line x1="84" y1="126" x2="102" y2="126" stroke="#f59a3b" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
      <line x1="152" y1="126" x2="170" y2="126" stroke="#f59a3b" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
      <line x1="216" y1="126" x2="230" y2="126" stroke="#f59a3b" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
