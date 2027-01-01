/** What every companion file needs. */
import { BufferAttribute, BufferGeometry, Color, type Vector3 } from "three";
import type { Prop } from "../contracts";
import type { Motes, Rig } from "./rig";
import type { At, Follow } from "./rig";
import { smooth, type Paint, type Vec } from "./shapes";

export type Pet = { rig: Rig; seat: Prop["seat"]; motes?: Motes; /** go is the smoothed speed in m/s, step the distance-driven gait phase */ update(dt: number, t: number, go: number, step: number): void; stride: number };
export const TAU = Math.PI * 2;
export const both = [-1, 1] as const;
export type Side = (typeof both)[number];

/** Blends flat colours by rules, darkest detail last. Colours are made once, not per vertex. */
export function blend(base: string, ...rules: readonly (readonly [string, (p: Vector3, n: Vector3) => number])[]): Paint {
  const b = new Color(base), list = rules.map(([c, f]) => [new Color(c), f] as const);
  return (p, n, out) => { out.copy(b); for (const [c, f] of list) { const k = f(p, n); if (k > 0) out.lerp(c, Math.min(1, k)); } };
}
/** 1 at a point, 0 a radius away. */
export const near = (p: Vector3, x: number, y: number, z: number, r: number) => smooth(r, r * 0.35, Math.hypot(p.x - x, p.y - y, p.z - z));

/** A curved sheet from a function of u (-1..1) and v (0..1). Both faces show. */
export function sheet(nu: number, nv: number, at: (u: number, v: number) => Vec): BufferGeometry {
  const pos: number[] = [], idx: number[] = [], g = new BufferGeometry();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...at((i / nu) * 2 - 1, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
/** The u, v of a sheet from its vertex order, for aEx. */
export function sheetUV(nu: number, nv: number): () => [number, number] {
  let k = 0;
  return () => { const i = k % (nu + 1), j = Math.floor(k / (nu + 1)) % (nv + 1); k++; return [(i / nu) * 2 - 1, j / nv]; };
}
/** One long flight or tail feather, rooted at `at` and pointing down its own -Y; `r` turns it. */
export function quill(rig: Rig, follow: Follow, at: Vec, r: Vec, long: number, wide: number, paint: Paint, bars: number, seed: number, bow = 0.12, place: At = {}) {
  const nv = Math.max(2, rig.n(5)), uv = sheetUV(2, nv);
  rig.add("skin", sheet(2, nv, (u, v) => [u * wide * 0.5, -v * long, -(1 - u * u) * -wide * 0.10 - bow * long * v * v]), paint, follow, { p: at, r, grain: 1, kind: "feather", ex: () => { const [u, v] = uv(); return [u, v, bars, seed]; }, ...place });
}
