/** How a wizard moves: one flat pose per frame, a few springs, legs and arms that reach for a point, and four gestures. */
import { Matrix4, Quaternion, Vector3, type Object3D } from "three";
import { ELBOW, type Digit } from "./rig";
import { clamp, lerp, smooth } from "./sculpt";

export type Move = "wave" | "cheer" | "cast" | "admire";
export const MOVE_TIME: Record<Move, number> = { wave: 2.3, cheer: 2.3, cast: 1.75, admire: 4.2 };

/**
 * Indexes into a pose. Angles in radians; L and R are the wizard's own left and right.
 * L and R themselves open 13 numbers for a hand that reaches for something: how much (0 to 1), where the wrist goes from the
 * shoulder in arm lengths, which way the elbow points, which way the fingers point and which way the palm faces. Each is out, up, forward.
 */
export enum J {
  aLx, aLz, fLx, aRx, aRz, fRx, headX, headY, headZ, up, yaw, lean, tilt, wand, squint, /** 0 is the face at rest. */ smile, jaw, /** Metres. */ brow,
  /** Where the eyes are turned, from straight ahead of the body. */ gazeX, gazeY, flare, /** Heels off the ground. */ toes, /** The whole wizard turning on the spot. */ spin, /** The right foot's step forward, and its height on the way. */ step, stepUp,
  /** Fingers spread. */ openL, openR, L, R = L + 13, COUNT = R + 13,
}
export type Pose = Float32Array;
export const newPose = (): Pose => new Float32Array(J.COUNT);

export type Spring = { x: number; v: number };
export const spring = (): Spring => ({ x: 0, v: 0 });
export function pull(s: Spring, target: number, stiff: number, damp: number, dt: number): number {
  s.v += ((target - s.x) * stiff - s.v * damp) * dt;
  s.x += s.v * dt;
  return s.x;
}
/** Steady pseudo-random number per beat, -1..1. */
export const chance = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
/** Which leg somebody standing about has their weight on: 1 the left, -1 the right, never quite even, and a second or so to change over. */
export function weight(time: number): number {
  const beat = time / 7.3, n = Math.floor(beat), on = (i: number) => (i % 2 ? 1 : -1) * (0.72 + 0.28 * chance(i));
  return lerp(on(n - 1), on(n), smooth(0, 0.2, beat - n + 0.03 * chance(n + 0.5)));
}

/** One foot through one stride, u from 0 at the heel strike: how far forward (1 to -1), how high, and its pitch. The planted foot moves back at a steady rate, so it never slides. */
export type Step = { z: number; y: number; pitch: number };
export function step(u: number, planted: number, out: Step): Step {
  if (u < planted) {
    const t = u / planted; out.z = 1 - 2 * t; out.y = 0;
    out.pitch = -0.3 * smooth(0.16, 0, t) + 0.72 * Math.pow(smooth(0.62, 1, t), 1.4);
  } else {
    const t = (u - planted) / (1 - planted), s = 1 - t; out.z = -Math.cos(t * Math.PI) + 0.12 * Math.sin(t * Math.PI * 2) * s; out.y = Math.pow(Math.sin(Math.pow(t, 0.75) * Math.PI), 1.3);
    out.pitch = 0.72 * smooth(0.55, 0, t) - 0.3 * smooth(0.55, 1, t);
  }
  return out;
}
/** The lower of two heights, rounded off where they meet so nothing jerks. */
export const under = (a: number, b: number, soft: number) => { const h = clamp(0.5 + (0.5 * (b - a)) / soft); return lerp(b, a, h) - soft * h * (1 - h); };
/** Bends a leg so its ankle lands on `to`, given from the hip joint in the hips' own space. Knees go forward. Returns how far the shin has turned from hanging straight. */
export function bendLeg(thigh: Object3D, shin: Object3D, to: Vector3, a: number, b: number): number {
  const D = clamp(to.length(), Math.abs(a - b) + 0.01, a + b - 0.001), lean = Math.atan2(-to.z, -to.y), out = Math.asin(clamp(to.x / D, -0.9, 0.9));
  const hip = Math.acos(clamp((a * a + D * D - b * b) / (2 * a * D), -1, 1)), knee = Math.PI - Math.acos(clamp((a * a + b * b - D * D) / (2 * a * b), -1, 1));
  thigh.rotation.set(lean - hip, 0, out); shin.rotation.set(knee, 0, 0);
  return lean - hip + knee;
}

const X = new Vector3(), Y = new Vector3(), Z = new Vector3(), to = new Vector3(), elbow = new Vector3(), fore3 = new Vector3(), basis = new Matrix4(), qArm = new Quaternion(), qFore = new Quaternion(), qHand = new Quaternion(), twist = new Quaternion();
/** Carries the hand to where the pose says, over whatever the arm was doing. `at` is J.L or J.R, e is 1 for the left and -1 for the right. */
export function reach(arm: Object3D, fore: Object3D, hand: Object3D, p: Pose, at: number, e: number, long: number): void {
  const k = p[at]; if (k < 0.001) return;
  const a = long * ELBOW, b = long - a; to.set(e * p[at + 1], p[at + 2], p[at + 3]).multiplyScalar(long);
  const D = clamp(to.length(), 0.3 * long, long * 0.995); to.normalize();
  Z.set(e * p[at + 4], p[at + 5], p[at + 6]); Z.addScaledVector(to, -Z.dot(to)).normalize();
  const c = clamp((a * a + D * D - b * b) / (2 * a * D), -1, 1);
  elbow.copy(to).multiplyScalar(c).addScaledVector(Z, Math.sqrt(1 - c * c));
  fore3.copy(to).multiplyScalar(D / b).addScaledVector(elbow, -a / b).normalize();
  const along = clamp(elbow.dot(fore3), -1, 1);
  Y.copy(elbow).negate(); Z.copy(fore3).addScaledVector(elbow, -along).normalize(); X.crossVectors(Y, Z);
  qArm.setFromRotationMatrix(basis.makeBasis(X, Y, Z)); qFore.setFromAxisAngle(X.set(1, 0, 0), -Math.acos(along));
  Y.set(-e * p[at + 7], -p[at + 8], -p[at + 9]).normalize(); X.set(-p[at + 10], -e * p[at + 11], -e * p[at + 12]); X.addScaledVector(Y, -X.dot(Y)).normalize(); Z.crossVectors(X, Y);
  qHand.setFromRotationMatrix(basis.makeBasis(X, Y, Z)).premultiply(twist.copy(qArm).multiply(qFore).invert());
  // A wrist cannot turn over by itself: the forearm does most of it.
  let roll = 2 * Math.atan2(qHand.y, qHand.w); if (roll > Math.PI) roll -= Math.PI * 2; else if (roll < -Math.PI) roll += Math.PI * 2;
  qFore.multiply(twist.setFromAxisAngle(Y.set(0, 1, 0), roll * 0.62)); qHand.premultiply(twist.invert());
  arm.quaternion.slerp(qArm, k); fore.quaternion.slerp(qFore, k); hand.quaternion.slerp(qHand, k);
}
/** Asks a hand to reach, blending over anything it was already asked to do. */
export function ask(p: Pose, at: number, w: number, x: number, y: number, z: number, ex: number, ey: number, ez: number, fx: number, fy: number, fz: number, nx: number, ny: number, nz: number): void {
  const had = p[at] * (1 - w), k = w + had; if (k < 1e-4) return;
  const m = w / k; p[at] = k;
  p[at + 1] = lerp(p[at + 1], x, m); p[at + 2] = lerp(p[at + 2], y, m); p[at + 3] = lerp(p[at + 3], z, m);
  p[at + 4] = lerp(p[at + 4], ex, m); p[at + 5] = lerp(p[at + 5], ey, m); p[at + 6] = lerp(p[at + 6], ez, m);
  p[at + 7] = lerp(p[at + 7], fx, m); p[at + 8] = lerp(p[at + 8], fy, m); p[at + 9] = lerp(p[at + 9], fz, m);
  p[at + 10] = lerp(p[at + 10], nx, m); p[at + 11] = lerp(p[at + 11], ny, m); p[at + 12] = lerp(p[at + 12], nz, m);
}

/** How far each joint of each digit is bent, knuckle first. */
export type Grip = Record<Digit, readonly [number, number, number]> & { /** How far the thumb swings out to face the fingers. */ oppose: number };
export const GRIPS = {
  /** A hand with nothing to do. */ rest: { oppose: 0.12, thumb: [0.05, 0.16, 0.2], index: [0.2, 0.32, 0.16], middle: [0.3, 0.42, 0.22], ring: [0.38, 0.48, 0.25], little: [0.42, 0.45, 0.24] },
  open: { oppose: 0, thumb: [-0.12, -0.02, -0.06], index: [-0.02, 0.07, 0.04], middle: [0.02, 0.1, 0.05], ring: [0.03, 0.12, 0.06], little: [-0.02, 0.12, 0.06] },
  /** Laid round the other hand, or a wrist. */ clasp: { oppose: 0.3, thumb: [0.15, 0.3, 0.3], index: [0.5, 0.52, 0.3], middle: [0.55, 0.56, 0.32], ring: [0.58, 0.58, 0.32], little: [0.58, 0.55, 0.3] },
  /** Round a wand: three fingers wrap it, the first lies along it, the thumb closes from the other side. */
  wand: { oppose: 0.36, thumb: [0.0, 0.34, 0.5], index: [0.86, 0.94, 0.5], middle: [1.08, 1.28, 0.72], ring: [1.18, 1.34, 0.76], little: [1.24, 1.3, 0.72] },
  /** A loose fist for a pet to stand on. */ perch: { oppose: 0.5, thumb: [0.2, 0.5, 0.6], index: [1.0, 1.2, 0.6], middle: [1.1, 1.25, 0.65], ring: [1.15, 1.25, 0.65], little: [1.15, 1.2, 0.6] },
} satisfies Record<string, Grip>;

/** Rises over `a` to `b` and falls again over `c` to `d`. */
const span = (s: number, a: number, b: number, c: number, d: number) => smooth(a, b, s) * (1 - smooth(c, d, s));
const blend = (p: Pose, j: J, value: number, k: number) => { p[j] = lerp(p[j], value, k); };
/** Writes the move at time s (seconds in) over the pose, blending in and out. */
export function act(move: Move, s: number, p: Pose, perched: boolean, armed: boolean, /** How far arms hang out from the body, in arm lengths. */ hang: number): void {
  const total = MOVE_TIME[move], w = smooth(0, 0.3, s) * (1 - smooth(total - 0.5, total, s));
  // An empty hand sets off from where it hangs, and travels up the front of the body rather than round the side.
  const loose = span(s, 0, 0.16, total - 0.16, total); ask(p, J.L, loose * (1 - p[J.L]), hang, -0.97, 0.12, 0.3, 0, -1, 0, -1, 0.3, -1, 0, 0.1); ask(p, J.R, loose * (1 - p[J.R]), hang, -0.97, 0.12, 0.3, 0, -1, 0, -1, 0.3, -1, 0, 0.1);
  if (move === "wave") {
    // Whichever hand is free comes up beside the shoulder and rocks from the wrist. With both full, the wand is lifted instead.
    const left = armed && !perched, k = span(s, 0.05, 0.5, 1.65, 2.25), wag = Math.sin((s - 0.35) * 9.2) * span(s, 0.3, 0.55, 1.4, 1.75), side = left ? 1 : -1;
    if (armed && perched) ask(p, J.R, k, 0.3, -0.04, 0.5, 0.5, -1, -0.3, 0.1, 0.55, 0.9, -1, 0.1, 0.1);
    else { ask(p, left ? J.L : J.R, k, 0.4 + 0.035 * wag, 0.2, 0.36, 0.45, -1, 0, 0.16 + 0.3 * wag, 1, 0.06, -0.18, 0, 1); p[left ? J.openL : J.openR] = k * 0.85; }
    blend(p, J.headZ, -side * 0.07, w); p[J.headX] += 0.1 * span(s, 0.35, 0.55, 0.6, 0.95);
    p[J.tilt] += -side * 0.03 * k; blend(p, J.smile, 0.85, w); blend(p, J.squint, 0.5, w); p[J.brow] += 0.003 * span(s, 0.1, 0.3, 0.7, 1.2); blend(p, J.jaw, 0, w);
  } else if (move === "cheer") {
    // A breath and a small dip, then up on the toes with the arms thrown high, and a laugh on the way down.
    const dip = span(s, 0, 0.2, 0.22, 0.45), high = span(s, 0.22, 0.52, 1.35, 2.1), beat = Math.sin((s - 0.5) * 11) * span(s, 0.45, 0.6, 1, 1.4);
    p[J.up] -= 0.055 * dip + 0.012 * (1 - span(s, 0, 0.1, 1.2, 1.5)) * w; p[J.toes] = span(s, 0.26, 0.5, 0.72, 1.05) * 0.42 + Math.max(0, beat) * 0.1;
    if (perched) ask(p, J.L, high * 0.7, 0.42, 0.02, 0.5, 0.5, -1, -0.3, 0.1, 0.3, 1, -1, 0, 0);
    else { ask(p, J.L, high, 0.43, 0.6 + 0.06 * beat, 0.36, 1, -0.3, 0.3, 0.3, 1, 0.12, -0.75, 0, 0.7); p[J.openL] = high; }
    if (armed) { ask(p, J.R, high, 0.36, 0.66 + 0.07 * beat, 0.34, 1, -0.3, 0.3, -0.05, 0.9, 0.45, -1, 0, 0.35); blend(p, J.wand, 2.5, high); }
    else { ask(p, J.R, high, 0.36, 0.7 - 0.05 * beat, 0.32, 1, -0.3, 0.3, 0.2, 1, 0.14, -0.7, 0, 0.75); p[J.openR] = high; }
    blend(p, J.headX, -0.12 + 0.2 * dip, w); blend(p, J.gazeY, 0.06, w); p[J.lean] += -0.07 * high + 0.1 * dip;
    blend(p, J.smile, 0.7, w); blend(p, J.squint, 0.9, high); blend(p, J.jaw, 0.036 + 0.014 * Math.sin(s * 15) * span(s, 0.8, 1, 1.5, 1.8), high); p[J.brow] += 0.004 * high; p[J.flare] += 0.05 * p[J.toes];
  } else if (move === "cast") {
    // The hand draws back past the ear with the weight on the back foot; then a step, and the whole body sends it forward.
    const back = smooth(0.02, 0.38, s), go = smooth(0.38, 0.56, s), rest = 1 - smooth(1.15, 1.7, s), kick = Math.exp(-(((s - 0.62) / 0.07) ** 2));
    ask(p, J.R, back * rest, 0.34, 0.2, 0.02, 1, -0.15, -0.5, -0.3, 0.75, 0.5, -0.9, 0, 0.3);
    ask(p, J.R, go * rest, -0.16, 0.06 + 0.05 * kick, 0.97 - 0.06 * kick, 0.7, -0.7, 0, -0.06, 0.06 + 0.16 * kick, 1, -0.75, -0.65, 0);
    blend(p, J.wand, 1.35, back * rest); blend(p, J.wand, armed ? 2.85 : 1.9, go * rest);
    if (!perched) { ask(p, J.L, back * rest, 0.22, -0.42, 0.6, 0.6, -0.8, -0.2, 0, 0.1, 1, -0.5, -0.8, 0); ask(p, J.L, go * rest, 0.42, -0.74, -0.22, 0.4, -0.3, -1, 0.5, -0.8, -0.1, -0.3, -0.4, -0.9); p[J.openL] = 0.7 * back * rest; }
    p[J.yaw] += lerp(-0.36 * back, 0.34, go) * rest; p[J.lean] += lerp(-0.1 * back, 0.17, go) * rest; p[J.up] -= 0.02 * back * (1 - go);
    p[J.step] = 0.24 * smooth(0.3, 0.52, s) * (1 - smooth(1.2, 1.6, s)); p[J.stepUp] = 0.05 * span(s, 0.28, 0.4, 0.4, 0.54) + 0.035 * span(s, 1.18, 1.38, 1.38, 1.62);
    blend(p, J.headX, 0.03, w); blend(p, J.gazeY, -0.04, w);
    p[J.brow] -= 0.003 * w; blend(p, J.squint, lerp(0.7, 0.15, kick), w); blend(p, J.smile, -0.1, w); blend(p, J.jaw, 0.06 * span(s, 0.4, 0.52, 0.8, 1.1), w); p[J.flare] += 0.1 * kick;
  } else {
    // Lifts a sleeve to look at it, then turns a little one way and the other to see how the rest hangs, and looks up pleased.
    const cuff = span(s, 0.1, 0.65, 1.3, 1.8), turn = span(s, 1.3, 1.9, 3.1, 3.7), way = Math.sin((s - 1.35) * 2.75), left = !perched, k = left || !armed ? cuff : 0, side = left ? 1 : -1;
    ask(p, left ? J.L : J.R, k, -0.04, -0.3, 0.6, 0.9, -0.5, -0.1, -0.75, 0.16, 0.6, 0.1, -1, 0.1); p[left ? J.openL : J.openR] = k * 0.6;
    if (!perched) { ask(p, J.L, turn, 0.42, -0.78, 0.22, 0.5, 0, -1, 0.35, -0.8, 0.4, -0.3, 0.2, 1); p[J.openL] = Math.max(p[J.openL], turn * 0.6); }
    if (!armed) { ask(p, J.R, turn, 0.42, -0.78, 0.22, 0.5, 0, -1, 0.35, -0.8, 0.4, -0.3, 0.2, 1); p[J.openR] = Math.max(p[J.openR], turn * 0.6); }
    p[J.spin] += 0.5 * way * turn; p[J.yaw] += 0.2 * way * turn; p[J.flare] += 0.03 * turn;
    blend(p, J.headX, 0.24, k); blend(p, J.headY, side * 0.16, k); blend(p, J.gazeX, side * 0.22, k); blend(p, J.gazeY, -0.42, k);
    blend(p, J.headX, 0.3, turn); blend(p, J.headY, 0.34 * way, turn); blend(p, J.headZ, -0.06 * way, turn); blend(p, J.gazeX, 0.5 * way, turn); blend(p, J.gazeY, -0.5, turn);
    const up = span(s, 3.2, 3.55, 3.9, 4.2); blend(p, J.gazeY, 0, up); blend(p, J.smile, 0.5 + 0.4 * up, w); p[J.brow] += 0.003 * (up + 0.5 * k); blend(p, J.squint, 0.3 * up, w);
  }
}
