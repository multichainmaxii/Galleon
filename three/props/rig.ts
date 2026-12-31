/**
 * One moving object in one or two draw calls. Every piece is baked into a single surface that
 * carries real materials per vertex, and follows a bone or a blend of bones, so a cat with fur,
 * a tail, ears and eyelids costs one draw and a wand two.
 */
import {
  Bone, BufferAttribute, BufferGeometry, Color, CustomBlending, DynamicDrawUsage, Euler, Float32BufferAttribute, Group, InstancedBufferAttribute,
  InstancedBufferGeometry, Matrix3, Matrix4, Mesh, MeshBasicMaterial, OneFactor, OneMinusSrcAlphaFactor, Quaternion, ShaderMaterial, Skeleton,
  SkinnedMesh, Sphere, Uint16BufferAttribute, Vector3, type MeshStandardMaterial,
} from "three";
import { matIndex, type Mat } from "../surface";
import type { Quality } from "../contracts";
import { flesh, type Flesh, type Muscle } from "./flesh";
import { ball, cap, clamp01, mix, smooth, type Paint, type Vec } from "./shapes";
import { KIND, propSkin, type Kind, type SkinLook } from "./skin";
import { SHAPES_GLSL } from "./glsl";

export type Layer = Mat | "lit";
type Four = readonly [number, number, number, number];
export type At = {
  p?: Vec; r?: Vec; s?: Vec | number; /** Second pose in model space, for a shape change. */ to?: Matrix4;
  /** How many times finer than the street the texture runs. */ grain?: number;
  /** Fixed roughness for a plain piece. */ rough?: number; /** Self-light, as a share of its colour. */ glow?: number;
  kind?: Kind; /** aEx for each vertex, in the piece's own space. */ ex?: (p: Vector3, n: Vector3) => Four;
};
export type Follow = Bone | { chain: readonly Bone[]; /** 0..chain.length-1 for a point in model space */ along: (p: Vector3) => number };

type Baked = { body: BufferGeometry | null; lit: BufferGeometry | null; refs: number };
const store = new Map<string, Baked>();
type Bucket = { pos: number[]; nor: number[]; col: number[]; si: number[]; sw: number[]; mat: number[]; ex: number[]; gr: number[]; idx: number[]; pos2: number[]; nor2: number[] };
const bucket = (): Bucket => ({ pos: [], nor: [], col: [], si: [], sw: [], mat: [], ex: [], gr: [], idx: [], pos2: [], nor2: [] });

const V = new Vector3(), N = new Vector3(), C = new Color(), E = new Euler(), Q = new Quaternion(), S = new Vector3(), P = new Vector3();
const F = new Vector3(), U = new Vector3(), W = new Vector3();
export const place = (p: Vec = [0, 0, 0], r: Vec = [0, 0, 0], s: Vec | number = 1): Matrix4 =>
  new Matrix4().compose(P.set(...p), Q.setFromEuler(E.set(r[0], r[1], r[2])), typeof s === "number" ? S.setScalar(s) : S.set(...s));

export type Coat = {
  /** Which points grow one; the number is a scale, 0 for none. */ where: (p: Vector3, n: Vector3) => number;
  /** Metres between roots, and the size of each piece. */ gap: number; long: number; wide: number;
  /** The way it lies. Need not be flat to the skin. */ flow: (p: Vector3, out: Vector3) => void;
  /** How far the tip stands off the skin, and the curve across it, in metres. */ lift?: number; dome?: number;
  paint: Paint; kind: "feather" | "scale"; mat: Mat; bars?: (p: Vector3) => number; seed?: number; /** Never fewer triangles than this many steps along. */ steps?: number;
};
export type Fur = {
  /** Hair length in metres at a point; 0 for bare skin. */ long: (p: Vector3, n: Vector3) => number;
  layers: number; /** Hairs per metre. */ fine: number; comb: (p: Vector3, out: Vector3) => void; paint: Paint;
};

let born = 0;

export class Rig {
  readonly object = new Group();
  readonly bones: Bone[] = [];
  private rest = new Map<Bone, Vector3>();
  private body: Bucket | null = null;
  private glow: Bucket | null = null;
  private skeleton: Skeleton | null = null;
  private meshes: SkinnedMesh[] = [];
  private skin: MeshStandardMaterial | null = null;
  /** Own material, so each one can pulse on its own. Colours are linear light and may pass 1. */
  readonly lit = new MeshBasicMaterial({ vertexColors: true });
  /** Keeps two of the same pet from blinking together. */
  readonly phase = (born++ * 7.31) % 60;
  constructor(private key: string, readonly q: Quality, private look: SkinLook = {}, private morph = false) { this.key = `${key}@${q}`; }

  /** Segment count for this quality. */
  n(full: number) { return Math.max(4, Math.round(full * [0.5, 0.72, 1][this.q])); }

  /** x, y, z are in model space, whatever the parent. */
  bone(parent: Bone | null, x: number, y: number, z: number): Bone {
    const b = new Bone(), at = new Vector3(x, y, z);
    this.rest.set(b, at);
    b.position.copy(at);
    if (parent) { b.position.sub(this.rest.get(parent) as Vector3); parent.add(b); } else this.object.add(b);
    this.bones.push(b);
    return b;
  }
  /** Runs the modelling only the first time this object is made. */
  model(build: () => void) {
    let baked = store.get(this.key);
    if (!baked) {
      this.body = bucket(); this.glow = bucket();
      build();
      baked = { body: this.bake(this.body), lit: this.bake(this.glow), refs: 0 };
      this.body = this.glow = null;
      store.set(this.key, baked);
    }
    baked.refs++;
    this.object.updateMatrixWorld(true);
    this.skeleton = new Skeleton(this.bones);
    this.skin = propSkin(this.look);
    for (const [geo, mat] of [[baked.body, this.skin], [baked.lit, this.lit]] as const) {
      if (!geo) continue;
      const m = new SkinnedMesh(geo, mat);
      m.bind(this.skeleton);
      m.boundingSphere = new Sphere(new Vector3(0, 0.3, 0), 1);
      m.castShadow = m.receiveShadow = mat === this.skin; m.renderOrder = -3;
      this.meshes.push(m);
      this.object.add(m);
    }
  }
  set curl(v: number) { for (const m of this.meshes) if (m.morphTargetInfluences) m.morphTargetInfluences[0] = v; }

  private follow(b: Bucket, bones: readonly Bone[], weights: readonly number[]) {
    for (let j = 0; j < 4; j++) { b.si.push(j < bones.length ? this.bones.indexOf(bones[j]) : 0); b.sw.push(weights[j] ?? 0); }
  }
  private tuck(b: Bucket) { if (this.morph) { b.pos2.push(TUCK.x + (V.x - TUCK.x) * 0.3, TUCK.y + (V.y - TUCK.y) * 0.3, TUCK.z + (V.z - TUCK.z) * 0.3); b.nor2.push(N.x, N.y, N.z); } }
  private put(b: Bucket, mat: number, ex: Four, grain: number, kind: number) {
    b.pos.push(V.x, V.y, V.z); b.nor.push(N.x, N.y, N.z); b.col.push(C.r, C.g, C.b); b.mat.push(mat); b.ex.push(...ex); b.gr.push(grain, kind);
  }

  /** at.p and at.r are measured from the bone (or from the first bone of a chain). */
  add(layer: Layer, geo: BufferGeometry, color: Paint, follow: Follow, at: At = {}) {
    const b = layer === "lit" ? this.glow : this.body;
    if (!b) throw new Error("add() belongs inside model()");
    const first = follow instanceof Bone ? follow : follow.chain[0];
    const m = place(at.p, at.r, at.s).premultiply(new Matrix4().setPosition(this.rest.get(first) as Vector3));
    const nm = new Matrix3().getNormalMatrix(m), to = at.to, nm2 = to ? new Matrix3().getNormalMatrix(to) : null;
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const pos = geo.attributes.position, nor = geo.attributes.normal, start = b.pos.length / 3, mat = layer === "lit" ? 0 : matIndex(layer), kind = KIND[at.kind ?? "plain"], own: Four = [at.rough ?? 0, at.glow ?? 0, 0, 0];
    if (typeof color !== "function") C.set(color);
    for (let i = 0; i < pos.count; i++) {
      V.fromBufferAttribute(pos, i); N.fromBufferAttribute(nor, i);
      if (typeof color === "function") color(V, N, C);
      const ex = at.ex ? at.ex(V, N) : own;
      if (this.morph) {
        const a = V.clone(), c = N.clone();
        if (to && nm2) { a.applyMatrix4(to); c.applyMatrix3(nm2).normalize(); } else { a.applyMatrix4(m).sub(TUCK).multiplyScalar(0.3).add(TUCK); c.applyMatrix3(nm).normalize(); }
        b.pos2.push(a.x, a.y, a.z); b.nor2.push(c.x, c.y, c.z);
      }
      V.applyMatrix4(m); N.applyMatrix3(nm).normalize();
      this.put(b, mat, ex, at.grain ?? 4, kind);
      if (follow instanceof Bone) this.follow(b, [follow], [1]);
      else { const k = Math.min(follow.chain.length - 1, Math.max(0, follow.along(V))), j = Math.max(0, Math.min(follow.chain.length - 2, Math.floor(k))), f = k - j; this.follow(b, [follow.chain[j], follow.chain[j + 1]], [1 - f, f]); }
    }
    const flip = m.determinant() < 0, count = geo.index ? geo.index.count : pos.count, ix = (i: number) => start + (geo.index ? geo.index.getX(i) : i);
    for (let i = 0; i < count; i += 3) b.idx.push(ix(i), ix(i + (flip ? 2 : 1)), ix(i + (flip ? 1 : 2)));
    geo.dispose();
  }

  /** Muscles to one continuous skin. Returns it, so a coat can be planted on top. */
  flesh(muscles: readonly Muscle[], cell: number, mat: Mat, paint: Paint, o: { grain?: number; rough?: number } = {}): Flesh {
    const b = this.body; if (!b) throw new Error("flesh() belongs inside model()");
    const f = flesh(muscles, cell * [1.7, 1.5, 1][this.q]), start = b.pos.length / 3;
    if (typeof paint !== "function") C.set(paint);
    for (let i = 0; i < f.count; i++) {
      V.fromArray(f.pos, i * 3); N.fromArray(f.nor, i * 3); if (typeof paint === "function") paint(V, N, C);
      this.put(b, matIndex(mat), [o.rough ?? 0, 0, 0, 0], o.grain ?? 2, 0); this.follow(b, f.bone[i], f.weight[i]); this.tuck(b);
    }
    for (const i of f.idx) b.idx.push(start + i);
    return f;
  }

  /** Evenly spread vertices of a skin, no two closer than the gap times their own scale. */
  scatter(f: Flesh, gap: number, seed: number, where: (p: Vector3, n: Vector3) => number): [index: number, scale: number][] {
    const grid = new Map<string, number[]>(), out: [number, number][] = [], p = new Vector3(), m = new Vector3(), key = (x: number, y: number, z: number) => `${x},${y},${z}`;
    const rank = Float32Array.from({ length: f.count }, (_, i) => wobble(i * 1.7 + seed)), order = Array.from({ length: f.count }, (_, i) => i).sort((x, y) => rank[x] - rank[y]);
    for (const i of order) {
      const k = where(p.fromArray(f.pos, i * 3), m.fromArray(f.nor, i * 3)); if (k <= 0) continue;
      const g = gap * k, cx = Math.floor(p.x / gap), cy = Math.floor(p.y / gap), cz = Math.floor(p.z / gap); let free = true;
      for (let x = -1; x <= 1 && free; x++) for (let y = -1; y <= 1 && free; y++) for (let z = -1; z <= 1 && free; z++) for (const j of grid.get(key(cx + x, cy + y, cz + z)) ?? []) if (Math.hypot(f.pos[j * 3] - p.x, f.pos[j * 3 + 1] - p.y, f.pos[j * 3 + 2] - p.z) < g) { free = false; break; }
      if (!free) continue;
      const cell = key(cx, cy, cz), here = grid.get(cell); if (here) here.push(i); else grid.set(cell, [i]);
      out.push([i, k]);
    }
    return out;
  }
  /** Overlapping feathers or scales, rooted all over a skin and lying along `flow`. */
  coat(f: Flesh, c: Coat) {
    const b = this.body; if (!b) return;
    const loose = [2.5, 1.55, 1][this.q], steps = c.steps ?? [1, 1, 2][this.q];
    for (const [i, k] of this.scatter(f, c.gap * loose, c.seed ?? 0, c.where)) {
      const seed = wobble(i * 3.1 + (c.seed ?? 0)); P.fromArray(f.pos, i * 3); W.fromArray(f.nor, i * 3);
      c.flow(P, F); F.addScaledVector(W, -F.dot(W)).normalize(); U.crossVectors(W, F).normalize(); F.addScaledVector(U, (seed - 0.5) * 0.35).normalize(); U.crossVectors(W, F).normalize();
      if (typeof c.paint === "function") c.paint(P, W, C); else C.set(c.paint);
      C.multiplyScalar(0.86 + seed * 0.28);
      const L = c.long * k * Math.sqrt(loose) * (0.9 + seed * 0.2), wide = c.wide * k * loose * 0.5, lift = (c.lift ?? 0.004) * k, dome = (c.dome ?? 0.003) * k, start = b.pos.length / 3, bars = c.bars?.(P) ?? 0;
      for (let v = 0; v <= steps; v++) for (let u = -1; u <= 1; u++) {
        const t = v / steps; V.copy(P).addScaledVector(F, (t - 0.12) * L).addScaledVector(U, u * wide).addScaledVector(W, 0.0008 + lift * t * (1.3 - 0.3 * t) + dome * (0.65 - u * u));
        N.copy(W).addScaledVector(U, u * 0.42).addScaledVector(F, 0.18 * t).normalize();
        this.put(b, matIndex(c.mat), [u, t, c.kind === "feather" ? bars : 0, seed], 1, KIND[c.kind]); this.follow(b, f.bone[i], f.weight[i]); this.tuck(b);
      }
      for (let v = 0; v < steps; v++) for (let u = 0; u < 2; u++) { const a = start + v * 3 + u; b.idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); }
    }
  }

  /** Slices of fur standing on a skin, each a little shorter of hairs than the last. */
  fur(f: Flesh, o: Fur) {
    const b = this.body; if (!b) return;
    const long = new Float32Array(f.count); for (let i = 0; i < f.count; i++) long[i] = o.long(V.fromArray(f.pos, i * 3), N.fromArray(f.nor, i * 3));
    const tris: number[] = []; for (let i = 0; i < f.idx.length; i += 3) if (long[f.idx[i]] > 0 && long[f.idx[i + 1]] > 0 && long[f.idx[i + 2]] > 0) tris.push(f.idx[i], f.idx[i + 1], f.idx[i + 2]);
    const used = [...new Set(tris)];
    for (let s = 1; s <= o.layers; s++) {
      const h = s / o.layers, map = new Map<number, number>();
      for (const i of used) {
        V.fromArray(f.pos, i * 3); N.fromArray(f.nor, i * 3); map.set(i, b.pos.length / 3);
        if (typeof o.paint === "function") o.paint(V, N, C); else C.set(o.paint);
        o.comb(V, F); F.addScaledVector(N, -F.dot(N)); const drop = V.dot(F) * 0.55, k = o.fine;
        const ex: Four = [(V.x - F.x * drop) * k, (V.y - F.y * drop) * k, (V.z - F.z * drop) * k, h];
        V.addScaledVector(N, long[i] * h * (1 - 0.25 * h)).addScaledVector(F, long[i] * h * h * 0.9); N.addScaledVector(F, 0.25 * h).normalize();
        this.put(b, matIndex("fur"), ex, 1, KIND.fur); this.follow(b, f.bone[i], f.weight[i]); this.tuck(b);
      }
      for (const i of tris) b.idx.push(map.get(i) as number);
    }
  }

  private bake(b: Bucket): BufferGeometry | null {
    if (!b.idx.length) return null;
    const g = new BufferGeometry();
    for (const [name, list, size] of [["position", b.pos, 3], ["normal", b.nor, 3], ["color", b.col, 3], ["skinWeight", b.sw, 4], ["aMat", b.mat, 1], ["aEx", b.ex, 4], ["aGr", b.gr, 2]] as const) g.setAttribute(name, new Float32BufferAttribute(list, size));
    g.setAttribute("skinIndex", new Uint16BufferAttribute(b.si, 4));
    g.setIndex(b.idx);
    if (this.morph) { g.morphAttributes.position = [new Float32BufferAttribute(b.pos2, 3)]; g.morphAttributes.normal = [new Float32BufferAttribute(b.nor2, 3)]; }
    g.boundingSphere = new Sphere(new Vector3(0, 0.3, 0), 1);
    return g;
  }
  dispose() {
    const baked = store.get(this.key);
    if (baked && this.meshes.length && --baked.refs <= 0) { baked.body?.dispose(); baked.lit?.dispose(); store.delete(this.key); }
    this.meshes.length = 0;
    this.skeleton?.dispose(); this.skin?.dispose(); this.lit.dispose();
    this.object.removeFromParent();
  }
}
/** Centre of a curled-up creature. */
export const TUCK = new Vector3(0, 0.12, 0);

export type EyeLook = { iris: Paint; /** Sine of the angle the iris covers. */ size?: number; pupil?: "eye" | "eyeSlit" | "eyeBar"; lid: Paint; lidMat?: Mat; yaw?: number; pitch?: number };
export type Eye = { ball: Bone; lid: Bone; low: Bone };
/** Call eyeBones before model(), eyeModel inside it. */
export function eyeBones(rig: Rig, head: Bone, x: number, y: number, z: number): Eye {
  return { ball: rig.bone(head, x, y, z), lid: rig.bone(head, x, y, z), low: rig.bone(head, x, y, z) };
}
export function eyeModel(rig: Rig, eye: Eye, r: number, o: EyeLook) {
  const n = rig.n(18), size = o.size ?? 0.8;
  rig.add("glaze", ball(r, n), o.iris, eye.ball, { r: [o.pitch ?? 0, o.yaw ?? 0, 0], kind: o.pupil ?? "eye", ex: (p) => [p.x / r, p.y / r, p.z / r, size] });
  for (const [b, s] of [[eye.lid, -1], [eye.low, 1]] as const) rig.add(o.lidMat ?? "skin", cap(r * 1.09, Math.PI * 0.5, n, 5), o.lid, b, { r: [(s * Math.PI) / 2, 0, 0], grain: 3, rough: 0.5 });
}
/** shut 0 is wide awake, 1 is asleep. `slant` tilts the brow. */
export const setLid = (eye: Eye, shut: number, slant = 0) => { eye.lid.rotation.set(-0.98 + shut * 1.1, 0, slant); eye.low.rotation.set(0.98 - shut * 0.8, 0, -slant * 0.5); };

const noise = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export const wobble = noise;
/** 0..1, closed for a blink every few seconds, sometimes twice. */
export function blink(t: number): number {
  const i = Math.floor(t / 3.1), f = t - i * 3.1, at = 0.5 + noise(i) * 1.7;
  const one = 1 - clamp01(Math.abs(f - at) / 0.09), two = noise(i + 40) > 0.6 ? 1 - clamp01(Math.abs(f - at - 0.27) / 0.08) : 0;
  return smooth(0, 0.8, Math.max(one, two));
}
/** -1..1, holds a direction and then turns quickly, the way animals look about. */
export function glance(t: number, every: number, seed: number): number {
  const i = Math.floor(t / every), f = t / every - i;
  const a = noise(i + seed) * 2 - 1, b = noise(i + 1 + seed) * 2 - 1;
  return a + (b - a) * smooth(0.82, 1, f);
}

/** A few small lights and wisps (halo, glint, flame, ring, arc, ember, smoke) in one draw. */
export const GLOW = 0, GLINT = 1, FLAME = 2, HALO = 3, ARC = 4, EMBER = 5, SMOKE = 6;
export class Motes {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private a: InstancedBufferAttribute; private b: InstancedBufferAttribute; private c: InstancedBufferAttribute;
  private tint = new Color();
  constructor(readonly count: number) {
    const g = new InstancedBufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new InstancedBufferAttribute(new Float32Array(count * 4), 4);
    this.b = new InstancedBufferAttribute(new Float32Array(count * 4), 4);
    this.c = new InstancedBufferAttribute(new Float32Array(count * 2), 2);
    for (const x of [this.a, this.b, this.c]) x.setUsage(DynamicDrawUsage);
    g.setAttribute("aPlace", this.a); g.setAttribute("aTint", this.b); g.setAttribute("aKind", this.c);
    g.instanceCount = count;
    g.boundingSphere = new Sphere(new Vector3(0, 0.3, 0), 1);
    this.mesh = new Mesh(g, moteMaterial());
    this.mesh.renderOrder = 3;
  }
  set(i: number, kind: number, x: number, y: number, z: number, size: number, color: string | Color, alpha: number, turn = 0) {
    const c = typeof color === "string" ? this.tint.set(color) : color;
    this.a.setXYZW(i, x, y, z, size);
    this.b.setXYZW(i, c.r, c.g, c.b, alpha);
    this.c.setXY(i, kind, turn);
  }
  flush() { this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true; }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
const moteMaterial = () => new ShaderMaterial({
  transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: OneFactor, blendDstAlpha: OneMinusSrcAlphaFactor,
  vertexShader: `attribute vec4 aPlace; attribute vec4 aTint; attribute vec2 aKind;
varying vec2 vUv; varying vec4 vTint; varying float vKind; varying float vSeed;
void main(){ vUv = position.xy; vTint = aTint; vKind = aKind.x; vSeed = aPlace.x * 91.7 + floor(aKind.y * 40.);
  vec4 mv = modelViewMatrix * vec4(aPlace.xyz, 1.); float s = aPlace.w * length(modelMatrix[0].xyz);
  float c = cos(aKind.y), d = sin(aKind.y);
  mv.xy += mat2(c, d, -d, c) * position.xy * s; mv.z += aKind.x < .5 ? -s * .22 : .04; // halos sit behind their source
  gl_Position = aTint.a <= .001 ? vec4(2., 2., 2., 1.) : projectionMatrix * mv; }`,
  fragmentShader: `varying vec2 vUv; varying vec4 vTint; varying float vKind; varying float vSeed;
${SHAPES_GLSL}
void main(){ gl_FragColor = moteShape(vUv, vTint, vKind, vSeed); }`,
});
