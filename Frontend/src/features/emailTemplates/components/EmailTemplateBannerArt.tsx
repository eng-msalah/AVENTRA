/* ============================================================
   EmailTemplateBannerArt — flat "template / mail" artwork for
   the Email Templates page banner. A warm gradient sky, an open
   envelope, a floating document and decorative stamps. Purely
   decorative: aria-hidden, never carries text.
   ============================================================ */

export function EmailTemplateBannerArt({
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
        <linearGradient id="et-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2a5079" />
          <stop offset="55%" stopColor="#1e3a5f" />
          <stop offset="100%" stopColor="#162c49" />
        </linearGradient>
      </defs>

      <rect width="240" height="150" fill="url(#et-sky)" />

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

      {/* Open envelope */}
      <g>
        <rect x="40" y="70" width="80" height="52" rx="5" fill="#f4e9d8" />
        <path d="M40 70 l40 26 l40 -26" fill="none" stroke="#c9b08c" strokeWidth="2" />
        <path d="M40 122 l30 -22" fill="none" stroke="#c9b08c" strokeWidth="1.5" opacity="0.5" />
        <path d="M120 122 l-30 -22" fill="none" stroke="#c9b08c" strokeWidth="1.5" opacity="0.5" />
      </g>

      {/* Floating document */}
      <g>
        <rect x="140" y="48" width="50" height="64" rx="4" fill="#ffffff" opacity="0.9" />
        <line x1="150" y1="60" x2="180" y2="60" stroke="#2a5079" strokeWidth="2" strokeLinecap="round" />
        <line x1="150" y1="70" x2="175" y2="70" stroke="#2a5079" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
        <line x1="150" y1="80" x2="170" y2="80" stroke="#2a5079" strokeWidth="2" strokeLinecap="round" opacity="0.4" />
        <circle cx="180" cy="96" r="8" fill="#f59a3b" opacity="0.9" />
        <path d="M177 96 l2 2 l4 -4" fill="none" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </g>

      {/* Stamp accent */}
      <g>
        <rect x="188" y="100" width="28" height="28" rx="3" fill="none" stroke="#ffd27a" strokeWidth="1.5" strokeDasharray="3 2" opacity="0.5" />
        <circle cx="202" cy="114" r="4" fill="#ffd27a" opacity="0.6" />
      </g>

      {/* Dashed line */}
      <path
        d="M 8 52 C 40 48, 60 36, 80 38 S 120 42, 140 38"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.25"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeDasharray="2 6"
      />

      {/* Ground */}
      <rect x="0" y="130" width="240" height="20" fill="#0e1a30" opacity="0.4" />
    </svg>
  );
}
