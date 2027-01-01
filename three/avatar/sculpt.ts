/** Clay tools: grids, tapered tubes, and a batch that bakes everything onto one skeleton. */
import { BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, Matrix3, Matrix4, Uint16BufferAttribute, Vector3, Vector4, Euler, Quaternion, type ColorRepresentation } from "three";
import type { Quality } from "../contracts";
import { matIndex, type Mat } from "../surface";

export type P3 = [number, number, number];
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const bump = (x: number, at: number, width: number) => Math.exp(-(((x - at) / width) ** 2));
/** Thins every tube, blob and ring, down to the smallest button, for the quality being built. */
let detail = 1;
const thin = (n: number, min: number) => Math.max(Math.min(n, min), Math.round(n * detail));
/** Segment counts for a quality level. Also sets the overall detail, so call it before modelling. */
export const segs = (q: Quality) => {
  detail = q === 0 ? 0.6 : q === 1 ? 0.78 : 1;
  return (n: number, min = 4) => Math.max(q === 0 ? Math.min(min, 5) : min, Math.round(n * (q === 0 ? 0.42 : q === 1 ? 0.62 : 0.8)));
};
export type Seg = ReturnType<typeof segs>;
export const mat = (p: P3 = [0, 0, 0], r: P3 = [0, 0, 0], s: P3 | number = 1) =>
  new Matrix4().compose(new Vector3(...p), new Quaternion().setFromEuler(new Euler(...r)), typeof s === "number" ? new Vector3(s, s, s) : new Vector3(...s));
export const mix = (a: ColorRepresentation, b: ColorRepresentation, t: number) => new Color(a).lerp(new Color(b), t);
/** A colour brighter than white, for glints and lamps. */
export const hot = (c: ColorRepresentation, power: number) => new Color(c).multiplyScalar(power);

/** Sheet of nu by nv cells. Seen from outside, u runs right and v runs down. */
export function grid(nu: number, nv: number, fn: (u: number, v: number, out: Vector3) => void, closed = false): BufferGeometry {
  const cols = closed ? nu : nu + 1, p = new Vector3();
  const pos: number[] = [], uv: number[] = [], index: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i < cols; i++) {
    fn(i / nu, j / nv, p);
    pos.push(p.x, p.y, p.z); uv.push(i / nu, j / nv);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * cols + i, b = j * cols + ((i + 1) % cols), c = a + cols, d = b + cols;
    index.push(a, c, d, a, d, b);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  // Which way v runs: the lie of hair, the drop of cloth.
  const flow: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i < cols; i++) {
    const a = (Math.max(0, j - 1) * cols + i) * 3, b = (Math.min(nv, j + 1) * cols + i) * 3;
    p.set(pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2]).normalize(); flow.push(p.x, p.y, p.z);
  }
  g.setAttribute("flow", new Float32BufferAttribute(flow, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
/** Ellipsoid, optionally pushed about by a displacement. */
export function blob(rx: number, ry: number, rz: number, nu: number, nv: number, warp?: (p: Vector3) => void): BufferGeometry {
  return grid(thin(nu, 5), thin(nv, 4), (u, v, o) => {
    const a = u * Math.PI * 2, b = v * Math.PI, s = Math.sin(b);
    o.set(Math.sin(a) * s, Math.cos(b), Math.cos(a) * s);
    warp?.(o);
    o.set(o.x * rx, o.y * ry, o.z * rz);
  }, true);
}
/** Plump rounded-square cushion facing +Z. */
export const pad = (w: number, h: number, deep: number, nu = 16, nv = 5) => grid(nu, nv, (u, v, o) => {
  const a = u * Math.PI * 2, t = v * Math.PI, k = Math.sin(t) / Math.pow(Math.abs(Math.sin(a)) ** 3.4 + Math.abs(Math.cos(a)) ** 3.4, 1 / 3.4);
  o.set(Math.sin(a) * k * w, -Math.cos(a) * k * h, Math.cos(t) * deep);
}, true);
export type LockOptions = {
  /** Thickness across the second axis, 1 is round. */ flat?: number;
  /** Direction the flat face looks. */ face?: P3;
  start?: boolean; end?: boolean; sides?: number; steps?: number;
  twist?: number;
  /** Lengthwise grooves, for a clump of hair: how many and how deep. */ groove?: [number, number];
  /** Keep every ring, so stripes stay where they are painted. */ crisp?: boolean;
};
/** A tapered, round-ended tube through some points: hair locks, thumbs, straps, horns. */
export function lock(points: P3[], radius: (t: number) => number, o: LockOptions = {}): BufferGeometry {
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, "centripetal");
  const sides = thin(o.sides ?? 8, 4), steps = o.crisp ? o.steps ?? 8 : thin(o.steps ?? 8, 4), flat = o.flat ?? 1;
  const length = Math.max(1e-4, curve.getLength());
  const c = new Vector3(), T = new Vector3(), Z = new Vector3(...(o.face ?? [0.13, 0.21, 1])).normalize(), X = new Vector3();
  const last = new Vector3(), turn = new Quaternion();
  const centers: Vector3[] = [], xs: Vector3[] = [], zs: Vector3[] = [], rs: number[] = [];
  for (let j = 0; j <= steps; j++) {
    const v = j / steps, t = lerp(v, (1 - Math.cos(v * Math.PI)) / 2, 0.75);
    curve.getPoint(t, c); curve.getTangent(t, T);
    if (j > 0) Z.applyQuaternion(turn.setFromUnitVectors(last, T));
    last.copy(T);
    Z.addScaledVector(T, -Z.dot(T));
    if (Z.lengthSq() < 1e-6) Z.set(T.y, -T.x, 0.01);
    Z.normalize(); X.crossVectors(Z, T).normalize();
    let r = radius(t);
    const cap = Math.min(0.45, r / length);
    if (o.start !== false && t < cap) r *= Math.sqrt(Math.max(0, 1 - (1 - t / cap) ** 2));
    if (o.end !== false && t > 1 - cap) r *= Math.sqrt(Math.max(0, 1 - (1 - (1 - t) / cap) ** 2));
    centers.push(c.clone()); xs.push(X.clone()); zs.push(Z.clone()); rs.push(r);
  }
  return grid(sides, steps, (u, v, out) => {
    const j = Math.round(v * steps), a = u * Math.PI * 2 + (o.twist ?? 0) * v + (o.groove ? Math.PI : 0), r = rs[j] * (o.groove ? 1 + o.groove[1] * Math.cos(a * o.groove[0]) : 1);
    out.copy(centers[j]).addScaledVector(xs[j], Math.sin(a) * r).addScaledVector(zs[j], Math.cos(a) * r * flat);
  }, true);
}
/** Soft ring round the Y axis; shape() can vary its radius, height and thickness by angle. */
export function ring(r: number, tube: number, nu: number, nv: number, shape?: (a: number) => { r?: number; y?: number; k?: number }, flat = 1, depth = 1): BufferGeometry {
  return grid(thin(nu, 7), thin(nv, 4), (u, v, o) => {
    const a = u * Math.PI * 2, b = v * Math.PI * 2, s = shape?.(a) ?? {};
    const k = tube * (s.k ?? 1), R = r * (s.r ?? 1) + Math.sin(b) * k;
    o.set(Math.sin(a) * R, Math.cos(b) * k * flat + (s.y ?? 0), Math.cos(a) * R * depth);
  }, true);
}

export type PaintFn = (out: Color, p: Vector3, u: number, v: number) => void;
export type Paint = ColorRepresentation | PaintFn;
export type SetWeight = (bone: number, weight: number) => void;
/** A bone index (geometry is in that bone's space) or a weight painter (geometry is in body space). */
export type Bind = number | ((p: Vector3, u: number, v: number, set: SetWeight) => void);

/** Four numbers per vertex for the avatar shader; what they mean depends on the material. See cloth.ts. */
export type Fx = P4 | ((out: Vector4, p: Vector3, u: number, v: number) => void);
export type P4 = [number, number, number, number];
/** strands: how many hairs run round a clump of fur. */
export type AddOptions = { at?: Matrix4; crisp?: boolean; mat?: Mat; fx?: Fx; strands?: number };
/** A light that is part of the material: glows with its own colour. */
export const lit = (power: number): P4 => [0, 9, power, 0];
/** A finished piece, already on its bones. */
export type Clay = Readonly<Record<"pos" | "nor" | "col" | "mats" | "fx" | "si" | "sw" | "idx", ArrayLike<number>>>;
/** The same piece in a third of the memory, for keeping. */
export const fired = (c: Clay): Clay => ({ pos: new Float32Array(c.pos), nor: new Float32Array(c.nor), col: new Float32Array(c.col), mats: new Uint8Array(c.mats), fx: new Float32Array(c.fx), si: new Uint8Array(c.si), sw: new Float32Array(c.sw), idx: new Uint16Array(c.idx) });
/** Finds something made before, or makes it. Only the `most` used latest are kept. */
export function keep<T>(shelf: Map<string, T>, key: string, most: number, make: () => T): T {
  const had = shelf.get(key), it = had ?? make(); shelf.delete(key); shelf.set(key, it);
  if (shelf.size > most) shelf.delete(shelf.keys().next().value as string);
  return it;
}
const NO_FX: P4 = [0, 9, 0, 0];
let clump = 0;

export class Batch {
  private pos: number[] = []; private nor: number[] = []; private col: number[] = []; private mats: number[] = []; private fx: number[] = [];
  private si: number[] = []; private sw: number[] = []; private idx: number[] = [];
  constructor(private rest: readonly Matrix4[]) {}
  /** crisp paints each triangle one colour, for hard stripes. Takes ownership of geo. */
  add(geo: BufferGeometry, paint: Paint, bind: Bind, o: AddOptions = {}): void {
    const m = new Matrix4();
    if (typeof bind === "number") m.copy(this.rest[bind]);
    if (o.at) m.multiply(o.at);
    let g = geo;
    if (o.crisp && g.index) { g = geo.toNonIndexed(); geo.dispose(); }
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, F = g.attributes.flow, hair = o.mat === "fur" && F, id = matIndex(o.mat ?? "plain"), shift = (clump = (clump + 7.31) % 97), many = o.strands ?? 9;
    const nm = new Matrix3().getNormalMatrix(m), turn = new Matrix3().setFromMatrix4(m), flip = m.determinant() < 0;
    const base = this.pos.length / 3, p = new Vector3(), n = new Vector3(), c = new Color(), f = new Vector4(), w: number[] = [], b: number[] = [];
    const set: SetWeight = (bone, weight) => { if (weight > 0.002) { b.push(bone); w.push(weight); } };
    if (typeof paint !== "function") c.set(paint);
    const cp = new Vector3();
    for (let i = 0; i < P.count; i++) {
      p.fromBufferAttribute(P, i);
      let u = U ? U.getX(i) : 0, v = U ? U.getY(i) : 0;
      if (typeof paint === "function") {
        if (!o.crisp) paint(c, p, u, v);
        else if (i % 3 === 0) {
          cp.set(0, 0, 0); let cu = 0, cv = 0;
          for (let k = 0; k < 3; k++) { cp.x += P.getX(i + k) / 3; cp.y += P.getY(i + k) / 3; cp.z += P.getZ(i + k) / 3; cu += U.getX(i + k) / 3; cv += U.getY(i + k) / 3; }
          paint(c, cp, cu, cv);
        }
      }
      if (hair) { n.fromBufferAttribute(F, i).applyMatrix3(turn).normalize(); f.set(n.x, n.y, n.z, shift + Math.abs(u - 0.5) * 2 * many); }
      else if (typeof o.fx === "function") { f.set(...NO_FX); o.fx(f, p, u, v); }
      else f.set(...(o.fx ?? NO_FX));
      p.applyMatrix4(m); n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
      this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.col.push(c.r, c.g, c.b); this.mats.push(id); this.fx.push(f.x, f.y, f.z, f.w);
      b.length = w.length = 0;
      if (typeof bind === "number") set(bind, 1); else { u = clamp(u); v = clamp(v); bind(p, u, v, set); }
      let sum = 0; for (let k = 0; k < 4; k++) sum += w[k] ?? 0;
      for (let k = 0; k < 4; k++) { this.si.push(b[k] ?? 0); this.sw.push((w[k] ?? 0) / (sum || 1)); }
    }
    const I = g.index, count = I ? I.count : P.count;
    const X = this.pos, same = (i: number, j: number) => Math.abs(X[i * 3] - X[j * 3]) + Math.abs(X[i * 3 + 1] - X[j * 3 + 1]) + Math.abs(X[i * 3 + 2] - X[j * 3 + 2]) < 1e-6;
    for (let i = 0; i < count; i += 3) {
      const a = I ? I.getX(i) : i, d = I ? I.getX(i + 1) : i + 1, e = I ? I.getX(i + 2) : i + 2;
      // Poles collapse to a point; their empty triangles are not worth drawing.
      if (same(base + a, base + d) || same(base + d, base + e) || same(base + e, base + a)) continue;
      if (flip) this.idx.push(base + a, base + e, base + d); else this.idx.push(base + a, base + d, base + e);
    }
    g.dispose();
  }
  /** Keeps what has been modelled so far, to be stamped onto any number of wizards. Colours are kept as the painter left them, as amounts or as paint. */
  clay(): Clay {
    return { pos: this.pos, nor: this.nor, col: this.col, mats: this.mats, fx: this.fx, si: this.si, sw: this.sw, idx: this.idx };
  }
  /** Adds finished clay. tint turns the three amounts in each corner's colour into paint. */
  stamp(clay: Clay, tint: (amounts: Color) => void): void {
    const base = this.pos.length / 3, c = new Color(), { pos, nor, col, mats, fx, si, sw, idx } = clay;
    for (const [to, from] of [[this.pos, pos], [this.nor, nor], [this.mats, mats], [this.fx, fx], [this.si, si], [this.sw, sw]] as const) for (let i = 0; i < from.length; i++) to.push(from[i]);
    for (let i = 0; i < col.length; i += 3) { c.r = col[i]; c.g = col[i + 1]; c.b = col[i + 2]; tint(c); this.col.push(c.r, c.g, c.b); }
    for (let i = 0; i < idx.length; i++) this.idx.push(base + idx[i]);
  }
  build(): BufferGeometry | null {
    if (!this.idx.length) return null;
    const g = new BufferGeometry(), put = (name: string, data: number[], size: number) => g.setAttribute(name, new Float32BufferAttribute(data, size));
    put("position", this.pos, 3); put("normal", this.nor, 3); put("color", this.col, 3); put("aMat", this.mats, 1); put("aFx", this.fx, 4);
    g.setAttribute("skinIndex", new Uint16BufferAttribute(this.si, 4)); put("skinWeight", this.sw, 4);
    g.setIndex(this.idx);
    return g;
  }
}
/** The surfaces of one wizard. Each becomes one draw call: everything ordinary in `matte`, enchanted cloth in `cloth`, the aurora knit in `weave`. */
export type Kit = { matte: Batch; cloth: Batch; weave: Batch; s: Seg; /** Body space to chest-bone space. */ unchest: Matrix4 };
