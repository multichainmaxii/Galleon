/** Hats and scarves. Hats are modelled in hat space (origin on the brim plane), scarves in body space. */
import { BufferGeometry, Color, Matrix4, Vector3 } from "three";
import { STUFF } from "./dye";
import { B, hatRadius, tailPoint, type Body } from "./rig";
import { blob, bump, clamp, grid, lerp, lit, lock, mat, mix, pad, ring, smooth, type AddOptions, type Batch, type Bind, type Kit, type P3, type Paint } from "./sculpt";

export type HatId = "hat-crumple" | "hat-lantern" | "hat-comet";
/** Hats are drawn for a head 0.23 m in radius and scaled to fit; this is the drawing size. */
const DRAWN = 0.23;
export const hatScale = (b: Body) => hatRadius(b) / DRAWN;
/** Where each hat bends: middle, tip, and the lamp hook. */
export const HAT_BENDS: Record<HatId, [P3, P3, P3]> = {
  "hat-crumple": [[0.005, 0.13, -0.015], [0.06, 0.29, -0.06], [0.2, 0.25, -0.05]],
  "hat-lantern": [[-0.01, 0.16, -0.02], [0.05, 0.36, -0.03], [0.265, 0.325, 0.085]],
  "hat-comet": [[0, 0.06, 0], [0, 0.12, 0], [0, 0.18, 0]],
};
export const HAT_TOP: Record<HatId, number> = { "hat-crumple": 0.36, "hat-lantern": 0.43, "hat-comet": 0.24 };
export const LAMP_DROP = 0.1;
const FELT: AddOptions = { mat: "cloth" }, BRASS: AddOptions = { mat: "brass" }, HIDE: AddOptions = { mat: "leather" };

export function buildHat({ matte, s }: Kit, b: Body, id: HatId, hatWorld: Matrix4): void {
  const R = DRAWN, size = hatScale(b), up = mat([0, 0, 0], [0, 0, 0], size), at = hatWorld.clone().multiply(up);
  const put = (g: BufferGeometry, c: Paint, opt: AddOptions = {}, bone: number = B.hat) => matte.add(g, c, bone, { ...opt, at: opt.at ? up.clone().multiply(opt.at) : up });
  const floppy: Bind = (_p, _u, v, set) => {
    const t = 1 - v, m = smooth(0.18, 0.5, t), e = smooth(0.5, 0.82, t);
    set(B.hat, 1 - m); set(B.hatMid, m * (1 - e)); set(B.hatTip, e);
  };
  /** v runs from the tip to the brim. Felt collapses in rings that never close on the same side. */
  const cone = (spine: P3[], radius: (t: number) => number, crush: (t: number, a: number) => number, paint: Paint) => {
    const g = lock([...spine].reverse(), (t) => radius(1 - t), { sides: s(40, 20), steps: s(46, 24), end: false, face: [0, 0.3, 1] }), P = g.attributes.position, U = g.attributes.uv;
    const mid = new Map<number, Vector3>(), n = new Map<number, number>(), p = new Vector3();
    for (let i = 0; i < P.count; i++) { const v = U.getY(i); const m = mid.get(v) ?? new Vector3(); m.add(p.fromBufferAttribute(P, i)); mid.set(v, m); n.set(v, (n.get(v) ?? 0) + 1); }
    for (const [v, m] of mid) m.divideScalar(n.get(v) ?? 1);
    for (let i = 0; i < P.count; i++) { const v = U.getY(i), m = mid.get(v); if (!m) continue; p.fromBufferAttribute(P, i).sub(m).multiplyScalar(1 + crush(1 - v, U.getX(i) * Math.PI * 2)).add(m); P.setXYZ(i, p.x, p.y, p.z); }
    g.computeVertexNormals();
    matte.add(g, paint, floppy, { at, ...FELT });
  };
  const brim = (wide: (a: number) => number, lift: (a: number, r: number) => number, thick: number, paint: Paint) =>
    put(grid(s(64, 32), s(16, 10), (u, v, o) => {
      const a = u * Math.PI * 2, t = v * Math.PI * 2, W = wide(a), mid = (R * 0.9 + W) / 2, half = (W - R * 0.9) / 2, c = -Math.cos(t), r = mid + c * half;
      o.set(Math.sin(a) * r, lift(a, clamp((c + 1) / 2)) + Math.sin(t) * thick, Math.cos(a) * r);
    }, true), paint, { mat: "cloth", fx: (o, _p, u, v) => { o.x = u * 1.9; o.y = (0.5 - Math.abs(v - 0.5)) * 0.24 - 0.095; } });
  const band = (h0: number, h1: number, r0: number, r1: number, paint: Paint, opt: AddOptions = HIDE) =>
    put(grid(s(48, 26), 7, (u, v, o) => { const a = u * Math.PI * 2, t = v * Math.PI * 2, c = -Math.cos(t), r = lerp(r1, r0, (c + 1) / 2) + Math.sin(t) * 0.0055 + 0.003; o.set(Math.sin(a) * r, lerp(h1, h0, (c + 1) / 2) + 0.005 * Math.sin(a * 2), Math.cos(a) * r); }, true), paint, { ...opt, fx: (o, _p, u, v) => { o.x = u * 1.45; o.y = Math.sin(v * Math.PI * 2) > 0 ? (Math.abs(Math.cos(v * Math.PI * 2)) - 0.72) * 0.022 : 9; } });

  if (id === "hat-crumple") {
    // Madder felt, rained on and sat on for thirty years.
    const main = new Color("#5a3430"), dark = mix(main, "#120c0a", 0.62), worn = mix(main, "#a08a72", 0.32);
    const ringAt = (t: number, a: number, at0: number, tilt: number) => bump(t, at0 + tilt * Math.sin(a + at0 * 9), 0.028);
    const folds = (t: number, a: number) => -0.17 * ringAt(t, a, 0.26, 0.03) + 0.08 * ringAt(t, a, 0.33, 0.03) - 0.24 * ringAt(t, a, 0.45, 0.04) + 0.1 * ringAt(t, a, 0.52, 0.04) - 0.28 * ringAt(t, a, 0.66, 0.03) + 0.1 * ringAt(t, a, 0.73, 0.03) - 0.2 * ringAt(t, a, 0.84, 0.02) + 0.03 * Math.sin(a * 3 + t * 8) * t;
    cone([[0, -0.012, 0], [0, 0.07, 0], [0.006, 0.15, -0.015], [0.03, 0.235, -0.045], [0.09, 0.295, -0.06], [0.16, 0.29, -0.055], [0.207, 0.235, -0.045], [0.212, 0.185, -0.035]], (t) => lerp(0.228, 0.016, Math.pow(t, 0.8)), folds,
      (c, _p, u, v) => { const t = 1 - v, f = folds(t, u * Math.PI * 2); c.copy(main).lerp(worn, clamp(5 * f) + 0.35 * smooth(0.5, 1, t)).lerp(dark, clamp(-4 * f)).lerp(dark, 0.4 * smooth(0.1, 0, t)); });
    brim((a) => R * (1.66 + 0.09 * Math.sin(a * 2 + 0.6) + 0.02 * Math.sin(a * 7)), (a, r) => r * r * (0.036 * Math.sin(a * 2 + 0.3) + 0.012 * Math.sin(a * 5) - 0.022) - 0.006, 0.0065, (c, _p, u, v) => c.copy(main).multiplyScalar(0.9 + 0.12 * Math.sin(u * 37)).lerp(dark, 0.75 * smooth(0.5, 0.62, v)).lerp(worn, 0.55 * bump(v, 0.5, 0.05)));
    band(0.006, 0.048, R * 1.0, R * 0.95, STUFF.saddle);
    const buckle = mat([R * 0.52, 0.027, R * 0.87], [-0.1, 0.54, 0]);
    put(ring(0.02, 0.0032, 4, 6), STUFF.brass, { ...BRASS, at: buckle.clone().multiply(mat([0, 0, 0.004], [Math.PI / 2, Math.PI / 4, 0], [1.25, 1, 1.25])) });
    put(lock([[-0.019, 0, 0.004], [0.021, 0, 0.006]], () => 0.0026, { sides: 5, steps: 3 }), STUFF.brass, { ...BRASS, at: buckle });
    // One opinionated leaf, long since dry, and the quill it came with.
    for (const [x0, l, r, bend, c1, c2] of [[0.58, 0.13, 0.017, 0.35, "#4b4a2a", "#7a6b3c"], [0.66, 0.19, 0.0125, 0.55, "#4a4238", "#8d8068"]] as const) put(lock([[R * x0, 0.02, R * 0.82], [R * (x0 + 0.24), 0.03 + l * 0.5, R * 0.74], [R * (x0 + 0.3 + bend * 0.5), 0.03 + l, R * 0.45]], (t) => 0.002 + r * Math.sin(Math.PI * Math.pow(t, 0.75)), { sides: s(8, 6), steps: s(12, 8), flat: 0.14, face: [0.6, 0, 1] }), (c, _p, u, v) => c.set(c1).lerp(new Color(c2), v * 0.7).multiplyScalar(Math.abs(u - 0.0) < 0.07 || u > 0.93 ? 1.35 : 0.9 + 0.2 * Math.sin(v * 60)), { mat: "fur", strands: 16 });
    put(pad(0.026, 0.024, 0.0035, s(14, 9), 4), "#6b5236", { at: mat([-R * 0.5, 0.115, R * 0.66], [-0.5, -0.62, 0.2]), mat: "cloth", fx: (o, p) => { o.x = Math.atan2(p.y, p.x) * 0.025; o.y = Math.max(Math.abs(p.x), Math.abs(p.y)) - 0.02; } });
  } else if (id === "hat-lantern") {
    // Lamplighter's felt. Reaches up, thinks better of it, and bows forward to hold its lamp.
    const main = new Color("#26403c"), dark = mix(main, "#0b0f0f", 0.62), worn = mix(main, "#8d8a72", 0.28), tip = HAT_BENDS[id][2];
    const folds = (t: number, a: number) => -0.13 * bump(t, 0.25 + 0.025 * Math.sin(a + 2), 0.025) + 0.05 * bump(t, 0.31 + 0.025 * Math.sin(a + 2), 0.03) - 0.16 * bump(t, 0.42 + 0.03 * Math.sin(a), 0.025) + 0.05 * bump(t, 0.48 + 0.03 * Math.sin(a), 0.03) - 0.12 * bump(t, 0.6 + 0.02 * Math.sin(a + 4), 0.02) + 0.025 * Math.sin(a * 3 + t * 7) * t;
    cone([[0, -0.012, 0], [-0.008, 0.09, 0], [-0.015, 0.2, -0.018], [0.012, 0.32, -0.03], [0.08, 0.405, -0.012], [0.18, 0.41, 0.036], [0.25, 0.37, 0.07], tip], (t) => lerp(0.228, 0.0085, Math.pow(t, 0.66)), folds,
      (c, _p, u, v) => { const t = 1 - v, f = folds(t, u * Math.PI * 2); c.copy(main).lerp(worn, clamp(6 * f) + 0.25 * smooth(0.4, 0.9, t)).lerp(dark, clamp(-5 * f)).lerp(new Color("#7a5a30"), 0.35 * smooth(0.86, 1, t)); });
    brim((a) => R * (1.58 + 0.12 * Math.cos(a) + 0.02 * Math.sin(a * 5)), (a, r) => r * r * (-0.038 + 0.05 * Math.abs(Math.sin(a)) + 0.006 * Math.sin(a * 4)) - 0.004, 0.0062, (c, _p, u, v) => c.copy(main).multiplyScalar(0.9 + 0.1 * Math.sin(u * 31)).lerp(dark, 0.75 * smooth(0.5, 0.62, v)).lerp(worn, 0.5 * bump(v, 0.5, 0.05)));
    band(0.005, 0.04, R * 1.0, R * 0.96, "#4d3522");
    // Moth pin in tarnished brass.
    const pin = mat([-R * 0.32, 0.032, R * 0.975], [-0.08, -0.32, 0]);
    for (const e of [1, -1]) { put(blob(0.02, 0.0125, 0.003, 10, 5, (p) => { p.y *= 1 + 0.4 * p.x * e; }), STUFF.brass, { ...BRASS, at: pin.clone().multiply(mat([e * 0.017, 0.006, 0.007], [0, e * -0.25, e * 0.45])) }); put(blob(0.0125, 0.0105, 0.003, 8, 5), "#8a6533", { ...BRASS, at: pin.clone().multiply(mat([e * 0.012, -0.0105, 0.007], [0, 0, e * -0.4])) }); }
    put(blob(0.0042, 0.018, 0.005, 7, 6), "#5a4022", { ...BRASS, at: pin.clone().multiply(mat([0, 0, 0.009])) });
    // The lamp: four panes, four posts, a vented cap and a live flame.
    const L = LAMP_DROP, lamp = (g: BufferGeometry, c: Paint, p: P3, r: P3 = [0, 0, 0], opt: AddOptions = BRASS) => put(g, c, { ...opt, at: mat(p, r) }, B.lamp), brass = STUFF.brass;
    for (let i = 0; i < 3; i++) lamp(ring(0.0062, 0.0014, 9, 4), brass, [0, -0.006 - i * 0.0095, 0], [Math.PI / 2, 0, i % 2 ? Math.PI / 2 : 0]);
    lamp(ring(0.0105, 0.002, 12, 5), brass, [0, -L + 0.064, 0], [Math.PI / 2, 0, 0]);
    lamp(grid(4, 5, (u, v, o) => { const a = u * Math.PI * 2 + Math.PI / 4, r = [0.004, 0.012, 0.014, 0.036, 0.038, 0.032][Math.round(v * 5)], y = [0.02, 0.016, 0.009, -0.004, -0.0085, -0.0085][Math.round(v * 5)]; o.set(Math.sin(a) * r, y, Math.cos(a) * r); }, true), "#8a6533", [0, -L + 0.039, 0]);
    lamp(grid(4, 3, (u, v, o) => { const a = u * Math.PI * 2 + Math.PI / 4, r = [0.031, 0.034, 0.034, 0.002][Math.round(v * 3)], y = [0.0045, 0.0025, -0.005, -0.006][Math.round(v * 3)]; o.set(Math.sin(a) * r, y, Math.cos(a) * r); }, true), "#8a6533", [0, -L - 0.034, 0]);
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + Math.PI / 4, x = Math.sin(a) * 0.028, z = Math.cos(a) * 0.028; lamp(lock([[x, 0.034, z], [x * 0.98, -0.034, z * 0.98]], () => 0.0021, { sides: 5, steps: 2 }), brass, [0, -L, 0]); }
    // Smoked glass lit from within: brightest round the flame.
    lamp(grid(4 * 5, 6, (u, v, o) => { const q = u * 4, i = Math.floor(q) % 4, t = q - Math.floor(q), a0 = (i * Math.PI) / 2 + Math.PI / 4, a1 = a0 + Math.PI / 2; o.set(lerp(Math.sin(a0), Math.sin(a1), t) * 0.0262, lerp(0.032, -0.031, v), lerp(Math.cos(a0), Math.cos(a1), t) * 0.0262); }, true), "#c06a22", [0, -L, 0], [0, 0, 0], { mat: "glaze", fx: (o, _p, u, v) => { const t = (u * 4) % 1; o.z = 0.35 + 2.1 * Math.exp(-(((t - 0.5) / 0.26) ** 2) - (((v - 0.62) / 0.26) ** 2)); } });
  } else {
    // Night-blue velvet, gathered, inside a thin old crown.
    const night = new Color("#1b2036");
    put(grid(s(48, 26), s(18, 10), (u, v, o) => {
      const a = u * Math.PI * 2, t = v * Math.PI * 0.52, gather = Math.pow(Math.abs(Math.sin(a * 6 + Math.sin(a * 2) * 0.5)), 0.6), puff = 0.95 + 0.075 * gather * Math.sin(t * 1.7);
      o.set(Math.sin(a) * Math.sin(t) * R * puff + 0.012 * Math.cos(t), 0.004 + Math.cos(t) * 0.125 * (1 - 0.3 * bump(t, 0, 0.3)) + 0.006 * gather * Math.sin(t * 2), Math.cos(a) * Math.sin(t) * R * puff);
    }, true), (c, _p, u, v) => { const a = u * Math.PI * 2; c.copy(night).multiplyScalar(0.55 + 0.75 * Math.pow(Math.abs(Math.sin(a * 6 + Math.sin(a * 2) * 0.5)), 0.6)).lerp(new Color("#4a5270"), 0.15 * smooth(0.6, 0, v)); }, FELT);
    put(blob(0.011, 0.009, 0.011, 10, 6), STUFF.gold, { ...BRASS, at: mat([0.012, 0.094, 0]) });
    put(grid(s(56, 30), 8, (u, v, o) => { const a = u * Math.PI * 2, t = v * Math.PI * 2, r = R * 1.005 + Math.sin(t) * 0.0045 + 0.0055; o.set(Math.sin(a) * r, 0.016 + Math.cos(t) * 0.0165 * (Math.abs(Math.cos(t)) > 0.8 ? 1 : 0.94), Math.cos(a) * r); }, true), (c, _p, u) => c.set(STUFF.gold).multiplyScalar(0.8 + 0.25 * Math.sin(u * 90) * Math.sin(u * 33)), BRASS);
    for (const y of [0.0325, 0.001]) put(ring(R * 1.012, 0.0034, s(56, 30), 5), STUFF.gold, { ...BRASS, at: mat([0, y, 0]) });
    // Rays of uneven height, each ending in a small cold star.
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2, tall = i === 0 ? 0.125 : i % 2 ? 0.036 : 0.072 + 0.014 * Math.sin(i * 2.4), x = Math.sin(a), z = Math.cos(a), r = R * 1.012;
      put(lock([[x * r, 0.026, z * r], [x * (r + 0.007), 0.034 + tall * 0.5, z * (r + 0.007)], [x * (r + 0.016), 0.034 + tall, z * (r + 0.016)]], (t) => (i % 2 ? 0.0075 : 0.0125) * Math.pow(1 - t * 0.9, 0.8), { sides: s(7, 5), steps: s(7, 5), flat: 0.32, face: [x, 0.1, z] }), STUFF.gold, BRASS);
      if (i % 2 === 0) star(matte, i === 0 ? 0.017 : 0.0095, "#b9b49c", B.hat, up.clone().multiply(mat([x * (r + 0.016), 0.037 + tall, z * (r + 0.016)], [0, a, 0.2 * i])), i === 0 ? 1.1 : 0.7);
      else put(blob(0.0052, 0.0052, 0.004, 8, 5), i % 4 === 1 ? "#4a1614" : "#20304a", { mat: "glaze", fx: lit(0.25), at: mat([x * (r + 0.009), 0.0165, z * (r + 0.009)], [0, a, 0]) });
    }
    for (let i = 0; i < 9; i++) { const a = i * 2.4, t = 0.5 + 0.75 * ((i * 0.37) % 1); star(matte, 0.0055, "#9c9478", B.hat, up.clone().multiply(mat([Math.sin(a) * Math.sin(t) * R * 1.015 + 0.012 * Math.cos(t), 0.006 + Math.cos(t) * 0.127, Math.cos(a) * Math.sin(t) * R * 1.015], [-1.2 + t, a, 0], [1, 1, 0.5])), 0.45); }
    put(blob(0.0125, 0.0155, 0.0075, s(12, 8), 7), "#a9b3b8", { mat: "glaze", fx: lit(0.4), at: mat([0, 0.018, R * 1.005 + 0.013]) });
  }
}
/** Small five-armed star, facing +Z. */
export function star(into: Batch, r: number, c: Paint, bind: Bind, at: Matrix4, power = 0): void {
  into.add(grid(20, 4, (u, v, o) => {
    const a = u * Math.PI * 2, t = v * Math.PI, k = Math.sin(t) * r * (0.64 - 0.36 * Math.cos(a * 5));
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
  const { s } = k, aurora = id === "scarf-aurora", into = aurora ? k.weave : k.matte, coal = new Color("#22262c");
  const red = new Color("#5c2a26"), cream = new Color("#a3967a"), moss = new Color("#3f4a38");
  const stripe = (x: number) => { const n = ((Math.floor(x) % 4) + 4) % 4; return n === 0 ? red : n === 2 ? moss : cream; };
  const neck = Math.max(b.radii[0] + 0.035, b.head.w * 0.62), W = aurora ? 0.062 : 0.056;
  /** Loose turns of knitting, slumped and pinched, each lying on the last. */
  const wrap = (r: number, y: number, tilt: number, tube: number, phase: number) => {
    const turn = mat([0, y, 0.006], [tilt, 0, tilt * 0.6]), nu = s(64, 34);
    into.add(ring(r, tube, nu, s(14, 8), (a) => ({ y: 0.01 * Math.sin(a * 2 + phase) + 0.004 * Math.sin(a * 7 + phase), k: 1 + 0.1 * Math.sin(a * 5 + phase * 2) + 0.06 * Math.sin(a * 13 + phase) }), 0.92, 0.95), (c, p, _u, v) => { if (aurora) c.copy(coal); else c.copy(stripe((Math.atan2(p.x, p.z) / Math.PI + 1) * 6 + phase)); c.multiplyScalar(0.62 + 0.45 * smooth(0.95, 0.4, Math.abs(v - 0.25) * 2)); }, B.chest,
      { at: k.unchest.clone().multiply(turn), crisp: !aurora, mat: "cloth", fx: (o, _p, u, v) => { o.set(u * r * 6.28, v * tube * 6.28, 0, 2); } });
  };
  wrap(neck + 0.032, b.neckY - 0.012, 0.09, 0.036, 0); wrap(neck + 0.014, b.neckY + 0.034, -0.07, 0.032, 1.7); if (aurora) wrap(neck + 0.045, b.neckY - 0.045, 0.02, 0.028, 3.1);
  const v = new Vector3();
  const chain = (end: "f" | "b"): Bind => {
    const first = B[`${end}0`];
    return (_p, _u, t, set) => { const x = t * 5, i = Math.min(4, Math.floor(x)), f = x - i, w = i === 0 ? 0 : 0.5 * (1 - smooth(0, 0.5, f)), n = i === 4 ? 0 : 0.5 * smooth(0.5, 1, f); set(first + i, 1 - w - n); if (w) set(first + i - 1, w); if (n) set(first + i + 1, n); };
  };
  for (const end of ["f", "b"] as const) {
    const pts: P3[] = [], n = 8; let long = 0;
    for (let i = 0; i <= n; i++) { tailPoint(b, end, i / n, v); const p: P3 = [v.x, v.y, v.z]; if (i) long += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1], p[2] - pts[i - 1][2]); pts.push(p); }
    const face: P3 = end === "f" ? [0.55, 0.1, 0.8] : [0.5, 0.1, -0.85];
    into.add(lock(pts, (t) => W * (0.62 + 0.38 * smooth(0, 0.3, t) + 0.03 * Math.sin(t * 19)), { sides: s(16, 10), steps: s(44, 24), flat: 0.15, face, crisp: !aurora, end: false }), (c, _p, u, t) => { if (aurora) c.copy(coal); else c.copy(stripe(t * 9 + 0.5)); c.multiplyScalar(0.82 + 0.2 * Math.cos(u * Math.PI * 4)); }, chain(end), { crisp: !aurora, mat: "cloth", fx: (o, _p, u, t) => { o.set(t * long, Math.sin(u * Math.PI * 2) * W, 0, 2); } });
    // Fringe: twisted ends of the wool itself.
    const p = pts[n], out = Math.sign(p[2]) || 1, side = new Vector3(face[2], 0, -face[0]).normalize(), m = s(9, 5);
    for (let i = 0; i < m; i++) {
      const q = lerp(-0.86, 0.86, i / (m - 1)) * W, x = p[0] + side.x * q, z = p[2] + side.z * q, dr = 0.004 * Math.sin(i * 3.1);
      k.matte.add(lock([[x, p[1] + 0.012, z], [x + dr, p[1] - 0.022, z + 0.002 * out], [x - dr, p[1] - 0.05 - 0.008 * Math.sin(i * 5), z]], (t) => 0.0052 * (1 - 0.45 * t), { sides: 5, steps: 5 }), aurora ? (i % 3 === 1 ? "#4c665e" : "#2b3138") : i % 2 ? red : cream, chain2(end), { mat: "fur", strands: 4 });
    }
  }
}
const chain2 = (end: "f" | "b"): Bind => (_p, _u, _v, set) => set(B[`${end}4`], 1);
