/**
 * A real person's head: skinned skin, eyes, lids, lashes, brows, mouth, ears, beard and glasses.
 * Head space: origin in the middle of the head, +Z forward, +Y up, metres, left is +X. Everything is shaped once
 * for each face, build and quality, then stamped onto any wizard in its own colours.
 */
import { BufferGeometry, Color, Matrix4, Vector3 } from "three";
import type { Look } from "@/lib/look";
import { matIndex, type Mat } from "../surface";
import { neckRing } from "./body";
import { flushOf, hairOf, skinOf, type Folk } from "./dye";
import { ear } from "./head-ear";
import { blot } from "./trade";
import { eyeRadius, hairline, headShape, shade, type HeadShape } from "./head-form";
import { at, CELLS, EYE, eyeAtRing, HALF, MOUTH, mouthAt, ROWS, weave } from "./head-topo";
import { B, type Body } from "./rig";
import { blob, bump, clamp, grid, keep, lerp, lock, mat, mix, smooth, type Clay, type Kit, type P3 } from "./sculpt";
export { hairline, headJoints, headShape, headSurface, landmarks, lidTravel, type HeadShape, type Landmarks } from "./head-form";

/** Head space to body space. The builder sets it before each head. */
export const HEAD = { at: new Matrix4() };
/** Brows: thickness, height of the arch, how far the outer end drops, how dense; then lashes, and a shaven beard from 0 to 1. */
const FACE: { brow: [number, number, number, number]; lash: number; stubble: number; iris: string }[] = [
  { brow: [2.9, 2.2, 3, 0.8], lash: 1, stubble: 0, iris: "#5e625a" }, { brow: [4, 1.5, 1, 1], lash: 0.7, stubble: 0.8, iris: "#7a5a2e" }, { brow: [3, 2.4, 2.4, 0.9], lash: 1.25, stubble: 0, iris: "#5b646b" },
  { brow: [4.2, 2.6, 2.4, 0.95], lash: 0.8, stubble: 0.3, iris: "#4b3320" }, { brow: [5.4, 0.8, 3, 1.1], lash: 0.5, stubble: 0, iris: "#656d72" }, { brow: [2.5, 1.8, 3.2, 0.6], lash: 0.7, stubble: 0, iris: "#6b5636" },
];

/** Clay being written. Colours are amounts until they are stamped: see the tints in buildHead. */
class Press {
  readonly pos: number[] = []; readonly nor: number[] = []; readonly col: number[] = []; readonly mats: number[] = []; readonly fx: number[] = []; readonly si: number[] = []; readonly sw: number[] = []; readonly idx: number[] = [];
  constructor(private readonly to: P3) {}
  get count() { return this.pos.length / 3; }
  point(x: number, y: number, z: number, nx: number, ny: number, nz: number, r: number, g: number, b: number, m: number, f0: number, f1: number, f2: number, f3: number) {
    this.pos.push(x + this.to[0], y + this.to[1], z + this.to[2]); this.nor.push(nx, ny, nz); this.col.push(r, g, b); this.mats.push(m); this.fx.push(f0, f1, f2, f3);
  }
  on(bone: number) { this.si.push(bone, 0, 0, 0); this.sw.push(1, 0, 0, 0); }
  like(s: HeadShape, v: number) { for (let k = v * 4; k < v * 4 + 4; k++) { this.si.push(s.bone[k]); this.sw.push(s.weight[k]); } }
  /** A piece made with the clay tools, all on one bone. */
  piece(g: BufferGeometry, m: Mat, bone: number, paint: (c: Color, p: Vector3, u: number, v: number) => void, place?: Matrix4, fx?: (p: Vector3) => [number, number, number, number]) {
    if (place) g.applyMatrix4(place);
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, I = g.index, base = this.count, p = new Vector3(), c = new Color(), id = matIndex(m);
    for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i); paint(c, p, U.getX(i), U.getY(i)); const f = fx?.(p) ?? [0, 9, 0, 0]; this.point(p.x, p.y, p.z, N.getX(i), N.getY(i), N.getZ(i), c.r, c.g, c.b, id, ...f); this.on(bone); }
    if (I) for (let i = 0; i < I.count; i++) this.idx.push(base + I.getX(i));
    g.dispose();
  }
}
type Made = { skin: Press; hair: Press; ball: Press; rest: Press };
const SKIN = matIndex("skin"), FUR = matIndex("fur");
/** A small steady source of chance, so the same face always grows the same hairs. */
const luck = (seed: number) => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };

function skin(out: Press, s: HeadShape, b: Body, q: number, neck: P3, bare: boolean) {
  const open = shade(), { pos: P, nor: N, person, who } = s, k = 1000 / s.size, F = FACE[who], ring = neckRing(b), edge = ring.y - neck[1] - 0.003, low = -0.112 * s.size, p = new Vector3(), nn = new Vector3();
  const kind = new Uint8Array(HALF); for (let r = 4; r <= MOUTH.rings; r++) for (let i = 0; i <= MOUTH.around; i++) kind[mouthAt(r, i)] = r; for (let i = 0; i < EYE.around; i++) for (let r = 5; r <= EYE.rings; r++) kind[eyeAtRing(r, i)] = 10 + r + (i <= EYE.around / 2 ? 0 : 10);
  const nostril = new Float32Array(HALF).fill(1); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) nostril[at(3 + a, 27 + b)] = [0.08, 0.2, 0.75][Math.max(Math.abs(a), Math.abs(b))];
  const bottom = at(0, ROWS), foot = P[bottom * 3 + 1];
  for (let i = 0; i < HALF * 2; i++) {
    const v = i % HALF; let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2]; const X = Math.abs(x) * k, Y = y * k, Z = z * k;
    // Below the jaw the throat is drawn up to meet the body's own neck.
    if (y < low) y = lerp(low, edge, clamp((y - low) / (foot - low)));
    const join = smooth(-0.1 * s.size, edge + 0.004, y);
    if (join > 0) { const a = Math.atan2(x, z + 0.02); ring.at(a, y + neck[1], p); ring.normal(a, y + neck[1], nn); x = lerp(x, p.x - neck[0], join); z = lerp(z, p.z - neck[2], join); nx = lerp(nx, nn.x, join); ny = lerp(ny, nn.y, join); nz = lerp(nz, nn.z, join); }
    const c = kind[v], lip = c === 4 ? 0.3 : c > 6 && c < 10 ? 0.05 : c > 4 && c < 10 ? 1 : 0, lid = c > 10, wet = c === 17 + 10 || c === 18 || c === 28;
    // Blood in the cheeks, nose and round the eyes; a cooler jaw.
    const flush = 0.72 * bump(X, 37, 15) * bump(Y, -25, 12) * smooth(30, 60, Z) + 1.3 * bump(X, 0, 15) * bump(Y, -38, 13) * smooth(80, 100, Z) + 0.75 * bump(X, 32, 17) * bump(Y, -8, 8) + 0.16 * bump(Y, -100, 12) * bump(X, 0, 16) + 0.12 * bump(Y, 45, 20) * bump(X, 0, 40) + (lid ? 0.1 : 0), cool = (0.3 + F.stubble * 0.5) * smooth(-50, -74, Y) * (1 - bump(X, 0, 9) * bump(Y, -62, 5)) * smooth(-10, 20, Z) * smooth(-128, -112, Y);
    const brow = browAt(F.brow, person.brow, X, Y) * 0.92 * smooth(40, 60, Z) + (who === 4 ? 0.8 * beardAt(s, X, Y, Z) : 0), dark = open[v] * nostril[v] * (c === 6 ? 0.6 : c > 6 && c < 10 ? 0.12 : c === 16 || c === 17 ? 0.2 + 0.2 * (1 - F.lash) : 1), roots = bare ? 0 : smooth(-8, 7, Y - hairline(s, Math.abs(Math.atan2(x, z)) * 180 / Math.PI));
    out.point(x, y, z, nx, ny, nz, flush - cool * (1 - lip), lip || -Math.max(brow, 0.66 * roots + (bare ? 0 : 0.3 * smooth(4, 22, Y - hairline(s, Math.abs(Math.atan2(x, z)) * 180 / Math.PI)))), dark, SKIN, x / s.size, y / s.size + 20, Math.min(0.99, who === 3 && Y > 20 ? 0.75 : person.age) + (F.stubble > 0.5 ? 2 : 0) + (who === 2 || who === 3 ? 4 : 0), wet ? -3 : -1 - (lip > 0.5 ? 1 : lip));
    out.like(s, i);
  }
  // Most of it is plain; the features get every point.
  const tris = weave((part) => (part === "neck" ? false : part === "back" ? q === 2 && bare : part === "cheek" ? q === 2 : q > 0));
  // What a full beard hides is left out.
  const deep = who === 4 ? beardDepth(s) : null, under = (a: number, b: number, c: number) => deep !== null && Math.min(deep[a], deep[b], deep[c]) > 0.9;
  for (let i = 0; i < tris.length; i += 3) { const [a, b, c] = [tris[i], tris[i + 1], tris[i + 2]]; if (!under(a, b, c)) out.idx.push(a, b, c); if (!under(a + HALF, b + HALF, c + HALF)) out.idx.push(a + HALF, c + HALF, b + HALF); }

  // Ears.
  const e = ear([8, 16, 22][q], q === 2 ? 1 : 2), m = e.pos.length / 3, big = person.ear * s.size * 0.00094, En = new Float32Array(m * 3);
  for (let i = 0; i < e.idx.length; i += 3) { const [a, c, d] = [e.idx[i] * 3, e.idx[i + 1] * 3, e.idx[i + 2] * 3], u = [0, 1, 2].map((t) => e.pos[c + t] - e.pos[a + t]), w = [0, 1, 2].map((t) => e.pos[d + t] - e.pos[a + t]); for (const o of [a, c, d]) { En[o] += u[1] * w[2] - u[2] * w[1]; En[o + 1] += u[2] * w[0] - u[0] * w[2]; En[o + 2] += u[0] * w[1] - u[1] * w[0]; } }
  for (const side of [1, -1]) {
    const base = out.count, c = side > 0 ? s.marks.earL : s.marks.earR;
    // The side of the head falls away below the cheekbone, and the ear follows it in.
    const along = [-26, -12, 4, 20].map((up) => earRoot(s, side, c.y + up * big, c.z + 8 * big)), rootAt = (up: number) => { const t = clamp((up + 26) / 16, 0, 2.999), i = Math.floor(t); return lerp(along[i], along[i + 1], t - i); };
    for (let i = 0; i < m; i++) { const l = (Math.hypot(En[i * 3], En[i * 3 + 1], En[i * 3 + 2]) || 1), r = e.ring[i], x = rootAt(e.pos[i * 3 + 1]) + side * (e.pos[i * 3] + 1.5) * big, y = c.y + e.pos[i * 3 + 1] * big, z = c.z + e.pos[i * 3 + 2] * big; out.point(x, y, z, (side * En[i * 3]) / l, En[i * 3 + 1] / l, En[i * 3 + 2] / l, 0.5 + 0.6 * smooth(4, 7, r), 0, [0.1, 0.24, 0.46, 0.76, 1, 0.42, 0.84, 1, 0.95, 0.6, 0.4][r], SKIN, 0.2, 20, 0, -1); out.on(B.head); }
    for (let i = 0; i < e.idx.length; i += 3) out.idx.push(base + e.idx[i], base + e.idx[i + (side > 0 ? 1 : 2)], base + e.idx[i + (side > 0 ? 2 : 1)]);
  }
}
/** How far out the skin is at a height and depth; as it stands, just in front of the ear. */
function earRoot(s: HeadShape, side: number, y = -0.014 * s.size, z = 0.007 * s.size): number {
  let best = 1e9, x = 0; const o = side > 0 ? 0 : HALF;
  for (let v = o; v < o + HALF; v++) { const d = Math.hypot(s.pos[v * 3 + 1] - y, s.pos[v * 3 + 2] - z); if (d < best) { best = d; x = s.pos[v * 3]; } }
  return x;
}
/** Middle line of a brow at x, in millimetres from the middle of the face. */
const browLine = ([, arch, drop]: readonly number[], lift: number, x: number) => { const t = clamp((x - 11) / 40); return 15.6 + lift + 2.6 * smooth(0, 0.6, t) + arch * Math.sin(Math.PI * Math.min(1, t * 0.8)) * 1.3 - drop * smooth(0.66, 1, t) * 1.2; };
function browAt(brow: readonly number[], lift: number, x: number, y: number) {
  const t = (x - 11) / 40; if (t < -0.05 || t > 1.05) return 0;
  const half = brow[0] * lerp(1, 0.38, smooth(0.35, 1, t)) * lerp(0.6, 1, smooth(-0.05, 0.16, t)), d = Math.abs(y - browLine(brow, lift, x)) / half;
  return brow[3] * smooth(-0.05, 0.14, t) * smooth(1.15, 0.5, d) * smooth(1.04, 0.92, t);
}

/** Walks the skin and calls back for each hair root: density is hairs to the square millimetre. */
function sow(s: HeadShape, rnd: () => number, density: (x: number, y: number, z: number) => number, root: (p: P3, n: P3, v: number, e: number) => void) {
  const k = 1000 / s.size, { pos: P, nor: N } = s;
  for (const { v } of CELLS) for (const c of [0, 1, 3, 4]) for (const o of [0, HALF]) {
    const ids = [v[c] + o, v[c + 1] + o, v[c + 4] + o, v[c + 3] + o], g = (i: number, t: number) => P[ids[i] * 3 + t] * k, mx = (g(0, 0) + g(2, 0)) / 2, my = (g(0, 1) + g(2, 1)) / 2, mz = (g(0, 2) + g(2, 2)) / 2;
    let d = density(Math.abs(mx), my, mz); for (let i = 0; i < 4; i++) d = Math.max(d, density(Math.abs(g(i, 0)), g(i, 1), g(i, 2))); if (d <= 0) continue;
    const a = [0, 1, 2].map((t) => g(2, t) - g(0, t)), b = [0, 1, 2].map((t) => g(3, t) - g(1, t)), area = 0.5 * Math.hypot(a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]), want = area * d, far = 0.3 + 0.7 * rnd();
    for (let n = Math.floor(want + rnd()); n > 0; n--) { const u = rnd(), w = rnd(), mixed = (A: Float32Array, t: number) => lerp(lerp(A[ids[0] * 3 + t], A[ids[1] * 3 + t], u), lerp(A[ids[3] * 3 + t], A[ids[2] * 3 + t], u), w); const p: P3 = [mixed(P, 0), mixed(P, 1), mixed(P, 2)]; if (density(Math.abs(p[0]) * k, p[1] * k, p[2] * k) > d * rnd() * far) root(p, [mixed(N, 0), mixed(N, 1), mixed(N, 2)], ids[(u > 0.5 ? 1 : 0) + (w > 0.5 ? (u > 0.5 ? 1 : 3) : 0)], o ? -1 : 1); }
  }
}
/** A tapered blade of hair holding `many` strands, 0 for a single hair: starts along `go`, falls by `fall`, lies with its face to `n`. */
function strand(out: Press, s: HeadShape, v: number, p: P3, n: P3, go: Vector3, length: number, width: number, steps: number, fall: number, many: number, amounts: [number, number, number], rnd: () => number, bone = -1) {
  const base = out.count, d = go.clone().normalize(), side = new Vector3(), up = new Vector3(...n), at3 = new Vector3(...p), shift = rnd() * 90;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, w = width * (many ? lerp(0.15, 1, smooth(0, 0.45, t)) : 1) * (1 - 0.8 * t * t);
    side.crossVectors(up, d).normalize(); const nn = up.clone().addScaledVector(d, -up.dot(d)).normalize();
    for (const e of i === steps ? [0] : [-1, 1]) {
      const bend = many ? 0.55 * e : 0; out.point(at3.x + side.x * w * e * 0.5, at3.y + side.y * w * e * 0.5, at3.z + side.z * w * e * 0.5, nn.x + side.x * bend, nn.y + side.y * bend, nn.z + side.z * bend, amounts[0], amounts[1] + t * 0.5, amounts[2], FUR, d.x, d.y, d.z, shift + (e + 1) * 0.5 * many);
      if (bone < 0) out.like(s, v); else out.on(bone);
    }
    at3.addScaledVector(d, length / steps); d.y -= fall / steps; d.normalize();
  }
  for (let i = 0; i < steps; i++) { const a = base + i * 2; if (i === steps - 1) out.idx.push(a, a + 2, a + 1); else out.idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
}

/** Light and dark tufts. */
const dapple = (x: number, y: number) => 0.5 + 0.5 * Math.sin(x * 0.5 + 2 * Math.sin(y * 0.13)) * Math.sin(y * 0.21 + x * 0.17);
/** Where a full beard grows, 0 to 1: thick under the nose, sparse below the lip, and up the jaw to the ears. */
function beardAt(s: HeadShape, x: number, y: number, z: number) {
  const lip = (s.marks.mouth.y * 1000) / s.size, cheek = Math.max(lerp(-62, -24, smooth(26, 66, x)), lerp(4, -40, smooth(12, 32, z)));
  if (x < 33 && y > lip - 1 && y < lip + 15 && z > 70) return 1;
  const edge = lerp(-4, 12, smooth(-20, -75, y)) + 3 * Math.sin(y * 0.9);
  return z < edge || y > cheek || y < -113 ? 0 : smooth(edge, edge + 20, z) * smooth(0, -9, y - cheek) * (x < 9 && y > lip - 16 ? 0.6 : 1);
}
/** How thick the beard is at every point of the head, and nothing on the lips. */
function beardDepth(s: HeadShape): Float32Array {
  const d = Float32Array.from({ length: HALF * 2 }, (_, i) => beardAt(s, Math.abs(s.pos[i * 3]) * 1000 / s.size, s.pos[i * 3 + 1] * 1000 / s.size, s.pos[i * 3 + 2] * 1000 / s.size));
  for (let r = 3; r <= MOUTH.rings; r++) for (let i = 0; i <= MOUTH.around; i++) for (const o of [0, HALF]) d[mouthAt(r, i) + o] = 0;
  return d;
}

function hairs(out: Press, s: HeadShape, q: number) {
  const F = FACE[s.who], rnd = luck(77 + s.who), mm = s.size * 0.001, lift = s.person.brow, go = new Vector3(), thick = [2.2, 1.35, 1][q];
  sow(s, rnd, (x, y, z) => (z < 40 ? 0 : browAt(F.brow, lift, x, y) * [0.16, 0.8, 3.7][q]), (p, n, v, e) => {
    const x = Math.abs(p[0]) / mm, y = p[1] / mm, t = clamp((x - 11) / 40), above = clamp((y - browLine(F.brow, lift, x)) / F.brow[0], -1, 1), rise = lerp(1.5, -0.25, smooth(0, 0.5, t)) - above * 0.45 * smooth(0.1, 0.5, t) + (rnd() - 0.5) * 0.35;
    // An old scar through one of them.
    if (s.who === 1 && e > 0 && Math.abs(x - 37 - (y - 20) * 0.4) < 1.5) return;
    go.set(e, rise, 0).addScaledVector(new Vector3(...n), -(e * n[0] + rise * n[1])).normalize().addScaledVector(new Vector3(...n), 0.16);
    strand(out, s, v, [p[0] - n[0] * mm * 0.2, p[1] - n[1] * mm * 0.2, p[2] - n[2] * mm * 0.2], n, go, mm * (5 + rnd() * 3) * (s.person.age > 0.8 ? 1.15 : 1), mm * 0.25 * thick, 1, 0, 0, [0.35 + rnd() * 0.3, 0, 1], rnd);
  });
  // Lashes, rooted along the front edge of the lids.
  const many = [0, 18, 38][q];
  for (const e of [0, 1]) for (const top of [true, false]) for (let i = 0; i < (top ? many : many * 0.55); i++) {
    const f = (i + 0.3 + rnd() * 0.4) / (top ? many : many * 0.55), u = lerp(top ? 2.2 : 3, 15.3, f), a = Math.floor(u), t = u - a, half = EYE.around / 2, ring = (k: number) => eyeAtRing(6, top ? k : 2 * half - k) + e * HALF, va = ring(a), vb = ring(a + 1), side = e ? -1 : 1, c = (k: number) => lerp(s.pos[va * 3 + k], s.pos[vb * 3 + k], t), out1 = (u - 7) / 9;
    go.set(side * out1 * 0.75, top ? 0.32 : -0.55, 1); const len = mm * (top ? lerp(5, 8.5, smooth(2, 12, u)) : 3.4) * F.lash * (0.8 + rnd() * 0.4);
    strand(out, s, va, [c(0), c(1), c(2)], [0, top ? -0.9 : 0.8, 0.5], go, len, mm * (top ? 0.5 : 0.34) * thick, 2, top ? -0.9 : -0.1, 0, [0.05, 0, 0.7], rnd);
  }
  if (s.who !== 4) return;
  // A full beard, kept: short at the ears, a hand's breadth at the chin, combed aside under the nose.
  // Under it lies the body of the beard, all one piece, so no skin shows between the hairs.
  const body = weave((part) => part === "mouth" && q === 2), base = out.count, n3 = new Vector3(), thickness = beardDepth(s);
  for (let i = 0; i < HALF * 2; i++) {
    const [x, y, z] = [0, 1, 2].map((c) => s.pos[i * 3 + c] / mm), b = thickness[i], chin = b * bump(x, 0, 36) * smooth(-70, -98, y); n3.fromArray(s.nor, i * 3);
    out.point((x + n3.x * (b * 5.5 - 1)) * mm, (y + n3.y * b * 4 - 15 * chin - 2 * b) * mm, (z + n3.z * (b * 5.5 - 1)) * mm, n3.x, n3.y, n3.z, 0.5 + 0.35 * dapple(x, y), 0, 0.72 + 0.28 * dapple(x + 40, y), FUR, 0.1 * n3.x, -1 - 1.1 * smooth(0.75, 0.1, b), 0.1, Math.atan2(x, z + 30) * 95 + 200); out.like(s, i);
  }
  for (let i = 0; i < body.length; i += 3) for (const o of [0, HALF]) { const [a, c, d] = [body[i] + o, body[i + (o ? 2 : 1)] + o, body[i + (o ? 1 : 2)] + o]; if (Math.max(thickness[a], thickness[c], thickness[d]) > 0.08) out.idx.push(base + a, base + c, base + d); }
  const dens = [0, 0.0095, 0.029][q], wide = [11, 7, 4][q], steps = 2;
  sow(s, rnd, (x, y, z) => beardAt(s, x, y, z) * dens, (p, n, v, e) => {
    const x = Math.abs(p[0]) / mm, y = p[1] / mm, tache = x < 33 && y > s.marks.mouth.y / mm - 1, chin = bump(x, 0, 34) * smooth(-74, -96, y), N = new Vector3(...n);
    if (tache) go.set(e * (0.55 + x * 0.03), -0.75, 0).addScaledVector(N, 0.55); else go.set(-e * 0.12 * smooth(20, 50, x) + (rnd() - 0.5) * 0.7, -1, 0.1 + (rnd() - 0.5) * 0.3).addScaledVector(N, 0.75 - 0.15 * chin);
    const len = tache ? 11 + x * 0.25 : lerp(4, 17, smooth(-20, -80, y)) * lerp(0.55, 1, smooth(0, 30, p[2] / mm)) + 9 * chin;
    strand(out, s, v, [p[0] - n[0] * mm, p[1] - n[1] * mm, p[2] - n[2] * mm], n, go, mm * len * (0.8 + rnd() * 0.4), mm * wide * (tache ? 0.7 : 1), steps, tache ? 0.5 : 1.0, [6, 4, 2.5][q], [0.15 + rnd() * 0.5, 0, (tache ? 0.62 : 0.5 + 0.5 * smooth(-62, -100, y) * bump(x, 0, 30))], rnd);
  });
}

function eyes(ball: Press, out: Press, s: HeadShape, q: number) {
  const r = eyeRadius(s), pupil = s.who === 3 ? 0.17 : 0.2, wide = 0.56;
  for (const side of [1, -1]) {
    const c = side > 0 ? s.marks.eyeL : s.marks.eyeR, place = new Matrix4().makeTranslation(c.x, c.y, c.z);
    // The ball, with the clear window of the cornea standing out of it.
    ball.piece(grid([8, 16, 20][q], [4, 7, 10][q], (u, v, o) => { const a = u * Math.PI * 2, t = Math.pow(v, 0.85) * 1.75, R = r * (1 + 0.045 * smooth(wide + 0.08, 0, t)); o.set(Math.sin(t) * Math.cos(a) * R, Math.sin(t) * Math.sin(a) * R, Math.cos(t) * R); }, true), "glaze", side > 0 ? B.irisL : B.irisR, (k) => k.setRGB(1, 1, 1), place, (p) => { const x = p.x - c.x, y = p.y - c.y, z = p.z - c.z, l = Math.hypot(x, y, z); return [x / l, y / l, z / l, -(Math.floor(pupil * 100) + wide / 2)]; });
    // The pink corner where tears collect.
    const inner = (side > 0 ? 0 : HALF) + eyeAtRing(7, 0), P = s.pos;
    out.piece(blob(0.0028 * s.size, 0.0019 * s.size, 0.0022 * s.size, [5, 7, 10][q], [4, 5, 7][q]), "skin", B.head, (k) => k.set("#a2604f"), mat([P[inner * 3] + side * 0.0016, P[inner * 3 + 1] + 0.0002, P[inner * 3 + 2] - 0.0024]), (p) => [p.x, p.y + 20, 0, -3]);
  }
}
/** In the shade of the lips nothing glints. */
const DULL = (): [number, number, number, number] => [0.2, 20, 0, -1.2];
/** Two rows of teeth, a tongue, and the dark behind them. */
function mouth(out: Press, s: HeadShape, q: number) {
  const m = s.marks.mouth, k = s.size * 0.001, gap = s.parted, shown = lerp(2.4, 4, smooth(2, 5, gap)), n = q === 2 ? 36 : 16, row = (up: boolean) => grid(n, 2, (u, v, o) => {
    const x = lerp(-1, 1, u), each = Math.abs(Math.sin(u * Math.PI * (up ? 10 : 12))), R = up ? 25 : 20, a = x * (up ? 1.1 : 0.95) * lerp(0.6, 1, smooth(1, 4, gap)) * (gap > 8 ? 0.6 : 1), tall = (up ? 9.5 - 1.6 * Math.abs(x) * 2 + 0.5 * each : 8 - Math.abs(x)) * k;
    o.set(Math.sin(a) * R * k, m.y + (up ? (1 - v) * tall - shown * k : -v * tall - (gap - 0.8) * k), m.z + (Math.cos(a) * R - R - (up ? 7.5 : 9.5 + gap * 0.56) + 0.9 * each - (up ? 1 - v : v) * 1.5) * k);
  });
  const ivory = (up: boolean) => (c: Color, _p: Vector3, u: number, v: number) => { c.set(up ? "#8c7b66" : "#4a3f34").multiplyScalar(lerp(0.74, 1, Math.pow(Math.abs(Math.sin(u * Math.PI * (up ? 10 : 12))), 0.35)) * lerp(1, 0.2, smooth(0.15, 0.9, Math.abs(u * 2 - 1)))); if ((up ? v : 1 - v) < 0.1) c.set("#5e2a24"); };
  if (q > 0 && gap > 2) { out.piece(row(true), "skin", B.head, ivory(true), undefined, DULL); if (gap > 8) out.piece(row(false), "skin", B.jaw, ivory(false), undefined, DULL); if (q === 2 || gap > 3) out.piece(blob(16 * k, 5 * k, 17 * k, [0, 8, 12][q], [0, 5, 7][q]), "skin", B.jaw, (c) => c.set("#3d1713"), mat([0, m.y - (gap * 0.8 + 6) * k, m.z - (26 + gap * 0.6) * k]), (p) => [p.x, p.y + 20, 0, -1.3]); }
  out.piece(grid(8, 4, (u, v, o) => { const x = lerp(-1, 1, u); o.set(x * (gap > 8 ? 20 : 21 - 8 * v) * k, m.y + lerp(12, -30, v) * k, m.z - (27 - x * x * 13 * (gap > 8 ? 1 - smooth(0.25, 0.5, v) : 1 - v * v)) * k); }), "skin", B.jaw, (c) => c.set("#1c0806"), undefined, DULL);
}
/** Slender six-cornered frames, broad at the brow, with lenses that only show where they catch the light. */
function glasses(out: Press, s: HeadShape, q: number) {
  const k = s.size * 0.001, wire = new Color("#b39a66"), paint = (c: Color) => c.copy(wire), E = s.marks.eyeL, zl = E.z + 26 * k, yl = E.y - 2.5 * k, tilt = 0.1, n = [12, 24, 36][q];
  const rim = (a: number): [number, number] => { const c = Math.cos(a), d = Math.sin(a), hex = 1 / Math.pow([0, 1, 2].reduce((t, i) => t + Math.pow(Math.abs(Math.cos(a - (i * Math.PI) / 3)), 26), 0), 1 / 26); return [c * hex * 21 * (1 + 0.07 * d), d * hex * 17.5]; };
  const spot = (e: number, a: number, r = 1): P3 => { const [x, y] = rim(a), X = E.x + (e > 0 ? x : -x) * e * r * k; return [e * X, yl + y * r * k, zl + y * r * k * tilt - (((X / k) / 62) ** 2) * 9 * k]; };
  for (const e of [1, -1]) {
    const loop: P3[] = Array.from({ length: n + 1 }, (_, i) => spot(e, (i / n) * Math.PI * 2));
    out.piece(lock(loop, () => 1.15 * k, { sides: [3, 4, 5][q], steps: n, start: false, end: false }), "brass", B.head, paint);
    out.piece(grid(n, 2, (u, v, o) => { const [x, y, z] = spot(e, u * Math.PI * 2, Math.max(0.001, v) * 0.985); o.set(x, y, z + (1 - v * v) * 1.3 * k); }, true), "glaze", B.head, (c) => c.set("#dfe6ea"), undefined, () => [0, 9, 0, -200]);
    // A barrel hinge, the arm and its hook behind the ear; then the pad that rests on the nose.
    const h = spot(e, 0.42), ex = Math.abs(earRoot(s, e)), ey = E.y + 7 * k;
    out.piece(lock([h, [h[0] + e * 3.5 * k, h[1] + 0.5 * k, h[2] - 3 * k], ...[0.6, 0.3].map((f): P3 => [e * Math.max(ex + k, Math.abs(earRoot(s, e, ey, E.z * f)) + 2.2 * k), ey + k, E.z * f]), [e * (ex + 3 * k), ey + 3 * k, 2 * k], [e * (ex + 3 * k), ey + 3 * k, -13 * k], [e * (ex + 1 * k), ey - 8 * k, -24 * k], [e * (ex - 2 * k), ey - 22 * k, -27 * k]], () => 1.1 * k, { sides: [4, 5, 6][q], steps: [7, 10, 16][q] }), "brass", B.head, paint);
    out.piece(lock([[h[0] + e * 2.4 * k, h[1] + 4.6 * k, h[2] - 0.6 * k], [h[0] + e * 2.4 * k, h[1] - 3.8 * k, h[2] - 0.4 * k]], () => 2 * k, { sides: [5, 6, 8][q], steps: 2 }), "brass", B.head, paint);
  }
  const l = spot(1, 2.55), r = spot(-1, 2.55);
  out.piece(lock([l, [l[0] * 0.55, l[1] + 3.2 * k, l[2] + 2.5 * k], [0, l[1] + 4.4 * k, l[2] + 3.4 * k], [r[0] * 0.55, l[1] + 3.2 * k, l[2] + 2.5 * k], r], () => 1.05 * k, { sides: [3, 4, 5][q], steps: [4, 8, 12][q] }), "brass", B.head, paint);
}

const made = new Map<string, Made>();
function make(s: HeadShape, b: Body, q: number, bare: boolean): Made {
  const to = new Vector3().setFromMatrixPosition(HEAD.at), at3: P3 = [to.x, to.y, to.z], m: Made = { skin: new Press(at3), hair: new Press(at3), ball: new Press(at3), rest: new Press(at3) };
  skin(m.skin, s, b, q, at3, bare); hairs(m.hair, s, q); eyes(m.ball, m.rest, s, q); mouth(m.rest, s, q); if (s.who === 5) glasses(m.rest, s, q);
  return m;
}
/** Head, neck top, eyes, lids, brows, lashes, mouth, ears, beard and glasses. Set HEAD.at first. */
export function buildHead(kit: Kit, b: Body, look: Look & Folk): void {
  const s = headShape(look), q = kit.s(100) > 75 ? 2 : kit.s(100) > 50 ? 1 : 0, bare = look.hair === 0, key = `${s.who}${s.build}${q}${bare}`;
  const m = keep(made, key, 12, () => make(s, b, q, bare));
  const skinC = skinOf(look), flush = flushOf(look, skinC), cool = mix(skinC, look.skin > 2 ? "#2a2420" : "#77807c", 0.34), lips = mix(flush, look.skin === 5 ? "#6f4a44" : look.skin > 2 ? "#4a1c18" : "#8a302e", 0.52), hair = hairOf(look), brow = mix(hair, "#1a120d", 0.55), deep = mix(hair, "#0d0907", 0.6), tip = mix(hair, "#cdbfa6", 0.22), c = new Color();
  // Skin: blood or its absence, lip or the shadow of a brow, and how open to the sky. Crevices in skin are warm, not grey.
  const at = m.skin.pos; let i = 0;
  kit.matte.stamp(m.skin as Clay, (o) => { const { r, g, b: sky } = o; c.copy(skinC).lerp(r > 0 ? flush : cool, Math.min(1, Math.abs(r))); if (g > 0) c.lerp(lips, g); else if (g < 0) c.lerp(brow, -g); o.setRGB(c.r * (0.2 * smooth(0, 0.3, sky) + 0.8 * sky), c.g * (0.04 + 0.96 * Math.pow(sky, 1.25)), c.b * (0.03 + 0.97 * Math.pow(sky, 1.4)));
    // Somebody who feeds a furnace wears some of it.
    if (look.trade === "keeper") o.multiplyScalar(1 - 0.62 * smooth(0.56, 0.9, blot(at[i], at[i + 1], 48))); i += 3; });
  // Hair: from the dark of the root to the worn tip.
  kit.matte.stamp(m.hair as Clay, (o) => { const { r, g, b: sky } = o; c.copy(deep).lerp(hair, clamp(r + g)).lerp(tip, 0.7 * smooth(0.45, 1, r + g)).multiplyScalar(sky); o.copy(c); });
  // Dark people seldom have pale eyes.
  const iris = new Color(look.skin > 2 && look.skin < 5 ? "#3d2616" : FACE[s.who].iris); kit.matte.stamp(m.ball as Clay, (o) => { o.copy(iris); });
  kit.matte.stamp(m.rest as Clay, () => {});
}
