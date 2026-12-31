/**
 * Joinery for the three selling shops. A shop is thousands of real pieces (beams, slates, stones, nails),
 * baked into two draw calls. While baking, every vertex is given its own soft shade and its own share of
 * lamplight, traced through a coarse grid of the building, so eaves, reveals and shelves sit in real shadow.
 */
import {
  AddEquation, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, CustomBlending, ExtrudeGeometry, Group, InstancedBufferAttribute, InstancedBufferGeometry,
  LatheGeometry, Matrix3, Matrix4, Mesh, MeshStandardMaterial, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, Shape, ShaderMaterial, Sphere, SphereGeometry, SRGBColorSpace, TubeGeometry, Vector2, Vector3,
  type ColorRepresentation,
} from "three";
import type { ShopId } from "@/lib/items";
import type { Building, Quality } from "../contracts";
import { doorstep, PLACE_BY_ID } from "../path";
import { lamps, matIndex } from "../surface";
import { toyOwn, type Mat } from "../toy";
import { M } from "../world/kit";

export { M };
export type V3 = readonly [number, number, number];
export const OAK = "#4a3324", BOG = "#2e231c", IRON = "#26282b", BRASS = "#a87b3c", LEAD = "#3a4048", LIME = "#a59a82", STONE = "#8a8271", SOOT = "#6f6a60", OXBLOOD = "#5a2a26", VERDIGRIS = "#4f6f63", PARCHMENT = "#cdbb95";
export const seg = (q: Quality, n: number, min = 3) => Math.max(min, Math.round(n * [0.5, 0.75, 1.15][q]));
export const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function dice(seed: number) {
  let a = seed * 7919 + 13;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const wave = (x: number, y: number) => Math.sin(x * 1.7 + y * 0.9) * 0.5 + Math.sin(x * 0.8 - y * 2.1 + 2) * 0.3 + Math.sin(x * 4.1 + y * 3.3) * 0.2;

/* ---------- geometry ---------- */
/** Writes triangles by hand. Winding follows the normals, so callers never think about it. */
export class Raw {
  p: number[] = []; n: number[] = []; c: number[] = []; i: number[] = [];
  v(p: V3, n: V3, k = 1) { this.p.push(...p); this.n.push(...n); this.c.push(k, k, k); return this.p.length / 3 - 1; }
  tri(a: number, b: number, c: number) {
    const P = this.p, N = this.n, ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2], ux = P[b * 3] - ax, uy = P[b * 3 + 1] - ay, uz = P[b * 3 + 2] - az, vx = P[c * 3] - ax, vy = P[c * 3 + 1] - ay, vz = P[c * 3 + 2] - az;
    const s = (uy * vz - uz * vy) * (N[a * 3] + N[b * 3] + N[c * 3]) + (uz * vx - ux * vz) * (N[a * 3 + 1] + N[b * 3 + 1] + N[c * 3 + 1]) + (ux * vy - uy * vx) * (N[a * 3 + 2] + N[b * 3 + 2] + N[c * 3 + 2]);
    if (s < 0) this.i.push(a, c, b); else this.i.push(a, b, c);
  }
  quad(a: number, b: number, c: number, d: number) { this.tri(a, b, c); this.tri(a, c, d); }
  face(a: V3, b: V3, c: V3, d: V3, n: V3, k = 1) { this.quad(this.v(a, n, k), this.v(b, n, k), this.v(c, n, k), this.v(d, n, k)); }
  geo() {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute("normal", new BufferAttribute(new Float32Array(this.n), 3)); g.setAttribute("color", new BufferAttribute(new Float32Array(this.c), 3));
    g.setIndex(this.i); return g;
  }
}
/** A block with a small worn edge that catches the light. */
export function block(w: number, h: number, d: number, c = 0.012): BufferGeometry {
  const r = new Raw(), H = [w / 2, h / 2, d / 2]; c = Math.min(c, H[0] * 0.8, H[1] * 0.8, H[2] * 0.8);
  const id = (x: number, y: number, z: number, a: number) => ((x > 0 ? 4 : 0) + (y > 0 ? 2 : 0) + (z > 0 ? 1 : 0)) * 3 + a;
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) for (let a = 0; a < 3; a++) {
    const s = [x, y, z], p = s.map((k, j) => k * (H[j] - (j === a ? 0 : c))), n = s.map((k, j) => (j === a ? k : 0));
    r.v([p[0], p[1], p[2]], [n[0], n[1], n[2]]);
  }
  for (const s of [-1, 1]) {
    r.quad(id(s, -1, -1, 0), id(s, 1, -1, 0), id(s, 1, 1, 0), id(s, -1, 1, 0)); r.quad(id(-1, s, -1, 1), id(1, s, -1, 1), id(1, s, 1, 1), id(-1, s, 1, 1)); r.quad(id(-1, -1, s, 2), id(1, -1, s, 2), id(1, 1, s, 2), id(-1, 1, s, 2));
    for (const t of [-1, 1]) {
      r.quad(id(s, t, -1, 0), id(s, t, 1, 0), id(s, t, 1, 1), id(s, t, -1, 1)); r.quad(id(s, -1, t, 0), id(s, 1, t, 0), id(s, 1, t, 2), id(s, -1, t, 2)); r.quad(id(-1, s, t, 1), id(1, s, t, 1), id(1, s, t, 2), id(-1, s, t, 2));
      for (const u of [-1, 1]) r.tri(id(s, t, u, 0), id(s, t, u, 1), id(s, t, u, 2));
    }
  }
  return r.geo();
}
/** A hewn timber from a to b: w across, d deep. Long ones wander a little, as trees do. */
export function timber(a: V3, b: V3, w: number, d: number, o: { c?: number; wob?: number; parts?: number; seed?: number } = {}): BufferGeometry {
  const r = new Raw(), A = new Vector3(...a), dir = new Vector3(...b).sub(A), len = dir.length(), rnd = dice((o.seed ?? 1) + len * 31 + a[0] * 7 + a[1] * 3); dir.normalize();
  const deep = Math.abs(dir.z) > 0.8 ? new Vector3(0, 1, 0) : new Vector3(0, 0, 1); deep.addScaledVector(dir, -deep.dot(dir)).normalize();
  const side = new Vector3().crossVectors(dir, deep), parts = o.parts ?? (len > 1.4 ? 3 : 1), c = Math.min(o.c ?? 0.014, w * 0.3, d * 0.3), wob = o.wob ?? 0.012, x = w / 2, z = d / 2;
  const ringAt: [number, number, number, number][] = [[x, -z + c, 1, 0], [x, z - c, 1, 0], [x - c, z, 0, 1], [-x + c, z, 0, 1], [-x, z - c, -1, 0], [-x, -z + c, -1, 0], [-x + c, -z, 0, -1], [x - c, -z, 0, -1]];
  const P = new Vector3(), N = new Vector3(), rows: number[][] = [];
  for (let i = 0; i <= parts; i++) {
    const mid = i > 0 && i < parts, ox = mid ? (rnd() - 0.5) * 2 * wob : 0, oz = mid ? (rnd() - 0.5) * wob : 0, k = mid ? 1 + (rnd() - 0.5) * wob * 5 : 1;
    rows.push(ringAt.map(([s, t, ns, nt]) => {
      P.copy(A).addScaledVector(dir, (len * i) / parts).addScaledVector(side, s * k + ox).addScaledVector(deep, t + oz); N.set(0, 0, 0).addScaledVector(side, ns).addScaledVector(deep, nt);
      return r.v([P.x, P.y, P.z], [N.x, N.y, N.z]);
    }));
  }
  for (let i = 0; i < parts; i++) for (let j = 0; j < 8; j++) r.quad(rows[i][j], rows[i][(j + 1) % 8], rows[i + 1][(j + 1) % 8], rows[i + 1][j]);
  for (const [row, s] of [[rows[0], -1], [rows[parts], 1]] as const) {
    const cap = row.map((k) => r.v([r.p[k * 3], r.p[k * 3 + 1], r.p[k * 3 + 2]], [dir.x * s, dir.y * s, dir.z * s], 0.7));
    for (let j = 1; j < 7; j++) r.tri(cap[0], cap[j], cap[j + 1]);
  }
  return r.geo();
}
export type Hole = { x: number; y: number; w: number; h: number };
/** An uneven wall facing +z, standing on y = 0 and centred on x, with deep openings cut through it. */
export function wall(w: number, h: number, holes: Hole[] = [], o: { step?: number; deep?: number; rough?: number; top?: (x: number) => number } = {}): BufferGeometry {
  const r = new Raw(), step = o.step ?? 0.5, deep = o.deep ?? 0.3, rough = o.rough ?? 0.02;
  const lines = (a: number, b: number, cuts: number[]) => {
    const all = [a, b, ...cuts].filter((v) => v >= a && v <= b).sort((x, y) => x - y), out: number[] = [];
    all.forEach((v, i) => { if (i && v - all[i - 1] < 1e-4) return; const from = out[out.length - 1]; if (out.length) { const n = Math.ceil((v - from) / step); for (let k = 1; k < n; k++) out.push(from + ((v - from) * k) / n); } out.push(v); });
    return out;
  };
  const xs = lines(-w / 2, w / 2, holes.flatMap((k) => [k.x - k.w / 2, k.x + k.w / 2])), ys = lines(0, h, holes.flatMap((k) => [k.y, k.y + k.h]));
  const top = o.top ?? (() => h), at = (x: number, y: number): V3 => { const Y = Math.min(y, Math.max(0, top(x))); return [x, Y, wave(x, Y) * rough]; };
  const ids = xs.map((x) => ys.map((y) => { const p = at(x, y); return r.v(p, [-(wave(x + 0.05, y) - wave(x - 0.05, y)) * 10 * rough, -(wave(x, y + 0.05) - wave(x, y - 0.05)) * 10 * rough, 1]); }));
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
    const cx = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2;
    if (cy > Math.max(top(xs[i]), top(xs[i + 1])) || holes.some((k) => Math.abs(cx - k.x) < k.w / 2 && cy > k.y && cy < k.y + k.h)) continue;
    r.quad(ids[i][j], ids[i + 1][j], ids[i + 1][j + 1], ids[i][j + 1]);
  }
  for (const k of holes) {
    const l = k.x - k.w / 2, e = k.x + k.w / 2, t = k.y + k.h, z = -deep;
    r.face([l, k.y, 0.01], [l, t, 0.01], [l, t, z], [l, k.y, z], [1, 0, 0], 0.85); r.face([e, k.y, 0.01], [e, t, 0.01], [e, t, z], [e, k.y, z], [-1, 0, 0], 0.85);
    r.face([l, k.y, 0.01], [e, k.y, 0.01], [e, k.y, z], [l, k.y, z], [0, 1, 0]); r.face([l, t, 0.01], [e, t, 0.01], [e, t, z], [l, t, z], [0, -1, 0], 0.6);
  }
  return r.geo();
}
/** Turned on a lathe, through [radius, height] points. */
export const turned = (pts: readonly (readonly [number, number])[], around = 12) => new LatheGeometry(pts.map(([r, y]) => new Vector2(Math.max(r, 0.0001), y)), around);
export const ball = (r: number, w = 10, h = 7) => new SphereGeometry(r, w, h);
/** A bent rod or rope, thinning along its length. */
export function rod(pts: V3[], r: number, along = 8, around = 5, taper?: (u: number) => number): BufferGeometry {
  const curve = new CatmullRomCurve3(pts.map((p) => new Vector3(...p))), g = new TubeGeometry(curve, along, r, around, false);
  if (taper) {
    const pos = g.attributes.position, c = new Vector3(), v = new Vector3();
    for (let i = 0; i < pos.count; i++) { const u = Math.floor(i / (around + 1)) / along; curve.getPointAt(u, c); v.fromBufferAttribute(pos, i).sub(c).multiplyScalar(taper(u)).add(c); pos.setXYZ(i, v.x, v.y, v.z); }
  }
  return g;
}
/** A profile sawn from a plank. */
export function sawn(pts: readonly (readonly [number, number])[] | Shape, depth: number, bevel = 0.012, curve = 5): BufferGeometry {
  const s = pts instanceof Shape ? pts : new Shape(pts.map(([x, y]) => new Vector2(x, y)));
  return new ExtrudeGeometry(s, { depth: Math.max(0.004, depth - bevel * 2), bevelEnabled: true, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: curve }).translate(0, 0, bevel - depth / 2);
}
/** Any surface through a function of u and v, each 0 to 1. Shells face outwards; flat sheets get two sides. */
export function skin(fn: (u: number, v: number) => V3, nu: number, nv: number): BufferGeometry {
  const g = new BufferGeometry(), p: number[] = [], idx: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) p.push(...fn(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1; idx.push(a, b, c + 1, a, c + 1, c); }
  g.setAttribute("position", new BufferAttribute(new Float32Array(p), 3)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal, n = p.length / 3, c = [0, 0, 0]; for (let i = 0; i < p.length; i++) c[i % 3] += p[i] / n;
  let out = 0, all = 1e-9; for (let i = 0; i < n; i++) { const x = p[i * 3] - c[0], y = p[i * 3 + 1] - c[1], z = p[i * 3 + 2] - c[2]; out += x * N.getX(i) + y * N.getY(i) + z * N.getZ(i); all += Math.hypot(x, y, z); }
  if (Math.abs(out / all) < 0.12) { // a sheet
    const back = new Float32Array(p.length * 2), nn = new Float32Array(p.length * 2); back.set(p); back.set(p, p.length); for (let i = 0; i < p.length; i++) { nn[i] = N.array[i]; nn[i + p.length] = -N.array[i]; }
    g.setAttribute("position", new BufferAttribute(back, 3)); g.setAttribute("normal", new BufferAttribute(nn, 3)); const m = idx.length; for (let i = 0; i < m; i += 3) idx.push(idx[i] + n, idx[i + 2] + n, idx[i + 1] + n); g.setIndex(idx);
  } else if (out < 0) { for (let i = 0; i < idx.length; i += 3) { const a = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = a; } g.setIndex(idx); for (let i = 0; i < N.array.length; i++) N.array[i] *= -1; }
  return g;
}

/* ---------- the workshop ---------- */
export type Bake = { at: V3; color: ColorRepresentation; power: number; reach?: number };
export type PutOptions = { /** Light the piece gives off by itself: flames, embers. */ glow?: V3; /** How far each point swings, and when. */ sway?: (p: Vector3, out: number[]) => void; /** Never throws shade. */ ghost?: boolean; /** Colour variation, 0 to 1. */ vary?: number; /** Shut away from the sky. */ inside?: boolean };
type Piece = { geo: BufferGeometry; at: Matrix4; color: Color; mat: number; lie: boolean; o: PutOptions };
export type PaneSpec = { at: Matrix4; w: number; h: number; /** 0 clear glass over a real display, 1 a lit room, 2 a lit room that blinks, 3 a dark room */ mode: 0 | 1 | 2 | 3; /** Quarry size in metres. */ cell: [number, number]; diamond?: boolean; round?: boolean; seed: number };

export class Works {
  pieces: Piece[] = []; panes: PaneSpec[] = []; bakes: Bake[] = []; torches: { at: V3; power: number }[] = [];
  private frames = [new Matrix4()]; private rnd: () => number;
  constructor(readonly q: Quality, seed = 1) { this.rnd = dice(seed); }
  get fine() { return this.q > 0; }
  r() { return this.rnd(); }
  in(at: Matrix4, build: () => void) { this.frames.push(this.frames[this.frames.length - 1].clone().multiply(at)); build(); this.frames.pop(); }
  spot(p: V3): V3 { const v = new Vector3(...p).applyMatrix4(this.frames[this.frames.length - 1]); return [v.x, v.y, v.z]; }
  put(geo: BufferGeometry, color: ColorRepresentation, mat: Mat, at?: Matrix4, o: PutOptions = {}, lie = false) {
    const m = this.frames[this.frames.length - 1].clone(), c = new Color(color), k = 1 + (this.r() - 0.5) * (o.vary ?? 0.22); if (at) m.multiply(at);
    this.pieces.push({ geo, at: m, color: c.multiplyScalar(k), mat: matIndex(mat), lie, o });
  }
  /** Timbers lying across the front go to the second mesh, whose grain runs sideways. */
  beam(a: V3, b: V3, w: number, d: number, color: ColorRepresentation = OAK, o: PutOptions & { c?: number; wob?: number; parts?: number; mat?: Mat } = {}) {
    const p = this.spot(a), s = this.spot(b), across = Math.abs(p[0] - s[0]) > Math.abs(p[1] - s[1]) * 1.2 && Math.abs(p[0] - s[0]) > Math.abs(p[2] - s[2]);
    this.put(timber(a, b, w, d, { c: o.c, wob: o.wob, parts: this.q ? o.parts : 1, seed: this.pieces.length }), color, o.mat ?? "timber", undefined, o, across);
  }
  pane(p: PaneSpec) { this.panes.push({ ...p, at: this.frames[this.frames.length - 1].clone().multiply(p.at) }); }
  light(at: V3, color: ColorRepresentation, power: number, reach = 4) { this.bakes.push({ at: this.spot(at), color, power, reach }); }
  torch(at: V3, power: number) { this.torches.push({ at: this.spot(at), power }); }

  /** Bakes everything into an upright and a lying geometry. */
  bake(o: { warp?: (p: Vector3) => void; soft?: boolean; base?: V3 } = {}): { up: BufferGeometry; lie: BufferGeometry | null } {
    const warp = o.warp ?? (() => {}), count = [0, 0], tris = [0, 0];
    for (const p of this.pieces) { const k = p.lie ? 1 : 0; count[k] += p.geo.attributes.position.count; tris[k] += p.geo.index?.count ?? p.geo.attributes.position.count; }
    const out = [0, 1].map((k) => ({ P: new Float32Array(count[k] * 3), N: new Float32Array(count[k] * 3), C: new Float32Array(count[k] * 3), A: new Float32Array(count[k]), B: new Float32Array(count[k] * 4), S: new Float32Array(count[k] * 4), I: new Uint32Array(tris[k]), v: 0, i: 0 }));
    const p = new Vector3(), n = new Vector3(), nm = new Matrix3(), sw = [0, 0, 0, 0], inside: [Uint8Array, Uint8Array] = [new Uint8Array(count[0]), new Uint8Array(count[1])];
    const G = 0.13, X0 = -5.4, Y0 = 0, Z0 = -8.4, NX = 84, NY = 116, NZ = 76, grid = new Uint8Array(NX * NY * NZ);
    const mark = (x: number, y: number, z: number) => { const i = ((x - X0) / G) | 0, j = ((y - Y0) / G) | 0, k = ((z - Z0) / G) | 0; if (i >= 0 && j >= 0 && k >= 0 && i < NX && j < NY && k < NZ && y >= 0) grid[(j * NZ + k) * NX + i] = 1; };
    for (const it of this.pieces) {
      const t = out[it.lie ? 1 : 0], g = it.geo, pos = g.attributes.position, nor = g.attributes.normal, col = g.attributes.color as BufferAttribute | undefined, v0 = t.v; nm.getNormalMatrix(it.at);
      for (let i = 0; i < pos.count; i++) {
        p.fromBufferAttribute(pos, i).applyMatrix4(it.at); n.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize();
        const v = t.v++, k = col ? 1 : 0; if (it.o.sway) { sw.fill(0); it.o.sway(p, sw); t.S.set(sw, v * 4); }
        warp(p); t.P.set([p.x, p.y, p.z], v * 3); t.N.set([n.x, n.y, n.z], v * 3);
        t.C.set([it.color.r * (k && col ? col.getX(i) : 1), it.color.g * (k && col ? col.getY(i) : 1), it.color.b * (k && col ? col.getZ(i) : 1)], v * 3);
        t.A[v] = it.mat; inside[it.lie ? 1 : 0][v] = it.o.inside ? 1 : 0; if (it.o.glow) t.B.set(it.o.glow, v * 4);
      }
      const flip = it.at.determinant() < 0, m = g.index?.count ?? pos.count, at = t.i;
      for (let i = 0; i < m; i++) { const j = flip ? i - (i % 3) + (2 - (i % 3)) : i; t.I[t.i++] = v0 + (g.index ? g.index.getX(j) : j); }
      if (!it.o.ghost && !o.soft) for (let i = at; i < t.i; i += 3) {
        const a = t.I[i] * 3, b = t.I[i + 1] * 3, c = t.I[i + 2] * 3, P = t.P, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
        const s = Math.min(60, Math.ceil(Math.max(Math.hypot(ux, uy, uz), Math.hypot(wx, wy, wz)) / 0.12));
        for (let e = 0; e <= s; e++) for (let f = 0; f <= s - e; f++) mark(P[a] + (ux * e + wx * f) / s, P[a + 1] + (uy * e + wy * f) / s, P[a + 2] + (uz * e + wz * f) / s);
      }
      g.dispose();
    }
    const solid = (x: number, y: number, z: number) => { if (y < 0.02) return 1; const i = ((x - X0) / G) | 0, j = ((y - Y0) / G) | 0, k = ((z - Z0) / G) | 0; return i < 0 || k < 0 || i >= NX || j >= NY || k >= NZ ? 0 : grid[(j * NZ + k) * NX + i]; };
    const lit = this.bakes.map((b) => { const c = new Color(b.color); p.set(...b.at); warp(p); return { x: p.x, y: p.y, z: p.z, r: c.r * b.power, g: c.g * b.power, b: c.b * b.power, reach: b.reach ?? 4 }; });
    const base = o.base ?? [0, 0, 0], T = new Vector3(), U = new Vector3(), steps = [0.2, 0.42, 0.75, 1.25];
    out.forEach((t, which) => {
      for (let v = 0; v < t.v; v++) {
        const x = t.P[v * 3], y = t.P[v * 3 + 1], z = t.P[v * 3 + 2]; n.set(t.N[v * 3], t.N[v * 3 + 1], t.N[v * 3 + 2]);
        const sx = x + n.x * G * 1.35, sy = y + n.y * G * 1.35, sz = z + n.z * G * 1.35; let open = 1;
        if (!o.soft) {
          T.set(n.y, n.z, n.x).cross(n).normalize(); U.crossVectors(n, T); let hid = 0;
          for (let d = 0; d < 5; d++) {
            const a = d === 0 ? 0 : 0.95, b = d === 1 ? 1 : d === 2 ? -1 : 0, c = d === 3 ? 1 : d === 4 ? -1 : 0, w = d ? 0.7 : 1, k = d ? 0.62 : 1;
            const dx = n.x * k + (T.x * b + U.x * c) * a * w, dy = n.y * k + (T.y * b + U.y * c) * a * w, dz = n.z * k + (T.z * b + U.z * c) * a * w;
            for (let e = 0; e < 4; e++) if (solid(sx + dx * steps[e], sy + dy * steps[e], sz + dz * steps[e])) { hid += (d ? 0.17 : 0.32) * (1 - e * 0.2); break; }
          }
          open = 1 - hid;
        }
        t.B[v * 4 + 3] = (0.17 + 0.83 * open) * (inside[which][v] ? 0.16 : 1);
        let r = base[0] * open, g = base[1] * open, b = base[2] * open;
        if (inside[which][v]) { r += 0.30 * open; g += 0.165 * open; b += 0.07 * open; }
        for (const l of lit) {
          const lx = l.x - x, ly = l.y - y, lz = l.z - z, d2 = lx * lx + ly * ly + lz * lz; if (d2 > l.reach * l.reach) continue;
          const d = Math.sqrt(d2) + 1e-4, nl = (lx * n.x + ly * n.y + lz * n.z) / d * 0.88 + 0.12; if (nl <= 0) continue;
          let clear = 1; if (!o.soft) for (let e = 0.16; e < d - 0.34; e += 0.15) if (solid(sx + (lx / d) * e, sy + (ly / d) * e, sz + (lz / d) * e)) { clear -= 0.45; if (clear < 0.15) { clear = 0.06; break; } }
          const f = 1 - d / l.reach, e = (nl * f * f * clear) / (d2 + 0.12); r += l.r * e; g += l.g * e; b += l.b * e;
        }
        t.B[v * 4] += r; t.B[v * 4 + 1] += g; t.B[v * 4 + 2] += b;
        // Damp climbs from the paving and leaves a green line in stone.
        if (!o.soft && y < 1.1 && !inside[which][v]) { const k = smooth(1.05, 0.05, y + wave(x * 2, z * 2) * 0.22) * 0.5; t.C[v * 3] *= 1 - k * 0.85; t.C[v * 3 + 1] *= 1 - k * 0.62; t.C[v * 3 + 2] *= 1 - k * 0.8; }
      }
      if (which) for (let i = 0; i < t.P.length; i += 3) for (const a of [t.P, t.N]) { const q = a[i]; a[i] = -a[i + 1]; a[i + 1] = q; }
      if (which) for (let i = 0; i < t.S.length; i += 4) { const q = t.S[i]; t.S[i] = -t.S[i + 1]; t.S[i + 1] = q; }
    });
    this.pieces = [];
    const [up, lie] = out.map((t) => {
      if (!t.v) return null; const g = new BufferGeometry();
      g.setAttribute("position", new BufferAttribute(t.P, 3)); g.setAttribute("normal", new BufferAttribute(t.N, 3)); g.setAttribute("color", new BufferAttribute(t.C, 3)); g.setAttribute("aMat", new BufferAttribute(t.A, 1)); g.setAttribute("aBake", new BufferAttribute(t.B, 4)); g.setAttribute("aSway", new BufferAttribute(t.S, 4));
      g.setIndex(new BufferAttribute(t.v < 65536 ? new Uint16Array(t.I) : t.I, 1)); g.computeBoundingSphere(); return g;
    });
    if (!up) throw new Error("Works: nothing to bake"); return { up, lie };
  }
}

/* ---------- materials ---------- */
export type Uniforms = { time: { value: number }; power: { value: number } };
/** The street's own surface, plus baked shade, baked lamplight and a gentle swing. */
export function aged(u: Uniforms): MeshStandardMaterial {
  const m = toyOwn("#ffffff", { vertex: true }), dress = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    dress.call(m, s, r); s.uniforms.uTime = u.time; s.uniforms.uPower = u.power;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 aBake, aSway; uniform float uTime; varying vec4 vBake;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvBake = aBake; transformed += aSway.xyz * sin(uTime * 1.5 + aSway.w);");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec4 vBake; uniform float uPower;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vBake.rgb * uPower * (1. + .55 * dot(sfN, normalize(vViewPosition + vec3(0., .4, 0.))));")
      .replace("#include <aomap_fragment>", "#include <aomap_fragment>\nreflectedLight.directDiffuse *= vBake.a; reflectedLight.indirectDiffuse *= vBake.a; reflectedLight.directSpecular *= vBake.a; reflectedLight.indirectSpecular *= vBake.a * vBake.a;");
  };
  m.customProgramCacheKey = () => `${key}-aged`; return m;
}

/** Old leaded glass. Every quarry sits at its own angle; behind it is either the real display or a painted, parallax room. */
function glazing(list: PaneSpec[], warp: (p: Vector3) => void, u: Uniforms): Mesh | null {
  if (!list.length) return null;
  const g = new BufferGeometry(), P: number[] = [], N: number[] = [], L: number[] = [], S: number[] = [], K: number[] = [], I: number[] = [], p = new Vector3(), n = new Vector3();
  for (const w of list) {
    const b = P.length / 3; n.set(0, 0, 1).transformDirection(w.at);
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.set((x * w.w) / 2, (y * w.h) / 2, 0).applyMatrix4(w.at); warp(p); P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); L.push((x * w.w) / 2, (y * w.h) / 2); S.push(w.w, w.h, w.mode, w.seed); K.push(w.cell[0], w.cell[1], w.diamond ? 1 : 0, w.round ? 1 : 0); }
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const set = (k: string, a: number[], s: number) => g.setAttribute(k, new BufferAttribute(new Float32Array(a), s));
  set("position", P, 3); set("normal", N, 3); set("aP", L, 2); set("aS", S, 4); set("aK", K, 4); g.setIndex(I);
  const m = new ShaderMaterial({
    uniforms: { uTime: u.time, uPower: u.power }, transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -1,
    vertexShader: `attribute vec2 aP; attribute vec4 aS, aK; varying vec2 vP; varying vec3 vV; varying vec4 vS, vK;
void main(){ vP = aP; vS = aS; vK = aK; vec3 eye = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz - position; vec3 t = normalize(cross(vec3(0., 1., 0.), normal)); vec3 b = cross(normal, t); vV = vec3(dot(eye, t), dot(eye, b), dot(eye, normal)); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform float uTime, uPower; varying vec2 vP; varying vec3 vV; varying vec4 vS, vK;
float h1(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y); }
void main(){ vec2 p = vP, sz = vS.xy; float seed = vS.w; if (vK.w > .5 && length(p / sz) > .5) discard; vec3 v = normalize(vV);
  vec2 g = p / vK.xy + .5 * step(.5, vK.z); if (vK.z > .5) g = vec2(g.x + g.y, g.x - g.y); vec2 id = floor(g), f = fract(g), e2 = min(f, 1. - f) * vK.xy * (vK.z > .5 ? .72 : 1.); float e = min(e2.x, e2.y), px = length(fwidth(p)) * .7;
  vec2 r2 = vec2(h1(id + seed), h1(id + seed + 41.)); vec2 tilt = (r2 - .5) * .17 + (vec2(n2(p * 9. + seed), n2(p * 9. + seed + 7.)) - .5) * .09;
  float lead = (1. - smoothstep(.0055, .0055 + px + .002, e)) * smoothstep(.09, .02, px);
  vec3 nn = normalize(vec3(tilt, 1.)), R = reflect(-v, nn); float F = .05 + .95 * pow(1. - clamp(dot(v, nn), 0., 1.), 5.);
  vec3 sky = mix(vec3(.018,.022,.03), vec3(.20,.26,.36), smoothstep(-.12, .75, R.y)) + vec3(.55,.24,.09) * pow(max(0., 1. - abs(R.y - .06) * 5.), 2.) * smoothstep(.1, .9, abs(R.x));
  float dirt = smoothstep(.10, .0, min(sz.x * .5 - abs(p.x), sz.y * .5 - abs(p.y))) * .5 + n2(p * 5. + seed * 3.) * .10;
  vec3 c = sky * F * 1.25; float a = .05 + dirt * .5;
  if (vS.z > .5) { vec3 d = normalize(vec3(-v.xy - tilt * .16, -max(v.z, .12))); float D = 1.5, W = sz.x * .5 + .7, H = sz.y * .5 + .55; vec3 o = vec3(p, 0.);
    float tz = -D / d.z, tx = ((d.x > 0. ? W : -W) - p.x) / d.x, ty = ((d.y > 0. ? H : -H) - p.y) / d.y, t = min(tz, min(tx, ty)); vec3 h = o + d * t;
    vec3 lp = vec3((h1(vec2(seed, 2.)) - .5) * sz.x * .9, sz.y * .16, -.7); float l2 = dot(h - lp, h - lp); float tone = .62 + .5 * n2(h.xy * 4. + seed); 
    if (tz <= t + .001) { vec2 s = vec2(h.x * 7. + seed * 5., h.y / .42); float shelf = smoothstep(.07, .03, fract(s.y)); float goods = step(h1(vec2(floor(s.x), floor(s.y) + seed)) * .7 + .12, fract(s.y)); tone *= mix(.35 + .4 * h1(vec2(floor(s.x), floor(s.y))), 1., goods) * (1. - shelf * .7); }
    else if (ty < tx) tone *= d.y > 0. ? .55 + .35 * step(.25, fract(h.z * 2.4)) : .35;
    vec3 room = vec3(1., .47, .155) * tone * tone * (.80 / (l2 + .22) + .09);
    vec3 q = o + d * (.7 / -d.z); room += vec3(1., .62, .26) * 5. * exp(-dot(q.xy - lp.xy, q.xy - lp.xy) * 260.) ;
    vec3 k = o + d * (.24 / -d.z); float cloth = smoothstep(.34, .42, abs(k.x) / sz.x + .03 * sin(k.y * 5. + seed)); room *= mix(1., .30 + .20 * sin(k.x * 60.), cloth * step(.35, h1(vec2(seed, 9.))));
    float sill = step(k.y, -sz.y * .5 + .06 + .20 * h1(vec2(floor(k.x * 8.), seed)) * step(.45, h1(vec2(floor(k.x * 8.), seed + 3.))) * smoothstep(.5, .3, abs(fract(k.x * 8.) - .5))); room *= 1. - sill * .8;
    float on = 1.; if (vS.z > 2.5) on = .035; else if (vS.z > 1.5) { float cyc = fract(uTime * .085 + seed * .37); float shut = smoothstep(.80, .87, cyc) * (1. - smoothstep(.90, .985, cyc)); float lid = smoothstep(-.02, .05, sz.y * (.56 - shut * 1.02) - p.y - p.x * p.x * .7) ; on = mix(.06, 1., lid) * (1. - shut * .5); }
    float glass = .55 + .6 * r2.x; vec3 tn = mix(vec3(1.), r2.y > .86 ? vec3(.72, .92, .70) : vec3(1.05, .96, .84), .55);
    c = c * .8 + room * tn * glass * on * uPower * (1. - dirt * .75) * 1.05; a = 1.; }
  c = mix(c, vec3(.010, .011, .013) + sky * .10, lead); a = mix(a, 1., lead); gl_FragColor = vec4(c, a); }`,
  });
  const mesh = new Mesh(g, m); mesh.renderOrder = 2; return mesh;
}

/* ---------- steam ---------- */
export type Puff = { at: V3; go: V3; size: number; seed: number; rate: number; warm: number };
function steam(list: Puff[], u: Uniforms): Mesh | null {
  if (!list.length) return null;
  const g = new InstancedBufferGeometry(), quad = new PlaneGeometry(2, 2), at = new Float32Array(list.length * 4), go = new Float32Array(list.length * 4), w = new Float32Array(list.length * 2);
  g.index = quad.index; g.setAttribute("position", quad.attributes.position);
  list.forEach((s, i) => { at.set([...s.at, s.size], i * 4); go.set([...s.go, s.seed], i * 4); w.set([s.rate, s.warm], i * 2); });
  g.setAttribute("aAt", new InstancedBufferAttribute(at, 4)); g.setAttribute("aGo", new InstancedBufferAttribute(go, 4)); g.setAttribute("aW", new InstancedBufferAttribute(w, 2)); g.instanceCount = list.length; g.boundingSphere = new Sphere(new Vector3(0, 4, -3), 9);
  const m = new ShaderMaterial({ uniforms: { uTime: u.time }, transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 aAt, aGo; attribute vec2 aW; uniform float uTime; varying vec2 vQ; varying vec4 vC;
void main(){ float breath = .5 + .5 * sin(uTime * .55), l = fract(uTime * aW.x + aGo.w); vec3 p = aAt.xyz + aGo.xyz * l + vec3(sin(l * 4. + aGo.w * 20.), 0., cos(l * 3. + aGo.w * 11.)) * .22 * l; float s = aAt.w * (.25 + 1.1 * sqrt(l));
  vQ = position.xy; vC = vec4(aGo.w * 31., aW.y * (1. - smoothstep(0., .4, l)), smoothstep(0., .1, l) * pow(1. - l, 1.6) * (.55 + .45 * breath), l); vec4 mv = modelViewMatrix * vec4(p, 1.); mv.xy += position.xy * s; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vQ; varying vec4 vC; float h1(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y); }
void main(){ vec2 q = vQ * 1.6 + vC.x; float n = n2(q) * .6 + n2(q * 2.3 + 5.) * .4, d = length(vQ); float a = smoothstep(1., .1, d + (n - .5) * .9) * vC.z * .30 * smoothstep(1., .8, d); vec3 c = mix(vec3(.10, .125, .16), vec3(.62, .34, .15), vC.y) * (.7 + n * .6); gl_FragColor = vec4(c * a, a); }` });
  const mesh = new Mesh(g, m); mesh.renderOrder = 5; return mesh;
}

/* ---------- gilded lettering ---------- */
export type Line = { text: string; /** Height of the capitals in metres. */ size: number; at: Matrix4; w: number; both?: number };
/** Carved and gilded: real letterforms with their own relief, worn leaf and a soot outline. One texture, `fixed` and `swing` planes. */
export function lettering(q: Quality, fixed: Line[], swing: Line[]) {
  const all = [...fixed, ...swing], W = q ? 1024 : 512, row = W / 8, H = 2 ** Math.ceil(Math.log2(row * all.length)), canvas = document.createElement("canvas"), x = canvas.getContext("2d", { willReadFrequently: true });
  canvas.width = W; canvas.height = H; if (!x) throw new Error("no canvas");
  x.textAlign = "center"; x.textBaseline = "alphabetic"; x.lineJoin = "round";
  all.forEach((l, i) => {
    const big = 100; x.font = `700 ${big}px "Palatino Linotype", Palatino, "Book Antiqua", "URW Palladio L", "Noto Serif", Georgia, serif`;
    const chars = [...l.text], wide = chars.map((c) => x.measureText(c).width + big * 0.075), total = wide.reduce((a, b) => a + b, 0) || 1, kx = (W * Math.min(1, (0.095 * l.w) / l.size) * 0.965) / total, fr = Math.min(1, (0.095 * l.w) / l.size), cap = (l.size / l.w) * W * fr, ky = cap / (big * 0.7); let at = (W * fr) / 2 - (total * kx) / 2;
    chars.forEach((c, j) => { x.save(); x.translate(at + (wide[j] * kx) / 2, row * (i + 0.5) + cap / 2); x.scale(kx, Math.min(ky, (row * 0.8) / (big * 0.7))); x.fillStyle = x.strokeStyle = "#fff"; x.lineWidth = 3; x.fillText(c, 0, 0); x.strokeText(c, 0, 0); x.restore(); at += wide[j] * kx; });
  });
  const img = x.getImageData(0, 0, W, H), D = img.data, A = new Float32Array(W * H); for (let i = 0; i < A.length; i++) A[i] = D[i * 4 + 3] / 255;
  const blur = (src: Float32Array, r: number) => { let a = src; for (const [dx, dy] of [[1, 0], [0, 1]]) { const o = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let X = 0; X < W; X++) { let s = 0; for (let k = -r; k <= r; k++) s += a[Math.min(H - 1, Math.max(0, y + dy * k)) * W + Math.min(W - 1, Math.max(0, X + dx * k))]; o[y * W + X] = s / (2 * r + 1); } a = o; } return a; };
  const soft = blur(A, q ? 4 : 2), wide = blur(soft, q ? 5 : 3), normal = document.createElement("canvas"); normal.width = W; normal.height = H; const nx = normal.getContext("2d"), nd = x.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let X = 0; X < W; X++) {
    const i = y * W + X, a = A[i], dx = soft[y * W + Math.min(W - 1, X + 1)] - soft[y * W + Math.max(0, X - 1)], dy = soft[Math.min(H - 1, y + 1) * W + X] - soft[Math.max(0, y - 1) * W + X], worn = 0.80 + 0.20 * wave(X * 0.05, y * 0.09) - (Math.sin(X * 12.9898 + y * 78.233) * 43758.5453 % 1) * 0.08, edge = 0.62 + 0.38 * smooth(0.45, 0.95, soft[i]), shade = Math.max(0, Math.min(1, wide[i] * 2.4 - 0.12));
    D[i * 4] = 232 * worn * edge * a + 8 * (1 - a); D[i * 4 + 1] = 188 * worn * edge * a + 7 * (1 - a); D[i * 4 + 2] = 118 * worn * edge * a + 6 * (1 - a); D[i * 4 + 3] = 255 * Math.max(a, shade * 0.8);
    nd.data[i * 4] = 128 - Math.max(-1, Math.min(1, dx * 3.4)) * 120; nd.data[i * 4 + 1] = 128 + Math.max(-1, Math.min(1, dy * 3.4)) * 120; nd.data[i * 4 + 2] = 200; nd.data[i * 4 + 3] = 255;
  }
  x.putImageData(img, 0, 0); nx?.putImageData(nd, 0, 0);
  const map = new CanvasTexture(canvas), bump = new CanvasTexture(normal); map.colorSpace = SRGBColorSpace; map.anisotropy = bump.anisotropy = q === 2 ? 8 : 4;
  const mat = toyOwn("#ffffff", { mat: "glaze", rough: 0.42, metal: 0.55, relief: 0.4, transparent: true, wetness: 0, paint: 0.25 });
  mat.map = map; mat.normalMap = bump; mat.emissiveMap = map; mat.emissive.set("#ffd08a"); mat.emissiveIntensity = 0.5; mat.depthWrite = false; mat.polygonOffset = true; mat.polygonOffsetFactor = -3; mat.envMapIntensity = 1.6;
  const sheet = (lines: Line[], from: number, warp: (p: Vector3) => void) => {
    const g = new BufferGeometry(), P: number[] = [], N: number[] = [], T: number[] = [], I: number[] = [], p = new Vector3(), n = new Vector3();
    lines.forEach((l, k) => { const i = from + k, fr = Math.min(1, (0.095 * l.w) / l.size), hh = ((row / (W * fr)) * l.w) / 2; for (const s of l.both === undefined ? [1] : [1, -1]) { const b = P.length / 3, m = s > 0 ? l.at : l.at.clone().multiply(M(0, 0, -(l.both ?? 0), 0, Math.PI, 0)); n.set(0, 0, 1).transformDirection(m); const cols = 6; for (let c = 0; c <= cols; c++) for (const y of [-1, 1]) { p.set((c / cols - 0.5) * l.w, y * hh, 0).applyMatrix4(m); warp(p); P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); T.push((c / cols) * fr, 1 - (row * (i + 0.5 - y * 0.5)) / H); } for (let c = 0; c < cols; c++) { const a = b + c * 2; I.push(a, a + 2, a + 3, a, a + 3, a + 1); } } });
    g.setAttribute("position", new BufferAttribute(new Float32Array(P), 3)); g.setAttribute("normal", new BufferAttribute(new Float32Array(N), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array(T), 2)); g.setIndex(I); const mesh = new Mesh(g, mat); mesh.renderOrder = 1; return mesh;
  };
  return { mat, sheet, dispose() { map.dispose(); bump.dispose(); mat.dispose(); } };
}

/* ---------- assembly ---------- */
class Spring { v = 0; goal = 0; x = 0; constructor(private stiff: number, private damp: number) {} step(dt: number) { this.v += ((this.goal - this.x) * this.stiff - this.v * this.damp) * dt; this.x += this.v * dt; return this.x; } }
export type ShopPlan = {
  works: Works; warp: (p: Vector3) => void; focus: Building["focus"]; letters: Line[]; puffs?: Puff[];
  /** The hanging sign: its hook, the board's pieces and its lettering, all relative to the hook. */ sign: { at: V3; yaw: number; build: (w: Works) => void; letters: Line[] };
  movers?: { at: V3; build: (w: Works) => void; tick: (g: Group, t: number) => void; base?: V3 }[];
};
export function raise(id: ShopId, s: ShopPlan): Building {
  const q = s.works.q, u: Uniforms = { time: { value: 0 }, power: { value: 1 } }, object = new Group(), mat = aged(u), geos: BufferGeometry[] = [], p = new Vector3();
  const add = (w: Works, to: Group, o: Parameters<Works["bake"]>[0]) => { const { up, lie } = w.bake(o); for (const [g, turn] of [[up, 0], [lie, -Math.PI / 2]] as const) if (g) { const m = new Mesh(g, mat); m.rotation.z = turn; m.receiveShadow = true; to.add(m); geos.push(g); } };
  const { panes, torches } = s.works; add(s.works, object, { warp: s.warp });
  const glass = glazing(panes, s.warp, u), mist = steam(s.puffs ?? [], u), letters = lettering(q, s.letters, s.sign.letters);
  for (const m of [glass, mist]) if (m) { object.add(m); geos.push(m.geometry); }
  const still = () => {}, fascia = letters.sheet(s.letters, 0, s.warp); object.add(fascia); geos.push(fascia.geometry);
  const hang = new Group(), board = new Works(q, 77); s.sign.build(board); add(board, hang, { soft: true, base: [0.24, 0.12, 0.045] });
  const words = letters.sheet(s.sign.letters, s.letters.length, still); hang.add(words); geos.push(words.geometry);
  p.set(...s.sign.at); s.warp(p); hang.position.copy(p); hang.rotation.order = "YXZ"; hang.rotation.y = s.sign.yaw; object.add(hang);
  const movers = (s.movers ?? []).map((v, i) => { const g = new Group(), w = new Works(q, 90 + i); v.build(w); add(w, g, { soft: true, base: v.base ?? [0.5, 0.25, 0.08] }); p.set(...v.at); s.warp(p); g.position.copy(p); object.add(g); return { g, tick: v.tick }; });
  const d = doorstep(PLACE_BY_ID[id]), cos = Math.cos(d.yaw), sin = Math.sin(d.yaw), mine = torches.map((l) => { p.set(...l.at); s.warp(p); return { x: d.x + p.x * cos + p.z * sin, y: p.y, z: d.z - p.x * sin + p.z * cos, color: "#ffb06a", power: l.power }; });
  lamps.push(...mine);
  const swing = new Spring(26, 1.5), lit = new Spring(30, 11);
  return {
    object, focus: s.focus,
    hover(on) { if ((lit.goal === 1) === on) return; lit.goal = on ? 1 : 0; swing.v += on ? 0.62 : -0.3; },
    update(dt, t) {
      const l = lit.step(dt); u.time.value = t; u.power.value = 1 + l * 0.45 + Math.sin(t * 6.1) * 0.018 + Math.sin(t * 2.3) * 0.025; letters.mat.emissiveIntensity = 0.5 + l * 0.3;
      hang.rotation.x = swing.step(dt) + Math.sin(t * 0.9) * 0.022 + Math.sin(t * 1.37 + 1) * 0.012; for (const m of movers) m.tick(m.g, t);
    },
    dispose() {
      for (const g of geos) g.dispose(); mat.dispose(); letters.dispose(); for (const m of [glass, mist]) (m?.material as ShaderMaterial | undefined)?.dispose();
      for (const l of mine) { const i = lamps.indexOf(l); if (i >= 0) lamps.splice(i, 1); } object.removeFromParent();
    },
  };
}
