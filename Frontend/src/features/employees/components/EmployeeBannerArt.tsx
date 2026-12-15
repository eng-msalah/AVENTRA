/* ============================================================
   EmployeeBannerArt — flat "team / desks" artwork for the
   Employees page banner. A warm desk scene with two silhouettes,
   a chart and a badge. Purely decorative.
   ============================================================ */

export function EmployeeBannerArt({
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
        <linearGradient id="em-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2a3a4d" />
          <stop offset="55%" stopColor="#3d5a73" />
          <stop offset="100%" stopColor="#e8b58a" />
        </linearGradient>
        <linearGradient id="em-desk" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8a6a4f" />
          <stop offset="100%" stopColor="#5f4633" />
        </linearGradient>
      </defs>

      <rect width="240" height="150" fill="url(#em-bg)" />

      {/* Wall clock */}
      <circle cx="38" cy="30" r="14" fill="#f4e9d8" opacity="0.9" />
      <circle cx="38" cy="30" r="11" fill="none" stroke="#c9b08c" strokeWidth="1.5" />
      <path d="M38 30 v-6 M38 30 l4 3" stroke="#8a6a4f" strokeWidth="2" strokeLinecap="round" />

      {/* Growth chart */}
      <g fill="none" stroke="#ffd27a" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M52 34 h60" opacity="0.25" />
        <path d="M52 34 l10 -8 l9 5 l11 -11 l10 7 l12 -9" />
      </g>
      <rect x="52" y="33" width="60" height="2" fill="#ffd27a" opacity="0.4" />

      {/* Employee 1 (left silhouette) */}
      <g>
        <circle cx="120" cy="84" r="9" fill="#f4e9d8" />
        <path d="M120 96 c-16 0 -22 12 -22 22 v4 h44 v-4 c0 -10 -6 -22 -22 -22 Z" fill="#f4e9d8" />
        <path d="M120 96 c-16 0 -22 12 -22 22 v4 h44 v-4 c0 -10 -6 -22 -22 -22 Z" fill="none" stroke="#2a3a4d" strokeWidth="1" opacity="0.35" />
      </g>

      {/* Employee 2 (right silhouette) */}
      <g>
        <circle cx="160" cy="88" r="8" fill="#e0b98f" />
        <path d="M160 99 c-14 0 -19 10 -19 19 v3 h38 v-3 c0 -9 -5 -19 -19 -19 Z" fill="#e0b98f" />
      </g>

      {/* Desk */}
      <rect x="66" y="120" width="120" height="10" rx="2" fill="url(#em-desk)" />
      <rect x="82" y="130" width="8" height="14" rx="1.5" fill="#5f4633" />
      <rect x="160" y="130" width="8" height="14" rx="1.5" fill="#5f4633" />

      {/* Coffee mug */}
      <rect x="104" y="108" width="10" height="12" rx="2" fill="#d86a5f" />
      <path d="M114 111 h3 a3 3 0 0 1 0 6 h-3" fill="none" stroke="#d86a5f" strokeWidth="2" />

      {/* Laptop */}
      <rect x="140" y="106" width="26" height="16" rx="2" fill="#3d5a73" stroke="#f4e9d8" strokeOpacity="0.3" strokeWidth="1" />
      <path d="M136 122 h34 l-3 6 h-28 Z" fill="#8a6a4f" />

      {/* Badge / avatar */}
      <g>
        <rect x="186" y="60" width="34" height="38" rx="5" fill="#f4e9d8" />
        <circle cx="203" cy="72" r="5" fill="#5b8fb9" />
        <path d="M194 88 c0 -6 4 -9 9 -9 s9 3 9 9 Z" fill="#5b8fb9" />
      </g>

      {/* Ground shading */}
      <rect x="0" y="146" width="240" height="4" fill="#0e1a30" opacity="0.35" />
    </svg>
  );
}
