/** Engraver's lacework, drawn the way a rose engine would: one curve, turned and repeated. */

function ring(radius: number, depth: number, lobes: number, steps = 360): string {
  let d = "";
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const r = radius + depth * Math.cos(lobes * t) + depth * 0.35 * Math.cos(lobes * 2 * t);
    d += `${i ? "L" : "M"}${(r * Math.cos(t)).toFixed(1)} ${(r * Math.sin(t)).toFixed(1)}`;
  }
  return `${d}Z`;
}

const ROSETTE = [
  { radius: 232, depth: 16, lobes: 24, turns: 6, width: 0.5 },
  { radius: 196, depth: 20, lobes: 16, turns: 8, width: 0.45 },
  { radius: 150, depth: 12, lobes: 32, turns: 4, width: 0.4 },
];

export function Rosette({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="-256 -256 512 512" aria-hidden="true" fill="none" stroke="currentColor">
      <defs>
        {ROSETTE.map((r, i) => (
          <path key={i} id={`rose-${i}`} d={ring(r.radius, r.depth, r.lobes)} />
        ))}
      </defs>
      {ROSETTE.map((r, i) =>
        Array.from({ length: r.turns }, (_, k) => (
          <use key={`${i}-${k}`} href={`#rose-${i}`} strokeWidth={r.width} transform={`rotate(${(360 / r.lobes / r.turns) * k})`} />
        )),
      )}
      <circle r="252" strokeWidth=".6" />
      <circle r="126" strokeWidth=".6" />
    </svg>
  );
}

function wave(phase: number, period = 44, height = 22, amplitude = 8): string {
  let d = "";
  for (let i = 0; i <= 22; i++) {
    const x = (i / 22) * period;
    const y = height / 2 + amplitude * Math.sin((i / 22) * Math.PI * 2 + phase);
    d += `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(2)}`;
  }
  return d;
}

/** A woven border band, for ruling off one section from the next. */
export function Band({ id = "band" }: { id?: string }) {
  return (
    <svg className="band" aria-hidden="true" preserveAspectRatio="none">
      <defs>
        <pattern id={id} width="44" height="22" patternUnits="userSpaceOnUse">
          {[0, 1, 2, 3, 4, 5].map((k) => (
            <path key={k} d={wave((k / 6) * Math.PI * 2)} fill="none" stroke="currentColor" strokeWidth=".7" />
          ))}
        </pattern>
      </defs>
      <rect width="100%" height="22" fill={`url(#${id})`} />
      <path d="M0 .5H100000M0 21.5H100000" stroke="currentColor" strokeWidth="1" />
    </svg>
  );
}
