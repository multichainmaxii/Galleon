/** Wands, pets, hats and guild badges as painted studies: real joinery, feathers, scales and old metal under one lantern. */
import { rng } from "@/lib/look";
import { BRASS, DUSK, EMBER, GILT, IRON, Ink, LAMP, d, dot, dye, flip, leaf, limb, lineOf, mix, move, patch, twinkle, wire } from "./ink";

const each = (n: number, draw: (i: number, t: number) => string) => Array.from({ length: n }, (_, i) => draw(i, n > 1 ? i / (n - 1) : 0)).join("");
/** Turned collars of metal around an upright shaft. */
const collar = (k: Ink, y: number, w: number, h: number, c = BRASS, x = 0) => k.path(d`M${x - w} ${y - h}Q${x} ${y - h + 2.4} ${x + w} ${y - h}L${x + w} ${y}Q${x} ${y + 2.6} ${x - w} ${y}Z`, c, 0.9, k.metal(c)) + wire(d`M${x - w * 0.9} ${y - h * 0.62}Q${x} ${y - h * 0.62 + 2} ${x + w * 0.9} ${y - h * 0.62}`, lineOf(c), 0.7, 0.7);
/** Waxed cord bound round a grip. */
const cord = (y0: number, y1: number, w: number, c: string) => { let s = ""; for (let y = y0; y < y1; y += 2.6) s += wire(d`M${-w} ${y + 1.4}Q0 ${y + 2.6} ${w} ${y - 0.6}`, mix(c, DUSK, 0.35), 2.4) + wire(d`M${w * 0.1} ${y + 1.2}L${w * 0.8} ${y - 0.4}`, mix(c, LAMP, 0.45), 1, 0.8); return s; };
/** Long grain and small checks in wood. */
const grain = (seed: string, list: readonly (readonly [number, number, number])[], c: string, n = 14) => { const r = rng(seed); return each(n, () => { const i = Math.floor(r() * (list.length - 1)), a = list[i], b = list[i + 1], q = (r() - 0.5) * 1.3; return patch(leaf(a[0] + q * a[2], a[1], b[0] + q * b[2], b[1], 0.4 + r() * 0.5), r() > 0.45 ? mix(c, DUSK, 0.8) : mix(c, LAMP, 0.5), 0.6); }); };

/** The hand holds the origin; the wand stands up the page, about 190 tall. */
export function wandArt(k: Ink, id: string): string {
  switch (id) {
    case "wand-bramble": {
      const a = [[-2, 46, 6.5], [-5, 20, 5.4], [3, -14, 4.8], [-4, -52, 4.2], [4, -92, 3.3], [-1, -128, 2.4], [6, -164, 1]] as const, b = [[4, 44, 4], [6, 16, 3.4], [-5, -16, 3.4], [5, -54, 3], [-4, -92, 2.4], [5, -122, 1.6], [14, -142, 0.5]] as const, c = "#5a4530";
      const thorn = (x: number, y: number, s: number) => k.path(d`M${x} ${y + 4}Q${x + s * 0.5} ${y + 1} ${x + s} ${y - 6}Q${x + s * 0.3} ${y - 4} ${x} ${y - 4}Z`, "#7a5a3c", 0.7);
      return thorn(3, -24, 9) + thorn(-6, -44, -10) + thorn(6, -76, 9) + thorn(-2, -106, -9) + thorn(3, -120, 7) + k.path(limb(b), mix(c, DUSK, 0.3), 1) + k.path(limb(a), c, 1.1) + grain("bramble", a, c, 26)
        + k.path("M3 -96C12 -116 34 -122 50 -116C44 -98 22 -88 3 -96Z", "#56613a", 0.9) + wire("M5 -97Q26 -104 47 -115M18 -103L22 -114M27 -106L33 -117M16 -102L24 -97M27 -106L35 -104", "#a6a678", 0.8, 0.8) + cord(6, 34, 6.6, "#6a5a42") + k.path(limb([[-3, 38, 7], [-1, 47, 9.5], [-4, 55, 6]]), "#4a3626", 1);
    }
    case "wand-toffee": {
      const c = "#8a5a2c";
      return k.path("M-5.500 -8L-4.400 -156Q0 -164 4.400 -156L5.500 -8Z", c, 1.1, k.metal(c)) + each(17, (i) => { const y = -14 - i * 8.6, w = 5.5 - i * 0.07; return wire(d`M${-w} ${y + 5}C${-w * 0.2} ${y + 6} ${w * 0.3} ${y - 3} ${w} ${y - 5}`, mix(c, DUSK, 0.78), 2.3) + wire(d`M${-w * 0.7} ${y + 2.8}C0 ${y + 3} ${w * 0.4} ${y - 5} ${w} ${y - 7.500}`, "#e0ab64", 1.1, 0.85); })
        + collar(k, -158, 5.4, 6) + k.egg(0, -172, 6.6, 8.6, "#7a4a22", 1) + k.shine(2.4, -176, 1.6, 2.8, 14, 0.8) + collar(k, -5, 7, 7) + k.path("M-6 -6C-9 8 -7 18 -8.500 32Q-6 44 0 45Q6 44 8.500 32C7 18 9 8 6 -6Z", "#5a3a20", 1.1) + [4, 12, 20, 28].map((y) => wire(d`M-7.600 ${y}Q0 ${y + 3} 7.600 ${y}`, "#22150c", 1.3, 0.8) + wire(d`M1 ${y + 3.400}L7 ${y + 2.200}`, "#c08a4e", 0.8, 0.8)).join("") + collar(k, 48, 7.4, 5) + k.egg(0, 53, 6, 5, BRASS, 0.9);
    }
    case "wand-tidebell": {
      const p = [[0, 46, 6], [-2, 10, 5], [1, -40, 4.4], [-2, -96, 3.7], [8, -142, 3.2], [32, -160, 2.7], [52, -142, 2.2], [46, -122, 1.7], [36, -128, 0.9]] as const, c = "#6f8580";
      return k.path(limb(p), c, 1, k.along([[0, "#31413f"], [0.42, "#7f9a92"], [0.55, "#cfdccf"], [0.7, "#5f7a74"], [1, "#24302f"]], -7, 0, 7, 3)) + each(9, (i) => { const y = 0 - i * 14; return wire(d`M-4 ${y}Q0 ${y - 6} 3 ${y - 14}`, "#dfe8da", 0.8, 0.45); }) + wire("M10 -145Q20 -160 34 -159", "#e6efe0", 1.2, 0.7) + each(11, (i) => dot(-2 + (i % 3) * 2, -20 - i * 9, 0.8, "#eef4ea", 0.6))
        + wire("M34 -157V-146", "#b8b4a8", 1.4) + k.path("M22 -118C27 -122 24 -146 34 -146C44 -146 41 -122 46 -118Q34 -112 22 -118Z", "#9a9a98", 1, k.metal("#a3a29c")) + wire("M24 -121Q34 -116 44 -121M27 -132Q34 -129 41 -132", "#3a3b3c", 0.8, 0.8) + k.egg(34, -113, 2.6, 3, "#6a6a68", 0.7)
        + collar(k, 0, 6.4, 5, "#9a9a98") + cord(4, 34, 6.2, "#3a4a52") + collar(k, 40, 6.8, 5, "#9a9a98") + k.egg(0, 47, 6.4, 7, "#5c726c", 0.9);
    }
    case "wand-stormfork": {
      const c = "#33302e", a = [[0, 46, 6], [1, 0, 5.4], [-1, -50, 5], [-1, -80, 5.4]] as const, l = [[-1, -74, 5], [-15, -104, 3.6], [-17, -138, 2.4], [-8, -170, 0.6]] as const, r = [[1, -74, 4.6], [15, -98, 3.4], [22, -128, 2.2], [15, -156, 0.6]] as const;
      return k.glow(2, -134, 46, "#a9b8c8", 0.4) + k.path(limb(r), c, 1) + k.path(limb(l), c, 1) + k.path(limb(a), c, 1.1) + grain("fork", a, "#5a5148", 14) + grain("forkl", l, "#5a5148", 8)
        + [[-6, -128, 15, 9], [8, -132, 14, 9], [1, -140, 13, 9], [-1, -122, 16, 7]].map(([x, y, a1, b1]) => k.egg(x, y, a1, b1, "#59606a", 0)).join("") + [[-4, -132, 8, 4], [9, -137, 7, 4], [2, -145, 7, 3.500]].map(([x, y, a1, b1]) => d`<ellipse cx="${x}" cy="${y}" rx="${a1}" ry="${b1}" fill="#a9b0b4" fill-opacity=".5"/>`).join("")
        + wire("M4 -124L-3 -112L4 -110L-4 -92", "#e8f0f4", 1.8) + wire("M4 -110L10 -103M-3 -112L-9 -106", "#cfdde4", 0.9) + k.glow(0, -108, 20, "#cfe0ea", 0.6)
        + collar(k, -66, 7, 7, "#5a5d61") + collar(k, -4, 6.800, 5, "#5a5d61") + cord(0, 34, 6.500, "#4a3a30") + collar(k, 42, 7, 6, "#5a5d61") + k.egg(0, 48, 6, 6, IRON, 0.9);
    }
    case "wand-emberheart": {
      const c = "#2c2420", a = [[0, 46, 6.6], [-2, 6, 6], [2, -44, 6], [-1, -92, 7], [0, -118, 9]] as const;
      return k.glow(0, -136, 66, EMBER, 0.6) + k.path(limb([[4, -112, 7], [15, -138, 5], [13, -164, 2.8], [4, -184, 0.5]]), mix(c, DUSK, 0.3), 1) + k.path("M-7 -112Q-11 -142 0 -160Q12 -142 8 -112Z", "#1c8a4c", 0, k.lin([[0, "#1f9a56"], [0.55, "#5cf2a0"], [1, "#d9ffe0"]])) + patch("M0 -152Q6 -138 3 -120Q-4 -132 0 -152Z", "#f2ffe6", 0.9)
        + k.path(limb([[-3, -110, 7.5], [-14, -134, 6], [-15, -160, 3], [-6, -178, 0.5]]), c, 1) + k.path(limb([[5, -104, 6], [9, -124, 4.4], [6, -140, 0.8]]), c, 0.9) + k.path(limb(a), c, 1.1)
        + wire("M-1 -110L2 -96L-3 -84L2 -70L-2 -56L1 -44M2 -96L6 -90M-3 -84L-6 -78M2 -70L5 -64", "#0f5a32", 3) + wire("M-1 -110L2 -96L-3 -84L2 -70L-2 -56L1 -44M2 -96L6 -90M-3 -84L-6 -78", "#7dffb4", 1.2) + each(22, (i) => { const y = -106 + i * 6.200; return wire(d`M${(i % 2 ? -5.500 : 1.500)} ${y}h${3 + (i % 3)}`, "#6a5a4e", 0.8, 0.6); })
        + collar(k, 2, 7.600, 6, "#7a5a34") + cord(6, 34, 7, "#3a2a22") + collar(k, 42, 8, 6, "#7a5a34") + k.egg(0, 49, 7, 6.500, "#1f7a4a", 1) + k.shine(2, 47, 1.500, 1.500) + dot(-18, -178, 1.200, "#9dffc6") + dot(16, -190, 1, "#9dffc6") + dot(24, -160, 0.9, "#9dffc6");
    }
    default: {
      const ring = (rx: number, turn: number) => d`<ellipse cx="0" cy="-138" rx="${rx}" ry="27" fill="none" stroke="${lineOf(BRASS)}" stroke-width="3.6" transform="rotate(${turn} 0 -138)"/><ellipse cx="0" cy="-138" rx="${rx}" ry="27" fill="none" stroke="${k.metal(GILT)}" stroke-width="2.4" transform="rotate(${turn} 0 -138)"/>`;
      return k.glow(0, -138, 104, "#f0a040", 0.75) + ring(27, 0) + k.glow(0, -138, 34, "#ffd58a", 1) + dot(0, -138, 11.500, "#ffe2a0") + dot(1, -139, 7, "#fffbe8") + ring(10, 24) + ring(18, -38) + ring(5, 80) + each(24, (i) => { const a = (i / 24) * Math.PI * 2; return wire(d`M${Math.cos(a) * 25.500} ${-138 + Math.sin(a) * 25.500}L${Math.cos(a) * 28.500} ${-138 + Math.sin(a) * 28.500}`, "#4a3218", 0.8); })
        + k.egg(0, -168, 4, 5, GILT, 0.9) + k.path("M-7 -100C-12 -108 -6 -112 0 -112C6 -112 12 -108 7 -100Z", BRASS, 0.9, k.metal(BRASS)) + collar(k, -92, 6, 8) + k.path("M-4 -92L-5 0H5L4 -92Z", "#2a211d", 1, k.metal("#3d302a")) + collar(k, -48, 5.600, 5) + each(7, (i) => wire(d`M-3 ${-84 + i * 5}l6 -3`, GILT, 0.7, 0.8)) + collar(k, 2, 7, 6) + k.path("M-5 2C-8 14 -6 26 -7 38H7C6 26 8 14 5 2Z", "#33261f", 1) + [10, 18, 26].map((y) => wire(d`M-6.500 ${y}Q0 ${y + 2.600} 6.500 ${y}`, GILT, 1)).join("") + collar(k, 44, 7.600, 6) + k.egg(0, 50, 6, 6.500, "#b5632a", 1) + k.shine(2, 48, 1.600, 1.600) + twinkle(4, -142, 17, "#fff6d8", 0.9);
    }
  }
}

/** An animal's eye: wet, deep set, one lantern in it. */
export const beastEye = (x: number, y: number, r: number, iris: string, slit = false) =>
  dot(x, y, r * 1.28, "#0d0b0a") + dot(x, y, r, mix(iris, DUSK, 0.45)) + dot(x + r * 0.12, y + r * 0.22, r * 0.78, iris) + dot(x + r * 0.15, y + r * 0.42, r * 0.46, mix(iris, "#ffe6a8", 0.6), 0.6) + (slit ? d`<ellipse cx="${x}" cy="${y}" rx="${r * 0.2}" ry="${r * 0.86}" fill="#070606"/>` : dot(x, y, r * 0.5, "#070606")) + dot(x + r * 0.36, y - r * 0.38, r * 0.2, "#fff4d8") + wire(d`M${x - r * 1.2} ${y - r * 0.2}Q${x} ${y - r * 1.5} ${x + r * 1.2} ${y - r * 0.3}`, "#0a0807", r * 0.26);
/** Fur or down laid in marks over a body. `lie` says which way it runs. */
function pelt(seed: string, n: number, c: string, where: (u: number, v: number) => readonly [x: number, y: number] | null, lie: (x: number, y: number) => readonly [dx: number, dy: number], len = 8, w = 1.1): string {
  const r = rng(seed); let dark = "", mid = "", light = "";
  for (let i = 0; i < n; i++) { const p = where(r(), r()); if (!p) continue; const [x, y] = p, [a, b] = lie(x, y), l = len * (0.6 + r() * 0.7), m = leaf(x, y, x + a * l, y + b * l, w * (0.7 + r() * 0.6), (r() - 0.5) * 2), t = r() + (x > 0 ? 0.16 : -0.1); if (t < 0.42) dark += m; else if (t < 0.78) mid += m; else light += m; }
  return patch(dark, mix(c, DUSK, 0.72), 0.62) + patch(mid, mix(c, LAMP, 0.16), 0.5) + patch(light, mix(c, LAMP, 0.5), 0.62);
}
const oval = (cx: number, cy: number, rx: number, ry: number) => (u: number, v: number) => { const a = u * Math.PI * 2, q = Math.sqrt(v); return [cx + Math.cos(a) * rx * q, cy + Math.sin(a) * ry * q] as const; };
/** Laid feathers or scales, bottom row first so each overlaps the next. */
const laid = (rows: readonly (readonly [y: number, half: number, n: number])[], w: number, h: number, c: string, pale: string, cx = 0) => rows.map(([y, half, n], row) => each(n, (i, t) => { const x = cx + (t * 2 - 1) * half, bend = (x - cx) * 0.12, tone = mix(c, x > cx ? LAMP : DUSK, x > cx ? 0.14 : 0.3 + (row % 2) * 0.06); return d`<path d="M${x - w} ${y - h * 0.4}Q${x - w * 0.9 + bend} ${y + h * 0.5} ${x + bend} ${y + h * 0.62}Q${x + w * 0.9 + bend} ${y + h * 0.5} ${x + w} ${y - h * 0.4}Z" fill="${tone}" stroke="${mix(c, DUSK, 0.8)}" stroke-width=".7"/>` + wire(d`M${x} ${y - h * 0.2}L${x + bend} ${y + h * 0.42}`, pale, 0.8, 0.5); })).join("");

/** Feet at the origin, about 130 tall. The moth hovers around the origin instead. */
export function petArt(k: Ink, id: string): string {
  switch (id) {
    case "pet-owl": {
      const c = "#7a5c3e", pale = "#c9ae82";
      const disc = (s: number) => k.egg(s * 14, -96, 16.500, 18, "#b89c74", 0) + each(20, (i) => { const a = (i / 20) * Math.PI * 2; return patch(leaf(s * 14 + Math.cos(a) * 9, -96 + Math.sin(a) * 9.500, s * 14 + Math.cos(a) * 17.500, -96 + Math.sin(a) * 19, 1.300), i % 2 ? "#5a432c" : "#d9c39a", 0.7); });
      return each(3, (i) => k.path(leaf(-6 + i * 6, -22, -10 + i * 10, 6, 5), mix(c, DUSK, 0.4), 0.8)) + k.path("M0 -122C24 -122 38 -104 37 -82C44 -56 34 -16 0 -10C-34 -16 -44 -56 -37 -82C-38 -104 -24 -122 0 -122Z", c, 1.2)
        + laid([[-20, 15, 4], [-28, 20, 5], [-36, 23, 6], [-44, 25, 6], [-52, 26, 6], [-60, 26, 6], [-68, 24, 6]].reverse().map(([y, a, n]) => [y, a, n] as const).reverse(), 6, 11, "#a88c62", "#3d2c1c")
        + [-1, 1].map((s) => k.path(d`M${s * 24} -78C${s * 46} -72 ${s * 46} -34 ${s * 30} -8C${s * 22} -20 ${s * 18} -52 ${s * 24} -78Z`, mix(c, DUSK, s < 0 ? 0.3 : 0.05), 1) + each(4, (i) => patch(leaf(s * (27 + i * 2.500), -70 + i * 6, s * (30 - i * 0.500), -14 + i * 0.500, 2.400), i % 2 ? "#3a2a1c" : pale, 0.5)) + each(7, (i) => dot(s * (31 + (i % 2) * 5), -66 + i * 7, 1.500, "#d9c090", 0.7))).join("")
        + pelt("owl", 60, c, oval(0, -106, 34, 14), (x) => [x * 0.03, -0.3], 7) + disc(-1) + disc(1) + beastEye(-13, -96, 8.600, "#c98a2c") + beastEye(14, -96, 8.600, "#d99a34")
        + k.path("M-24 -108Q-10 -106 0 -92Q10 -106 25 -109Q14 -118 2 -106Q-12 -118 -24 -108Z", "#4a3522", 0.8) + k.path("M-4 -92Q1 -96 5 -92Q5 -82 0.500 -76Q-4 -82 -4 -92Z", "#5c5346", 0.9, k.metal("#8a7c66")) + k.path("M-26 -112L-31 -134L-13 -119Z", c, 0.9) + k.path("M26 -112L32 -135L13 -119Z", c, 0.9)
        + [-1, 1].map((s) => [-4.500, 0, 4.500].map((q) => k.path(limb([[s * 12 + q * 0.5, -11, 2], [s * 12 + q, -5, 1.900], [s * 12 + q * 1.300, 0, 0.6]]), "#8a734e", 0.7)).join("")).join("");
    }
    case "pet-cat": {
      const c = "#2b292b", lie = (x: number) => [x * 0.012, 0.9] as const;
      return k.path(limb([[24, -10, 5], [44, -8, 5], [56, -24, 4.600], [50, -48, 4], [58, -64, 2]]), c, 1) + k.path("M0 -88C20 -86 24 -60 28 -40C33 -20 32 -6 26 0H-26C-32 -8 -32 -24 -27 -42C-24 -62 -20 -86 0 -88Z", c, 1.1) + pelt("cat", 150, "#4a4644", oval(0, -42, 27, 40), lie, 9)
        + [-1, 1].map((s) => k.path(limb([[s * 9, -50, 7.500], [s * 9.500, -22, 6], [s * 9.500, -4, 6.500]]), c, 0.9) + k.egg(s * 10.500, -3, 8.500, 4.500, c, 0.9) + wire(d`M${s * 10.500 - 3} -4v4M${s * 10.500 + 2.500} -4v4`, "#0c0b0c", 0.9)).join("") + pelt("catfront", 40, "#4a4644", oval(0, -26, 13, 20), lie, 7)
        + [-1, 1].map((s) => k.path(d`M${s * 9} -112L${s * 27} -139L${s * 29} -104Z`, c, 1) + k.path(d`M${s * 14} -113L${s * 25} -131L${s * 26} -108Z`, "#5a3f3a", 0)).join("") + k.path("M0 -122C20 -122 33 -108 31 -94C31 -80 16 -70 0 -70C-16 -70 -31 -80 -31 -94C-33 -108 -20 -122 0 -122Z", c, 1.1) + pelt("cathead", 110, "#4e4a48", oval(0, -97, 29, 23), (x, y) => [x * 0.03, (y + 92) * 0.03], 6)
        + beastEye(-12.500, -98, 6.800, "#b98a2e", true) + beastEye(12.500, -98, 6.800, "#cf9c38", true) + k.egg(-5.500, -83, 7, 5.500, "#3a3636", 0) + k.egg(5.500, -83, 7, 5.500, "#454040", 0) + k.path("M-3.500 -88H3.500L0 -84Z", "#6a4540", 0.6) + wire("M0 -84V-81Q-4 -77 -8 -80M0 -81Q4 -77 8 -80", "#0c0b0c", 1) + wire("M-9 -84L-38 -90M-9 -82L-38 -80M9 -84L38 -90M9 -82L38 -80M-9 -80L-34 -71M9 -80L34 -71", "#b8ae9a", 0.5, 0.7)
        + k.tube("M-17 -72Q0 -62 17 -72", "#5a2a26", 4) + k.egg(0, -62, 4.500, 5, BRASS, 0.9) + wire("M-3 -61H3", "#2a1c0c", 0.9);
    }
    case "pet-toad": {
      const c = "#6a6a42", r = rng("warts");
      return [-1, 1].map((s) => k.path(d`M${s * 20} -40C${s * 56} -52 ${s * 66} -18 ${s * 46} -4C${s * 40} 2 ${s * 24} 0 ${s * 20} -8Z`, mix(c, DUSK, 0.16), 1) + k.path(limb([[s * 40, -4, 3], [s * 52, -1, 2.600], [s * 62, 0, 1]]), c, 0.8) + k.path(limb([[s * 38, -3, 3], [s * 46, 1, 2.400], [s * 54, 3, 1]]), c, 0.8)).join("")
        + k.path("M0 -84C30 -84 46 -56 42 -30C38 -8 20 -2 0 -2C-20 -2 -38 -8 -42 -30C-46 -56 -30 -84 0 -84Z", c, 1.2) + k.path("M0 -46C22 -46 32 -34 28 -20C22 -8 10 -4 0 -4C-10 -4 -22 -8 -28 -20C-32 -34 -22 -46 0 -46Z", "#a8a078", 0)
        + each(46, () => { const a = r() * 6.280, q = 0.55 + r() * 0.42, x = Math.cos(a) * 40 * q, y = -44 + Math.sin(a) * 38 * q; return y > -20 || Math.abs(x) + (y + 44) * 0.4 < 14 ? "" : dot(x, y, 1.400 + r() * 1.800, mix(c, DUSK, 0.55), 0.8) + dot(x + 0.700, y - 0.700, 0.900 + r() * 0.600, mix(c, LAMP, 0.55), 0.8); }) + wire("M-37 -56Q-18 -40 0 -44Q18 -40 38 -57", "#1d1c12", 2) + wire("M-35 -53Q-18 -37 0 -41Q18 -37 36 -54", "#a8a26c", 0.9, 0.6) + dot(-4, -60, 1.200, "#1d1c12") + dot(5, -60, 1.200, "#1d1c12")
        + [-1, 1].map((s) => k.egg(s * 22, -80, 13.500, 13, c, 1) + beastEye(s * 22.500, -81, 8.500, "#b5822c") + d`<ellipse cx="${s * 22.500}" cy="-81" rx="6" ry="2.300" fill="#070606"/>` + wire(d`M${s * 22.500 - 11} -87Q${s * 22.500} -96 ${s * 22.500 + 11} -87`, mix(c, LAMP, 0.35), 2, 0.8)).join("")
        + [-1, 1].map((s) => k.path(limb([[s * 26, -26, 7], [s * 30, -12, 5.500], [s * 26, -3, 5]]), c, 0.9) + [-6, 0, 6].map((q) => k.path(limb([[s * 26 + q * 0.4, -4, 2], [s * 26 + q, 1, 2.200]]), c, 0.6)).join("")).join("")
        + k.path("M0 -34L-18 -43Q-22 -34 -18 -24Z", "#5a2a26", 0.9) + k.path("M0 -34L18 -43Q22 -34 18 -24Z", "#5a2a26", 0.9) + wire("M-15 -38L-4 -34M-15 -30L-4 -33M15 -38L4 -34M15 -30L4 -33", "#2a100e", 1) + k.egg(0, -33.500, 4, 5, "#6d342e", 0.9);
    }
    case "pet-clinkling": {
      const plate = (x: number, y: number, q: number, t: number) => k.path(d`M${x - q} ${y}A${q} ${q} 0 1 1 ${x + q} ${y}A${q} ${q} 0 1 1 ${x - q} ${y}Z`, BRASS, 1, k.metal(mix(BRASS, DUSK, t))) + d`<circle cx="${x}" cy="${y}" r="${q * 0.7}" fill="none" stroke="#3a2813" stroke-width=".9"/>` + wire(d`M${x} ${y - q * 0.36}V${y + q * 0.36}M${x - q * 0.36} ${y}H${x + q * 0.36}`, "#3a2813", 1.200) + wire(d`M${x + q * 0.2} ${y - q * 0.92}A${q} ${q} 0 0 1 ${x + q * 0.92} ${y - q * 0.2}`, "#ffe2a4", 1.100, 0.9);
      const coins = [[-34, -22], [36, -24], [-40, -40], [42, -42], [-38, -60], [40, -62], [-28, -78], [31, -80], [-13, -90], [15, -91], [0, -97]] as const;
      return k.path(limb([[30, -12, 7], [50, -8, 5], [64, -14, 2]]), "#7a5a44", 1) + coins.map(([x, y], i) => plate(x, y, 13.500, x < 0 ? 0.35 : 0.05 + (i % 3) * 0.06)).join("") + k.path("M0 -84C24 -84 33 -58 31 -32C30 -10 16 -3 0 -3C-16 -3 -30 -10 -31 -32C-33 -58 -24 -84 0 -84Z", "#8a6a50", 1) + pelt("clink", 130, "#9a7a5c", oval(0, -42, 29, 38), (x) => [x * 0.012, 0.9], 7) + k.egg(0, -26, 18, 19, "#b89a78", 0) + pelt("clinkb", 50, "#c0a484", oval(0, -26, 17, 18), () => [0, 0.9], 6)
        + [-1, 1].map((s) => k.path(d`M${s * 14} -76Q${s * 24} -96 ${s * 32} -84Q${s * 32} -72 ${s * 20} -68Z`, "#7a5a44", 0.9) + k.path(d`M${s * 19} -76Q${s * 25} -87 ${s * 29} -82Q${s * 28} -75 ${s * 21} -72Z`, "#a8746a", 0)).join("") + beastEye(-11.500, -61, 5.400, "#4a2f1c") + beastEye(12, -61, 5.400, "#5a3a22") + k.path("M0 -60C8 -58 10 -48 6 -44Q0 -40 -6 -44C-10 -48 -8 -58 0 -60Z", "#a88668", 0.6) + k.egg(0, -46, 4.500, 3.500, "#7a4640", 0.7) + wire("M0 -42V-39Q-4 -36 -7 -38M0 -39Q4 -36 7 -38", "#2a1712", 0.9) + wire("M-6 -46L-24 -48M-6 -44L-23 -41M6 -46L24 -48M6 -44L23 -41", "#d9c6a4", 0.5, 0.8)
        + [-1, 1].map((s) => k.path(limb([[s * 24, -36, 5], [s * 18, -26, 4.500], [s * 9, -26, 3.500]]), "#7a5a44", 0.9) + k.egg(s * 14, -4, 10, 5, "#7a5a44", 0.9) + wire(d`M${s * 14 - 4} -3v4M${s * 14} -3v4M${s * 14 + 4} -3v4`, "#d9c6a4", 0.9)).join("") + plate(0, -23, 8.500, 0) + twinkle(47, -68, 7, "#ffedc0", 0.9);
    }
    case "pet-dragon": {
      const c = "#6a3a2a", belly = "#a8855a", wing = (s: number) => k.path(d`M${s * 18} -58C${s * 30} -92 ${s * 50} -112 ${s * 82} -112C${s * 74} -100 ${s * 76} -92 ${s * 82} -82C${s * 68} -82 ${s * 64} -74 ${s * 66} -62C${s * 52} -66 ${s * 46} -58 ${s * 46} -46C${s * 36} -52 ${s * 28} -50 ${s * 22} -42Z`, "#4a2824", 1, k.along([[0, "#241412"], [0.5, "#5a302a"], [1, s > 0 ? "#a86038" : "#3a211e"]], s * 18, -40, s * 80, -100)) + wire(d`M${s * 20} -56L${s * 80} -111M${s * 22} -54L${s * 80} -83M${s * 23} -50L${s * 65} -63M${s * 23} -48L${s * 46} -48`, "#1c0f0d", 2) + wire(d`M${s * 21} -57L${s * 80} -112`, "#b57850", 0.9, 0.7);
      return wing(-1) + wing(1) + k.path(limb([[20, -14, 9], [44, -6, 7], [58, -18, 5], [54, -36, 3], [62, -46, 0.8]]), c, 1) + k.path("M56 -40L68 -58L70 -40Z", "#3d211b", 0.8) + k.path("M0 -72C22 -70 32 -44 29 -20C27 -6 16 -2 0 -2C-16 -2 -27 -6 -29 -20C-32 -44 -22 -70 0 -72Z", c, 1.1)
        + laid([[-60, 15, 6], [-52, 21, 8], [-44, 24, 9], [-36, 26, 9], [-28, 27, 10], [-20, 27, 10]], 3.200, 6, c, "#c08a5e") + each(8, (i) => { const y = -58 + i * 6.600, w = 9 + Math.sin(i / 2.600) * 5; return k.path(d`M${-w} ${y}Q0 ${y - 3} ${w} ${y}L${w * 0.94} ${y + 6}Q0 ${y + 9} ${-w * 0.94} ${y + 6}Z`, belly, 0.8); })
        + [-1, 1].map((s) => k.path(d`M${s * 16} -20C${s * 34} -26 ${s * 38} -8 ${s * 28} -2H${s * 12}Z`, c, 0.9) + [0, 5, 10].map((q) => k.path(d`M${s * (14 + q)} -4l${s * 2} 6l${s * 2} -6Z`, "#cdbb95", 0.6)).join("")).join("")
        + [-1, 1].map((s) => k.path(limb([[s * 15, -114, 4.500], [s * 25, -128, 3], [s * 24, -146, 0.6]]), "#8a7452", 0.9) + each(4, (i) => wire(d`M${s * (17 + i * 2.300)} ${-118 - i * 5}l${s * 5} 2`, "#3a2c1c", 0.8)) + k.path(d`M${s * 25} -104L${s * 44} -112L${s * 39} -100L${s * 46} -94L${s * 27} -90Z`, "#4a2824", 0.8)).join("")
        + k.path("M0 -124C20 -124 31 -112 29 -98C28 -88 20 -84 17 -76C13 -66 -13 -66 -17 -76C-20 -84 -28 -88 -29 -98C-31 -112 -20 -124 0 -124Z", c, 1.1) + laid([[-119, 9, 4], [-113, 13, 5]], 3.300, 6, c, "#c08a5e") + [-1, 1].map((s) => k.path(d`M${s * 6} -103Q${s * 16} -112 ${s * 25} -106L${s * 22} -101Z`, "#3d211b", 0)).join("") + beastEye(-15, -98, 6.500, "#b98a2e", true) + beastEye(15, -98, 6.500, "#d6a03a", true)
        + dot(-5, -80, 1.600, "#1a0c09") + dot(5, -80, 1.600, "#1a0c09") + wire("M-15 -75Q0 -66 16 -76", "#1a0c09", 1.400) + each(5, (i) => patch(d`M${-9 + i * 4.500} -72.500l1.200 3.200l1.200 -3Z`, "#e0d2ae")) + k.glow(26, -74, 26, EMBER, 0.7) + k.path("M15 -74C24 -86 30 -78 40 -88C40 -72 30 -64 15 -74Z", "#1f9a56", 0, k.lin([[0, "#e6ffe0"], [0.4, "#5cf2a0"], [1, "#17804a"]], 1, 0));
    }
    default: {
      const wing = k.path("M4 -14C14 -52 48 -80 84 -78C92 -56 82 -28 62 -10C42 0 20 0 4 -4Z", "#8a8878", 1.1, k.along([[0, "#4a4a48"], [0.4, "#8f8d7c"], [0.75, "#cfc6a4"], [1, "#6a6a66"]], 6, -4, 82, -70)) + k.path("M4 -2C26 0 50 4 54 20C54 38 40 46 34 70C30 78 25 76 25 68C24 46 12 28 4 8Z", "#7a7868", 1.1, k.along([[0, "#4a4a48"], [0.5, "#9a967e"], [1, "#5a6468"]], 6, 0, 46, 60))
        + wire("M5 -10Q40 -44 83 -77M6 -8Q46 -32 87 -54M6 -7Q42 -16 74 -21M36 -40Q46 -28 44 -5M60 -60Q72 -44 66 -14M6 4Q32 10 52 18M7 8Q30 24 42 46M8 10Q20 34 27 72", "#33302a", 1) + wire("M80 -77Q86 -52 60 -13M53 22Q50 38 36 60", "#2f3a42", 4, 0.5) + wire("M76 -74Q80 -52 56 -15", "#d9d0ac", 1, 0.7)
        + dot(57, -46, 9.500, "#26221e") + dot(57, -46, 7.200, "#b98f4a") + dot(57, -46, 4.600, "#1a1614") + patch("M57 -50.600A4.600 4.600 0 0 1 57 -41.400A6.500 6.500 0 0 0 57 -50.600Z", "#f2e6bc") + dot(34, 26, 5.500, "#26221e") + dot(34, 26, 3.800, "#a88448") + dot(34, 26, 1.900, "#1a1614") + pelt("moth", 60, "#a8a48c", (u, v) => [10 + u * 60, -10 - u * 50 * (0.4 + v * 0.6)], () => [0.7, -0.5], 5, 0.6);
      return k.glow(0, -10, 100, "#c9cdb8", 0.42) + wing + flip(wing) + [-1, 1].map((s) => wire(d`M${s * 3} -36Q${s * 10} -56 ${s * 26} -60`, "#c9b98c", 1.200) + each(9, (i) => wire(d`M${s * (5 + i * 2.300)} ${-42 - i * 2.100}l${s * 1.500} -6M${s * (5 + i * 2.300)} ${-42 - i * 2.100}l${s * 5} 1`, "#c9b98c", 0.700))).join("")
        + k.path(limb([[0, -10, 7], [0, 14, 6.500], [0, 40, 1.500]]), "#a89a78", 1) + each(6, (i) => wire(d`M${-6 + i * 0.600} ${6 + i * 5.500}Q0 ${9 + i * 5.500} ${6 - i * 0.600} ${6 + i * 5.500}`, "#3f3626", 1.100)) + k.egg(0, -16, 11, 12, "#cfc09a", 0.9) + pelt("mothfur", 70, "#cfc09a", oval(0, -14, 11, 12), (x) => [x * 0.05, 0.7], 6) + k.egg(0, -31, 8, 7.500, "#b8a680", 0.9) + beastEye(-4.500, -32, 3, "#2a2018") + beastEye(4.500, -32, 3, "#3a2c1e");
    }
  }
}

/** The brim sits on the origin; `r` is the head's half width there. */
export function hatArt(k: Ink, id: string, r: number): string {
  const s = r / 36;
  if (id === "hat-comet") {
    const c = GILT, spike = (x: number, h: number, w: number) => k.path(d`M${x - w} -10L${x - w * 0.36} ${-h * 0.62}L${x} ${-h}L${x + w * 0.36} ${-h * 0.62}L${x + w} -10Z`, c, 0.9, k.metal(mix(BRASS, DUSK, x < 0 ? 0.25 : 0))) + wire(d`M${x} -12V${-h * 0.8}`, "#ffe6b0", 0.8, 0.5) + k.egg(x, -h - 1.500, 2.500, 2.800, c, 0.7);
    return move(0, 0, k.path("M-34 -8C-33 -32 -18 -42 1 -42C20 -42 33 -30 34 -8Z", "#2b3040", 1) + wire("M-20 -34Q-24 -20 -24 -8M-2 -42V-8M20 -34Q24 -20 24 -8", "#0f1219", 1.500) + wire("M8 -40Q12 -24 11 -8", "#6a7286", 1, 0.5) + spike(-30, 32, 6) + spike(30, 34, 6) + spike(-17, 38, 6.500) + spike(17, 40, 6.500) + spike(0, 54, 8)
      + k.path("M-38 -14Q0 2 38 -14L37 0Q0 17 -37 0Z", c, 1.1, k.metal(c)) + wire("M-36 -11Q0 5 36 -11M-35 -2Q0 14 35 -2", "#4a3218", 0.9) + each(9, (i, t) => { const x = -30 + t * 60, y = 4.500 - (x / 36) ** 2 * 11; return dot(x, y, 1.700, "#4a3218") + dot(x + 0.500, y - 0.500, 1, "#ffe9b8"); }) + k.egg(0, 4.500, 5, 6, "#8a4a22", 0.9) + k.shine(1.500, 2.500, 1.500, 2)
      + `<path d="M-52 -22C-30 18 34 14 58 -36" fill="none" stroke="${k.along([[0, "#e8a050", 0], [0.6, "#ffcf88", 0.5], [1, "#fff6dc", 1]], -52, 0, 58, -20)}" stroke-width="2.400" stroke-linecap="round"/>` + k.glow(58, -37, 26, "#ffcf88", 0.9) + dot(58, -37, 3.200, "#fff8e4") + twinkle(58, -37, 11, "#fff2cc", 0.9), s);
  }
  const lamp = id === "hat-lantern", c = lamp ? "#2f3f3d" : "#4a3a34", band = lamp ? "#6a4a2a" : "#2a1d18";
  const cone = lamp ? "M-31 -2C-28 -34 -24 -62 -10 -84C2 -102 26 -108 46 -94C54 -88 57 -82 58 -76C48 -84 38 -84 30 -74C24 -62 28 -26 31 -2Q0 14 -31 -2Z" : "M-31 -2C-28 -26 -27 -42 -22 -52C-26 -58 -20 -66 -14 -70C-12 -88 0 -102 16 -108C30 -112 40 -104 44 -94C36 -98 28 -94 24 -84C30 -78 24 -70 20 -66C27 -46 29 -22 31 -2Q0 14 -31 -2Z";
  const creases = lamp ? [[-20, -36, 14, -44, 3.500], [-14, -58, 18, -66, 3], [-4, -78, 24, -84, 3]] : [[-24, -50, 18, -56, 4], [-20, -62, 14, -68, 3.500], [-10, -82, 16, -92, 3], [-26, -26, 4, -34, 3]];
  return move(0, 0, k.path(d`M-58 ${lamp ? 0 : -6}C-44 -14 40 -16 57 ${lamp ? -4 : -9}C62 4 34 17 0 17C-32 17 -64 10 -58 ${lamp ? 0 : -6}Z`, c, 1.2) + patch("M-56 2C-40 14 38 16 57 -2C60 6 34 17 0 17C-32 17 -60 11 -56 2Z", DUSK, 0.6) + wire(d`M-56 ${lamp ? -1 : -7}C-42 -14 40 -16 56 ${lamp ? -5 : -10}`, mix(c, LAMP, 0.4), 1, 0.7)
    + k.path(cone, c, 1.2) + creases.map(([a, b, e, f, w]) => patch(leaf(a, b, e, f, w, 6), DUSK, 0.55) + patch(leaf(a + 4, b + 4, e + 2, f + 4, w * 0.5, 6), mix(c, LAMP, 0.5), 0.35)).join("") + pelt(id, 70, mix(c, LAMP, 0.1), (u, v) => [-22 + u * 44, -8 - v * 52], () => [0.5, 0.4], 3, 0.4)
    + k.path("M-31.500 -4Q0 13 31.500 -4L30 -17Q0 0 -30 -17Z", band, 0.9) + wire("M-30 -14Q0 2 30 -14M-31 -7Q0 9 31 -7", mix(band, LAMP, 0.45), 0.7, 0.6) + d`<rect x="5" y="-10" width="13" height="13" rx="1.500" fill="none" stroke="${lineOf(BRASS)}" stroke-width="4.200" transform="rotate(-8 11 -4)"/><rect x="5" y="-10" width="13" height="13" rx="1.500" fill="none" stroke="${k.metal(GILT)}" stroke-width="2.600" transform="rotate(-8 11 -4)"/>`
    + (lamp
      ? wire("M57 -78V-66", BRASS, 1.500) + k.glow(57, -52, 46, "#f0a040", 0.85) + patch("M50 -62H64L62 -44H52Z", "#ffc066") + d`<ellipse cx="57" cy="-52" rx="3.200" ry="6" fill="#fff6d8"/>` + wire("M50 -62L52 -44H62L64 -62M57 -62V-44", "#1a1512", 1.500) + k.path("M48 -62L57 -70L66 -62Z", BRASS, 0.8, k.metal(BRASS)) + k.path("M51 -44H63L61 -40H53Z", BRASS, 0.8, k.metal(BRASS))
      : k.path("M-21 -46L-8 -49L-5 -36L-18 -33Z", "#6a5240", 0.7) + wire("M-22 -43L-19 -44M-21 -38L-18 -39M-17 -50L-16 -46M-11 -51L-10 -47M-7 -45L-4 -46M-6 -40L-3 -41M-16 -36L-15 -31M-10 -37L-9 -33", "#c9b48c", 0.9) + k.path(leaf(16, -4, 52, -40, 6, -6), "#5a5238", 0.8) + wire("M18 -5Q38 -14 51 -39M28 -13L30 -22M34 -18L37 -28M32 -14L42 -17", "#b5a878", 0.7, 0.8)), s);
}

/** Guild colours as enamel and dyed ribbon. */
export const heraldic = (one: string, two: string) => [dye(one, "herald"), dye(two, "herald")] as const;
/** The four beasts, cut like heraldry on a seal. Centred, about 60 tall. */
export function beastArt(id: string, ink: string, cut: string): string {
  const l = (p: string, w = 1.500) => wire(p, cut, w);
  switch (id) {
    case "guild-cinderfox": return patch("M-20 -30L-8 -17Q0 -20 8 -17L20 -30L23 -4Q18 14 0 30Q-18 14 -23 -4Z", ink) + l("M-17 -23L-13 -10M17 -23L13 -10M-21 -2Q-9 0 -4 13L0 27L4 13Q9 0 21 -2M-15 5L-8 9M-12 11L-6 14M15 5L8 9M12 11L6 14M0 -16V-4M-5 -14L-3 -5M5 -14L3 -5") + patch("M-13 -4L-5 0L-11 2ZM13 -4L5 0L11 2ZM-4 20H4L0 26Z", cut);
    case "guild-mossbear": return patch("M-23 -18A8 8 0 0 1 -10 -22Q0 -27 10 -22A8 8 0 0 1 23 -18Q24 -12 20 -8Q26 8 16 20Q8 29 0 29Q-8 29 -16 20Q-26 8 -20 -8Q-24 -12 -23 -18Z", ink) + l("M-11 6Q0 -4 11 6Q12 20 0 23Q-12 20 -11 6M0 14V19M-6 19Q0 24 6 19M-18 -2L-13 1M-19 5L-14 7M-17 12L-12 13M18 -2L13 1M19 5L14 7M17 12L12 13M-4 -20L-2 -10M4 -20L2 -10M0 -21V-8") + patch("M-12 -5L-5 -2L-11 0ZM12 -5L5 -2L11 0ZM-5 7Q0 4 5 7L0 13Z", cut);
    case "guild-moonhare": return patch("M-4 -2C-16 -14 -20 -34 -13 -36C-6 -36 -3 -18 0 -8C3 -18 6 -36 13 -36C20 -34 16 -14 4 -2ZM0 -8C14 -8 18 6 14 17Q8 29 0 29Q-8 29 -14 17C-18 6 -14 -8 0 -8Z", ink) + l("M-13 -31Q-11 -18 -5 -8M13 -31Q11 -18 5 -8M0 16V20M-5 20Q0 25 5 20M-4 17L-17 14M-4 19L-17 20M4 17L17 14M4 19L17 20M-9 -2L-6 3M9 -2L6 3") + patch("M-11 6A3.500 3.500 0 0 1 -4 7ZM11 6A3.500 3.500 0 0 0 4 7ZM-3 13H3L0 17Z", cut);
    default: return patch("M-28 4C-28 -16 -6 -20 6 -10C14 -4 20 -6 19 -16C15 -18 13 -24 14 -28C20 -28 23 -24 24 -20C27 -24 31 -24 34 -22C34 -15 30 -12 25 -11C26 8 10 24 -8 24C-22 24 -28 14 -28 4Z", ink) + l("M-27 7Q-8 14 12 4M-24 12Q-8 18 8 11M-19 17Q-8 21 3 17M-6 13Q-4 24 6 26M-14 -16Q-15 -27 -23 -26M-14 -16Q-12 -27 -4 -26M16 -2Q22 -5 22 -10") + patch("M-20 -1A3 3 0 1 1 -14 -1A3 3 0 1 1 -20 -1Z", cut);
  }
}
/** Guild badge, 60 wide, centred: an enamelled brass seal. */
export function badgeArt(k: Ink, id: string, [one, two]: readonly [string, string]): string {
  const [a, b] = heraldic(one, two);
  return dot(0, 0, 31, lineOf(BRASS)) + d`<circle r="29.500" fill="${k.metal(BRASS)}"/>` + each(28, (i) => { const t = (i / 28) * Math.PI * 2; return dot(Math.cos(t) * 26.500, Math.sin(t) * 26.500, 1.100, "#3a2813"); }) + d`<circle r="23" fill="${k.vol(mix(b, DUSK, 0.3))}" stroke="#24180c" stroke-width="1.500"/>` + move(0, 0, beastArt(id, mix(a, "#e8dcc0", 0.35), mix(b, DUSK, 0.7)), 0.66);
}
