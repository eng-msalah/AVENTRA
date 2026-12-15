/* ============================================================
   ExcursionFormBannerArt — compact flat "excursion adventure"
   artwork for the Excursion form modal header. A warm sunset
   sky, mountain silhouettes, a compass rose and a hiking trail.
   Purely decorative: aria-hidden, never carries text.
   ============================================================ */

export function ExcursionFormBannerArt({
  className = 'ex-form-banner__art',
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
        <linearGradient id="exf-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2a5079" />
          <stop offset="55%" stopColor="#1e3a5f" />
          <stop offset="100%" stopColor="#162c49" />
        </linearGradient>
      </defs>

      <rect width="240" height="150" fill="url(#exf-sky)" />

      {/* Sun accent */}
      <circle cx="210" cy="28" r="18" fill="#f59a3b" opacity="0.9" />
      <circle cx="210" cy="28" r="26" fill="none" stroke="#f59a3b" strokeOpacity="0.35" strokeWidth="3" />
      <circle cx="210" cy="28" r="35" fill="none" stroke="#f59a3b" strokeOpacity="0.18" strokeWidth="3" />

      {/* Cloud puffs */}
      <g fill="#ffffff">
        <circle cx="24" cy="38" r="9" opacity="0.2" />
        <circle cx="36" cy="32" r="11" opacity="0.15" />
        <circle cx="48" cy="38" r="8" opacity="0.18" />
        <rect x="16" y="39" width="40" height="6" rx="3" opacity="0.14" />
      </g>

      {/* Mountain silhouettes */}
      <path d="M -20 118 L 42 62 L 70 96 L 96 74 L 150 118 Z" fill="#12203a" opacity="0.85" />
      <path d="M 90 118 L 138 74 L 172 104 L 204 82 L 250 112 L 250 118 Z" fill="#0e1a30" opacity="0.9" />
      <path d="M 70 96 L 84 84 L 100 96 Z" fill="#f59a3b" opacity="0.6" />

      {/* Compass rose */}
      <g>
        <circle cx="180" cy="80" r="16" fill="none" stroke="#ffffff" strokeOpacity="0.3" strokeWidth="1.5" />
        <circle cx="180" cy="80" r="12" fill="none" stroke="#ffffff" strokeOpacity="0.15" strokeWidth="1" />
        <path d="M180 64 l2 14 l-4 0 Z" fill="#f59a3b" opacity="0.9" />
        <path d="M180 96 l-2 -14 l4 0 Z" fill="#ffffff" opacity="0.5" />
        <path d="M164 80 l14 -2 l0 4 Z" fill="#ffffff" opacity="0.5" />
        <path d="M196 80 l-14 2 l0 -4 Z" fill="#ffffff" opacity="0.5" />
        <circle cx="180" cy="80" r="2.5" fill="#f59a3b" />
      </g>

      {/* Hiking trail (dashed) */}
      <path
        d="M 8 108 C 30 96, 56 100, 80 92 S 120 80, 148 88"
        fill="none"
        stroke="#f59a3b"
        strokeOpacity="0.45"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray="3 6"
      />

      {/* Destination pin */}
      <g>
        <path
          d="M 148 36 c -7 0 -11 5 -11 10 c 0 7 9 16 11 18 c 2 -2 9 -11 9 -18 c 0 -5 -4 -10 -11 -10 Z"
          fill="#f59a3b"
        />
        <circle cx="148" cy="46" r="4" fill="#162c49" />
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
