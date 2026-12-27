/** A still Galleon: the mark in the nav, the loader, and the stand-in until the 3D scene is ready. */
export function Coin({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 100 100" role="img" aria-label="Galleon">
      <defs>
        <radialGradient id="coin-face" cx="35%" cy="28%" r="85%">
          <stop offset="0" stopColor="#fff6d6" />
          <stop offset=".35" stopColor="#f9d976" />
          <stop offset=".75" stopColor="#c98a22" />
          <stop offset="1" stopColor="#7a4d10" />
        </radialGradient>
        <linearGradient id="coin-rim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffe9a6" />
          <stop offset=".5" stopColor="#a8701c" />
          <stop offset="1" stopColor="#f3c552" />
        </linearGradient>
      </defs>
      <circle cx="50" cy="50" r="49" fill="url(#coin-rim)" />
      <circle cx="50" cy="50" r="44" fill="url(#coin-face)" />
      <circle cx="50" cy="50" r="38.5" fill="none" stroke="#7a4d10" strokeOpacity=".45" strokeWidth=".8" strokeDasharray=".1 2.4" strokeLinecap="round" />
      <text x="48.5" y="68" textAnchor="middle" fontFamily="'Cinzel Variable', Cinzel, Georgia, serif" fontWeight="800" fontSize="50" fill="#5a3708">
        G
      </text>
      <path d="M51 51h18M51 56.5h18" stroke="#5a3708" strokeWidth="2.6" />
    </svg>
  );
}
