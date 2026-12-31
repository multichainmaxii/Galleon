"use client";
/** Price candles in plain SVG. Rising candles are hollow and falling ones solid, so colour is never the only clue. */
import { useMemo, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { Candle } from "@/lib/types";
import { usd } from "./format";

const W = 400, H = 220, LEFT = 6, RIGHT = 76, TOP = 12, BOTTOM = 26, MOST = 44;

/** Joins neighbours until the candles are wide enough to read. */
function group(candles: Candle[]): Candle[] {
  const size = Math.ceil(candles.length / MOST), out: Candle[] = [];
  for (let end = candles.length; end > 0; end -= size) {
    const part = candles.slice(Math.max(0, end - size), end);
    out.unshift({ t: part[0].t, o: part[0].o, c: part[part.length - 1].c, h: Math.max(...part.map((p) => p.h)), l: Math.min(...part.map((p) => p.l)) });
  }
  return out;
}

export function Chart({ candles, hours }: { candles: Candle[]; /** Show clock times rather than dates. */ hours: boolean }) {
  const [at, setAt] = useState<number | null>(null);
  const view = useMemo(() => {
    const list = group(candles), lo = Math.min(...list.map((c) => c.l)), hi = Math.max(...list.map((c) => c.h)), pad = (hi - lo) * 0.06 || hi * 0.05;
    const min = Math.max(0, lo - pad), max = hi + pad, step = (W - LEFT - RIGHT) / list.length;
    return { list, step, x: (i: number) => LEFT + step * (i + 0.5), y: (p: number) => TOP + (1 - (p - min) / (max - min)) * (H - TOP - BOTTOM), ticks: [0.1, 0.5, 0.9].map((k) => min + (max - min) * k) };
  }, [candles]);
  const { list, step, x, y, ticks } = view, last = list.length - 1, on = at === null ? null : Math.min(at, last), shown = list[on ?? last];
  const when = (t: number) => new Date(t * 1000).toLocaleString("en-GB", hours ? { hour: "2-digit", minute: "2-digit" } : { day: "numeric", month: "short" });
  const full = (t: number) => new Date(t * 1000).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const words = (c: Candle) => `${full(c.t)}: opened ${usd(c.o)}, high ${usd(c.h)}, low ${usd(c.l)}, closed ${usd(c.c)}`;
  const point = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setAt(Math.max(0, Math.min(last, Math.floor((((e.clientX - r.left) / r.width) * W - LEFT) / step))));
  };
  const key = (e: KeyboardEvent) => {
    const from = on ?? last, to = e.key === "ArrowLeft" ? from - 1 : e.key === "ArrowRight" ? from + 1 : e.key === "Home" ? 0 : e.key === "End" ? last : null;
    if (to === null) return;
    e.preventDefault();
    setAt(Math.max(0, Math.min(last, to)));
  };
  return (
    <figure className="chart">
      <figcaption><strong>{full(shown.t)}</strong><span>Open {usd(shown.o)}</span><span>High {usd(shown.h)}</span><span>Low {usd(shown.l)}</span><span>Close {usd(shown.c)}</span></figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="slider" tabIndex={0} aria-label="Price chart. Use the left and right arrow keys to read each candle." aria-valuemin={0} aria-valuemax={last} aria-valuenow={on ?? last} aria-valuetext={words(shown)}
        onPointerMove={point} onPointerDown={point} onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)} onKeyDown={key}>
        {ticks.map((p) => <g key={p}><path className="chart-grid" d={`M${LEFT} ${y(p)}H${W - RIGHT}`} /><text className="chart-label" x={W - RIGHT + 6} y={y(p) + 4}>{usd(p)}</text></g>)}
        {[...new Set([0, Math.floor(last / 2), last])].map((i, n) => <text key={i} className="chart-label" x={x(i)} y={H - 7} textAnchor={n === 0 ? "start" : n === 1 ? "middle" : "end"}>{when(list[i].t)}</text>)}
        {on !== null && <path className="chart-cross" d={`M${x(on)} ${TOP}V${H - BOTTOM}`} />}
        {list.map((c, i) => {
          const up = c.c >= c.o, top = y(Math.max(c.o, c.c)), tall = Math.max(2, y(Math.min(c.o, c.c)) - top), w = Math.max(2.5, Math.min(12, step - 2));
          return (
            <g key={c.t} className={up ? "candle-up" : "candle-down"}>
              <path className="candle-glow" d={`M${x(i)} ${top}v${tall}`} />
              <path d={`M${x(i)} ${y(c.h)}V${top}M${x(i)} ${top + tall}V${y(c.l)}`} />
              <rect x={x(i) - w / 2} y={top} width={w} height={tall} rx={Math.min(2, w / 3)} />
            </g>
          );
        })}
        <g className="chart-last" data-way={list[last].c >= list[last].o ? "up" : "down"}><path d={`M${LEFT} ${y(list[last].c)}H${W - RIGHT}`} /><circle cx={x(last)} cy={y(list[last].c)} r="3" /></g>
      </svg>
      <p className="chart-key"><span className="key-up" />Rose<span className="key-down" />Fell</p>
      <details>
        <summary>See the numbers</summary>
        <div className="chart-table" tabIndex={0} role="region" aria-label="Price table">
          <table>
            <thead><tr><th scope="col">From</th><th scope="col">Open</th><th scope="col">High</th><th scope="col">Low</th><th scope="col">Close</th></tr></thead>
            <tbody>{[...list].reverse().map((c) => <tr key={c.t}><th scope="row">{full(c.t)}</th><td>{usd(c.o)}</td><td>{usd(c.h)}</td><td>{usd(c.l)}</td><td>{usd(c.c)}</td></tr>)}</tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
