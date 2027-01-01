/**
 * Living bodies. A creature is described as muscles and bones (ellipsoids and tapering limbs that
 * melt into each other), then skinned with one continuous mesh whose vertices already know which
 * bones they follow. Feathers, scales and fur are planted on that mesh afterwards.
 */
import { Euler, Matrix3, Matrix4, type Bone } from "three";
import type { Vec } from "./shapes";

export type Muscle = {
  bone: Bone; at: Vec;
  /** A limb running to here, thinning from r to r2. */ to?: Vec; r?: number; r2?: number;
  /** An ellipsoid with these radii instead. */ size?: Vec; turn?: Vec;
  /** How softly it melts into what came before, in metres. */ k?: number;
  /** Carves instead of adding: eye sockets, nostrils, a mouth. */ cut?: boolean;
};
export type Flesh = { pos: Float32Array; nor: Float32Array; bone: Bone[][]; weight: number[][]; idx: number[]; count: number };

type Ready = Muscle & { inv: Matrix3 | null; k: number };
function distance(m: Ready, x: number, y: number, z: number): number {
  let px = x - m.at[0], py = y - m.at[1], pz = z - m.at[2];
  if (m.size) {
    if (m.inv) { const e = m.inv.elements, a = e[0] * px + e[3] * py + e[6] * pz, b = e[1] * px + e[4] * py + e[7] * pz; pz = e[2] * px + e[5] * py + e[8] * pz; px = a; py = b; }
    const [a, b, c] = m.size, k0 = Math.hypot(px / a, py / b, pz / c), k1 = Math.hypot(px / (a * a), py / (b * b), pz / (c * c));
    return k1 < 1e-9 ? -Math.min(a, b, c) : (k0 * (k0 - 1)) / k1;
  }
  const r = m.r ?? 0.02;
  if (!m.to) return Math.hypot(px, py, pz) - r;
  const bx = m.to[0] - m.at[0], by = m.to[1] - m.at[1], bz = m.to[2] - m.at[2];
  const t = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  px -= bx * t; py -= by * t; pz -= bz * t;
  return Math.hypot(px, py, pz) - (r + ((m.r2 ?? r) - r) * t);
}

type Kept = { pos: Float32Array; nor: Float32Array; bone: number[][]; weight: number[][]; idx: number[]; count: number };
const kept = new Map<string, Kept>();
/** Skins the muscles. `cell` is the mesh size in metres. A creature is only ever sculpted once; the next one like it is a copy. */
export function flesh(muscles: readonly Muscle[], cell: number): Flesh {
  const bones: Bone[] = []; for (const m of muscles) if (!bones.includes(m.bone)) bones.push(m.bone);
  const key = JSON.stringify([cell, muscles.map(({ bone, ...m }) => [bones.indexOf(bone), m])]), copy = (k: Kept): Flesh => ({ pos: k.pos.slice(), nor: k.nor.slice(), bone: k.bone.map((l) => l.map((i) => bones[i])), weight: k.weight.map((l) => l.slice()), idx: k.idx.slice(), count: k.count });
  let k = kept.get(key);
  if (!k) { const f = sculpt(muscles, cell); kept.set(key, (k = { ...f, bone: f.bone.map((l) => l.map((b) => bones.indexOf(b))) })); }
  return copy(k);
}
function sculpt(muscles: readonly Muscle[], cell: number): Flesh {
  const list: Ready[] = muscles.map((m) => ({ ...m, k: m.k ?? 0.02, inv: m.turn ? new Matrix3().setFromMatrix4(new Matrix4().makeRotationFromEuler(new Euler(m.turn[0], m.turn[1], m.turn[2]))).transpose() : null }));
  const at = (x: number, y: number, z: number) => {
    let d = 1e3;
    for (const m of list) {
      const e = distance(m, x, y, z);
      if (m.cut) { const h = Math.max(m.k - Math.abs(d + e), 0) / m.k; d = Math.max(d, -e) + h * h * m.k * 0.25; }
      else { const h = Math.max(m.k - Math.abs(d - e), 0) / m.k; d = Math.min(d, e) - h * h * m.k * 0.25; }
    }
    return d;
  };
  const lo = [1e3, 1e3, 1e3], hi = [-1e3, -1e3, -1e3];
  for (const m of list) if (!m.cut) for (const p of m.to ? [m.at, m.to] : [m.at]) for (let i = 0; i < 3; i++) {
    const r = (m.size ? Math.max(...m.size) : Math.max(m.r ?? 0.02, m.r2 ?? 0)) + cell * 2.2 + m.k * 0.25; lo[i] = Math.min(lo[i], p[i] - r); hi[i] = Math.max(hi[i], p[i] + r);
  }
  const B = 4, n = lo.map((l, i) => Math.ceil((hi[i] - l) / cell / B) * B + 1), [nx, ny, nz] = n, field = new Float32Array(nx * ny * nz).fill(1), id = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  // Only look closely where the surface could be.
  const reach = cell * B * 1.25, live: [number, number, number][] = [];
  for (let k = 0; k < nz - 1; k += B) for (let j = 0; j < ny - 1; j += B) for (let i = 0; i < nx - 1; i += B) {
    if (Math.abs(at(lo[0] + (i + B / 2) * cell, lo[1] + (j + B / 2) * cell, lo[2] + (k + B / 2) * cell)) > reach) continue;
    live.push([i, j, k]);
    for (let c = 0; c <= B; c++) for (let b = 0; b <= B; b++) for (let a = 0; a <= B; a++) { const q = id(i + a, j + b, k + c); if (field[q] === 1) field[q] = at(lo[0] + (i + a) * cell, lo[1] + (j + b) * cell, lo[2] + (k + c) * cell); }
  }
  const vert = new Map<number, number>(), pos: number[] = [], idx: number[] = [];
  const corner = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1], edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]] as const;
  for (const [i0, j0, k0] of live) for (let k = k0; k < k0 + B; k++) for (let j = j0; j < j0 + B; j++) for (let i = i0; i < i0 + B; i++) {
    const c = id(i, j, k); let x = 0, y = 0, z = 0, hits = 0;
    for (const [a, b] of edges) {
      const u = field[c + corner[a]], v = field[c + corner[b]];
      if (u < 0 === v < 0) continue;
      const t = u / (u - v); hits++;
      x += (a & 1) + ((b & 1) - (a & 1)) * t; y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
    }
    if (!hits) continue;
    vert.set(c, pos.length / 3); pos.push(lo[0] + (i + x / hits) * cell, lo[1] + (j + y / hits) * cell, lo[2] + (k + z / hits) * cell);
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    const A = vert.get(a), B2 = vert.get(b), C = vert.get(c), D = vert.get(d);
    if (A === undefined || B2 === undefined || C === undefined || D === undefined) return;
    if (flip) idx.push(A, C, B2, A, D, C); else idx.push(A, B2, C, A, C, D);
  };
  for (const c of vert.keys()) {
    const s = field[c] < 0, X = 1, Y = nx, Z = nx * ny;
    if (s !== field[c + X] < 0) quad(c - Y - Z, c - Z, c, c - Y, !s);
    if (s !== field[c + Y] < 0) quad(c - X - Z, c - X, c, c - Z, !s);
    if (s !== field[c + Z] < 0) quad(c - X - Y, c - Y, c, c - X, !s);
  }
  const count = pos.length / 3, P = new Float32Array(pos), N = new Float32Array(pos.length), bone: Bone[][] = [], weight: number[][] = [], e = cell * 0.35;
  for (let i = 0; i < count; i++) {
    let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], gx = 0, gy = 1, gz = 0;
    for (let pass = 0; pass < 2; pass++) {
      const d = at(x, y, z); gx = at(x + e, y, z) - d; gy = at(x, y + e, z) - d; gz = at(x, y, z + e) - d;
      const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
      if (!pass) { const s = Math.max(-cell * 0.5, Math.min(cell * 0.5, d)); x -= gx * s; y -= gy * s; z -= gz * s; }
    }
    P.set([x, y, z], i * 3); N.set([gx, gy, gz], i * 3);
    const pull = new Map<Bone, number>();
    for (const m of list) if (!m.cut) { const w = Math.exp(-Math.max(-0.004, distance(m, x, y, z)) * (2.2 / Math.max(0.012, m.k))); if (w > (pull.get(m.bone) ?? 0)) pull.set(m.bone, w); }
    const top = [...pull].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((s, t) => s + t[1], 0) || 1;
    bone.push(top.map((t) => t[0])); weight.push(top.map((t) => t[1] / sum));
  }
  return { pos: P, nor: N, bone, weight, idx, count };
}
