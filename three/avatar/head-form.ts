/** One person's head as points: unpacks the baked clay, fits it to the build, puts the expression on, and says which bone moves what. */
import { Vector3 } from "three";
import { BODIES, type Look } from "@/lib/look";
import { BAKED } from "./head-data";
import { EYE_R, eyeAt, PEOPLE, type Person } from "./head-people";
import { at, COLS, EYE, eyeAtRing, HALF, MOUTH, mouthAt, seam, weave } from "./head-topo";
import { B, BODY, type BoneName, type Joint } from "./rig";
import { bump, clamp, lerp, smooth, type P3 } from "./sculpt";

const AROUND = 33, DOWN = 49, MM = 0.001;
export type Landmarks = Record<"eyeL" | "eyeR" | "browL" | "browR" | "nose" | "mouth" | "chin" | "earL" | "earR" | "crown" | "nape", Vector3>;
export type HeadShape = {
  readonly who: number; readonly person: Person; readonly build: number; /** Against the baked head. */ readonly size: number;
  /** Both halves, +X first, in metres, with skin normals. */ readonly pos: Float32Array; readonly nor: Float32Array;
  /** Four bones and four weights a point. */ readonly bone: Uint8Array; readonly weight: Float32Array;
  /** Distance to the skull by direction, in millimetres. */ readonly skull: Float32Array; readonly marks: Landmarks; /** How far the lips are parted, in millimetres. */ readonly parted: number; /** Where the mouth, jaw, brows and eyes turn, in head space. */ readonly joints: Partial<Record<BoneName, P3>>;
};

let store: { mean: Int16Array; people: Int16Array[]; skulls: Float32Array[]; shade: Float32Array } | null = null;
/** The reverse of pack() in head-bake.ts. */
function unpack() {
  if (store) return store;
  const text = atob(BAKED); let k = 0;
  const next = () => text.charCodeAt(k++), run = (n: number, put: (i: number, v: number) => void) => { let v = 0; for (let i = 0; i < n; i++) { const b = next(); v += b === 128 ? ((next() | (next() << 8)) << 16) >> 16 : b > 127 ? b - 256 : b; put(i, v); } };
  const axes = () => { const o = new Int16Array(HALF * 3); for (let c = 0; c < 3; c++) run(HALF, (i, v) => { o[i * 3 + c] = v; }); return o; };
  const mean = axes(), people = PEOPLE.map(axes), skulls = PEOPLE.map(() => { const s = new Float32Array(AROUND * DOWN); run(s.length, (i, v) => { s[i] = v / 10; }); return s; });
  const shade = new Float32Array(HALF); for (let i = 0; i < HALF; i++) shade[i] = next() / 255;
  return (store = { mean, people, skulls, shade });
}
/** How open each point of the skin is to the sky, 0 to 1; the same for everybody. */
export const shade = () => unpack().shade;

/** What a build does to a face: padding at the cheek and under the chin, and width at the corner of the jaw. */
const PAD: Record<(typeof BODIES)[number], [number, number]> = { round: [3.6, 1], tall: [-1.3, -0.8], tiny: [0.6, -0.8], sturdy: [1.2, 2.6] };
function fit(build: number, p: { x: number; y: number; z: number }) {
  const [fat, jaw] = PAD[BODIES[build]], e = Math.sign(p.x), x = Math.abs(p.x), cheek = bump(x, 46, 24) * bump(p.y, -50, 30) * bump(p.z, 34, 42);
  p.x += e * (fat * cheek + jaw * bump(x, 48, 22) * bump(p.y, -76, 20) * bump(p.z, 18, 30)); p.z += fat * 0.4 * cheek; p.y -= fat * 0.9 * bump(p.y, -112, 16) * bump(p.z, 38, 30) * bump(x, 0, 40);
}
const kept = new Map<string, HeadShape>();
export function headShape(look: Look): HeadShape {
  const who = look.face, key = `${who}${look.body}`, hit = kept.get(key);
  if (hit) return hit;
  const s = form(who, look.body); kept.set(key, s); return s;
}
const SKIN_TRIS = weave(() => true);
function form(who: number, build: number): HeadShape {
  const { mean, people, skulls } = unpack(), person = PEOPLE[who], d = people[who], n = HALF * 2, P = new Float32Array(n * 3), size = BODY[BODIES[build]].head.h / 0.115, v3 = { x: 0, y: 0, z: 0 };
  for (let v = 0; v < HALF; v++) for (const e of [1, -1]) {
    const i = (e > 0 ? v : v + HALF) * 3; v3.x = (e * (mean[v * 3] + d[v * 3])) / 50; v3.y = (mean[v * 3 + 1] + d[v * 3 + 1]) / 50; v3.z = (mean[v * 3 + 2] + d[v * 3 + 2]) / 50;
    fit(build, v3);
    // Nobody is the same on both sides.
    v3.x += 0.9 * bump(v3.y, -38, 20) * bump(v3.x, 0, 16) - 0.8 * bump(v3.y, -95, 24) * smooth(0, 60, v3.z); if (e > 0) v3.y += 0.7 * bump(v3.y, -70, 14) * bump(v3.x, 24, 16) * smooth(0, 12, v3.x);
    P[i] = v3.x; P[i + 1] = v3.y; P[i + 2] = v3.z;
  }
  const E = eyeAt(person), spot = (v: number): P3 => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], corner = mouthAt(6, MOUTH.around / 2), lips = spot(mouthAt(6, 0)), cL = spot(corner), cR = spot(corner + HALF), hinge: P3 = [0, -18, 2];

  // Bones. W holds, by point: jaw, upper lip, corner, brow, upper lid, lower lid, neck.
  const W = new Float32Array(n * 7), rings = new Int16Array(HALF).fill(-1);
  for (let r = 4; r <= EYE.rings; r++) for (let k = 0; k < EYE.around; k++) {
    const v = eyeAtRing(r, k), half = EYE.around / 2, s = k <= half ? k / half : (EYE.around - k) / half, w = Math.sin(Math.PI * s) ** 0.45 * [0.14, 0.6, 1, 1, 1][r - 4];
    for (const o of [0, HALF]) W[(v + o) * 7 + (k <= half ? 4 : 5)] = w; rings[v] = 99;
  }
  for (let r = 4; r <= MOUTH.rings; r++) for (let k = 0; k <= MOUTH.around; k++) rings[mouthAt(r, k)] = k;
  for (let i = 0; i < n; i++) {
    const v = i % HALF, [x, y, z] = spot(i), X = Math.abs(x), side = i < HALF ? cL : cR, my = lerp(lips[1], cL[1], clamp(X / cL[0]) ** 2), o = i * 7, b = 22 * smooth(25, 60, X), k = rings[v];
    if (k === 99) continue;
    const back = y < -100 ? lerp(smooth(0, 30, z), smooth(15, 62, z), smooth(-100, -115, y)) : smooth(0, 30, z);
    W[o] = k < 0 ? smooth(my + 4 + b, my - 7 - b * 0.3, y) * back : 0.5 - 0.5 * Math.cos((Math.min(k, 24) / 24) * Math.PI);
    const face = smooth(20, 50, z), near = Math.hypot(x - side[0], y - side[1], (z - side[2]) * 0.7);
    W[o + 1] = face * 0.75 * bump(x, 0, 15) * (k >= 0 ? Number(k < 12) * smooth(12, 8, k) : y > my ? bump(y, my + 5, 9) : 0);
    W[o + 2] = face * 0.8 * bump(near, 0, 15) * smooth(0, 9, X);
    W[o + 3] = face * 0.9 * smooth(0, 9, X) * Math.exp(-(((X - 30) / 22) ** 4)) * bump(y, 21 + person.brow, 10);
    W[o + 6] = smooth(-84 - 26 * smooth(0, 50, z), -140, y);
  }
  // The look on the face.
  const push = (c: number, half: number, [dx, dy, dz]: P3) => { for (let v = half; v < half + HALF; v++) { const w = W[v * 7 + c]; P[v * 3] += w * dx; P[v * 3 + 1] += w * dy; P[v * 3 + 2] += w * dz; } };
  const swell = (c: P3, r: number, [dx, dy, dz]: P3) => { for (let v = 0; v < n; v++) { const w = bump(Math.hypot(P[v * 3] - c[0], P[v * 3 + 1] - c[1], P[v * 3 + 2] - c[2]), 0, r); P[v * 3] += w * dx; P[v * 3 + 1] += w * dy; P[v * 3 + 2] += w * dz; } };
  const open = (turn: number) => { const c = Math.cos(turn), s = Math.sin(turn); for (let v = 0; v < n; v++) { const w = W[v * 7], y = P[v * 3 + 1] - hinge[1], z = P[v * 3 + 2] - hinge[2]; P[v * 3 + 1] += w * (y * c - z * s - y); P[v * 3 + 2] += w * (y * s + z * c - z); } };
  /** Lifts a brow: so much at the nose, so much at the temple. */
  const brow = (half: number, inner: number, outer: number) => { for (let v = half; v < half + HALF; v++) P[v * 3 + 1] += W[v * 7 + 3] * lerp(inner, outer, smooth(14, 40, Math.abs(P[v * 3]))); };
  let parted = 0; const part = (mm: number) => { parted = mm; open(mm / 95); };
  if (who === 0) { // a smile that reaches the eyes
    part(3.6); push(1, 0, [0, 1.3, -0.6]); push(1, HALF, [0, 1.3, -0.6]); push(2, 0, [3, 4.8, -3.4]); push(2, HALF, [-2.8, 4.3, -3.4]); push(5, 0, [0, 1.5, 0]); push(5, HALF, [0, 1.5, 0]);
    for (const e of [1, -1]) swell([e * 37, -27, 68], 19, [e * 1.6, 2.6, 2.4]);
  }
  if (who === 2) { part(1.7); brow(0, 2.2, -0.4); brow(HALF, 2.2, -0.4); }
  if (who === 5) { brow(0, 0.6, 1.2); brow(HALF, 0, 0.4); push(2, 0, [0.5, 1.2, 0]); push(2, HALF, [-0.5, 1.2, 0]); }
  if (who === 1) { push(2, 0, [2.2, 5.6, -2]); push(2, HALF, [0.6, -0.6, 0]); swell([36, -34, 66], 17, [1, 2.2, 1.6]); brow(0, 1.5, 4.2); brow(HALF, -2.2, -1.4); push(5, 0, [0, 0.9, 0]); push(5, HALF, [0, 0.5, 0]); }
  if (who === 3) { part(8.6); push(1, 0, [0, 0.8, 0.6]); push(1, HALF, [0, 0.8, 0.6]); push(2, 0, [-2, 1.4, 0.8]); push(2, HALF, [2, 1.2, 0.8]); brow(0, 2.6, 3.6); brow(HALF, 2.9, 3.8); }
  if (who === 4) { push(3, 0, [-1, -1, 0]); push(3, HALF, [1, -1.5, 0]); }

  for (let v = 0; v < HALF; v++) if (seam[v]) for (let c = 0; c < 3; c++) { const a = v * 3 + c, b = (v + HALF) * 3 + c; P[a] = P[b] = (P[a] + P[b]) / 2; }

  const N = new Float32Array(n * 3);
  for (const o of [0, HALF]) for (let i = 0; i < SKIN_TRIS.length; i += 3) {
    const a = (SKIN_TRIS[i] + o) * 3, b = (SKIN_TRIS[i + (o ? 2 : 1)] + o) * 3, c = (SKIN_TRIS[i + (o ? 1 : 2)] + o) * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], X = uy * vz - uz * vy, Y = uz * vx - ux * vz, Z = ux * vy - uy * vx;
    for (const q of [a, b, c]) { N[q] += X; N[q + 1] += Y; N[q + 2] += Z; }
  }
  for (let v = 0; v < HALF; v++) { const a = v * 3, b = (v + HALF) * 3; if (seam[v]) for (let c = 0; c < 3; c++) N[a + c] = N[b + c] = N[a + c] + N[b + c]; for (const q of [a, b]) { const l = Math.hypot(N[q], N[q + 1], N[q + 2]) || 1; N[q] /= l; N[q + 1] /= l; N[q + 2] /= l; } }

  const bone = new Uint8Array(n * 4), weight = new Float32Array(n * 4), pick: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const o = i * 7, R = i >= HALF, ids = [B.jaw, B.lipUp, R ? B.cornerR : B.cornerL, R ? B.browR : B.browL, R ? B.lidR : B.lidL, R ? B.lidLowR : B.lidLowL]; pick.length = 0;
    let used = 0; for (let c = 0; c < 6; c++) { const w = W[o + c] * (1 - used); if (w > 0.01) { pick.push([ids[c], w]); used += w; } }
    const rest = 1 - used, neck = W[o + 6]; pick.sort((a, b) => b[1] - a[1]); pick.length = Math.min(pick.length, 2); pick.push([B.head, rest * (1 - neck)], [B.neck, rest * neck]);
    const all = pick.reduce((s, x) => s + x[1], 0); pick.forEach(([b, w], k) => { bone[i * 4 + k] = b; weight[i * 4 + k] = w / all; });
  }
  const k = size * MM; for (let i = 0; i < P.length; i++) P[i] *= k;
  const V = (x: number, y: number, z: number) => new Vector3(x * k, y * k, z * k), of = (v: number) => new Vector3(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]), ear = (e: number) => V(e * (68 + (person.skull + person.cheek) * 0.4), -14, -9);
  const browAt = (o: number) => of(at(12, 12) + o), marks: Landmarks = { eyeL: V(...E), eyeR: V(-E[0], E[1], E[2]), browL: browAt(0), browR: browAt(HALF), nose: of(at(0, 22)), mouth: of(mouthAt(6, 0)), chin: of(at(0, 45)), earL: ear(1), earR: ear(-1), crown: of(at(0, 0)), nape: of(at(COLS, 34)) };
  const j = (v: Vector3): P3 => [v.x, v.y, v.z];
  return { who, person, build, size, pos: P, nor: N, bone, weight, skull: skulls[who], marks, parted, joints: { eyeL: j(marks.eyeL), eyeR: j(marks.eyeR), browL: j(marks.browL), browR: j(marks.browR), jaw: [0, hinge[1] * k, hinge[2] * k], mouth: j(marks.mouth), lipUp: j(of(mouthAt(4, 0))), cornerL: j(of(corner)), cornerR: j(of(corner + HALF)) } };
}
/** How far the hairline has gone back, by face. */
const RECEDE = [0.1, 0.75, 0, 0.3, 1, 0.25];
const ROUND = [0, 14, 27, 38, 47, 55, 64, 72, 79, 85, 92, 104, 112, 119, 130, 150, 180], EDGE = [63, 65, 66, 60, 46, 31, 21, 6, -13, -9, 13, 14, -2, -32, -56, -70, -74], BACK = [3, 5, 9, 8, 5];
/** Height of the hairline in millimetres of an average head, by degrees from the front: across the forehead, in at the temple, down before the ear, over it, and down to the nape. */
export function hairline(s: HeadShape, deg: number): number {
  const y = (i: number) => EDGE[i] + (BACK[i] ?? 0) * RECEDE[s.who]; let i = 0; while (i < ROUND.length - 2 && deg > ROUND[i + 1]) i++;
  return lerp(y(i), y(i + 1), smooth(0, 1, (deg - ROUND[i]) / (ROUND[i + 1] - ROUND[i])));
}
export const landmarks = (s: HeadShape): Landmarks => s.marks;
/** Radius of the eyeball. */
export const eyeRadius = (s: HeadShape) => EYE_R * s.size * MM;
/** Head-space joints for the skeleton's rest pose: eyes look straight ahead, and every face bone starts unturned and unscaled. */
export function headJoints(s: HeadShape): Partial<Record<BoneName, Joint>> { return Object.fromEntries(Object.entries(s.joints).map(([n, p]) => [n, { p: [...p] as P3 }])); }
/** How far lidL and lidR turn about X to close the eye, and lidLowL and lidLowR to meet them. Zero is the face at rest. */
export function lidTravel(s: HeadShape): { shut: number; low: number } {
  const half = EYE.around / 4, y = (k: number) => (s.pos[eyeAtRing(6, k) * 3 + 1] - s.marks.eyeL.y) / eyeRadius(s) / 1.13, up = Math.asin(clamp(y(half), -1, 1)), down = Math.asin(clamp(y(EYE.around - half), -1, 1));
  return { shut: up - down - 0.1, low: -0.16 };
}
const q = { x: 0, y: 0, z: 0 };
/** Where a line from the middle of the head comes out through the skin. Ears are left out. */
export function headSurface(s: HeadShape, dir: Vector3, out: Vector3): Vector3 {
  const l = Math.hypot(dir.x, dir.y, dir.z) || 1, x = dir.x / l, y = dir.y / l, z = dir.z / l, t = (Math.acos(clamp(y, -1, 1)) / Math.PI) * (DOWN - 1), a = (Math.atan2(Math.abs(x), z) / Math.PI) * (AROUND - 1);
  const j = Math.min(DOWN - 2, Math.floor(t)), i = Math.min(AROUND - 2, Math.floor(a)), u = a - i, v = t - j, r = (b: number, c: number) => s.skull[(j + c) * AROUND + i + b], d = lerp(lerp(r(0, 0), r(1, 0), u), lerp(r(0, 1), r(1, 1), u), v);
  q.x = x * d; q.y = y * d; q.z = z * d; fit(s.build, q);
  return out.set(q.x, q.y, q.z).multiplyScalar(s.size * MM);
}

