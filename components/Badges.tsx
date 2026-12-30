/** Small drawn-in-code figures: a badge for each standing, the goblin's face, and the three verdict stamps. */

const TONES = ["#b79cff", "#58b8ff", "#7af0b0", "#18c46e", "#ffc93c", "#ff6a4a"];
const INK = "#2a1245";

const GLYPHS = [
  // Empty Purse: a purse, open and ready.
  <g key="0">
    <path d="M32 44c0-9 5-14 9-18h18c4 4 9 9 9 18 0 10-8 14-18 14s-18-4-18-14z" fill="#fff3d6" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
    <path d="M39 26c3-3 5-5 5-8h12c0 3 2 5 5 8" fill="#fff3d6" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
    <path d="M39 27h22" stroke="#ffc93c" strokeWidth="4" strokeLinecap="round" />
  </g>,
  // Counter Customer: the desk bell.
  <g key="1">
    <path d="M30 54c0-13 8-22 20-22s20 9 20 22z" fill="#ffc93c" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
    <rect x="26" y="54" width="48" height="7" rx="3.5" fill="#fff3d6" stroke={INK} strokeWidth="3.5" />
    <circle cx="50" cy="28" r="4.5" fill="#fff3d6" stroke={INK} strokeWidth="3.5" />
  </g>,
  // Passbook Holder: a passbook.
  <g key="2">
    <rect x="31" y="26" width="38" height="46" rx="5" fill="#6d3be0" stroke={INK} strokeWidth="3.5" />
    <rect x="37" y="26" width="32" height="46" rx="4" fill="#fff3d6" stroke={INK} strokeWidth="3.5" />
    <path d="M44 40h18M44 49h18M44 58h11" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
  </g>,
  // Strongbox Holder: a strongbox.
  <g key="3">
    <rect x="27" y="36" width="46" height="32" rx="6" fill="#ffc93c" stroke={INK} strokeWidth="3.5" />
    <path d="M30 37c2-8 9-11 20-11s18 3 20 11" fill="#f59e0b" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
    <circle cx="50" cy="51" r="6" fill="#fff3d6" stroke={INK} strokeWidth="3.5" />
    <path d="M50 51v7" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
  </g>,
  // Deep Vault: the vault wheel.
  <g key="4">
    <circle cx="50" cy="49" r="22" fill="#18c46e" stroke={INK} strokeWidth="3.5" />
    <circle cx="50" cy="49" r="11" fill="none" stroke="#fff3d6" strokeWidth="4" />
    <path d="M50 30v38M31 49h38M36.5 35.5l27 27M63.5 35.5l-27 27" stroke="#fff3d6" strokeWidth="3.5" strokeLinecap="round" />
    <circle cx="50" cy="49" r="4.5" fill="#ffc93c" stroke={INK} strokeWidth="3" />
  </g>,
  // Dragon-Guarded: the dragon, awake.
  <g key="5">
    <path d="M34 34l-5-13 12 7M66 34l5-13-12 7" fill="#ffc93c" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
    <path d="M28 48c0-12 9-20 22-20s22 8 22 20c0 9-6 14-12 16-2 5-6 7-10 7s-8-2-10-7c-6-2-12-7-12-16z" fill="#ff8a66" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
    <ellipse cx="41" cy="45" rx="5" ry="6" fill="#fff3d6" stroke={INK} strokeWidth="3" />
    <ellipse cx="59" cy="45" rx="5" ry="6" fill="#fff3d6" stroke={INK} strokeWidth="3" />
    <path d="M41 42v6M59 42v6" stroke={INK} strokeWidth="3" strokeLinecap="round" />
    <circle cx="46" cy="60" r="1.8" fill={INK} />
    <circle cx="54" cy="60" r="1.8" fill={INK} />
  </g>,
];

export function StandingBadge({ index, className, size }: { index: number; className?: string; size?: number }) {
  return (
    <svg className={className ? `badge ${className}` : "badge"} viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <path
        d="M50 4l9.5 7.2 11.9-.9 4.6 11 10.6 5.5-2 11.8L92 50l-7.4 11.4 2 11.8-10.6 5.5-4.6 11-11.9-.900L50 96l-9.5-7.2-11.9.900-4.6-11-10.6-5.5 2-11.800L8 50l7.4-11.4-2-11.8 10.6-5.5 4.6-11 11.9.9z"
        fill={TONES[index] ?? TONES[0]}
        stroke={INK}
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <circle cx="50" cy="50" r="33" fill="rgba(255,255,255,.28)" />
      {GLYPHS[index] ?? GLYPHS[0]}
    </svg>
  );
}

export function GoblinFace({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="60" r="56" fill="#6d3be0" stroke={INK} strokeWidth="4" />
      <path d="M26 66L4 52l24-2zM94 66l22-14-24-2z" fill="#4fd67f" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
      <ellipse cx="60" cy="70" rx="34" ry="30" fill="#4fd67f" stroke={INK} strokeWidth="4" />
      <path d="M35 40h50l-5-27H40z" fill={INK} />
      <rect x="27" y="38" width="66" height="8" rx="4" fill={INK} />
      <rect x="40" y="30" width="40" height="7" fill="#ffc93c" />
      <circle cx="47" cy="64" r="8" fill="#fff" stroke={INK} strokeWidth="3" />
      <circle cx="73" cy="64" r="8" fill="#fff" stroke={INK} strokeWidth="3" />
      <circle cx="48.5" cy="65" r="3.5" fill={INK} />
      <circle cx="74.5" cy="65" r="3.5" fill={INK} />
      <circle cx="73" cy="64" r="11.5" fill="none" stroke="#ffc93c" strokeWidth="3" />
      <path d="M38 53l14 4M82 53l-14 4" stroke={INK} strokeWidth="4" strokeLinecap="round" />
      <path d="M60 68c-4 6-4 12 0 14" fill="none" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
      <path d="M44 86c8 8 24 8 32 0" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" />
      <path d="M66 90v6h6v-8" fill="#fff3d6" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
    </svg>
  );
}

/** A potion bottle whose contents take the given colour. Three shapes, in turn. */
export function Bottle({ shape, colour, className, size }: { shape: number; colour: string; className?: string; size?: number }) {
  const outline = ["M22 6h16v14l12 22c3 6-1 12-8 12H18c-7 0-11-6-8-12l12-22z", "M23 6h14v13c9 4 14 11 14 19 0 9-8 16-21 16S9 47 9 38c0-8 5-15 14-19z", "M21 6h18v10l4 6v26c0 4-3 6-7 6H24c-4 0-7-2-7-6V22l4-6z"][shape % 3];
  const fill = ["M15 40l-3 5c-2 4 1 7 6 7h24c5 0 8-3 6-7l-3-5z", "M12 36c0 9 7 15 18 15s18-6 18-15z", "M20 32v15c0 3 2 4 4 4h12c2 0 4-1 4-4V32z"][shape % 3];
  return (
    <svg className={className ? `bottle ${className}` : "bottle"} viewBox="0 0 60 60" width={size} height={size} aria-hidden="true">
      <path d={outline} fill="rgba(255,255,255,.7)" stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <path d={fill} fill={colour} />
      <rect x="22" y="1" width="16" height="7" rx="2.5" fill="#c9793a" stroke={INK} strokeWidth="3" />
      <path d="M17 34l4-8" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".9" />
    </svg>
  );
}
