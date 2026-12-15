/* ============================================================
   HotelBannerArt — flat "resort" artwork for the Hotels page
   banner. A warm dusk sky, sun, palms, a striped beach umbrella
   and a hotel block with lit windows. Purely decorative.
   ============================================================ */

export function HotelBannerArt({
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
        <linearGradient id="ht-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2a4d69" />
          <stop offset="55%" stopColor="#4b6d86" />
          <stop offset="100%" stopColor="#e8b58a" />
        </linearGradient>
        <linearGradient id="ht-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7fb8cf" />
          <stop offset="100%" stopColor="#4a8bab" />
        </linearGradient>
      </defs>

      <rect width="240" height="150" fill="url(#ht-sky)" />

      {/* Sun */}
      <circle cx="196" cy="44" r="17" fill="#ffd27a" opacity="0.95" />
      <circle cx="196" cy="44" r="25" fill="none" stroke="#ffd27a" strokeOpacity="0.35" strokeWidth="3" />

      {/* Sea */}
      <rect x="0" y="92" width="240" height="34" fill="url(#ht-sea)" />

      {/* Beach */}
      <rect x="0" y="118" width="240" height="32" fill="#efd9a9" />

      {/* Palms */}
      <g>
        <rect x="30" y="78" width="5" height="46" rx="2.5" fill="#7a4f33" />
        <g fill="#3f9b5f">
          <path d="M32 78 c-24 -6 -42 -20 -50 -40 c14 4 30 12 40 26 Z" />
          <path d="M32 76 c24 -6 44 -20 52 -40 c-14 5 -30 13 -42 27 Z" />
          <path d="M32 80 c-6 -24 2 -48 20 -64 c-2 16 -2 34 8 48 Z" />
        </g>
        <rect x="206" y="80" width="5" height="44" rx="2.5" fill="#7a4f33" />
        <g fill="#3f9b5f">
          <path d="M208 78 c-20 -8 -34 -22 -40 -40 c12 5 26 13 34 28 Z" />
          <path d="M208 78 c20 -8 36 -20 44 -38 c-12 4 -28 12 -38 26 Z" />
        </g>
      </g>

      {/* Umbrella */}
      <g>
        <rect x="122" y="96" width="3" height="28" rx="1.5" fill="#a8734a" />
        <path d="M92 96 h64 a32 32 0 0 0 -64 0 Z" fill="#e0564f" />
        <path d="M108 96 a16 32 0 0 1 32 0 Z" fill="#f2e6d0" />
        <path d="M124 96 a16 32 0 0 1 32 0 Z" fill="#e0564f" />
      </g>

      {/* Hotel block */}
      <g>
        <rect x="14" y="40" width="60" height="72" rx="3" fill="#f4e9d8" stroke="#d8c7a8" strokeWidth="1" />
        <rect x="18" y="44" width="52" height="6" rx="2" fill="#5b8fb9" />
        <g fill="#ffd27a" opacity="0.9">
          <rect x="23" y="58" width="9" height="9" rx="1.5" />
          <rect x="56" y="58" width="9" height="9" rx="1.5" />
          <rect x="23" y="78" width="9" height="9" rx="1.5" />
          <rect x="56" y="78" width="9" height="9" rx="1.5" />
          <rect x="23" y="98" width="9" height="9" rx="1.5" />
          <rect x="56" y="98" width="9" height="9" rx="1.5" />
        </g>
        <rect x="38" y="58" width="9" height="9" rx="1.5" fill="#bfd9ec" />
        <rect x="38" y="78" width="9" height="9" rx="1.5" fill="#bfd9ec" />
        <rect x="38" y="98" width="9" height="9" rx="1.5" fill="#bfd9ec" />
        <rect x="30" y="108" width="28" height="4" rx="2" fill="#d8c7a8" />
      </g>

      {/* Ground shading */}
      <rect x="0" y="146" width="240" height="4" fill="#0e1a30" opacity="0.35" />
    </svg>
  );
}
