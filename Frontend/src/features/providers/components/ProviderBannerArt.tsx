/* ============================================================
   ProviderBannerArt — compact flat "provider network" artwork
   for the Providers page banner header. A navy sky, dotted
   clouds, a warm orange sun accent and an office building with
   a destination pin. Purely decorative: aria-hidden, never
   carries text.
   ============================================================ */

export function ProviderBannerArt({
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
        <linearGradient id="pv-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2a5079" />
          <stop offset="55%" stopColor="#1e3a5f" />
          <stop offset="100%" stopColor="#162c49" />
        </linearGradient>
        <g id="pv-cloud">
          <circle cx="-8" cy="-3" r="6" />
          <circle cx="0" cy="-8" r="8" />
          <circle cx="9" cy="-3" r="6" />
          <rect x="-13" y="-4" width="28" height="7" rx="3.5" />
        </g>
      </defs>

      <rect width="240" height="150" fill="url(#pv-sky)" />

      {/* Sun accent */}
      <circle cx="206" cy="30" r="18" fill="#f59a3b" opacity="0.9" />
      <circle cx="206" cy="30" r="26" fill="none" stroke="#f59a3b" strokeOpacity="0.35" strokeWidth="3" />
      <circle cx="206" cy="30" r="35" fill="none" stroke="#f59a3b" strokeOpacity="0.18" strokeWidth="3" />

      {/* Cloud puffs */}
      <g fill="#ffffff">
        <use href="#pv-cloud" transform="translate(28 44) scale(1.5)" opacity="0.22" />
        <use href="#pv-cloud" transform="translate(108 18) scale(1.05)" opacity="0.16" />
        <use href="#pv-cloud" transform="translate(8 96) scale(1.2)" opacity="0.18" />
      </g>

      {/* Building silhouette */}
      <g>
        <rect x="120" y="58" width="46" height="62" fill="#12203a" opacity="0.85" />
        <rect x="114" y="52" width="58" height="8" rx="2" fill="#f59a3b" opacity="0.8" />
        <rect x="132" y="70" width="6" height="10" rx="1" fill="#f59a3b" opacity="0.55" />
        <rect x="148" y="70" width="6" height="10" rx="1" fill="#f59a3b" opacity="0.55" />
        <rect x="132" y="88" width="6" height="10" rx="1" fill="#f59a3b" opacity="0.55" />
        <rect x="148" y="88" width="6" height="10" rx="1" fill="#f59a3b" opacity="0.55" />
        <rect x="132" y="106" width="6" height="10" rx="1" fill="#f59a3b" opacity="0.55" />
        <rect x="148" y="106" width="6" height="10" rx="1" fill="#f59a3b" opacity="0.55" />
      </g>
      <rect x="36" y="92" width="42" height="28" fill="#0e1a30" opacity="0.9" />
      <rect x="36" y="84" width="42" height="8" rx="2" fill="#f59a3b" opacity="0.5" />
      <rect x="46" y="100" width="5" height="8" rx="1" fill="#f59a3b" opacity="0.4" />
      <rect x="63" y="100" width="5" height="8" rx="1" fill="#f59a3b" opacity="0.4" />

      {/* Destination pin */}
      <g>
        <path
          d="M 152 18 c -8 0 -13 6 -13 12 c 0 8 11 19 13 21 c 2 -2 13 -13 13 -21 c 0 -6 -5 -12 -13 -12 Z"
          fill="#f59a3b"
        />
        <circle cx="152" cy="30" r="4.5" fill="#162c49" />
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
