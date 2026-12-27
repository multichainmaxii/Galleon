/** Drawn ornament shared across the site: flourishes, ink doodles, the three metal shields and the bank on its crag. */

const TAU = Math.PI * 2;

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

const pen = { fill: "none", stroke: "currentColor", strokeWidth: 1.3, strokeLinecap: "round", strokeLinejoin: "round", filter: "url(#ink)", "aria-hidden": true } as const;

const rays = Array.from({ length: 30 }, (_, i) => {
  const a = (i / 30) * TAU;
  const long = i % 2 === 0;
  const [rx, ry] = [31, 19];
  const reach = long ? 1.42 : 1.24;
  return `M${(40 + Math.cos(a) * rx).toFixed(1)} ${(30 + Math.sin(a) * ry).toFixed(1)}L${(40 + Math.cos(a) * rx * reach).toFixed(1)} ${(30 + Math.sin(a) * ry * reach).toFixed(1)}`;
}).join("");

/** Pen sketches for the margins of the book. */
export const Doodles = {
  key: (
    <svg className="doodle" viewBox="0 0 70 34" {...pen}>
      <circle cx="13" cy="17" r="10" />
      <circle cx="13" cy="17" r="4.5" />
      <path d="M9 9l-3-4M17 9l3-4M9 25l-3 4M17 25l3 4" />
      <path d="M23 15.5h41M23 18.5h41M64 15.5v3M50 18.5v9h4v-5h3v7h4V18.5" />
    </svg>
  ),
  coins: (
    <svg className="doodle" viewBox="0 0 64 70" {...pen}>
      <ellipse cx="32" cy="12" rx="20" ry="7" />
      <ellipse cx="32" cy="12" rx="13" ry="4" />
      <path d="M12 12v9c0 3.9 9 7 20 7s20-3.1 20-7v-9M12 21v9c0 3.9 9 7 20 7s20-3.1 20-7v-9M12 30v9c0 3.9 9 7 20 7s20-3.1 20-7v-9M12 39v9c0 3.9 9 7 20 7s20-3.1 20-7v-9M12 48v9c0 3.9 9 7 20 7s20-3.1 20-7v-9" />
      <path d="M20 26v5M26 27.5v5M38 27.5v5M44 26v5M22 44v5M30 46v5M40 45.5v5M24 54v5M34 55v5M43 53.5v5" />
    </svg>
  ),
  scales: (
    <svg className="doodle" viewBox="0 0 80 72" {...pen}>
      <path d="M40 10v52M26 64h28M30 68h20M12 18c10-5 46-5 56 0" />
      <circle cx="40" cy="8" r="3" />
      <path d="M12 18L3 40h18zM68 18l-9 22h18z" />
      <path d="M2 40c1 8 19 8 20 0M58 40c1 8 19 8 20 0" />
      <path d="M8 36h8M64 36h8" />
    </svg>
  ),
  eye: (
    <svg className="doodle" viewBox="-6 -2 92 64" {...pen}>
      <path d="M12 30C24 14 56 14 68 30C56 46 24 46 12 30Z" />
      <path d="M16 30c10-10 38-10 48 0" />
      <circle cx="40" cy="30" r="8" />
      <path d="M40 25l1.5 3.5 3.5 1.5-3.5 1.5L40 35l-1.5-3.5-3.5-1.5 3.5-1.5z" fill="currentColor" />
      <path d={rays} />
    </svg>
  ),
  serpent: (
    <svg className="doodle" viewBox="0 0 60 96" aria-hidden="true" filter="url(#ink)" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path id="serpent-body" d="M33 14c-12 2-16 12-4 18s22 10 12 22-28 6-22 20 26 8 22-4" stroke="currentColor" strokeWidth="8" />
      <path d="M33 14c-12 2-16 12-4 18s22 10 12 22-28 6-22 20 26 8 22-4" stroke="var(--paper, #e8dcc0)" strokeWidth="5.4" />
      <path d="M33 14c-12 2-16 12-4 18s22 10 12 22-28 6-22 20 26 8 22-4" stroke="currentColor" strokeWidth="1" strokeDasharray="0.1 5" />
      <path d="M30 9c5-5 13-3 13 3s-8 8-13 4M43 11l7-3M50 8l4-3M50 8l5 1" stroke="currentColor" strokeWidth="1.3" fill="var(--paper, #e8dcc0)" />
      <circle cx="37" cy="10" r="1" fill="currentColor" />
      <path d="M30 2l1 3M38 0v3M45 2l-1 3M24 6l3 2" stroke="currentColor" strokeWidth="1" />
    </svg>
  ),
  potion: (
    <svg className="doodle" viewBox="0 0 56 72" {...pen}>
      <path d="M21 4h14v5H21zM23 9v15L9 46c-5 9 1 20 11 20h16c10 0 16-11 11-20L33 24V9" />
      <path d="M13 44c8-5 14 5 30 0" />
      <circle cx="22" cy="54" r="2.5" />
      <circle cx="31" cy="50" r="1.6" />
      <circle cx="34" cy="58" r="2" />
      <path d="M26 15h4M26 20h4" />
    </svg>
  ),
  star: (
    <svg className="doodle" viewBox="0 0 50 26" {...pen} strokeWidth={1.6}>
      <path d="M3 14c14-3 30-3 44-1M14 4c7 6 15 13 24 19M37 3C30 10 21 17 13 23" />
    </svg>
  ),
  moon: (
    <svg className="doodle" viewBox="0 0 48 48" {...pen}>
      <path d="M30 5a20 20 0 1 0 13 30A17 17 0 0 1 30 5Z" />
      <path d="M38 8l1 3 3 1-3 1-1 3-1-3-3-1 3-1zM44 20l.6 1.8 1.8.600-1.8.600-.6 1.8-.6-1.8-1.8-.6 1.8-.6z" />
    </svg>
  ),
  quill: (
    <svg className="doodle" viewBox="0 0 70 70" {...pen}>
      <path d="M6 64C20 44 34 28 64 6c-2 22-16 36-38 44" />
      <path d="M6 64l8-14M64 6C44 24 30 38 20 52M26 50l-8 2M34 30l-2 9M43 22l-1 10M52 14l-2 10M28 36l8 2M38 27l9 1M48 19l8-1" />
    </svg>
  ),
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

/** The bank on its crag, as a silhouette against the night. */
export function Castle() {
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const GROUND = 372;
  // x, width, top of the walls, height of the spire above them
  const towers: [number, number, number, number][] = [
    [352, 30, 262, 58],
    [398, 40, 214, 86],
    [452, 26, 250, 50],
    [486, 58, 150, 128],
    [560, 22, 206, 60],
    [674, 24, 214, 62],
    [706, 50, 176, 110],
    [768, 28, 236, 66],
    [806, 20, 126, 96],
    [846, 34, 272, 54],
  ];
  const crenels = (x: number, y: number, width: number) => {
    const step = 6;
    let d = `M${x} ${GROUND}V${y}`;
    for (let i = 0; i * step < width; i++) d += i % 2 === 0 ? `h${step}` : `v5h${step}v-5`;
    return `${d}V${GROUND}Z`;
  };
  const windows: [number, number][] = [];
  for (const [x, width, top] of towers) {
    for (let y = top + 16; y < GROUND - 20; y += 22) if (rand() < 0.62) windows.push([x + width * (0.3 + rand() * 0.4), y + rand() * 6]);
  }
  return (
    <svg className="castle" viewBox="150 0 900 460" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <radialGradient id="castle-moon" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#f6e7c0" stopOpacity=".5" />
          <stop offset=".25" stopColor="#c9973f" stopOpacity=".16" />
          <stop offset="1" stopColor="#c9973f" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="castle-far" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1c1712" />
          <stop offset="1" stopColor="#0b0806" />
        </linearGradient>
        <filter id="castle-glow" x="-200%" y="-200%" width="500%" height="500%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
      </defs>
      <circle cx="790" cy="168" r="330" fill="url(#castle-moon)" />
      <circle cx="790" cy="168" r="17" fill="#f3e3ba" fillOpacity=".85" />
      <path d="M0 400l90-70 70 40 110-96 90 66 80-40 120 84 100-70 130 60 110-90 120 76 90-50 90 60v90H0z" fill="url(#castle-far)" />
      <g fill="#070504">
        <path d="M250 460l40-60 34-10 18-34 60-14 30-22h420l40 26 48 8 30 40 50 18 40 48z" />
        {towers.map(([x, width, top, spire]) => (
          <g key={x}>
            <path d={crenels(x, top, width)} />
            <path d={`M${x - 3} ${top + 1}L${x + width / 2} ${top - spire}L${x + width + 3} ${top + 1}Z`} />
            <path d={`M${x + width / 2} ${top - spire}v-14`} stroke="#070504" strokeWidth="1.5" />
          </g>
        ))}
        <path d={crenels(544, 268, 162)} />
        <path d="M580 268l45-78 45 78z" />
        <path d={crenels(380, 300, 110)} />
        <path d={crenels(756, 304, 96)} />
        <path d="M880 372v-40q40-26 80 0v40h-14v-30q-26-16-52 0v30z" />
        <path d={`M956 372V300l10-34 10 34v72z`} />
      </g>
      <g fill="#f6c768">
        <circle cx="625" cy="296" r="9" fillOpacity=".9" />
        <path d="M617 372v-26a8 8 0 0 1 16 0v26z" fillOpacity=".75" />
        {windows.map(([x, y], i) => (
          <rect key={i} x={x - 1.3} y={y} width="2.6" height="6" rx="1.3" fillOpacity={0.55 + (i % 3) * 0.2} />
        ))}
      </g>
      <g fill="#f6c768" filter="url(#castle-glow)" opacity=".8">
        <circle cx="625" cy="296" r="10" />
        {windows.map(([x, y], i) => (
          <rect key={i} x={x - 2} y={y - 1} width="4" height="8" />
        ))}
      </g>
    </svg>
  );
}
