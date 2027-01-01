/** Proportions, the skeleton, the trunk under the clothes, and the shape every robe follows. */
import { Euler, Matrix4, Vector3 } from "three";
import type { BODIES } from "@/lib/look";
import { bump, clamp, lerp, mat, smooth, type P3 } from "./sculpt";

/** Samples a smooth line through some points once, then reads it back cheaply. Points run in rising x. */
export function track(xs: readonly number[], ys: readonly number[]): (x: number) => number {
  const N = 128, n = xs.length, lo = xs[0], span = xs[n - 1] - lo, lut = new Float32Array(N + 1);
  const rise = (i: number) => (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]);
  // Slopes that never overshoot, so a waist stays a waist.
  const m = ys.map((_, i) => { if (i === 0) return rise(0); if (i === n - 1) return rise(n - 2); const p = rise(i - 1), q = rise(i); return p * q <= 0 ? 0 : (2 * p * q) / (p + q); });
  for (let k = 0, i = 0; k <= N; k++) {
    const x = lo + (span * k) / N; while (i < n - 2 && x > xs[i + 1]) i++;
    const d = xs[i + 1] - xs[i], t = (x - xs[i]) / d, t2 = t * t, t3 = t2 * t;
    lut[k] = (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * d * m[i] + (3 * t2 - 2 * t3) * ys[i + 1] + (t3 - t2) * d * m[i + 1];
  }
  return (x) => { const q = clamp((x - lo) / span) * N, i = Math.min(N - 1, Math.floor(q)); return lut[i] + (lut[i + 1] - lut[i]) * (q - i); };
}
/** Half width, and how far a slice reaches forward and back of the plumb line. */
export type Slice = { w: (t: number) => number; f: (t: number) => number; k: (t: number) => number };
const slice = (xs: readonly number[], w: number[], f: number[], k: number[]): Slice => ({ w: track(xs, w.map((v) => v / 100)), f: track(xs, f.map((v) => v / 100)), k: track(xs, k.map((v) => v / 100)) });

/** All lengths in metres, standing in boots. */
export type Body = {
  height: number; /** Base of the neck, where robes begin. */ neckY: number; hemY: number; /** Hip joints, and the fork of the legs. */ hipY: number; forkY: number; kneeY: number; ankleY: number;
  /** Half the head: w to the side, h up, d forward. */ head: { w: number; h: number; d: number; cheek: number; /** How much the face narrows to the chin. */ jaw: number };
  /** The trunk, by t: 0 at the fork, 1 at the base of the neck, on up to 1.16 inside the skull. */ torso: Slice; /** A robe over it, by h: 0 at the neck, 1 at the hem. */ robe: Slice;
  /** Robe half-widths at KEYS, for trimmings; depth is how far back a robe goes for its width at the shoulder blades. */ radii: number[]; depth: number;
  /** Shoulder joint to wrist, and how far out the joint is. */ arm: number; armX: number; sleeve: number; /** Thickness of the limbs. */ girth: number; /** Hand length against a 0.19 m hand, and its breadth. */ hand: number; palm: number;
  footX: number; boot: number; /** Half a walking step. */ stride: number; bounce: number;
};
const KEYS = [0, 0.05, 0.17, 0.5, 0.75, 1];
/** Heights up the trunk of the slices below: fork, hips, top of the pelvis, waist, ribs, nipples, armpit, shoulder, collarbone, slope, neck, throat, skull. */
const UP = [0, 0.111, 0.208, 0.333, 0.472, 0.625, 0.722, 0.861, 0.903, 0.951, 1, 1.06, 1.16];
type Build = Pick<Body, "height" | "head" | "arm" | "armX" | "sleeve" | "girth" | "hand" | "palm" | "boot" | "stride" | "bounce"> & { w: number[]; f: number[]; k: number[]; /** Half width of the hem. */ hem: number };
function grow(o: Build): Body {
  const H = o.height, chin = H - 2 * o.head.h, neckY = chin - 0.014, forkY = H * 0.473, hemY = H * 0.155, hipY = H * 0.522, torso = slice(UP, o.w, o.f, o.k);
  const body: Body = { ...o, neckY, forkY, hemY, hipY, kneeY: H * 0.288, ankleY: 0.056 * H, torso, robe: torso, footX: o.armX * 0.49, radii: [], depth: 1 };
  // A robe sits on the shoulders, eases off the ribs, and falls from the widest of the hips.
  const hs = Array.from({ length: 21 }, (_, i) => i / 20), hipH = 0.55;
  const cut = (of: (t: number) => number, hem: number) => hs.map((h) => {
    const t = (drop(body, Math.min(h, hipH)) - forkY) / (neckY - forkY), on = of(t) * 100 + lerp(1.2, 2.6, smooth(0.08, 0.45, h));
    return h <= hipH ? on : lerp(on, hem * 100, Math.pow((h - hipH) / (1 - hipH), 0.9));
  });
  body.robe = slice(hs, cut(torso.w, o.hem), cut(torso.f, o.hem * 0.9), cut(torso.k, o.hem * 0.92));
  body.radii = KEYS.map((h) => body.robe.w(h)); body.depth = body.robe.k(0.17) / body.robe.w(0.17);
  return body;
}
/** Height of a robe's cloth at h. Evenly spaced would put the belt on the hips, so the waist is drawn up a little. */
export const drop = (b: Pick<Body, "neckY" | "hemY" | "height">, h: number) => lerp(b.neckY, b.hemY, h) + 0.045 * b.height * smooth(0.12, 0.48, h) * smooth(1, 0.5, h);
export const BODY: Record<(typeof BODIES)[number], Body> = {
  round: grow({
    height: 1.69, head: { w: 0.0848, h: 0.1205, d: 0.1027, cheek: 0.03, jaw: 0.27 }, arm: 0.535, armX: 0.163, sleeve: 0.84, girth: 1.06, hand: 0.95, palm: 1.1, boot: 0.94, stride: 0.31, bounce: 1, hem: 0.285,
    w: [18.8, 20.2, 20.4, 20.0, 19.0, 16.8, 15.1, 14.7, 14.3, 11.8, 7.6, 7.2, 7.2], f: [10.4, 13.6, 16.8, 18.0, 17.0, 14.8, 13.2, 9.4, 6.9, 5.2, 4.6, 5.0, 5.6], k: [12.2, 13.6, 12.0, 10.6, 10.8, 12.4, 13.5, 13.0, 11.8, 10.4, 9.0, 7.8, 7.4],
  }),
  tall: grow({
    height: 1.86, head: { w: 0.087, h: 0.1338, d: 0.1115, cheek: 0.012, jaw: 0.27 }, arm: 0.59, armX: 0.166, sleeve: 0.76, girth: 0.97, hand: 1.03, palm: 0.98, boot: 1, stride: 0.36, bounce: 0.9, hem: 0.255,
    w: [16.4, 16.8, 15.4, 13.8, 14.0, 14.5, 13.8, 13.8, 13.9, 11.1, 6.7, 6.3, 6.3], f: [8.2, 9.2, 9.8, 9.8, 10.6, 11.4, 10.6, 7.6, 5.7, 4.4, 4.0, 4.4, 5.0], k: [10.4, 11.6, 9.6, 7.9, 9.2, 11.6, 12.8, 12.2, 11.0, 9.8, 8.4, 7.2, 6.8],
  }),
  tiny: grow({
    height: 1.59, head: { w: 0.0757, h: 0.1135, d: 0.0939, cheek: 0.04, jaw: 0.29 }, arm: 0.485, armX: 0.143, sleeve: 0.68, girth: 0.86, hand: 0.87, palm: 0.94, boot: 0.85, stride: 0.29, bounce: 1.05, hem: 0.235,
    w: [15.4, 16.0, 14.6, 12.4, 12.2, 12.4, 11.7, 11.8, 11.8, 10.1, 5.9, 5.6, 5.6], f: [7.6, 8.4, 8.8, 8.8, 9.6, 10.8, 10.0, 7.0, 5.1, 4.0, 3.6, 4.0, 4.6], k: [9.8, 11.2, 9.0, 7.0, 7.9, 10.0, 10.9, 10.6, 9.6, 8.8, 7.6, 6.6, 6.2],
  }),
  sturdy: grow({
    height: 1.79, head: { w: 0.0891, h: 0.1267, d: 0.1087, cheek: 0.02, jaw: 0.12 }, arm: 0.565, armX: 0.184, sleeve: 0.92, girth: 1.08, hand: 1.03, palm: 1.12, boot: 1.02, stride: 0.33, bounce: 0.95, hem: 0.285,
    w: [17.6, 18.2, 17.6, 17.0, 17.0, 17.0, 16.0, 15.6, 15.6, 13.1, 8.1, 7.6, 7.6], f: [9.6, 11.0, 12.2, 12.8, 13.2, 13.8, 13.2, 9.6, 7.3, 5.4, 4.8, 5.2, 5.8], k: [11.2, 12.6, 11.2, 9.9, 11.0, 13.6, 14.7, 14.1, 13.0, 11.6, 9.6, 8.4, 8.0],
  }),
};
/** Shoulder joints hang this far below the base of the neck; sleeves are cut to match. */
export const armTop = (b: Body) => b.neckY - 0.1;
/** Where the arm bends, as a share of its length. */
export const ELBOW = 0.53;
export const SHOULDER_Z = -0.012;
/** Height up the trunk, 0 at the fork to 1 at the base of the neck. */
export const trunk = (b: Body, y: number) => (y - b.forkY) / (b.neckY - b.forkY);
/** A point on a slice: a is the angle from the front. Ribs are squarer than an oval. */
function around(s: Slice, t: number, a: number, square: number, lift: number, out: Vector3): Vector3 {
  const W = s.w(t) + lift, f = s.f(t) + lift, k = s.k(t) + lift, D = (f + k) / 2, sn = Math.sin(a), c = Math.cos(a), p = 2 / square;
  return out.set(Math.sign(sn) * Math.pow(Math.abs(sn), p) * W, 0, Math.sign(c) * Math.pow(Math.abs(c), p) * D + (f - k) / 2);
}
/** A point on the trunk under the clothes at height y, `lift` metres off it. */
export function torsoAt(b: Body, a: number, y: number, lift: number, out: Vector3): Vector3 {
  const t = trunk(b, y);
  return around(b.torso, t, a, 2 + 0.3 * smooth(0.95, 0.8, t), lift, out).setY(y);
}

/** A skirt hangs in six panels, each hinged at the waist and again above the knee. a is where its middle is, from the front towards +X. */
export const SKIRT = [
  { name: "skFL", low: "loFL", a: 0.5 }, { name: "skFR", low: "loFR", a: -0.5 }, { name: "skL", low: "loL", a: 1.57 }, { name: "skR", low: "loR", a: -1.57 }, { name: "skBL", low: "loBL", a: 2.6 }, { name: "skBR", low: "loBR", a: -2.6 },
] as const;
const MAIN = [
  "root", "hips", "spine", "chest", "neck", ...SKIRT.map((s) => s.name), ...SKIRT.map((s) => s.low), "head", "jaw", "eyeL", "eyeR", "irisL", "irisR", "lidL", "lidR", "lidLowL", "lidLowR", "browL", "browR", "mouth", "lipUp", "cornerL", "cornerR", "hair",
  "hat", "hatMid", "hatTip", "lamp", "clavL", "capL", "armL", "foreL", "sleeveL", "handL", "clavR", "capR", "armR", "foreR", "sleeveR", "handR", "thighL", "shinL", "footL", "toeL", "thighR", "shinR", "footR", "toeR",
  "f0", "f1", "f2", "f3", "f4", "b0", "b1", "b2", "b3", "b4",
] as const;
export const DIGITS = ["thumb", "index", "middle", "ring", "little"] as const;
export type Digit = (typeof DIGITS)[number];
/** Each finger bends at the knuckle and twice more; the thumb at its root and twice more. */
export type DigitBone = `${Digit}${0 | 1 | 2}${"L" | "R"}`;
export type BoneName = (typeof MAIN)[number] | DigitBone;
const FINGERS = (["L", "R"] as const).flatMap((s) => DIGITS.flatMap((d) => ([0, 1, 2] as const).map((i): DigitBone => `${d}${i}${s}`)));
/** Every bone, parents before children. */
export const NAMES: readonly BoneName[] = [...MAIN, ...FINGERS];
export const B = Object.fromEntries(NAMES.map((n, i) => [n, i])) as Record<BoneName, number>;
export const PARENT: Partial<Record<BoneName, BoneName>> = {
  hips: "root", spine: "hips", chest: "spine", neck: "chest", ...Object.fromEntries(SKIRT.flatMap((s) => [[s.name, "hips"], [s.low, s.name]])),
  head: "neck", jaw: "head", eyeL: "head", eyeR: "head", irisL: "eyeL", irisR: "eyeR", lidL: "eyeL", lidR: "eyeR", lidLowL: "eyeL", lidLowR: "eyeR",
  browL: "head", browR: "head", mouth: "head", lipUp: "head", cornerL: "head", cornerR: "head", hair: "head", hat: "head", hatMid: "hat", hatTip: "hatMid", lamp: "hatTip",
  clavL: "chest", capL: "clavL", armL: "clavL", foreL: "armL", sleeveL: "foreL", handL: "foreL", clavR: "chest", capR: "clavR", armR: "clavR", foreR: "armR", sleeveR: "foreR", handR: "foreR",
  thighL: "hips", shinL: "thighL", footL: "shinL", toeL: "footL", thighR: "hips", shinR: "thighR", footR: "shinR", toeR: "footR",
  f0: "chest", f1: "f0", f2: "f1", f3: "f2", f4: "f3", b0: "chest", b1: "b0", b2: "b1", b3: "b2", b4: "b3",
  ...Object.fromEntries(FINGERS.map((n) => [n, n.includes("0") ? `hand${n.slice(-1)}` : n.replace(/[12]/, (i) => String(Number(i) - 1))])),
};

/** Half-width of the head at a height, both in head units. */
export function headWidth(b: Body, yn: number): number {
  // Cheekbones, a hollow at the temples, and cheeks that run nearly straight down to a jaw that turns its corner beside the mouth.
  const n = yn > 0 ? 2.25 : 2.7;
  return Math.pow(Math.max(0, 1 - Math.pow(Math.abs(yn), n)), 1 / n) * (1 + b.head.cheek * Math.exp(-(((yn + 0.14) / 0.24) ** 2)) - 0.055 * Math.exp(-(((yn - 0.34) / 0.18) ** 2))) * (1 - b.head.jaw * (0.74 * smooth(-0.1, -0.82, yn) + 0.55 * smooth(-0.7, -1, yn)));
}
/** Middle of the head. */
export const headY = (b: Body) => b.height - b.head.h;

/** Where the skirt hinges. */
export const waistY = (b: Body) => lerp(b.forkY, b.neckY, 0.3);
/** Where the two scarf tails lie on the robe. */
export const TAILS = { f: { a: 0.6, from: 0.09, to: 0.72 }, b: { a: Math.PI - 0.55, from: 0.07, to: 0.8 } } as const;
export function tailPoint(b: Body, end: "f" | "b", t: number, out: Vector3): Vector3 {
  const s = TAILS[end], a = s.a + Math.sin(t * 3) * 0.07, y = drop(b, lerp(s.from, s.to, t)), hip = b.forkY + 0.1 * (b.neckY - b.forkY), d = clamp((hip + 0.05 - y) / (hip + 0.05 - b.hemY));
  // Close on the coat down to the hips, bridging the small of the back, then out with the flare of the skirt.
  torsoAt(b, a, Math.max(y, hip), 0.036 + (end === "b" ? 0.022 : 0.006) * bump(trunk(b, Math.max(y, hip)), 0.38, 0.16), out);
  const k = 1 + 0.3 * ((d * d * 1.14) / (d + 0.14)); return out.set(out.x * k, y, out.z * k);
}
export const HAT = { y: 0.5, tilt: [-0.13, 0, 0.07] as P3 };
export const hatRadius = (b: Body) => Math.max(b.head.w, b.head.d) * headWidth(b, HAT.y) * 1.16;

export type Joint = { p: P3; r?: P3; s?: P3 };
const minus = (a: P3, c: P3): P3 => [a[0] - c[0], a[1] - c[1], a[2] - c[2]];

/** The left hand drawn 0.19 m long, in hand space: wrist at the origin, fingers down, back of the hand to +X, thumb side to +Z. Each digit runs joint, joint, joint, tip. */
export const HAND: Record<Digit, { at: [P3, P3, P3, P3]; /** Thickness at each. */ r: [number, number, number, number]; /** The way the pad faces. */ pad: P3 }> = {
  thumb: { at: [[-0.004, -0.016, 0.02], [-0.014, -0.05, 0.0435], [-0.0195, -0.079, 0.0555], [-0.0235, -0.1035, 0.0615]], r: [0.0135, 0.0112, 0.0103, 0.0086], pad: [-0.62, 0, -0.78] },
  index: { at: [[0.0035, -0.088, 0.0265], [0.0025, -0.131, 0.0305], [-0.001, -0.1565, 0.0322], [-0.0055, -0.1775, 0.0332]], r: [0.0104, 0.0094, 0.0082, 0.007], pad: [-1, 0, 0] },
  middle: { at: [[0.0055, -0.0905, 0.006], [0.0045, -0.138, 0.0072], [0.0005, -0.1665, 0.0078], [-0.0045, -0.19, 0.008]], r: [0.0106, 0.0096, 0.0084, 0.0072], pad: [-1, 0, 0] },
  ring: { at: [[0.0035, -0.086, -0.0135], [0.002, -0.1295, -0.0155], [-0.0025, -0.157, -0.0163], [-0.008, -0.18, -0.0167]], r: [0.01, 0.009, 0.0079, 0.0068], pad: [-1, 0, 0] },
  little: { at: [[-0.001, -0.077, -0.0315], [-0.003, -0.111, -0.0365], [-0.0065, -0.1315, -0.0388], [-0.011, -0.1505, -0.0402]], r: [0.0089, 0.0079, 0.0069, 0.0059], pad: [-1, 0, 0] },
};
/** From the drawn left hand to a wizard's own: e is 1 for the left and -1 for the right. */
export const handFit = (b: Body, e: number) => mat([0, 0, 0], [0, 0, 0], [e * b.hand * b.palm, b.hand, b.hand * b.palm]);
/** Digit bones lie along the digit and bend about their own Z: minus closes the left hand, plus the right. */
function digits(b: Body, e: number, out: Partial<Record<BoneName, Joint>>) {
  const fit = handFit(b, e), side = e > 0 ? "L" : "R", X = new Vector3(), Y = new Vector3(), Z = new Vector3(), turn = new Euler();
  for (const d of DIGITS) {
    const at = HAND[d].at.map((p) => new Vector3(...p).applyMatrix4(fit)), pad = new Vector3(...HAND[d].pad); pad.x *= e;
    let up = new Matrix4();
    for (const i of [0, 1, 2] as const) {
      Y.copy(at[i]).sub(at[i + 1]).normalize(); X.copy(pad).multiplyScalar(-e).addScaledVector(Y, pad.dot(Y) * e).normalize(); Z.crossVectors(X, Y);
      const here = new Matrix4().makeBasis(X, Y, Z).setPosition(at[i]), own = up.clone().invert().multiply(here);
      turn.setFromRotationMatrix(own);
      out[`${d}${i}${side}`] = { p: [own.elements[12], own.elements[13], own.elements[14]], r: [turn.x, turn.y, turn.z] };
      up = here;
    }
  }
}
/**
 * Local rest pose of every bone: standing straight, arms hanging, palms to the thighs. `features` places the eyes, brows, jaw and lips:
 * headJoints() in head.ts. Without them they wait in the middle of the head. hatPath gives the bends of a floppy hat, in hat space.
 */
export function restPose(b: Body, features: Partial<Record<BoneName, Joint>> = {}, hatPath: [P3, P3, P3] = [[0, 0.2, 0], [0, 0.3, 0], [0, 0.4, 0]]): Record<BoneName, Joint> {
  const v = new Vector3(), L = b.neckY - b.forkY, o: P3 = [0, 0, 0];
  const spine: P3 = [0, b.forkY + L * 0.24, -0.008], chest: P3 = [0, lerp(b.neckY, b.hemY, 0.3), -0.015], neck: P3 = [0, b.neckY - 0.045, -0.04], head: P3 = [0, headY(b), 0.024], clav: P3 = [0.025, b.neckY - 0.075, 0.01];
  const at = (p: P3): Joint => ({ p });
  const out: Partial<Record<BoneName, Joint>> = {
    root: at(o), hips: at([0, b.hipY, 0]), spine: at(minus(spine, [0, b.hipY, 0])), chest: at(minus(chest, spine)), neck: at(minus(neck, chest)), head: at(minus(head, neck)),
    eyeL: at(o), eyeR: at(o), irisL: at(o), irisR: at(o), lidL: at(o), lidR: at(o), lidLowL: at(o), lidLowR: at(o), browL: at(o), browR: at(o), mouth: at(o), jaw: at(o), lipUp: at(o), cornerL: at(o), cornerR: at(o), hair: at(o),
    hat: { p: [0, b.head.h * HAT.y, -0.012], r: HAT.tilt }, hatMid: at(hatPath[0]), hatTip: at(minus(hatPath[1], hatPath[0])), lamp: at(minus(hatPath[2], hatPath[1])), ...features,
  };
  for (const s of SKIRT) { const r = b.robe.w(0.7); out[s.name] = at([0, waistY(b) - b.hipY, 0]); out[s.low] = at([Math.sin(s.a) * r, b.kneeY + 0.1 - waistY(b), Math.cos(s.a) * r]); }
  for (const e of [1, -1]) {
    const s = e > 0 ? "L" : "R", c: P3 = [e * clav[0], clav[1], clav[2]];
    out[`clav${s}`] = at(minus(c, chest)); out[`cap${s}`] = out[`arm${s}`] = at(minus([e * b.armX, armTop(b), SHOULDER_Z], c));
    out[`fore${s}`] = at([0, -b.arm * ELBOW, 0]); out[`sleeve${s}`] = at([0, -b.arm * 0.1, 0]); out[`hand${s}`] = at([0, -b.arm * (1 - ELBOW), 0]);
    out[`thigh${s}`] = at([e * b.footX, 0, 0]); out[`shin${s}`] = at([0, b.kneeY - b.hipY, 0]); out[`foot${s}`] = at([0, b.ankleY - b.kneeY, 0]); out[`toe${s}`] = at([0, 0.03 * b.boot - b.ankleY, 0.125 * b.boot]);
    digits(b, e, out);
  }
  for (const end of ["f", "b"] as const) {
    let last = chest;
    for (let i = 0; i < 5; i++) {
      tailPoint(b, end, i / 5, v);
      const p: P3 = [v.x, v.y, v.z];
      out[`${end}${i}` as BoneName] = at(minus(p, last));
      last = p;
    }
  }
  return out as Record<BoneName, Joint>;
}
export function restWorld(pose: Record<BoneName, Joint>): Matrix4[] {
  const out: Matrix4[] = [];
  for (const n of NAMES) {
    const j = pose[n], m = mat(j.p, j.r, j.s ?? 1), up = PARENT[n];
    out.push(up ? m.premultiply(out[B[up]]) : m);
  }
  return out;
}
