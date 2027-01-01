/**
 * The terraces. A small mason's kit writes stone, joined oak, slate and iron straight into a few
 * buffers per stretch of lane; every house is then put together the way one is built: footings,
 * quoins, openings with real depth, jetties on brackets, pegged frames, coursed roofs, stacks.
 */
import {
  BufferAttribute, BufferGeometry, Color, CylinderGeometry, Group, LatheGeometry, Matrix4, Mesh, Quaternion, ShaderMaterial, SphereGeometry, TorusGeometry, Vector2, Vector3,
  type ColorRepresentation, type Material, type Object3D,
} from "three";
import { rng } from "@/lib/look";
import type { Actor, Quality } from "../contracts";
import { beside, streetAt } from "../path";
import { lamps, matIndex, type Lamp, type Mat } from "../surface";
import { plainer } from "./afar";
import { toy } from "../toy";
import { M, NOISE, OUT, sheet, sweep, time, tube, type Glow, type V3 } from "./kit";

export type Chimney = { x: number; y: number; z: number; hue: number };
/** What the terraces tell three/world/dressing.ts: doors and windows to keep clear, where a sign can hang or a weathervane stand, and the light that spills from shop windows. */
export type Mark = { x: number; z: number; door: boolean };
export type Hook = { kind: "sign" | "ridge"; /** +z leaves the wall. */ at: Matrix4 };
export const fronts: { marks: Mark[]; hooks: Hook[]; spill: Lamp[] } = { marks: [], hooks: [], spill: [] };
export type Rand = () => number;
type Grain = "x" | "y" | "z";
/** What stands behind a pane: a room, a shop's bright back wall, a naked flame, or the far end of an alley. */
const ROOM = 0, SHOP = 1, FLAME = 2, ALLEY = 3;
type Pane = { p: Vector3[]; w: number; h: number; seed: number; lit: number; kind: number };

export const pick = <T,>(r: Rand, a: readonly T[]) => a[Math.floor(r() * a.length) % a.length];
export const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Turned shapes; a profile may be listed from either end. */
export const lathe = (pts: [number, number][], seg: number) => new LatheGeometry((pts[0][1] > pts[pts.length - 1][1] ? [...pts].reverse() : pts).map(([x, y]) => new Vector2(x, y)), seg);

/** A growing pile of vertices: 28 bytes each, indexed. */
export class Sink {
  n = 0; ni = 0;
  pos = new Float32Array(3 * 1024); nor = new Int8Array(4 * 1024); col = new Uint16Array(4 * 1024); mat = new Uint8Array(4 * 1024); idx = new Uint32Array(3 * 1024);
  constructor(readonly grain: Grain = "y") {}
  room(v: number, i: number) {
    if ((this.n + v) * 3 > this.pos.length) {
      const k = Math.max(this.n * 2, this.n + v + 1024);
      const grow = <T extends Float32Array | Int8Array | Uint16Array | Uint8Array>(old: T, next: T) => { next.set(old); return next; };
      this.pos = grow(this.pos, new Float32Array(k * 3)); this.nor = grow(this.nor, new Int8Array(k * 4)); this.col = grow(this.col, new Uint16Array(k * 4)); this.mat = grow(this.mat, new Uint8Array(k * 4));
    }
    if (this.ni + i > this.idx.length) { const next = new Uint32Array(Math.max(this.ni * 2, this.ni + i + 1024)); next.set(this.idx); this.idx = next; }
  }
  /** World space in; stored so that timber grain (local y) runs along this pile's axis. */
  vert(p: Vector3, n: Vector3, c: Color, k: number, mat: number, glow = 0) {
    const i = this.n++, g = this.grain;
    const [px, py, pz, nx, ny, nz] = g === "y" ? [p.x, p.y, p.z, n.x, n.y, n.z] : g === "z" ? [p.x, p.z, -p.y, n.x, n.z, -n.y] : [-p.y, p.x, p.z, -n.y, n.x, n.z];
    this.pos[i * 3] = px; this.pos[i * 3 + 1] = py; this.pos[i * 3 + 2] = pz;
    this.nor[i * 4] = nx * 127; this.nor[i * 4 + 1] = ny * 127; this.nor[i * 4 + 2] = nz * 127;
    const q = 65535; this.col[i * 4] = Math.min(1, c.r * k) * q; this.col[i * 4 + 1] = Math.min(1, c.g * k) * q; this.col[i * 4 + 2] = Math.min(1, c.b * (k * 0.9 + 0.1 * Math.min(k, 1))) * q; this.col[i * 4 + 3] = (1 - glow) * q;
    this.mat[i * 4] = mat;
    return i;
  }
  tri(a: number, b: number, c: number) { this.idx[this.ni++] = a; this.idx[this.ni++] = b; this.idx[this.ni++] = c; }
  geometry(): BufferGeometry | null {
    if (!this.ni) return null;
    const g = new BufferGeometry(), n = this.n;
    g.setAttribute("position", new BufferAttribute(this.pos.slice(0, n * 3), 3)); g.setAttribute("normal", new BufferAttribute(this.nor.slice(0, n * 4), 4, true));
    g.setAttribute("color", new BufferAttribute(this.col.slice(0, n * 4), 4, true));
    // The shader wants one number; four bytes keep the buffer aligned.
    g.setAttribute("aMat", new BufferAttribute(this.mat.slice(0, n * 4), 4));
    g.setIndex(new BufferAttribute(this.idx.slice(0, this.ni), 1)); g.computeBoundingSphere();
    return g;
  }
}
export type Pile = { x: Sink; y: Sink; z: Sink; far: Sink };
export const pile = (): Pile => ({ x: new Sink("x"), y: new Sink("y"), z: new Sink("z"), far: new Sink("y") });

type BarOpts = { /** size of the worn edge */ bev?: number; /** pieces along the length, so it can sag */ seg?: number; k?: number };
const va = Array.from({ length: 40 }, () => new Vector3()), nn = new Vector3(), e1 = new Vector3(), e2 = new Vector3(), inn = new Vector3(), mm = new Matrix4(), tint = new Color(), axis = new Vector3(), rot = new Quaternion();

/** Cuts and lays every piece. Positions are local to `at`; `warp` settles the building before that. */
export class Mason {
  at = new Matrix4(); out: Pile = pile(); panes: Pane[] = []; glows: Glow[] = []; /** Doors and shop windows, to keep clear. */ marks: Mark[] = [];
  mark(x: number, door: boolean) { const v = this.place(new Vector3(x, 0, 0)); this.marks.push({ x: v.x, z: v.z, door }); }
  warp: (v: Vector3) => void = () => {};
  /** Baked darkness at a point, before settling. */
  shade: (v: Vector3) => number = () => 1;
  /** 0 always, 1 near copy only, 2 far copy only. */
  mode: 0 | 1 | 2 = 0;
  /** Pieces stand against a wall, so nobody sees their backs. */
  backed = false;
  /** Light given off by what is laid next, 0 to 1. Only the dressing's own material shows it. */
  glow = 0;
  /** Everything near goes into one pile, and the byte that names the material also says which way the grain runs (times 16). Needs a shader that reads it. */
  single = false; private way = 0;
  /** Bars thinner than this are left out of the far copy. */
  least: number;
  private into(grain: Grain) { this.way = this.single ? { y: 0, z: 16, x: 32 }[grain] : 0; return this.single ? this.out.y : this.out[grain]; }
  private away() { this.way = 0; return this.out.far; }
  /** Chance for the trimmings, kept apart so they never change the houses. */
  t: Rand;
  constructor(readonly q: Quality, readonly r: Rand) { this.t = r; this.least = [0.15, 0.125, 0.08][q]; }
  /** Where something can be fixed to the front. */
  hook(kind: Hook["kind"], p: V3) { fronts.hooks.push({ kind, at: this.at.clone().setPosition(this.place(new Vector3(...p))) }); }
  fine(fn: () => void) { const was = this.mode; if (was === 2) return; this.mode = 1; fn(); this.mode = was; }
  place(v: Vector3) { this.warp(v); return v.applyMatrix4(this.at); }

  private face(to: Sink, pts: Vector3[], n: number, ks: number[], inside: Vector3, mat: number) {
    // Newell's normal copes with bent quads.
    nn.set(0, 0, 0);
    for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; nn.x += (a.y - b.y) * (a.z + b.z); nn.y += (a.z - b.z) * (a.x + b.x); nn.z += (a.x - b.x) * (a.y + b.y); }
    nn.normalize(); const flip = nn.dot(e1.copy(pts[0]).sub(inside)) < 0; if (flip) nn.negate();
    const rain = nn.y > 0.55 ? 1 - 0.42 * Math.min(1, (nn.y - 0.55) * 3) : 1;
    to.room(n, (n - 2) * 3); const base = to.n;
    for (let i = 0; i < n; i++) to.vert(pts[i], nn, tint, ks[i] * rain, mat + this.way, this.glow);
    for (let i = 1; i < n - 1; i++) if (flip) to.tri(base, base + i + 1, base + i); else to.tri(base, base + i, base + i + 1);
  }
  /** A flat convex piece. `from` is any point behind it. */
  poly(pts: V3[], color: ColorRepresentation, mat: Mat, from: V3, k = 1, grain: Grain = "y") {
    tint.set(color); const n = pts.length, ks: number[] = [], id = matIndex(mat);
    for (let i = 0; i < n; i++) { va[i].set(...pts[i]); ks.push(this.shade(va[i]) * k); this.place(va[i]); }
    const inside = this.place(new Vector3(...from));
    if (this.mode !== 2) this.face(this.into(grain), va, n, ks, inside, id);
    if (this.mode !== 1) this.face(this.away(), va, n, ks, inside, id);
  }
  /** A squared length of timber, stone or iron, with worn edges near the eye. */
  bar(m: Matrix4 | V3, size: V3, color: ColorRepresentation, mat: Mat, o: BarOpts = {}) {
    const at = m instanceof Matrix4 ? m : mm.makeTranslation(m[0], m[1], m[2]), a = size[0] >= size[1] && size[0] >= size[2] ? 0 : size[1] >= size[2] ? 1 : 2, u = (a + 1) % 3, v = (a + 2) % 3;
    const seg = o.seg ?? 1, tone = (o.k ?? 1) * (0.86 + this.r() * 0.28);
    tint.set(color); const id = matIndex(mat), mid = size[0] + size[1] + size[2] - size[a] - Math.min(size[0], size[1], size[2]), hu = size[u] / 2, hv = size[v] / 2, ha = size[a] / 2;
    let grain: Grain = "y";
    if (mat === "timber") { axis.set(a === 0 ? 1 : 0, a === 1 ? 1 : 0, a === 2 ? 1 : 0).transformDirection(at).transformDirection(this.at); const x = Math.abs(axis.x), y = Math.abs(axis.y), z = Math.abs(axis.z); grain = y > x && y > z ? "y" : z > x ? "z" : "x"; }
    const e = at.elements, back = [e[2], e[6], e[10]], hide = (p: number[], q: number[]) => { const nu = q[1] - p[1], nv = p[0] - q[0], l = Math.hypot(nu, nv), out = (p[0] + q[0]) * nu + (p[1] + q[1]) * nv < 0 ? -1 : 1; return ((nu * back[u] + nv * back[v]) * out) / l < -0.93; };
    const run = (to: Sink, bev: number, n: number, caps: boolean) => {
      const b = Math.min(bev, hu * 0.6, hv * 0.6), prof = b > 0 ? [[hu - b, hv], [hu, hv - b], [hu, b - hv], [hu - b, -hv], [b - hu, -hv], [-hu, b - hv], [-hu, hv - b], [b - hu, hv]] : [[hu, hv], [hu, -hv], [-hu, -hv], [-hu, hv]], c = prof.length;
      const ring = (t: number, off: number, ks: number[]) => { for (let i = 0; i < c; i++) { const w = va[off + i]; w.setComponent(a, -ha + 2 * ha * t); w.setComponent(u, prof[i][0]); w.setComponent(v, prof[i][1]); w.applyMatrix4(at); ks[off + i] = this.shade(w) * tone; this.place(w); } };
      const ks: number[] = []; let inside: Vector3;
      for (let s = 0; s < n; s++) {
        ring(s / n, 0, ks); ring((s + 1) / n, c, ks);
        inside = inn.set(0, 0, 0); for (let i = 0; i < c * 2; i++) inside.add(va[i]); inside.divideScalar(c * 2);
        for (let i = 0; i < c; i++) { const j = (i + 1) % c; if (this.backed && hide(prof[i], prof[j])) continue; this.face(to, [va[i], va[j], va[c + j], va[c + i]], 4, [ks[i], ks[j], ks[c + j], ks[c + i]], inside, id); }
        if (caps && s === 0) this.face(to, va.slice(0, c), c, ks.slice(0, c), inside, id);
        if (caps && s === n - 1) this.face(to, va.slice(c, c * 2), c, ks.slice(c, c * 2), inside, id);
      }
    };
    if (this.mode !== 2) run(this.into(grain), this.q === 2 || (this.q === 1 && mid > 0.115) ? (o.bev ?? 0) : 0, seg, true);
    // What is too thin to see from far off is left out of the far copy.
    if (this.mode !== 1 && mid > this.least) run(this.away(), 0, Math.min(seg, 2), size[a] < mid * 3);
  }
  /** A bar from one point to another. */
  strut(a: V3, b: V3, w: number, d: number, color: ColorRepresentation, mat: Mat, o: BarOpts = {}) {
    e1.set(...a); e2.set(...b); const l = e1.distanceTo(e2), dir = e2.clone().sub(e1).normalize();
    rot.setFromUnitVectors(axis.set(0, 1, 0), dir);
    this.bar(new Matrix4().compose(e1.clone().add(e2).multiplyScalar(0.5), rot.clone(), new Vector3(1, 1, 1)), [w, l, d], color, mat, o);
  }
  /** Any round or odd shape. The geometry is consumed. */
  geo(g: BufferGeometry, color: ColorRepresentation, mat: Mat, m: Matrix4 = new Matrix4(), k = 1, grain: Grain = "y") {
    const pos = g.attributes.position, nor = g.attributes.normal, full = this.at.clone().multiply(m), id = matIndex(mat), tone = k * (0.9 + this.r() * 0.2);
    tint.set(color);
    const run = (to: Sink) => {
      const n = pos.count, ix = g.index, ni = ix ? ix.count : n; to.room(n, ni); const base = to.n;
      for (let i = 0; i < n; i++) { const v = va[0].fromBufferAttribute(pos, i).applyMatrix4(m), s = this.shade(v) * tone; this.place(v); nn.fromBufferAttribute(nor, i).transformDirection(full); to.vert(v, nn, tint, s, id + this.way, this.glow); }
      for (let i = 0; i < ni; i++) to.idx[to.ni++] = base + (ix ? ix.getX(i) : i);
    };
    if (this.mode !== 2) run(this.into(grain));
    g.computeBoundingSphere(); if (this.mode !== 1 && (g.boundingSphere?.radius ?? 1) * Math.hypot(m.elements[0], m.elements[1], m.elements[2]) > (this.q === 2 ? 0.1 : 0.2)) run(this.away());
    g.dispose();
  }
  /** Glass, centred on x, y and facing +z in the frame `m`. */
  pane(m: Matrix4, w: number, h: number, lit: number, kind = ROOM) {
    this.panes.push({ p: ([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]] as const).map(([x, y]) => this.place(new Vector3(x, y, 0).applyMatrix4(m))), w, h, seed: this.r(), lit, kind });
  }
}

export const OAK = ["#483528", "#3b2d23", "#2e251e", "#4e3b2c"], WASH = ["#a59a82", "#93876f", "#8b8069", "#9c8a6c", "#7f7a6b"], STONE = ["#6f6a60", "#8a8271", "#78715f", "#646260"], LEAD = "#3a4048", IRON = "#26282b", BRASS = "#a87b3c", BRICK = ["#5e443a", "#523d35", "#65493d"], SLATE = ["#3a4048", "#434850", "#33383f", "#474a4c", "#3d4644"];

type Hole = { x: number; y: number; w: number; h: number; /** rise of an arched head */ arch?: number };
/** A wall facing +z with openings that have depth. */
function wall(b: Mason, x0: number, x1: number, y0: number, y1: number, z: number, holes: Hole[], color: string, mat: Mat, deep = 0.22) {
  const cut = (lo: number, hi: number, more: number[]) => [...new Set([lo, hi, ...more].filter((v) => v >= lo && v <= hi).map((v) => Math.round(v * 1000) / 1000))].sort((p, q) => p - q);
  const xs = cut(x0, x1, [(x0 + x1) / 2, ...holes.flatMap((o) => [o.x - o.w / 2, o.x + o.w / 2])]), ys = cut(y0, y1, [y0 + 0.5, y1 - 0.5, ...holes.flatMap((o) => [o.y, o.y + o.h])]);
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
    const cx = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2;
    if (holes.some((o) => Math.abs(cx - o.x) < o.w / 2 && cy > o.y && cy < o.y + o.h)) continue;
    b.poly([[xs[i], ys[j], z], [xs[i + 1], ys[j], z], [xs[i + 1], ys[j + 1], z], [xs[i], ys[j + 1], z]], color, mat, [cx, cy, z - 1]);
  }
  for (const o of holes) {
    const l = o.x - o.w / 2, r = o.x + o.w / 2, t = o.y + o.h, s = t - (o.arch ?? 0), zz = z - deep, mid: V3 = [o.x, o.y + o.h / 2, z - deep / 2], k = 0.62;
    const back = (p: V3): V3 => [p[0] + (p[0] - mid[0]), p[1] + (p[1] - mid[1]), p[2]];
    b.poly([[l, o.y, z], [l, o.y, zz], [l, s, zz], [l, s, z]], color, mat, back([l, mid[1], mid[2]]), k); b.poly([[r, o.y, z], [r, o.y, zz], [r, s, zz], [r, s, z]], color, mat, back([r, mid[1], mid[2]]), k);
    b.poly([[l, o.y, z], [r, o.y, z], [r, o.y, zz], [l, o.y, zz]], color, mat, back([o.x, o.y, mid[2]]), 0.9);
    if (!o.arch) { b.poly([[l, t, z], [r, t, z], [r, t, zz], [l, t, zz]], color, mat, back([o.x, t, mid[2]]), 0.35); continue; }
    const n = 8, at = (i: number): [number, number] => { const a = Math.PI * (1 - i / n); return [o.x + Math.cos(a) * o.w / 2, s + Math.sin(a) * o.arch!]; };
    for (let i = 0; i < n; i++) { const [ax, ay] = at(i), [cx, cy] = at(i + 1); b.poly([[ax, ay, z], [cx, cy, z], [cx, t, z], [ax, t, z]], color, mat, [ax, ay, z - 1]); b.poly([[ax, ay, z], [cx, cy, z], [cx, cy, zz], [ax, ay, zz]], color, mat, [ax * 2 - o.x, ay + 1, z - deep / 2], 0.5); }
  }
}
/** Wedge stones round an arched head. */
function voussoirs(b: Mason, o: Hole, z: number, color: string, wide = 0.3) {
  const n = o.w > 2 ? 15 : o.w > 1.4 ? 13 : 9, s = o.y + o.h - o.arch!, w = o.w / 2, steps = 90, len = [0];
  const on = (a: number, out: number): [number, number] => { const nx = Math.cos(a) / w, ny = Math.sin(a) / o.arch!, m = Math.hypot(nx, ny); return [o.x + Math.cos(a) * w + (nx / m) * out, s + Math.sin(a) * o.arch! + (ny / m) * out]; };
  for (let i = 1; i <= steps; i++) { const [px, py] = on((Math.PI * (i - 1)) / steps, 0), [qx, qy] = on((Math.PI * i) / steps, 0); len.push(len[i - 1] + Math.hypot(qx - px, qy - py)); }
  const ang = (u: number) => { const t = u * len[steps]; let i = 1; while (i < steps && len[i] < t) i++; return (Math.PI * (i - (len[i] - t) / (len[i] - len[i - 1]))) / steps; };
  for (let i = 0; i < n; i++) {
    const key = i === (n - 1) / 2, a = ang((i + 0.05) / n), c = ang((i + 0.95) / n), reach = wide * (key ? 1.3 : 0.9 + b.r() * 0.16), f = z + (key ? 0.1 : 0.05 + b.r() * 0.02), g = z - 0.03, tone = 0.84 + b.r() * 0.3, e = 0.016;
    const A = on(a, 0), B = on(c, 0), C = on(c, reach), D = on(a, reach), mid: V3 = [(A[0] + C[0]) / 2, (A[1] + C[1]) / 2, g - 0.4], to = (p: [number, number]): V3 => [p[0] + (mid[0] - p[0]) * e * 6, p[1] + (mid[1] - p[1]) * e * 6, f], back = (p: [number, number]): V3 => [p[0], p[1], g];
    b.poly([to(A), to(B), to(C), to(D)], color, "rock", mid, tone);
    for (const [p, q] of [[A, B], [B, C], [C, D], [D, A]] as const) b.poly([back(p), back(q), to(q), to(p)], color, "rock", mid, tone * 0.8);
  }
}
/** A timber casement set back in its opening: frame, mullions, transom, leaded glass. */
function casement(b: Mason, o: Hole, z: number, oak: string, lit: number, lights = 2) {
  const f = 0.075, bv = { bev: 0.014 }, t = o.y + o.h, zz = z - 0.1;
  b.pane(M(o.x, o.y + o.h / 2, zz - 0.04), o.w, o.h, lit);
  for (const s of [-1, 1]) b.bar([o.x + s * (o.w / 2 - f / 2), o.y + o.h / 2, zz], [f, o.h, 0.1], oak, "timber", bv);
  b.bar([o.x, t - f / 2, zz], [o.w, f, 0.1], oak, "timber", bv); b.bar([o.x, o.y + f / 2, zz], [o.w, f, 0.11], oak, "timber", bv);
  for (let i = 1; i < lights; i++) b.bar([o.x - o.w / 2 + (o.w * i) / lights, o.y + o.h / 2, zz], [0.065, o.h, 0.09], oak, "timber", bv);
  if (o.h > 1.05) b.bar([o.x, t - o.h * 0.3, zz], [o.w, 0.06, 0.085], oak, "timber", bv);
}
function shutters(b: Mason, o: Hole, z: number, color: string) {
  const w = Math.min(0.46, o.w / 2);
  for (const s of [-1, 1]) {
    const m = M(o.x + s * (o.w / 2 + 0.03), o.y + o.h / 2, z + 0.03, 0, -s * (0.1 + b.r() * 0.35), (b.r() - 0.5) * 0.04);
    for (let i = 0; i < 3; i++) b.bar(m.clone().multiply(M(s * (w / 6 + (i * w) / 3), 0, 0.02)), [w / 3 - 0.012, o.h * (0.98 + b.r() * 0.03), 0.032], color, "timber", { bev: 0.008 });
    b.fine(() => { for (const y of [-0.32, 0.32]) { b.bar(m.clone().multiply(M(s * w * 0.46, o.h * y, 0.045)), [w * 0.9, 0.045, 0.012], IRON, "iron"); } });
  }
}
function door(b: Mason, x: number, y: number, z: number, w: number, h: number, color: string, stone: string, arch: number, lit: number) {
  b.mark(x, true);
  const n = 5, zz = z - 0.2;
  for (let i = 0; i < n; i++) { const px = x - w / 2 + (w * (i + 0.5)) / n, top = h - (arch ? arch * (1 - Math.sqrt(Math.max(0, 1 - ((px - x) / (w / 2)) ** 2 * 0.8))) : 0); b.bar([px, y + top / 2, zz], [w / n - 0.012, top, 0.06], color, "timber", { bev: 0.01 }); }
  b.poly([[x - w / 2, y, zz - 0.04], [x + w / 2, y, zz - 0.04], [x + w / 2, y + h + 0.12, zz - 0.04], [x - w / 2, y + h + 0.12, zz - 0.04]], "#0c0a09", "plain", [x, y, zz - 1]);
  if (lit) { b.pane(M(x, y + h * 0.7, zz + 0.036), 0.26, 0.3, lit); b.fine(() => { for (const s of [-1, 0, 1]) b.bar([x + s * 0.075, y + h * 0.7, zz + 0.05], [0.016, 0.34, 0.016], IRON, "iron"); for (const s of [-1, 1]) b.bar([x, y + h * 0.7 + s * 0.17, zz + 0.045], [0.34, 0.05, 0.03], color, "timber"); }); }
  b.fine(() => {
    for (const yy of [0.18, h * 0.5, h * 0.83]) { b.bar([x - w * 0.08, y + yy, zz + 0.04], [w * 0.8, 0.055, 0.014], IRON, "iron", { bev: 0.004 }); b.bar(M(x + w * 0.34, y + yy, zz + 0.04, 0, 0, Math.PI / 4), [0.09, 0.09, 0.014], IRON, "iron"); for (let i = 0; i < 5; i++) b.bar([x - w * 0.42 + i * w * 0.17, y + yy, zz + 0.052], [0.026, 0.026, 0.018], "#33363a", "iron"); }
    b.geo(new SphereGeometry(0.034, 7, 5), BRASS, "brass", M(x, y + h * 0.56, zz + 0.05)); b.geo(new TorusGeometry(0.062, 0.012, 5, 12), BRASS, "brass", M(x, y + h * 0.56 - 0.055, zz + 0.07, -0.2)); b.bar([x, y + h * 0.56 - 0.13, zz + 0.05], [0.05, 0.03, 0.03], BRASS, "brass");
    b.bar([x + w * 0.36, y + h * 0.42, zz + 0.045], [0.07, 0.2, 0.02], IRON, "iron"); b.geo(new TorusGeometry(0.055, 0.011, 5, 12), BRASS, "brass", M(x + w * 0.36, y + h * 0.42 - 0.03, zz + 0.075, 0.25));
  });
  b.bar([x, y - 0.08, z + 0.02], [w + 0.5, 0.17, 0.62], stone, "rock", { bev: 0.035 }); if (y > 0.35) b.bar([x + 0.03, y - 0.26, z + 0.22], [w + 0.75, 0.2, 0.75], stone, "rock", { bev: 0.035 });
}
/** Curved oak bracket in the plane that leaves the wall. */
export function bracket(b: Mason, x: number, top: number, z: number, out: number, drop: number, oak: string) {
  const t = 0.075, n = 5, arc: [number, number][] = Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI * 0.5; return [z + out * (1 - Math.cos(a) ) , top - drop + drop * Math.sin(a) * 0.96]; });
  b.bar([x, top - drop * 0.55, z + 0.04], [t * 2.1, drop * 1.12, 0.1], oak, "timber", { bev: 0.02 });
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) b.poly([[x + s * t, top, z], [x + s * t, arc[i][1], arc[i][0]], [x + s * t, arc[i + 1][1], arc[i + 1][0]]], oak, "timber", [x, top, z], 0.9);
  for (let i = 0; i < n; i++) b.poly([[x - t, arc[i][1], arc[i][0]], [x + t, arc[i][1], arc[i][0]], [x + t, arc[i + 1][1], arc[i + 1][0]], [x - t, arc[i + 1][1], arc[i + 1][0]]], oak, "timber", [x, top, z], 0.75);
  b.fine(() => { b.bar([x, top - drop - 0.07, z + 0.05], [t * 2.6, 0.1, 0.16], oak, "timber", { bev: 0.02 }); b.bar([x, top - drop - 0.16, z + 0.04], [t * 1.7, 0.1, 0.1], oak, "timber", { bev: 0.03 }); });
}
function lantern(b: Mason, m: Matrix4, hang = true) {
  // iron cage, four panes and a small roof
  const p = (x: number, y: number, z: number, ry = 0) => m.clone().multiply(M(x, y, z, 0, ry));
  if (hang) { b.strut([0, 0, 0], [0, 0, 0.001], 0.001, 0.001, IRON, "iron"); }
  for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; b.pane(p(Math.sin(a) * 0.092, 0, Math.cos(a) * 0.092, a), 0.18, 0.27, 1, FLAME); b.bar(p(Math.sin(a + 0.785) * 0.135, 0, Math.cos(a + 0.785) * 0.135, a), [0.022, 0.32, 0.022], IRON, "iron"); }
  b.bar(p(0, -0.16, 0), [0.24, 0.035, 0.24], IRON, "iron"); b.geo(new CylinderGeometry(0.03, 0.19, 0.13, 4, 1).rotateY(Math.PI / 4), IRON, "iron", p(0, 0.22, 0)); b.fine(() => b.geo(new TorusGeometry(0.035, 0.009, 4, 8), IRON, "iron", p(0, 0.32, 0)));
}
/** An iron arm and lantern on a wall. */
function wallLight(b: Mason, x: number, y: number, z: number, burn = 0) {
  b.bar([x, y, z + 0.02], [0.07, 0.42, 0.03], IRON, "iron"); b.strut([x, y + 0.16, z], [x, y + 0.2, z + 0.42], 0.025, 0.025, IRON, "iron"); b.fine(() => b.geo(tube([[0, -0.15, 0], [0, -0.05, 0.2], [0, 0.17, 0.33]], 0.011, 6, 4), IRON, "iron", M(x, y, z)));
  lantern(b, M(x, y - 0.14, z + 0.42));
  const v = b.place(new Vector3(x, y - 0.14, z + 0.5));
  if (burn) lamps.push({ x: v.x, y: v.y, z: v.z, color: "#ff9440", power: burn });
}

/** A roof slope of overlapping courses. (x, u) runs along the eave and up to the ridge. */
export function slope(b: Mason, w: number, foot: V3, head: V3, color: string, near: boolean, across: "x" | "z" = "x") {
  const f = new Vector3(...foot), h = new Vector3(...head), up = h.clone().sub(f), len = up.length(); up.normalize();
  const side = across === "x" ? new Vector3(1, 0, 0) : new Vector3(0, 0, 1), n = side.clone().cross(up).normalize(); if (n.y < 0) n.negate();
  const rows = Math.max(3, Math.round(len / 0.34)), at = (x: number, u: number, k: number): V3 => { const p = f.clone().addScaledVector(side, x).addScaledVector(up, u).addScaledVector(n, k); return [p.x, p.y, p.z]; };
  const deep = at(0, len / 2, -2), lay = (r0: number, r1: number, lift: number, n2: number) => { for (let i = 0; i < n2; i++) { const a = -w / 2 + (w * i) / n2, c = a + w / n2; b.poly([at(a, r0, lift), at(c, r0, lift), at(c, r1, lift * 0.3), at(a, r1, lift * 0.3)], color, "slate", deep); } };
  const was = b.mode;
  if (was !== 1) { b.mode = 2; lay(0, len, 0.05, 2); }
  if (was !== 2) {
    b.mode = 1;
    const full = near && b.q > 0 ? (b.q === 2 ? rows : 3) : 0, step = len / rows, across2 = Math.max(4, Math.round(w / 0.3));
    if (full < rows) lay(full * step, len, 0.04, 3);
    lay(0, Math.max(0.3, full * step), -0.01, 2);
    const m = new Matrix4(), tw = w / across2;
    for (let j = 0; j < full; j++) for (let i = 0; i < across2 + (j % 2); i++) {
      if (b.r() < 0.012) continue;
      const x = -w / 2 + (i + (j % 2 ? 0 : 0.5)) * tw, slip = b.r() < 0.05 ? 0.09 : b.r() * 0.035, p = at(Math.min(w / 2 - 0.05, Math.max(-w / 2 + 0.05, x)), j * step + step * 0.62 - slip, 0.03 + b.r() * 0.012);
      const tipped = up.clone().addScaledVector(n, -0.045).normalize(), nz = side.clone().cross(tipped); m.makeBasis(side, tipped, nz).setPosition(...p);
      b.bar(m.clone().multiply(M(0, 0, 0, 0, 0, (b.r() - 0.5) * 0.05)), [tw * (0.92 + b.r() * 0.05), step * 1.35, 0.022], pick(b.r, [color, color, ...SLATE]), "slate");
    }
  }
  b.mode = was;
}
export function stack(b: Mason, x: number, y: number, z: number, h: number, w: number, brick: boolean, pots: V3[]) {
  const c = brick ? pick(b.r, BRICK) : pick(b.r, STONE), mat: Mat = brick ? "brick" : "rock", lean = (b.r() - 0.5) * 0.09, at = M(x, y, z, 0, 0, lean), p = (dx: number, dy: number, dz: number, ry = 0) => at.clone().multiply(M(dx, dy, dz, 0, ry));
  b.bar(p(0, h / 2, 0), [w, h, 0.62], c, mat, { bev: 0.02 }); b.bar(p(0, h * 0.42, 0), [w + 0.1, 0.1, 0.72], c, mat, { bev: 0.02 });
  for (const [k, s] of [[0.02, 0.1], [0.12, 0.2], [0.22, 0.12]]) b.bar(p(0, h + k, 0), [w + s, 0.1, 0.62 + s], c, mat, { bev: 0.02 });
  b.bar(p(0, h + 0.3, 0), [w - 0.04, 0.07, 0.56], "#4a4742", "rock");
  const n = w > 0.8 ? 3 : 2;
  for (let i = 0; i < n; i++) { const px = ((i + 0.5) / n - 0.5) * w * 0.9, k = 0.85 + b.r() * 0.5; b.geo(lathe([[0.12, 0], [0.135, 0.06], [0.105, 0.12], [0.09, 0.42 * k], [0.12, 0.45 * k], [0.12, 0.52 * k], [0.075, 0.52 * k], [0.07, 0.3]], 8), pick(b.r, ["#7a4f3a", "#6a4a3c", "#5a4a42"]), "rock", p(px, h + 0.32, 0).multiply(M(0, 0, 0, 0, 0, (b.r() - 0.5) * 0.14))); }
  const v = b.place(new Vector3(0, h + 0.9, 0).applyMatrix4(at)); pots.push([v.x, v.y, v.z]);
}

/** Small goods for a shop shelf, w metres wide. */
function goods(b: Mason, theme: number, x: number, y: number, z: number, w: number) {
  const r = b.r; let at = x - w / 2 + 0.07;
  while (at < x + w / 2 - 0.05) {
    const k = r(), s = 1.05 + r() * 0.5; let used = 0.15;
    if (theme === 0) { const h = 0.17 * s + k * 0.12; b.geo(lathe([[0, 0], [0.045, 0], [0.05, 0.02], [0.048, h * 0.62], [0.018, h * 0.8], [0.02, h], [0, h + 0.01]], b.q === 2 ? 7 : 5), pick(r, ["#5a6a52", "#6b4a2a", "#4f5a60", "#8a7a58", "#5a2a26"]), "glaze", M(at + 0.04, y, z), 1.6); used = 0.135; }
    else if (theme === 1) { const n = 1 + Math.floor(k * 3); for (let i = 0; i < n; i++) b.bar(M(at + 0.08, y + 0.022 + i * 0.043, z, 0, (r() - 0.5) * 0.5), [0.18, 0.04, 0.13], pick(r, ["#5a2a26", "#3c4436", "#6b4a2a", "#2e3a44", "#cdbb95"]), "leather", { k: 1.6 }); used = 0.24; }
    else if (theme === 2) { b.geo(new CylinderGeometry(0.075 * s, 0.075 * s, 0.05, b.q === 2 ? 12 : 7).rotateX(Math.PI / 2), BRASS, "brass", M(at + 0.07, y + 0.085 * s, z), 1.4); b.geo(new CylinderGeometry(0.06 * s, 0.06 * s, 0.055, b.q === 2 ? 12 : 7).rotateX(Math.PI / 2), "#cdbb95", "paper", M(at + 0.07, y + 0.085 * s, z + 0.002), 1.5); b.bar([at + 0.07, y + 0.01, z], [0.12, 0.022, 0.07], "#4a3324", "timber"); used = 0.2; }
    else if (theme === 3) { b.geo(lathe([[0, 0.17], [0.03, 0.165], [0.045, 0.1], [0.06, 0.04], [0.085, 0], [0, 0.12]], b.q === 2 ? 9 : 6), k < 0.3 ? "#4f6f63" : BRASS, "brass", M(at + 0.08, y, z, 0, 0, 0, s), 1.5); used = 0.2; }
    else if (theme === 4) { const n = 2 + Math.floor(k * 3); for (let i = 0; i < n; i++) b.geo(new CylinderGeometry(0.016, 0.018, 0.13 + r() * 0.1, 5), "#cdbb95", "glaze", M(at + 0.03 + i * 0.042, y + 0.08, z + (i % 2) * 0.05), 1.5); used = 0.05 + n * 0.042; }
    else { b.geo(new SphereGeometry(0.085, b.q === 2 ? 8 : 6, b.q === 2 ? 6 : 4), pick(r, ["#8a6238", "#7a5230", "#94703f"]), "leather", M(at + 0.09, y + 0.05, z, 0, r(), 0, 1.15 * s, 0.75 * s, 0.9), 1.5); used = 0.2; }
    at += used + r() * 0.06;
  }
}
/** A projecting shop window: stall riser, posts, mullions, shelves with stock, and a leaded roof. */
function bay(b: Mason, x: number, y: number, z: number, w: number, h: number, oak: string, stone: string, theme: number) {
  b.mark(x - w * 0.3, false); b.mark(x + w * 0.3, false);
  const out = 0.46, zf = z + out, bv = { bev: 0.016 }, base = y - 0.1, n = Math.max(3, Math.round(w / 0.5));
  b.bar([x, base / 2, z + out / 2 - 0.02], [w + 0.02, base, out - 0.02], oak, "timber", { k: 0.7 });
  const np = Math.round(w / 0.62); for (let i = 0; i < np; i++) { const px = x - w / 2 + (w * (i + 0.5)) / np; b.fine(() => { b.bar([px, base * 0.52, zf - 0.02], [w / np - 0.12, base * 0.62, 0.03], oak, "timber", { bev: 0.014, k: 0.95 }); }); }
  b.bar([x, 0.07, z + out / 2 + 0.03], [w + 0.14, 0.16, out + 0.08], stone, "rock", { bev: 0.03 });
  b.bar([x, y - 0.05, z + out / 2 + 0.05], [w + 0.18, 0.09, out + 0.14], oak, "timber", bv); b.bar([x, y + h, z + out / 2 + 0.04], [w + 0.16, 0.13, out + 0.12], oak, "timber", bv); b.bar([x, y + h + 0.09, z + out / 2 + 0.07], [w + 0.28, 0.06, out + 0.18], oak, "timber", bv);
  for (let i = 0; i <= n; i++) b.bar([x - w / 2 + 0.03 + ((w - 0.06) * i) / n, y + h / 2, zf - 0.03], [i % n ? 0.035 : 0.085, h, i % n ? 0.05 : 0.085], oak, "timber", bv);
  for (const s of [-1, 1]) { b.bar([x + s * (w / 2 - 0.03), y + h / 2, z + 0.03], [0.07, h, 0.07], oak, "timber", bv); }
  for (const u of [0.34, 0.68]) b.bar([x, y + h * u, zf - 0.03], [w, 0.03, 0.04], oak, "timber");
  b.pane(M(x, y + h / 2, z - 0.24), w, h + 0.05, 0.85 + b.r() * 0.25, SHOP);
  // room around the stock
  for (const s of [-1, 1]) b.poly([[x + (s * w) / 2, y, z], [x + (s * w) / 2, y, z - 0.25], [x + (s * w) / 2, y + h, z - 0.25], [x + (s * w) / 2, y + h, z]], "#6a4a2c", "timber", [x + s * w, y, z]);
  b.poly([[x - w / 2, y + h - 0.02, zf], [x + w / 2, y + h - 0.02, zf], [x + w / 2, y + h - 0.02, z - 0.25], [x - w / 2, y + h - 0.02, z - 0.25]], "#5a3f28", "timber", [x, y + h + 1, z]);
  b.fine(() => {
    for (const [u, dz] of [[0.0, 0.26], [0.37, 0.06], [0.68, -0.02]]) { if (u) b.bar([x, y + h * u, z + dz], [w - 0.08, 0.022, 0.3], "#6a4a2c", "timber"); goods(b, theme, x, y + h * u + 0.012, z + dz, w - 0.14); if (b.q === 2) goods(b, u ? theme : (theme + 1) % 6, x, y + h * u + 0.012, z + dz - 0.12, w - 0.2); }
    if (theme > 1 && b.q) for (let i = 0; i < 3; i++) { const px = x + (i - 1) * w * 0.28, l = 0.12 + b.r() * 0.16; b.bar([px, y + h - l / 2, z + 0.12], [0.006, l, 0.006], IRON, "iron"); b.geo(theme === 3 ? lathe([[0, 0.12], [0.03, 0.11], [0.05, 0.04], [0.07, 0], [0, 0.06]], 8) : new SphereGeometry(0.05, 7, 5), theme === 5 ? "#5a3a2a" : BRASS, "brass", M(px, y + h - l - 0.1, z + 0.12), 1.4); }
  });
  slope(b, w + 0.3, [x, y + h + 0.13, zf + 0.12], [x, y + h + 0.5, z - 0.02], LEAD, false);
  if (b.t() < 0.6) awning(b, x, y + h + 0.54, z, w + 0.3);
  const v = b.place(new Vector3(x, y + 0.95, z + 1.15)); fronts.spill.push({ x: v.x, y: v.y, z: v.z, color: "#ffa052", power: 3.2 });
}

/* ---- trimmings ---- */
/** Two dyes for an awning or a stall, all long out in the weather. */
export const DYES: [string, string][] = [["#6b2f29", "#ab9a76"], ["#3c4a3a", "#a8986f"], ["#8a6330", "#40301f"], ["#35424f", "#a39676"], ["#5b3a46", "#a08f6c"]];
/** Cloth in stripes. `at` is as for sheet(). */
export function striped(b: Mason, at: (u: number, v: number) => V3, stripes: number, nv: number, dyes: readonly string[], each = 1, k = 1) {
  for (let i = 0; i < stripes; i++) b.geo(sheet(at, each, nv, i / stripes, (i + 1) / stripes), dyes[i % dyes.length], "cloth", undefined, k);
}
/** A striped blind on two iron arms, with a scalloped edge. */
function awning(b: Mason, x: number, y: number, z: number, w: number) {
  const dyes = DYES[Math.floor(b.t() * DYES.length)], n = Math.round(w / 0.3), out = 1.15, drop = 0.6, X = (u: number) => x + (u - 0.5) * w, hang = (u: number) => 0.03 * Math.sin(Math.PI * u * 3) ** 2;
  striped(b, (u, v) => [X(u), y - v * drop - 0.07 * Math.sin(Math.PI * v) - hang(u) * v, z + 0.02 + v * out], n, 4, dyes, 2);
  striped(b, (u, v) => [X(u), y - drop - hang(u) - v * 0.23 * (0.62 + 0.38 * Math.abs(Math.sin(Math.PI * u * n))), z + 0.025 + out + 0.02 * v], n, 1, dyes, b.q ? 4 : 2, 0.9);
  for (const s of [-1, 1]) { b.strut([x + s * w * 0.48, y - drop - 0.22, z], [x + s * w * 0.48, y - drop - 0.02, z + out], 0.024, 0.024, IRON, "iron"); } b.bar([x, y + 0.01, z + 0.03], [w + 0.06, 0.07, 0.07], "#3b2d23", "timber");
}
/** Leaves, and a few flowers, filling a box of air. */
export function foliage(b: Mason, c: V3, size: V3, n: number, greens: readonly string[] = ["#55663a", "#465a38", "#6a7340", "#3a4a30"], blooms: readonly string[] = []) {
  const r = b.t, total = Math.round(n * [0.45, 0.7, 1][b.q]), at: V3 = [0, 0, 0];
  const was = b.mode;
  for (let i = 0; i < total; i++) {
    // from far off one leaf in three will do
    if (was === 0) b.mode = i % 3 ? 1 : 0;
    const bloom = blooms.length > 0 && i % 4 === 0, a = r() * 6.28, h = r(), e = (bloom ? 0.9 : 0.5 + 0.45 * r()) * Math.sqrt(1 - (h - 0.35) ** 2 * 1.3), l = bloom ? 0.035 : 0.045 + r() * 0.04, tip = r() * 0.9 - 0.2;
    const p: V3 = [c[0] + Math.cos(a) * e * size[0] / 2, c[1] + h * size[1], c[2] + Math.sin(a) * e * size[2] / 2], ox = Math.cos(a), oz = Math.sin(a); at[0] = p[0] - ox; at[1] = c[1] - 0.5; at[2] = p[2] - oz;
    b.poly([[p[0] - oz * l * 0.5, p[1], p[2] + ox * l * 0.5], [p[0] - ox * l * 0.2, p[1] - l * 0.5, p[2] - oz * l * 0.2], [p[0] + oz * l * 0.5, p[1], p[2] - ox * l * 0.5], [p[0] + ox * l * 0.5, p[1] + l * (0.5 + tip), p[2] + oz * l * 0.5]], pick(r, bloom ? blooms : greens), "plain", at, 0.7 + 0.5 * h);
  }
  b.mode = was;
}
const BLOOMS = [["#8a3a30", "#a04a38"], ["#b59a55", "#c9b27a"], ["#8d7f96", "#a79db0"], ["#b9ad92"]];
function windowBox(b: Mason, x: number, y: number, z: number, w: number) {
  b.bar([x, y, z], [w, 0.17, 0.2], "#4a3526", "timber", { bev: 0.012 }); b.fine(() => { for (const s of [-1, 1]) b.bar([x + s * w * 0.34, y - 0.13, z - 0.03], [0.04, 0.12, 0.14], IRON, "iron"); });
  foliage(b, [x, y + 0.05, z + 0.02], [w * 1.02, 0.3, 0.34], w * 90, undefined, pick(b.t, BLOOMS)); foliage(b, [x + w * 0.2, y - 0.2, z + 0.08], [w * 0.5, 0.3, 0.16], w * 30);
}
/** A small gallery on brackets, with turned rails, pots, and a rug put out to air. */
function balcony(b: Mason, x: number, y: number, z: number, w: number, oak: string) {
  const d = 0.82, zf = z + d; for (let i = 0; i < 5; i++) b.bar([x, y, z + 0.09 + i * 0.165], [w, 0.05, 0.155], oak, "timber", { bev: 0.008 });
  for (const s of [-1, 1]) { bracket(b, x + s * (w / 2 - 0.16), y - 0.03, z, d, 0.7, oak); b.bar([x + s * (w / 2 - 0.05), y + 0.5, zf - 0.05], [0.1, 1.06, 0.1], oak, "timber", { bev: 0.015 }); b.bar([x + s * (w / 2 - 0.05), y + 0.94, z + d / 2], [0.07, 0.07, d], oak, "timber"); for (let i = 1; i < 5; i++) b.fine(() => b.bar([x + s * (w / 2 - 0.05), y + 0.5, z + (d * i) / 5], [0.035, 0.84, 0.035], oak, "timber")); }
  b.bar([x, y - 0.03, zf - 0.02], [w + 0.06, 0.15, 0.07], oak, "timber", { bev: 0.02 }); b.bar([x, y + 0.95, zf - 0.05], [w + 0.08, 0.075, 0.11], oak, "timber", { bev: 0.02 });
  const n = Math.round(w / 0.19); for (let i = 1; i < n; i++) { const px = x - w / 2 + (w * i) / n; if (b.q === 2) b.fine(() => b.geo(lathe([[0.018, 0.06], [0.034, 0.2], [0.016, 0.34], [0.03, 0.5], [0.016, 0.7], [0.024, 0.92]], 5), oak, "timber", M(px, y, zf - 0.05))); else b.bar([px, y + 0.5, zf - 0.05], [0.045, 0.84, 0.045], oak, "timber"); }
  const dye = DYES[Math.floor(b.t() * DYES.length)], rx = x + (b.t() - 0.5) * w * 0.35; striped(b, (u, v) => { const k = v * 1.5 - 0.35, over = k < 0 ? k : 0; return [rx + (u - 0.5) * 0.62, y + 1.0 - Math.max(0, k) * 0.62 + over * 0.9, zf + 0.02 + (k < 0 ? k * 0.35 : 0.01) + 0.018 * Math.sin(u * 15) * v]; }, 7, 7, [dye[0], dye[0], dye[1]], 2);
  for (const s of [-0.36, 0.38]) { const at = M(x + s * w, y + 0.02, z + 0.5); b.geo(lathe([[0, 0], [0.1, 0], [0.15, 0.22], [0.17, 0.24], [0.13, 0.24], [0, 0.2]], 9), "#7a4f3a", "rock", at); foliage(b, [x + s * w, y + 0.22, z + 0.5], [0.42, 0.55, 0.42], 90, undefined, s > 0 ? BLOOMS[0] : []); }
}
/** One pinned sheet, curling at the foot. The marks on it are only strokes. */
export function notice(b: Mason, at: Matrix4, w: number, h: number) {
  const r = b.t, old = b.at, col = pick(r, ["#cdbb95", "#bfab82", "#d2c4a2", "#b5a27c"]), curl = 0.02 + r() * 0.05; b.at = old.clone().multiply(at);
  b.poly([[-w / 2, h / 2, 0], [w / 2, h / 2, 0], [w / 2, -h * 0.25, 0.006], [-w / 2, -h * 0.25, 0.006]], col, "paper", [0, 0, -1]); b.poly([[-w / 2, -h * 0.25, 0.006], [w / 2, -h * 0.25, 0.006], [w / 2, -h / 2, curl], [-w / 2, -h / 2, curl]], col, "paper", [0, 0, -1], 0.85);
  b.fine(() => { b.bar([0, h / 2 - 0.02, 0.006], [0.018, 0.018, 0.012], IRON, "iron"); const l = 4 + Math.floor(r() * 3), pic = r() < 0.4; if (pic) b.geo(new SphereGeometry(w * 0.2, 7, 5).scale(1, 1.1, 0.02), pick(r, ["#5a3a2a", "#3f4a44", "#4a3a4a"]), "plain", M(0, h * 0.16, 0.006)); for (let j = pic ? 3 : 0; j < l; j++) b.bar([-w * 0.06 * r(), h * (0.3 - (j * 0.5) / l), 0.006], [w * (0.5 + r() * 0.25), j ? 0.006 : 0.018, 0.002], "#3a2f26", "plain"); }); b.at = old;
}
/** A little landscape or still life behind a moulding. */
function print(b: Mason, x: number, y: number, z: number, w: number, h: number) {
  const r = b.t, gilt = r() < 0.5, c = gilt ? BRASS : "#3b2d23", mt: Mat = gilt ? "brass" : "timber"; b.bar([x, y, z], [w, h, 0.03], "#3f4a44", "paper"); const sky = pick(r, ["#8b7a5c", "#5c6a72", "#7a5d48"]); b.bar([x, y + h * 0.16, z + 0.012], [w * 0.92, h * 0.5, 0.012], sky, "paper");
  b.fine(() => { b.geo(new SphereGeometry(w * 0.3, 8, 5).scale(1, 0.6, 0.03), "#2e3a30", "paper", M(x - w * 0.14, y - h * 0.1, z + 0.02)); b.geo(new SphereGeometry(w * 0.36, 8, 5).scale(1, 0.5, 0.03), "#3c3a2a", "paper", M(x + w * 0.16, y - h * 0.18, z + 0.021)); b.geo(new SphereGeometry(w * 0.07, 8, 6).scale(1, 1, 0.1), "#c9b27a", "paper", M(x + w * 0.2, y + h * 0.25, z + 0.02)); });
  for (const s of [-1, 1]) { b.bar([x + s * w * 0.5, y, z + 0.015], [0.05, h + 0.05, 0.05], c, mt, { bev: 0.012 }); b.bar([x, y + s * h * 0.5, z + 0.015], [w + 0.05, 0.05, 0.05], c, mt, { bev: 0.012 }); }
}
/** Ivy: a stem or two and leaves lying on the wall. */
function ivy(b: Mason, x: number, y0: number, y1: number, z: number, w: number) {
  const r = b.t, n = Math.round((y1 - y0) * w * [60, 110, 190][b.q]);
  for (let i = 0; i < n; i++) { b.mode = i % 3 ? 1 : 0; const v = r(), y = y0 + (y1 - y0) * v, px = x + (r() + r() - 1) * w * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, v * 0.8 + 0.15))), l = 0.05 + r() * 0.055, a = (r() - 0.5) * 1.6, ca = Math.cos(a) * l, sa = Math.sin(a) * l, pz = z + 0.02 + r() * 0.05; b.poly([[px - ca * 0.6, y - sa * 0.6, pz], [px + sa, y - ca, pz + 0.035], [px + ca * 0.6, y + sa * 0.6, pz], [px - sa * 0.5, y + ca * 0.5, pz + 0.01]], pick(r, ["#43542f", "#4f5f36", "#38472a", "#5f5f32", "#6a4428"]), "plain", [px, y, z - 1], 0.75 + r() * 0.4); }
  b.mode = 0;
}
/** Whatever has been hung, pasted or grown on the bare stretches of a ground-floor wall. */
function garnish(b: Mason, hw: number, holes: Hole[], top: number) {
  const r = b.t, cuts = [...holes].sort((p, q) => p.x - q.x), edges = [-hw + 0.3, ...cuts.flatMap((o) => [o.x - o.w / 2 - 0.2, o.x + o.w / 2 + 0.2]), hw - 0.3];
  for (let i = 0; i < edges.length; i += 2) {
    const a = edges[i], c = edges[i + 1], w = c - a, x = (a + c) / 2, k = r(); if (w < 0.34) { if (w > -0.1 && k < 0.5) ivy(b, x, 0.4, 1.4 + r() * 1.6, 0.06, 0.3); continue; }
    if (k < 0.34) { const n = w > 0.7 ? 6 : 4; for (let j = 0; j < n; j++) { const pw = 0.17 + r() * 0.13; notice(b, M(x + ((j % 2) - 0.5) * Math.min(0.42, w * 0.6) + (r() - 0.5) * 0.1, 1.95 - Math.floor(j / 2) * 0.33 + (r() - 0.5) * 0.1, 0.035 + j * 0.004, 0, 0, (r() - 0.5) * 0.25), pw, pw * (1.2 + r() * 0.4)); } }
    else if (k < 0.6) { const pw = Math.min(0.5, w * 0.8); print(b, x, 1.72, 0.05, pw, pw * 1.25); if (w > 0.95) print(b, x + pw * 0.95, 1.5, 0.05, 0.28, 0.24); }
    else if (k < 0.82) ivy(b, x, 0.3, Math.min(top - 0.3, 2.2 + r() * 1.1), 0.05, Math.min(0.8, w));
    else { b.bar([x, 1.8, 0.05], [Math.min(0.8, w), 0.09, 0.05], "#3b2d23", "timber"); for (let j = 0; j < 3; j++) { const px = x + (j - 1) * 0.2; b.fine(() => b.bar([px, 1.77, 0.1], [0.02, 0.02, 0.1], IRON, "iron")); if (j === 1) b.geo(lathe([[0, 0], [0.09, 0.01], [0.12, 0.1], [0.115, 0.16], [0.1, 0.16], [0, 0.05]], 10).rotateX(Math.PI / 2), "#6a5a3a", "brass", M(px, 1.6, 0.06)); else { b.bar([px, 1.45, 0.1], [0.03, 0.6, 0.03], "#6a5036", "timber"); foliage(b, [px, 1.05, 0.1], [0.16, 0.24, 0.12], 12, ["#76643c", "#8a7648"]); } } }
  }
}

type Spec = { /** flank left open to view */ end?: -1 | 1; w: number; floors: number; base: "stone" | "rock" | "brick"; upper: "timber" | "stone" | "brick" | "close"; roof: "eaves" | "gable" | "steps"; ground: "bay" | "passage" | "barn" | "door" | "stair"; /** A gallery on the first floor. */ balcony?: boolean; turret?: -1 | 1; theme?: number; dormers?: number };

/** One house, front at z = 0 facing +z. */
function house(b: Mason, s: Spec, pots: V3[]) {
  const r = b.r, { w } = s, d = 5.4, oak = pick(r, OAK), wash = pick(r, WASH), stone = pick(r, STONE), slate = pick(r, SLATE), baseMat: Mat = s.base === "brick" ? "brick" : "ashlar", baseCol = s.base === "brick" ? pick(r, BRICK) : stone, dark = r() < 0.5 ? "#2e231c" : "#35271d";
  const fl: { y: number; h: number; z: number; timber: boolean }[] = []; let y = 0, z = 0;
  for (let f = 0; f < s.floors; f++) { const timber = f > 0 && (s.upper === "timber" || s.upper === "close"); if (timber) z += 0.3 + r() * 0.14; const h = f === 0 ? (s.ground === "barn" || s.ground === "stair" ? 4.4 : 3.05 + r() * 0.3) : f === s.floors - 1 ? 2.35 : 2.55 + r() * 0.2; fl.push({ y, h, z, timber }); y += h; }
  const top = y, zf = z, lean = (r() - 0.5) * 0.5, tilt = (r() - 0.5) * 0.045, soft = s.upper === "timber" || s.upper === "close", sag = soft ? 0.05 + r() * 0.08 : 0.015 + r() * 0.02, ph = r() * 2;
  b.warp = (v) => { const k = Math.max(0, v.y / 9), rise = smooth(0, 3, v.y); v.x += lean * k * k; v.z += k * k * 0.12; v.y += rise * (v.x * tilt - sag * Math.sin(Math.PI * Math.min(1, Math.max(0, v.x / w + 0.5))) - (soft ? 0.022 : 0.008) * Math.sin(v.x * 2.1 + ph + v.y)); };
  b.shade = (v) => { let k = 0.5 + 0.5 * smooth(0, 1.3, v.y); for (const f of fl) if (f.y && v.z < f.z + 0.02 && v.y < f.y) k *= 1 - 0.5 * smooth(0.75, 0, f.y - v.y); if (v.z < zf + 0.1 && v.y < top + 0.1) k *= 1 - 0.42 * smooth(0.7, 0, top - v.y); return k; };
  const lit = () => { const k = r(); return k < 0.3 ? 0.75 + r() * 0.75 : k < 0.52 ? 0.2 + r() * 0.2 : 0; };
  const bv = { bev: 0.02 }, post = 0.2;

  b.backed = true;
  fl.forEach((f, i) => {
    const y0 = f.y, y1 = f.y + f.h, zz = f.z, hw = w / 2;
    // flanks, plain but not bare
    for (const sd of [-1, 1]) {
      const c = f.timber ? wash : baseCol, mt: Mat = f.timber ? "plaster" : i && s.upper === "brick" ? "brick" : baseMat;
      for (const [za, zb] of [[zz, zz - 1.4], [zz - 1.4, -d]]) b.poly([[sd * hw, y0, za], [sd * hw, y0, zb], [sd * hw, y1, zb], [sd * hw, y1, za]], c, mt, [0, y0, -1], 0.8);
      if (f.timber) { b.bar([sd * hw, y0 + 0.14, zz - 1.4], [0.09, 0.22, 2.6], oak, "timber", bv); b.bar([sd * hw, y1 - 0.12, zz - 1.4], [0.09, 0.2, 2.6], oak, "timber", bv); for (const zp of [0.75, 1.5, 2.4]) b.bar([sd * hw, (y0 + y1) / 2, zz - zp], [0.08, f.h, 0.16], oak, "timber", bv); b.fine(() => b.strut([sd * (hw + 0.005), y0 + 0.2, zz - 0.8], [sd * (hw + 0.005), y1 - 0.2, zz - 1.45], 0.07, 0.15, oak, "timber")); }
    }
    if (s.end) { const was = b.at, w0 = b.warp, sh = b.shade, e = s.end; b.at = was.clone().multiply(M(e * hw, 0, zz - 2.7, 0, (e * Math.PI) / 2)); b.warp = (v) => { const x = v.x, z = v.z; v.set(e * hw + e * z, v.y, zz - 2.7 - e * x); w0(v); v.set(e * (zz - 2.7 - v.z), v.y, e * (v.x - e * hw)); }; b.shade = (v) => 0.55 + 0.45 * smooth(0, 1.2, v.y);
      if (i) for (const x of [-1.15, 1.15]) if (r() < 0.75) mounted(b, { x, y: y0 + 0.85, w: 0.8, h: 1.1 }, 0.02, oak, lit());
      if (f.timber) { for (const x of [-2.5, -0.05, 2.4]) b.bar([x, (y0 + y1) / 2, 0], [0.17, f.h, 0.1], oak, "timber", bv); b.bar([0, y0 + 0.75, 0], [5.4, 0.13, 0.08], oak, "timber", bv); b.bar([0, y0 + 0.12, 0.01], [5.4, 0.24, 0.12], oak, "timber", bv); }
      b.at = was; b.warp = w0; b.shade = sh; }
    // rough walling: stones that stand a little proud
    if (s.base === "rock" && !f.timber && i) b.fine(() => { const holes0 = Math.round(w * f.h * (b.q === 0 ? 0.6 : 1.5)); for (let k = 0; k < holes0; k++) { const sd = r() < 0.5 ? -1 : 1, x = sd * (hw - 0.4 - r() * 0.1), yy = y0 + 0.5 + r() * (f.h - 0.8); b.bar(M(x, yy, zz - 0.02, 0, 0, (r() - 0.5) * 0.08), [0.18 + r() * 0.14, 0.13 + r() * 0.13, 0.09 + r() * 0.05], pick(r, STONE), "rock", { bev: 0.03 }); } });
    if (i === 0) { ground(b, s, { y1, stone, baseCol, baseMat, oak, dark, slate }); return; }
    const n = w > 5 ? 3 : 2, ww = Math.min(1.15, (w - 0.9) / n - 0.35), wh = f.h > 2.5 ? 1.25 : 1.1, sill = y0 + 0.82, holes: Hole[] = [];
    const out = s.balcony && i === 1;
    for (let k = 0; k < n; k++) { if (s.turret && Math.sign((k + 0.5) / n - 0.5) === s.turret && n === 2) continue; holes.push({ x: ((k + 0.5) / n - 0.5) * (w - 0.5) + (r() - 0.5) * 0.16, y: sill + (f.timber ? 0 : (r() - 0.5) * 0.12), w: f.timber ? ww : ww * 0.8, h: wh, arch: !f.timber && s.base === "stone" ? 0.16 : undefined }); }
    if (f.timber) {
      const zp = zz - 0.06; wall(b, -hw, hw, y0, y1, zp, holes, wash, "plaster", 0.16);
      // jetty: dark boards underneath, joist ends, a moulded bressumer, carved brackets
      const zb = fl[i - 1].z, jut = zz - zb;
      for (let k = 0; k < 4; k++) { const a = -hw + (w * k) / 4, c = a + w / 4; b.poly([[a, y0, zz], [c, y0, zz], [c, y0, zb - 0.1], [a, y0, zb - 0.1]], "#2a2019", "timber", [a, y0 + 1, zb], 0.55, "x"); }
      b.bar([0, y0 - 0.02, zb - 0.02], [w - 0.04, 0.16, 0.12], oak, "timber", { seg: 4, k: 0.6 });
      b.bar([0, y0 + 0.13, zz - 0.02], [w + 0.08, 0.27, 0.2], oak, "timber", { bev: 0.03, seg: 4 }); b.bar([0, y0 + 0.02, zz + 0.03], [w + 0.1, 0.07, 0.14], oak, "timber", { bev: 0.02, seg: 4 });
      b.fine(() => { const c = Math.round(w / 0.44); for (let k = 0; k <= c; k++) b.bar([-hw + 0.1 + ((w - 0.2) * k) / c, y0 - 0.08, zb + jut / 2 + 0.03], [0.13, 0.15, jut + 0.12], oak, "timber", { bev: 0.02 }); });
      for (const x of [-hw + 0.12, ...(w > 5 ? [0] : []), hw - 0.12]) bracket(b, x, y0 - 0.14, zb, jut + 0.02, 0.62, oak);
      b.bar([0, y1 - 0.11, zz - 0.01], [w, 0.21, 0.13], oak, "timber", { bev: 0.02, seg: 4 });
      const posts = [-hw + post / 2, hw - post / 2, ...holes.flatMap((o) => [o.x - o.w / 2 - 0.075, o.x + o.w / 2 + 0.075])].sort((p, q) => p - q);
      posts.forEach((x, k) => b.bar(M(x, (y0 + y1) / 2, zz - 0.02, 0, 0, (r() - 0.5) * 0.015), [k === 0 || k === posts.length - 1 ? post : 0.15, f.h - 0.3, 0.13], oak, "timber", bv));
      for (const o of holes) { b.bar([o.x, o.y - 0.06, zz + 0.02], [o.w + 0.34, 0.1, 0.22], oak, "timber", bv); b.bar([o.x, o.y + o.h + 0.07, zz], [o.w + 0.2, 0.13, 0.15], oak, "timber", bv); casement(b, o, zz, oak, lit(), o.w > 1 ? 3 : 2); if (i === 1 && !out && b.t() < 0.5) windowBox(b, o.x, o.y + 0.02, zz + 0.22, o.w); }
      // the panels between
      for (let k = 0; k < posts.length - 1; k++) {
        const a = posts[k] + 0.07, c = posts[k + 1] - 0.07, gap = c - a, win = holes.find((o) => o.x > a && o.x < c);
        if (win) { const lo = y0 + 0.27, hi = win.y - 0.1; if (s.upper === "close") for (const u of [0.33, 0.67]) b.bar([a + gap * u, (lo + hi) / 2, zz - 0.03], [0.1, hi - lo, 0.1], oak, "timber", bv); else if (r() < 0.7) { b.strut([a, lo, zz - 0.035], [c, hi, zz - 0.035], 0.1, 0.08, oak, "timber", bv); b.strut([a, hi, zz - 0.04], [c, lo, zz - 0.04], 0.1, 0.08, oak, "timber", bv); } }
        else if (gap > 0.16) { if (s.upper === "close" && gap > 0.4) { const c2 = Math.floor(gap / 0.32); for (let j = 1; j <= c2; j++) b.bar([a + (gap * j) / (c2 + 1), (y0 + y1) / 2, zz - 0.03], [0.1, f.h - 0.4, 0.1], oak, "timber", bv); } else { b.bar([(a + c) / 2, sill - 0.05, zz - 0.03], [gap + 0.06, 0.12, 0.1], oak, "timber", bv); if (gap > 0.3) { const dir = k === 0 ? 1 : -1; b.strut([dir > 0 ? a : c, sill + 0.02, zz - 0.04], [dir > 0 ? c : a, y1 - 0.25, zz - 0.04], 0.12, 0.08, oak, "timber", bv); } } }
      }
      b.fine(() => { for (const x of posts) for (const yy of [y0 + 0.2, y1 - 0.12]) for (const dx of [-0.035, 0.035]) b.bar([x + dx, yy, zz + 0.085], [0.026, 0.026, 0.03], "#1d1613", "timber"); });
    } else {
      const c = s.upper === "brick" ? pick(r, BRICK) : baseCol, mt: Mat = s.upper === "brick" ? "brick" : baseMat;
      wall(b, -hw, hw, y0, y1, zz, holes, c, mt, 0.24);
      b.bar([0, y0, zz + 0.03], [w + 0.06, 0.13, 0.14], stone, "rock", { bev: 0.03, seg: 4 });
      for (const o of holes) {
        casement(b, o, zz - 0.06, dark, lit(), 2); b.bar([o.x, o.y - 0.07, zz + 0.04], [o.w + 0.3, 0.12, 0.26], stone, "rock", { bev: 0.025 });
        if (o.arch) voussoirs(b, o, zz + 0.03, stone, 0.2); else b.bar([o.x, o.y + o.h + 0.1, zz + 0.01], [o.w + 0.36, 0.2, 0.14], stone, "rock", { bev: 0.025 });
        if (i < 3 && !out && b.t() < 0.35) windowBox(b, o.x, o.y + 0.04, zz + 0.25, o.w + 0.1);
        if (r() < 0.4) shutters(b, o, zz + 0.02, pick(r, ["#3c4436", "#35403f", "#5a2a26", "#3d2b20"]));
      }
      quoins(b, w, y0, y1, zz, stone);
    }
    if (out) balcony(b, 0, y0 + 0.16, zz, Math.min(w - 0.6, 3.2), oak);
  });

  // roof
  const over = 0.42; let ridge = 0;
  if (s.roof === "eaves") {
    ridge = 2.6 + r() * 1.1; const zr = -d / 2 + zf * 0.5;
    slope(b, w + 0.24, [0, top - 0.24, zf + over], [0, top + ridge, zr], slate, true);
    b.poly([[-w / 2 - 0.12, top, -d], [w / 2 + 0.12, top, -d], [w / 2 + 0.12, top + ridge, zr], [-w / 2 - 0.12, top + ridge, zr]], slate, "slate", [0, top, zr]);
    for (const sd of [-1, 1]) { b.poly([[(sd * w) / 2, top - 0.05, zf], [(sd * w) / 2, top - 0.05, -d], [(sd * w) / 2, top + ridge - 0.1, zr]], s.upper === "brick" ? pick(r, BRICK) : wash, s.upper === "brick" ? "brick" : "plaster", [0, top, zr], 0.7); b.strut([sd * (w / 2 + 0.13), top - 0.3, zf + over], [sd * (w / 2 + 0.13), top + ridge, zr], 0.05, 0.22, oak, "timber", { bev: 0.01 }); }
    const nr = Math.round(w / 0.45); for (let i = 0; i < nr; i++) b.bar(M(-w / 2 + (w * (i + 0.5)) / nr, top + ridge + 0.02 + r() * 0.02, zr, Math.PI / 4), [w / nr - 0.02, 0.2, 0.2], "#4a4a48", "rock", { bev: 0.05 });
    b.poly([[-w / 2, top - 0.04, zf], [w / 2, top - 0.04, zf], [w / 2, top - 0.22, zf + over], [-w / 2, top - 0.22, zf + over]], dark, "timber", [0, top + 1, zf], 0.5);
    b.fine(() => { const c = Math.round(w / 0.5); for (let i = 0; i <= c; i++) b.bar(M(-w / 2 + 0.08 + ((w - 0.16) * i) / c, top - 0.18, zf + 0.18, 0.32), [0.08, 0.1, 0.42], oak, "timber"); });
    // gutter and downpipe
    b.bar([0, top - 0.3, zf + over + 0.05], [w + 0.2, 0.09, 0.12], IRON, "iron", { bev: 0.035, seg: 4 });
    for (let k = 0; k < (s.dormers ?? 0); k++) dormer(b, (((k + 0.5) / s.dormers! - 0.5) * w) * 0.9, top + ridge * 0.2, zf + over - ((zf + over - zr) * (ridge * 0.2 + 0.24)) / (ridge + 0.24), oak, wash, slate, r() < 0.6 ? 0.8 : 0);
  } else {
    ridge = w * (0.72 + r() * 0.16); const hw = w / 2, face = s.roof === "steps" ? baseCol : s.upper === "brick" ? pick(r, BRICK) : wash, mt: Mat = s.roof === "steps" ? baseMat : s.upper === "brick" ? "brick" : "plaster", zg = s.roof === "steps" ? zf : zf - 0.03;
    b.poly([[-hw, top, zg], [hw, top, zg], [0, top + ridge, zg]], face, mt, [0, top, zg - 1]);
    const verge = s.roof === "steps" ? -0.18 : 0.36, len = d + zf + verge;
    for (const sd of [-1, 1]) slopeSide(b, sd, hw + (s.roof === "steps" ? 0.05 : 0.22), top - 0.2, ridge + 0.24, zf + verge, len, slate);
    if (s.roof === "steps") {
      const n = 7; for (const sd of [-1, 1]) for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; b.bar([sd * hw * (1 - u), top + ridge * u + 0.12, zf - 0.14], [hw / n + 0.1, ridge / n + 0.34, 0.36], stone, "rock", { bev: 0.03 }); b.bar([sd * hw * (1 - u), top + ridge * u + 0.12 + ridge / n / 2 + 0.2, zf - 0.14], [hw / n + 0.18, 0.08, 0.46], stone, "rock", { bev: 0.02 }); }
      b.bar([0, top + ridge + 0.35, zf - 0.14], [0.34, 0.5, 0.38], stone, "rock", bv);
    } else {
      for (const sd of [-1, 1]) { b.strut([sd * (hw + 0.22), top - 0.24, zf + 0.34], [0, top + ridge + 0.02, zf + 0.34], 0.26, 0.06, oak, "timber", { bev: 0.015 }); if (s.upper !== "brick") b.strut([sd * (hw - 0.1), top + 0.02, zf], [sd * 0.05, top + ridge - 0.14, zf], 0.18, 0.1, oak, "timber", bv); b.fine(() => { for (let i = 1; i < 6; i++) { const u = i / 6; b.bar(M(sd * (hw + 0.22) * (1 - u), top - 0.24 + (ridge + 0.26) * u - 0.17, zf + 0.35, 0, 0, Math.PI / 4), [0.11, 0.11, 0.05], oak, "timber"); } }); }
      if (s.upper !== "brick") { b.bar([0, top + 0.02, zf], [w, 0.22, 0.14], oak, "timber", { bev: 0.02, seg: 4 }); b.bar([0, top + ridge * 0.62, zf], [w * 0.4, 0.15, 0.1], oak, "timber", bv); for (const x of [-w * 0.25, w * 0.25]) b.bar([x, top + ridge * 0.24, zf - 0.01], [0.13, ridge * 0.46, 0.08], oak, "timber", bv); b.bar([0, top + ridge * 0.8, zf], [0.15, ridge * 0.36, 0.1], oak, "timber", bv); }
      b.geo(lathe([[0, 0.5], [0.02, 0.48], [0.05, 0.3], [0.03, 0.22], [0.07, 0.12], [0.07, 0]], 6), oak, "timber", M(0, top + ridge + 0.1, zf + 0.33));
    }
    const o: Hole = { x: 0, y: top + ridge * 0.16, w: Math.min(0.95, w * 0.22), h: ridge * 0.36 }; if (o.h > 0.5) mounted(b, o, zg + 0.02, oak, lit());
  }
  const side = s.turret ? -s.turret : r() < 0.5 ? -1 : 1, cy = s.roof === "eaves" ? top + ridge * 0.55 : top + ridge * 0.1;
  stack(b, side * w * (s.roof === "eaves" ? 0.3 : 0.4), cy, s.roof === "eaves" ? -d / 2 + 0.4 : -1.7, s.roof === "eaves" ? ridge * 0.45 + 1.3 + r() * 0.7 : ridge * 0.9 + 0.9 + r() * 0.6, 0.7 + r() * 0.35, r() < 0.65, pots);
  if (s.turret) turret(b, s.turret * (w / 2 - 0.62), fl[1].y - 0.05, zf - 0.1, top + 1.3 + r() * 0.8, stone, slate, dark);
  // rain goods
  const px = -side * (w / 2 - 0.1); let last = 0;
  for (const f of fl) { b.bar([px, f.y + f.h / 2, f.z + 0.12], [0.085, f.h - 0.16, 0.085], IRON, "iron", { bev: 0.025 }); if (f.z > last) b.strut([px, f.y - 0.12, last + 0.12], [px, f.y + 0.1, f.z + 0.12], 0.085, 0.085, IRON, "iron", { bev: 0.025 }); last = f.z; b.fine(() => { for (const u of [0.25, 0.8]) b.bar([px, f.y + f.h * u, f.z + 0.1], [0.15, 0.05, 0.13], IRON, "iron"); }); }
  if (!s.balcony) b.hook("sign", [-px * 0.72, Math.max(3.45, fl[0].h + 0.2), fl[1]?.z ?? 0]);
  if (s.roof === "eaves") b.hook("ridge", [side * -w * 0.22, top + ridge + 0.1, -d / 2 + zf * 0.5]);
  b.warp = () => {}; b.shade = () => 1; b.backed = false;
}
function quoins(b: Mason, w: number, y0: number, y1: number, z: number, stone: string) {
  const n = Math.round((y1 - y0) / 0.32), h = (y1 - y0) / n;
  for (const sd of [-1, 1]) for (let i = 0; i < n; i++) { const l = i % 2 ? 0.46 : 0.27, dz = i % 2 ? 0.27 : 0.46; b.bar([sd * (w / 2 - l / 2 + 0.03), y0 + h * (i + 0.5), z - dz / 2 + 0.035], [l, h - 0.018, dz], stone, "rock", { bev: 0.022 }); }
}
/** Side slope of a gable that faces the lane. */
function slopeSide(b: Mason, sd: number, hw: number, y: number, h: number, z: number, len: number, slate: string) {
  const was = b.at, wb = b.backed; b.backed = false; b.at = was.clone(); const mid = z - len / 2;
  slope(b, len, [sd * hw, y, mid], [0, y + h, mid], slate, true, "z"); b.at = was; b.backed = wb;
}
function mounted(b: Mason, o: Hole, z: number, oak: string, lit: number) {
  b.pane(M(o.x, o.y + o.h / 2, z + 0.02), o.w, o.h, lit);
  for (const s of [-1, 1]) b.bar([o.x + (s * o.w) / 2, o.y + o.h / 2, z + 0.03], [0.1, o.h + 0.1, 0.12], oak, "timber", { bev: 0.015 });
  b.bar([o.x, o.y + o.h, z + 0.03], [o.w + 0.14, 0.1, 0.13], oak, "timber", { bev: 0.015 }); b.bar([o.x, o.y - 0.02, z + 0.06], [o.w + 0.2, 0.08, 0.2], oak, "timber", { bev: 0.015 }); b.bar([o.x, o.y + o.h / 2, z + 0.03], [0.055, o.h, 0.08], oak, "timber");
}
function dormer(b: Mason, x: number, y: number, z: number, oak: string, wash: string, slate: string, lit: number) {
  const w = 1.0, h = 0.95, g = 0.62, d = 1.7;
  b.poly([[x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x, y + h + g, z], [x - w / 2, y + h, z]], wash, "plaster", [x, y, z - 1]);
  for (const s of [-1, 1]) { b.poly([[x + (s * w) / 2, y, z], [x + (s * w) / 2, y + h, z], [x + (s * w) / 2, y + h, z - d], [x + (s * w) / 2, y, z - d * 0.3]], wash, "plaster", [x, y, z - 0.5], 0.7); b.poly([[x + s * (w / 2 + 0.16), y + h - 0.16, z + 0.2], [x, y + h + g + 0.05, z + 0.2], [x, y + h + g + 0.05, z - d - 0.4], [x + s * (w / 2 + 0.16), y + h - 0.16, z - d]], slate, "slate", [x, y, z - 0.5]); b.strut([x + s * (w / 2 + 0.17), y + h - 0.2, z + 0.2], [x, y + h + g + 0.04, z + 0.2], 0.14, 0.05, oak, "timber", { bev: 0.01 }); b.bar([x + s * (w / 2 - 0.05), y + h / 2, z + 0.01], [0.12, h, 0.09], oak, "timber", { bev: 0.015 }); }
  b.bar([x, y + h, z + 0.01], [w, 0.12, 0.09], oak, "timber", { bev: 0.015 });
  mounted(b, { x, y: y + 0.14, w: 0.66, h: 0.72 }, z + 0.02, oak, lit);
}
function turret(b: Mason, x: number, y: number, z: number, top: number, stone: string, slate: string, oak: string) {
  const R = 0.82, seg = 12; for (let i = 0; i < 5; i++) { const o = R * (0.34 + i * 0.155), yy = y - 0.92 + i * 0.2; b.geo(new CylinderGeometry(o + 0.05, o + 0.05, 0.1, seg), stone, "rock", M(x, yy + 0.05, z), 0.85); b.geo(new CylinderGeometry(o + 0.02, o - 0.09, 0.12, seg, 1, true), stone, "rock", M(x, yy - 0.05, z), 0.82); }
  b.geo(new SphereGeometry(0.15, 8, 6), stone, "rock", M(x, y - 1.08, z), 0.6);
  b.geo(new CylinderGeometry(R, R, top - y, seg, 3), stone, "ashlar", M(x, (top + y) / 2, z)); for (const yy of [y + 0.08, top - 0.08]) b.geo(new CylinderGeometry(R + 0.09, R + 0.06, 0.15, seg), stone, "rock", M(x, yy, z));
  const h = 2.5; for (let i = 0; i < 6; i++) { const u = i / 6, v = (i + 1) / 6, rr = (k: number) => (R + 0.26) * (1 - k) ** 1.12; b.geo(new CylinderGeometry(rr(v) + 0.012, rr(u) + 0.045, h / 6 + 0.05, seg, 1, i > 0), slate, "slate", M(x, top + (h * (i + 0.5)) / 6, z)); }
  b.geo(lathe([[0, 0.7], [0.015, 0.66], [0.02, 0.3], [0.07, 0.22], [0.02, 0.14], [0.05, 0]], 7), IRON, "iron", M(x, top + h - 0.1, z));
  const n = Math.floor((top - y) / 1.5); for (let i = 0; i < n; i++) { const a = -0.7 + i * 0.7, m = M(x, y + 0.9 + i * 1.45, z, 0, a).multiply(M(0, 0, R)); b.pane(m.clone().multiply(M(0, 0, 0.01)), 0.3, 0.72, 0.75); for (const s of [-1, 1]) b.bar(m.clone().multiply(M(s * 0.19, 0, 0)), [0.12, 0.86, 0.09], stone, "rock", { bev: 0.02 }); for (const s of [-1, 1]) b.bar(m.clone().multiply(M(0, s * 0.42, 0.01)), [0.5, 0.13, 0.13], stone, "rock", { bev: 0.02 }); b.fine(() => b.bar(m.clone().multiply(M(0, 0, 0.02)), [0.03, 0.72, 0.03], oak, "timber")); }
}

function ground(b: Mason, s: Spec, c: { y1: number; stone: string; baseCol: string; baseMat: Mat; oak: string; dark: string; slate: string }) {
  const { r } = b, { w } = s, hw = w / 2, sd = r() < 0.5 ? -1 : 1, leaf = pick(r, ["#3d2b20", "#2f3a36", "#4a2723", "#33302c", "#3c4436"]), floor = 0.36;
  const holes: Hole[] = [], plinth = (from: number, to: number) => { if (to - from > 0.15) { b.bar([(from + to) / 2, 0.2, 0.03], [to - from, 0.42, 0.16], c.stone, "rock", { bev: 0.04 }); } };
  if (s.ground === "barn") {
    const gate: Hole = { x: sd * w * 0.06, y: 0.1, w: 2.7, h: 3.3, arch: 0.6 }; const slits: Hole[] = [-1, 1].map((k) => ({ x: gate.x + k * 2.02, y: 1.55, w: 0.16, h: 0.95 })).filter((h) => Math.abs(h.x) < hw - 0.75); wall(b, -hw, hw, 0, c.y1, 0, [gate, ...slits], c.baseCol, "ashlar", 0.42);
    for (const h of slits) { b.pane(M(h.x, h.y + h.h / 2, -0.3), h.w, h.h, 0.6); for (const k of [-1, 1]) b.bar([h.x + k * 0.17, h.y + h.h / 2, 0.01], [0.18, h.h + 0.2, 0.1], c.stone, "rock", { bev: 0.02 }); b.bar([h.x, h.y - 0.08, 0.03], [0.6, 0.14, 0.18], c.stone, "rock", { bev: 0.02 }); b.bar([h.x, h.y + h.h + 0.09, 0.02], [0.6, 0.18, 0.14], c.stone, "rock", { bev: 0.02 }); }
    b.bar([0, 0.24, 0.05], [w, 0.5, 0.18], c.stone, "rock", { bev: 0.05, k: 0.8 }); b.bar([0, 3.92, 0.04], [w, 0.14, 0.16], c.stone, "rock", { bev: 0.03, seg: 4 });
    b.fine(() => { for (const x of [-hw * 0.62, hw * 0.62]) for (const t of [0.785, -0.785]) b.bar(M(x, 3.55, 0.04, 0, 0, t), [0.42, 0.05, 0.03], IRON, "iron"); });
 voussoirs(b, gate, 0.02, c.stone, 0.34); quoins(b, w, 0, c.y1, 0, c.stone);
    for (const k of [-1, 1]) for (let i = 0; i < 6; i++) { const x = gate.x + k * (0.11 + i * 0.22), h = 3.24 - 0.6 * (1 - Math.sqrt(Math.max(0, 1 - ((x - gate.x) / 1.35) ** 2))); b.bar([x, 0.12 + h / 2, -0.36], [0.21, h, 0.07], c.dark, "timber", { bev: 0.012 }); }
    b.poly([[gate.x - 1.35, 0.1, -0.41], [gate.x + 1.35, 0.1, -0.41], [gate.x + 1.35, 3.4, -0.41], [gate.x - 1.35, 3.4, -0.41]], "#0c0a09", "plain", [0, 0, -2]);
    b.fine(() => { for (const k of [-1, 1]) { for (const y of [0.55, 1.6, 2.55]) { b.bar([gate.x + k * 0.72, y, -0.31], [1.15, 0.09, 0.02], IRON, "iron", { bev: 0.005 }); for (let i = 0; i < 6; i++) b.bar([gate.x + k * (0.25 + i * 0.19), y, -0.295], [0.035, 0.035, 0.025], "#383b3f", "iron"); } b.geo(new TorusGeometry(0.09, 0.016, 5, 14), IRON, "iron", M(gate.x + k * 0.14, 1.35, -0.27, 0.2)); } });
    for (const k of [-1, 1]) { const x = k * (hw - 0.34); b.bar([x, 1.0, 0.26], [0.62, 2.0, 0.56], c.stone, "rock", { bev: 0.04 }); b.bar([x, 2.5, 0.16], [0.56, 1.4, 0.36], c.stone, "rock", { bev: 0.04 }); for (const [y, z, l] of [[2.08, 0.32, 0.5], [3.24, 0.18, 0.38]]) b.bar(M(x, y, z, 0.75), [0.6, 0.08, l], c.stone, "rock", { bev: 0.02 }); }
    // hoist beam, wheel, rope and a sack that nobody has fetched down
    b.bar([gate.x, c.y1 + 1.25, 0.65], [0.2, 0.22, 2.1], c.oak, "timber", { bev: 0.02 }); b.geo(new CylinderGeometry(0.17, 0.17, 0.08, 14).rotateZ(Math.PI / 2), IRON, "iron", M(gate.x, c.y1 + 1.0, 1.55)); b.bar([gate.x, c.y1 - 0.12, 1.7], [0.03, 2.1, 0.03], "#8a7650", "cloth");
    b.geo(lathe([[0, 0.02], [0.2, 0], [0.27, 0.16], [0.24, 0.4], [0.08, 0.55], [0.14, 0.64], [0, 0.62]], 10), "#7d6d4f", "cloth", M(gate.x, c.y1 - 1.75, 1.7)); b.strut([gate.x, c.y1 + 0.55, 0], [gate.x, c.y1 + 1.15, 0.85], 0.14, 0.14, c.oak, "timber", { bev: 0.02 });
    wallLight(b, gate.x + sd * -1.95, 2.75, 0.02); return;
  }
  if (s.ground === "passage") {
    const o: Hole = { x: sd * (hw - 1.32), y: 0, w: 1.75, h: 2.7, arch: 0.72 }, dx = -sd * hw * 0.42; holes.push(o); const dh: Hole = { x: dx, y: floor, w: 0.98, h: 2.1, arch: 0.22 }; holes.push(dh);
    wall(b, -hw, hw, 0, c.y1, 0, holes, c.baseCol, c.baseMat, 0.24); voussoirs(b, o, 0.03, c.stone, 0.3); voussoirs(b, dh, 0.03, c.stone, 0.18); door(b, dx, floor, 0, 0.96, 2.06, leaf, c.stone, 0.22, 0.8);
    b.mark(o.x - 0.3, true); b.mark(o.x + 0.3, true); const l = o.x - o.w / 2, rr = o.x + o.w / 2, D = 5.2;
    for (let i = 0; i < 4; i++) { const za = -0.2 - (i * D) / 4, zb = za - D / 4, k = [0.42, 0.55, 0.6, 0.35][i]; for (const [x, q] of [[l, l - 1], [rr, rr + 1]]) b.poly([[x, 0, za], [x, 0, zb], [x, 2.05, zb], [x, 2.05, za]], c.baseCol, "ashlar", [q, 1, za], k * 0.8); b.poly([[l, 2.05, za], [o.x, 2.72, za], [o.x, 2.72, zb], [l, 2.05, zb]], c.baseCol, "brick", [l, 4, za], k * 0.8); b.poly([[rr, 2.05, za], [o.x, 2.72, za], [o.x, 2.72, zb], [rr, 2.05, zb]], c.baseCol, "brick", [rr, 4, za], k * 0.8); if (i % 2) b.bar([o.x, 2.3, za], [o.w, 0.16, 0.16], c.oak, "timber"); }
    b.pane(M(o.x, 1.36, -D - 0.2), o.w, 2.75, 1, ALLEY); b.poly([[l, 0.09, 0.3], [rr, 0.09, 0.3], [rr, 0.09, -D - 0.2], [l, 0.09, -D - 0.2]], "#45433f", "ashlar", [o.x, -1, -1], 0.6);
    lantern(b, M(o.x, 2.02, -1.5)); b.bar([o.x, 2.45, -1.5], [0.02, 0.4, 0.02], IRON, "iron"); const v = b.place(new Vector3(o.x, 1.95, -1.4)); lamps.push({ x: v.x, y: v.y, z: v.z, color: "#ffa152", power: 3.5 });
    plinth(sd > 0 ? -hw : rr + 0.02, sd > 0 ? dx - 0.75 : dx - 0.75); plinth(dx + 0.75, sd > 0 ? l - 0.02 : hw); quoins(b, w, 0.4, c.y1, 0, c.stone);
    b.bar([l - 0.12, 0.45, 0.16], [0.3, 0.9, 0.34], c.stone, "rock", { bev: 0.07 }); b.bar([rr + 0.12, 0.45, 0.16], [0.3, 0.9, 0.34], c.stone, "rock", { bev: 0.07 });
    if (r() < 0.8) wallLight(b, dx + sd * 0.85, 2.35, 0.02); garnish(b, hw, holes, c.y1); return;
  }
  if (s.ground === "stair") { stair(b, s, c, sd, leaf); return; }
  const dx = sd * (hw - 0.92), dh: Hole = { x: dx, y: floor, w: 1.02, h: 2.12, arch: s.base === "stone" ? 0.24 : undefined }; holes.push(dh);
  const bw = w - 2.35, bx = -sd * (hw - 0.3 - bw / 2);
  if (s.ground === "bay") holes.push({ x: bx, y: 0.86, w: bw, h: 1.52 });
  else { const n = bw > 1.7 ? 2 : 1; for (let i = 0; i < n; i++) holes.push({ x: bx + ((i + 0.5) / n - 0.5) * bw, y: 1.12, w: 0.82, h: 1.2, arch: s.base === "stone" ? 0.18 : undefined }); }
  wall(b, -hw, hw, 0, c.y1, 0, holes, c.baseCol, c.baseMat, 0.24); door(b, dx, floor, 0, 1.0, 2.08, leaf, c.stone, dh.arch ?? 0, r() < 0.7 ? 0.9 : 0);
  if (dh.arch) voussoirs(b, dh, 0.03, c.stone, 0.2); else { b.bar([dx, floor + 2.12 + 0.13, 0.02], [1.5, 0.26, 0.18], c.oak, "timber", { bev: 0.025 }); for (const k of [-1, 1]) b.bar([dx + k * 0.57, floor + 1.05, 0.02], [0.14, 2.12, 0.14], c.oak, "timber", { bev: 0.02 }); }
  if (s.ground === "bay") bay(b, bx, 0.86, 0, bw, 1.52, c.dark, c.stone, s.theme ?? 0);
  else for (const o of holes.slice(1)) { casement(b, o, -0.06, c.dark, 0.7 + r() * 0.4, 2); b.bar([o.x, o.y - 0.07, 0.05], [o.w + 0.32, 0.13, 0.28], c.stone, "rock", { bev: 0.03 }); if (o.arch) voussoirs(b, o, 0.03, c.stone, 0.2); else b.bar([o.x, o.y + o.h + 0.1, 0.02], [o.w + 0.4, 0.2, 0.16], c.stone, "rock", { bev: 0.025 }); if (r() < 0.6) shutters(b, o, 0.03, leaf); }
  plinth(sd > 0 ? -hw : dx + 0.78, sd > 0 ? dx - 0.78 : hw); quoins(b, w, 0.4, c.y1, 0, c.stone);
  if (r() < 0.45) { for (const k of [-1, 1]) bracket(b, dx + k * 0.62, floor + 2.55, 0.02, 0.5, 0.42, c.oak); slope(b, 1.65, [dx, floor + 2.52, 0.72], [dx, floor + 2.95, 0.02], c.slate, true); } else wallLight(b, dx - sd * 0.78, 2.3, 0.02);
  garnish(b, hw, holes, c.y1);
}
/** Stone steps climbing the front to a door above a cellar. */
function stair(b: Mason, s: Spec, c: { y1: number; stone: string; baseCol: string; baseMat: Mat; oak: string; dark: string }, sd: number, leaf: string) {
  const hw = s.w / 2, n = 9, up = 0.2, high = n * up, dx = sd * (hw - 0.78), from = dx - sd * 0.66, run = Math.min(0.29, (s.w - 1.55) / n), dh: Hole = { x: dx, y: high, w: 1.0, h: 2.1, arch: 0.22 }, win: Hole = { x: -sd * hw * 0.4, y: high + 0.55, w: 0.86, h: 1.25, arch: 0.16 }, low: Hole = { x: -sd * (hw - 0.62), y: 1.1, w: 0.5, h: 0.6 };
  wall(b, -hw, hw, 0, c.y1, 0, [dh, win, low], c.baseCol, c.baseMat, 0.24); quoins(b, s.w, 0.2, c.y1, 0, c.stone); voussoirs(b, dh, 0.03, c.stone, 0.2); voussoirs(b, win, 0.03, c.stone, 0.18); door(b, dx, high, 0, 0.98, 2.06, leaf, c.stone, 0.22, 0.8); casement(b, win, -0.06, c.dark, 0.9, 2); casement(b, low, -0.06, c.dark, 0.7, 2);
  b.bar([dx, high / 2, 0.42], [1.34, high, 0.84], c.stone, "ashlar", { bev: 0.02, k: 0.85 }); b.bar([dx, high - 0.03, 0.44], [1.42, 0.09, 0.92], c.stone, "rock", { bev: 0.025 });
  for (let i = 1; i < n; i++) { const x = from - sd * run * (i - 0.5), h = high - i * up; b.bar([x, h / 2, 0.42], [run, h, 0.8], c.stone, "ashlar", { k: 0.82 }); b.bar([x - sd * 0.015, h - 0.025, 0.43], [run + 0.05, 0.055, 0.86], c.stone, "rock", { bev: 0.015 }); }
  // the cellar hatch, and an iron rail with a lamp on the newel
  for (let i = 0; i < 4; i++) b.bar([dx - 0.3 + i * 0.2, 0.68, 0.85], [0.19, 1.16, 0.04], c.dark, "timber", { bev: 0.008 }); b.bar([dx, 1.32, 0.86], [1.0, 0.14, 0.08], c.stone, "rock", { bev: 0.02 }); b.fine(() => { for (const y of [0.4, 0.95]) b.bar([dx, y, 0.88], [0.76, 0.05, 0.014], IRON, "iron"); });
  const foot = from - sd * run * (n - 1); b.strut([from, high + 0.9, 0.8], [foot, 1.02, 0.8], 0.035, 0.035, IRON, "iron"); b.strut([dx + sd * 0.62, high + 0.9, 0.8], [from, high + 0.9, 0.8], 0.035, 0.035, IRON, "iron");
  for (let i = 0; i <= n; i++) { const x = i ? from - sd * run * (i - 0.5) : dx + sd * 0.6, y = i ? high - i * up : high; b.bar([x, y + 0.48, 0.8], [0.022, 0.96, 0.022], IRON, "iron"); if (i < 4) b.bar([dx + sd * (0.4 - i * 0.24), high + 0.45, 0.8], [0.02, 0.9, 0.02], IRON, "iron"); }
  wallLight(b, dx - sd * 0.8, high + 1.75, 0.02, 7); foliage(b, [dx + sd * 0.42, high, 0.62], [0.3, 0.5, 0.3], 30, undefined, BLOOMS[1]); b.mark(foot, true);
}

/** Plain bulk behind the front row, so the lane sits in a deep town. */
function hind(b: Mason, w: number, h: number) {
  const { r } = b, d = 5, c = pick(r, STONE), g = w * (0.6 + r() * 0.35), s = pick(r, SLATE), hw = w / 2, turn = r() < 0.5, dark = 0.72;
  for (const [x, z, q] of [[-hw, 0, 1], [hw, 0, 1]] as const) b.poly([[x, 0, z], [x, 0, -d], [x, h, -d], [x, h, z]], c, "rock", [0, 1, -d / 2], dark * q);
  b.poly([[-hw, 0, 0], [hw, 0, 0], [hw, h, 0], [-hw, h, 0]], c, "rock", [0, 0, -1], dark);
  if (turn) { b.poly([[-hw, h, 0], [hw, h, 0], [0, h + g, 0]], c, "plaster", [0, h, -1], dark); for (const k of [-1, 1]) b.poly([[k * (hw + 0.3), h - 0.3, 0.3], [0, h + g, 0.3], [0, h + g, -d], [k * (hw + 0.3), h - 0.3, -d]], s, "slate", [0, h - 1, -1]); }
  else { b.poly([[-hw - 0.2, h - 0.3, 0.4], [hw + 0.2, h - 0.3, 0.4], [hw + 0.1, h + g, -d / 2], [-hw - 0.1, h + g, -d / 2]], s, "slate", [0, h - 1, -1]); for (const k of [-1, 1]) b.poly([[k * hw, h, 0], [k * hw, h + g, -d / 2], [k * hw, h, -d]], c, "rock", [0, h, -1], dark); }
  const cx = (r() - 0.5) * w * 0.6; b.bar([cx, h + g + 0.3, -d / 2], [0.8, 2.2, 0.6], pick(r, BRICK), "brick"); for (const k of [-1, 1]) b.geo(new CylinderGeometry(0.1, 0.13, 0.5, 6), "#5f463a", "rock", M(cx + k * 0.2, h + g + 1.6, -d / 2));
  for (let i = 0; i < 4; i++) if (r() < 0.55) b.pane(M((i % 2 ? 1 : -1) * w * 0.23, h - 1.5 - Math.floor(i / 2) * 2.6, 0.03), 0.7, 1.0, 0.4 + r() * 0.3);
}

/** A room carried over the lane on braced beams. */
function overhead(b: Mason, s: number, y: number) {
  const { r } = b, p = beside(s, 0), c = beside(s, 5), oak = "#393029", L = 11.4, D = 2.3, H = 2.15, hd = D / 2;
  b.at = M(p.x, y, p.z, 0, Math.atan2(-(c.z - p.z), c.x - p.x)); b.warp = (v) => { v.y += 0.22 * (1 - (v.x / 5.7) ** 2) + v.x * 0.02 + Math.sin(v.x * 1.4) * 0.025; };
  b.shade = (v) => 0.6 + 0.4 * smooth(-0.1, 0.7, v.y);
  b.poly([[-L / 2, 0, hd], [0, 0, hd], [0, 0, -hd], [-L / 2, 0, -hd]], "#2a2019", "timber", [0, 1, 0], 0.7, "x"); b.poly([[L / 2, 0, hd], [0, 0, hd], [0, 0, -hd], [L / 2, 0, -hd]], "#2a2019", "timber", [0, 1, 0], 0.7, "x");
  for (const z of [-0.95, 0, 0.95]) b.bar([0, -0.16, z], [L, 0.32, 0.26], oak, "timber", { bev: 0.03, seg: 6 }); b.fine(() => { for (let i = 0; i < 15; i++) b.bar([-5 + i * 0.714, 0.02, 0], [0.13, 0.13, D + 0.24], oak, "timber", { bev: 0.015 }); });
  for (const f of [1, -1]) {
    const was = b.at; b.at = was.clone().multiply(M(0, 0, 0, 0, f > 0 ? 0 : Math.PI)); const holes: Hole[] = [-3.6, -1.8, 0, 1.8, 3.6].map((x) => ({ x, y: 0.72, w: 1.05, h: 0.98 }));
    const w0 = b.warp; b.warp = (v) => { v.x *= f; w0(v); v.x *= f; };
    wall(b, -L / 2, L / 2, 0, H, hd - 0.05, holes, WASH[2], "plaster", 0.14); b.bar([0, 0.12, hd], [L, 0.22, 0.14], oak, "timber", { bev: 0.02, seg: 6 }); b.bar([0, H - 0.08, hd], [L, 0.2, 0.14], oak, "timber", { bev: 0.02, seg: 6 }); b.bar([0, 0.64, hd], [L, 0.12, 0.12], oak, "timber", { bev: 0.02, seg: 6 });
    holes.forEach((o, i) => { casement(b, o, hd, oak, [0.9, 0, 0.7, 0.9, 0.25][i], 2); for (const k of [-1, 1]) b.bar([o.x + k * 0.6, H / 2, hd - 0.01], [0.15, H - 0.2, 0.12], oak, "timber", { bev: 0.02 }); b.strut([o.x - 0.5, 0.2, hd - 0.03], [o.x + 0.5, 0.6, hd - 0.03], 0.09, 0.07, oak, "timber"); });
    for (const k of [-1, 1]) { b.strut([k * 5.2, -1.75, hd - 0.2], [k * 3.1, -0.28, hd - 0.2], 0.24, 0.24, oak, "timber", { bev: 0.03 }); b.bar([k * 5.25, -1.1, hd - 0.2], [0.26, 2.0, 0.26], oak, "timber", { bev: 0.03 }); b.bar([k * 5.25, -2.2, hd - 0.2], [0.44, 0.28, 0.42], STONE[0], "rock", { bev: 0.05 }); }
    slope(b, L, [0, H - 0.12, hd + 0.3], [0, H + 1.35, 0], SLATE[2], true);
    b.warp = w0; b.at = was;
  }
  for (let i = 0; i < 24; i++) b.bar(M(-L / 2 + (L * (i + 0.5)) / 24, H + 1.38, 0, Math.PI / 4), [L / 24 - 0.02, 0.18, 0.18], "#4a4a48", "rock", { bev: 0.04 });
  b.bar([r() * 0.6 - 0.9, -0.62, 0.3], [0.02, 0.6, 0.02], IRON, "iron"); const m = M(-0.6, -1.12, 0.3); lantern(b, m); const v = b.place(new Vector3(-0.6, -1.12, 0.3)); lamps.push({ x: v.x, y: v.y, z: v.z, color: "#ffa152", power: 7 });
  b.warp = () => {}; b.shade = () => 1;
}

type Lot = { side: -1 | 1; from: number; list: Spec[] };
const H = (w: number, floors: number, base: Spec["base"], upper: Spec["upper"], roof: Spec["roof"], groundKind: Spec["ground"], more: Partial<Spec> = {}): Spec => ({ w, floors, base, upper, roof, ground: groundKind, ...more });
/** Every plot, front to back. Shops fill the gaps. */
const LOTS: Lot[] = [
  { side: -1, from: 1.2, list: [H(4.2, 3, "stone", "timber", "gable", "bay", { theme: 3, end: -1 }), H(3.6, 4, "rock", "stone", "steps", "door", { end: 1 })] },
  { side: -1, from: 19, list: [H(4.6, 3, "stone", "timber", "eaves", "bay", { turret: 1, theme: 0 }), H(3.8, 3, "brick", "brick", "gable", "bay", { theme: 1 }), H(4.7, 3, "rock", "close", "eaves", "passage", { dormers: 2 }), H(3.9, 4, "stone", "stone", "steps", "door", { balcony: true })] },
  { side: -1, from: 46, list: [H(6.2, 2, "rock", "timber", "gable", "barn"), H(3.5, 4, "stone", "stone", "steps", "bay", { theme: 2, balcony: true }), H(4.6, 3, "rock", "timber", "eaves", "passage", { dormers: 1 }), H(3.7, 4, "stone", "close", "gable", "bay", { theme: 4 })] },
  { side: -1, from: 74, list: [H(4.5, 3, "stone", "timber", "gable", "bay", { theme: 5 }), H(4.0, 3, "brick", "brick", "eaves", "stair", { dormers: 1 }), H(4.5, 4, "rock", "close", "gable", "bay", { theme: 1 })] },
  { side: 1, from: 1.2, list: [H(4.7, 3, "rock", "close", "eaves", "passage", { dormers: 2, end: 1 }), H(4.1, 4, "stone", "timber", "gable", "bay", { theme: 4 }), H(3.6, 4, "rock", "stone", "steps", "door", { balcony: true }), H(4.4, 3, "brick", "brick", "eaves", "bay", { theme: 2, dormers: 1 }), H(4.0, 3, "stone", "timber", "gable", "bay", { theme: 1 })] },
  { side: 1, from: 32, list: [H(4.0, 4, "stone", "stone", "steps", "door", { balcony: true }), H(6.1, 2, "rock", "close", "gable", "barn"), H(4.1, 3, "stone", "timber", "eaves", "bay", { theme: 3, dormers: 2 }), H(3.8, 4, "brick", "timber", "gable", "bay", { theme: 0 })] },
  { side: 1, from: 60, list: [H(4.2, 4, "rock", "stone", "steps", "stair"), H(4.7, 3, "stone", "timber", "eaves", "bay", { turret: -1, theme: 2 }), H(4.3, 3, "brick", "brick", "gable", "bay", { theme: 5 }), H(4.8, 3, "rock", "timber", "eaves", "passage", { dormers: 1 }), H(4.2, 4, "stone", "close", "gable", "bay", { theme: 0 }), H(4.8, 3, "rock", "timber", "eaves", "door", { dormers: 2 })] },
];
/** The way in: rubble retaining walls cut into the hill, and winter trees. */
function approach(b: Mason) {
  const { r } = b;
  const off = (s: number) => 6.0 + Math.sin(s * 0.5) * 0.18, tall = (s: number) => 2.0 + Math.sin(s * 0.7) * 0.25 + 0.7 * smooth(-9, -1, s), up = (s: number, d: number) => tall(s) + 0.12 + d * 0.34 + Math.sin(s * 0.8 + d) * 0.25;
  for (const side of [-1, 1]) for (let i = 0; i < 15; i++) {
    const s = -1.0 - i * 1.9, p = beside(s, side * off(s)), c = streetAt(s), h = tall(s); b.shade = (v) => 0.42 + 0.58 * smooth(0, 1.6, v.y); b.at = new Matrix4();
    const P = (q: number, d: number, y: number): V3 => { const w = beside(q, side * (off(q) + d)); return [w.x, y, w.z]; }, s0 = s - 0.95, s1 = s + 0.95, deep = beside(s, side * 12);
    b.poly([P(s0, 0, -0.1), P(s1, 0, -0.1), P(s1, 0.2, tall(s1)), P(s0, 0.2, tall(s0))], "#4f4c45", "rock", [deep.x, 0, deep.z], 0.7);
    for (const [d0, d1] of [[0.25, 3], [3, 7], [7, 14]]) b.poly([P(s0, d0, up(s0, d0)), P(s1, d0, up(s1, d0)), P(s1, d1, up(s1, d1)), P(s0, d1, up(s0, d1))], "#191c13", "bark", [p.x, -30, p.z]);
    b.at = M(p.x, 0, p.z, 0, Math.atan2(c.x - p.x, c.z - p.z));
    const rows = Math.round(h / 0.27); for (let j = 0; j < rows; j++) { let x = -1 - (j % 2) * 0.2; while (x < 0.95) { const w = 0.2 + r() * r() * 0.75, y = (h * (j + 0.5)) / rows + (r() - 0.5) * 0.05; const put = () => b.bar(M(x + w / 2, y, -0.07 - (y / h) * 0.2 + r() * 0.06, -0.09, (r() - 0.5) * 0.06, (r() - 0.5) * 0.07), [w - 0.02, (h / rows) * (0.82 + r() * 0.26), 0.3], pick(r, ["#55524b", "#48463f", "#5e5a4f", "#43463a", "#4f4b43", "#3d4133"]), "rock", { bev: b.q === 2 ? 0.035 : 0 }); if (b.q === 0) b.fine(() => { if (j % 2) put(); }); else b.fine(put); x += w; } }
    for (let k = 0; k < 3; k++) b.bar(M(-0.64 + k * 0.64, h + 0.05, -0.26, 0, (r() - 0.5) * 0.08, (r() - 0.5) * 0.07), [0.6, 0.15, 0.52], pick(r, ["#56534a", "#4c4d42"]), "rock", { bev: 0.04 });
    b.fine(() => { for (let k = 0; k < [6, 16, 34][b.q]; k++) { const x = (r() - 0.5) * 1.9, z = -0.5 - r() * 1.4, l = 0.16 + r() * 0.3, a = r() * 6, y = h + 0.1 - z * 0.3; b.poly([[x, y, z], [x + Math.cos(a) * 0.03, y, z + Math.sin(a) * 0.03], [x + (r() - 0.5) * 0.25, y + l, z + 0.12 * r()]], pick(r, ["#3a3f28", "#4a4630", "#30351f"]), "plain", [x, y, z - 1]); } });
    if (i % 2 === 0) { const y = h + 0.6 + r(), z = -1.6 - r() * 2.4, limb = (x: number, yy: number, zz: number, a: number, e: number, l: number, w: number, n: number) => { const dx = Math.cos(a) * Math.cos(e) * l, dy = Math.sin(e) * l, dz = Math.sin(a) * Math.cos(e) * l; b.strut([x, yy, zz], [x + dx, yy + dy, zz + dz], w, w, "#2b2621", "bark", { bev: w * 0.3 }); if (n) for (let q = 0; q < (n > 2 ? 3 : 2); q++) limb(x + dx * 0.97, yy + dy * 0.97, zz + dz * 0.97, a + (r() - 0.5) * 2.4 + q * 2.1, Math.max(0.1, e - 0.15 - r() * 0.45), l * (0.6 + r() * 0.2), w * 0.6, n - 1); }; limb(0, y - 1.4, z, r() * 6, 1.4, 2.5 + r(), 0.3, b.q === 0 ? 3 : 4); }
  }
  b.shade = () => 1;
}

/** All the glass in the lane, in one draw: rooms with depth behind leaded lights. */
function glass(list: Pane[]) {
  const n = list.length, pos = new Float32Array(n * 12), nor = new Float32Array(n * 12), uv = new Float32Array(n * 8), info = new Float32Array(n * 20), idx = new Uint32Array(n * 6), a = new Vector3(), c = new Vector3(), info2 = new Float32Array(n * 8);
  list.forEach((p, i) => {
    a.copy(p.p[1]).sub(p.p[0]); c.copy(p.p[3]).sub(p.p[0]); a.cross(c).normalize();
    p.p.forEach((v, k) => { const j = i * 4 + k; v.toArray(pos, j * 3); a.toArray(nor, j * 3); uv[j * 2] = (k === 1 || k === 2 ? 0.5 : -0.5) * p.w; uv[j * 2 + 1] = (k > 1 ? 0.5 : -0.5) * p.h; info.set([p.w, p.h, p.seed, p.lit], j * 4); info2[j * 2] = p.kind; });
    idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
  });
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(pos, 3)); g.setAttribute("normal", new BufferAttribute(nor, 3)); g.setAttribute("uv", new BufferAttribute(uv, 2)); g.setAttribute("aInfo", new BufferAttribute(info.slice(0, n * 16), 4)); g.setAttribute("aKind", new BufferAttribute(info2, 2)); g.setIndex(new BufferAttribute(idx, 1));
  const mat = new ShaderMaterial({
    uniforms: { uTime: time },
    vertexShader: `attribute vec4 aInfo; attribute vec2 aKind; varying vec2 vP; varying vec3 vN, vW; flat varying vec4 vI; flat varying float vK; void main(){ vP = uv; vI = aInfo; vK = aKind.x; vN = normal; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uTime; varying vec2 vP; varying vec3 vN, vW; flat varying vec4 vI; flat varying float vK; ${NOISE}
float bx(vec2 p, vec2 c, vec2 h){ vec2 d = abs(p - c) - h; return max(d.x, d.y); }
void main(){ vec3 n = normalize(vN), v = normalize(vW - cameraPosition), t = normalize(cross(vec3(0., 1., 0.), n)); vec3 d = vec3(dot(v, t), v.y, max(.12, -dot(v, n))); vec2 sz = vI.xy, p = vP; float s = vI.z, lit = vI.w, far = length(vW - cameraPosition);
  float fl = 1. + .05 * sin(uTime * (3. + s * 4.) + s * 60.) + .04 * sin(uTime * 11.3 + s * 90.); vec3 c;
  if (vK > 1.5 && vK < 2.5) { vec2 q = p / sz; float f = exp(-dot(q * vec2(4.2, 2.4), q * vec2(4.2, 2.4))); c = vec3(.55, .2, .05) * (.5 + .5 * fl) + vec3(4.2, 2.1, .7) * f * fl; gl_FragColor = vec4(c, 1.); return; }
  if (vK > 2.5) { vec2 q = p / sz; float g = exp(-pow(abs(q.x + .1) * 2.4, 2.) - pow((q.y + .12) * 2.2, 2.)); c = mix(vec3(.02, .028, .042), vec3(.09, .06, .035), g); float st = step(.5, fract(q.y * 14.)) * step(q.y, -.2); c *= 1. - .3 * st; c += vec3(1.6, .75, .22) * exp(-dot((q - vec2(.12, .16)) * vec2(9., 13.), (q - vec2(.12, .16)) * vec2(9., 13.))) * fl; gl_FragColor = vec4(c, 1.); return; }
  // each quarry of old glass sits at its own small angle
  float dia = step(.45, s); vec2 g = dia > .5 ? vec2(p.x + p.y * .72, p.x - p.y * .72) / .15 : p / vec2(.145, .19); vec2 id = floor(g), f = fract(g); vec2 j = vec2(h21(id + s * 7.), h21(id + s * 13.)) - .5;
  float fine = (1. - smoothstep(9., 22., far)) * step(vK, .5); float came = max(smoothstep(.43, .47, abs(f.x - .5)), smoothstep(.43, .47, abs(f.y - .5))) * fine;
  // oak mullion and transom: thick enough to be seen from the far end of the lane
  { vec2 k = sz.x > 1.15 && vK > .5 ? vec2(sz.x / max(2., floor(sz.x / .42 + .5)), sz.y / 3.) : vec2(sz.x > .95 ? sz.x / 3. : sz.x * .5, sz.y * .5); vec2 q = abs(fract((p + sz * .5) / k + .5) - .5) * k, w = vec2(.021, .017) + fwidth(p) * .35; came = max(vK > .5 ? 0. : came, max(1. - smoothstep(w.x * .7, w.x, q.x), 1. - smoothstep(w.y * .7, w.y, q.y)));
    // far off the leading is only a tone
    if (vK < .5) came = max(came, (1. - fine) * .16); }
  vec2 ray = d.xy / d.z + j * .16 * fine * (vK > .5 ? 0. : 1.); 
  float D = .7 + s * .6; vec2 b = p + ray * D, m = p + ray * .28;
  // the room: a candle or two, a beam, shelves, whoever is in
  vec2 cd = vec2((h21(vec2(s, 1.)) - .5) * sz.x * .9, -.12 * sz.y); float gl = exp(-dot(b - cd, b - cd) * 2.1), hot = exp(-dot(b - cd, b - cd) * 38.);
  vec3 room = vec3(.36, .145, .038) * (.45 + .65 * vnoise(b * 3. + s * 30.)) + vec3(1.35, .60, .17) * gl; room += vec3(3.2, 1.7, .6) * hot;
  float sh = 0.; for (int i = 0; i < 2; i++) { float y = (.12 + float(i) * .34) * sz.y; float bk = step(b.y, y + .05 + .13 * h21(vec2(floor(b.x * 13.), s * 9. + float(i)))) * step(y, b.y); sh = max(sh, max(smoothstep(.025, .015, abs(b.y - y)), bk)); }
  room *= 1. - .62 * sh * step(.3, h21(vec2(s, 4.))); room *= mix(1., .35, smoothstep(.0, .02, b.y - sz.y * .62));
  // drapes hang close to the glass
  float dr = smoothstep(-.02, .02, abs(m.x) - sz.x * (.30 + .1 * h21(vec2(s, 5.))) + .03 * sin(m.y * 7.)); room = mix(room, room * vec3(.42, .24, .18) * (.7 + .5 * sin(m.x * 60. + sin(m.y * 5.))), dr * step(.4, s) * step(vK, .5));
  if (s > .78 && vK < .5) { float x = m.x - .25 * sz.x * sin(uTime * .16 + s * 80.); float body = min(length((vec2(x, m.y - .02)) * vec2(1.15, .95)) - .11, length(vec2(x, m.y + .5) * vec2(.95, .62)) - .24); room *= mix(.08, 1., smoothstep(-.01, .05, body)); }
  if (vK > .5) { b = p + ray * .9; vec2 lc = vec2(cd.x * .6, sz.y * .34), lr = (b - lc) * vec2(.8, 1.); float g0 = exp(-dot(lr, lr) * 2.6), g1 = exp(-dot(lr, lr) * 60.);
    room = vec3(.20, .075, .02) + vec3(.95, .43, .12) * g0 + vec3(3.4, 1.9, .7) * g1; float bay_ = fract(b.x / .62 + s) * .62; float up = fract(b.y / .36 + .2) * .36, row = floor(b.y / .36 + .2); float jar = floor(b.x * 9.), jh = .10 + .16 * h21(vec2(jar, row + s * 9.));
    float dark = max(step(up, .022), max(step(bay_, .035), step(up, jh) * step(.16, fract(b.x * 9.)))); room *= mix(1., .32, dark * step(b.y, sz.y * .22));
    // goods stood close behind the glass, nearly black against the candle
    vec2 nr = p + ray * .22; float fy = nr.y + sz.y * .5, cell = floor(nr.x / .21 + s * 7.), cx = (fract(nr.x / .21 + s * 7.) - .5) * .21, r1 = h21(vec2(cell, s * 31.)), tall = sz.y * (.12 + .24 * r1), wide = (.045 + .05 * h21(vec2(cell, 9.))) * mix(1., .45, smoothstep(tall * .55, tall * .8, fy) * step(.4, r1)); float thing = smoothstep(.006, -.006, abs(cx) - wide) * smoothstep(.006, -.006, fy - tall) * step(.2, r1); float hang = step(.72, h21(vec2(cell, 3.))) * smoothstep(.006, -.006, length(vec2(cx, (fy - sz.y * .82) * .7)) - .05); room *= 1. - .86 * max(thing, hang); room *= smoothstep(-.62, -.2, p.y / sz.y) * .6 + .4; }
  float dust = vnoise(p * 9. + s * 50.) * .5 + vnoise(p * 31. + s * 20.) * .5; float edge = smoothstep(0., .13, min(sz.x * .5 - abs(p.x), sz.y * .5 - abs(p.y)));
  c = room * lit * fl * (.62 + .38 * edge) * (.8 + .4 * (h21(id + 3.) - .5) * fine) * (.72 + .5 * dust);
  // sky in the glass
  vec3 nn = normalize(n + (t * j.x + vec3(0., j.y, 0.)) * .22), rf = reflect(v, nn); float fr = .05 + .95 * pow(1. - max(0., dot(-v, nn)), 5.); vec3 sky = mix(vec3(.05, .065, .095), vec3(.13, .17, .25), smoothstep(-.05, .6, rf.y));
  c += sky * fr * 1.3 + vec3(.004, .005, .007) * (1. - lit); c = mix(c, vec3(.012, .012, .014) + sky * .1, came * .92);
  gl_FragColor = vec4(c, 1.); ${OUT} }`,
  });
  const mesh = new Mesh(g, mat); mesh.frustumCulled = false; return { mesh, mat };
}

export function makeHouses(q: Quality): Actor & { /** Chooses detail for a camera at this point along the alley. */ near(s: number): void; pots: Chimney[]; glows: Glow[] } {
  const object = new Group(), r = rng("lane-3"), b = new Mason(q, r), pots: Chimney[] = [], span = 12, piles = new Map<number, Pile>();
  const go = (s: number, side = 1) => { const k = Math.floor(s / span) * 2 + (side > 0 ? 1 : 0); let p = piles.get(k); if (!p) piles.set(k, (p = pile())); b.out = p; };
  const settle = (s: number, off: number) => { go(s, off); const p = beside(s, off), c = streetAt(s); b.at = M(p.x, 0, p.z, 0, Math.atan2(c.x - p.x, c.z - p.z) + (r() - 0.5) * 0.05); };
  fronts.marks = b.marks; fronts.hooks = []; fronts.spill = []; b.t = rng("trim");
  for (const lot of LOTS) { let s = lot.from; for (const spec of lot.list) { settle(s + spec.w / 2, lot.side * (5.3 + r() * 0.3)); const list: V3[] = []; house(b, spec, list); for (const p of list) pots.push({ x: p[0], y: p[1], z: p[2], hue: r() }); s += spec.w + 0.06; } }
  for (const side of [-1, 1]) for (let s = 3; s < 106; s += 5.6 + r() * 1.6) { settle(s, side * (s > 87 ? 9 + r() * 2 : 12 + r() * 1.6)); hind(b, 5 + r() * 1.6, 8.5 + r() * 5); }
  for (const [s, y] of [[34, 6.7], [62.2, 7.1]]) { go(s); overhead(b, s, y); }
  go(-6); approach(b);

  const blocks: { near: Mesh[]; mid: BufferGeometry[]; fine: BufferGeometry[]; far: Mesh | null; away: BufferGeometry | null; dim: BufferGeometry | null; from: number; to: number }[] = [], paint = toy("#ffffff", { vertex: true, rim: 0.08, wetness: 0.8 });
  const lay = (s: Sink) => { const g = s.geometry(); if (!g) return null; const m = new Mesh(g, paint); if (s.grain === "z") m.rotation.x = Math.PI / 2; if (s.grain === "x") m.rotation.z = -Math.PI / 2; m.receiveShadow = true; object.add(m); return m; };
  for (const [k, p] of piles) {
    const near = [p.y, p.z, p.x].flatMap((k) => lay(k) ?? []), far = lay(p.far), from = Math.floor(k / 2) * span, fine = near.map((m) => m.geometry);
    let away: BufferGeometry | null = null, dim: BufferGeometry | null = null; if (far) { const whole = far.geometry; whole.computeBoundingSphere(); far.geometry = away = plainer(whole, [0.13, 0.09, 0.06][q]); dim = plainer(whole, [0.26, 0.19, 0.13][q]); }
    blocks.push({ near, fine, mid: fine.map((g) => { g.computeBoundingSphere(); return plainer(g, [0.08, 0.05, 0.046][q]); }), far, away, dim, from, to: from + span });
  }
  piles.clear();
  const w = glass(b.panes); object.add(w.mesh);
  const own: Material[] = [w.mat], crisp = [3, 9, 2.5][q], keen = [-99, -99, -7][q], dimmed = [18, 24, 22][q];
  return {
    object, pots, glows: b.glows, update() {},
    near(s) { for (const c of blocks) { const close = c.from - s < crisp && c.to > s - 2; c.near.forEach((m, i) => { m.visible = close; m.geometry = c.from - s < keen ? c.fine[i] : c.mid[i]; }); if (c.far && c.away && c.dim) { c.far.visible = !close && c.to > s - 2; c.far.geometry = c.from - s > dimmed ? c.dim : c.away; } } },
    dispose() { for (const c of blocks) for (const g of [...c.fine, ...c.mid, c.away, c.dim]) g?.dispose(); sweep(object as Object3D, own); },
  };
}
