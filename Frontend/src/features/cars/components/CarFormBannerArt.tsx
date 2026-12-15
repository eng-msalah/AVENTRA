/* ============================================================
   CarFormBannerArt — compact flat "car" artwork for the Cars
   form modal header. A navy sky, dotted clouds, a warm orange
   sun accent, a car on a road and a wrench/tools motif.
   Purely decorative: aria-hidden, never carries text.
   ============================================================ */

export function CarFormBannerArt({
  className = 'cr-form-banner__art',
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
        <linearGradient id="cr-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2a5079" />
          <stop offset="55%" stopColor="#1e3a5f" />
          <stop offset="100%" stopColor="#162c49" />
        </linearGradient>
        <g id="cr-cloud">
          <circle cx="-8" cy="-3" r="6" />
          <circle cx="0" cy="-8" r="8" />
          <circle cx="9" cy="-3" r="6" />
          <rect x="-13" y="-4" width="28" height="7" rx="3.5" />
        </g>
      </defs>

      <rect width="240" height="150" fill="url(#cr-sky)" />

      {/* Sun accent */}
      <circle cx="210" cy="28" r="18" fill="#f59a3b" opacity="0.9" />
      <circle cx="210" cy="28" r="26" fill="none" stroke="#f59a3b" strokeOpacity="0.35" strokeWidth="3" />
      <circle cx="210" cy="28" r="35" fill="none" stroke="#f59a3b" strokeOpacity="0.18" strokeWidth="3" />

      {/* Cloud puffs */}
      <g fill="#ffffff">
        <use href="#cr-cloud" transform="translate(30 42) scale(1.5)" opacity="0.22" />
        <use href="#cr-cloud" transform="translate(104 20) scale(1.05)" opacity="0.16" />
        <use href="#cr-cloud" transform="translate(8 92) scale(1.2)" opacity="0.18" />
      </g>

      {/* Wrench / gear motif */}
      <g>
        <circle cx="178" cy="60" r="14" fill="none" stroke="#ffffff" strokeOpacity="0.2" strokeWidth="2" />
        <circle cx="178" cy="60" r="8" fill="none" stroke="#ffffff" strokeOpacity="0.15" strokeWidth="1.5" />
        <path d="M178 48 l2 8 l-4 0 Z" fill="#f59a3b" opacity="0.6" />
        <path d="M178 72 l-2 -8 l4 0 Z" fill="#ffffff" opacity="0.3" />
        <path d="M166 60 l8 -2 l0 4 Z" fill="#ffffff" opacity="0.3" />
        <path d="M190 60 l-8 2 l0 -4 Z" fill="#ffffff" opacity="0.3" />
        <circle cx="178" cy="60" r="2" fill="#f59a3b" opacity="0.8" />
      </g>

      {/* Road */}
      <path d="M -10 122 L 250 118 L 250 128 L -10 132 Z" fill="#12203a" opacity="0.85" />
      <line x1="12" y1="125" x2="30" y2="124.4" stroke="#f59a3b" strokeOpacity="0.5" strokeWidth="2" strokeLinecap="round" />
      <line x1="76" y1="123.5" x2="94" y2="122.9" stroke="#f59a3b" strokeOpacity="0.5" strokeWidth="2" strokeLinecap="round" />
      <line x1="140" y1="122" x2="158" y2="121.4" stroke="#f59a3b" strokeOpacity="0.5" strokeWidth="2" strokeLinecap="round" />
      <line x1="204" y1="120.5" x2="222" y2="119.9" stroke="#f59a3b" strokeOpacity="0.5" strokeWidth="2" strokeLinecap="round" />

      {/* Car */}
      <g>
        <rect x="30" y="86" width="72" height="22" rx="8" fill="#f59a3b" opacity="0.95" />
        <path d="M 46 86 L 56 70 L 74 70 L 84 86 Z" fill="#ffffff" opacity="0.9" />
        <path d="M 58 70 L 60 82 L 74 82 L 76 70 Z" fill="#1e3a5f" opacity="0.85" />
        <line x1="71" y1="70" x2="71" y2="82" stroke="#1e3a5f" strokeWidth="2" opacity="0.5" />
        <circle cx="46" cy="108" r="9" fill="#162c49" />
        <circle cx="46" cy="108" r="4" fill="#f59a3b" />
        <circle cx="88" cy="108" r="9" fill="#162c49" />
        <circle cx="88" cy="108" r="4" fill="#f59a3b" />
        <circle cx="98" cy="90" r="2.2" fill="#ffffff" opacity="0.9" />
        <circle cx="34" cy="94" r="2" fill="#ffd9a0" opacity="0.9" />
      </g>
    </svg>
  );
}
