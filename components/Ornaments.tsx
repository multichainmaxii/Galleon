/** Drawn ornament shared across the site: flourishes, ink doodles, and the three metal shields. */

/** Filters that roughen clean vector lines into pen strokes and deckle the edges of paper. */
export function InkDefs() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
      <defs>
        <filter id="ink" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="2.4" />
        </filter>
        <filter id="deckle" x="-2%" y="-2%" width="104%" height="104%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="9" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="7" />
        </filter>
      </defs>
    </svg>
  );
}

/** A ruled flourish: line, curl, lozenge, curl, line. */
export function Flourish({ className }: { className?: string }) {
  return (
    <svg className={`flourish${className ? ` ${className}` : ""}`} viewBox="0 0 240 24" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
      <path d="M2 12h78M160 12h78" />
      <path d="M80 12c10 0 12-8 20-6 6 1.5 5 9-1 8M160 12c-10 0-12-8-20-6-6 1.5-5 9 1 8" />
      <path d="M120 4l7 8-7 8-7-8z" />
      <circle cx="120" cy="12" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** The ink blot that begins each line of a handwritten list. The larger sketches are drawings in public/art. */
export const Doodles = {
  dot: (
    <svg className="doodle blot" viewBox="0 0 20 20" aria-hidden="true" filter="url(#ink)">
      <circle cx="10" cy="10" r="7" fill="currentColor" />
    </svg>
  ),
};

const SHIELD = "M50 4c14 7 28 9 44 9 0 44-8 78-44 103C14 91 6 57 6 13c16 0 30-2 44-9Z";

/** A heraldic shield in one of the three coin metals, bearing a rate. */
export function Shield({ metal, figure, label }: { metal: "gold" | "silver" | "bronze"; figure: string; label: string }) {
  const id = `shield-${metal}`;
  const stops = {
    gold: ["#5a3a0c", "#8a5f17", "#3d2707"],
    silver: ["#4a4f57", "#7c838d", "#2c3037"],
    bronze: ["#5a2c14", "#8a4a22", "#3a1a0b"],
  }[metal];
  return (
    <figure className={`shield ${metal}`}>
      <svg viewBox="0 0 100 120" aria-hidden="true">
        <defs>
          <linearGradient id={`${id}-field`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={stops[0]} />
            <stop offset=".45" stopColor={stops[1]} />
            <stop offset="1" stopColor={stops[2]} />
          </linearGradient>
          <linearGradient id={`${id}-rim`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff1c2" />
            <stop offset=".45" stopColor="#a87a36" />
            <stop offset=".7" stopColor="#f0cd7c" />
            <stop offset="1" stopColor="#6e4f22" />
          </linearGradient>
          <pattern id={`${id}-quilt`} width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <path d="M0 0H9M0 0V9" stroke="#000" strokeOpacity=".28" strokeWidth="1" />
            <path d="M.8 .800H9M.8 .800V9" stroke="#fff" strokeOpacity=".07" strokeWidth=".6" />
          </pattern>
          <clipPath id={`${id}-clip`}>
            <path d={SHIELD} />
          </clipPath>
        </defs>
        <path d={SHIELD} fill={`url(#${id}-field)`} />
        <path d={SHIELD} fill={`url(#${id}-quilt)`} />
        <ellipse cx="34" cy="20" rx="48" ry="26" fill="#fff" fillOpacity=".09" clipPath={`url(#${id}-clip)`} />
        <path d={SHIELD} fill="none" stroke={`url(#${id}-rim)`} strokeWidth="3.2" />
        <path d={SHIELD} fill="none" stroke="#1a0d05" strokeOpacity=".7" strokeWidth=".7" transform="translate(5.5 6) scale(.89)" />
        <path d={SHIELD} fill="none" stroke={`url(#${id}-rim)`} strokeWidth=".9" transform="translate(6 6.6) scale(.88)" />
      </svg>
      <figcaption>
        <b>{figure}</b>
        <span>{label}</span>
      </figcaption>
    </figure>
  );
}
