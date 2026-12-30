/** Shared joinery for the three selling shops: baked geometry, living cloth, signs, glows and springs. */
import {
  BufferAttribute, CanvasTexture, CatmullRomCurve3, Color, CustomBlending, DoubleSide, ExtrudeGeometry, Group,
  IcosahedronGeometry, InstancedBufferAttribute, InstancedBufferGeometry, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial,
  OneFactor, OneMinusSrcAlphaFactor, Path, PlaneGeometry, Quaternion, ShaderMaterial, Shape, ShapeGeometry, Sphere, SphereGeometry,
  SplineCurve, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector2, Vector3, Vector4, Euler,
  type BufferGeometry, type ColorRepresentation, type MeshStandardMaterial,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries, toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Building, Quality } from "../contracts";
import { PALETTE, mergeToy, toyOwn, type Part, type ToyOptions } from "../toy";

export type V3 = [number, number, number];
export const seg = (q: Quality, n: number, min = 3) => Math.max(min, Math.round(n * [0.55, 0.92, 1.25][q]));
export const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Position, Euler rotation, scale. */
export function M(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx): Matrix4 {
  return new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz)), new Vector3(sx, sy, sz));
}

/* ---------- geometry baking ---------- */
export type Tint = (p: Vector3, c: Color) => void;
/** Writes the direction and size of an idle sway into xyz and its phase into w. */
export type Sway = (p: Vector3, out: Vector4) => void;
export type AddOptions = { tint?: Tint; sway?: Sway; /** 0 painted wood, 1 polished metal */ shine?: number };

/** Collects pieces in nested frames, then bakes them into one draw call. It owns the geometry it is given. */
export class Bag {
  private parts: Part[] = [];
  private opts: (AddOptions | undefined)[] = [];
  private frames: Matrix4[] = [new Matrix4()];
  constructor(readonly q: Quality) {}
  in(frame: Matrix4, build: () => void) {
    this.frames.push(this.frames[this.frames.length - 1].clone().multiply(frame));
    build();
    this.frames.pop();
  }
  add(geo: BufferGeometry, color: ColorRepresentation, at?: Matrix4, o?: AddOptions) {
    const m = this.frames[this.frames.length - 1].clone();
    this.parts.push({ geo, color, at: at ? m.multiply(at) : m });
    this.opts.push(o);
    return this;
  }
  /** `ground` paints violet dusk into everything near the paving. */
  build(o: { warp?: (p: Vector3) => void; ground?: boolean } = {}): BufferGeometry {
    const geo = mergeToy(this.parts);
    const pos = geo.attributes.position, col = geo.attributes.color;
    const sway = new Float32Array(pos.count * 4), shine = new Float32Array(pos.count);
    const p = new Vector3(), c = new Color(), w = new Vector4();
    let i = 0;
    this.parts.forEach((part, n) => {
      const opt = this.opts[n], end = i + (part.geo.index?.count ?? part.geo.attributes.position.count);
      for (; i < end; i++) {
        p.fromBufferAttribute(pos, i);
        c.fromBufferAttribute(col, i);
        opt?.tint?.(p, c);
        if (o.ground) {
          const k = smooth(-0.1, 1.3, p.y);
          c.r *= 0.6 + 0.4 * k; c.g *= 0.52 + 0.48 * k; c.b *= 0.78 + 0.22 * k;
        }
        col.setXYZ(i, c.r, c.g, c.b);
        if (opt?.sway) { w.set(0, 0, 0, 0); opt.sway(p, w); w.toArray(sway, i * 4); }
        shine[i] = opt?.shine ?? 0;
        if (o.warp) { o.warp(p); pos.setXYZ(i, p.x, p.y, p.z); }
      }
      part.geo.dispose();
    });
    geo.setAttribute("sway", new BufferAttribute(sway, 4));
    geo.setAttribute("shine", new BufferAttribute(shine, 1));
    geo.computeBoundingSphere();
    this.parts = []; this.opts = [];
    return geo;
  }
}

/** Work in the same frame of the painted bag and the lit bag. */
export function both(a: Bag, b: Bag, at: Matrix4, build: () => void) {
  a.in(at, () => b.in(at, build));
}

/** The house toy material, plus baked idle sway and polished metal, all in a single draw call. */
export function living(time: { value: number }, o: ToyOptions = {}): MeshStandardMaterial {
  const m = toyOwn("#ffffff", { vertex: true, rough: 0.66, ...o });
  const dress = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    dress.call(m, s, r);
    s.uniforms.uTime = time;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 sway; attribute float shine; uniform float uTime; varying float vShine; varying float vFold;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
float swing = uTime * 1.7 + sway.w; transformed += sway.xyz * sin(swing); vShine = shine;
vFold = cos(swing) * min(1., length(sway.xyz) * 6.);`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vShine; varying float vFold;")
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .3, vShine); diffuseColor.rgb *= 1. + vFold * .16;")
      .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, .35, vShine);")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
float gleam = smoothstep(.25, .75, normal.y * .75 - normal.x * .35 + normal.z * .12) * .34 + smoothstep(.55, .95, -normal.y + normal.x * .4) * .22;
totalEmissiveRadiance += diffuseColor.rgb * vec3(1.15, 1., .95) * gleam * vShine;`);
  };
  m.customProgramCacheKey = () => "toy-living-1";
  return m;
}
export function solid(geo: BufferGeometry, mat: MeshStandardMaterial): Mesh {
  const m = new Mesh(geo, mat);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/* ---------- shapes ---------- */
export const rbox = (q: Quality, w: number, h: number, d: number, r = 0.08) =>
  new RoundedBoxGeometry(w, h, d, q === 2 ? 2 : 1, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const ball = (q: Quality, r: number, detail = 12) => new SphereGeometry(r, seg(q, detail, 6), seg(q, detail * 0.7, 4));
export const ring = (q: Quality, r: number, tube: number, n = 20) => new TorusGeometry(r, tube, seg(q, 7, 5), seg(q, n, 8));
/** A turned solid through [radius, height] points, softened by a spline. */
export function turned(q: Quality, pts: [number, number][], rows = 16, around = 24, soft = true): LatheGeometry {
  const v = pts.map(([r, y]) => new Vector2(r, y));
  const line = soft ? new SplineCurve(v).getPoints(seg(q, rows, 4)).map((p) => new Vector2(Math.max(0, p.x), p.y)) : v;
  return new LatheGeometry(line, seg(q, around, 8));
}
/** A lumpy pebble, bush or foam blob. */
export function lump(q: Quality, r: number, rough = 0.12, seed = 1, detail = q === 0 ? 1 : 2): BufferGeometry {
  const g = new IcosahedronGeometry(r, detail), p = g.attributes.position, v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const f = 2.6 / r;
    v.multiplyScalar(1 + rough * (Math.sin(v.x * f + seed) + Math.sin(v.y * f * 1.2 + seed * 2.3) + Math.sin(v.z * f * 0.9 + seed * 4.1)) * 0.5);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  // Icosahedra arrive unwelded, so round the normals from the centre.
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); g.attributes.normal.setXYZ(i, v.x, v.y, v.z); }
  return g;
}
/** A tube whose thickness changes along its length. */
export function vine(q: Quality, pts: V3[], radius: (u: number) => number, along = 14, around = 7): BufferGeometry {
  const curve = new CatmullRomCurve3(pts.map((p) => new Vector3(...p)));
  const n = seg(q, along, 4), m = seg(q, around, 5);
  const g = new TubeGeometry(curve, n, 1, m, false), pos = g.attributes.position, c = new Vector3(), v = new Vector3();
  for (let i = 0; i <= n; i++) {
    curve.getPointAt(i / n, c);
    const r = Math.max(0.001, radius(i / n));
    for (let j = 0; j <= m; j++) {
      const k = i * (m + 1) + j;
      v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
  }
  return g;
}
/** A closed, cupped leaf standing on the origin along +Y and facing +Z. */
export function leaf(q: Quality, length: number, width: (v: number) => number, o: { thick?: number; cup?: number; curl?: number; rows?: number; around?: number } = {}): BufferGeometry {
  const { thick = 0.08, cup = 0, curl = 0, rows = 6, around = 8 } = o;
  const nv = seg(q, rows, 3), nr = seg(q, around, 6);
  const g = new PlaneGeometry(1, 1, nr, nv), p = g.attributes.position;
  for (let j = 0; j <= nv; j++) {
    const v = j / nv, w = Math.max(0.002, width(v)), t = thick * Math.min(1, w * 5);
    for (let i = 0; i <= nr; i++) {
      const a = (-i / nr) * Math.PI * 2, x = Math.cos(a) * w;
      p.setXYZ(j * (nr + 1) + i, x, length * (v - 0.18 * Math.abs(curl) * v * v), Math.sin(a) * t + cup * x * x + curl * length * v * v);
    }
  }
  const idx = g.index;
  if (idx) for (let i = 0; i < idx.count; i += 3) { const a = idx.getX(i); idx.setX(i, idx.getX(i + 1)); idx.setX(i + 1, a); }
  g.computeVertexNormals();
  return g;
}
export function extrude(q: Quality, shape: Shape, depth: number, bevel = 0.05, curve = 10): BufferGeometry {
  const g = new ExtrudeGeometry(shape, { depth: Math.max(0.01, depth - bevel * 2), bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: q === 0 ? 1 : 2, curveSegments: seg(q, curve, 5) }).translate(0, 0, bevel);
  const soft = toCreasedNormals(g, 0.7);
  if (soft !== g) g.dispose();
  return soft;
}
export type Opening = "arch" | "round";
/** Arches stand on y = 0, round openings are centred on y = h / 2. */
export function outline(kind: Opening, w: number, h: number, grow = 0): Shape {
  const s = new Shape(), x = w / 2 + grow;
  if (kind === "round") { s.absellipse(0, h / 2, x, h / 2 + grow, 0, Math.PI * 2, false); return s; }
  const ry = Math.min(w * 0.5, h * 0.6);
  s.moveTo(-x, -grow); s.lineTo(x, -grow); s.lineTo(x, h - ry);
  s.absellipse(0, h - ry, x, ry + grow, 0, Math.PI, false);
  s.lineTo(-x, -grow);
  return s;
}
export function frame(q: Quality, kind: Opening, w: number, h: number, thick: number, depth: number, bevel = 0.06) {
  const s = outline(kind, w, h, thick);
  s.holes.push(new Path(outline(kind, w, h, bevel).getPoints(seg(q, kind === "round" ? 18 : 12, 6))));
  return extrude(q, s, depth, bevel, kind === "round" ? 18 : 13);
}

/* ---------- windows and doors ---------- */
export type WindowSpec = { kind: Opening; w: number; h: number; frame?: number; depth?: number; /** how far out the lit back wall sits */ back?: number; color: ColorRepresentation; hot?: string; warm?: string; bars?: number; sill?: boolean };
/** A deep bay: glowing back wall, chunky frame, optional glazing bars. Build goods in the same frame, z from 0.1 to depth. */
export function bay(b: Bag, glow: Bag, s: WindowSpec) {
  const q = b.q, d = s.depth ?? 0.4, f = s.frame ?? 0.18;
  b.add(frame(q, s.kind, s.w, s.h, f, d), s.color);
  const back = fan(q, s.kind, s.w, s.h);
  const hot = new Color(s.hot ?? "#fff0a8"), warm = new Color(s.warm ?? "#ff8f24");
  // Every third vertex is the middle of the fan, so the light pools there.
  let n = 0;
  glow.add(back, "#fff", M(0, 0, s.back ?? 0.05), { tint: (_, c) => { c.copy(n++ % 3 === 0 ? hot : warm); } });
  if (s.sill !== false) b.add(rbox(q, s.w + f * 2.8, 0.17, d + 0.2, 0.07), s.color, M(0, -f * 0.7, d * 0.55, 0, 0, 0.015));
  for (let i = 0; i < (s.bars ?? 0); i++) {
    const x = ((i + 1) / ((s.bars ?? 0) + 1) - 0.5) * s.w;
    b.add(vine(q, [[x, 0, d - 0.08], [x * 1.12, s.h * 0.5, d - 0.02], [x * 0.96, s.h * 0.97, d - 0.08]], () => 0.035, 4, 5), s.color);
  }
}
function fan(q: Quality, kind: Opening, w: number, h: number): BufferGeometry {
  const pts = outline(kind, w, h, 0.02).getPoints(seg(q, 14, 6)), out: number[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    if (a.distanceTo(b) < 1e-5) continue;
    out.push(0, h * 0.42, 0, a.x, a.y, 0, b.x, b.y, 0);
  }
  const g = new ShapeGeometry();
  g.setIndex(null);
  g.setAttribute("position", new BufferAttribute(new Float32Array(out), 3));
  g.deleteAttribute("normal"); g.deleteAttribute("uv");
  g.computeVertexNormals();
  return g;
}

export type DoorSpec = { kind: Opening; w: number; h: number; color: string; trim: string; metal?: string; depth?: number; peep?: "round" | "heart" | "moon"; knob?: 1 | -1 };
/** Plank door with straps, a big knob and a lit peephole, set in a chunky frame. */
export function door(b: Bag, glow: Bag, s: DoorSpec) {
  const q = b.q, d = s.depth ?? 0.5, metal = s.metal ?? PALETTE.gold, side = s.knob ?? 1;
  b.add(frame(q, s.kind, s.w, s.h, 0.24, d, 0.09), s.trim);
  const dark = new Color(s.color).multiplyScalar(0.55), light = new Color(s.color);
  b.add(extrude(q, outline(s.kind, s.w, s.h, 0.03), d * 0.5, 0.02), s.color, undefined, { tint: (p, c) => { c.copy(light).lerp(dark, 0.35 - 0.35 * smooth(0, 2, p.y)); } });
  const planks = 4;
  for (let i = 1; i < planks; i++) {
    const x = (i / planks - 0.5) * s.w, top = s.kind === "round" ? s.h / 2 + Math.sqrt(1 - (2 * x / s.w) ** 2) * s.h / 2 : s.h - Math.min(s.w / 2, s.h * 0.6) * (1 - Math.sqrt(1 - (2 * x / s.w) ** 2));
    const low = s.kind === "round" ? s.h - top : 0;
    b.add(rbox(q, 0.045, top - low - 0.04, 0.05, 0.02), dark, M(x, (top + low) / 2, d * 0.5));
  }
  for (const y of [0.2, 0.47]) {
    const reach = s.w * 0.52;
    b.add(vine(q, [[0, 0, 0], [reach * 0.6, 0.02, 0.02], [reach * 0.92, 0.1, 0.02], [reach, 0.2, 0.01]], (u) => 0.075 * (1 - u * 0.75), 7, 5), metal, M(side * -s.w * 0.44, s.h * y, d * 0.52, 0, side < 0 ? Math.PI : 0, 0, 1, 1, 0.6), { shine: 0.9 });
  }
  const kx = side * s.w * 0.3;
  b.add(turned(q, [[0.13, 0], [0.13, 0.03], [0.05, 0.07], [0.06, 0.13], [0.13, 0.18], [0.12, 0.27], [0, 0.31]], 10, 12), metal, M(kx, s.h * 0.42, d * 0.5, Math.PI / 2), { shine: 1 });
  const py = s.kind === "round" ? s.h * 0.71 : s.h * 0.72;
  b.add(ring(q, 0.23, 0.065, 16), metal, M(0, py, d * 0.54), { shine: 1 });
  glow.add(ball(q, 0.21, 10), "#ffd36a", M(0, py, d * 0.51, 0, 0, 0, 1, 1, 0.25));
}

/* ---------- garden and doorstep ---------- */
/** A worn, slightly crooked slab with rounded shoulders. */
export function slab(b: Bag, w: number, h: number, d: number, at: Matrix4, color: ColorRepresentation = PALETTE.stone) {
  b.add(turned(b.q, [[0, 0], [0.92, 0], [1, 0.25], [0.99, 0.7], [0.93, 0.95], [0.8, 1], [0, 1]], 9, 20, false), color, at.clone().multiply(M(0, 0, 0, 0, 0.3, 0, w / 2, h, d / 2)));
}
export type PotSpec = { pot: ColorRepresentation; leaf: ColorRepresentation; bloom: ColorRepresentation; seed?: number; kind?: "bush" | "bells" | "tongues" };
export function potted(b: Bag, at: Matrix4, s: PotSpec) {
  const q = b.q, seed = s.seed ?? 1;
  b.in(at, () => {
    b.add(turned(q, [[0, 0], [0.26, 0], [0.36, 0.14], [0.38, 0.32], [0.3, 0.44], [0.37, 0.5], [0.37, 0.56], [0.28, 0.56], [0, 0.5]], 14, 14), s.pot, undefined, { shine: 0.25 });
    const sway: Sway = (p, o) => { const k = Math.max(0, p.y - 0.5) * 0.035; o.set(k, 0, k * 0.4, seed + p.x); };
    const lc = new Color(s.leaf), hi = lc.clone().lerp(new Color("#a8ee00"), 0.55);
    if (s.kind === "tongues") {
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4 + seed, tall = 0.7 + ((i * 37 + seed * 11) % 10) * 0.05;
        b.add(leaf(q, tall, (v) => 0.12 * Math.sin(Math.PI * Math.min(1, v * 0.85 + 0.15)), { curl: 0.45, cup: 1.2, rows: 5, around: 6 }), i % 3 ? lc : hi, M(Math.sin(a) * 0.12, 0.48, Math.cos(a) * 0.12, 0.25, a, 0), { sway });
      }
    } else {
      b.add(lump(q, 0.4, 0.2, seed), lc, M(0, 0.78, 0, 0, seed, 0, 1, 0.85, 1), { sway, tint: (p, c) => { c.copy(lc).lerp(hi, smooth(0.6, 1.25, p.y)); } });
      b.add(lump(q, 0.26, 0.2, seed + 2, 1), hi, M(0.24, 0.98, 0.1), { sway });
    }
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4 + seed, r = 0.2 + (i % 3) * 0.1, y = 1.12 - r * 0.7 + (i % 2) * 0.08;
      if (s.kind === "bells") b.add(turned(q, [[0, 0.16], [0.07, 0.13], [0.09, 0.04], [0.14, 0]], 6, 8), s.bloom, M(Math.sin(a) * r * 1.15, y - 0.13, Math.cos(a) * r * 1.15, 0.5, a, 0), { sway });
      else b.add(ball(q, 0.085, 7), s.bloom, M(Math.sin(a) * r * 1.25, y, Math.cos(a) * r * 1.25), { sway });
    }
  });
}
/** A pear-shaped lamp with a cap and a loop. The caller adds the halo. */
export function lamp(b: Bag, glow: Bag, at: Matrix4, color: ColorRepresentation = "#ffcf6b", cap: ColorRepresentation = PALETTE.brass) {
  const q = b.q;
  b.in(at, () => {
    b.add(turned(q, [[0.17, 0.3], [0.2, 0.34], [0.1, 0.46], [0.03, 0.52], [0, 0.53]], 8, 10), cap, undefined, { shine: 1 });
    b.add(turned(q, [[0, -0.08], [0.09, -0.05], [0.12, 0.02], [0.13, 0.06]], 5, 10), cap, undefined, { shine: 1 });
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + 0.5, x = Math.sin(a), z = Math.cos(a);
      b.add(vine(q, [[x * 0.12, 0.04, z * 0.12], [x * 0.21, 0.16, z * 0.21], [x * 0.17, 0.33, z * 0.17]], () => 0.017, 4, 4), cap);
    }
  });
  glow.in(at, () => { glow.add(turned(q, [[0, 0.02], [0.11, 0.05], [0.175, 0.16], [0.15, 0.3], [0, 0.34]], 8, 12), color); });
}
/** A bent stick with a lit tip, for jars. */
export function twig(b: Bag, glow: Bag, at: Matrix4, len: number, wood: ColorRepresentation, tip: ColorRepresentation, bend = 0.1) {
  b.in(at, () => {
    b.add(vine(b.q, [[0, 0, 0], [bend, len * 0.35, 0], [-bend * 0.5, len * 0.7, bend * 0.3], [bend * 0.5, len, 0]], (u) => 0.062 * (1 - u * 0.5), 6, 5), wood);
    b.add(ball(b.q, 0.065, 6), PALETTE.gold, M(bend * 0.5, len * 0.97, 0, 0, 0, 0, 1, 0.5, 1), { shine: 1 });
  });
  glow.in(at, () => { glow.add(ball(b.q, 0.085, 9), tip, M(bend * 0.5, len + 0.07, 0, 0, 0, 0, 1, 1.3, 1)); });
}

/* ---------- sprites: halos, sparks and steam in one draw call ---------- */
export type Glimmer = { kind: "halo" | "spark" | "puff"; at: V3; size: number; color: ColorRepresentation; go?: V3; seed?: number; rate?: number; sway?: [number, number, number, number]; strength?: number };
export type Glimmers = { mesh: Mesh; power: { value: number }; dispose(): void };
export function glimmers(time: { value: number }, list: Glimmer[], reach: Sphere): Glimmers {
  const g = new InstancedBufferGeometry(), quad = new PlaneGeometry(2, 2), n = list.length;
  g.index = quad.index;
  g.setAttribute("position", quad.attributes.position);
  const at = new Float32Array(n * 3), go = new Float32Array(n * 3), col = new Float32Array(n * 4), data = new Float32Array(n * 4), sway = new Float32Array(n * 4), c = new Color();
  list.forEach((s, i) => {
    at.set(s.at, i * 3); go.set(s.go ?? [0, 0, 0], i * 3); c.set(s.color).toArray(col, i * 4); col[i * 4 + 3] = s.strength ?? 1;
    data.set([s.size, s.kind === "halo" ? 0 : s.kind === "spark" ? 1 : 2, s.seed ?? (i * 0.618) % 1, s.rate ?? 0.3], i * 4);
    sway.set(s.sway ?? [0, 0, 0, 0], i * 4);
  });
  g.setAttribute("aAt", new InstancedBufferAttribute(at, 3)); g.setAttribute("aGo", new InstancedBufferAttribute(go, 3));
  g.setAttribute("aCol", new InstancedBufferAttribute(col, 4)); g.setAttribute("aData", new InstancedBufferAttribute(data, 4));
  g.setAttribute("aSway", new InstancedBufferAttribute(sway, 4));
  g.instanceCount = n;
  g.boundingSphere = reach;
  const power = { value: 1 };
  const mat = new ShaderMaterial({
    uniforms: { uTime: time, uPower: power }, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec3 aAt, aGo; attribute vec4 aCol, aData, aSway; uniform float uTime, uPower;
varying vec2 vQ; varying vec4 vCol; varying float vKind;
void main(){ vec3 p = aAt + aSway.xyz * sin(uTime * 1.7 + aSway.w); float s = aData.x, a = 1., k = aData.y, l = fract(uTime * aData.w + aData.z), pull = 0.;
if (k < .5) { s *= 1. + .06 * sin(uTime * 2.3 + aData.z * 40.) + .04 * sin(uTime * 7.1 + aData.z * 90.); a = .55 + .25 * uPower; pull = .35; }
else if (k < 1.5) { p += aGo * l; p.y -= 1.9 * l * l; p.x += .12 * sin(l * 14. + aData.z * 30.); s *= (1. - l * .7) * (.7 + .3 * sin(uTime * 21. + aData.z * 60.)); a = smoothstep(0., .06, l) * (1. - l) * uPower; }
else { p += aGo * l + vec3(sin(l * 5. + aData.z * 20.) * .22, 0., cos(l * 4. + aData.z * 11.) * .15); s *= .4 + .75 * sqrt(l); a = smoothstep(0., .12, l) * (1. - smoothstep(.45, 1., l)); }
vec4 mv = modelViewMatrix * vec4(p, 1.); float unit = length(modelMatrix[0].xyz); mv.xy += position.xy * s * unit; mv.z += pull;
vQ = position.xy; vCol = vec4(aCol.rgb, a * aCol.a); vKind = k; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vQ; varying vec4 vCol; varying float vKind;
void main(){ float d = length(vQ), a; vec3 c = vCol.rgb; float cover = 0.;
if (d > 1.) discard;
if (vKind < .5) { a = pow(1. - d, 2.6) * .8; }
else if (vKind < 1.5) { a = pow(1. - d, 3.) * 1.5 + max(0., 1. - abs(vQ.x) * 9.) * max(0., 1. - abs(vQ.y)) + max(0., 1. - abs(vQ.y) * 9.) * max(0., 1. - abs(vQ.x)); c *= 1.1; }
else { a = smoothstep(1., .6, d) * .9; cover = 1.; c = mix(c * vec3(.62, .5, .9), c * 1.25, smoothstep(-.7, .6, vQ.y - vQ.x * .35)); }
gl_FragColor = vec4(c, 1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
a *= vCol.a; gl_FragColor = vec4(gl_FragColor.rgb * a, a * cover); }`,
  });
  const mesh = new Mesh(g, mat);
  mesh.renderOrder = 5;
  return { mesh, power, dispose() { g.dispose(); quad.dispose(); mat.dispose(); } };
}

/* ---------- movement ---------- */
/** A damped spring, stable up to the engine's largest step. */
export class Spring {
  v = 0; goal = 0;
  constructor(public x = 0, private stiff = 150, private damp = 9) {}
  step(dt: number) { this.v += ((this.goal - this.x) * this.stiff - this.v * this.damp) * dt; this.x += this.v * dt; return this.x; }
  kick(v: number) { this.v += v; }
}

/* ---------- signs ---------- */
export type SignSpec = { lines: string[]; w: number; h: number; board: Shape; color: string; ink: string; shade: string; face: string; /** where the letters sit, relative to the pivot */ y: number; thick?: number; extra?: (b: Bag) => void };
export type Sign = { group: Group; update(t: number, bounce: number): void; dispose(): void };
/** A board that hangs from its own origin, painted with fat, bouncing letters on both sides. */
export function sign(q: Quality, mat: MeshStandardMaterial, s: SignSpec): Sign {
  const group = new Group(), swing = new Group(), b = new Bag(q), thick = s.thick ?? 0.2;
  const base = new Color(s.color), hi = base.clone().lerp(new Color("#ffffff"), 0.12);
  b.add(extrude(q, s.board, thick, 0.06, 8), s.color, M(0, 0, -thick / 2), { tint: (p, c) => { c.copy(base).lerp(hi, smooth(s.y - s.h / 2, s.y + s.h / 2, p.y)); } });
  s.extra?.(b);
  const board = solid(b.build(), mat);
  const canvas = document.createElement("canvas");
  canvas.width = q === 0 ? 512 : 1024; canvas.height = Math.round((canvas.width * s.h) / s.w);
  paint(canvas, s);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace; map.anisotropy = 4;
  const front = new PlaneGeometry(s.w, s.h).translate(0, s.y, thick / 2 + 0.012), back = new PlaneGeometry(s.w, s.h).rotateY(Math.PI).translate(0, s.y, -thick / 2 - 0.012);
  const plane = mergeGeometries([front, back], false);
  front.dispose(); back.dispose();
  const ink = new MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  ink.color.setScalar(1.25);
  swing.add(board, new Mesh(plane, ink));
  group.add(swing);
  return {
    group,
    update(t, bounce) {
      swing.rotation.z = Math.sin(t * 1.1) * 0.022 + bounce * 0.16;
      swing.rotation.x = Math.sin(t * 0.8 + 1) * 0.04;
      swing.scale.set(1 + bounce * 0.07, 1 + bounce * 0.1, 1);
    },
    dispose() { board.geometry.dispose(); plane.dispose(); map.dispose(); ink.dispose(); },
  };
}
const FONT = `900 100px ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", "Baloo 2", "Varela Round", Nunito, "Trebuchet MS", system-ui, sans-serif`;
function paint(canvas: HTMLCanvasElement, s: SignSpec) {
  const x = canvas.getContext("2d");
  if (!x) return;
  const W = canvas.width, H = canvas.height, row = H / s.lines.length;
  x.textAlign = "center"; x.textBaseline = "middle"; x.lineJoin = "round"; x.font = FONT;
  s.lines.forEach((line, n) => {
    const widths = [...line].map((ch) => x.measureText(ch).width + (ch === " " ? -4 : 3)), total = widths.reduce((a, v) => a + v, 0);
    const k = Math.min((W * 0.9) / total, (row * 0.98) / 100);
    let at = W / 2 - (total * k) / 2;
    const y = row * (n + 0.53);
    const glyphs = [...line].map((ch, i) => {
      const g = { ch, x: at + (widths[i] * k) / 2, y: y + Math.sin(i * 2.1 + n) * row * 0.035, r: Math.sin(i * 1.7 + n * 2) * 0.05 };
      at += widths[i] * k;
      return g;
    });
    const each = (draw: (ch: string) => void) => {
      for (const g of glyphs) { x.save(); x.translate(g.x, g.y); x.rotate(g.r); x.scale(k, k); draw(g.ch); x.restore(); }
    };
    // Cut-out letters: a deep side wall, then a lit face, then a painted highlight.
    x.strokeStyle = s.shade; x.fillStyle = s.shade; x.lineWidth = 17;
    each((ch) => { for (let d = 0; d <= 8; d += 2) { x.strokeText(ch, d * 0.5, d); } });
    x.strokeStyle = x.fillStyle = s.ink; x.lineWidth = 5;
    each((ch) => { x.fillText(ch, 0, 0); x.strokeText(ch, 0, 0); });
    x.fillStyle = s.face;
    each((ch) => { x.save(); x.beginPath(); x.rect(-90, -70, 180, 66); x.clip(); x.fillText(ch, 0, -1); x.restore(); });
  });
}
/** A hand-cut board outline: a rounded rectangle whose edges wander. */
export function plank(w: number, h: number, y: number, wobble = 0.05, seed = 1): Shape {
  const pts: Vector2[] = [], n = 28;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = 0.42;
    const k = 1 + wobble * Math.sin(a * 5 + seed) + wobble * 0.6 * Math.sin(a * 3 + seed * 2);
    pts.push(new Vector2(Math.sign(c) * Math.abs(c) ** e * (w / 2) * k, y + Math.sign(s) * Math.abs(s) ** e * (h / 2) * k));
  }
  return new Shape(pts);
}

/* ---------- assembly ---------- */
export type ShopParts = {
  q: Quality; time: { value: number }; body: Mesh; glow: BufferGeometry; glimmer: Glimmers; sign: Sign; focus: Building["focus"];
  movers?: Mesh[]; tick?: (dt: number, t: number, lit: number) => void; disposers?: (() => void)[];
};
export function assemble(s: ShopParts): Building {
  const object = new Group(), bouncy = new Group();
  const lampMat = new MeshBasicMaterial({ vertexColors: true });
  const panes = new Mesh(s.glow, lampMat);
  bouncy.add(s.body, panes, s.glimmer.mesh, s.sign.group, ...(s.movers ?? []));
  object.add(bouncy);
  const squash = new Spring(0, 170, 8), swing = new Spring(0, 95, 4.2), lit = new Spring(0, 60, 14);
  return {
    object, focus: s.focus,
    hover(on) {
      if ((lit.goal === 1) === on) return;
      lit.goal = on ? 1 : 0;
      squash.kick(on ? -1.1 : 0.45);
      swing.kick(on ? 7 : -2.5);
    },
    update(dt, t) {
      s.time.value = t;
      const sq = squash.step(dt), l = lit.step(dt), breathe = Math.sin(t * 1.3) * 0.0035;
      bouncy.scale.set(1 - sq * 0.55 - breathe, 1 + sq + breathe + l * 0.012, 1 - sq * 0.55 - breathe);
      lampMat.color.setScalar(1.25 + l * 0.75 + Math.sin(t * 5.3) * 0.025 + Math.sin(t * 2.1) * 0.03);
      s.glimmer.power.value = 1 + l * 0.9;
      s.sign.update(t, swing.step(dt));
      s.tick?.(dt, t, l);
    },
    dispose() {
      s.body.geometry.dispose(); s.glow.dispose(); lampMat.dispose(); s.glimmer.dispose(); s.sign.dispose();
      s.disposers?.forEach((d) => d());
      object.removeFromParent();
    },
  };
}
