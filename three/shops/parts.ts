/** Things every old shop needs: slates, windows, doors, lanterns, brackets, ironwork. */
import { Shape, type ColorRepresentation, type Matrix4 } from "three";
import type { Mat } from "../toy";
import { ball, block, BOG, BRASS, dice, IRON, LEAD, M, OAK, Raw, rod, sawn, SOOT, STONE, timber, turned, type PutOptions, type V3, type Works } from "./kit";

export const FLAME: V3 = [13, 6.2, 1.9];
type P2 = readonly [number, number];

/** Individually hung slates over a slope. `u` runs along the eaves, `v` climbs. */
export function slates(w: Works, o: { from: V3; u: V3; v: V3; n: V3; long: number; high: number; keep?: (u: number, v: number) => boolean; sag?: (u: number, v: number) => number; color?: ColorRepresentation; seed?: number; big?: number }) {
  const r = new Raw(), rnd = dice(o.seed ?? 3), k = [2, 1.35, 1][w.q] * (o.big ?? 1), wide = 0.27 * k, show = 0.21 * k, rows = Math.ceil(o.high / show), sag = o.sag ?? (() => 0);
  const at = (u: number, v: number, h: number): V3 => { const s = sag(u / o.long, v / o.high); return [o.from[0] + o.u[0] * u + o.v[0] * v + o.n[0] * h, o.from[1] + o.u[1] * u + o.v[1] * v + o.n[1] * h - s, o.from[2] + o.u[2] * u + o.v[2] * v + o.n[2] * h]; };
  const under = new Raw(), N = 8; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const a = (i / N) * o.long, b = ((i + 1) / N) * o.long, c = (j / N) * o.high, d = ((j + 1) / N) * o.high; if (!o.keep || o.keep((a + b) / 2, (c + d) / 2)) under.face(at(a, c, -0.02), at(b, c, -0.02), at(b, d, -0.02), at(a, d, -0.02), o.n), under.face(at(a, c, -0.06), at(b, c, -0.06), at(b, d, -0.06), at(a, d, -0.06), [-o.n[0], -o.n[1], -o.n[2]], 1.6); }
  w.put(under.geo(), "#1a1a1c", "timber");
  for (let j = 0; j < rows; j++) for (let u = -(j % 2) * wide * 0.5 - rnd() * 0.05; u < o.long;) {
    const ww = wide * (0.75 + rnd() * 0.5), a = Math.max(0, u + 0.006), b = Math.min(o.long, u + ww - 0.006), v = j * show; u += ww; if (b - a < 0.05 || (o.keep && !o.keep((a + b) / 2, v + show / 2))) continue;
    const lost = rnd() < 0.012 && j > 1; if (lost) continue;
    const slip = (rnd() < 0.05 ? -0.07 : 0) - rnd() * 0.022 - (j === 0 ? 0.05 : 0), lift = 0.034 + rnd() * 0.02, skew = (rnd() - 0.5) * 0.028, top = Math.min(o.high, v + show * 1.25), tone = 0.62 + rnd() * 0.6, thick = 0.016;
    const p0 = at(a, v + slip + skew, lift), p1 = at(b, v + slip - skew, lift + (rnd() - 0.5) * 0.014), p2 = at(b, top, 0.012), p3 = at(a, top, 0.012), n: V3 = [o.n[0] + o.v[0] * -0.12 + (rnd() - 0.5) * 0.09, o.n[1] + o.v[1] * -0.12, o.n[2] + o.v[2] * -0.12 + (rnd() - 0.5) * 0.09];
    r.face(p0, p1, p2, p3, n, tone); const q0 = at(a, v + slip + skew, lift - thick - 0.01), q1 = at(b, v + slip - skew, lift - thick - 0.01), dn: V3 = [-o.v[0], -o.v[1], -o.v[2]]; r.face(p0, p1, q1, q0, dn, tone * 1.25);
    if (w.q === 2) { r.face(p0, p3, at(a, top, 0), q0, [-o.u[0], -o.u[1], -o.u[2]], tone * 0.6); r.face(p1, p2, at(b, top, 0), q1, o.u, tone * 0.6); }
  }
  w.put(r.geo(), o.color ?? LEAD, "rock", undefined, { vary: 0 });
}
/** Moss sits in the lee of things. */
export function moss(w: Works, at: V3, r: number, squash = 0.35) { if (w.fine) w.put(ball(r, 7, 4), w.r() < 0.5 ? "#3b4029" : "#2f3626", "fur", M(...at, 0, w.r() * 6, 0, 1 + w.r() * 0.7, squash, 1), { ghost: true }); }
/** A carved bracket holding something up: profile in the z-y plane, top at y = 0, reaching out along +z. */
export function bracket(w: Works, at: V3, reach: number, drop: number, thick = 0.14, color: ColorRepresentation = OAK, mat: Mat = "timber") {
  const s = new Shape(); s.moveTo(0, 0); s.lineTo(reach, 0); s.lineTo(reach, -drop * 0.17); s.bezierCurveTo(reach * 0.78, -drop * 0.14, reach * 0.92, -drop * 0.42, reach * 0.62, -drop * 0.42); s.bezierCurveTo(reach * 0.42, -drop * 0.44, reach * 0.5, -drop * 0.8, reach * 0.2, -drop * 0.84); s.lineTo(0, -drop); s.lineTo(0, 0);
  w.put(sawn(s, thick, 0.012, w.fine ? 6 : 3), color, mat, M(at[0], at[1], at[2], 0, -Math.PI / 2, 0));
  if (w.fine) { w.put(turned([[0, -thick * 0.56], [drop * 0.085, -thick * 0.56], [drop * 0.085, thick * 0.56], [0, thick * 0.56]], 9), color, mat, M(at[0], at[1] - drop * 0.27, at[2] + reach * 0.8, 0, 0, Math.PI / 2)); w.put(block(thick * 1.25, 0.05, reach + 0.05), color, mat, M(at[0], at[1] - 0.012, at[2] + reach / 2)); }
}
export type WindowSpec = { x: number; y: number; w: number; h: number; nx?: number; ny?: number; mode?: 0 | 1 | 2 | 3; cell?: [number, number]; diamond?: boolean; color?: ColorRepresentation; bar?: number; sill?: ColorRepresentation | false; recess?: number; seed?: number; hood?: boolean };
/** Frame, mullions, transoms, sill and glass, filling an opening cut with `wall`. */
export function casement(w: Works, z: number, s: WindowSpec) {
  const nx = s.nx ?? 2, ny = s.ny ?? 1, c = s.color ?? BOG, f = s.bar ?? 0.085, rz = z - (s.recess ?? 0.09), l = s.x - s.w / 2, r = s.x + s.w / 2, t = s.y + s.h;
  w.beam([l + f / 2, s.y, rz], [l + f / 2, t, rz], f, 0.13, c); w.beam([r - f / 2, s.y, rz], [r - f / 2, t, rz], f, 0.13, c); w.beam([l, t - f / 2, rz + 0.005], [r, t - f / 2, rz + 0.005], f, 0.14, c); w.beam([l, s.y + f / 2, rz + 0.01], [r, s.y + f / 2, rz + 0.01], f, 0.15, c);
  for (let i = 1; i < nx; i++) w.beam([l + (s.w * i) / nx, s.y, rz], [l + (s.w * i) / nx, t, rz], f * 0.75, 0.12, c, { parts: 1 });
  for (let j = 1; j < ny; j++) { const y = s.y + s.h * (ny === 2 ? 0.66 : j / ny); w.beam([l, y, rz - 0.004], [r, y, rz - 0.004], f * 0.7, 0.11, c, { parts: 1 }); }
  w.pane({ at: M(s.x, s.y + s.h / 2, rz - 0.02), w: s.w - f, h: s.h - f, mode: s.mode ?? 1, cell: s.cell ?? [0.13, 0.17], diamond: s.diamond, seed: s.seed ?? w.r() * 50 });
  if (s.mode !== 0) w.put(block(s.w, s.h, 0.03, 0.001), "#08080a", "plain", M(s.x, s.y + s.h / 2, rz - 0.09));
  if (s.sill !== false) w.put(block(s.w + 0.22, 0.09, 0.26, 0.018), s.sill ?? STONE, s.sill ? "timber" : "rock", M(s.x, s.y - 0.035, z + 0.03, 0.06), {}, !!s.sill);
  if (s.hood) { w.beam([l - 0.14, t + 0.075, z + 0.05], [r + 0.14, t + 0.075, z + 0.05], 0.12, 0.2, c); w.put(block(s.w + 0.36, 0.025, 0.27, 0.006), LEAD, "iron", M(s.x, t + 0.15, z + 0.07, 0.12)); }
  if (w.q === 2) for (const e of [-1, 1]) for (const y of [0.22, 0.78]) w.put(block(0.13, 0.03, 0.015, 0.004), IRON, "iron", M(s.x + e * (s.w / 2 - 0.09), s.y + s.h * y, rz + 0.075));
}
/** Upright boards on ledges, straps, studs, ring handle and a small lit light. The frame's foot is the origin. */
export function plankDoor(w: Works, at: Matrix4, o: { w: number; h: number; color: ColorRepresentation; frame?: ColorRepresentation; hinge?: 1 | -1; light?: boolean; post?: number }) {
  const W = o.w, H = o.h, s = o.hinge ?? -1, f = o.frame ?? BOG, p = o.post ?? 0.17;
  w.in(at, () => {
    w.beam([-W / 2 - p / 2, 0, 0.02], [-W / 2 - p / 2, H + p, 0.02], p, 0.26, f); w.beam([W / 2 + p / 2, 0, 0.02], [W / 2 + p / 2, H + p, 0.02], p, 0.26, f); w.beam([-W / 2 - p - 0.05, H + p / 2, 0.05], [W / 2 + p + 0.05, H + p / 2, 0.05], p, 0.31, f);
    if (w.fine) { w.beam([-W / 2 - p - 0.09, H + p + 0.035, 0.09], [W / 2 + p + 0.09, H + p + 0.035, 0.09], 0.07, 0.42, f, { parts: 1 }); for (const e of [-1, 1]) { w.put(block(p + 0.06, 0.24, 0.31), SOOT, "rock", M(e * (W / 2 + p / 2), 0.12, 0.03)); w.put(sawn([[0, 0], [0.2, 0], [0, -0.22]], 0.09), f, "timber", M(e * (W / 2), H, 0.0, 0, e > 0 ? Math.PI : 0, 0)); } }
    const n = w.fine ? 5 : 3; w.put(block(W, H, 0.03, 0.002), "#120d0a", "timber", M(0, H / 2, -0.06));
    const lw = W * 0.38, ly = H * 0.68, lh = H * 0.17;
    for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * W, pw = W / n - 0.007, z = -0.03 + w.r() * 0.012, mid = o.light && Math.abs(x) < lw / 2 + pw / 2 - 0.02; if (mid) { w.put(block(pw, ly, 0.05, 0.009), o.color, "timber", M(x, ly / 2, z)); w.put(block(pw, H - ly - lh, 0.05, 0.009), o.color, "timber", M(x, (H + ly + lh) / 2, z)); } else w.put(block(pw, H - 0.01, 0.05, 0.009), o.color, "timber", M(x, H / 2, z)); }
    if (o.light) { w.pane({ at: M(0, ly + lh / 2, 0.0), w: lw, h: lh, mode: 1, cell: [0.075, 0.095], diamond: true, seed: 5.3 }); for (const e of [-1, 1]) { w.beam([-lw / 2 - 0.03, ly + lh / 2 + e * lh / 2, 0.012], [lw / 2 + 0.03, ly + lh / 2 + e * lh / 2, 0.012], 0.045, 0.06, f, { parts: 1 }); w.beam([(e * lw) / 2, ly, 0.012], [(e * lw) / 2, ly + lh, 0.012], 0.045, 0.06, f, { parts: 1 }); } }
    for (const y of [0.17, 0.56, 0.93]) {
      const long = W * (y === 0.56 ? 0.5 : 0.8); w.put(sawn([[0, -0.028], [long * 0.86, -0.017], [long * 0.92, -0.045], [long, 0], [long * 0.92, 0.045], [long * 0.86, 0.017], [0, 0.028]], 0.014, 0.003, 2), IRON, "iron", M(s * (W / 2 - 0.01), H * y, 0.012, 0, s > 0 ? Math.PI : 0, 0));
      if (w.fine) for (let i = 0; i < 4; i++) w.put(turned([[0.016, 0], [0.011, 0.01], [0, 0.014]], 5), IRON, "iron", M(s * (W / 2 - 0.08 - i * long * 0.22), H * y, 0.018, Math.PI / 2));
    }
    const kx = -s * (W / 2 - 0.13); w.put(block(0.085, 0.2, 0.012, 0.004), IRON, "iron", M(kx, H * 0.45, 0.005)); w.put(turned([[0.02, 0], [0.034, 0.02], [0.03, 0.045], [0, 0.055]], 8), BRASS, "brass", M(kx, H * 0.475, 0.012, Math.PI / 2));
    w.put(rod([[0, 0, 0], [0.055, -0.05, 0.012], [0, -0.115, 0.018], [-0.055, -0.05, 0.012], [0, 0, 0]], 0.009, w.fine ? 14 : 8, 5), BRASS, "brass", M(kx, H * 0.475, 0.055));
    w.put(block(W + p * 2.2, 0.1, 0.42, 0.03), SOOT, "rock", M(0, -0.045, 0.06));
  });
}
/** A worn doorstep, dished where feet have gone. */
export function step(w: Works, at: Matrix4, W: number, H: number, D: number, color: ColorRepresentation = STONE) {
  const r = new Raw(), n = w.fine ? 8 : 4, y = (u: number) => H - 0.035 * Math.exp(-(((u - 0.5) * 3.4) ** 2)), b = 0.03;
  for (let i = 0; i < n; i++) { const a = i / n, c = (i + 1) / n, x0 = (a - 0.5) * W, x1 = (c - 0.5) * W, z = D / 2; const t0 = r.v([x0, y(a), -z], [0, 1, 0]), t1 = r.v([x1, y(c), -z], [0, 1, 0]), t2 = r.v([x1, y(c), z - b], [0, 1, 0]), t3 = r.v([x0, y(a), z - b], [0, 1, 0]), f0 = r.v([x0, y(a) - b, z], [0, 0, 1]), f1 = r.v([x1, y(c) - b, z], [0, 0, 1]), g0 = r.v([x0, 0, z], [0, 0, 1]), g1 = r.v([x1, 0, z], [0, 0, 1]); r.quad(t0, t1, t2, t3); r.quad(t3, t2, f1, f0); r.quad(f0, f1, g1, g0); }
  for (const s of [-1, 1]) r.face([(s * W) / 2, 0, -D / 2], [(s * W) / 2, H, -D / 2], [(s * W) / 2, H - 0.01, D / 2 - 0.01], [(s * W) / 2, 0, D / 2], [s, 0, 0], 0.85);
  w.put(r.geo(), color, "rock", at);
}
export function bootScraper(w: Works, x: number, y: number, z: number) {
  for (const s of [-1, 1]) { w.put(rod([[s * 0.17, 0, 0], [s * 0.17, 0.2, 0], [s * 0.21, 0.27, 0], [s * 0.25, 0.23, 0], [s * 0.22, 0.2, 0]], 0.013, 8, 5), IRON, "iron", M(x, y, z)); }
  w.put(block(0.34, 0.05, 0.012, 0.003), IRON, "iron", M(x, y + 0.13, z)); w.put(block(0.5, 0.05, 0.26, 0.015), SOOT, "rock", M(x, y + 0.01, z));
}
/** An iron and glass lantern with a live candle. Hangs from its ring at the origin. */
export function lantern(w: Works, at: V3, o: { size?: number; power?: number; bake?: number; color?: ColorRepresentation } = {}) {
  const k = o.size ?? 1, c = o.color ?? IRON, H = 0.34, a = 0.085, b = 0.135;
  w.in(M(...at, 0, 0, 0, k), () => {
    w.put(rod([[0, 0, 0], [0.028, -0.03, 0], [0, -0.06, 0], [-0.028, -0.03, 0], [0, 0, 0]], 0.006, 10, 4), c, "iron");
    w.put(turned([[0, -0.06], [0.022, -0.075], [0.016, -0.1], [0.05, -0.115], [0.045, -0.135], [b * 1.55, -0.23], [b * 1.5, -0.245], [b * 1.1, -0.24]], w.fine ? 8 : 4), c, "iron", undefined, { ghost: true });
    w.put(turned([[0, -0.25 - H - 0.05], [0.02, -0.25 - H - 0.04], [0.03, -0.25 - H - 0.02], [a * 1.3, -0.25 - H], [a * 1.35, -0.25 - H + 0.018], [0, -0.25 - H + 0.02]], w.fine ? 8 : 4), c, "iron", undefined, { ghost: true });
    for (let i = 0; i < 4; i++) { const t = (i * Math.PI) / 2 + Math.PI / 4, s = Math.sin(t) * 1.41, d = Math.cos(t) * 1.41; w.put(timber([s * a, -0.25 - H, d * a], [s * b, -0.24, d * b], 0.016, 0.016, { c: 0.003 }), c, "iron", undefined, { ghost: true }); }
    // The candle's glow on old, slightly smoked panes.
    const glass = turned([[a * 1.2, -0.25 - H + 0.01], [a * 1.3, -0.25 - H * 0.72], [a * 1.42, -0.25 - H * 0.45], [b * 1.16, -0.25 - H * 0.2], [b * 1.3, -0.25]], 4).rotateY(Math.PI / 4), p = glass.attributes.position, n = p.count, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const v = (p.getY(i) + 0.25 + H) / H, e = 0.12 + Math.exp(-((v - 0.42) ** 2) * 13); col.set([e, e * e * 0.55 + e * 0.4, e * e * 0.6], i * 3); }
    glass.setAttribute("color", new (p.constructor as typeof import("three").BufferAttribute)(col, 3)); w.put(glass, "#ffffff", "glaze", undefined, { glow: [4.2, 2.1, 0.75], ghost: true, vary: 0 });
    w.torch([0, -0.3, 0.12], o.power ?? 9); w.light([0, -0.42, 0.05], "#ffc58a", o.bake ?? 0.5, 3.2);
  });
}
/** Scrolled wall iron reaching out along +z from the origin, for lanterns and signs. */
export function ironArm(w: Works, at: Matrix4, reach: number, o: { rise?: number; thick?: number; leaf?: boolean } = {}) {
  const t = o.thick ?? 0.016, h = o.rise ?? reach * 0.55;
  w.in(at, () => {
    w.put(block(0.07, h + 0.24, 0.02, 0.005), IRON, "iron", M(0, -h / 2, 0.01)); w.put(timber([0, 0, 0], [0, 0, reach], t * 1.7, t * 1.7, { c: 0.004 }), IRON, "iron");
    const n = w.fine ? 16 : 8; w.put(rod([[0, -h, 0.02], [0, -h * 0.55, reach * 0.12], [0, -h * 0.2, reach * 0.42], [0, -h * 0.06, reach * 0.72]], t, n, 5), IRON, "iron");
    if (w.fine) { const curl = (y: number, z: number, r: number, f: number) => { const p: V3[] = []; for (let i = 0; i <= 9; i++) { const a = i * 0.62 * f, k = r * (1 - i / 11); p.push([0, y + Math.sin(a) * k, z + Math.cos(a) * k]); } w.put(rod(p, t * 0.75, 14, 4, (u) => 1.1 - u * 0.5), IRON, "iron"); }; curl(-h * 0.3, reach * 0.2, reach * 0.13, 1); curl(-h * 0.17, reach * 0.62, reach * 0.09, -1); w.put(ball(t * 2.1, 7, 5), IRON, "iron", M(0, 0, reach)); }
    if (o.leaf) for (const s of [-1, 1]) w.put(sawn([[0, 0], [0.05, 0.05], [0.03, 0.11], [0, 0.2], [-0.03, 0.11], [-0.05, 0.05]], 0.012, 0.003, 2), IRON, "iron", M(0, 0.02, reach * (0.5 + s * 0.3), 0, Math.PI / 2, 0));
  });
}
export function chain(w: Works, a: V3, b: V3, r = 0.02) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(2, Math.round(L / (r * 2.6)));
  if (!w.fine) { w.put(timber(a, b, 0.014, 0.014, { c: 0.002 }), IRON, "iron", undefined, { ghost: true }); return; }
  for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; w.put(rod([[0, -r * 1.7, 0], [r, 0, 0], [0, r * 1.7, 0], [-r, 0, 0], [0, -r * 1.7, 0]], r * 0.3, 8, 3), IRON, "iron", M(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, 0, i % 2 ? Math.PI / 2 : 0, 0), { ghost: true }); }
}
/** Alternating corner stones up an edge. `s` says which side the wall lies on. */
export function quoins(w: Works, x: number, z: number, y0: number, y1: number, s: 1 | -1, color: ColorRepresentation = STONE) {
  let y = y0, i = 0; while (y < y1 - 0.1) { const h = 0.24 + w.r() * 0.1, long = i++ % 2 ? 0.52 : 0.3, H = Math.min(h, y1 - y); w.put(block(long, H - 0.012, 0.82 - long, 0.02), color, "rock", M(x + s * (long / 2 - 0.05), y + H / 2, z + 0.045 - (0.82 - long) / 2 + (w.r() - 0.5) * 0.015, 0, 0, (w.r() - 0.5) * 0.015), { vary: 0.35 }); y += H; }
}
/** Iron or lead gutter and downpipe. */
export function gutter(w: Works, a: V3, b: V3, down?: { x: number; to: number; z?: number }) {
  w.put(timber(a, b, 0.09, 0.11, { c: 0.025, parts: 3, wob: 0.02 }), LEAD, "iron", undefined, {}, false);
  if (!down) return; const z = down.z ?? a[2] - 0.1, y = a[1]; w.put(rod([[down.x, y, a[2]], [down.x, y - 0.16, a[2] - 0.02], [down.x, y - 0.34, z], [down.x, (y + down.to) / 2, z], [down.x, down.to + 0.12, z], [down.x, down.to, z + 0.12]], 0.045, w.fine ? 16 : 8, 6), LEAD, "iron");
  w.put(block(0.19, 0.17, 0.16, 0.02), LEAD, "iron", M(down.x, y - 0.12, a[2]));
  if (w.fine) for (let k = 1; k < 4; k++) w.put(block(0.15, 0.035, 0.12, 0.005), IRON, "iron", M(down.x, down.to + ((y - down.to) * k) / 4, z - 0.02));
}
/** A stub of candle on a pricket. */
export function candle(w: Works, at: V3, h = 0.12, o: PutOptions = {}) {
  w.put(turned([[0.045, 0], [0.05, 0.012], [0.02, 0.016], [0.02, h], [0.012, h + 0.004], [0, h]], 7), "#c9b78f", "glaze", M(...at), { ...o, ghost: true, glow: [0.35, 0.17, 0.05] });
  w.put(turned([[0, 0], [0.011, 0.016], [0.008, 0.04], [0, 0.07]], 5), "#ffffff", "glaze", M(at[0], at[1] + h + 0.005, at[2]), { glow: FLAME, ghost: true, vary: 0 });
}
export function pegs(w: Works, list: readonly P2[], z: number, color: ColorRepresentation = BOG) { if (w.fine) for (const [x, y] of list) w.put(turned([[0.017, 0], [0.015, 0.02], [0, 0.024]], 6), color, "timber", M(x, y, z, Math.PI / 2 + (w.r() - 0.5) * 0.3), { ghost: true }); }
