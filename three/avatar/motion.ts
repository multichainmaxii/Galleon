/** How a wizard moves: one flat pose per frame, a handful of springs, and four set-piece moves. */
import { clamp, lerp, smooth } from "./sculpt";

export type Move = "wave" | "cheer" | "cast" | "admire";
export const MOVE_TIME: Record<Move, number> = { wave: 2.1, cheer: 1.9, cast: 1.45, admire: 3.1 };

/** Indexes into a pose. Angles in radians; L and R are the wizard's own left and right. */
export enum J { aLx, aLz, fLx, fLz, aRx, aRz, fRx, fRz, headX, headY, headZ, up, yaw, lean, tilt, wand, squint, mouth, gazeX, gazeY, brow, flare, tuck, /** A little give in the shoulder when reaching. */ reachL, reachR, COUNT }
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
const ease = (x: number) => smooth(0, 1, x);
/** Overshoots a little before it settles. */
const back = (x: number) => { const t = clamp(x) - 1; return 1 + 1.9 * t * t * t + 0.9 * t * t; };

/** Writes the move at time s (seconds in) over the pose, blending in and out. */
export function act(move: Move, s: number, p: Pose, perched: boolean, armed: boolean): void {
  const total = MOVE_TIME[move], w = smooth(0, 0.22, s) * (1 - smooth(total - 0.35, total, s));
  const to = (j: J, value: number, k = 1) => { p[j] = lerp(p[j], value, w * k); };
  if (move === "wave") {
    const wag = Math.sin(s * 8.4);
    to(J.aRx, 0.3); to(J.aRz, -2.42 - 0.04 * wag); to(J.fRx, -0.1); to(J.fRz, -0.3 + 0.36 * wag); to(J.reachR, 0.06);
    to(J.headZ, 0.15); to(J.headX, -0.06); to(J.headY, -0.08); to(J.tilt, 0.09); to(J.squint, 0.35); to(J.mouth, 1.16); to(J.brow, 0.016); to(J.wand, 1.5);
    p[J.up] += 0.012 * Math.abs(wag) * w;
  } else if (move === "cheer") {
    // Dip, then two hops, the first one bigger.
    const hop = (from: number, len: number, high: number) => { const k = (s - from) / len; return k > 0 && k < 1 ? 4 * k * (1 - k) * high : 0; };
    const air = hop(0.26, 0.46, 0.17) + hop(0.9, 0.36, 0.075), dip = Math.exp(-(((s - 0.17) / 0.09) ** 2)) + 0.8 * Math.exp(-(((s - 0.83) / 0.07) ** 2)) + 0.6 * Math.exp(-(((s - 1.38) / 0.08) ** 2));
    const arms = back((s - 0.16) / 0.22), shake = 0.07 * Math.sin(s * 15);
    to(J.reachR, 0.06 * arms); if (!perched) to(J.reachL, 0.06 * arms);
    p[J.up] += air - 0.05 * dip * w; p[J.tuck] = clamp(air * 5);
    if (perched) to(J.aLz, 1.25 + 0.15 * shake); else { to(J.aLx, 0.42 * arms); to(J.aLz, lerp(0.3, 2.5, arms) + shake); to(J.fLx, -0.2); to(J.fLz, 0.2); }
    to(J.aRx, 0.42 * arms); to(J.aRz, -lerp(0.3, 2.5, arms) + shake); to(J.fRx, -0.2); to(J.fRz, -0.2); to(J.wand, 2.5);
    to(J.headX, -0.2 + 0.25 * dip); to(J.squint, 0.6); to(J.mouth, 1.38); to(J.brow, 0.03); p[J.flare] += air * 1.1;
  } else if (move === "cast") {
    // Wind up over the shoulder, slash across, hold the point.
    const wind = ease(s / 0.38), cut = back((s - 0.4) / 0.2), go = s < 0.4 ? 0 : cut;
    to(J.aRx, lerp(-0.2 + 0.75 * wind, -1.62, go)); to(J.aRz, lerp(-0.5 - 1.75 * wind, 0.12, go)); to(J.fRx, lerp(-0.7, -0.06, go)); to(J.fRz, lerp(-0.35, 0, go));
    to(J.wand, lerp(1.2, armed ? 2.95 : 1.9, go)); to(J.yaw, lerp(-0.42 * wind, 0.4, go)); to(J.lean, lerp(-0.13 * wind, 0.2, go)); to(J.headY, lerp(0.36 * wind, -0.34, go)); to(J.headX, lerp(-0.08, -0.12, go));
    if (!perched) { to(J.aLx, lerp(-0.5, 0.75, go)); to(J.aLz, lerp(0.7, 0.95, go)); to(J.fLx, -0.5); }
    to(J.brow, -0.014); to(J.squint, lerp(0.3, 0, go)); to(J.mouth, lerp(0.8, 1.25, go)); to(J.gazeX, 0); to(J.gazeY, 0);
    to(J.reachR, 0.07 * go);
    p[J.up] += 0.03 * Math.exp(-(((s - 0.5) / 0.12) ** 2)) - 0.03 * wind * (1 - go) * w; p[J.flare] += 0.22 * Math.exp(-(((s - 0.58) / 0.14) ** 2));
  } else {
    // One full twirl, then a good long look down at the new finery, one side and the other.
    const spin = ease((s - 0.12) / 0.95), look = smooth(0.95, 1.25, s), side = Math.cos((s - 1.2) * 3.3);
    p[J.yaw] += spin * Math.PI * 2 + look * 0.3 * side * w; p[J.flare] += 0.55 * Math.sin(clamp((s - 0.12) / 0.95) * Math.PI);
    p[J.up] += 0.05 * Math.sin(clamp((s - 0.12) / 0.95) * Math.PI);
    if (!perched) { to(J.aLx, -0.1); to(J.aLz, lerp(1.35, 0.98 + 0.1 * side, look)); to(J.fLx, -0.25); to(J.fLz, 0.35); }
    to(J.aRx, -0.1); to(J.aRz, -lerp(1.35, 0.98 - 0.1 * side, look)); to(J.fRx, -0.25); to(J.fRz, -0.35); to(J.wand, 1.9);
    to(J.headX, 0.34 * look); to(J.headY, 0.42 * side * look); to(J.headZ, -0.14 * side * look); to(J.gazeY, -0.3 * look); to(J.gazeX, 0.24 * side * look);
    to(J.squint, 0.12); to(J.mouth, 1.22); to(J.brow, 0.022);
  }
}
