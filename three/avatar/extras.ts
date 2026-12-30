/** Hats and scarves. Hats are modelled in hat space (origin on the brim plane), scarves in body space. */
import { BufferGeometry, Color, Matrix4, Vector3 } from "three";
import { B, hatRadius, tailPoint, type Body } from "./rig";
import { blob, bump, clamp, grid, hot, lerp, lock, mat, mix, pad, ring, smooth, type Batch, type Bind, type Kit, type P3, type Paint } from "./sculpt";

export type HatId = "hat-crumple" | "hat-lantern" | "hat-comet";
/** Where each hat bends: middle, tip, and the lamp hook. */
export const HAT_BENDS: Record<HatId, [P3, P3, P3]> = {
  "hat-crumple": [[0.01, 0.2, -0.02], [0.13, 0.42, -0.08], [0.36, 0.34, -0.06]],
  "hat-lantern": [[-0.02, 0.24, -0.02], [0.08, 0.5, -0.04], [0.47, 0.44, 0.14]],
  "hat-comet": [[0, 0.1, 0], [0, 0.2, 0], [0, 0.3, 0]],
};
export const HAT_TOP: Record<HatId, number> = { "hat-crumple": 0.54, "hat-lantern": 0.66, "hat-comet": 0.4 };
export const LAMP_DROP = 0.17;

export function buildHat({ matte, gloss, s }: Kit, b: Body, id: HatId, hatWorld: Matrix4): void {
  const R = hatRadius(b), at = hatWorld, k = R / 0.4;
  const floppy: Bind = (_p, _u, v, set) => {
    const t = 1 - v, m = smooth(0.18, 0.5, t), e = smooth(0.5, 0.82, t);
    set(B.hat, 1 - m); set(B.hatMid, m * (1 - e)); set(B.hatTip, e);
  };
  /** v runs from the tip to the brim, so the cone reads outward. */
  const cone = (spine: P3[], radius: (t: number) => number, paint: Paint) =>
    matte.add(lock([...spine].reverse(), (t) => radius(1 - t), { sides: s(24, 12), steps: s(24, 13), end: false, face: [0, 0.3, 1] }), paint, floppy, { at });
  const brim = (wide: (a: number) => number, lift: (a: number, r: number) => number, thick: number, paint: Paint) =>
    matte.add(grid(s(34), s(12, 8), (u, v, o) => {
      const a = u * Math.PI * 2, t = v * Math.PI * 2, W = wide(a), mid = (R * 0.9 + W) / 2, half = (W - R * 0.9) / 2, c = -Math.cos(t), r = mid + c * half;
      o.set(Math.sin(a) * r, lift(a, clamp((c + 1) / 2)) + Math.sin(t) * thick, Math.cos(a) * r);
    }, true), paint, B.hat);
  const band = (h0: number, h1: number, r0: number, r1: number, paint: Paint) =>
    matte.add(grid(s(30), 6, (u, v, o) => { const a = u * Math.PI * 2, t = v * Math.PI * 2, c = -Math.cos(t), r = lerp(r1, r0, (c + 1) / 2) + Math.sin(t) * 0.022; o.set(Math.sin(a) * r, lerp(h1, h0, (c + 1) / 2) + 0.012 * Math.sin(a * 2), Math.cos(a) * r); }, true), paint, B.hat);

  if (id === "hat-crumple") {
    const main = new Color("#e2557f"), dark = mix(main, "#5a1a6e", 0.55), warm = mix(main, "#ffd08a", 0.4);
    const folds = (t: number) => 1 - 0.15 * bump(t, 0.3, 0.035) + 0.05 * bump(t, 0.37, 0.05) - 0.2 * bump(t, 0.5, 0.035) + 0.07 * bump(t, 0.57, 0.05) - 0.24 * bump(t, 0.7, 0.035) + 0.08 * bump(t, 0.76, 0.04);
    cone([[0, -0.02, 0], [0, 0.1, 0], [0.01, 0.23, -0.02], [0.06, 0.35, -0.06], [0.17, 0.43, -0.08], [0.29, 0.41, -0.07], [0.37, 0.32, -0.05], [0.37, 0.24, -0.03]].map(([x, y, z]): P3 => [x * k, y, z]), (t) => k * lerp(0.395, 0.045, Math.pow(t, 0.92)) * folds(t), (c, _p, _u, v) => { const t = 1 - v; c.copy(main).lerp(warm, 0.55 * smooth(0.4, 1, t)).lerp(dark, 0.75 * (bump(t, 0.3, 0.03) + bump(t, 0.5, 0.03) + bump(t, 0.7, 0.03))); });
    brim((a) => R * (1.52 + 0.1 * Math.sin(a * 2 + 0.6)), (a, r) => r * r * (0.055 * Math.sin(a * 2 + 0.3) + 0.03 * Math.sin(a * 5)) - 0.015 + 0.05 * r * r * Math.max(0, Math.cos(a)), 0.024, (c, _p, _u, v) => c.copy(main).lerp(dark, 0.55 * smooth(0.35, 0.05, v)).lerp(dark, 0.7 * smooth(0.5, 0.7, v)));
    band(0.015, 0.115, R * 1.0, R * 0.9, "#4b2a86");
    // Pie-sized button, one stitched patch, one opinionated leaf.
    const btn = mat([R * 0.52, 0.07, R * 0.8], [-0.12, 0.58, 0]);
    gloss.add(blob(0.062, 0.062, 0.022, s(16), 7), "#ffd24d", B.hat, { at: btn });
    gloss.add(ring(0.05, 0.011, 14, 5), hot("#ffc53d", 1.2), B.hat, { at: btn.clone().multiply(mat([0, 0, 0.018], [Math.PI / 2, 0, 0])) });
    for (const e of [1, -1]) matte.add(blob(0.0095, 0.0095, 0.006, 6, 4), "#8a4a2b", B.hat, { at: btn.clone().multiply(mat([e * 0.018, 0, 0.022])) });
    for (const [y, a, l] of [[0.1, 0.3, 0.2], [0.07, 0.75, 0.16]]) matte.add(lock([[R * 0.62, y - 0.02, R * 0.74], [R * 0.95, y + l * 0.5, R * 0.62], [R * 1.1 + l * 0.2, y + l * (1.1 - a), R * 0.45]], (t) => 0.012 + 0.046 * Math.sin(Math.PI * Math.pow(t, 0.85)), { sides: s(8, 6), steps: s(9, 6), flat: 0.28, face: [0.5, 0, 1] }), (c, _p, _u, v) => c.set("#2f9f5a").lerp(new Color("#c9f27a"), v * 0.8), B.hat);
    const pp = mat([-R * 0.44, 0.2, R * 0.66], [-0.38, -0.55, 0.2]);
    matte.add(pad(0.056, 0.052, 0.014), "#ffc27a", B.hat, { at: pp });
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; matte.add(lock([[-0.016, 0, 0], [0.016, 0, 0]], () => 0.0055, { sides: 5, steps: 3 }), "#4b2a86", B.hat, { at: pp.clone().multiply(mat([Math.cos(a) * 0.05, Math.sin(a) * 0.047, 0.012], [0, 0, a - 0.2])) }); }
  } else if (id === "hat-lantern") {
    const main = new Color("#23817a"), dark = mix(main, "#2a1746", 0.6), glow = mix(main, "#ffd27a", 0.55), tip = HAT_BENDS[id][2];
    // Reaches up, thinks better of it, and bows forward to hold its lamp.
    cone([[0, -0.02, 0], [-0.02, 0.14, 0], [-0.03, 0.3, -0.03], [0.02, 0.46, -0.05], [0.14, 0.59, -0.02], [0.31, 0.6, 0.06], [0.44, 0.52, 0.12], tip], (t) => k * lerp(0.395, 0.038, Math.pow(t, 0.72)) * (1 - 0.09 * bump(t, 0.28, 0.03) - 0.1 * bump(t, 0.44, 0.03)), (c, _p, _u, v) => { const t = 1 - v; c.copy(main).lerp(dark, 0.6 * smooth(0.45, 0.0, t)).lerp(glow, 0.8 * smooth(0.72, 1, t)); });
    brim((a) => R * (1.46 + 0.13 * Math.cos(a)), (a, r) => r * r * (-0.045 + 0.075 * Math.abs(Math.sin(a))), 0.026, (c, _p, _u, v) => c.copy(main).lerp(dark, 0.6 * smooth(0.5, 0.7, v) + 0.5 * smooth(0.3, 0.05, v)));
    band(0.012, 0.1, R * 1.0, R * 0.9, "#ff9340");
    // Moth-shaped brass pin.
    const pin = mat([-R * 0.3, 0.07, R * 0.94], [-0.1, -0.3, 0]);
    for (const e of [1, -1]) { gloss.add(blob(0.045, 0.034, 0.014, 9, 6), hot("#ffc53d", 1.1), B.hat, { at: pin.clone().multiply(mat([e * 0.036, 0.014, 0.012], [0, 0, e * 0.5])) }); gloss.add(blob(0.028, 0.026, 0.012, 8, 5), hot("#ff9340", 1.2), B.hat, { at: pin.clone().multiply(mat([e * 0.026, -0.024, 0.012])) }); }
    gloss.add(blob(0.012, 0.042, 0.016, 7, 6), "#7a3f1f", B.hat, { at: pin.clone().multiply(mat([0, 0, 0.018])) });
    // The lamp: squat brass kettle of light.
    const L = LAMP_DROP, put = (into: Batch, g: BufferGeometry, c: Paint, p: P3, r: P3 = [0, 0, 0]) => into.add(g, c, B.lamp, { at: mat(p, r) }), brass = hot("#e8a236", 1.1);
    put(gloss, ring(0.026, 0.0075, 12, 5), brass, [0, -0.022, 0], [Math.PI / 2, 0, 0]);
    put(gloss, blob(0.072, 0.036, 0.072, s(14), 7, (p) => { if (p.y < 0) p.y *= 0.3; }), brass, [0, -L + 0.078, 0]);
    put(gloss, blob(0.022, 0.026, 0.022, 8, 6), brass, [0, -L + 0.12, 0]);
    put(gloss, blob(0.073, 0.08, 0.073, s(14), s(10)), (c, p) => { c.set("#ffb03a").lerp(new Color("#fff2b0"), smooth(0.07, -0.02, Math.abs(p.y))).multiplyScalar(4.2); }, [0, -L, 0]);
    put(gloss, blob(0.068, 0.028, 0.068, s(14), 6), brass, [0, -L - 0.072, 0]);
    for (let i = 0; i < 5; i++) { const a = i * 1.2566; put(gloss, lock([[Math.sin(a) * 0.052, 0.07, Math.cos(a) * 0.052], [Math.sin(a) * 0.084, 0, Math.cos(a) * 0.084], [Math.sin(a) * 0.052, -0.07, Math.cos(a) * 0.052]], () => 0.0085, { sides: 5, steps: 6 }), "#c47a28", [0, -L, 0]); }
  } else {
    // Midnight velvet puffed up inside a crown of falling stars.
    const night = new Color("#2f2a9a");
    matte.add(grid(s(32), s(14), (u, v, o) => {
      const a = u * Math.PI * 2, t = v * Math.PI * 0.52, puff = 1 + 0.075 * Math.abs(Math.sin(a * 3.5)) * Math.sin(t * 1.7);
      o.set(Math.sin(a) * Math.sin(t) * R * 0.99 * puff + 0.03, 0.01 + Math.cos(t) * 0.29 * (1 - 0.18 * bump(t, 0, 0.35)), Math.cos(a) * Math.sin(t) * R * 0.99 * puff);
    }, true), (c, p) => c.copy(night).lerp(new Color("#7a4be0"), smooth(0.05, 0.3, p.y)), B.hat);
    const gold: Paint = (c, p) => c.set("#f59a14").lerp(new Color("#ffd24d"), smooth(-0.04, 0.22, p.y));
    gloss.add(grid(s(36), 7, (u, v, o) => { const a = u * Math.PI * 2, t = v * Math.PI * 2, r = R * 1.03 + Math.sin(t) * 0.036 + 0.018; o.set(Math.sin(a) * r, 0.03 - Math.cos(t) * -0.045 + 0.014 * Math.sin(a + 1), Math.cos(a) * r); }, true), gold, B.hat);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.0, tall = i === 0 ? 0.24 : 0.12 + 0.05 * Math.sin(i * 2.4), x = Math.sin(a), z = Math.cos(a), r = R * 1.03;
      gloss.add(lock([[x * r, 0.02, z * r], [x * (r + 0.035), 0.06 + tall * 0.5, z * (r + 0.035)], [x * (r + 0.05) + 0.03, 0.06 + tall, z * (r + 0.05)]], (t) => 0.058 * (1 - 0.8 * t), { sides: s(8, 6), steps: s(7, 5), flat: 0.55, face: [x, 0.1, z] }), gold, B.hat);
      star(gloss, i === 0 ? 0.066 : 0.042, i % 2 ? hot("#8fe8ff", 1.5) : hot("#fff3c0", 1.7), B.hat, mat([x * (r + 0.05) + 0.03, 0.075 + tall, z * (r + 0.05)], [0, a, 0.2 * i]));
    }
    for (let i = 0; i < 9; i++) { const a = i * 2.4, t = 0.45 + 0.75 * ((i * 0.37) % 1); star(gloss, 0.021, hot("#ffe9a0", 1.8), B.hat, mat([Math.sin(a) * Math.sin(t) * R * 1.05 + 0.03, 0.02 + Math.cos(t) * 0.29, Math.cos(a) * Math.sin(t) * R * 1.05], [-1.2 + t, a, 0])); }
    gloss.add(blob(0.036, 0.042, 0.022, 10, 7), hot("#4dff9a", 1.25), B.hat, { at: mat([0, 0.045, R * 1.03 + 0.032]) });
  }
}
/** Puffy five-armed star, facing +Z. */
export function star(into: Batch, r: number, c: Paint, bind: Bind, at: Matrix4): void {
  into.add(grid(20, 6, (u, v, o) => {
    const a = u * Math.PI * 2, t = v * Math.PI, k = Math.sin(t) * r * (0.72 - 0.34 * Math.cos(a * 5));
    o.set(Math.sin(a) * k, -Math.cos(a) * k, Math.cos(t) * r * 0.42);
  }, true), c, bind, { at });
}
/** Comet and curved tail lying on a circle, plus a few stray sparks. uv.y runs from head to last spark. */
export function cometShape(radius: number, s: Kit["s"]): BufferGeometry {
  const pts: P3[] = [];
  for (let i = 0; i <= 14; i++) { const a = -0.16 * i; pts.push([Math.sin(a) * radius, 0.02 * Math.sin(i * 0.7), Math.cos(a) * radius]); }
  return lock(pts, (t) => 0.1 * Math.pow(1 - t, 0.75) + 0.006, { sides: s(12, 7), steps: s(34, 20) });
}

export function buildScarf(k: Kit, b: Body, id: "scarf-candy" | "scarf-aurora"): void {
  const { s } = k, aurora = id === "scarf-aurora", into = aurora ? k.weave : k.matte;
  const pink = new Color("#ff5f86"), cream = new Color("#fff3dc"), mint = new Color("#6fe0b4");
  const stripe = (x: number) => { const n = ((Math.floor(x) % 4) + 4) % 4; return n === 0 ? pink : n === 2 ? mint : cream; };
  const neck = Math.max(b.radii[1], b.head.w * 0.56), wrap = (r: number, y: number, tilt: number, tube: number, phase: number) => {
    const turn = mat([0, y, 0.012], [tilt, 0, tilt * 0.6]);
    into.add(ring(r, tube, s(40, 24), s(10, 7), (a) => ({ y: 0.012 * Math.sin(a * 3 + phase), k: 1 + 0.09 * Math.sin(a * 5 + phase * 2) }), 0.86, 0.95), aurora ? "#ffffff" : (c, p) => c.copy(stripe((Math.atan2(p.x, p.z) / Math.PI + 1) * 8 + phase + p.y * 4)), B.chest, { at: k.unchest.clone().multiply(turn), crisp: !aurora });
  };
  wrap(neck + 0.075, b.neckY - 0.035, 0.1, 0.075, 0); wrap(neck + 0.035, b.neckY + 0.05, -0.08, 0.068, 1.7);
  const v = new Vector3();
  const chain = (end: "f" | "b"): Bind => {
    const first = B[`${end}0`];
    return (_p, _u, t, set) => { const x = t * 5, i = Math.min(4, Math.floor(x)), f = x - i, w = i === 0 ? 0 : 0.5 * (1 - smooth(0, 0.5, f)), n = i === 4 ? 0 : 0.5 * smooth(0.5, 1, f); set(first + i, 1 - w - n); if (w) set(first + i - 1, w); if (n) set(first + i + 1, n); };
  };
  for (const end of ["f", "b"] as const) {
    const pts: P3[] = [], n = 8;
    for (let i = 0; i <= n; i++) { tailPoint(b, end, i / n, v); pts.push([v.x, v.y, v.z]); }
    const face: P3 = end === "f" ? [0.55, 0.1, 0.8] : [0.5, 0.1, -0.85], w = aurora ? 0.105 : 0.088;
    into.add(lock(pts, (t) => w * (0.72 + 0.4 * smooth(0, 0.35, t) + (aurora ? 0.1 * Math.sin(t * 14) : 0)), { sides: s(12, 8), steps: s(30, 18), flat: aurora ? 0.2 : 0.34, face, crisp: !aurora }), aurora ? "#ffffff" : (c, _p, _u, t) => c.copy(stripe(t * 11 + 0.5)), chain(end), { crisp: !aurora });
    // Fringe: fat tassels, or little falling stars.
    const p = pts[n], out = Math.sign(p[2]) || 1;
    for (let i = -2; i <= 2; i++) {
      const dx = i * 0.038, zz = -dx * 0.6 * out;
      if (!aurora) k.matte.add(lock([[p[0] + dx, p[1] + 0.02, p[2] + zz], [p[0] + dx * 1.15, p[1] - 0.045, p[2] + zz], [p[0] + dx * 1.3, p[1] - 0.09, p[2] + zz]], (t) => 0.017 + 0.007 * t, { sides: 6, steps: 5 }), i % 2 ? pink : cream, chain2(end));
      if (aurora && i % 2 === 0) star(k.gloss, 0.034, hot(i ? "#9affd8" : "#ffd0ff", 1.7), chain2(end), mat([p[0] + dx, p[1] - 0.012 - 0.03 * (i ? 0 : 1), p[2] + zz], [0, end === "f" ? 0.6 : 2.6, 0.3 * i]));
    }
  }
}
const chain2 = (end: "f" | "b"): Bind => (_p, _u, _v, set) => set(B[`${end}4`], 1);
