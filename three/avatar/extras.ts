/** Hats and scarves. Hats are modelled in hat space (origin on the brim plane), scarves in body space. */
import { BufferGeometry, Color, Matrix4, Vector3 } from "three";
import { STUFF } from "./dye";
import { B, HAT, hatRadius, tailPoint, torsoAt, type Body } from "./rig";
import { blob, bump, clamp, fired, grid, keep, lerp, lit, lock, mat, mix, ring, smooth, type AddOptions, Batch, type Bind, type Clay, type Kit, type P3, type Paint } from "./sculpt";

export type HatId = "hat-crumple" | "hat-lantern" | "hat-comet";
/** Hats are drawn for a round head 0.23 m in radius, then scaled, narrowed to the oval of a skull, and let down onto the brow. */
const DRAWN = 0.23, OVAL = 0.88, SIT = -0.03;
export const hatScale = (b: Body) => hatRadius(b) / DRAWN;
const bend = (x: number, y: number, z: number): P3 => [x * OVAL, y + SIT, z];
/** Where each hat bends: middle, tip, and the lamp hook. */
export const HAT_BENDS: Record<HatId, [P3, P3, P3]> = {
  "hat-crumple": [bend(-0.002, 0.15, -0.01), bend(0.05, 0.315, -0.07), bend(0.17, 0.25, -0.1)],
  "hat-lantern": [bend(-0.01, 0.12, -0.012), bend(0.05, 0.228, -0.015), bend(0.222, 0.182, 0.084)],
  "hat-comet": [[0, 0.06, 0], [0, 0.12, 0], [0, 0.18, 0]],
};
export const HAT_TOP: Record<HatId, number> = { "hat-crumple": 0.36, "hat-lantern": 0.27, "hat-comet": 0.25 };
export const LAMP_DROP = 0.1;
/** Hat space to head space, with the middle of the brim at the origin. */
export const hatSeat = (b: Body) => mat([0, b.head.h * HAT.y, -0.012], HAT.tilt).multiply(mat([0, SIT * hatScale(b), 0]));
/** Felt, a little rumpled: see cloth.ts. */
const FELT = 5.35, BRASS: AddOptions = { mat: "brass" }, HIDE: AddOptions = { mat: "leather" };
const quality = (s: Kit["s"]) => (s(100) > 75 ? 2 : s(100) > 50 ? 1 : 0);

/** Finished hats and scarves, already on their bones, so the next wizard in the same one costs next to nothing. */
const kept = new Map<string, Clay[]>();
function once(key: string, into: Batch[], rest: [number, Matrix4][], make: (to: Batch[]) => void) {
  const clay = keep(kept, key, 16, () => {
    const at: Matrix4[] = []; for (const [n, m] of rest) at[n] = m;
    const to = into.map(() => new Batch(at)); make(to); return to.map((t) => fired(t.clay()));
  });
  clay.forEach((c, i) => into[i].stamp(c, () => {}));
}
export function buildHat(k: Kit, b: Body, id: HatId, hatWorld: Matrix4): void {
  const hook = new Vector3(...HAT_BENDS[id][2]).multiplyScalar(hatScale(b));
  once(`${id}${b.height}${quality(k.s)}`, [k.matte], [[B.hat, hatWorld], [B.lamp, hatWorld.clone().multiply(new Matrix4().setPosition(hook))]], ([matte]) => makeHat(matte, k.s, b, id, hatWorld));
}
const toothed = (x: number) => Math.abs((x % 1) - 0.5) * 2;
function makeHat(matte: Batch, s: Kit["s"], b: Body, id: HatId, hatWorld: Matrix4): void {
  const R = DRAWN, size = hatScale(b), up = mat([0, SIT * size, 0], [0, 0, 0], [size * OVAL, size, size]), at = hatWorld.clone().multiply(up);
  const put = (g: BufferGeometry, c: Paint, opt: AddOptions = {}) => matte.add(g, c, B.hat, { ...opt, at: opt.at ? up.clone().multiply(opt.at) : up });
  const floppy: Bind = (_p, _u, v, set) => {
    const t = 1 - v, m = smooth(0.18, 0.5, t), e = smooth(0.5, 0.82, t);
    set(B.hat, 1 - m); set(B.hatMid, m * (1 - e)); set(B.hatTip, e);
  };
  /** A sharp fold where felt has collapsed, and the roll it pushes up above itself. */
  const crease = (t: number, where: number, deep: number) => -deep * Math.exp(-Math.abs(t - where) / 0.022) + deep * 0.55 * bump(t, where + 0.055, 0.032);
  /** v runs from the tip to the brim. It keeps its shape where the skull fills it; above, felt collapses in rings that never close on the same side. */
  const cone = (spine: P3[], radius: (t: number) => number, crush: (t: number, a: number) => number, paint: Paint) => {
    const g = lock([...spine].reverse(), (t) => radius(1 - t), { sides: [10, 16, 22][quality(s)], steps: [9, 17, 28][quality(s)], crisp: true, end: false, face: [0, 0.3, 1] }), P = g.attributes.position, U = g.attributes.uv;
    const mid = new Map<number, Vector3>(), n = new Map<number, number>(), p = new Vector3();
    for (let i = 0; i < P.count; i++) { const v = U.getY(i); const m = mid.get(v) ?? new Vector3(); m.add(p.fromBufferAttribute(P, i)); mid.set(v, m); n.set(v, (n.get(v) ?? 0) + 1); }
    for (const [v, m] of mid) m.divideScalar(n.get(v) ?? 1);
    for (let i = 0; i < P.count; i++) { const v = U.getY(i), m = mid.get(v); if (!m) continue; p.fromBufferAttribute(P, i).sub(m).multiplyScalar(1 + crush(1 - v, U.getX(i) * Math.PI * 2) * smooth(0.14, 0.32, 1 - v)).add(m); P.setXYZ(i, p.x, p.y, p.z); }
    g.computeVertexNormals();
    matte.add(g, paint, floppy, { at, mat: "cloth", fx: (o) => { o.w = FELT; } });
  };
  const brim = (wide: (a: number) => number, lift: (a: number, r: number) => number, thick: number, paint: Paint) =>
    put(grid(s(44, 14), s(10, 4), (u, v, o) => {
      const a = u * Math.PI * 2, t = v * Math.PI * 2, W = wide(a), mid = (R * 0.9 + W) / 2, half = (W - R * 0.9) / 2, c = -Math.cos(t), r = mid + c * half;
      o.set(Math.sin(a) * r, lift(a, clamp((c + 1) / 2)) + Math.sin(t) * thick, Math.cos(a) * r);
    }, true), paint, { mat: "cloth", fx: (o, _p, u, v) => { o.x = u * 1.9; o.y = (0.5 - Math.abs(v - 0.5)) * 0.24 - 0.095; o.w = FELT; } });
  const band = (h0: number, h1: number, r0: number, r1: number, paint: Paint, opt: AddOptions = HIDE) =>
    put(grid(s(34, 11), s(7, 4), (u, v, o) => { const a = u * Math.PI * 2, t = v * Math.PI * 2, c = -Math.cos(t), r = lerp(r1, r0, (c + 1) / 2) + Math.sin(t) * 0.0055 + 0.003; o.set(Math.sin(a) * r, lerp(h1, h0, (c + 1) / 2) + 0.005 * Math.sin(a * 2), Math.cos(a) * r); }, true), paint, { ...opt, fx: (o, _p, u, v) => { o.x = u * 1.45; o.y = Math.sin(v * Math.PI * 2) > 0 ? (Math.abs(Math.cos(v * Math.PI * 2)) - 0.72) * 0.022 : 9; } });

  if (id === "hat-crumple") {
    // Madder felt, rained on and sat on for thirty years.
    const main = new Color("#57332d"), dark = mix(main, "#120c0a", 0.62), worn = mix(main, "#a08a72", 0.3);
    const folds = (t: number, a: number) => crease(t, 0.22 + 0.035 * Math.sin(a + 2), 0.06 + 0.04 * Math.sin(a)) + crease(t, 0.37 + 0.045 * Math.sin(a + 4.4), 0.17 + 0.08 * Math.sin(a + 2)) + crease(t, 0.52 + 0.03 * Math.sin(a + 1), 0.2 + 0.1 * Math.sin(a + 4)) + crease(t, 0.68 + 0.03 * Math.sin(a + 5), 0.24) + crease(t, 0.83, 0.2) - 0.1 * bump(Math.sin(a * 0.5 + 0.6), 0, 0.22) * smooth(0.15, 0.4, t) + 0.035 * Math.sin(a * 3 + t * 8) * t;
    cone([[0, -0.012, 0], [0, 0.08, 0], [-0.006, 0.17, -0.014], [0.012, 0.26, -0.042], [0.06, 0.33, -0.076], [0.12, 0.345, -0.098], [0.172, 0.3, -0.108], [0.19, 0.235, -0.1]], (t) => lerp(0.23, 0.014, Math.pow(t, 1.25)), folds,
      (c, _p, u, v) => { const t = 1 - v, f = folds(t, u * Math.PI * 2); c.copy(main).lerp(worn, clamp(5 * f) + 0.35 * smooth(0.5, 1, t)).lerp(dark, clamp(-4 * f)).lerp(dark, 0.4 * smooth(0.1, 0, t)); });
    brim((a) => R * (1.66 + 0.09 * Math.sin(a * 2 + 0.6) + 0.02 * Math.sin(a * 7)), (a, r) => r * r * (0.036 * Math.sin(a * 2 + 0.3) + 0.012 * Math.sin(a * 5) - 0.026) - 0.006, 0.005, (c, _p, u, v) => c.copy(main).multiplyScalar(0.9 + 0.12 * Math.sin(u * 37)).lerp(dark, 0.75 * smooth(0.5, 0.62, v)).lerp(worn, 0.55 * bump(v, 0.5, 0.05)));
    band(0.006, 0.048, R * 1.0, R * 0.95, STUFF.saddle);
    const buckle = mat([R * 0.52, 0.027, R * 0.87], [-0.1, 0.54, 0]);
    put(ring(0.02, 0.0032, 4, 6), STUFF.brass, { ...BRASS, at: buckle.clone().multiply(mat([0, 0, 0.004], [Math.PI / 2, Math.PI / 4, 0], [1.25, 1, 1.25])) });
    put(lock([[-0.019, 0, 0.004], [0.021, 0, 0.006]], () => 0.0026, { sides: 5, steps: 3 }), STUFF.brass, { ...BRASS, at: buckle });
    // Two old feathers, their barbs parting at the edges.
    for (const [x0, long, wide, lean, c1, c2] of [[0.56, 0.17, 0.017, 0.5, "#3a3a2c", "#7a7150"], [0.64, 0.235, 0.0135, 0.75, "#2e2a28", "#8d8068"]] as const) {
      const g = lock([[R * x0, 0.015, R * 0.84], [R * (x0 + 0.2), 0.03 + long * 0.45, R * 0.84], [R * (x0 + 0.3 + lean * 0.3), 0.03 + long * 0.85, R * 0.66], [R * (x0 + 0.34 + lean * 0.6), 0.02 + long, R * 0.42]], (t) => 0.0016 + wide * Math.sin(Math.PI * Math.pow(t, 0.62)), { sides: s(8, 6), steps: s(12, 6), flat: 0.1, face: [0.5, 0, 1] }); g.deleteAttribute("flow");
      put(g, (c, _p, u, v) => c.set(c1).lerp(new Color(c2), 0.5 * v + 0.4 * smooth(0.55, 0.7, toothed(v * 9))).multiplyScalar(Math.abs(Math.sin(u * Math.PI * 2)) < 0.3 ? 1.5 : 1), { mat: "fur", fx: (o, _p, u, v) => { const x = Math.sin(u * Math.PI * 2), cut = 1 + 0.62 * Math.abs(x) * smooth(0.06, 0.2, v); o.set(x * 0.75 * cut, 0.66 * cut, 0, v * 34 - Math.abs(x) * 5); } });
    }
  } else if (id === "hat-lantern") {
    // Lamplighter's felt. Reaches up, thinks better of it, and bows forward to hold its lamp.
    const main = new Color("#26403c"), dark = mix(main, "#0b0f0f", 0.62), worn = mix(main, "#8d8a72", 0.28);
    const folds = (t: number, a: number) => crease(t, 0.24 + 0.03 * Math.sin(a + 2), 0.05 + 0.04 * Math.sin(a + 1)) + crease(t, 0.36 + 0.035 * Math.sin(a), 0.11 + 0.07 * Math.sin(a + 3)) + crease(t, 0.53 + 0.03 * Math.sin(a + 4), 0.14 + 0.06 * Math.sin(a)) + crease(t, 0.7 + 0.02 * Math.sin(a + 1), 0.09) - 0.07 * bump(Math.sin(a * 0.5 + 0.9), 0, 0.2) * smooth(0.15, 0.4, t) + 0.025 * Math.sin(a * 3 + t * 7) * t;
    cone([[0, -0.012, 0], [-0.006, 0.07, 0], [-0.012, 0.14, -0.014], [0.012, 0.2, -0.022], [0.07, 0.24, -0.01], [0.14, 0.248, 0.03], [0.195, 0.222, 0.066], [0.222, 0.182, 0.084]], (t) => lerp(0.23, 0.0085, Math.pow(t, 1.15)), folds,
      (c, _p, u, v) => { const t = 1 - v, f = folds(t, u * Math.PI * 2); c.copy(main).lerp(worn, clamp(6 * f) + 0.25 * smooth(0.4, 0.9, t)).lerp(dark, clamp(-5 * f)).lerp(new Color("#7a5a30"), 0.35 * smooth(0.86, 1, t)); });
    brim((a) => R * (1.58 + 0.12 * Math.cos(a) + 0.02 * Math.sin(a * 5)), (a, r) => r * r * (-0.038 + 0.05 * Math.abs(Math.sin(a)) + 0.006 * Math.sin(a * 4)) - 0.004, 0.005, (c, _p, u, v) => c.copy(main).multiplyScalar(0.9 + 0.1 * Math.sin(u * 31)).lerp(dark, 0.75 * smooth(0.5, 0.62, v)).lerp(worn, 0.5 * bump(v, 0.5, 0.05)));
    band(0.005, 0.04, R * 1.0, R * 0.96, "#4d3522");
    // Moth pin in tarnished brass.
    const pin = mat([-R * 0.32, 0.024, R * 0.975], [-0.08, -0.32, 0], 0.8);
    for (const e of quality(s) ? [1, -1] : []) { put(blob(0.02, 0.0125, 0.003, 10, 5, (p) => { p.y *= 1 + 0.4 * p.x * e; }), STUFF.brass, { ...BRASS, at: pin.clone().multiply(mat([e * 0.017, 0.006, 0.007], [0, e * -0.25, e * 0.45])) }); put(blob(0.0125, 0.0105, 0.003, 8, 5), "#8a6533", { ...BRASS, at: pin.clone().multiply(mat([e * 0.012, -0.0105, 0.007], [0, 0, e * -0.4])) }); }
    put(blob(0.0042, 0.018, 0.005, 7, 6), "#5a4022", { ...BRASS, at: pin.clone().multiply(mat([0, 0, 0.009])) });
    // The lamp: four panes, four posts, a vented cap and a live flame.
    const L = LAMP_DROP, lamp = (g: BufferGeometry, c: Paint, p: P3, r: P3 = [0, 0, 0], opt: AddOptions = BRASS) => matte.add(g, c, B.lamp, { ...opt, at: mat([0, 0, 0], [0, 0, 0], size).multiply(mat(p, r)) }), brass = STUFF.brass;
    for (let i = 0; i < (quality(s) ? 3 : 0); i++) lamp(ring(0.0062, 0.0014, 9, 4), brass, [0, -0.006 - i * 0.0095, 0], [Math.PI / 2, 0, i % 2 ? Math.PI / 2 : 0]);
    lamp(ring(0.0105, 0.002, 12, 5), brass, [0, -L + 0.064, 0], [Math.PI / 2, 0, 0]);
    lamp(grid(4, 5, (u, v, o) => { const a = u * Math.PI * 2 + Math.PI / 4, r = [0.004, 0.012, 0.014, 0.036, 0.038, 0.032][Math.round(v * 5)], y = [0.02, 0.016, 0.009, -0.004, -0.0085, -0.0085][Math.round(v * 5)]; o.set(Math.sin(a) * r, y, Math.cos(a) * r); }, true), "#8a6533", [0, -L + 0.039, 0]);
    lamp(grid(4, 3, (u, v, o) => { const a = u * Math.PI * 2 + Math.PI / 4, r = [0.031, 0.034, 0.034, 0.002][Math.round(v * 3)], y = [0.0045, 0.0025, -0.005, -0.006][Math.round(v * 3)]; o.set(Math.sin(a) * r, y, Math.cos(a) * r); }, true), "#8a6533", [0, -L - 0.034, 0]);
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + Math.PI / 4, x = Math.sin(a) * 0.028, z = Math.cos(a) * 0.028; lamp(lock([[x, 0.034, z], [x * 0.98, -0.034, z * 0.98]], () => 0.0021, { sides: 5, steps: 2 }), brass, [0, -L, 0]); }
    // Smoked glass lit from within: brightest round the flame.
    lamp(grid(4 * [2, 4, 5][quality(s)], [3, 5, 6][quality(s)], (u, v, o) => { const q = u * 4, i = Math.floor(q) % 4, t = q - Math.floor(q), a0 = (i * Math.PI) / 2 + Math.PI / 4, a1 = a0 + Math.PI / 2; o.set(lerp(Math.sin(a0), Math.sin(a1), t) * 0.0262, lerp(0.032, -0.031, v), lerp(Math.cos(a0), Math.cos(a1), t) * 0.0262); }, true), "#c06a22", [0, -L, 0], [0, 0, 0], { mat: "glaze", fx: (o, _p, u, v) => { const t = (u * 4) % 1; o.z = 0.35 + 2.1 * Math.exp(-(((t - 0.5) / 0.26) ** 2) - (((v - 0.62) / 0.26) ** 2)); } });
  } else {
    // Night-blue velvet, gathered, inside a thin old crown.
    const night = new Color("#1b2036");
    put(grid(s(44, 14), s(11, 4), (u, v, o) => {
      const a = u * Math.PI * 2, t = v * Math.PI * 0.52, gather = Math.pow(Math.abs(Math.sin(a * 6 + Math.sin(a * 2) * 0.5)), 0.6), puff = 0.985 + 0.05 * gather * Math.sin(t * 1.7);
      const out = Math.pow(Math.sin(t), 0.6) * R * puff; o.set(Math.sin(a) * out + 0.012 * Math.cos(t), 0.004 + Math.cos(t) * 0.19 * (1 - 0.12 * bump(t, 0, 0.3)) + 0.006 * gather * Math.sin(t * 2), Math.cos(a) * out);
    }, true), (c, _p, u, v) => { const a = u * Math.PI * 2; c.copy(night).multiplyScalar(0.55 + 0.75 * Math.pow(Math.abs(Math.sin(a * 6 + Math.sin(a * 2) * 0.5)), 0.6)).lerp(new Color("#4a5270"), 0.15 * smooth(0.6, 0, v)); }, { mat: "cloth", fx: (o) => { o.w = FELT; } });
    put(blob(0.011, 0.009, 0.011, 10, 6), STUFF.gold, { ...BRASS, at: mat([0.012, 0.172, 0]) });
    put(grid(s(36, 12), s(7, 4), (u, v, o) => { const a = u * Math.PI * 2, t = v * Math.PI * 2, r = R * 1.005 + Math.sin(t) * 0.0045 + 0.0055; o.set(Math.sin(a) * r, 0.016 + Math.cos(t) * 0.0165 * (Math.abs(Math.cos(t)) > 0.8 ? 1 : 0.94), Math.cos(a) * r); }, true), (c, _p, u) => c.set(STUFF.gold).multiplyScalar(0.8 + 0.25 * Math.sin(u * 90) * Math.sin(u * 33)), BRASS);
    for (const y of [0.0325, 0.001]) put(ring(R * 1.012, 0.003, s(36, 12), 3), STUFF.gold, { ...BRASS, at: mat([0, y, 0]) });
    // Rays of uneven height, each ending in a small cold star.
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2, tall = i === 0 ? 0.125 : i % 2 ? 0.036 : 0.072 + 0.014 * Math.sin(i * 2.4), x = Math.sin(a), z = Math.cos(a), r = R * 1.012;
      put(lock([[x * r, 0.026, z * r], [x * (r + 0.007), 0.034 + tall * 0.5, z * (r + 0.007)], [x * (r + 0.016), 0.034 + tall, z * (r + 0.016)]], (t) => (i % 2 ? 0.006 : 0.0098) * Math.pow(1 - t * 0.9, 0.8), { sides: s(6, 3), steps: s(5, 2), flat: 0.32, face: [x, 0.1, z] }), STUFF.gold, BRASS);
      if (i && quality(s) === 0) continue;
      if (i % 2 === 0) star(matte, i === 0 ? 0.017 : 0.0095, "#b9b49c", B.hat, up.clone().multiply(mat([x * (r + 0.016), 0.037 + tall, z * (r + 0.016)], [0, a, 0.2 * i])), i === 0 ? 1.1 : 0.7);
      else put(blob(0.0052, 0.0052, 0.004, 8, 5), i % 4 === 1 ? "#4a1614" : "#20304a", { mat: "glaze", fx: lit(0.25), at: mat([x * (r + 0.009), 0.0165, z * (r + 0.009)], [0, a, 0]) });
    }
    for (let i = 0; i < [0, 6, 9][quality(s)]; i++) { const a = i * 2.4, t = 0.5 + 0.75 * ((i * 0.37) % 1); const out = Math.pow(Math.sin(t), 0.6) * R * 1.03; star(matte, 0.0055, "#9c9478", B.hat, up.clone().multiply(mat([Math.sin(a) * out + 0.012 * Math.cos(t), 0.006 + Math.cos(t) * 0.19, Math.cos(a) * out], [-1.2 + t, a, 0], [1, 1, 0.5])), 0.45); }
    put(blob(0.0125, 0.0155, 0.0075, s(12, 8), 7), "#a9b3b8", { mat: "glaze", fx: lit(0.4), at: mat([0, 0.018, R * 1.005 + 0.013]) });
  }
}
/** Small five-armed star, facing +Z. */
function star(into: Batch, r: number, c: Paint, bind: Bind, at: Matrix4, power = 0): void {
  into.add(grid(10, 3, (u, v, o) => {
    const a = u * Math.PI * 2, t = v * Math.PI, k = Math.sin(t) * r * (0.64 - 0.4 * Math.cos(a * 5));
    o.set(Math.sin(a) * k, -Math.cos(a) * k, Math.cos(t) * r * 0.3);
  }, true), c, bind, { at, mat: "brass", fx: lit(power) });
}
/** Comet and curved tail lying on a circle. uv.y runs from head to last spark. */
export function cometShape(radius: number, s: Kit["s"], size = 1): BufferGeometry {
  const pts: P3[] = [];
  for (let i = 0; i <= 14; i++) { const a = -0.15 * i; pts.push([Math.sin(a) * radius, 0.012 * Math.sin(i * 0.7), Math.cos(a) * radius]); }
  return lock(pts, (t) => size * (0.021 * Math.pow(1 - t, 1.1) + 0.0015), { sides: s(12, 7), steps: s(38, 22) });
}

export function buildScarf(k: Kit, b: Body, id: "scarf-candy" | "scarf-aurora"): void {
  const aurora = id === "scarf-aurora";
  once(`${id}${b.height}${quality(k.s)}`, [k.matte, aurora ? k.weave : k.matte], [[B.chest, k.unchest.clone().invert()]], ([matte, into]) => makeScarf(matte, into, k.s, b, aurora));
}
/** Two turns about the neck, the second slacker, and a tail before and behind. */
function makeScarf(matte: Batch, into: Batch, s: Kit["s"], b: Body, aurora: boolean): void {
  const coal = new Color("#22262c"), toffee = ["#5c3a20", "#6e4a2b", "#4a2d1a"].map((c) => new Color(c)), cream = new Color("#a8987a"), W = aurora ? 0.052 : 0.048, p = new Vector3(), q = new Vector3(), /** Under 1 knits with thicker wool. */ yarn = aurora ? 1 : 0.6;
  /** Humbug: boiled toffee with cream pulled through it, in stripes no two of which are as wide. x in metres. */
  const PULLED = [0.04, 0.015, 0.031, 0.019, 0.036, 0.016, 0.027, 0.022], stripe = (x: number) => { let i = 0, d = ((x % 0.206) + 0.206) % 0.206; while (d >= PULLED[i] && i < 7) d -= PULLED[i++]; return i % 2 ? cream : toffee[(i / 2) % 3]; };
  // It rises with the neck when the head turns, but mostly stays on the shoulders.
  const on: Bind = (v, _u, _v, set) => { const up = 0.45 * smooth(b.neckY - 0.03, b.neckY + 0.04, v.y); set(B.neck, up); set(B.chest, 1 - up); };
  /** One turn: a flat band, folded lengthwise and crushed, lying `out` metres off the neck with its middle `low` below the base of it, slumping `droop` at the front. */
  const wrap = (out: number, low: number, droop: number, tall: number, thick: number, phase: number) => {
    const each = [1, 2, 3][quality(s)], nu = 12 * each;
    into.add(grid(nu, [5, 7, 10][quality(s)], (u, v, o) => {
      const t = v * Math.PI * 2, a = u * Math.PI * 2 + (aurora ? 0 : 0.16 * Math.cos(t) + 0.05 * Math.sin(u * 44)), front = (1 + Math.cos(a - 0.35)) / 2, y = b.neckY - low - droop * front * front + 0.016 * (1 - front) + 0.004 * Math.sin(a * 3 + phase) + 0.003 * Math.sin(a * 7 + phase * 2);
      torsoAt(b, a, Math.max(y, b.neckY - 0.03), out, p); torsoAt(b, a, Math.max(y, b.neckY - 0.03) + 0.02, out, q);
      // Slack at the front stands away from the throat, and the band leans with the shoulder it lies on.
      const r = Math.hypot(p.x, p.z), lean = clamp((r - Math.hypot(q.x, q.z)) / 0.02, 0, 1.1) * 0.6, c = Math.cos(t), n = Math.sin(t), pinch = 1 + 0.13 * Math.sin(a * 5 + phase * 2) + 0.07 * Math.sin(a * 11 + phase);
      const fold = 1 + 0.16 * Math.cos(t * 5 + Math.sin(a * 2 + phase) * 1.4) * Math.max(0, n), h = Math.sign(c) * Math.pow(Math.abs(c), 0.8) * tall * pinch, w = n * thick * fold * (1.1 - 0.1 * pinch) + 0.012 * droop * 20 * front * front;
      const R = (r + w - h * lean) / r; o.set(p.x * R, y + h + n * thick * lean * 0.5, p.z * R);
    }, true), (c, _p, u, v) => { if (aurora) c.copy(coal); else c.copy(stripe(u * 0.55 + phase * 0.07)); const t = v * Math.PI * 2; c.multiplyScalar(0.55 + 0.45 * smooth(-0.3, 0.6, Math.sin(t)) - 0.14 * Math.max(0, -Math.cos(t * 5 + Math.sin(u * Math.PI * 4 + phase) * 1.4))); }, on,
      { crisp: !aurora, mat: "cloth", fx: (o, _p, u, v) => { o.set(u * 0.55 * yarn, v * 2 * (tall + thick) * 1.6 * yarn, 0, 2); } });
  };
  wrap(0.016, -0.004, 0.012, 0.025, 0.012, 0); wrap(0.034, 0.022, 0.03, 0.027, 0.013, 1); if (aurora && quality(s)) wrap(0.05, 0.046, 0.034, 0.022, 0.012, 3);
  const chain = (end: "f" | "b"): Bind => {
    const first = B[`${end}0`];
    return (_p, _u, t, set) => { const x = t * 5, i = Math.min(4, Math.floor(x)), f = x - i, w = i === 0 ? 0 : 0.5 * (1 - smooth(0, 0.5, f)), n = i === 4 ? 0 : 0.5 * smooth(0.5, 1, f); set(first + i, 1 - w - n); if (w) set(first + i - 1, w); if (n) set(first + i + 1, n); };
  };
  for (const end of ["f", "b"] as const) {
    const pts: P3[] = [], n = 8; let long = 0;
    // It starts inside the slacker turn.
    for (let i = 0; i <= n; i++) { if (i) tailPoint(b, end, lerp(0.06, 1, (i - 1) / (n - 1)), p); else torsoAt(b, end === "f" ? 0.5 : Math.PI - 0.45, b.neckY - 0.04, 0.03, p); const at: P3 = [p.x, p.y, p.z]; if (i) long += Math.hypot(at[0] - pts[i - 1][0], at[1] - pts[i - 1][1], at[2] - pts[i - 1][2]); pts.push(at); }
    const face: P3 = end === "f" ? [0.55, 0.1, 0.8] : [0.5, 0.1, -0.85], rows = [12, 18, 34][quality(s)], sides = [4, 6, 9][quality(s)], X = new Vector3(), T = new Vector3(), Z = new Vector3(), at = (t: number, o: Vector3) => { const x = t * n, i = Math.min(n - 1, Math.floor(x)), f = x - i; return o.set(lerp(pts[i][0], pts[i + 1][0], f), lerp(pts[i][1], pts[i + 1][1], f), lerp(pts[i][2], pts[i + 1][2], f)); };
    into.add(grid(sides, rows, (u, t, o) => {
      // The rows themselves lie aslant, so each stripe keeps a clean edge.
      if (!aurora) t = clamp(t + 0.07 * Math.sin(u * Math.PI * 2) * Math.sin(t * Math.PI));
      at(t, o); at(Math.min(1, t + 0.05), T).sub(at(Math.max(0, t - 0.05), q)).normalize(); Z.set(...face).addScaledVector(T, -Z.dot(T)).normalize(); X.crossVectors(Z, T).normalize();
      const a = u * Math.PI * 2, c = Math.cos(a), x = Math.sin(a), wide = W * (0.72 + 0.28 * smooth(0, 0.35, t) + 0.03 * Math.sin(t * 19)), curl = 0.008 * (x * x - 0.4) * Math.sin(t * 7 + 1) + 0.006 * Math.cos(x * 5 + t * 3) * smooth(0.9, 0, t);
      o.addScaledVector(X, Math.sign(x) * Math.pow(Math.abs(x), 0.75) * wide).addScaledVector(Z, c * 0.0065 + curl);
    }, true), (c, _p, u, t) => { if (aurora) c.copy(coal); else c.copy(stripe(t * long)); c.multiplyScalar(0.84 + 0.16 * Math.cos(u * Math.PI * 4)); }, chain(end), { crisp: !aurora, mat: "cloth", fx: (o, _p, u, t) => { o.set(t * long * yarn, Math.sin(u * Math.PI * 2) * W * yarn, 0, 2); } });
    // Fringe: twisted ends of the wool itself.
    const last = pts[n], out = Math.sign(last[2]) || 1, side = new Vector3(face[2], 0, -face[0]).normalize(), m = [0, 4, 12][quality(s)], tip: Bind = (_p, _u, _v, set) => set(B[`${end}4`], 1);
    for (let i = 0; i < m; i++) {
      const o = lerp(-0.94, 0.94, i / (m - 1)) * W, x = last[0] + side.x * o, z = last[2] + side.z * o, dr = (aurora ? 0.004 : 0.008) * Math.sin(i * 3.1), drop = aurora ? 0.046 + 0.008 * Math.sin(i * 5) : 0.045 + 0.022 * Math.sin(i * 5) + 0.008 * Math.sin(i * 2.3);
      matte.add(lock([[x, last[1] + 0.008, z], [x + dr, last[1] - drop * 0.48, z + 0.002 * out], [x - dr, last[1] - drop, z]], (t) => (aurora ? 0.0036 : 0.0046) * (1 - 0.4 * t), { sides: 4, steps: 3 }), aurora ? (i % 3 === 1 ? "#4c665e" : "#2b3138") : i % 3 === 1 ? cream : toffee[i % 2], tip, { mat: "fur", strands: 3 });
    }
  }
}
