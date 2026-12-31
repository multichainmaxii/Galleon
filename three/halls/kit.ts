/** Mason, joiner, smith and glazier for the three halls. True scale, in metres; every piece has a real job. */
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CustomBlending, CylinderGeometry, Euler, ExtrudeGeometry, InstancedBufferAttribute, InstancedBufferGeometry,
  InstancedMesh, LatheGeometry, Matrix3, Matrix4, Mesh, OneFactor, OneMinusSrcAlphaFactor, Path, Quaternion, ShaderMaterial, Shape, Sphere, SphereGeometry, TorusGeometry, Vector2, Vector3,
  type ColorRepresentation, type IUniform, type Material, type MeshStandardMaterial, type Object3D,
} from "three";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Quality } from "../contracts";
import { doorstep, PLACE_BY_ID, type PlaceId } from "../path";
import { lamps, matIndex, type Lamp, type Mat } from "../surface";
import { toyOwn, type ToyOptions } from "../toy";

export type P3 = readonly [number, number, number];
type Along = number | ((u: number) => number);
const val = (a: Along, u: number) => (typeof a === "number" ? a : a(u));
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a: number, b: number, v: number) => { const x = clamp((v - a) / (b - a)); return x * x * (3 - 2 * x); };
/** The same number every time for the same input, 0 to 1. */
export const chance = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
/** The same, from -1 to 1. */
export const stray = (n: number) => chance(n) * 2 - 1;

/** The halls' palette: soot, damp, oak, iron. */
export const C = {
  soot: "#6f6a60", lime: "#8a8271", oak: "#4a3324", bog: "#2e231c", slate: "#3a4048", wash: "#a59a82", iron: "#26282b", brass: "#a87b3c", bronze: "#6e5232", verdigris: "#4f6f63", blood: "#5a2a26", paper: "#cdbb95",
  brick: "#4d3a33", flint: "#5c5d5c", lead: "#33383d", rope: "#7a6a4c", moss: "#3c4029",
} as const;

export function at(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx): Matrix4 {
  return new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz)), new Vector3(sx, sy, sz));
}
/** Scales segment counts to the device. */
export const segsFor = (q: Quality, trim = 1) => (n: number, min = 5) => Math.max(min, Math.round(n * [0.5, 0.75, 1][q] * trim));

// ---------------------------------------------------------------- shapes
const blocks = new Map<string, BufferGeometry>();
/** A sawn block with crisp chamfered edges. No bevel makes a plain box, for small or far pieces. */
export function block(w: number, h: number, d: number, bevel = 0.015): BufferGeometry {
  const key = `${w.toFixed(3)},${h.toFixed(3)},${d.toFixed(3)},${bevel}`, hit = blocks.get(key);
  if (hit) return hit;
  let g: BufferGeometry;
  if (bevel <= 0) g = new BoxGeometry(w, h, d);
  else {
    const s = [w / 2, h / 2, d / 2], b = Math.min(bevel, s[0] * 0.9, s[1] * 0.9, s[2] * 0.9), pos: number[] = [], a = new Vector3(), e = new Vector3(), f = new Vector3();
    const tri = (p: number[], q: number[], r: number[], out: number[]) => {
      a.fromArray(q).sub(e.fromArray(p)); f.fromArray(r).sub(e); a.cross(f);
      if (a.x * out[0] + a.y * out[1] + a.z * out[2] >= 0) pos.push(...p, ...q, ...r); else pos.push(...p, ...r, ...q);
    };
    const quad = (p: number[], q: number[], r: number[], t: number[], out: number[]) => { tri(p, q, r, out); tri(p, r, t, out); };
    /** The corner with signs `k`, pushed right out to face `axis`. */
    const c = (k: number[], axis: number) => k.map((v, i) => v * (i === axis ? s[i] : s[i] - b));
    for (let i = 0; i < 3; i++) for (const u of [-1, 1]) {
      const j = (i + 1) % 3, l = (i + 2) % 3, k = (v: number, x: number) => { const o = [0, 0, 0]; o[i] = u; o[j] = v; o[l] = x; return o; }, out = [0, 0, 0]; out[i] = u;
      quad(c(k(-1, -1), i), c(k(1, -1), i), c(k(1, 1), i), c(k(-1, 1), i), out);
      for (const v of [-1, 1]) { const o = [0, 0, 0]; o[i] = u; o[j] = v; quad(c(k(v, -1), i), c(k(v, 1), i), c(k(v, 1), j), c(k(v, -1), j), o); }
    }
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(c([x, y, z], 0), c([x, y, z], 1), c([x, y, z], 2), [x, y, z]);
    g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.computeVertexNormals();
  }
  if (blocks.size > 1500) blocks.clear();
  blocks.set(key, g);
  return g;
}
export const ball = (rx: number, ry = rx, rz = rx, seg = 12): BufferGeometry => new SphereGeometry(1, seg, Math.max(4, Math.round(seg * 0.65))).scale(rx, ry, rz);
export const ring = (r: number, tube: number, seg = 24, rad = 6, arc = Math.PI * 2): BufferGeometry => new TorusGeometry(r, tube, rad, seg, arc);
export const rod = (r: number, h: number, seg = 8, top = r): BufferGeometry => new CylinderGeometry(top, r, h, seg, 1);
/** A hammered rivet head, facing +Z. */
export const RIVET = new SphereGeometry(1, 6, 2, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.65);

/** Turned on a lathe with crisp corners. */
export function lathe(points: readonly (readonly [number, number])[], seg = 24, arc = Math.PI * 2, start = 0): BufferGeometry {
  const area = points.reduce((sum, [x, y], i) => { const [a, b] = points[(i + 1) % points.length]; return sum + x * b - a * y; }, 0);
  const run = area < 0 ? [...points].reverse() : points;
  return toCreasedNormals(new LatheGeometry(run.map(([x, y]) => new Vector2(x, y)), seg, start, arc), 0.62);
}
export type SweepOptions = { seg?: number; rad?: number; /** Which way the flat face looks. */ up?: P3 | ((u: number) => P3); closed?: boolean };
/** An oval drawn along a soft curve: pipes, ropes, feathers. rx is the width, ry the thickness. */
export function sweep(points: readonly P3[], rx: Along, ry: Along, o: SweepOptions = {}): BufferGeometry {
  const seg = o.seg ?? 14, rad = o.rad ?? 6;
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)), o.closed ?? false, "centripetal");
  const pos: number[] = [], index: number[] = [];
  const c = new Vector3(), t = new Vector3(), side = new Vector3(), up = new Vector3(), v = new Vector3();
  const rows = o.closed ? seg + 1 : seg + 3;
  for (let i = 0; i < rows; i++) {
    const cap = !o.closed && (i === 0 || i === rows - 1), u = o.closed ? (i / seg) % 1 : clamp((i - 1) / seg);
    curve.getPoint(u, c); curve.getTangent(u, t);
    const w = typeof o.up === "function" ? o.up(u) : (o.up ?? [0.013, 0.02, 1]);
    side.crossVectors(t, up.set(w[0], w[1], w[2])).normalize(); up.crossVectors(side, t).normalize();
    for (let j = 0; j < rad; j++) {
      const a = (j / rad) * Math.PI * 2, k = cap ? 0 : 1;
      v.copy(c).addScaledVector(side, Math.cos(a) * val(rx, u) * k).addScaledVector(up, Math.sin(a) * val(ry, u) * k);
      pos.push(v.x, v.y, v.z);
      if (i < rows - 1) { const p = i * rad + j, n = i * rad + ((j + 1) % rad); index.push(p, p + rad, n, n, p + rad, n + rad); }
    }
  }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(index); g.computeVertexNormals();
  // The winding depends on the frame; make sure the skin faces outwards.
  const n = g.attributes.normal, m = Math.floor(rows / 2) * rad;
  curve.getPoint(clamp((Math.floor(rows / 2) - (o.closed ? 0 : 1)) / seg), c);
  v.fromBufferAttribute(g.attributes.position, m).sub(c);
  if (v.dot(up.fromBufferAttribute(n, m)) < 0) { g.setIndex(index.reverse()); g.computeVertexNormals(); }
  return g;
}
/** A surface from a function of u and v, both 0 to 1. */
export function patch(fn: (u: number, v: number, out: Vector3) => void, su: number, sv: number, flip = false): BufferGeometry {
  const pos = new Float32Array((su + 1) * (sv + 1) * 3), uv = new Float32Array((su + 1) * (sv + 1) * 2), index: number[] = [], p = new Vector3();
  for (let j = 0, i = 0; j <= sv; j++) for (let k = 0; k <= su; k++, i++) {
    fn(k / su, j / sv, p); p.toArray(pos, i * 3); uv[i * 2] = k / su; uv[i * 2 + 1] = j / sv;
    if (j < sv && k < su) { const a = i, b = i + 1, c = i + su + 1, d = c + 1; if (flip) index.push(a, c, b, b, c, d); else index.push(a, b, c, b, d, c); }
  }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(pos, 3)); g.setAttribute("uv", new BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals();
  return g;
}
type Outline = readonly (readonly [number, number])[];
export const shape = (pts: Outline, holes: Outline[] = []): Shape => {
  const s = new Shape(pts.map((p) => new Vector2(...p)));
  for (const h of holes) s.holes.push(new Path(h.map((p) => new Vector2(...p))));
  return s;
};
/** A flat outline with thickness: from z = -depth to z = 0. */
export function slab(s: Shape | Outline, depth: number, bevel = 0, curve = 6): BufferGeometry {
  const g = new ExtrudeGeometry(s instanceof Shape ? s : shape(s as Outline), { depth: depth - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: curve, steps: 1 });
  return toCreasedNormals(g, 0.5).translate(0, 0, bevel - depth);
}
/** Outline of an opening: straight jambs and a rounded head. rise is the height of the arch, up to half the width. */
export function opening(w: number, y0: number, spring: number, rise: number, x = 0, steps = 12): [number, number][] {
  const r = (w * w * 0.25 + rise * rise) / (2 * rise), cy = spring + rise - r, a = Math.asin(clamp(w / 2 / r)), out: [number, number][] = [[x - w / 2, y0], [x + w / 2, y0]];
  const top = rise >= w / 2 - 1e-3 ? Math.PI / 2 : a;
  for (let i = 0; i <= steps; i++) { const k = top - (i / steps) * top * 2; out.push([x + Math.sin(k) * r, cy + Math.cos(k) * r]); }
  return out;
}
export function cog(r: number, teeth: number, bite = 0.12, hole = 0): Shape {
  const pts: [number, number][] = [];
  for (let i = 0; i < teeth; i++) for (const [k, f] of [[0.02, 1 - bite], [0.2, 1], [0.5, 1], [0.68, 1 - bite]] as const) { const a = ((i + k) / teeth) * Math.PI * 2; pts.push([Math.cos(a) * r * f, Math.sin(a) * r * f]); }
  return shape(pts, hole ? [Array.from({ length: 28 }, (_, i): [number, number] => { const a = (i / 28) * -Math.PI * 2; return [Math.cos(a) * hole, Math.sin(a) * hole]; })] : []);
}

/** One feather: root at the origin, tip towards -Y, its face towards +Z, gently cupped. */
export function plume(len: number, w: number, tip = 0.5, rows = 3): BufferGeometry {
  return patch((u, v, o) => { const k = u * 2 - 1, half = w * 0.5 * Math.pow(Math.sin(Math.PI * clamp(0.16 + v * 0.84 * (1 - tip * 0.12), 0, 0.985)), 0.55) * (v > 0.75 ? 1 - Math.pow((v - 0.75) * 4, 2) * tip : 1); o.set(k * half, -v * len + Math.abs(k) * w * 0.16, (1 - k * k) * w * 0.16 + v * (1 - v) * len * 0.06); }, 2, rows, true);
}

// ---------------------------------------------------------------- merging
/** Collects pieces, each with its own material, into one draw call. Same layout as mergeToy, but it keeps shared corners and is quick with thousands of pieces. */
export class Bag {
  private parts: { geo: BufferGeometry; m: Matrix4; r: number; g: number; b: number; mat: number }[] = [];
  private frame = new Matrix4();
  private tint = new Color();
  /** `k` lightens or darkens. Every piece also strays a little in tone, as cut stone and sawn oak do. */
  add(geo: BufferGeometry, color: ColorRepresentation, m?: Matrix4 | null, mat: Mat = "plain", k = 1): this {
    const world = this.frame.clone(); if (m) world.multiply(m);
    const c = this.tint.set(color), f = k * (1 + stray(this.parts.length + 1) * 0.09);
    this.parts.push({ geo, m: world, r: c.r * f, g: c.g * f, b: c.b * f, mat: matIndex(mat) });
    return this;
  }
  /** Everything added inside fn is placed relative to m. */
  in(m: Matrix4, fn: () => void): this { const was = this.frame; this.frame = was.clone().multiply(m); fn(); this.frame = was; return this; }
  get empty() { return this.parts.length === 0; }
  build(): BufferGeometry {
    let n = 0, t = 0;
    for (const { geo } of this.parts) { n += geo.attributes.position.count; t += geo.index ? geo.index.count : geo.attributes.position.count; }
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), mat = new Float32Array(n), index = new Uint32Array(t), nm = new Matrix3();
    let v = 0, i = 0;
    for (const p of this.parts) {
      if (!p.geo.attributes.normal) p.geo.computeVertexNormals();
      const a = p.geo.attributes.position.array, b = p.geo.attributes.normal.array, c = p.geo.attributes.position.count, e = p.m.elements, idx = p.geo.index, f = nm.getNormalMatrix(p.m).elements, mirrored = p.m.determinant() < 0;
      for (let k = 0; k < c; k++) {
        const x = a[k * 3], y = a[k * 3 + 1], z = a[k * 3 + 2], o = (v + k) * 3, nx = b[k * 3], ny = b[k * 3 + 1], nz = b[k * 3 + 2];
        pos[o] = e[0] * x + e[4] * y + e[8] * z + e[12]; pos[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; pos[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        const X = f[0] * nx + f[3] * ny + f[6] * nz, Y = f[1] * nx + f[4] * ny + f[7] * nz, Z = f[2] * nx + f[5] * ny + f[8] * nz, l = 1 / (Math.hypot(X, Y, Z) || 1);
        nor[o] = X * l; nor[o + 1] = Y * l; nor[o + 2] = Z * l; col[o] = p.r; col[o + 1] = p.g; col[o + 2] = p.b; mat[v + k] = p.mat;
      }
      const m = idx ? idx.count : c;
      for (let k = 0; k < m; k += 3) for (let j = 0; j < 3; j++) { const w = k + (mirrored ? 2 - j : j); index[i++] = v + (idx ? idx.getX(w) : w); }
      v += c;
    }
    this.parts = [];
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(pos, 3)); g.setAttribute("normal", new BufferAttribute(nor, 3)); g.setAttribute("color", new BufferAttribute(col, 3)); g.setAttribute("aMat", new BufferAttribute(mat, 1));
    g.setIndex(new BufferAttribute(index, 1));
    return g;
  }
}
/** Timber grain runs along local Y, so level beams are modelled standing up and laid down as one mesh. */
export const LAY = new Matrix4().makeRotationZ(Math.PI / 2), RAISE = LAY.clone().invert();
/** A building's fabric: `up` for stone, slate, metal and posts; `lie` for beams and boards that run left to right. */
export class Works {
  up = new Bag(); lie = new Bag();
  /** A level beam, long along X. */
  beam(len: number, h: number, d: number, color: ColorRepresentation, m: Matrix4, bevel = 0.02, k = 1) { this.lie.add(block(len, h, d, bevel), color, RAISE.clone().multiply(this.frame).multiply(m), "timber", k); return this; }
  post(w: number, len: number, d: number, color: ColorRepresentation, m: Matrix4, bevel = 0.02, k = 1) { this.up.add(block(w, len, d, bevel), color, m, "timber", k); return this; }
  private frame = new Matrix4();
  in(m: Matrix4, fn: () => void) { const was = this.frame; this.frame = was.clone().multiply(m); this.up.in(m, fn); this.frame = was; return this; }
  meshes(material: Material): Mesh[] {
    const out = [new Mesh(this.up.build(), material)];
    if (!this.lie.empty) { const l = new Mesh(this.lie.build(), material); l.applyMatrix4(LAY); out.push(l); }
    for (const m of out) m.receiveShadow = true;
    return out;
  }
}
/**
 * The halls' own surface: soot and damp from three/surface.ts, plus moss, and soft shade worked out per pixel.
 * `shade` is GLSL that lowers `ao` from the point `p` (metres, in the building) and may use `n`.
 */
export function fabric(key: string, shade = "", o: ToyOptions = {}, more?: { uniforms: Record<string, IUniform>; vertex?: string; head?: string; light?: string }): MeshStandardMaterial {
  const m = toyOwn("#ffffff", { vertex: true, ...o }), dress = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    dress.call(m, s, r);
    if (more) Object.assign(s.uniforms, more.uniforms);
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nvarying vec3 vHall;\n${more?.head ?? ""}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${more?.vertex ?? ""}`)
      .replace("#include <project_vertex>", `#include <project_vertex>\nvHall = ${key.endsWith("+lie") ? "vec3(-position.y, position.x, position.z)" : "position"};`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vHall;\n${more ? Object.keys(more.uniforms).map((u) => `uniform float ${u};`).join("\n") : ""}`)
      .replace("#include <alphamap_fragment>", `{ vec3 p = vHall; float ao = 1.; ${shade}
float hallMoss = smoothstep(.1, .8, sfFace) * smoothstep(.7, 1.15, sfBig) * smoothstep(9., 1., p.y) * .75 + smoothstep(.7, .0, p.y) * smoothstep(.75, 1.2, sfBig) * .55;
if (vMat < 5.5 && vMat > .5 || vMat > 10.5 && vMat < 11.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.030, .036, .016) * (.5 + sfT.z), hallMoss);
diffuseColor.rgb *= ao; }
#include <alphamap_fragment>`)
      .replace("#include <opaque_fragment>", `${more?.light ?? ""}\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `halls-${key}`;
  return m;
}
/** Gilt paint for the raised letters of a name board: a lighter, chalkier gold than bare brass. */
export const GILT = "#e3b768";
/**
 * The surface of a name board. Its letters are laid in the `plain` material and keep a small glow of their own, and the
 * shaded lamps above it (see signLamps) wash down over oak and gold, worked out here so that no board costs a real light.
 */
export function signBoard(key: string, xs: readonly number[], top: number): MeshStandardMaterial {
  const lamps = xs.map((x) => `{ vec2 d = vec2(vHall.x - ${x.toFixed(2)}, ${top.toFixed(2)} - vHall.y); wash += exp(-d.x * d.x * 1.1 / (.35 + max(d.y, 0.))) * smoothstep(-.12, .1, d.y) / (.55 + d.y * d.y * 1.6); }`).join(" ");
  return fabric(key, "", { rough: 0.62, metal: 0, wetness: 0.25 }, { uniforms: {}, light: `{ float wash = 0.; ${lamps} float gilt = step(vMat, .5), bulb = step(14.5, vMat);
outgoingLight += diffuseColor.rgb * (vec3(1., .70, .40) * wash * (.55 + gilt * .30) + vec3(1., .84, .58) * gilt * .25) + vec3(2.6, 1.35, .48) * bulb; }` });
}
/** Swan-neck lamps with tin shades, reaching out over the top edge of a board. */
export function signLamps(bag: Bag, xs: readonly number[], top: number, z: number, n: (k: number, min?: number) => number) {
  for (const x of xs) {
    bag.add(sweep([[x, top - 0.02, z], [x, top + 0.2, z + 0.02], [x, top + 0.32, z + 0.16], [x, top + 0.27, z + 0.3], [x, top + 0.18, z + 0.33]], 0.014, 0.014, { seg: n(12, 7), rad: 5 }), C.iron, null, "iron");
    bag.add(lathe([[0.03, 0.06], [0.05, 0.04], [0.13, -0.06], [0.14, -0.08], [0.12, -0.07], [0.03, 0.03]], n(14, 8)), "#2f3a35", at(x, top + 0.17, z + 0.33, 0.35), "iron", 1.2);
    bag.add(ball(0.045, 0.05, 0.045, 7), "#ffd9a0", at(x, top + 0.12, z + 0.31), "glaze");
  }
}
/** Both meshes of a Works, sharing one shade recipe. */
export function raise(works: Works, key: string, shade: string): { meshes: Mesh[]; own: Material[] } {
  const a = fabric(key, shade), meshes = works.meshes(a);
  if (!meshes[1]) return { meshes, own: [a] };
  const b = fabric(`${key}+lie`, shade); meshes[1].material = b;
  return { meshes, own: [a, b] };
}
export function solid(bag: Bag, material: Material): Mesh { const m = new Mesh(bag.build(), material); m.receiveShadow = true; return m; }

// ---------------------------------------------------------------- building
type Surf = (u: number, v: number, out: Vector3) => void;
/** Slates one by one over any surface; v runs from the eaves (0) to the ridge (1). Each strays, a few have slipped. */
export function slates(bag: Bag, f: Surf, cols: number | ((v: number) => number), rows: number, seed = 1, color: ColorRepresentation = C.slate, thick = 0.028) {
  const p = new Vector3(), a = new Vector3(), b = new Vector3(), x = new Vector3(), y = new Vector3(), z = new Vector3(), m = new Matrix4(), base = new Color(color), c = new Color();
  for (let r = 0; r < rows; r++) {
    const v = (r + 0.5) / rows, n = Math.round(typeof cols === "number" ? cols : cols(v));
    for (let i = 0; i < n; i++) {
      const id = seed * 91 + r * 57 + i, u = (i + 0.5 + (r % 2) * 0.5) / n; if (u > 1) continue;
      f(u, v, p); f(Math.min(1, u + 0.01), v, a); f(Math.max(0, u - 0.01), v, b); x.subVectors(a, b); const w = (x.length() / (Math.min(1, u + 0.01) - Math.max(0, u - 0.01))) / n; x.normalize();
      f(u, Math.min(1, v + 0.02), a); f(u, Math.max(0, v - 0.02), b); y.subVectors(a, b); const h = (y.length() / (Math.min(1, v + 0.02) - Math.max(0, v - 0.02))) / rows; y.normalize();
      z.crossVectors(x, y).normalize(); y.crossVectors(z, x);
      const slip = chance(id) > 0.965 ? -0.09 : stray(id * 3) * 0.018, twist = stray(id * 7) * 0.035, t = thick * (0.8 + chance(id * 5) * 0.7);
      m.makeBasis(x, y, z).setPosition(p.addScaledVector(z, t * 1.2 + chance(id * 11) * 0.012).addScaledVector(y, slip));
      m.multiply(at(0, 0, 0, 0.085 + chance(id * 2) * 0.05, 0, twist, w * (0.955 + stray(id * 13) * 0.025), h * 1.45, t));
      const k = 0.72 + chance(id * 17) * 0.55; c.copy(base).multiplyScalar(k); if (chance(id * 19) > 0.88) c.lerp(new Color("#4a4438"), 0.5);
      bag.add(UNIT, c, m.clone(), "plain");
    }
  }
}
const UNIT = new BoxGeometry(1, 1, 1);
/** Wedge stones round an arch: centre (x, y), inner radius r, from angle -span to span off the vertical. */
export function voussoirs(bag: Bag, x: number, y: number, z: number, r: number, deep: number, thick: number, count: number, color: ColorRepresentation, mat: Mat, span = Math.PI / 2, key = 1.25, k = 1) {
  const w = (2 * span * (r + deep / 2)) / count;
  for (let i = 0; i < count; i++) {
    const a = -span + ((i + 0.5) / count) * span * 2, mid = count % 2 === 1 && i === (count - 1) / 2, d = mid ? deep * key : deep, R = r + d / 2 + stray(i + r * 7) * 0.008;
    bag.add(block(w * 0.965, d, thick + (mid ? 0.08 : stray(i * 3 + r) * 0.02), 0.012), color, at(x + Math.sin(a) * R, y + Math.cos(a) * R, z, 0, 0, -a), mat, k);
  }
}
/** Corner stones, long and short in turn. dir is the way the wall runs from the corner, along x. */
export function quoins(bag: Bag, x: number, z: number, y0: number, y1: number, dir: 1 | -1, color: ColorRepresentation = C.lime, h = 0.34) {
  const n = Math.max(1, Math.round((y1 - y0) / h)), s = (y1 - y0) / n;
  for (let i = 0; i < n; i++) {
    const long = i % 2 === 0, w = long ? 0.56 : 0.34, d = long ? 0.34 : 0.56;
    bag.add(block(w + stray(i + x) * 0.03, s - 0.012, d, 0.022), color, at(x + dir * (w / 2 - 0.05), y0 + (i + 0.5) * s, z - d / 2 + 0.05 + stray(i * 5 + x) * 0.01), "rock");
  }
}
const LINK = new TorusGeometry(1, 0.27, 4, 8).scale(0.72, 1.15, 1);
/** A hanging chain through the points. */
export function chain(bag: Bag, pts: readonly P3[], r = 0.03, color: ColorRepresentation = C.iron, mat: Mat = "iron") {
  const curve = new CatmullRomCurve3(pts.map((p) => new Vector3(...p))), n = Math.max(2, Math.round(curve.getLength() / (r * 1.75))), p = new Vector3(), t = new Vector3(), q = new Quaternion(), Y = new Vector3(0, 1, 0), spin = new Quaternion();
  for (let i = 0; i <= n; i++) {
    curve.getPointAt(i / n, p); curve.getTangentAt(i / n, t); q.setFromUnitVectors(Y, t); spin.setFromAxisAngle(Y, i % 2 ? Math.PI / 2 : 0.1);
    bag.add(LINK, color, new Matrix4().compose(p, q.clone().multiply(spin), new Vector3(r, r, r)), mat);
  }
}
/** Rivets along a line. */
export function rivets(bag: Bag, from: P3, to: P3, count: number, r = 0.028, color: ColorRepresentation = C.iron, ry = 0) {
  for (let i = 0; i < count; i++) { const u = count === 1 ? 0.5 : i / (count - 1); bag.add(RIVET, color, at(from[0] + (to[0] - from[0]) * u, from[1] + (to[1] - from[1]) * u, from[2] + (to[2] - from[2]) * u, 0, ry, 0, r), "iron", 1.35); }
}
/** An iron lantern hung from its top ring. `s` is its height in metres. Returns nothing; the flame goes in `panes`. */
export function lantern(bag: Bag, panes: Panes, x: number, y: number, z: number, s = 0.5, color = "#ffb163", power = 2.4) {
  const m = at(x, y, z, 0, 0.35, 0, s);
  bag.in(m, () => {
    bag.add(ring(0.07, 0.018, 10, 4), C.iron, at(0, -0.04, 0), "iron");
    bag.add(lathe([[0, -0.1], [0.05, -0.1], [0.07, -0.16], [0.2, -0.27], [0.3, -0.33], [0.3, -0.36], [0, -0.36]], 6), C.iron, null, "iron");
    bag.add(lathe([[0, -0.9], [0.25, -0.9], [0.25, -0.94], [0.17, -0.98], [0, -1]], 6), C.iron, null, "iron");
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; bag.add(block(0.024, 0.58, 0.024, 0), C.iron, at(Math.sin(a) * 0.245, -0.63, Math.cos(a) * 0.245, 0.06 * Math.cos(a), a, -0.06 * Math.sin(a)), "iron"); }
    bag.add(ring(0.25, 0.014, 6, 4), C.iron, at(0, -0.63, 0, Math.PI / 2, 0, Math.PI / 6), "iron");
    bag.add(rod(0.045, 0.22, 7), C.paper, at(0, -0.79, 0), "skin", 1.2);
  });
  panes.flame(m.clone().multiply(at(0, -0.66, 0)), 0.17, color, power * 2.2);
  for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * Math.PI * 2; panes.add(0.235, 0.53, m.clone().multiply(at(Math.sin(a) * 0.212, -0.63, Math.cos(a) * 0.212, 0, a, 0)), color, 3, i + x, power * 0.34); }
}

// ---------------------------------------------------------------- glass
/**
 * Every lit pane of a building in one draw. Behind each lies a make-believe room, looked into with true parallax:
 * shelves close to the glass, a wall further back, one candle somewhere in it. Leading is part of the glass.
 * kind 0: shelved room, 1: bare room, 2: furnace, 3: lantern glass, 4: naked flame, 5: glowing coals.
 */
export class Panes {
  private pos: number[] = []; private nor: number[] = []; private tan: number[] = []; private uv: number[] = []; private box: number[] = []; private col: number[] = []; private idx: number[] = [];
  private c = new Color();
  add(w: number, h: number, m: Matrix4, color: ColorRepresentation, kind = 0, seed = 0, power = 1, head = 0) {
    const pts: [number, number][] = head > 0 ? opening(w, -h / 2, h / 2 - head, head, 0, 10) : [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
    this.fan(pts, m, color, kind, seed, power, w, h); return this;
  }
  private fan(pts: readonly (readonly [number, number])[], m: Matrix4, color: ColorRepresentation, kind: number, seed: number, power: number, w: number, h: number) {
    const v = new Vector3(), n = new Vector3(0, 0, 1).transformDirection(m), t = new Vector3(1, 0, 0).transformDirection(m), first = this.pos.length / 3; this.c.set(color);
    for (const [x, y] of pts) { v.set(x, y, 0).applyMatrix4(m); this.pos.push(v.x, v.y, v.z); this.nor.push(n.x, n.y, n.z); this.tan.push(t.x, t.y, t.z); this.uv.push(x, y); this.box.push(w, h, seed, kind); this.col.push(this.c.r * power, this.c.g * power, this.c.b * power); }
    for (let i = 1; i < pts.length - 1; i++) this.idx.push(first, first + i, first + i + 1);
  }
  /** Two crossed blades of flame. */
  flame(m: Matrix4, s: number, color: ColorRepresentation, power = 4) { for (const a of [0, Math.PI / 2]) for (const b of [0, Math.PI]) this.add(s, s * 2, m.clone().multiply(at(0, 0, 0, 0, a + b, 0)), color, 4, s * 9 + a, power); return this; }
  build() {
    const g = new BufferGeometry(), a = (n: string, d: number[], k: number) => g.setAttribute(n, new BufferAttribute(new Float32Array(d), k));
    a("position", this.pos, 3); a("normal", this.nor, 3); a("aTan", this.tan, 3); a("aUv", this.uv, 2); a("aBox", this.box, 4); a("aLight", this.col, 3); g.setIndex(this.idx);
    const m = new ShaderMaterial({
      uniforms: { uPower: { value: 1 }, uT: { value: 0 }, uFlare: { value: 0 } },
      vertexShader: `attribute vec3 aTan, aLight; attribute vec2 aUv; attribute vec4 aBox; varying vec3 vV, vL; varying vec2 vQ; flat varying vec4 vBox;
void main(){ vec3 cam = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz, d = position - cam; vV = vec3(dot(d, aTan), dot(d, cross(normal, aTan)), dot(d, normal)); vL = aLight; vQ = aUv; vBox = aBox; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `uniform float uPower, uT, uFlare; varying vec3 vV, vL; varying vec2 vQ; flat varying vec4 vBox; ${NOISE}
void main(){ vec3 v = normalize(vV); float facing = max(-v.z, .12); vec2 q = vQ; float seed = vBox.z * 7.31, flick = .93 + .07 * sin(uT * 7.1 + seed) * sin(uT * 4.3 + seed * 2.);
  if (vBox.w > 4.5) { float n = fbm(q * 9. + seed), vein = smoothstep(.5, .72, fbm(q * 14. + vec2(seed, uT * .06))), pulse = .75 + .25 * sin(uT * 1.7 + n * 9.); gl_FragColor = vec4(vL * uPower * (vein * vein * 2.2 * pulse + n * n * .5), 1.); return; }
  if (vBox.w > 3.5) { vec2 f = q / vBox.xy + vec2(0., .5); float lean = sin(uT * 3.1 + seed) * .12 + sin(uT * 8.3 + seed) * .05; f.x += lean * f.y * f.y; float w = .36 * sqrt(max(f.y, 0.)) * pow(max(1. - f.y, 0.), .7) * 1.5; float big = smoothstep(.14, .2, vBox.x); f.x += big * (fbm(vec2(q.x * 3. + seed, q.y * 4.5 - uT * 2.6)) - .5) * 1.5 * f.y; w = mix(w, .5 * pow(max(1. - f.y, 0.), .8) * smoothstep(-.1, .25, f.y), big); float e = 1. - abs(f.x) / max(w, 1e-3) - big * smoothstep(.25, .75, fbm(vec2(q.x * 7. + seed, q.y * 6. - uT * 3.4))) * (.35 + f.y * 1.1); if (e < 0.) discard; gl_FragColor = vec4(mix(vL * .8, vL * vec3(1.2, 1.5, 1.7), smoothstep(.15, .8, e) * smoothstep(.0, .3, f.y)) * uPower * flick * (.4 + smoothstep(0., .5, e)), 1.); return; }
  if (vBox.w > 2.5) { vec2 f = q / vBox.xy; float hot = exp(-dot(f * vec2(1.4, 1.1) + vec2(0., .1), f * vec2(1.4, 1.1) + vec2(0., .1)) * 5.), soot = smoothstep(.15, .55, f.y + fbm(q * 20. + seed) * .25); gl_FragColor = vec4(vL * uPower * flick * (.28 + hot * 2.2) * (1. - soot * .7), 1.); return; }
  // leaded quarries, each set a little out of true
  vec2 lat = vBox.w > .5 && vBox.w < 1.5 ? mat2(.7071, -.7071, .7071, .7071) * q / vec2(.105) : q / vec2(.13, .17); vec2 id = floor(lat), f = abs(fract(lat) - .5), aa = fwidth(lat); float lead = max(smoothstep(.44 - aa.x, .47, f.x), smoothstep(.45 - aa.y, .475, f.y)); lead *= 1. - smoothstep(.25, .8, max(aa.x, aa.y)) * .6;
  float h = h21(id + seed), h2 = h21(id + seed + 5.7); v.xy += (vec2(h, h2) - .5) * .16; v.xy += (vec2(n2(q * 31. + seed), n2(q * 29. + 7.)) - .5) * .05;
  vec2 near = q + v.xy / facing * .3, far = q + v.xy / facing * 1.5; float lit;
  if (vBox.w > 1.5) { float fl = fbm(vec2(far.x * 1.6, far.y * .9 - uT * 1.3) + seed); lit = .25 + 2.6 * smoothstep(.38, .75, fl) * smoothstep(1.4, -.8, far.y / vBox.y) * (1. + uFlare * 1.6); }
  else {
    vec2 candle = (vec2(h21(vec2(seed, 1.)), h21(vec2(seed, 2.))) - vec2(.5, .35)) * vBox.xy * .9; vec2 to = far - candle; lit = .16 + 1.5 * exp(-dot(to, to) * 1.1) + .9 * exp(-dot(to, to) * 9.);
    lit *= .75 + .5 * fbm(far * 2.3 + seed); lit *= 1. - .55 * smoothstep(.46, .5, abs(fract(far.x * .62 + seed) - .5));
    if (vBox.w < .5) { float sh = near.y / .46 + seed, row = floor(sh), fy = fract(sh) * .46, cell = floor(near.x / .105 + row * 3.7), cx = (fract(near.x / .105 + row * 3.7) - .5) * .105, r1 = h21(vec2(cell, row)), tall = .07 + r1 * .24, wide = .02 + h21(vec2(cell, row + 9.)) * .032; if (fy > tall * .7) wide *= .38 + r1 * .5;
      float thing = step(abs(cx), wide) * step(fy, tall) * step(.22, r1), board = step(.43, fy); lit *= 1. - max(thing * .86, board * .93); }
    else { float cur = smoothstep(.30, .42, abs(near.x) / vBox.x); lit *= mix(1., .22 + .2 * n2(vec2(near.x * 26., 1.)), cur); }
  }
  vec3 c = vL * uPower * flick * lit * (.62 + .6 * h); c += c * dot(c, vec3(.3)) * .12;
  vec2 rim = abs(q) / vBox.xy; float grime = smoothstep(.36, .5, max(rim.x, rim.y)) * .55 + smoothstep(.2, .7, fbm(q * 5. + seed) * .9 - q.y / vBox.y * .4) * .35; c *= 1. - grime;
  float fr = pow(1. - facing, 3.); c += vec3(.030, .042, .065) * (.25 + 1.6 * fr) * (.4 + h2); c = mix(c, vec3(.006, .007, .009) + c * .03, lead);
  gl_FragColor = vec4(c, 1.); }`,
    });
    return new Mesh(g, m);
  }
}

// ---------------------------------------------------------------- light and air
export const NOISE = `
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ return n2(p)*.55 + n2(p*2.1+3.)*.3 + n2(p*4.3+7.)*.15; }`;

/** A real light, given in the building's own metres. Its power may be changed while it burns. */
export function lightAt(place: PlaceId, x: number, y: number, z: number, color: string, power: number): Lamp {
  const d = doorstep(PLACE_BY_ID[place]), c = Math.cos(d.yaw), s = Math.sin(d.yaw), l: Lamp = { x: d.x + x * c + z * s, y, z: d.z - x * s + z * c, color, power };
  lamps.push(l); return l;
}
export function douse(own: readonly Lamp[]) { for (const l of own) { const i = lamps.indexOf(l); if (i >= 0) lamps.splice(i, 1); } }

export type Puff = {
  p: P3; color: ColorRepresentation; size: number; power?: number;
  /** Metres risen in one life; none means a still glow. */ rise?: number; /** Lives per second. */ rate?: number; phase?: number; drift?: P3;
  /** 1 is light, 0 is thick smoke; between them, thin smoke or fog. */ light?: number; /** 0: always seen. 1: only during a flare. */ flare?: number;
};
/** Glows, sparks, smoke and low fog, all in one draw. */
export class Puffs {
  mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  constructor(list: readonly Puff[], reach = 16) {
    const g = new InstancedBufferGeometry(), n = list.length;
    g.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const c = new Color(), col = new Float32Array(n * 4), pos = new Float32Array(n * 4), info = new Float32Array(n * 4), dr = new Float32Array(n * 3);
    list.forEach((s, i) => {
      c.set(s.color); const k = s.power ?? 1;
      col.set([c.r * k, c.g * k, c.b * k, s.light ?? 1], i * 4); pos.set([...s.p, s.size], i * 4); info.set([s.rise ?? 0, s.rate ?? 0.3, s.phase ?? (i * 0.618) % 1, s.flare ?? 0], i * 4); dr.set(s.drift ?? [0, 0, 0], i * 3);
    });
    g.setAttribute("aCol", new InstancedBufferAttribute(col, 4)); g.setAttribute("aPos", new InstancedBufferAttribute(pos, 4)); g.setAttribute("aInfo", new InstancedBufferAttribute(info, 4)); g.setAttribute("aDrift", new InstancedBufferAttribute(dr, 3));
    g.instanceCount = n; g.boundingSphere = new Sphere(new Vector3(0, 6, -4), reach);
    this.mesh = new Mesh(g, new ShaderMaterial({
      transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
      uniforms: { uT: { value: 0 }, uPower: { value: 1 }, uFlare: { value: 0 } },
      vertexShader: `attribute vec4 aCol, aPos, aInfo; attribute vec3 aDrift; uniform float uT, uPower, uFlare; varying vec4 vC; varying vec3 vQ;
void main(){ float life = fract(uT * aInfo.y + aInfo.z), still = step(abs(aInfo.x) + dot(abs(aDrift), vec3(1.)), .001), a; vec3 p = aPos.xyz; float size = aPos.w, out1 = 1. - (1. - life) * (1. - life);
  p.y += aInfo.x * mix(life, out1, .4) * (1. + uFlare * .4); p += aDrift * mix(life, life * life, aCol.a); float w = aInfo.z * 40.; p.xz += vec2(sin(life * 7. + w), cos(life * 6. + w * 1.3)) * .05 * abs(aInfo.x) * (1. - still);
  size *= mix(mix(mix(.4, 1.5, out1), 1. - life * .8, aCol.a), 1., still);
  a = mix(smoothstep(0., .15, life) * (1. - smoothstep(.4, 1., life)), uPower * (.92 + .08 * sin(uT * 7.3 + w)), still); a *= mix(1. + uFlare * .5 * aCol.a, clamp(uFlare, 0., 2.), aInfo.w);
  vC = vec4(aCol.rgb * a, a * (1. - aCol.a)); vQ = vec3(position.xy, w + life * 2.); vec4 mv = modelViewMatrix * vec4(p, 1.); mv.xy += position.xy * size; mv.z += min(size * .4, .7); vC *= smoothstep(.4, 2.2, -mv.z); gl_Position = projectionMatrix * mv; if (a < .002) gl_Position = vec4(2., 2., 2., 1.); }`,
      fragmentShader: `varying vec4 vC; varying vec3 vQ; ${NOISE}
void main(){ float d = length(vQ.xy); if (d > 1.) discard; float k = 1. - d; if (vC.a > 0.) { k = smoothstep(0., .8, k) * (.25 + 1.1 * fbm(vQ.xy * 1.7 + vQ.z)); gl_FragColor = vec4(vC.rgb * k, vC.a * k); } else gl_FragColor = vec4(vC.rgb * (k * k * .7 + smoothstep(.7, 1., k)), 0.); }`,
    }));
    this.mesh.renderOrder = 5;
  }
  update(t: number, power: number, flare = 0) { const u = this.mesh.material.uniforms; u.uT.value = t; u.uPower.value = power; u.uFlare.value = flare; }
}

// ---------------------------------------------------------------- movement
export class Spring {
  v = 0;
  constructor(public x = 0, private k = 130, private c = 9) {}
  step(target: number, dt: number) { this.v += ((target - this.x) * this.k - this.v * this.c) * dt; this.x += this.v * dt; return this.x; }
}
/** Writes instance matrices without making garbage. */
export class Poser {
  private m = new Matrix4(); private e = new Euler(); private q = new Quaternion(); private p = new Vector3(); private s = new Vector3();
  set(mesh: InstancedMesh, i: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx, base?: Matrix4) {
    this.m.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(rx, ry, rz)), this.s.set(sx, sy, sz)); if (base) this.m.premultiply(base); mesh.setMatrixAt(i, this.m);
  }
}
export function instances(geo: BufferGeometry, material: Material, count: number): InstancedMesh {
  const m = new InstancedMesh(geo, material, count); m.receiveShadow = true; m.frustumCulled = false; return m;
}
/** A visitor at the door: hanging signs stir and the lamps are turned up. Buildings themselves stand still. */
export class Welcome {
  private lamp = new Spring(1, 50, 13); private swing = new Spring(0, 14, 1.1); on = false;
  constructor(private signs: { object: Object3D; axis: "x" | "z"; amount: number }[]) {}
  hover(on: boolean) { if (on === this.on) return; this.on = on; this.swing.v += on ? 0.55 : -0.2; }
  kick(power: number) { this.swing.v += power; }
  /** Returns lamp brightness. */
  step(dt: number, t: number) {
    const s = this.swing.step(0, dt);
    for (const [i, g] of this.signs.entries()) g.object.rotation[g.axis] = (s * 0.5 + Math.sin(t * 0.9 + i * 2) * 0.014 + Math.sin(t * 2.3 + i) * 0.005) * g.amount;
    return this.lamp.step(this.on ? 1.4 : 1, dt);
  }
}
export function disposeTree(root: Object3D, own: readonly { dispose(): void }[]) {
  root.traverse((o) => { if (o instanceof InstancedMesh) o.dispose(); if (o instanceof Mesh) (o.geometry as BufferGeometry).dispose(); });
  for (const m of own) m.dispose();
}

// ---------------------------------------------------------------- lettering
/** Sign-cutter's capitals as pen strokes. "~" marks a curve, "o" a closed one. */
const GLYPHS: Record<string, [number, ...string[]]> = {
  A: [0.74, "0 0 .37 1 .74 0", ".15 .34 .59 .34"], B: [0.6, "0 0 0 1", "~0 1 .4 .98 .5 .76 .34 .55 0 .54", "~0 .54 .42 .52 .6 .27 .42 .02 0 0"], C: [0.7, "~.68 .8 .38 1 .05 .74 .04 .28 .36 0 .7 .2"], D: [0.7, "0 0 0 1", "~0 1 .42 .95 .7 .5 .42 .05 0 0"],
  E: [0.54, "0 0 0 1", "0 1 .52 1", "0 .52 .4 .52", "0 0 .54 0"], F: [0.52, "0 0 0 1", "0 1 .52 1", "0 .5 .38 .5"], G: [0.74, "~.68 .82 .38 1 .05 .74 .04 .28 .36 0 .7 .14", ".7 .1 .7 .44"], H: [0.7, "0 0 0 1", ".7 0 .7 1", "0 .5 .7 .5"],
  I: [0.06, ".03 0 .03 1"], J: [0.4, "~.38 1 .38 .3 .24 .02 0 .06"], K: [0.64, "0 0 0 1", ".6 1 .04 .46", ".2 .6 .64 0"], L: [0.52, "0 1 0 0", "0 0 .52 0"], M: [0.86, "0 0 .06 1", ".06 1 .43 .2", ".43 .2 .8 1", ".8 1 .86 0"], N: [0.7, "0 0 0 1", "0 1 .7 0", ".7 0 .7 1"],
  O: [0.8, "o.4 1 .04 .72 .04 .28 .4 0 .76 .28 .76 .72"], P: [0.56, "0 0 0 1", "~0 1 .4 .98 .56 .72 .4 .46 0 .44"], Q: [0.8, "o.4 1 .04 .72 .04 .28 .4 0 .76 .28 .76 .72", ".5 .22 .84 -.1"], R: [0.64, "0 0 0 1", "~0 1 .4 .98 .54 .74 .38 .5 0 .48", ".28 .48 .64 0"],
  S: [0.56, "~.52 .82 .28 1 .04 .78 .28 .52 .54 .25 .28 0 0 .18"], T: [0.82, "0 1 .82 1", ".41 1 .41 0"], U: [0.7, "~0 1 .01 .3 .35 0 .69 .3 .7 1"], V: [0.74, "0 1 .37 0", ".37 0 .74 1"], W: [1, "0 1 .25 0", ".25 0 .5 .8", ".5 .8 .75 0", ".75 0 1 1"], X: [0.68, "0 0 .68 1", "0 1 .68 0"],
  Y: [0.7, "0 1 .35 .5 .7 1", ".35 .5 .35 0"], Z: [0.6, "0 1 .6 1", ".6 1 0 0", "0 0 .6 0"], "&": [0.76, "~.76 0 .2 .7 .26 .97 .5 .92 .46 .66 .06 .36 .1 .06 .4 .02 .74 .4"], "'": [0.06, ".05 1 .02 .8"], " ": [0.28],
};
/** A stroke with a raised ridge down its middle, like cut and gilded lettering: thick going down, thin going across. */
function stroke(pts: readonly (readonly [number, number])[], fat: number, thin: number, deep: number, closed: boolean): BufferGeometry {
  const pos: number[] = [], n = pts.length, row = (i: number) => {
    const p = pts[(i + n) % n], a = closed ? pts[(i - 1 + n) % n] : pts[Math.max(0, i - 1)], b = closed ? pts[(i + 1) % n] : pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, w = thin + (fat - thin) * Math.pow(Math.abs(dy) / l, 1.3);
    return [[p[0] - (dy / l) * w, p[1] + (dx / l) * w, 0], [p[0], p[1], deep], [p[0] + (dy / l) * w, p[1] - (dx / l) * w, 0]];
  };
  for (let i = 0; i < (closed ? n : n - 1); i++) { const a = row(i), b = row(i + 1); for (const k of [0, 1]) pos.push(...a[k], ...a[k + 1], ...b[k], ...b[k], ...a[k + 1], ...b[k + 1]); }
  if (!closed) { const a = row(0), b = row(n - 1); pos.push(...a[0], ...a[2], ...a[1], ...b[0], ...b[1], ...b[2]); }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.computeVertexNormals();
  // Bowls are smooth along the stroke; the ridge and the ends stay crisp.
  return n > 2 ? toCreasedNormals(g, 0.45) : g;
}
export type LetterOptions = { size: number; color?: ColorRepresentation; mat?: Mat; gap?: number; deep?: number; fat?: number };
/** Raised letters centred on the origin, facing +Z. */
export function letters(bag: Bag, text: string, m: Matrix4, o: LetterOptions) {
  const fat = o.fat ?? 0.085, thin = fat * 0.42, deep = o.deep ?? 0.09, gap = (o.gap ?? 0.2) + fat, color = o.color ?? "#c08d45", mat = o.mat ?? "brass";
  const chars = [...text.toUpperCase()], glyphs = chars.map((ch) => GLYPHS[ch] ?? GLYPHS[" "]);
  // letters with open sides tuck in towards their neighbour; a bare upright needs a little more air
  const kern = chars.map((c, i): number => { const pair = (chars[i - 1] ?? "") + c; return pair === "LY" ? -0.24 : pair === "TT" ? -0.1 : /[EOPS]T|TS/.test(pair) ? -0.12 : /I/.test(pair) ? 0.1 : 0; });
  let x = -(glyphs.reduce((s, g) => s + g[0] + gap, -gap) + kern.reduce((a, b) => a + b, 0)) / 2;
  bag.in(m.clone().multiply(at(0, 0, 0, 0, 0, 0, o.size)), () => {
    for (const [i, [w, ...strokes]] of glyphs.entries()) {
      x += kern[i];
      for (const s of strokes) {
        const kind = s[0] === "~" || s[0] === "o" ? s[0] : "", v = (kind ? s.slice(1) : s).trim().split(/\s+/).map(Number), pts: [number, number][] = [];
        for (let k = 0; k < v.length; k += 2) pts.push([x + v[k], v[k + 1] - 0.5]);
        const run: [number, number][] = kind ? new CatmullRomCurve3(pts.map(([a, b]) => new Vector3(a, b, 0)), kind === "o", "centripetal").getPoints(kind === "o" ? 26 : 18).slice(0, kind === "o" ? -1 : undefined).map((p) => [p.x, p.y]) : pts;
        if (kind) bag.add(stroke(run, fat, thin, deep, kind === "o"), color, null, mat, 1);
        else for (let k = 0; k < run.length - 1; k++) {
          bag.add(stroke([run[k], run[k + 1]], fat, thin, deep, false), color, null, mat, 1);
          const steep = Math.abs(run[k + 1][1] - run[k][1]) > 0.35;
          // Serifs where an upright meets the line.
          if (steep) for (const e of [run[k], run[k + 1]]) if (Math.abs(Math.abs(e[1]) - 0.5) < 0.02) bag.add(stroke([[e[0] - fat * 1.75, e[1]], [e[0] + fat * 1.75, e[1]]], thin * 0.9, thin * 0.9, deep * 0.7, false), color, null, mat, 1);
        }
      }
      x += w + gap;
    }
  });
}
