/** Proportions, faces as numbers, the skeleton, and the bell shape every robe follows. */
import { Matrix4, Vector3 } from "three";
import { BODIES, FACES } from "@/lib/look";
import { clamp, lerp, mat, smooth, type P3, type SetWeight } from "./sculpt";

export type Body = {
  scale: number; hemY: number; neckY: number; /** Robe radii: neck, collar, shoulder, waist, knee, hem. */ radii: number[]; depth: number; belly: number;
  head: { w: number; h: number; d: number; cheek: number; /** How much the face narrows to the chin. */ jaw: number };
  arm: number; armX: number; sleeve: number; hand: number; footX: number; boot: number; stride: number; bounce: number;
};
export const BODY: Record<(typeof BODIES)[number], Body> = {
  round: { scale: 1.08, hemY: 0.15, neckY: 1.1, radii: [0.08, 0.118, 0.198, 0.25, 0.265, 0.33], depth: 0.92, belly: 0.045, head: { w: 0.149, h: 0.198, d: 0.176, cheek: 0.03, jaw: 0.27 }, arm: 0.53, armX: 0.185, sleeve: 0.8, hand: 0.8, footX: 0.1, boot: 0.86, stride: 0.26, bounce: 1 },
  tall: { scale: 1, hemY: 0.15, neckY: 1.38, radii: [0.072, 0.105, 0.178, 0.155, 0.192, 0.272], depth: 0.84, belly: 0, head: { w: 0.139, h: 0.2, d: 0.17, cheek: 0.012, jaw: 0.27 }, arm: 0.65, armX: 0.16, sleeve: 0.74, hand: 0.8, footX: 0.088, boot: 0.84, stride: 0.35, bounce: 0.75 },
  tiny: { scale: 1, hemY: 0.13, neckY: 0.8, radii: [0.074, 0.108, 0.156, 0.175, 0.208, 0.262], depth: 0.92, belly: 0.02, head: { w: 0.146, h: 0.186, d: 0.168, cheek: 0.04, jaw: 0.29 }, arm: 0.4, armX: 0.148, sleeve: 0.66, hand: 0.68, footX: 0.082, boot: 0.74, stride: 0.19, bounce: 1.25 },
  sturdy: { scale: 1.04, hemY: 0.17, neckY: 1.22, radii: [0.1, 0.155, 0.262, 0.238, 0.25, 0.312], depth: 0.8, belly: 0.02, head: { w: 0.153, h: 0.196, d: 0.177, cheek: 0.02, jaw: 0.12 }, arm: 0.59, armX: 0.242, sleeve: 0.92, hand: 0.95, footX: 0.115, boot: 0.98, stride: 0.29, bounce: 0.85 },
};

export type Face = {
  /** Eyeball radius, spacing and height on the head. */ eye: number; gap: number; y: number; iris: number; pupil: number;
  /** Resting angle of the upper lid, lower is wider awake; how far the lower lid sits below the middle. */ lid: number; lower: number; gaze: P3; /** Outward lean of the eyes. */ roll: number;
  brow: { y: number; tilt: [number, number]; lift: [number, number]; thick: number; long: number }; /** Nose length, width, and how far the tip turns up. */ nose: [number, number, number]; color: string;
};
export const EYE_YAW = 0.16;
const DRAWN: Record<(typeof FACES)[number], Face> = {
  beaming: { eye: 0.053, gap: 0.41, y: 0.06, iris: 0.62, pupil: 0.42, lid: -0.5, lower: 0.36, roll: 0.05, gaze: [0, 0.02, 0], brow: { y: 0.36, tilt: [0.1, 0.1], lift: [0.003, 0.005], thick: 0.0095, long: 0.043 }, nose: [0.04, 1.05, 0.15], color: "#5f7384" },
  sly: { eye: 0.051, gap: 0.41, y: 0.06, iris: 0.6, pupil: 0.36, lid: -0.2, lower: 0.34, roll: -0.04, gaze: [0.16, 0, 0], brow: { y: 0.31, tilt: [-0.2, 0.22], lift: [-0.004, 0.012], thick: 0.0095, long: 0.047 }, nose: [0.054, 0.86, -0.1], color: "#a2712a" },
  dreamy: { eye: 0.056, gap: 0.42, y: 0.05, iris: 0.66, pupil: 0.46, lid: -0.34, lower: 0.36, roll: 0.09, gaze: [0.08, 0.1, 0], brow: { y: 0.38, tilt: [0.2, 0.2], lift: [0.003, 0.003], thick: 0.007, long: 0.04 }, nose: [0.034, 0.85, 0.3], color: "#6a5f86" },
  gobsmacked: { eye: 0.057, gap: 0.43, y: 0.07, iris: 0.5, pupil: 0.32, lid: -0.82, lower: 0.56, roll: 0.05, gaze: [0, 0, 0], brow: { y: 0.46, tilt: [0.16, 0.16], lift: [0.006, 0.01], thick: 0.0085, long: 0.041 }, nose: [0.04, 0.95, 0.2], color: "#4c7291" },
  bearded: { eye: 0.047, gap: 0.4, y: 0.08, iris: 0.62, pupil: 0.4, lid: -0.4, lower: 0.32, roll: 0.02, gaze: [0, 0, 0], brow: { y: 0.33, tilt: [-0.06, -0.12], lift: [0, 0.004], thick: 0.014, long: 0.05 }, nose: [0.052, 1.35, 0], color: "#58788f" },
  spectacled: { eye: 0.052, gap: 0.43, y: 0.05, iris: 0.6, pupil: 0.42, lid: -0.48, lower: 0.36, roll: 0.04, gaze: [0, -0.02, 0], brow: { y: 0.42, tilt: [0.12, -0.04], lift: [0.006, 0], thick: 0.0085, long: 0.043 }, nose: [0.05, 0.95, 0.05], color: "#7a5636" },
};
/** Eyes sit half way down a real head, lower than anyone draws them. */
export const FACE = Object.fromEntries(FACES.map((n) => { const f = DRAWN[n]; return [n, { ...f, eye: f.eye * 1.3, iris: f.iris * 1.2, nose: [f.nose[0] * 0.98, f.nose[1] * 1.12, f.nose[2]], y: f.y - 0.05, brow: { ...f.brow, y: f.brow.y - 0.02, thick: f.brow.thick * 1.45, long: f.brow.long * 1.1 } }]; })) as Record<(typeof FACES)[number], Face>;

export const NAMES = [
  "hips", "chest", "skF", "skB", "skL", "skR", "head", "eyeL", "eyeR", "irisL", "irisR", "lidL", "lidR", "browL", "browR", "mouth", "hair",
  "hat", "hatMid", "hatTip", "lamp", "armL", "foreL", "handL", "armR", "foreR", "handR", "footL", "footR",
  "curlL", "tipL", "curlR", "tipR",
  "f0", "f1", "f2", "f3", "f4", "b0", "b1", "b2", "b3", "b4",
] as const;
export type BoneName = (typeof NAMES)[number];
export const B = Object.fromEntries(NAMES.map((n, i) => [n, i])) as Record<BoneName, number>;
export const PARENT: Partial<Record<BoneName, BoneName>> = {
  chest: "hips", skF: "hips", skB: "hips", skL: "hips", skR: "hips", head: "chest", eyeL: "head", eyeR: "head", irisL: "eyeL", irisR: "eyeR", lidL: "eyeL", lidR: "eyeR",
  browL: "head", browR: "head", mouth: "head", hair: "head", hat: "head", hatMid: "hat", hatTip: "hatMid", lamp: "hatTip",
  armL: "chest", foreL: "armL", handL: "foreL", armR: "chest", foreR: "armR", handR: "foreR",
  curlL: "handL", tipL: "curlL", curlR: "handR", tipR: "curlR",
  f0: "chest", f1: "f0", f2: "f1", f3: "f2", f4: "f3", b0: "chest", b1: "b0", b2: "b1", b3: "b2", b4: "b3",
};

/** Half-width of the head at a height, both in head units. */
export function headWidth(b: Body, yn: number): number {
  // Cheekbones, a hollow at the temples, and cheeks that run nearly straight down to a jaw that turns its corner beside the mouth.
  const n = yn > 0 ? 2.25 : 2.7;
  return Math.pow(Math.max(0, 1 - Math.pow(Math.abs(yn), n)), 1 / n) * (1 + b.head.cheek * Math.exp(-(((yn + 0.14) / 0.24) ** 2)) - 0.055 * Math.exp(-(((yn - 0.34) / 0.18) ** 2))) * (1 - b.head.jaw * (0.74 * smooth(-0.1, -0.82, yn) + 0.55 * smooth(-0.7, -1, yn)));
}
/** How far forward the front of the head reaches at x (in half-widths): flatter than a ball, turning at the temples. */
export const brow3 = (xn: number) => Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(xn)), 2.5)), 1 / 2.5);
/** Skull behind the ears is fuller above and tucks in at the nape. */
export const headDepth = (b: Body, yn: number, front: boolean) => b.head.d * (front ? 1 - 0.05 * smooth(0.3, 0.95, yn) : 1.04 + 0.1 * Math.exp(-(((yn - 0.2) / 0.45) ** 2)) - 0.34 * smooth(-0.3, -1, yn));
export const NOSE_Y = -0.27;
/** Bone and flesh on the front of the head, in metres outward: brow, sockets, nose, cheeks, muzzle and chin. */
export function relief(b: Body, f: Face, x: number, y: number): number {
  const X = Math.abs(x) / b.head.w, Y = y / b.head.h, g = (at: number, w: number, v: number) => Math.exp(-(((v - at) / w) ** 2)), [long, wide, up] = f.nose;
  const tip = NOSE_Y + up * 0.12, ridge = smooth(0.24, tip + 0.02, Y), under = smooth(tip - 0.16, tip + 0.02, Y), w = (0.07 + 0.066 * ridge * ridge) * wide;
  const nose = long * (0.16 * g(0.12, 0.14, Y) + Math.pow(ridge, 1.35 - up) * under) * Math.exp(-Math.pow(X / w, 2)) + (long * 0.36 + 0.004) * wide * g(0.14 * wide, 0.06 * wide, X) * g(tip - 0.04, 0.052, Y);
  const U = b.head.w / 0.2;
  return U * (1.12 * nose + 0.021 * g(f.y + 0.25, 0.1, Y) * g(f.gap, 0.36, X) - 0.031 * g(f.gap, 0.25, X) * g(f.y, 0.16, Y) - 0.009 * g(0, 0.14, X) * g(f.y + 0.1, 0.1, Y)
    + 0.013 * g(0.62, 0.2, X) * g(-0.17, 0.13, Y) - 0.009 * g(0.62, 0.17, X) * g(-0.46, 0.16, Y) + 0.008 * g(0.6, 0.2, X) * g(-0.72, 0.13, Y) + 0.013 * g(0, 0.34, X) * g(-0.54, 0.16, Y) - 0.004 * g(0, 0.05, X) * g(-0.43, 0.05, Y) - 0.009 * g(0, 0.25, X) * g(-0.71, 0.05, Y)
    + 0.021 * g(0, 0.25, X) * g(-0.86, 0.11, Y) - 0.004 * g(0.4 + (-0.36 - Y) * 0.3, 0.06, X) * g(-0.46, 0.13, Y) - 0.007 * g(0.95, 0.2, X) * g(0.25, 0.25, Y));
}
/** How far forward the face is at x, y. */
export function faceZ(b: Body, f: Face, x: number, y: number): number {
  const yn = clamp(y / b.head.h, -0.98, 0.98), l = headWidth(b, yn), xn = clamp(x / (b.head.w * l), -0.985, 0.985), c = Math.sqrt(1 - xn * xn);
  return headDepth(b, yn, true) * l * brow3(xn) + relief(b, f, x, y) * smooth(0.05, 0.4, c);
}
export const headY = (b: Body) => b.neckY + b.head.h * 1.1;

const KEYS = [0, 0.05, 0.17, 0.5, 0.75, 1];
function radiusAt(b: Body, h: number): number {
  const r = b.radii; let i = 0;
  while (i < KEYS.length - 2 && h > KEYS[i + 1]) i++;
  const x0 = KEYS[i], x1 = KEYS[i + 1], t = clamp((h - x0) / (x1 - x0));
  const slope = (k: number) => (k <= 0 ? (r[1] - r[0]) / (KEYS[1] - KEYS[0]) * 1.2 : k >= KEYS.length - 1 ? (r[k] - r[k - 1]) / (KEYS[k] - KEYS[k - 1]) * 1.4 : (r[k + 1] - r[k - 1]) / (KEYS[k + 1] - KEYS[k - 1]));
  const t2 = t * t, t3 = t2 * t, d = x1 - x0;
  return (2 * t3 - 3 * t2 + 1) * r[i] + (t3 - 2 * t2 + t) * d * slope(i) + (-2 * t3 + 3 * t2) * r[i + 1] + (t3 - t2) * d * slope(i + 1);
}
/** 1 on the crest of a fold, 0 in the valley. Heavy cloth: broad crests, narrow valleys, none of them alike. */
export const foldAt = (a: number) => Math.pow(Math.abs(Math.sin(a * 4.5 + Math.sin(a * 2 + 1) * 1.05 + Math.sin(a * 3 + 2.2) * 0.45)), 0.62);
/** Each fold lets go of the body at its own height, and some hang much deeper than others. */
const letsGo = (a: number) => 0.36 + 0.13 * Math.sin(a * 2 + 0.6) + 0.08 * Math.sin(a * 5 + 1.3), deepAt = (a: number) => 0.25 + 0.085 * Math.sin(a * 3 + 0.4) + 0.05 * Math.sin(a * 7 + 2);
/** A point on the robe: a is the angle from the front, h runs 0 at the neck to 1 at the hem. */
export function robeAt(b: Body, a: number, h: number, lift: number, out: Vector3): Vector3 {
  const k = smooth(letsGo(a), 1, h) * (1 - 0.12 * smooth(0.9, 1, h)), fold = k * ((foldAt(a + 0.05 * Math.sin(h * 5 + a)) - 0.72) * deepAt(a) + Math.sin(a * 3 + 1) * 0.035) + 0.022 * Math.sin(a * 19 + Math.sin(a * 4) * 2) * Math.exp(-(((h - 0.47) / 0.07) ** 2));
  const drag = 0.012 * Math.sin(h * 26 + a * 3) * Math.exp(-(((h - 0.3) / 0.12) ** 2)) * Math.sin(a * 2);
  const r = radiusAt(b, h) * (1 + fold + drag) + lift;
  const belly = b.belly * Math.exp(-(((h - 0.55) / 0.28) ** 2)) * Math.max(0, Math.cos(a));
  const droop = Math.pow(clamp(h), 4) * (Math.sin(a + 0.7) * 0.014 + Math.sin(a * 3) * 0.007);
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
export const TAILS = { f: { a: 0.6, from: 0.09, to: 0.72 }, b: { a: Math.PI - 0.55, from: 0.07, to: 0.8 } } as const;
export function tailPoint(b: Body, end: "f" | "b", t: number, out: Vector3): Vector3 {
  const s = TAILS[end];
  return robeAt(b, s.a + Math.sin(t * 3) * 0.07, lerp(s.from, s.to, t), 0.04 + t * 0.025, out);
}
export const MOUTH_Y = 0.565;
export const HAT = { y: 0.5, tilt: [-0.13, 0, 0.07] as P3 };
export const hatRadius = (b: Body) => Math.max(b.head.w, b.head.d) * headWidth(b, HAT.y) * 1.16;

export type Joint = { p: P3; r?: P3; s?: P3 };
/** Local rest pose of every bone. hatPath gives the bends of a floppy hat, in hat space. */
export function restPose(b: Body, f: Face, hatPath: [P3, P3, P3] = [[0, 0.2, 0], [0, 0.3, 0], [0, 0.4, 0]]): Record<BoneName, Joint> {
  const hy = headY(b), wy = waistY(b), chestY = lerp(b.neckY, b.hemY, 0.3), v = new Vector3();
  const eye = (s: number): Joint => {
    const x = s * b.head.w * f.gap, y = b.head.h * f.y, e = f.eye * (b.head.w / 0.2) * 0.88;
    return { p: [x, y, faceZ(b, f, x, y) - e * 0.5], r: [-0.03, s * EYE_YAW, -s * f.roll], s: [e, e, e] };
  };
  const brow = (s: number, i: 0 | 1): Joint => {
    const x = s * b.head.w * f.gap * 1.04, y = b.head.h * f.brow.y + f.brow.lift[i];
    return { p: [x, y, faceZ(b, f, x, y) + 0.002], r: [-0.2, s * 0.4, -s * f.brow.tilt[i]] };
  };
  const arm = (s: number): Joint => ({ p: [s * b.armX, b.neckY - 0.13 - chestY, 0] });
  const sub = (a: P3, c: P3): P3 => [a[0] - c[0], a[1] - c[1], a[2] - c[2]];
  const out = {
    hips: { p: [0, wy, 0] }, chest: { p: [0, chestY - wy, 0] }, skF: { p: [0, 0, 0] }, skB: { p: [0, 0, 0] }, skL: { p: [0, 0, 0] }, skR: { p: [0, 0, 0] },
    head: { p: [0, hy - chestY, 0.02] }, eyeL: eye(1), eyeR: eye(-1), irisL: { p: [0, 0, 0] }, irisR: { p: [0, 0, 0] }, lidL: { p: [0, 0, 0] }, lidR: { p: [0, 0, 0] },
    browL: brow(1, 0), browR: brow(-1, 1), mouth: { p: [0, -b.head.h * MOUTH_Y, faceZ(b, f, 0, -b.head.h * MOUTH_Y)] }, hair: { p: [0, 0, 0] },
    hat: { p: [0, b.head.h * HAT.y, -0.02], r: HAT.tilt }, hatMid: { p: hatPath[0] }, hatTip: { p: sub(hatPath[1], hatPath[0]) }, lamp: { p: sub(hatPath[2], hatPath[1]) },
    armL: arm(1), armR: arm(-1), foreL: { p: [0, -b.arm * 0.5, 0] }, foreR: { p: [0, -b.arm * 0.5, 0] }, handL: { p: [0, -b.arm * 0.5, 0] }, handR: { p: [0, -b.arm * 0.5, 0] },
    curlL: { p: [0, -0.104 * b.hand, 0] }, tipL: { p: [0, -0.05 * b.hand, 0] }, curlR: { p: [0, -0.104 * b.hand, 0] }, tipR: { p: [0, -0.05 * b.hand, 0] },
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
