/** Proportions, faces as numbers, the skeleton, and the bell shape every robe follows. */
import { Matrix4, Vector3 } from "three";
import { BODIES, FACES } from "@/lib/look";
import { clamp, lerp, mat, smooth, type P3, type SetWeight } from "./sculpt";

export type Body = {
  scale: number; hemY: number; neckY: number; /** Robe radii: neck, collar, shoulder, waist, knee, hem. */ radii: number[]; depth: number; belly: number;
  head: { w: number; h: number; d: number; cheek: number; square: number };
  arm: number; armX: number; sleeve: number; hand: number; footX: number; boot: number; stride: number; bounce: number;
};
export const BODY: Record<(typeof BODIES)[number], Body> = {
  round: { scale: 1.1, hemY: 0.15, neckY: 0.8, radii: [0.14, 0.2, 0.29, 0.385, 0.425, 0.5], depth: 0.94, belly: 0.06, head: { w: 0.4, h: 0.345, d: 0.36, cheek: 0.1, square: 2.3 }, arm: 0.36, armX: 0.27, sleeve: 1.05, hand: 1.08, footX: 0.17, boot: 1.08, stride: 0.19, bounce: 1 },
  tall: { scale: 1, hemY: 0.3, neckY: 1.17, radii: [0.12, 0.17, 0.225, 0.205, 0.29, 0.42], depth: 0.86, belly: 0, head: { w: 0.325, h: 0.4, d: 0.32, cheek: 0.05, square: 2.4 }, arm: 0.54, armX: 0.2, sleeve: 0.92, hand: 1, footX: 0.12, boot: 1, stride: 0.3, bounce: 0.75 },
  tiny: { scale: 1, hemY: 0.15, neckY: 0.58, radii: [0.13, 0.18, 0.235, 0.275, 0.335, 0.42], depth: 0.94, belly: 0.03, head: { w: 0.44, h: 0.39, d: 0.39, cheek: 0.11, square: 2.25 }, arm: 0.27, armX: 0.21, sleeve: 0.86, hand: 0.92, footX: 0.13, boot: 0.95, stride: 0.14, bounce: 1.3 },
  sturdy: { scale: 1.06, hemY: 0.2, neckY: 0.98, radii: [0.17, 0.28, 0.41, 0.35, 0.365, 0.46], depth: 0.78, belly: 0.02, head: { w: 0.355, h: 0.34, d: 0.33, cheek: 0.09, square: 2.9 }, arm: 0.46, armX: 0.37, sleeve: 1.2, hand: 1.36, footX: 0.18, boot: 1.25, stride: 0.22, bounce: 0.85 },
};

export type Face = {
  eye: number; tall: number; gap: number; y: number; iris: number; pupil: number; /** Resting eyelid angle, lower is wider awake. */ lid: number; lower: number; gaze: P3; /** Friendly outward lean of the eyes. */ roll: number;
  brow: { y: number; tilt: [number, number]; lift: [number, number]; thick: number; long: number }; color: string;
};
export const EYE_YAW = 0.2;
export const FACE: Record<(typeof FACES)[number], Face> = {
  beaming: { eye: 0.103, tall: 1.2, gap: 0.375, y: 0.08, iris: 0.8, pupil: 0.52, lid: -0.95, lower: 0.28, roll: 0.12, gaze: [0, 0.02, 0], brow: { y: 0.5, tilt: [0.12, 0.12], lift: [0.02, 0.03], thick: 0.026, long: 0.075 }, color: "#2f9f7a" },
  sly: { eye: 0.105, tall: 1.05, gap: 0.38, y: 0.08, iris: 0.72, pupil: 0.42, lid: -0.2, lower: 0.42, roll: -0.02, gaze: [0.2, 0, 0], brow: { y: 0.42, tilt: [-0.28, 0.32], lift: [-0.012, 0.055], thick: 0.029, long: 0.085 }, color: "#e08a1c" },
  dreamy: { eye: 0.118, tall: 1.16, gap: 0.4, y: 0.04, iris: 0.9, pupil: 0.56, lid: -0.4, lower: 0.1, roll: 0.2, gaze: [0.1, 0.16, 0], brow: { y: 0.55, tilt: [0.3, 0.3], lift: [0.01, 0.01], thick: 0.019, long: 0.06 }, color: "#7a5be0" },
  gobsmacked: { eye: 0.13, tall: 1.2, gap: 0.4, y: 0.1, iris: 0.52, pupil: 0.3, lid: -1.25, lower: -0.3, roll: 0.2, gaze: [0, 0, 0], brow: { y: 0.66, tilt: [0.22, 0.22], lift: [0.03, 0.05], thick: 0.024, long: 0.066 }, color: "#3a86d8" },
  bearded: { eye: 0.092, tall: 1.1, gap: 0.34, y: 0.14, iris: 0.8, pupil: 0.5, lid: -0.65, lower: 0.25, roll: 0.1, gaze: [0, 0, 0], brow: { y: 0.5, tilt: [-0.1, -0.18], lift: [0, 0.02], thick: 0.044, long: 0.095 }, color: "#4a7fc0" },
  spectacled: { eye: 0.108, tall: 1.12, gap: 0.41, y: 0.05, iris: 0.76, pupil: 0.48, lid: -0.85, lower: 0.1, roll: 0.12, gaze: [0, -0.03, 0], brow: { y: 0.62, tilt: [0.18, -0.05], lift: [0.03, 0], thick: 0.022, long: 0.07 }, color: "#8a5a2c" },
};

export const NAMES = [
  "hips", "chest", "skF", "skB", "skL", "skR", "head", "eyeL", "eyeR", "irisL", "irisR", "lidL", "lidR", "browL", "browR", "mouth", "hair",
  "hat", "hatMid", "hatTip", "lamp", "armL", "foreL", "handL", "armR", "foreR", "handR", "footL", "footR",
  "f0", "f1", "f2", "f3", "f4", "b0", "b1", "b2", "b3", "b4",
] as const;
export type BoneName = (typeof NAMES)[number];
export const B = Object.fromEntries(NAMES.map((n, i) => [n, i])) as Record<BoneName, number>;
export const PARENT: Partial<Record<BoneName, BoneName>> = {
  chest: "hips", skF: "hips", skB: "hips", skL: "hips", skR: "hips", head: "chest", eyeL: "head", eyeR: "head", irisL: "eyeL", irisR: "eyeR", lidL: "eyeL", lidR: "eyeR",
  browL: "head", browR: "head", mouth: "head", hair: "head", hat: "head", hatMid: "hat", hatTip: "hatMid", lamp: "hatTip",
  armL: "chest", foreL: "armL", handL: "foreL", armR: "chest", foreR: "armR", handR: "foreR",
  f0: "chest", f1: "f0", f2: "f1", f3: "f2", f4: "f3", b0: "chest", b1: "b0", b2: "b1", b3: "b2", b4: "b3",
};

/** Half-width of the head at a height, both in head units. */
export function headWidth(b: Body, yn: number): number {
  const n = b.head.square;
  return Math.pow(Math.max(0, 1 - Math.pow(Math.abs(yn), n)), 1 / n) * (1 + b.head.cheek * Math.exp(-(((yn + 0.32) / 0.42) ** 2)));
}
/** How far forward the face is at x, y. */
export function faceZ(b: Body, x: number, y: number): number {
  const l = headWidth(b, clamp(y / b.head.h, -0.98, 0.98)), xn = clamp(x / (b.head.w * l), -0.985, 0.985);
  return b.head.d * l * Math.sqrt(1 - xn * xn);
}
export const headY = (b: Body) => b.neckY + b.head.h * 0.86;

const KEYS = [0, 0.05, 0.17, 0.5, 0.75, 1];
function radiusAt(b: Body, h: number): number {
  const r = b.radii; let i = 0;
  while (i < KEYS.length - 2 && h > KEYS[i + 1]) i++;
  const x0 = KEYS[i], x1 = KEYS[i + 1], t = clamp((h - x0) / (x1 - x0));
  const slope = (k: number) => (k <= 0 ? (r[1] - r[0]) / (KEYS[1] - KEYS[0]) * 1.2 : k >= KEYS.length - 1 ? (r[k] - r[k - 1]) / (KEYS[k] - KEYS[k - 1]) * 1.4 : (r[k + 1] - r[k - 1]) / (KEYS[k + 1] - KEYS[k - 1]));
  const t2 = t * t, t3 = t2 * t, d = x1 - x0;
  return (2 * t3 - 3 * t2 + 1) * r[i] + (t3 - 2 * t2 + t) * d * slope(i) + (-2 * t3 + 3 * t2) * r[i + 1] + (t3 - t2) * d * slope(i + 1);
}
/** A point on the robe: a is the angle from the front, h runs 0 at the neck to 1 at the hem. */
export function robeAt(b: Body, a: number, h: number, lift: number, out: Vector3): Vector3 {
  const fold = Math.pow(clamp(h), 1.7) * (Math.sin(a * 6 + Math.sin(a * 2) * 1.2) * 0.055 + Math.sin(a * 3 + 1) * 0.03);
  const r = radiusAt(b, h) * (1 + fold) + lift;
  const belly = b.belly * Math.exp(-(((h - 0.55) / 0.28) ** 2)) * Math.max(0, Math.cos(a));
  const droop = Math.pow(clamp(h), 4) * (Math.sin(a + 0.7) * 0.03 + Math.sin(a * 3) * 0.012);
  return out.set(Math.sin(a) * r, lerp(b.neckY, b.hemY, h) - droop, Math.cos(a) * r * b.depth + belly);
}
/** A frame sitting on the robe: Z looks outward, Y up the cloth. */
export function robeFrame(b: Body, a: number, h: number, lift: number): Matrix4 {
  const p = robeAt(b, a, h, lift, new Vector3()), up = robeAt(b, a, h - 0.03, lift, new Vector3()).sub(p).normalize();
  const side = robeAt(b, a + 0.04, h, lift, new Vector3()).sub(p).normalize(), z = new Vector3().crossVectors(side, up).normalize();
  side.crossVectors(up, z).normalize();
  return new Matrix4().makeBasis(side, up, z).setPosition(p);
}
export const waistY = (b: Body) => lerp(b.neckY, b.hemY, 0.42);
/** Upper cloth follows the chest, the skirt follows four hinged panels. */
export const robeBind = (b: Body) => (p: Vector3, _u: number, _v: number, set: SetWeight) => {
  const h = (b.neckY - p.y) / (b.neckY - b.hemY), k = smooth(0.38, 0.72, h), a = Math.atan2(p.x, p.z), c = Math.cos(a), s = Math.sin(a);
  set(B.chest, 1 - k);
  set(c > 0 ? B.skF : B.skB, k * c * c);
  set(s > 0 ? B.skL : B.skR, k * s * s);
};
/** Where the two scarf tails lie on the robe. */
export const TAILS = { f: { a: 0.62, from: 0.1, to: 1.0 }, b: { a: Math.PI - 0.55, from: 0.08, to: 1.06 } } as const;
export function tailPoint(b: Body, end: "f" | "b", t: number, out: Vector3): Vector3 {
  const s = TAILS[end];
  return robeAt(b, s.a + Math.sin(t * 3) * 0.07, lerp(s.from, s.to, t), 0.05 + t * 0.02, out);
}
export const HAT = { y: 0.6, tilt: [-0.13, 0, 0.07] as P3 };
export const hatRadius = (b: Body) => Math.max(b.head.w, b.head.d) * headWidth(b, HAT.y) * 1.13;

export type Joint = { p: P3; r?: P3; s?: P3 };
/** Local rest pose of every bone. hatPath gives the bends of a floppy hat, in hat space. */
export function restPose(b: Body, f: Face, hatPath: [P3, P3, P3] = [[0, 0.2, 0], [0, 0.3, 0], [0, 0.4, 0]]): Record<BoneName, Joint> {
  const hy = headY(b), wy = waistY(b), chestY = lerp(b.neckY, b.hemY, 0.3), v = new Vector3();
  const eye = (s: number): Joint => {
    const x = s * b.head.w * f.gap, y = b.head.h * f.y;
    return { p: [x, y, faceZ(b, x, y) - f.eye * 0.34], r: [-0.04, s * EYE_YAW, -s * f.roll], s: [f.eye, f.eye * f.tall, f.eye * 0.72] };
  };
  const brow = (s: number, i: 0 | 1): Joint => {
    const x = s * b.head.w * f.gap * 1.04, y = b.head.h * f.brow.y + f.brow.lift[i];
    return { p: [x, y, faceZ(b, x, y) + 0.008], r: [-0.25, s * 0.42, -s * f.brow.tilt[i]] };
  };
  const arm = (s: number): Joint => ({ p: [s * b.armX, b.neckY - 0.13 - chestY, 0] });
  const sub = (a: P3, c: P3): P3 => [a[0] - c[0], a[1] - c[1], a[2] - c[2]];
  const out = {
    hips: { p: [0, wy, 0] }, chest: { p: [0, chestY - wy, 0] }, skF: { p: [0, 0, 0] }, skB: { p: [0, 0, 0] }, skL: { p: [0, 0, 0] }, skR: { p: [0, 0, 0] },
    head: { p: [0, hy - chestY, 0.015] }, eyeL: eye(1), eyeR: eye(-1), irisL: { p: [0, 0, 0] }, irisR: { p: [0, 0, 0] }, lidL: { p: [0, 0, 0] }, lidR: { p: [0, 0, 0] },
    browL: brow(1, 0), browR: brow(-1, 1), mouth: { p: [0, -b.head.h * 0.46, faceZ(b, 0, -b.head.h * 0.46)] }, hair: { p: [0, 0, 0] },
    hat: { p: [0, b.head.h * HAT.y, -0.02], r: HAT.tilt }, hatMid: { p: hatPath[0] }, hatTip: { p: sub(hatPath[1], hatPath[0]) }, lamp: { p: sub(hatPath[2], hatPath[1]) },
    armL: arm(1), armR: arm(-1), foreL: { p: [0, -b.arm * 0.5, 0] }, foreR: { p: [0, -b.arm * 0.5, 0] }, handL: { p: [0, -b.arm * 0.5, 0] }, handR: { p: [0, -b.arm * 0.5, 0] },
    footL: { p: [b.footX, 0, 0] }, footR: { p: [-b.footX, 0, 0] },
  } as Record<BoneName, Joint>;
  for (const end of ["f", "b"] as const) {
    let last: P3 = [0, chestY, 0];
    for (let i = 0; i < 5; i++) {
      tailPoint(b, end, i / 5, v);
      const at: P3 = [v.x, v.y, v.z];
      out[`${end}${i}` as BoneName] = { p: sub(at, last) };
      last = at;
    }
  }
  return out;
}
export function restWorld(pose: Record<BoneName, Joint>): Matrix4[] {
  const out: Matrix4[] = [];
  for (const n of NAMES) {
    const j = pose[n], m = mat(j.p, j.r, j.s ?? 1), up = PARENT[n];
    out.push(up ? m.premultiply(out[B[up]]) : m);
  }
  return out;
}
