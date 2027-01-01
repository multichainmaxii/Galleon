"use client";
/** Price candles in plain SVG, drawn in real pixels so every edge is sharp. Rising candles are hollow and falling ones solid, so colour is never the only clue. */
import { memo, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { Candle } from "@/lib/types";
import { usd } from "./format";

/* Made once: building a formatter for every row of the table is slow on phones. */
const CLOCK = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" }), DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }), BOTH = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const full = (t: number) => BOTH.format(t * 1000);
const RIGHT = 80, TOP = 16, BOTTOM = 24, THIN = 5.2;

/** Joins neighbours until the candles are wide enough to read. */
function group(candles: Candle[], most: number): Candle[] {
  const size = Math.ceil(candles.length / most), out: Candle[] = [];
  for (let end = candles.length; end > 0; end -= size) {
    const part = candles.slice(Math.max(0, end - size), end);
    out.unshift({ t: part[0].t, o: part[0].o, c: part[part.length - 1].c, h: Math.max(...part.map((p) => p.h)), l: Math.min(...part.map((p) => p.l)) });
  }
  return out;
}
/** Round prices for the axis: 1, 1.5, 2, 3 and so on when the price has multiplied, even steps when it has not. */
function rounds(min: number, max: number): number[] {
  const out: number[] = [];
  if (max / min > 2.2) for (let ten = 10 ** Math.floor(Math.log10(min)); ten <= max; ten *= 10) out.push(...[1, 1.5, 2, 3, 4, 6, 8].map((n) => n * ten));
  else {
    const rough = (max - min) / 4, ten = 10 ** Math.floor(Math.log10(rough)), step = ([1, 2, 5].find((n) => n * ten >= rough) ?? 10) * ten;
    for (let n = Math.ceil(min / step); n * step <= max; n++) out.push(n * step);
  }
  return out.filter((p) => p >= min && p <= max);
}

type View = { list: Candle[]; step: number; wide: number; x: (i: number) => number; y: (p: number) => number; ticks: number[]; /** Wicks above this price are cut off and labelled. */ roof: number };
/** One path for the risers and one for the fallers, so a chart of any length is four elements. Reading along it never redraws them. */
const Candles = memo(function Candles({ view, w }: { view: View; w: number }) {
  const { list, x, y, wide, roof } = view, half = (wide - 1) / 2, d = { up: "", upWick: "", down: "", downWick: "" }, cut: Candle[] = [];
  list.forEach((c, i) => {
    const up = c.c >= c.o, X = x(i), top = Math.round(y(Math.max(c.o, c.c))) + 0.5, foot = Math.max(top + 1, Math.round(y(Math.min(c.o, c.c))) + 0.5);
    if (c.h > roof) cut.push(c);
    d[up ? "up" : "down"] += `M${X - half} ${top}H${X + half}V${foot}H${X - half}Z`;
    d[up ? "upWick" : "downWick"] += `M${X} ${y(Math.min(c.h, roof)).toFixed(1)}V${top}M${X} ${foot}V${y(c.l).toFixed(1)}`;
  });
  return (
    <>
      <path className="candle-up" d={d.up} /><path className="candle-up" d={d.upWick} /><path className="candle-down" d={d.down} /><path className="candle-down" d={d.downWick} />
      {cut.slice(0, 1).map((c) => { const X = x(list.indexOf(c)), left = X > w * 0.6; return <g key={c.t}><path className="chart-cut" d={`M${X - 4} ${TOP - 5}l4 -4 4 4M${X - 4} ${TOP - 1}l4 -4 4 4`} /><text className="chart-label" x={X + (left ? -9 : 9)} y={TOP - 2} textAnchor={left ? "end" : "start"}>High {usd(c.h)}</text></g>; })}
    </>
  );
});

export function Chart({ candles, hours }: { candles: Candle[]; /** Show clock times rather than dates. */ hours: boolean }) {
  const [at, setAt] = useState<number | null>(null), [{ w, h }, setBox] = useState({ w: 350, h: 190 }), svg = useRef<SVGSVGElement>(null), [open, setOpen] = useState(false);
  useEffect(() => {
    const eye = new ResizeObserver(([e]) => { const { width, height } = e.contentRect; if (width && height) setBox({ w: Math.round(width), h: Math.round(height) }); });
    eye.observe(svg.current!);
    return () => eye.disconnect();
  }, []);
  const view = useMemo<View>(() => {
    const plot = w - RIGHT, list = group(candles, Math.max(8, Math.floor(plot / THIN))), body = Math.max(...list.map((c) => Math.max(c.o, c.c))), most = Math.max(...list.map((c) => c.h));
    // One wild wick would flatten everything else, so past half as high again as any candle it is cut and its price written beside it. Equal distances are equal multiples.
    const roof = most > body * 1.5 ? body * 1.25 : most, low = Math.max(Math.min(...list.map((c) => c.l)), roof * 1e-4), pad = Math.max(0.04 * Math.log(roof / low), 0.01), lo = Math.log(low) - pad, hi = Math.log(roof) + (roof < most ? 0 : pad);
    const step = plot / list.length, wide = Math.max(3, Math.min(13, 2 * Math.floor((step * 0.72 - 1) / 2) + 1)), y = (p: number) => TOP + (1 - (Math.log(Math.max(p, low)) - lo) / (hi - lo)) * (h - TOP - BOTTOM);
    const ticks: number[] = []; for (const p of rounds(Math.exp(lo), Math.exp(hi))) if (!ticks.length || (y(ticks[ticks.length - 1]) - y(p) >= 26 && usd(p) !== usd(ticks[ticks.length - 1]))) ticks.push(p);
    return { list, step, wide, x: (i) => Math.floor(step * (i + 0.5)) + 0.5, y, ticks, roof };
  }, [candles, w, h]);
  const { list, step, x, y, ticks } = view, last = list.length - 1, on = at === null ? null : Math.min(at, last), shown = list[on ?? last], end = w - RIGHT, mark = Math.round(y(shown.c)) + 0.5;
  const when = (t: number) => (hours ? CLOCK : DAY).format(t * 1000);
  const words = (c: Candle) => `${full(c.t)}: opened ${usd(c.o)}, high ${usd(c.h)}, low ${usd(c.l)}, closed ${usd(c.c)}`;
  const point = (e: PointerEvent<SVGSVGElement>) => setAt(Math.max(0, Math.min(last, Math.floor(e.nativeEvent.offsetX / step))));
  const key = (e: KeyboardEvent) => {
    const from = on ?? last, to = e.key === "ArrowLeft" ? from - 1 : e.key === "ArrowRight" ? from + 1 : e.key === "Home" ? 0 : e.key === "End" ? last : null;
    if (to === null) return;
    e.preventDefault();
    setAt(Math.max(0, Math.min(last, to)));
  };
  return (
    <figure className="chart">
      <figcaption>{on === null ? <span className="chart-when">Last candle<br />{full(shown.t)}</span>
        : <span className="chart-read"><span>Open <b>{usd(shown.o)}</b></span><span>High <b>{usd(shown.h)}</b></span><span>Low <b>{usd(shown.l)}</b></span><span>Close <b>{usd(shown.c)}</b></span></span>}</figcaption>
      <svg ref={svg} role="slider" tabIndex={0} aria-label="Price chart. Use the left and right arrow keys to read each candle." aria-valuemin={0} aria-valuemax={last} aria-valuenow={on ?? last} aria-valuetext={words(shown)}
        onPointerMove={point} onPointerDown={point} onPointerLeave={() => setAt(null)} onPointerCancel={() => setAt(null)} onBlur={() => setAt(null)} onKeyDown={key}>
        {ticks.map((p) => { const Y = Math.round(y(p)) + 0.5; return <g key={p}><path className="chart-grid" d={`M0 ${Y}H${end}`} />{Math.abs(Y - mark) > 15 && <text className="chart-label" x={end + 8} y={Y + 4}>{usd(p)}</text>}</g>; })}
        {on !== null ? <text className="chart-label chart-at" x={Math.max(42, Math.min(end - 42, x(on)))} y={h - 6} textAnchor="middle">{full(shown.t)}</text> : [...new Set([0, Math.floor(last / 2), last])].map((i, n) => <text key={i} className="chart-label" x={n === 0 ? 0 : n === 1 ? x(i) : end} y={h - 6} textAnchor={n === 0 ? "start" : n === 1 ? "middle" : "end"}>{when(list[i].t)}</text>)}
        {on !== null && <path className="chart-cross" d={`M${x(on)} ${TOP}V${h - BOTTOM}`} />}
        <Candles view={view} w={w} />
        <g className="chart-last" data-way={on !== null ? "read" : shown.c >= shown.o ? "up" : "down"}><path className="chart-line" d={`M0 ${mark}H${end}`} /><path d={`M${end} ${mark}l6 -10H${w}V${mark + 10}H${end + 6}Z`} /><text x={end + 8} y={mark + 4}>{usd(shown.c)}</text></g>
      </svg>
      <p className="chart-key"><span className="key-up" />Rose<span className="key-down" />Fell</p>
      <details onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary>See the numbers</summary>
        {open && <div className="chart-table" tabIndex={0} role="region" aria-label="Price table">
          <table>
            <thead><tr><th scope="col">From</th><th scope="col">Open</th><th scope="col">High</th><th scope="col">Low</th><th scope="col">Close</th></tr></thead>
            <tbody>{[...list].reverse().map((c) => <tr key={c.t}><th scope="row">{full(c.t)}</th><td>{usd(c.o)}</td><td>{usd(c.h)}</td><td>{usd(c.l)}</td><td>{usd(c.c)}</td></tr>)}</tbody>
          </table>
        </div>}
      </details>
    </figure>
  );
}
