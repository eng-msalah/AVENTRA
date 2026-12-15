/* ============================================================
   BookingBannerArt — compact flat "hotel stay" artwork for the
   Bookings page banner header. A navy sky, dotted clouds, a warm
   orange sun accent and a hotel building with lit windows and a
   flag. Purely decorative: aria-hidden, never carries text.
   ============================================================ */

export function BookingBannerArt({ className = 'bk-banner__art' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 240 150"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="bk-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2a5079" />
          <stop offset="55%" stopColor="#1e3a5f" />
          <stop offset="100%" stopColor="#162c49" />
        </linearGradient>
        <g id="bk-cloud">
          <circle cx="-8" cy="-3" r="6" />
          <circle cx="0" cy="-8" r="8" />
          <circle cx="9" cy="-3" r="6" />
          <rect x="-13" y="-4" width="28" height="7" rx="3.5" />
        </g>
      </defs>

      <rect width="240" height="150" fill="url(#bk-sky)" />

      {/* Sun accent */}
      <circle cx="210" cy="30" r="20" fill="#f59a3b" opacity="0.9" />
      <circle cx="210" cy="30" r="28" fill="none" stroke="#f59a3b" strokeOpacity="0.35" strokeWidth="3" />
      <circle cx="210" cy="30" r="38" fill="none" stroke="#f59a3b" strokeOpacity="0.18" strokeWidth="3" />

      {/* Cloud puffs */}
      <g fill="#ffffff">
        <use href="#bk-cloud" transform="translate(28 46) scale(1.5)" opacity="0.22" />
        <use href="#bk-cloud" transform="translate(96 22) scale(1.05)" opacity="0.16" />
        <use href="#bk-cloud" transform="translate(8 96) scale(1.2)" opacity="0.18" />
      </g>

      {/* Ground */}
      <rect x="0" y="134" width="240" height="16" fill="#12203a" opacity="0.7" />

      {/* Hotel building (end-side, away from the headline text) */}
      <g transform="translate(0 0)">
        {/* Flag */}
        <line x1="182" y1="24" x2="182" y2="6" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.9" />
        <path d="M 182 6 L 198 12 L 182 18 Z" fill="#f59a3b" />
        {/* Roof parapet */}
        <rect x="142" y="24" width="80" height="10" rx="3" fill="#f59a3b" opacity="0.9" />
        {/* Marquee band */}
        <rect x="146" y="36" width="72" height="5" rx="2.5" fill="#f59a3b" opacity="0.7" />
        {/* Building body */}
        <rect x="146" y="42" width="72" height="94" rx="3" fill="#1c3150" />
        <rect x="146" y="42" width="72" height="94" rx="3" fill="none" stroke="#ffffff" strokeOpacity="0.18" strokeWidth="1.5" />
        {/* Windows */}
        <g>
          <rect x="154" y="52" width="9" height="11" rx="1.5" fill="#f59a3b" opacity="0.95" />
          <rect x="168" y="52" width="9" height="11" rx="1.5" fill="#0e1b2e" />
          <rect x="182" y="52" width="9" height="11" rx="1.5" fill="#f59a3b" opacity="0.95" />
          <rect x="198" y="52" width="9" height="11" rx="1.5" fill="#0e1b2e" />
          <rect x="154" y="68" width="9" height="11" rx="1.5" fill="#0e1b2e" />
          <rect x="168" y="68" width="9" height="11" rx="1.5" fill="#f59a3b" opacity="0.95" />
          <rect x="182" y="68" width="9" height="11" rx="1.5" fill="#0e1b2e" />
          <rect x="198" y="68" width="9" height="11" rx="1.5" fill="#f59a3b" opacity="0.95" />
          <rect x="154" y="84" width="9" height="11" rx="1.5" fill="#f59a3b" opacity="0.95" />
          <rect x="168" y="84" width="9" height="11" rx="1.5" fill="#0e1b2e" />
          <rect x="182" y="84" width="9" height="11" rx="1.5" fill="#f59a3b" opacity="0.95" />
          <rect x="198" y="84" width="9" height="11" rx="1.5" fill="#0e1b2e" />
          <rect x="154" y="100" width="9" height="11" rx="1.5" fill="#0e1b2e" />
          <rect x="168" y="100" width="9" height="11" rx="1.5" fill="#f59a3b" opacity="0.7" />
          <rect x="182" y="100" width="9" height="11" rx="1.5" fill="#0e1b2e" />
          <rect x="198" y="100" width="9" height="11" rx="1.5" fill="#f59a3b" opacity="0.7" />
        </g>
        {/* Entrance awning + door */}
        <rect x="170" y="116" width="24" height="5" rx="2.5" fill="#f59a3b" opacity="0.9" />
        <rect x="176" y="122" width="12" height="14" rx="2" fill="#0e1b2e" />
        <circle cx="182" cy="129" r="1.4" fill="#f59a3b" />
      </g>
    </svg>
  );
}
