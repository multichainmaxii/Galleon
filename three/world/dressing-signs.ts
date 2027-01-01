/** What hangs over the lane: trade signs that say it in pictures, lines of lanterns, and strings of small flags. */
import { CylinderGeometry, ExtrudeGeometry, Shape, SphereGeometry, TorusGeometry, Vector2, type BufferGeometry, type Matrix4 } from "three";
import { lathe, type Mason } from "./houses";
import { M, sheet, tube, type V3 } from "./kit";
import { BRASS, IRON, on } from "./dressing-yard";
import { hungLamp, type Street } from "./dressing-stalls";

const P = Math.PI;
/** A flat shape sawn or cast, centred front to back. */
const cut = (pts: [number, number][], deep: number, curve = false): BufferGeometry => {
  const s = new Shape(); if (curve) { s.moveTo(...pts[0]); s.splineThru([...pts.slice(1), pts[0]].map(([x, y]) => new Vector2(x, y))); } else s.setFromPoints(pts.map(([x, y]) => new Vector2(x, y)));
  return new ExtrudeGeometry(s, { depth: deep - 0.012, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1, curveSegments: 12 }).translate(0, 0, -(deep - 0.012) / 2);
};
const BONE = "#cdbb95", RED = "#7a3028", BLUE = "#3a4f5e", MOSS = "#4f5f38";
type Draw = (g: BufferGeometry, color: string, mat?: "brass" | "iron" | "timber" | "plain", x?: number, y?: number, rz?: number, s?: number) => void;
/** Each emblem is drawn once, thicker than its board, so it stands proud on both faces. About 0.7 across. */
const EMBLEMS: ((d: Draw) => void)[] = [
  (d) => { // a kettle with a curl of steam
    d(lathe([[0, -0.2], [0.13, -0.19], [0.18, -0.08], [0.14, 0.05], [0.05, 0.09], [0, 0.1]], 16).scale(1, 1, 0.4), BRASS, "brass"); d(new SphereGeometry(0.025, 7, 5), BRASS, "brass", 0, 0.12); d(tube([[0.14, -0.1, 0], [0.23, -0.04, 0], [0.26, 0.06, 0]], 0.022, 8, 6), BRASS, "brass"); d(new TorusGeometry(0.15, 0.014, 5, 14, P), BRASS, "brass", 0, 0.03); d(tube([[0.27, 0.1, 0], [0.21, 0.16, 0], [0.28, 0.22, 0], [0.2, 0.28, 0]], 0.013, 12, 5), BONE);
  },
  (d) => { // a fish curled round a candle
    d(tube([[0.2, 0.12, 0], [0.22, -0.06, 0], [0.08, -0.21, 0], [-0.12, -0.18, 0], [-0.21, -0.02, 0], [-0.15, 0.12, 0]], 0.062, 20, 7, (u) => 0.35 + 1.0 * Math.sin(P * Math.min(1, u * 0.82 + 0.1))), BLUE); d(cut([[0.2, 0.1], [0.12, 0.25], [0.2, 0.2], [0.3, 0.24]], 0.05), BLUE); d(new SphereGeometry(0.014, 6, 4).scale(1, 1, 4), BRASS, "brass", -0.16, 0.08); d(new CylinderGeometry(0.035, 0.035, 0.2, 8), BONE, "plain", 0.01, -0.02); d(cut([[0, 0.17], [0.03, 0.1], [0, 0.075], [-0.03, 0.1]], 0.06), BRASS, "brass");
  },
  (d) => { // three toadstools under one umbrella
    d(cut([[-0.27, 0.08], [-0.16, 0.22], [0, 0.27], [0.16, 0.22], [0.27, 0.08], [0.14, 0.12], [0, 0.08], [-0.14, 0.12]], 0.07), RED); d(new CylinderGeometry(0.01, 0.01, 0.42, 6), BRASS, "brass", 0, 0.02); d(new TorusGeometry(0.04, 0.01, 5, 10, P), BRASS, "brass", 0.04, -0.2, P);
    for (const [x, s] of [[-0.15, 0.9], [0.14, 0.75], [0.02, 0.6]]) { d(new CylinderGeometry(0.022, 0.03, 0.13, 7), BONE, "plain", x, -0.17, 0, s); d(new SphereGeometry(0.075, 10, 5, 0, 6.3, 0, P / 2), BRASS, "brass", x, -0.17 + 0.05 * s, 0, s); }
  },
  (d) => { // an open book with a seedling growing from it
    for (const s of [-1, 1]) { d(cut([[0, -0.14], [s * 0.12, -0.1], [s * 0.27, -0.13], [s * 0.27, 0.03], [s * 0.12, 0.06], [0, 0.02]], 0.05), BONE); d(cut([[0, 0.14], [s * 0.1, 0.13], [s * 0.18, 0.22], [s * 0.06, 0.22]], 0.05, true), MOSS); } d(cut([[-0.29, -0.15], [0.29, -0.15], [0.29, -0.18], [0, -0.16], [-0.29, -0.18]], 0.06), RED); d(new CylinderGeometry(0.011, 0.011, 0.16, 6), MOSS, "plain", 0, 0.08);
  },
  (d) => { // a loaf with two ears of wheat
    d(new SphereGeometry(0.19, 14, 8).scale(1.25, 0.62, 0.26), "#8a5a2c", "plain", 0, -0.06); for (const x of [-0.11, 0, 0.11]) d(new CylinderGeometry(0.01, 0.01, 0.15, 5), BONE, "plain", x, -0.03, 0.5); for (const s of [-1, 1]) { d(tube([[s * 0.02, -0.05, 0], [s * 0.06, 0.1, 0], [s * 0.16, 0.22, 0]], 0.009, 7, 5), BRASS, "brass"); for (let i = 0; i < 5; i++) for (const k of [-1, 1]) d(new SphereGeometry(0.02, 6, 4).scale(0.7, 1.5, 1), BRASS, "brass", s * (0.06 + i * 0.026) + k * 0.018, 0.11 + i * 0.032, -s * 0.5 - k * 0.5); }
  },
  (d) => { // a boot with a wing of brass leaves
    d(cut([[-0.1, 0.24], [0.06, 0.24], [0.06, -0.02], [0.13, -0.09], [0.24, -0.12], [0.25, -0.2], [-0.11, -0.2], [-0.12, -0.05]], 0.08), "#5a3a26"); d(cut([[-0.13, -0.19], [0.27, -0.19], [0.27, -0.225], [0.02, -0.225], [0, -0.21], [-0.02, -0.25], [-0.13, -0.25]], 0.09), "#1d1712", "timber"); d(cut([[-0.11, 0.25], [0.07, 0.25], [0.07, 0.2], [-0.11, 0.2]], 0.09), BONE); for (let i = 0; i < 3; i++) d(new SphereGeometry(0.06, 8, 5).scale(1.5, 0.42, 0.7), BRASS, "brass", -0.17 - i * 0.02, 0.06 - i * 0.06, 0.5 - i * 0.28);
  },
  (d) => { // a spool, its thread running off into a moon-shaped needle
    for (const y of [-0.16, 0.1]) d(new CylinderGeometry(0.12, 0.12, 0.035, 14).scale(1, 1, 0.45), "#6a4a2c", "timber", -0.08, y); d(new CylinderGeometry(0.085, 0.085, 0.23, 14, 6).scale(1, 1, 0.5), RED, "plain", -0.08, -0.03); d(tube([[0, 0.05, 0], [0.12, 0.12, 0], [0.1, 0.24, 0], [0.19, 0.25, 0]], 0.009, 14, 5), RED); d(tube([[0.19, 0.27, 0], [0.26, 0.08, 0], [0.2, -0.12, 0], [0.06, -0.24, 0]], 0.014, 14, 6, (u) => 1.3 - u), BRASS, "brass");
  },
  (d) => { // an hourglass held in a knot of root
    for (const s of [-1, 1]) { d(lathe([[0.012, 0], [0.05, 0.05], [0.1, 0.11], [0.1, 0.17], [0, 0.18]], 14).scale(1, s, 0.5), s > 0 ? BONE : "#b59a55", "plain"); d(new CylinderGeometry(0.15, 0.15, 0.035, 14).scale(1, 1, 0.5), "#6a4a2c", "timber", 0, s * 0.19); } for (const s of [-1, 1]) d(tube([[s * 0.13, 0.19, 0], [s * 0.17, 0.05, 0], [s * 0.08, -0.03, 0], [s * 0.16, -0.12, 0], [s * 0.13, -0.19, 0], [s * 0.22, -0.27, 0]], 0.016, 16, 5), "#6a4a2c", "timber");
  },
];
/** Boards: a disc, a tombstone, a long oval, and a bare iron hoop. */
function plate(b: Mason, m: Matrix4, kind: number, color: string) {
  if (kind === 0) { b.geo(new CylinderGeometry(0.4, 0.4, 0.05, 24).rotateX(P / 2), color, "timber", m); b.geo(new TorusGeometry(0.4, 0.028, 6, 26), IRON, "iron", m); }
  else if (kind === 1) { const pts: [number, number][] = [[-0.34, -0.38], [0.34, -0.38]]; for (let i = 0; i <= 10; i++) pts.push([0.34 * Math.cos((i / 10) * P), 0.1 + 0.3 * Math.sin((i / 10) * P)]); b.geo(cut(pts, 0.05), color, "timber", m); b.bar(on(m, 0, -0.38), [0.76, 0.05, 0.09], IRON, "iron"); for (const s of [-1, 1]) b.bar(on(m, s * 0.345, -0.13), [0.035, 0.5, 0.075], IRON, "iron"); }
  else if (kind === 2) { b.geo(new CylinderGeometry(0.36, 0.36, 0.05, 26).rotateX(P / 2).scale(1.2, 0.92, 1), color, "timber", m); b.geo(new TorusGeometry(0.36, 0.024, 6, 28).scale(1.2, 0.92, 1), BRASS, "brass", m); }
  else { b.geo(new TorusGeometry(0.39, 0.02, 6, 28), IRON, "iron", m); b.geo(new TorusGeometry(0.345, 0.009, 5, 28), IRON, "iron", m); }
}
/** A wrought bracket on the wall and the sign swinging under it. The frame's +z leaves the wall. */
export function tradeSign(b: Mason, st: Street, n: number) {
  const kind = (n * 3) % 4, reach = 1.18, mid = 0.68; b.bar([0, -0.08, 0.02], [0.08, 0.62, 0.03], IRON, "iron", { bev: 0.006 }); b.strut([0, 0.14, 0], [0, 0.14, reach], 0.035, 0.035, IRON, "iron", { bev: 0.008 });
  b.fine(() => { const curl: V3[] = Array.from({ length: 18 }, (_, i) => { const a = i * 0.46, r = 0.17 * (1 - i / 22); return [0, -0.02 - Math.cos(a) * r * 0.9, 0.22 + Math.sin(a) * r]; }); b.geo(tube([[0, -0.34, 0.03], [0, -0.3, 0.3], [0, -0.1, 0.62], [0, 0.12, 0.86]], 0.013, 12, 5), IRON, "iron"); b.geo(tube(curl, 0.011, 34, 4), IRON, "iron"); b.geo(new SphereGeometry(0.035, 8, 6), BRASS, "brass", M(0, 0.14, reach + 0.02)); });
  st.hang([0, 0.14, mid], "z", 0.085, 0, (h) => {
    const m = M(0, -0.44, mid, 0, P / 2); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) h.geo(new TorusGeometry(0.024, 0.006, 4, 7), IRON, "iron", on(m, s * 0.2, 0.55 - i * 0.055 + (kind === 1 ? 0 : -0.03), 0, 0, i % 2 ? P / 2 : 0));
    plate(h, m, kind, ["#33261c", "#2b3438", "#3d2320", "#2f3a2c", "#3a3226"][n % 5]); EMBLEMS[n % EMBLEMS.length]((g, c, mat = "plain", x = 0, y = 0, rz = 0, s = 1) => h.geo(kind === 3 ? g : g.scale(1, 1, 1.25), c, mat, on(m, x * 1.15, y * 1.15, 0, 0, 0, rz, s * 1.15), 1.25));
  });
}
/** A wire from a to b that sags. Positions are in the street's own frame. */
const line = (a: V3, c: V3, sag: number) => (u: number): V3 => [a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u - 4 * u * (1 - u) * sag, a[2] + (c[2] - a[2]) * u];
const wire = (b: Mason, at: (u: number) => V3) => b.geo(tube(Array.from({ length: 9 }, (_, i) => at(i / 8)), 0.009, 16, 3), "#17181a", "iron");
export function lanternLine(b: Mason, st: Street, from: V3, to: V3, n: number, seed: number) {
  const at = line(from, to, 0.55), yaw = Math.atan2(to[0] - from[0], to[2] - from[2]); wire(b, at);
  for (let i = 0; i < n; i++) { const u = (i + 0.7) / (n + 0.4), p = at(u), k = (i + seed) % 4, s = 1.05 + ((i * 7 + seed) % 3) * 0.2; st.hang(p, "x", 0.07, 0, (h) => hungLamp(h, M(p[0], p[1], p[2], 0, yaw), k, s, ["#d98a40", "#c9772f", "#d6a050", "#b9562c"][(i + seed) % 4])); st.halo([p[0], p[1] - 0.22 * s, p[2]], 0.34); if (i % 2) st.lamp([p[0], p[1] - 0.3, p[2]], 3.4); }
}
const FLAGS = ["#5c261f", "#2e4046", "#634a26", "#43232f", "#6a6150"];
export function flagLine(b: Mason, st: Street, from: V3, to: V3, n: number, seed: number) {
  const at = line(from, to, 0.5); wire(b, at);
  for (let i = 0; i < n; i++) { const p = at((i + 0.1) / n), q = at((i + 0.86) / n), long = 0.34 + ((i * 5 + seed) % 3) * 0.05, c = FLAGS[(i * 3 + seed) % FLAGS.length], tip = (u: number, v: number): V3 => { const w = (i + seed) % 2 ? 1 - v : 1, k = 0.5 + (u - 0.5) * w; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k - v * long * ((i + seed) % 2 ? 1 : 0.78 + 0.3 * Math.abs(u - 0.5) * 2), p[2] + (q[2] - p[2]) * k]; };
    st.hang([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], "x", 0.16, 2.6, (h) => h.geo(sheet(tip, 3, 4), c, "cloth")); }
}
const LINEN = ["#b3a88e", "#a39a86", "#8f8a7c", "#6d7a80", "#8a5a48", "#a8946c"];
/** Somebody's washing: sheets, shirts and stockings, pegged by the shoulders. */
export function washLine(b: Mason, st: Street, from: V3, to: V3, n: number, seed: number) {
  const at = line(from, to, 0.6), dx = to[0] - from[0], dz = to[2] - from[2], l = Math.hypot(dx, dz); wire(b, at);
  for (let i = 0; i < n; i++) {
    const p = at((i + 0.6) / (n + 0.3)), kind = (i * 5 + seed) % 4, c = LINEN[(i * 7 + seed * 3) % LINEN.length], part = (h: Mason, x: number, w: number, long: number, top = 0, lean = 0, nu = 3) => h.geo(sheet((u, v) => { const o = x + (u - 0.5) * w * (1 - 0.08 * v) + lean * v, f = 0.03 * Math.sin(u * 11 + i) * v; return [p[0] + (dx / l) * o - (dz / l) * f, p[1] - top - v * long - 0.02 * Math.sin(Math.PI * u), p[2] + (dz / l) * o + (dx / l) * f]; }, nu, 4), c, "cloth");
    st.hang(p, "x", 0.13, 1.7, (h) => { if (kind === 0) part(h, 0, 0.78, 0.95, 0, 0, 6); else if (kind === 3) for (const s of [-1, 1]) part(h, s * 0.12, 0.11, 0.55, 0, s * 0.03, 1); else { part(h, 0, 0.44, 0.72, 0, 0, 4); for (const s of [-1, 1]) part(h, s * 0.28, 0.16, 0.46, 0.02, s * 0.14, 1); } });
  }
}
/** A weathervane: a leaping hare, a quill, or a comet, over a turned post. */
export function vane(b: Mason, st: Street, n: number) {
  b.geo(tube([[0, 0, 0], [0, 0.9, 0]], 0.02, 2, 5), IRON, "iron"); b.geo(new SphereGeometry(0.05, 8, 6), BRASS, "brass", M(0, 0.55, 0)); for (const a of [0, P / 2]) b.bar(M(0, 0.4, 0, 0, a), [0.56, 0.018, 0.018], IRON, "iron");
  const shape: [number, number][] = n % 3 === 0 ? [[-0.4, 0], [-0.3, 0.12], [-0.05, 0.16], [0.16, 0.14], [0.1, 0.34], [0.2, 0.2], [0.3, 0.16], [0.36, 0.06], [0.2, 0.03], [0.36, -0.08], [0.12, 0], [-0.14, 0.02], [-0.36, -0.1], [-0.24, 0.02]] : n % 3 === 1 ? [[-0.42, -0.04], [-0.1, 0.02], [0.06, 0.16], [0.34, 0.24], [0.44, 0.2], [0.34, 0.08], [0.1, 0.0], [-0.1, -0.02]] : [[0.3, 0.1], [0.38, 0.04], [0.3, -0.03], [0.1, 0], [-0.44, -0.1], [-0.2, 0.02], [-0.44, 0.06], [-0.18, 0.08], [-0.4, 0.2], [0.1, 0.12]];
  st.hang([0, 0.9, 0], "x", 0.02, 0, (h) => h.geo(cut(shape, 0.025), BRASS, "brass", M(0, 0.95, 0, 0, 0.7 + n, 0, 1.3)));
}
