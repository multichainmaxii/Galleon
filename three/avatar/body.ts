/** The person inside the clothes: neck and collarbones, arms, hands with knuckles and nails, legs, hose and boots. */
import { BufferAttribute, BufferGeometry, Color, Vector3 } from "three";
import { BODIES, type Look, type Outfit } from "@/lib/look";
import type { Quality } from "../contracts";
import { flushOf, skinOf, STUFF } from "./dye";
import { armTop, B, DIGITS, ELBOW, HAND, handFit, restPose, restWorld, SHOULDER_Z, torsoAt, track, trunk, type Body, type Digit } from "./rig";
import { Batch, bump, clamp, fired, grid, lerp, lock, mat, mix, ring, segs, smooth, type AddOptions, type Bind, type Clay, type Kit, type P3, type PaintFn, type Seg } from "./sculpt";

const SKIN: AddOptions = { mat: "skin" }, WOOL: AddOptions = { mat: "cloth" };
const side = (e: number) => (e > 0 ? "L" : "R") as "L" | "R";

// ---- Surfaces clothes can be fitted to -------------------------------------------------------------

/** Where the head's neck meets the body's: a level ring at the base of the neck. Corner i of NECK_SIDES sits at angle i / n of a turn from the front, towards +X. Both halves are all `neck` bone here. */
export type NeckRing = { center: Vector3; /** Half width, and half depth. */ rx: number; rz: number; y: number; /** The ring itself and everything above it up to the skull, so the two halves are one shape. */ at(a: number, y: number, out: Vector3): Vector3; normal(a: number, y: number, out: Vector3): Vector3 };
export const NECK_SIDES = (s: Seg) => s(32, 16);
export function neckRing(b: Body): NeckRing {
  const y = b.neckY, t = b.torso, p = new Vector3(), q = new Vector3();
  const at = (a: number, h: number, out: Vector3) => bareAt(b, a, h, out);
  return {
    y, rx: t.w(1), rz: (t.f(1) + t.k(1)) / 2, center: new Vector3(0, y, (t.f(1) - t.k(1)) / 2), at,
    normal(a, h, out) { at(a + 0.04, h, p).sub(at(a - 0.04, h, q)); at(a, h + 0.004, out).sub(at(a, h - 0.004, q)); return out.cross(p).normalize().negate(); },
  };
}
/** The bare trunk: torsoAt with the muscle and bone that show on skin. */
export function bareAt(b: Body, a: number, y: number, out: Vector3): Vector3 {
  const t = trunk(b, y), q = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))), lean = 1.15 - 0.35 * (b.girth - 0.86), on = (at: number, w: number) => bump(q, at, w), up = (at: number, w: number) => bump(t, at, w);
  // The long muscle from behind each ear to the notch between the collarbones.
  const rope = smooth(0.885, 0.93, t) * smooth(1.2, 1.1, t), along = lerp(0.3, 1.75, smooth(0.9, 1.16, t));
  let d = rope * (0.0085 * on(along, 0.24) - 0.003 * on(along - 0.55, 0.24) - 0.0035 * on(along + 0.6, 0.3));
  // Windpipe, the notch, collarbones from it to the points of the shoulders, and the hollows above them.
  d += 0.0035 * on(0, 0.3) * up(1.035, 0.05) - 0.011 * on(0, 0.17) * up(0.9, 0.026);
  const bone = 0.882 + 0.02 * smooth(0.2, 1.3, q) - 0.008 * Math.sin(q * 3.4);
  d += lean * (0.0125 * up(bone, 0.019) * smooth(0.1, 0.24, q) * smooth(1.65, 1.3, q) - 0.012 * up(bone + 0.046, 0.022) * on(0.85, 0.4));
  // Chest, breastbone, shoulder blades and the furrow of the spine.
  d += 0.013 * on(0.62, 0.36) * up(0.67, 0.085) - 0.008 * on(0, 0.14) * up(0.68, 0.14) + 0.013 * on(2.5, 0.28) * up(0.74, 0.09) - 0.011 * on(Math.PI, 0.17) * smooth(0.95, 0.7, t);
  return torsoAt(b, a, y, d * (b.height / 1.86), out);
}
/** How the trunk's weight is shared, for anything worn close to it. */
export const torsoBind = (b: Body): Bind => (p, _u, _v, set) => {
  const t = trunk(b, p.y), chest = smooth(0.42, 0.68, t), hips = smooth(0.4, 0.16, t), neck = smooth(0.86, 0.985, t) * smooth(b.armX * 0.95, b.armX * 0.5, Math.abs(p.x)), clav = 0.75 * smooth(b.armX * 0.3, b.armX * 0.95, Math.abs(p.x)) * smooth(0.68, 0.84, t);
  set(B.neck, neck); set(p.x > 0 ? B.clavL : B.clavR, clav * (1 - neck)); set(B.chest, chest * (1 - neck) * (1 - clav)); set(B.hips, hips); set(B.spine, (1 - chest) * (1 - hips));
};

const ARM_T = [-0.068, -0.035, 0.03, 0.12, 0.27, 0.42, 0.53, 0.62, 0.76, 0.9, 1];
const ARM = { w: track(ARM_T, [0.012, 0.034, 0.046, 0.0475, 0.042, 0.0385, 0.039, 0.0425, 0.036, 0.0262, 0.0212]), f: track(ARM_T, [0.012, 0.038, 0.053, 0.0545, 0.0515, 0.045, 0.041, 0.05, 0.044, 0.0345, 0.0305]), k: track(ARM_T, [0.012, 0.038, 0.053, 0.053, 0.046, 0.044, 0.046, 0.046, 0.04, 0.032, 0.0295]) };
/** A point on an arm: e is 1 for the left, t runs 0 at the shoulder to 1 at the wrist, a from the front round to the outside. */
export function armAt(b: Body, e: number, t: number, a: number, lift: number, out: Vector3): Vector3 {
  const g = lerp(b.girth, b.hand * b.palm, smooth(0.6, 1, t)), s = Math.sin(a), c = Math.cos(a), w = ARM.w(t) * g + lift, d = (c > 0 ? ARM.f(t) : ARM.k(t)) * g + lift;
  return out.set(e * (b.armX - 0.03 * smooth(0.1, -0.06, t) + s * w), armTop(b) - t * b.arm, SHOULDER_Z + c * d);
}
/** Shoulder, upper arm, elbow, forearm and wrist. */
export const armBind = (b: Body, e: number): Bind => {
  const clav = B[`clav${side(e)}`], arm = B[`arm${side(e)}`], fore = B[`fore${side(e)}`], hand = B[`hand${side(e)}`];
  return (p, _u, _v, set) => {
    const t = (armTop(b) - p.y) / b.arm, sh = 0.75 * smooth(0.13, -0.09, t), f = smooth(ELBOW - 0.075, ELBOW + 0.075, t), h = 0.9 * smooth(0.84, 1.02, t);
    set(clav, sh); set(arm, (1 - sh) * (1 - f)); set(fore, f * (1 - h)); set(hand, f * h);
  };
};

const LEG_T = [-0.1, 0, 0.28, 0.5, 0.61, 0.72, 0.87, 1];
const LEG = { w: track(LEG_T, [0.084, 0.086, 0.073, 0.054, 0.0545, 0.0535, 0.0405, 0.035]), f: track(LEG_T, [0.09, 0.094, 0.082, 0.061, 0.05, 0.045, 0.039, 0.038]), k: track(LEG_T, [0.1, 0.096, 0.077, 0.052, 0.064, 0.069, 0.051, 0.045]) };
/** A point on a leg at height y; a from the front round to +X. */
export function legAt(b: Body, e: number, y: number, a: number, lift: number, out: Vector3): Vector3 {
  const t = y > b.kneeY ? 0.5 * (1 - (y - b.kneeY) / (b.hipY - b.kneeY)) : 0.5 + 0.5 * ((b.kneeY - y) / (b.kneeY - b.ankleY)), g = (b.girth * b.height) / 1.86, s = Math.sin(a), c = Math.cos(a);
  return out.set(e * b.footX + s * (LEG.w(t) * g + lift), y, c * ((c > 0 ? LEG.f(t) : LEG.k(t)) * g + lift));
}
export const legBind = (b: Body, e: number): Bind => {
  const thigh = B[`thigh${side(e)}`], shin = B[`shin${side(e)}`];
  return (p, _u, _v, set) => { const k = smooth(b.kneeY + 0.06, b.kneeY - 0.06, p.y), h = 0.6 * smooth(b.hipY - 0.06, b.hipY + 0.08, p.y); set(B.hips, h); set(thigh, (1 - h) * (1 - k)); set(shin, k); };
};

// ---- The hand --------------------------------------------------------------------------------------
// One soft solid of bones and pads. Simple tubes are pressed onto its skin, so fingers grow out of the palm without a seam.

/** A rod that thickens from ra to rb, and how softly it melts into what came before. */
type Rod = [ax: number, ay: number, az: number, ra: number, bx: number, by: number, bz: number, rb: number, soft: number];
const rod = (a: P3, ra: number, c: P3, rb: number, soft: number): Rod => [...a, ra, ...c, rb, soft];
const shift = (p: P3, x: number, y = 0, z = 0): P3 => [p[0] + x, p[1] + y, p[2] + z];
const between = (a: P3, c: P3, t: number): P3 => [lerp(a[0], c[0], t), lerp(a[1], c[1], t), lerp(a[2], c[2], t)];
const melt = (a: number, c: number, k: number) => { const h = Math.max(0, k - Math.abs(a - c)) / k; return Math.min(a, c) - h * h * k * 0.25; };
function depth(rods: readonly Rod[], x: number, y: number, z: number): number {
  let d = 1;
  for (const [ax, ay, az, ra, bx, by, bz, rb, soft] of rods) {
    const ux = bx - ax, uy = by - ay, uz = bz - az, px = x - ax, py = y - ay, pz = z - az, t = clamp((px * ux + py * uy + pz * uz) / (ux * ux + uy * uy + uz * uz + 1e-9));
    const qx = px - ux * t, qy = py - uy * t, qz = pz - uz * t;
    d = melt(d, Math.sqrt(qx * qx + qy * qy + qz * qz) - ra - (rb - ra) * t, soft);
  }
  return d;
}
const ROOTS: P3[] = [[0.001, -0.004, 0.0125], [0.002, -0.004, 0.0045], [0.0015, -0.004, -0.004], [0, -0.004, -0.012]];
const LONG = DIGITS.slice(1) as Digit[];
const PALM: Rod[] = [
  rod([0, 0.06, 0.0095], 0.0255, [0, -0.012, 0.0095], 0.0182, 0.01), rod([0, 0.06, -0.0095], 0.0245, [0, -0.012, -0.0095], 0.018, 0.01),
  ...LONG.map((d, i) => rod(ROOTS[i], 0.0135, shift(HAND[d].at[0], -0.002, 0.004), HAND[d].r[0] * 1.06, 0.012)),
  // Ball of the thumb, heel of the hand, the pads under the fingers, and the web between thumb and finger.
  rod([-0.0085, -0.02, 0.017], 0.0155, [-0.0135, -0.05, 0.04], 0.0118, 0.014), rod([-0.0125, -0.03, 0.01], 0.0125, [-0.012, -0.056, 0.021], 0.0105, 0.012),
  rod([0.001, -0.03, -0.0125], 0.0125, [0.0005, -0.07, -0.0225], 0.0098, 0.01), rod([-0.0075, -0.022, -0.017], 0.014, [-0.0085, -0.064, -0.0275], 0.0112, 0.012), rod([-0.0075, -0.079, 0.024], 0.0092, [-0.0095, -0.071, -0.028], 0.0086, 0.01), rod([-0.004, -0.046, 0.029], 0.0075, [0, -0.064, 0.0285], 0.0072, 0.016),
  // Knuckles, the cords that lift the fingers, and the bump on the outside of the wrist.
  ...LONG.map((d) => { const k = shift(HAND[d].at[0], 0.0032, 0.0035); return rod(k, HAND[d].r[0] * 0.93, shift(k, 0, -0.003), HAND[d].r[0] * 0.9, 0.006); }),
  ...LONG.map((d, i) => rod(shift(ROOTS[i], 0.0125, -0.014), 0.0026, shift(HAND[d].at[0], 0.0108, 0.006), 0.0028, 0.006)),
  rod([0.0095, 0.02, -0.0165], 0.0115, [0.0085, 0.014, -0.0165], 0.0105, 0.01),
];
const FLESH = Object.fromEntries(DIGITS.map((d) => {
  const { at, r, pad } = HAND[d], q = (p: P3, k: number): P3 => [p[0] + pad[0] * k, p[1] + pad[1] * k, p[2] + pad[2] * k], R = r.map((v) => v * 0.95);
  return [d, [
    rod(at[0], R[0], at[1], R[1], 0.002), rod(at[1], R[1], at[2], R[2], 0.002), rod(at[2], R[2], at[3], R[3], 0.002),
    // Bone at the back of each joint, flesh on the underside between them.
    rod(q(at[1], -0.0019), R[1] * 0.9, q(at[1], -0.0016), R[1] * 0.9, 0.003), rod(q(at[2], -0.001), R[2] * 0.9, q(at[2], -0.0008), R[2] * 0.9, 0.003),
    rod(q(between(at[0], at[1], 0.35), 0.0022), R[0] * 0.9, q(between(at[0], at[1], 0.7), 0.0016), R[1] * 0.9, 0.005), rod(q(between(at[1], at[2], 0.4), 0.0016), R[1] * 0.9, q(between(at[1], at[2], 0.65), 0.0014), R[2] * 0.94, 0.005),
    rod(q(between(at[2], at[3], 0.45), 0.0012), R[2] * 0.93, q(between(at[2], at[3], 0.85), 0.0012), R[3] * 0.98, 0.005),
  ]];
})) as Record<Digit, Rod[]>;
type Field = (x: number, y: number, z: number) => number;
const palmField: Field = (x, y, z) => depth(PALM, x, y, z);
/** Palm and one digit together. They melt into each other more and more along the digit, and not at all at its root, where its skin must lie flush on the palm. */
const digitField = (d: Digit): Field => {
  const [a, c] = HAND[d].at, [from, to, clear] = d === "thumb" ? [0.48, 0.85, 1.2] : [-0.12, 0.38, 0.6], long = (a[0] - c[0]) ** 2 + (a[1] - c[1]) ** 2 + (a[2] - c[2]) ** 2;
  return (x, y, z) => { const t = ((x - a[0]) * (c[0] - a[0]) + (y - a[1]) * (c[1] - a[1]) + (z - a[2]) * (c[2] - a[2])) / long; if (t > clear) return depth(FLESH[d], x, y, z); return melt(palmField(x, y, z), depth(FLESH[d], x, y, z), 0.0003 + 0.008 * smooth(from, to, t)); };
};
/** Which way is out at a point where the field is d. */
const slope = (f: Field, p: Vector3, d: number, out: Vector3) => { const h = 0.0005, { x, y, z } = p; return out.set(f(x + h, y, z) - d, f(x, y + h, z) - d, f(x, y, z + h) - d).multiplyScalar(1 / h); };
/** Moves a point onto the skin and returns which way the skin faces there. */
function press(f: Field, p: Vector3, n: Vector3) {
  for (let i = 0; i < 2; i++) { const d = f(p.x, p.y, p.z); slope(f, p, d, n); p.addScaledVector(n, -clamp(d, -0.012, 0.012) / Math.max(0.3, n.lengthSq())); }
  slope(f, p, f(p.x, p.y, p.z), n).normalize();
}
type Sheet = { geo: BufferGeometry; bones: (p: Vector3, v: number, set: (name: string, w: number) => void) => void; tone: PaintFn; nail?: boolean };
/** Every vertex pressed onto the skin. */
function skinned(geo: BufferGeometry, f: Field): BufferGeometry {
  const P = geo.attributes.position as BufferAttribute, N = geo.attributes.normal as BufferAttribute, p = new Vector3(), n = new Vector3();
  for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i); press(f, p, n); P.setXYZ(i, p.x, p.y, p.z); N.setXYZ(i, n.x, n.y, n.z); }
  return geo;
}
/** The drawn left hand, sculpted once for each quality. Tones are amounts of shadow, flush and palm. */
const drawn = new Map<Quality, Sheet[]>();
function sculptHand(q: Quality): Sheet[] {
  const ready = drawn.get(q); if (ready) return ready;
  const n = (full: number, mid: number, low: number) => [low, mid, full][q], out: Sheet[] = [], c0 = new Vector3(), dir = new Vector3();
  const under = (x: number) => smooth(0.004, -0.014, x);
  // The palm: rings down from the wrist, then over the ends of the bones.
  const rows = q === 2 ? [0.028, 0.018, 0.009, 0, -0.01, -0.02, -0.03, -0.04, -0.05, -0.06, -0.069, -0.077] : q === 1 ? [0.028, 0.014, 0, -0.016, -0.032, -0.048, -0.063, -0.076] : [0.028, -0.005, -0.04, -0.072], ends = n(3, 2, 1), all = rows.length + ends - 1;
  // The last ring follows the line of the knuckles. Past it the fingers' own skin takes over, and the palm ducks inside.
  const line = track(LONG.map((d) => HAND[d].at[0][2]).reverse(), LONG.map((d) => HAND[d].at[0][1]).reverse()), last = rows[rows.length - 1];
  const palm = grid(n(22, 13, 7), all, (u, v, o) => {
    const j = Math.round(v * all), a = u * Math.PI * 2, over = j < rows.length ? 0 : ((j - rows.length + 1) / ends) * Math.PI * 0.5;
    const y = rows[Math.min(j, rows.length - 1)]; c0.set(-0.002, lerp(y, line(Math.cos(a) / Math.max(28 * Math.abs(Math.cos(a)), 66 * Math.abs(Math.sin(a)))) + 0.0045, smooth(-0.03, last, y)), 0.002); dir.set(Math.sin(a) * Math.cos(over), -Math.sin(over), Math.cos(a) * Math.cos(over) * 1.0);
    let t = 0.06; for (let i = 0; i < 9; i++) t -= 0.95 * palmField(c0.x + dir.x * t, c0.y + dir.y * t, c0.z + dir.z * t);
    o.copy(c0).addScaledVector(dir, Math.max(t, 0.002));
  }, true);
  skinned(palm, palmField);
  for (let i = n(22, 13, 7) * rows.length, P = palm.attributes.position, N = palm.attributes.normal; i < P.count; i++) P.setXYZ(i, P.getX(i) - N.getX(i) * 0.007, P.getY(i) - N.getY(i) * 0.007, P.getZ(i) - N.getZ(i) * 0.007);
  out.push({
    geo: palm,
    bones(p, _v, set) {
      // Flesh at the root of a digit gives a little when it bends.
      let left = 1;
      const th = 0.65 * smooth(0.02, 0.042, p.z + (-p.y - 0.045) * 0.12) * smooth(-0.014, -0.036, p.y) * smooth(-0.078, -0.06, p.y); set("thumb0", th); left -= th;
      for (const d of LONG) { const [x, y, z] = HAND[d].at[0], w = 0.3 * smooth(y + 0.002, y - 0.011, p.y) * smooth(0.0115, 0.006, Math.abs(p.z - z)) * smooth(0.03, 0.01, Math.abs(p.x - x)); set(`${d}0`, w); left -= w; }
      set("hand", left);
    },
    tone: (c, p) => {
      let red = 0.5 * under(p.x) * (bump(p.z, 0.022, 0.012) + bump(p.z, -0.026, 0.01)) * smooth(-0.01, -0.03, p.y), dark = 0;
      for (const d of LONG) { const [x, y, z] = HAND[d].at[0], k = Math.hypot(p.y - y - 0.003, p.z - z) / 0.008; if (p.x > x) red += 0.5 * Math.exp(-k * k); else dark += 0.5 * bump(p.y, y - 0.008, 0.005); dark += 0.35 * (p.x > 0 ? 1 : 0) * smooth(-0.045, -0.085, p.y) * bump(Math.abs(p.z - z), 0.0105, 0.003); }
      // The two great lines of the palm.
      if (p.x < -0.004) dark += 0.45 * bump(Math.hypot(p.y + 0.035, p.z - 0.03), 0.031, 0.0022) + 0.4 * bump(p.y + 0.068 + p.z * 0.25, 0, 0.002);
      c.setRGB(clamp(dark), clamp(red), under(p.x));
    },
  });
  for (const d of DIGITS) {
    const { at, r, pad } = HAND[d], J = at.map((p) => new Vector3(...p)), legs = [0, 1, 2].map((i) => J[i].distanceTo(J[i + 1])), f = digitField(d);
    // Rings gather at the joints, where the skin has to fold.
    const s: number[] = [], joint = (i: number) => (q === 2 ? [i - 0.13, i, i + 0.15] : q === 1 ? [i - 0.1, i + 0.1] : [i]);
    // The first two rings are wide, back and front, and lie on the palm, so each digit brings its own web of skin with it.
    const thumb = d === "thumb", flare = (x: number) => (thumb ? 0.007 * smooth(0.72, 0.45, x) : 0.0095 * smooth(0.13, -0.16, x));
    s.push(...(thumb ? [0.45, 0.62] : [-0.16, 0.05]), ...(thumb ? (q ? [0.78] : []) : q === 2 ? [0.2, 0.4, 0.64] : q === 1 ? [0.25, 0.6] : [0.45]), ...joint(1), ...(q === 2 ? [1.5] : []), ...joint(2), ...(q === 2 ? [2.4, 2.7] : [2.55]));
    const caps = n(3, 2, 1), all2 = s.length + caps - 1, X = new Vector3(...pad).negate(), T = new Vector3(), Z = new Vector3(), D = new Vector3(), C = new Vector3();
    const spine = (x: number, lift: number, a: number, far: number, o: Vector3) => {
      const i = clamp(Math.floor(x), 0, 2), t = x - i; C.copy(J[i]).lerp(J[i + 1], t); T.copy(J[i + 1]).sub(J[i]).normalize(); D.copy(X).addScaledVector(T, -X.dot(T)).normalize(); Z.crossVectors(D, T);
      return o.copy(C).addScaledVector(D, Math.cos(a) * lift).addScaledVector(Z, Math.sin(a) * lift).addScaledVector(T, far);
    };
    const width = (x: number) => lerp(r[Math.min(2, Math.floor(Math.max(0, x)))], r[Math.min(3, Math.floor(Math.max(0, x)) + 1)], clamp(x) === x ? x : x - Math.floor(x));
    const tube = grid(n(10, 7, 4), all2, (u, v, o) => {
      const j = Math.round(v * all2), a = u * Math.PI * 2;
      if (j < s.length) { const x = s[j]; spine(x, width(Math.max(0, x)) + flare(x) * (thumb ? 1 : 0.15 + 0.85 * Math.cos(a) ** 2), a, x < 0 ? x * legs[0] : 0, o); }
      else { const over = Math.pow((j - s.length + 1) / caps, 1.1) * Math.PI * 0.5; spine(2.9999, r[3] * Math.cos(over), a, r[3] * Math.sin(over), o); }
    }, true);
    skinned(tube, f);
    for (let i = 0, P = tube.attributes.position, N = tube.attributes.normal; i < n(10, 7, 4); i++) P.setXYZ(i, P.getX(i) - N.getX(i) * 0.0007, P.getY(i) - N.getY(i) * 0.0007, P.getZ(i) - N.getZ(i) * 0.0007);
    const at3 = (v: number) => { const j = Math.round(v * all2); return j < s.length ? s[j] : 3; };
    out.push({
      geo: tube,
      bones(_p, v, set) { const x = at3(v), one = smooth(0.84, 1.18, x), two = smooth(1.84, 2.18, x), own = thumb ? 0.65 + 0.35 * smooth(0.5, 0.9, x) : smooth(-0.16, 0.24, x); set("hand", 1 - own); set(`${d}0`, own * (1 - one)); set(`${d}1`, one * (1 - two)); set(`${d}2`, two); },
      tone: (c, p, _u, v) => {
        const x = at3(v), i = clamp(Math.floor(x), 0, 2); C.copy(J[i]).lerp(J[i + 1], clamp(x - i)); const back = D.copy(p).sub(C).dot(X) / r[i], fold = Math.max(bump(x, 1, 0.06), bump(x, 2, 0.06));
        c.setRGB(clamp(fold * (back > 0 ? 0.2 : 0.55) + (d === "thumb" ? 0 : 0.35 * bump(x, 0.2, 0.07) * (back > 0 ? 0 : 1))), clamp(0.45 * bump(x, 1, 0.16) * smooth(0, 0.8, back) + 0.3 * bump(x, 2, 0.12) * smooth(0, 0.8, back) + 0.5 * smooth(2.3, 3, x)), smooth(0.25, -0.5, back));
      },
    });
    if (q === 0) continue;
    // The nail: bedded in the skin at its root and sides, just clear of it at the end.
    const wide = d === "thumb" ? 1.12 : 1.0, reach = legs[2] + r[3] * 0.5, pin = new Vector3(), m = new Vector3();
    const nail = grid(n(5, 3, 2), n(4, 2, 2), (u, v, o) => {
      const t = lerp(0.52, 1, v), a = (u - 0.5) * 2 * wide, far = t * reach, root = Math.min(far, legs[2] * 0.93);
      spine(2 + Math.min(0.9999, root / legs[2]), 0.02, a * (1 - 0.16 * bump(v, 0, 0.3) - 0.2 * smooth(0.6, 1, v)), 0, pin);
      for (let i = 0; i < 5; i++) { spine(2 + Math.min(0.9999, root / legs[2]), 0, 0, 0, m); D.copy(m).sub(pin).normalize(); pin.addScaledVector(D, 0.9 * f(pin.x, pin.y, pin.z)); }
      const edge = Math.max(Math.abs(u - 0.5) * 2, 1 - v * 3), rise = lerp(0.0005, -0.0005, smooth(0.75, 1, edge));
      o.copy(pin).addScaledVector(D, -rise).addScaledVector(T, far - root - 0.0034 * Math.pow(Math.abs(u - 0.5) * 2, 2) * v * v).addScaledVector(X, -0.0006 * smooth(0.7, 1, v));
    });
    out.push({ geo: nail, nail: true, bones: (_p, _v, set) => set(`${d}2`, 1), tone: (c, _p, u, v) => c.setRGB(0.35 * smooth(0.8, 1, Math.abs(u - 0.5) * 2) * smooth(1, 0.7, v), 0.9 * smooth(0.05, 0.3, v) * smooth(0.93, 0.8, v), 0.55 + 0.45 * smooth(0.84, 0.94, v)) });
  }
  drawn.set(q, out);
  return out;
}

// ---- Putting a person together ---------------------------------------------------------------------

type Part = "skin" | "nail" | "linen" | "hose" | "hide" | "brass";
type Figure = Record<Part, Clay>;
/** Finished bodies, shared by everyone of the same build. */
const figures = new Map<string, Figure>();
/** bare leaves nothing out, for fitting clothes against; otherwise only what a robe shows is made. */
function figure(b: Body, name: string, q: Quality, hose: boolean, bare: boolean): Figure {
  const key = `${name}${q}${hose}${bare}`, ready = figures.get(key); if (ready) return ready;
  // Boots are far from the lens, so they thin out sooner than the rest.
  const s = segs(q), thin: Seg = (n, min) => s(n * [0.7, 0.72, 0.82][q], Math.min(min ?? 4, [3, 4, 9][q])), low: Seg = (n, min) => s(n * [0.55, 0.56, 0.72][q], Math.min(min ?? 4, [3, 4, 9][q])), world = restWorld(restPose(b)), made = {} as Record<Part, Batch>;
  for (const p of ["skin", "nail", "linen", "hose", "hide", "brass"] as const) made[p] = new Batch(world);
  neck(made, b, s, thin, bare);
  for (const e of [1, -1]) { arm(made, b, s, thin, e, bare); hand(made, b, q, e, world[B[`hand${side(e)}`]]); leg(made, b, low, e, hose, bare); boot(made, b, low, e); }
  const out = Object.fromEntries(Object.entries(made).map(([k, v]) => [k, fired(v.clay())])) as Figure;
  figures.set(key, out);
  return out;
}

function neck({ skin, linen }: Record<Part, Batch>, b: Body, s: Seg, thin: Seg, bare: boolean) {
  const bind = torsoBind(b), y = (t: number) => lerp(b.forkY, b.neckY, t), n = NECK_SIDES(s), ringAt = neckRing(b), low = 0.02, v3 = new Vector3();
  const tone: PaintFn = (c, p) => { const t = trunk(b, p.y), q = Math.abs(Math.atan2(p.x, p.z + 0.02)); c.setRGB(0.3 * bump(t, 0.93, 0.02) * bump(q, 0.85, 0.4) + 0.3 * bump(t, 0.905, 0.02) * bump(q, 0, 0.25), 0.22 * bump(t, 0.86, 0.05) * smooth(1.2, 0.4, q), 0); };
  /** Shirt neckline: open to the collarbones in front, high behind. */
  const line = (a: number) => lerp(0.902, 0.958, smooth(0.97, 0.3, Math.cos(a)));
  const down = track([0, 0.5, 1], [1, 0.78, low]), g = grid(n, bare ? s(64, 30) : s(18, 7), (u, v, o) => { 
    const a = u * Math.PI * 2, t = bare ? down(v) : lerp(1, line(a) - 0.02, v); bareAt(b, a, y(t), o);
    // Skin that is always covered keeps well inside the clothes.
    if (!bare) o.lerp(torsoAt(b, a, y(t), -0.006, v3), smooth(0.97, 0.91, t) * smooth(0.99, 0.95, Math.cos(a)));
  }, true);
  // The top ring takes its normals from the whole neck, so no join shows.
  const N = g.attributes.normal; for (let i = 0; i < n; i++) { ringAt.normal((i / n) * Math.PI * 2, b.neckY, v3); N.setXYZ(i, v3.x, v3.y, v3.z); }
  skin.add(g, tone, bind, SKIN);
  if (bare) return;
  linen.add(grid(thin(32, 13), thin(4, 2), (u, v, o) => { const a = u * Math.PI * 2, t = line(a) - 0.055 * v; torsoAt(b, a, y(t), 0.003 - 0.016 * v + 0.001 * Math.sin(a * 11) * (1 - v), o); }, true), (c, _p, _u, v) => c.setRGB(0.5 * v, 0, 0), bind, WOOL);
  linen.add(grid(thin(36, 14), thin(6, 4), (u, v, o) => { const a = u * Math.PI * 2, t = v * Math.PI * 2; torsoAt(b, a, y(line(a)) + Math.cos(t) * 0.008, 0.0045 + Math.sin(t) * 0.0025, o); }, true), (c, _p, _u, v) => c.setRGB(0.35 * smooth(0.6, 1, v), 0.5, 0), bind, WOOL);
}

function arm({ skin, linen }: Record<Part, Batch>, b: Body, s: Seg, thin: Seg, e: number, bare: boolean) {
  const bind = armBind(b, e), from = bare ? -0.068 : 0.84;
  skin.add(grid(s(20, 10), bare ? s(30, 16) : 2, (u, v, o) => { armAt(b, e, lerp(from, 0.965, v), e * u * Math.PI * 2, 0, o); }, true), (c, p) => { const out = (p.x * e - b.armX) / 0.03; c.setRGB(0, 0.15 * bump(p.y, armTop(b) - ELBOW * b.arm, 0.03), 0.6 * smooth(0.3, -0.8, out) * smooth(0.5, 1, (armTop(b) - p.y) / b.arm)); }, bind, SKIN);
  if (bare) return;
  // Shirt sleeve, gathered into a cuff.
  const puff = (t: number, a: number) => 0.004 + 0.009 * bump(t, 0.84, 0.05) + 0.0032 * Math.sin(a * 7 + Math.sin(t * 30) * 0.8) * smooth(0.7, 0.86, t);
  linen.add(grid(thin(22, 10), thin(8, 3), (u, v, o) => { const t = lerp(0.7, 0.905, v), a = u * Math.PI * 2; armAt(b, e, t, a * e, puff(t, a), o); }, true), (c, _p, u, v) => c.setRGB(0.5 * smooth(0.6, 0, v) + 0.25 * smooth(0.7, 1, v) * (0.5 - 0.5 * Math.sin(u * Math.PI * 14)), 0, 0), bind, WOOL);
  linen.add(grid(thin(22, 10), thin(7, 4), (u, v, o) => { const q = v * Math.PI * 2; armAt(b, e, 0.94 - Math.cos(q) * 0.036, e * u * Math.PI * 2, 0.0042 + Math.sin(q) * 0.0022, o); }, true), (c, _p, _u, v) => c.setRGB(0, 0.6 * smooth(0.5, 0.2, Math.abs(v - 0.25) * 2), 0), bind, { mat: "cloth", fx: (o, _p, u, v) => { o.x = u * 0.17; o.y = v < 0.5 ? (Math.abs(Math.cos(v * Math.PI * 2)) - 0.75) * 0.02 : 9; } });
}

function hand(made: Record<Part, Batch>, b: Body, q: Quality, e: number, at: ReturnType<typeof mat>) {
  const fit = handFit(b, e), back = at.clone().multiply(fit).invert(), p0 = new Vector3(), S = side(e), fore = B[`fore${S}`];
  for (const sheet of sculptHand(q)) {
    const bind: Bind = (p, _u, v, set) => { p0.copy(p).applyMatrix4(back); const w = 0.1 * smooth(0, 0.03, p0.y); set(fore, w); sheet.bones(p0, v, (n, k) => set(B[`${n}${S}` as keyof typeof B], k * (1 - w))); };
    made[sheet.nail ? "nail" : "skin"].add(sheet.geo.clone(), sheet.tone, bind, { at: at.clone().multiply(fit), mat: sheet.nail ? "glaze" : "skin" });
  }
}

function leg({ hose }: Record<Part, Batch>, b: Body, s: Seg, e: number, knit: boolean, bare: boolean) {
  const top = bare ? b.hipY + 0.04 : b.kneeY + 0.16, end = b.boot * 0.2, k = b.height / 1.86;
  // Under a coat they narrow above the knee, so a stride never pushes them through it.
  // Wool hose follow the leg; trousers hang, and slump where they are tucked into the boot.
  const loose = (y: number, a: number) => (knit ? 0.003 : 0.009 + 0.012 * bump(y, end + 0.055, 0.045) + (0.004 * Math.sin(y * 95 / k + Math.sin(a + e) * 2.1) + 0.002 * Math.sin(y * 61 - a * 2)) * (bump(y, end + 0.05, 0.07) + 0.5 * bump(y, b.kneeY - 0.02, 0.06))) * k;
  hose.add(grid(s(22, 10), bare ? s(40, 20) : s(20, 8), (u, v, o) => { const a = u * Math.PI * 2, y = lerp(top, end, v); legAt(b, e, y, a, loose(y, a) - (bare ? 0 : 0.04 * smooth(b.kneeY - 0.02, top, y)), o); }, true),
    (c, p, u) => c.setRGB(knit ? 0.25 + 0.25 * Math.sin(u * Math.PI * 2 * 22) : clamp(0.3 - 60 * (loose(p.y, u * Math.PI * 2) - 0.009 * k)), 0, 0), legBind(b, e), { mat: "cloth", fx: (o, p) => { o.x = p.y; o.y = knit || p.x * e < b.footX ? 9 : p.z; } });
}

/** Slices of a boot by height, for a foot 0.28 m long with the ankle over the origin: how far forward, how far back, half width, and how much of the outline is foot and not shaft. */
const BOOT_Y = [0.02, 0.028, 0.04, 0.052, 0.064, 0.076, 0.09, 0.108, 0.135, 0.18, 0.25];
const BOOT = { f: track(BOOT_Y, [0.2, 0.2, 0.193, 0.176, 0.15, 0.121, 0.091, 0.068, 0.057, 0.056, 0.06]), k: track(BOOT_Y, [0.072, 0.072, 0.071, 0.07, 0.068, 0.065, 0.061, 0.057, 0.057, 0.065, 0.07]), w: track(BOOT_Y, [0.05, 0.051, 0.051, 0.05, 0.048, 0.046, 0.044, 0.043, 0.046, 0.053, 0.058]), foot: track(BOOT_Y, [1, 1, 1, 1, 1, 0.95, 0.7, 0.3, 0, 0, 0]) };
/** The foot is broad at the ball, narrow in the waist. */
const LAST = track([-0.08, -0.03, 0.04, 0.085, 0.13, 0.165, 0.21], [0.68, 0.72, 0.7, 0.88, 1, 0.93, 0.66]);
function bootAt(e: number, y: number, a: number, lift: number, out: Vector3): Vector3 {
  const f = BOOT.f(y) + lift, k = BOOT.k(y) + lift, s = Math.sin(a), c = Math.cos(a), z = ((f + k) / 2) * Math.sign(c) * Math.pow(Math.abs(c), 0.86) + (f - k) / 2, foot = BOOT.foot(y), w = (BOOT.w(y) + lift) * lerp(1, LAST(z), foot);
  // Toes lie nearer the big toe's side.
  return out.set(Math.sign(s) * Math.pow(Math.abs(s), lerp(1, 0.8, foot)) * w - e * 0.007 * smooth(0.06, 0.19, z) * foot, y + 0.01 * smooth(0.13, 0.2, z) * smooth(0.1, 0.03, y), z);
}
function boot({ hide, brass }: Record<Part, Batch>, b: Body, s: Seg, e: number) {
  const k = b.boot, S = side(e), shin = B[`shin${S}`], foot = B[`foot${S}`], toe = B[`toe${S}`], top = 0.235, ankle = b.ankleY / k, leather: AddOptions = { mat: "leather" };
  const at = mat([e * b.footX, 0, 0], [0, e * 0.11, 0], k), back = at.clone().invert(), p0 = new Vector3();
  const bind: Bind = (p, _u, _v, set) => { p0.copy(p).applyMatrix4(back); const up = smooth(ankle - 0.012, ankle + 0.05, p0.y), t = smooth(0.1, 0.145, p0.z) * (1 - up); set(shin, up); set(toe, t); set(foot, 1 - up - t); };
  const put = (g: BufferGeometry, tone: PaintFn, opt: AddOptions = leather, into: Batch = hide, where = mat()) => into.add(g, tone, bind, { ...opt, at: at.clone().multiply(where) });
  const crease = (y: number, a: number, z: number) => 0.0035 * Math.sin(y * 150 + Math.sin(a + e) * 1.7) * bump(y, 0.15, 0.04) * (0.6 - 0.4 * Math.cos(a)) + 0.0016 * Math.sin(z * 330) * bump(z, 0.118, 0.02) * smooth(0.035, 0.055, y);
  // Rows crowd together over the instep, where the leather turns from flat to upright.
  const rows = track([0, 0.16, 0.34, 0.62, 0.84, 1], [top, 0.17, 0.112, 0.064, 0.036, 0.02]);
  put(grid(s(30, 9), s(27, 9), (u, v, o) => { const a = u * Math.PI * 2, y = rows(v); bootAt(e, y, a, 0, o); bootAt(e, y, a, crease(y, a, o.z), o); }, true),
    (c, p) => c.setRGB(0.6 * smooth(0.042, 0.022, p.y) + 0.35 * bump(p.y, 0.15, 0.03) * (0.5 + 0.5 * Math.sin(p.y * 150 + 1)), 0.55 * smooth(0.15, 0.2, p.z) * smooth(0.07, 0.03, p.y) + 0.4 * bump(p.z, 0.118, 0.012) * smooth(0.04, 0.06, p.y) + 0.3 * smooth(-0.045, -0.07, p.z) * smooth(0.1, 0.03, p.y), 0),
    { mat: "leather", fx: (o, p) => { if (p.y < 0.09 && p.z > 0.1) { o.x = p.x * 1.3; o.y = p.z - 0.15 + p.x * p.x * 9; } else if (p.y < 0.13 && p.z < 0.02) { o.x = p.y; o.y = p.z + 0.02 + p.y * 0.1; } else { o.x = 0; o.y = 9; } } });
  // Turned-down top, and the dark inside.
  put(grid(s(26, 8), s(7, 3), (u, v, o) => { const q = v * Math.PI * 2; bootAt(e, top - 0.014 + Math.cos(q) * 0.018, u * Math.PI * 2, 0.005 + Math.sin(q) * 0.0038, o); }, true), (c, _p, _u, v) => c.setRGB(0.3 * smooth(0.5, 0.9, v), 0.5, 0));
  put(grid(s(18, 7), 1, (u, v, o) => { bootAt(e, top - 0.002 - v * 0.05, u * Math.PI * 2, -0.002 - 0.006 * v, o); }, true), (c) => c.setRGB(1, 0, 0), leather);
  // Sole: a stitched welt, then the edge of the outsole, then the underside. The heel is one more lift.
  const slab = (rings: readonly (readonly [y: number, grow: number, dark: number])[], heel: boolean) => put(grid(s(28, 9), rings.length - 1, (u, v, o) => {
    const [y, grow] = rings[Math.round(v * (rings.length - 1))];
    bootAt(e, 0.02, u * Math.PI * 2, grow, o); o.y += y - 0.02; if (heel) o.z = Math.min(o.z, -0.012);
  }, true), (c, _p, _u, v) => { const dark = rings[Math.round(v * (rings.length - 1))][2]; c.setRGB(dark, 0.4 * (1 - dark), 0); });
  slab([[0.0225, -0.01, 0.2], [0.0225, 0.0045, 0.1], [0.017, 0.0055, 0.5], [0.016, 0.002, 0.9], [0.0095, 0.0015, 1], [0.009, -0.045, 1]], false); slab([[0.01, 0.001, 0.9], [0.0005, 0.0012, 1], [0, -0.045, 1]], true);
  // Strap over the ankle with a real buckle on the outside.
  const strap = 0.152, out = 1.25 * e, v3 = new Vector3();
  put(grid(s(26, 8), s(7, 3), (u, v, o) => { const q = v * Math.PI * 2, a = u * Math.PI * 2; bootAt(e, strap - 0.012 * Math.cos(a) + Math.cos(q) * 0.0095, a, 0.0045 + Math.sin(q) * 0.0028, o); }, true), (c, _p, _u, v) => c.setRGB(0.55 + 0.2 * smooth(0.4, 0.5, Math.abs(v - 0.25) * 2), 0, 0));
  bootAt(e, strap - 0.012 * Math.cos(out), out, 0.0085, v3);
  const plate = mat([v3.x, v3.y, v3.z], [0, out, 0]), none: PaintFn = (c) => c.setRGB(0, 0, 0);
  put(ring(0.0125, 0.002, 4, 4, undefined, 1, 1.05), none, { mat: "brass" }, brass, plate.clone().multiply(mat([0, 0, 0], [Math.PI / 2, Math.PI / 4, 0])));
  put(lock([[-0.011, 0, 0.001], [0.0115, 0, 0.0025]], () => 0.0014, { sides: 4, steps: 2 }), none, { mat: "brass" }, brass, plate);
}

/** What each robe is worn with. */
const HIDES = ["#4a2f1e", "#3a2a22", "#4b2f28", "#33271f", "#2c2624", "#59402a"], HOSE = ["#3a3530", "#33302f", "#3b322b", "#302f33", "#38332d", "#2f2e2a"];
export function buildBody(k: Kit, b: Body, look: Look, o: Outfit, q: Quality, bare = false): void {
  const knit = o.robe === "robe-plum" || o.robe === "robe-tidesilk", f = figure(b, BODIES[look.body], q, knit, bare), put = (part: Part, tint: (c: Color) => void) => k.matte.stamp(f[part], tint), t = new Color();
  const skin = skinOf(look), flush = flushOf(look, skin), shade = mix(skin, look.skin === 5 ? "#2c3326" : "#3a1a14", 0.42), dark = look.skin > 2 && look.skin < 5, pale = mix(skin, dark ? "#a8745a" : "#dca992", dark ? 0.42 : 0.16), nail = mix(skin, "#d8b8a4", dark ? 0.4 : 0.3);
  // The same skin as the face, which has hollows of its own: a little blood and a little less light bring the two together.
  put("skin", (c) => { t.copy(skin).lerp(flush, 0.18).multiplyScalar(0.84).lerp(pale, c.b * 0.7).lerp(flush, c.g).lerp(shade, Math.min(1, c.r * 1.3)); c.copy(t); });
  put("nail", (c) => { t.copy(nail).lerp(flush, 0.55 * c.g).multiplyScalar(0.7 + 0.35 * c.b).lerp(shade, c.r); c.copy(t); });
  const linen = new Color(STUFF.linen), worn = mix(linen, "#d6ccb6", 0.5), leather = new Color(o.robe === "robe-aurum" ? "#33201a" : o.robe === "robe-tidesilk" ? "#23282b" : o.robe === "robe-plum" ? "#54381f" : HIDES[look.robe]), pitch = mix(leather, "#0b0806", 0.75), rub = mix(leather, "#a08a68", 0.3), hose = new Color(o.robe === "robe-plum" ? "#4b443b" : o.robe === "robe-tidesilk" ? "#1d2429" : o.robe === "robe-aurum" ? "#231c19" : HOSE[look.robe]), brass = new Color(STUFF.brass);
  put("linen", (c) => { t.copy(linen).lerp(worn, c.g).multiplyScalar(0.9 - 0.6 * c.r); c.copy(t); });
  put("hose", (c) => { const shadow = c.r; c.copy(hose).multiplyScalar(1 - 0.75 * shadow); });
  put("hide", (c) => { t.copy(leather).lerp(rub, c.g).lerp(pitch, c.r); c.copy(t); });
  put("brass", (c) => c.copy(brass));
}
