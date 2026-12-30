/** A little drawing of everything on sale, for the cards. The real thing appears in 3D when tried on. */
import type { ReactNode } from "react";
import { GUILD_COLORS } from "@/lib/items";

const INK = "#2a1746";
const f = (fill: string, d: string, w = 2.6) => <path d={d} fill={fill} stroke={INK} strokeWidth={w} />;
const line = (d: string, c = INK, w = 2.6) => <path d={d} fill="none" stroke={c} strokeWidth={w} />;
const dot = (x: number, y: number, r: number, c = INK) => <circle cx={x} cy={y} r={r} fill={c} />;
const spark = (x: number, y: number, r: number, c: string) =>
  <path d={`M${x} ${y - r}q${r * 0.2} ${r * 0.8} ${r} ${r}q${-r * 0.8} ${r * 0.2} ${-r} ${r}q${-r * 0.2} ${-r * 0.8} ${-r} ${-r}q${r * 0.8} ${-r * 0.2} ${r} ${-r}z`} fill={c} stroke={INK} strokeWidth="1.8" />;
/** Thick outlined stroke: ink underneath, colour on top. */
const rope = (d: string, c: string, w: number) => <>{line(d, INK, w + 4.6)}{line(d, c, w)}</>;
const eyes = (ax: number, bx: number, y: number, r = 2.6) => <>{dot(ax, y, r)}{dot(bx, y, r)}{dot(ax + r * 0.35, y - r * 0.4, r * 0.36, "#fff")}{dot(bx + r * 0.35, y - r * 0.4, r * 0.36, "#fff")}</>;

const robe = (main: string, trim: string, more: ReactNode) => <>
  {f(main, "M23 9 10 17 4 37l9 4 4-10-4 25c11 5 27 5 38 0l-4-25 4 10 9-4-6-20-13-8c-4 5-14 5-18 0z")}
  {f(trim, "M23 9c4 5 14 5 18 0l4 3c-3 9-23 9-26 0z")}
  {line("M13.500 52c11 4.500 26 4.500 37 0", trim, 4)}{line("M13 56c11 5 27 5 38 0")}{more}
</>;
const scarf = (a: string, b: string) => <>
  {rope("M38 30c4 7 5 14 3 24", a, 10)}{line("M36 38.500c3 1 6 1 9-.5M37 47c3 1 5.500 1 8.500 0", b, 4)}
  {rope("M12 24c6 13 34 13 40-1C49 11 15 11 12 24z", a, 10)}
  {line("M17 27.500l5-5M28 33.500l2.500-6.500M41 32.500l-1-6.500M50 26l-5-4M20 15.500l3 5M34 13.500l-1 6M46 17l-4 4", b, 4)}
  {line("M37 58v3M41 58.500v3M45 58v3", b, 2.6)}
</>;

const beast: Record<string, (a: string, b: string) => ReactNode> = {
  "guild-cinderfox": (a, b) => <>{f(a, "M17 21l5 6h20l5-6c3 11 0 18-15 25C17 39 14 32 17 21z")}{f(b, "M21 34c4 0 8 2 11 6 3-4 7-6 11-6-1 6-5 9-11 12-6-3-10-6-11-12z", 2)}{eyes(26, 38, 32, 2)}{dot(32, 42, 2.4)}</>,
  "guild-mossbear": (a, b) => <>{f(a, "M19 25a5 5 0 1 1 7-4 18 18 0 0 1 12 0 5 5 0 1 1 7 4c7 14-1 21-13 21S12 39 19 25z")}<ellipse cx="32" cy="38" rx="7" ry="5" fill={b} stroke={INK} strokeWidth="2" />{eyes(25, 39, 31, 2)}{dot(32, 36, 2.2)}</>,
  "guild-moonhare": (a, b) => <>{f(a, "M25 27C19 14 20 9 24 9s6 8 7 16h2c2-8 5-15 9-14s3 7-3 16c9 9 5 20-7 20s-16-11-7-20z")}{line("M25 14c.5 3 1.500 6 3 9M40 15c-1 3-2 5-4 8", b, 2.600)}{eyes(27, 38, 36, 2)}{line("M30 42q2.500 2 5 0", INK, 2)}</>,
  "guild-stormwhale": (a, b) => <>{f(a, "M12 33c0-10 11-13 19-10 7 2 10 6 13 4 2-2 0-6 1-9 3 1 5 3 5 5 2-1 4-1 6 0-1 6-4 8-7 9-2 10-10 15-20 14S12 41 12 33z")}{f(b, "M14 38c7 3 16 4 25 0-4 6-10 8-16 7-5-1-8-3-9-7z", 2)}{dot(21, 32, 2.200)}{line("M24 18c0-5 4-6 6-3M24 18c-1-4-5-4-6-1", b, 2.800)}</>,
};

const ART: Record<string, () => ReactNode> = {
  "wand-bramble": () => <>{rope("M11 55c5-7 1-11 8-17s4-10 12-14 6-9 15-14", "#8a5a3c", 5)}{f("#8fdc5c", "M35 25c8-3 14 0 15 7-8 2-13 0-15-7z")}{line("M24 32l-5-3M20 42l6 3")}{spark(52, 11, 7, "#c8ff9a")}</>,
  "wand-toffee": () => <>{rope("M11 55 46 17", "#e8973b", 7.500)}{line("M16 46l5 5M23 38l5 5M30 30l5 5M37 23l5 5", "#fff0d2", 3)}{rope("M46 17c-6-8 6-14 9-6 2 7-7 8-8 3", "#ffc53d", 4)}</>,
  "wand-tidebell": () => <>{rope("M10 55c14-9 14-26 27-34s20 6 11 10-13-7-6-9", "#4fc3cf", 5)}{f("#eef3ff", "M20 40c0-6 10-6 10 0l2 8H18z")}{dot(25, 51, 2.800)}{line("M25 35v-4")}</>,
  "wand-stormfork": () => <>{rope("M12 55 32 34", "#6a4fd0", 6.500)}{rope("M32 34c-3-9-1-15 5-21M32 34c9 2 16-1 20-8", "#6a4fd0", 4.500)}{f("#d9d2ff", "M37 24c-3-4 1-8 5-7 2-5 10-4 10 1 5 0 6 7 1 8H41c-2 0-3-1-4-2z")}{f("#ffc53d", "M45 26l-5 8h4l-3 8 9-11h-4l3-5z", 2)}</>,
  "wand-emberheart": () => <>{rope("M11 55 35 29", "#4b3448", 8)}{f("#4b3448", "M34 37c-8-9-3-20 5-25-1 5 1 6 3 7l9-6c4 12-3 25-17 24z")}{f("#4dff9a", "M38 32c-4-5 0-8 3-12 1 4 6 6 3 10-1 2-4 4-6 2z", 2)}{line("M19 45l4 3M25 39l3 3", "#4dff9a", 2.400)}</>,
  "wand-firstlight": () => <>{rope("M10 56 33 33", "#d9943a", 6)}<circle cx="42" cy="22" r="13" fill="#ffe27a" stroke={INK} strokeWidth="2.600" /><circle cx="42" cy="22" r="6.500" fill="#fff8df" />{line("M33 13c8 3 16 11 18 18M51 13c-8 3-15 10-18 18M42 9v26", "#a8642a", 2.600)}{spark(56, 7, 5, "#fff0d2")}</>,

  "pet-owl": () => <>{f("#b98052", "M13 14c5 3 8 1 19 1s14 2 19-1c5 24 2 42-19 42S8 38 13 14z")}{f("#ffe6b8", "M22 40c5-6 15-6 20 0 0 9-4 13-10 13s-10-4-10-13z", 2)}<circle cx="23" cy="27" r="8.500" fill="#fff8e6" stroke={INK} strokeWidth="2.400" /><circle cx="41" cy="27" r="8.500" fill="#fff8e6" stroke={INK} strokeWidth="2.400" />{eyes(24.500, 39.500, 27, 4)}{f("#ffb02e", "M29 33h6l-3 6z", 2)}{line("M28 45l2 2 2-2 2 2 2-2", "#b98052", 2)}</>,
  "pet-cat": () => <>{rope("M48 48c10-1 9-12 5-17", "#3f3563", 4.500)}{f("#3f3563", "M14 56c-2-10 0-15 4-19-7-7-6-17-4-27l9 7h11l9-7c3 10 2 20-4 27 5 5 7 11 6 19z")}{f("#ffc53d", "M17 26c4-3 8 0 8 4-4 1-7 0-8-4zM41 26c-4-3-8 0-8 4 4 1 7 0 8-4z", 2)}{dot(22, 28, 1.700)}{dot(36, 28, 1.700)}{f("#ff9db0", "M27 33h5l-2.500 3z", 1.600)}{line("M23 44c4 3 9 3 13 0", "#7a68b8", 2.600)}</>,
  "pet-toad": () => <>{f("#7cc45a", "M9 45c-1-13 5-19 9-22-3-9 9-13 12-5h5c3-8 15-4 12 5 5 4 10 10 8 22-3 11-43 11-46 0z")}<circle cx="23" cy="20" r="4.500" fill="#fff8e6" /><circle cx="42" cy="20" r="4.500" fill="#fff8e6" />{eyes(24, 41, 20.500, 2.800)}{line("M18 32c8 6 20 6 28 0")}{f("#e2557f", "M32 45l-11-6v11zM32 45l11-6v11z", 2.300)}{dot(32, 45, 3.200)}{dot(14, 41, 1.700, "#4f9340")}{dot(51, 40, 1.700, "#4f9340")}</>,
  "pet-clinkling": () => <>{f("#d9943a", "M32 9c17 0 25 12 25 25S48 57 32 57 7 48 7 34 15 9 32 9z")}{[[18, 21], [30, 15], [43, 19], [12, 33], [52, 32]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="7" fill="#ffc53d" stroke={INK} strokeWidth="2.200" />)}{f("#fff0d2", "M18 39c0-10 28-10 28 0 0 8-6 12-14 12s-14-4-14-12z", 2.300)}{eyes(26, 38, 38, 2.600)}{f("#ff9db0", "M30 42h4l-2 3z", 1.600)}</>,
  "pet-dragon": () => <>{f("#2a9d74", "M15 33C3 28 2 18 5 13c5 1 7 4 8 7 3-1 5 0 6 3zM49 33c12-5 13-15 10-20-5 1-7 4-8 7-3-1-5 0-6 3z")}{f("#ff7a59", "M20 22l-4-12c6 0 9 4 11 8h10c2-4 5-8 11-8l-4 12c6 7 4 14-1 17 6 8 2 18-11 18s-17-10-11-18c-5-3-7-10-1-17z")}{f("#ffe08a", "M25 45c4-4 10-4 14 0 1 6-2 10-7 10s-8-4-7-10z", 2)}{eyes(25.500, 38.500, 27, 3)}{line("M27 35c3 2 7 2 10 0")}{f("#4dff9a", "M47 44c5-2 5-6 9-8 2 6 0 11-7 12z", 2)}</>,
  "pet-moonmoth": () => <>{f("#8f6bff", "M30 32C24 12 12 7 5 12c-3 12 6 24 25 22zM34 32c6-20 18-25 25-20 3 12-6 24-25 22z")}{f("#59c8ff", "M30 34C17 34 11 42 15 53c9 2 15-6 15-19zM34 34c13 0 19 8 15 19-9 2-15-6-15-19z")}{f("#fff0b0", "M12 16c5 0 9 3 11 8-6 1-10-2-11-8zM52 16c-5 0-9 3-11 8 6 1 10-2 11-8z", 2)}{dot(21, 45, 3, "#ffc53d")}{dot(43, 45, 3, "#ffc53d")}{rope("M32 25v22", "#fff0d2", 5)}{line("M31 21c-1-6-4-8-7-8M33 21c1-6 4-8 7-8")}</>,

  "robe-plum": () => robe("#7a3f92", "#ffb37e", <>{line("M32 19v36")}{line("M27 28h10M27 37h10M27 46h10", "#ffc53d", 3.800)}</>),
  "robe-tidesilk": () => robe("#26a5a6", "#c9fff0", <>{line("M20 32q4-4 8 0t8 0 8 0M18 42q4-4 9 0t9 0 9 0", "#8ff0e4", 2.800)}</>),
  "robe-aurum": () => robe("#ffc53d", "#fff3c0", <>{line("M22 24c0 9 3 9 3 15s-3 5-3 9M32 22c0 7-3 9 0 15s3 7 0 13M42 24c0 6-3 9-1 14s3 5 1 9", "#e08a1e", 3)}{spark(52, 10, 6, "#fff8df")}</>),
  "hat-crumple": () => <>{f("#6b4bc9", "M14 46c5-12 4-25 14-34 6-5 17-6 23 3-6-1-9 1-9 5 4 7 6 17 9 26z")}{line("M20 33c6 3 9 0 13 3M31 17c3 3 6 3 11 3")}{f("#ffc53d", "M14 42c11 5 25 5 36 0l2 7H12z", 2.300)}{f("#6b4bc9", "M4 49c14-6 42-6 56 0-10 10-46 10-56 0z")}</>,
  "hat-lantern": () => <>{f("#1f8f9a", "M12 46c7-10 7-26 17-33 9-5 18-1 21 5l-9 3c2 9 4 16 6 25z")}{line("M50 18v7")}{f("#ffe27a", "M45 25h10l2 10-4 4h-6l-4-4z")}{dot(50, 32, 3, "#ff9340")}{f("#1f8f9a", "M3 49c13-6 41-6 54 0-10 10-44 10-54 0z")}{line("M13 44c11 4 23 4 34 0", "#8ff0c4", 3.600)}</>,
  "hat-comet": () => <>{f("#3a2f7d", "M12 50 8 25l13 9 11-18 11 18 13-9-4 25c-9 5-31 5-40 0z")}{line("M13 46c10 4 28 4 38 0", "#7cc4ff", 3.600)}{dot(32, 36, 4, "#ffc53d")}{line("M9 17C18 5 40 3 51 11", "#7cc4ff", 3.600)}{spark(53, 13, 8.500, "#ffe27a")}</>,
  "scarf-candy": () => scarf("#ff6f8d", "#fff0d2"),
  "scarf-aurora": () => scarf("#4a3aa8", "#4dff9a"),
};

export function ItemArt({ id, size = 64 }: { id: string; size?: number }) {
  const guild = GUILD_COLORS[id];
  return (
    <svg className="item-art" viewBox="0 0 64 64" width={size} height={size} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {guild ? <>{f(guild[1], "M8 7c16 4 32 4 48 0 3 25-2 41-24 52C10 48 5 32 8 7z")}{beast[id]?.("#fff3d9", guild[0])}{line("M11 11.500c14 3.300 28 3.300 42 0", guild[0], 3.600)}</> : ART[id]?.()}
    </svg>
  );
}
