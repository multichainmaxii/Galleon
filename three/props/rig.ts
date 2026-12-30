/**
 * One moving toy in a handful of draw calls. Every piece is baked into one of three
 * surfaces (matte paint, glossy enamel, self-lit) and follows a bone, so a cat with a
 * tail, ears and eyelids still costs three draws.
 */
import {
  Bone, BufferAttribute, BufferGeometry, Color, CustomBlending, DynamicDrawUsage, Euler, Float32BufferAttribute, Group, InstancedBufferAttribute,
  InstancedBufferGeometry, Matrix3, Matrix4, Mesh, MeshBasicMaterial, OneFactor, OneMinusSrcAlphaFactor, Quaternion, ShaderMaterial, Skeleton,
  SkinnedMesh, Sphere, Uint16BufferAttribute, Vector3, type Material,
} from "three";
import { toy } from "../toy";
import type { Quality } from "../contracts";
import { cap, ball, clamp01, sculpt, smooth, type Paint, type Vec } from "./shapes";
import { SHAPES_GLSL } from "./glsl";

export type Layer = "matte" | "gloss" | "lit";
export type At = { p?: Vec; r?: Vec; s?: Vec | number; /** Second pose in model space, for a shape change. */ to?: Matrix4 };
export type Follow = Bone | { chain: readonly Bone[]; /** 0..chain.length-1 for a point in model space */ along: (p: Vector3) => number };

type Baked = { geos: Partial<Record<Layer, BufferGeometry>>; refs: number };
const store = new Map<string, Baked>();
type Bucket = { pos: number[]; nor: number[]; col: number[]; si: number[]; sw: number[]; idx: number[]; pos2: number[]; nor2: number[] };

const V = new Vector3(), N = new Vector3(), C = new Color(), E = new Euler(), Q = new Quaternion(), S = new Vector3(), P = new Vector3();
export const place = (p: Vec = [0, 0, 0], r: Vec = [0, 0, 0], s: Vec | number = 1): Matrix4 =>
  new Matrix4().compose(P.set(...p), Q.setFromEuler(E.set(r[0], r[1], r[2])), typeof s === "number" ? S.setScalar(s) : S.set(...s));

let born = 0;

export class Rig {
  readonly object = new Group();
  readonly bones: Bone[] = [];
  private rest = new Map<Bone, Vector3>();
  private buckets: Partial<Record<Layer, Bucket>> | null = null;
  private skeleton: Skeleton | null = null;
  private meshes: SkinnedMesh[] = [];
  /** Own material, so each toy can pulse on its own. */
  readonly lit = new MeshBasicMaterial({ vertexColors: true });
  /** Keeps two of the same pet from blinking together. */
  readonly phase = (born++ * 7.31) % 60;
  /** satin bakes matte and gloss into one surface, for small things. */
  constructor(private key: string, readonly q: Quality, private morph = false, private satin = false) { this.key = `${key}@${q}`; }

  /** Trims the busiest models to stay in budget. */
  detail = 1;
  /** Segment count for this quality. */
  n(full: number) { return Math.max(5, Math.round(full * (this.q === 0 ? 0.55 : this.q === 1 ? 0.76 : 1) * this.detail)); }

  /** x, y, z are in model space, whatever the parent. */
  bone(parent: Bone | null, x: number, y: number, z: number): Bone {
    const b = new Bone(), at = new Vector3(x, y, z);
    this.rest.set(b, at);
    b.position.copy(at);
    if (parent) { b.position.sub(this.rest.get(parent) as Vector3); parent.add(b); } else this.object.add(b);
    this.bones.push(b);
    return b;
  }
  /** Runs the modelling only the first time this toy is made. */
  model(build: () => void) {
    let baked = store.get(this.key);
    if (!baked) {
      this.buckets = {};
      build();
      baked = { geos: {}, refs: 0 };
      for (const layer of ["matte", "gloss", "lit"] as const) { const b = this.buckets[layer]; if (b) baked.geos[layer] = this.bake(b); }
      this.buckets = null;
      store.set(this.key, baked);
    }
    baked.refs++;
    this.object.updateMatrixWorld(true);
    this.skeleton = new Skeleton(this.bones);
    const rim = this.morph ? 0.78 : 0.8;
    const mats: Record<Layer, Material> = {
      matte: toy("#ffffff", { vertex: true, rough: 0.74, rim, paint: 0.5 }),
      gloss: this.satin ? toy("#ffffff", { vertex: true, rough: 0.36, metal: 0.05, rim: rim + 0.1, paint: 0.4 }) : toy("#ffffff", { vertex: true, rough: 0.24, metal: 0.12, rim: rim + 0.1, paint: 0.22 }),
      lit: this.lit,
    };
    for (const layer of ["matte", "gloss", "lit"] as const) {
      const geo = baked.geos[layer];
      if (!geo) continue;
      const m = new SkinnedMesh(geo, mats[layer]);
      m.bind(this.skeleton);
      m.boundingSphere = new Sphere(new Vector3(0, 0.3, 0), 1);
      m.castShadow = layer !== "lit";
      m.receiveShadow = layer === "matte";
      this.meshes.push(m);
      this.object.add(m);
    }
  }
  set curl(v: number) { for (const m of this.meshes) if (m.morphTargetInfluences) m.morphTargetInfluences[0] = v; }

  /** at.p and at.r are measured from the bone (or from the first bone of a chain). */
  add(layer: Layer, geo: BufferGeometry, color: Paint, follow: Follow, at: At = {}) {
    if (!this.buckets) throw new Error("add() belongs inside model()");
    if (this.satin && layer === "matte") layer = "gloss";
    const b = (this.buckets[layer] ??= { pos: [], nor: [], col: [], si: [], sw: [], idx: [], pos2: [], nor2: [] });
    const first = follow instanceof Bone ? follow : follow.chain[0];
    const local = place(at.p, at.r, at.s);
    const m = local.clone().premultiply(new Matrix4().setPosition(this.rest.get(first) as Vector3));
    const nm = new Matrix3().getNormalMatrix(m);
    const to = at.to, nm2 = to ? new Matrix3().getNormalMatrix(to) : null;
    const pos = geo.attributes.position, nor = geo.attributes.normal, start = b.pos.length / 3;
    if (typeof color !== "function") C.set(color);
    for (let i = 0; i < pos.count; i++) {
      V.fromBufferAttribute(pos, i); N.fromBufferAttribute(nor, i);
      if (typeof color === "function") color(V, N, C);
      b.col.push(C.r, C.g, C.b);
      if (this.morph) {
        const a = V.clone(), c = N.clone();
        if (to && nm2) { a.applyMatrix4(to); c.applyMatrix3(nm2).normalize(); }
        else { a.applyMatrix4(m).sub(TUCK).multiplyScalar(0.3).add(TUCK); c.applyMatrix3(nm).normalize(); }
        b.pos2.push(a.x, a.y, a.z); b.nor2.push(c.x, c.y, c.z);
      }
      V.applyMatrix4(m); N.applyMatrix3(nm).normalize();
      b.pos.push(V.x, V.y, V.z); b.nor.push(N.x, N.y, N.z);
      if (follow instanceof Bone) { b.si.push(this.bones.indexOf(follow), 0, 0, 0); b.sw.push(1, 0, 0, 0); }
      else {
        const k = Math.min(follow.chain.length - 1, Math.max(0, follow.along(V))), j = Math.min(follow.chain.length - 2, Math.floor(k)), f = k - j;
        b.si.push(this.bones.indexOf(follow.chain[j]), this.bones.indexOf(follow.chain[j + 1]), 0, 0); b.sw.push(1 - f, f, 0, 0);
      }
    }
    const flip = m.determinant() < 0, count = geo.index ? geo.index.count : pos.count;
    const ix = (i: number) => start + (geo.index ? geo.index.getX(i) : i);
    for (let i = 0; i < count; i += 3) b.idx.push(ix(i), ix(i + (flip ? 2 : 1)), ix(i + (flip ? 1 : 2)));
    geo.dispose();
  }
  private bake(b: Bucket): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(b.pos, 3));
    g.setAttribute("normal", new Float32BufferAttribute(b.nor, 3));
    g.setAttribute("color", new Float32BufferAttribute(b.col, 3));
    g.setAttribute("skinIndex", new Uint16BufferAttribute(b.si, 4));
    g.setAttribute("skinWeight", new Float32BufferAttribute(b.sw, 4));
    g.setIndex(b.idx);
    if (this.morph) { g.morphAttributes.position = [new Float32BufferAttribute(b.pos2, 3)]; g.morphAttributes.normal = [new Float32BufferAttribute(b.nor2, 3)]; }
    g.boundingSphere = new Sphere(new Vector3(0, 0.3, 0), 1);
    return g;
  }
  dispose() {
    const baked = store.get(this.key);
    if (baked && this.meshes.length && --baked.refs <= 0) { for (const g of Object.values(baked.geos)) g.dispose(); store.delete(this.key); }
    this.meshes.length = 0;
    this.skeleton?.dispose();
    this.lit.dispose();
    this.object.removeFromParent();
  }
}
/** Centre of a curled-up creature. */
export const TUCK = new Vector3(0, 0.15, 0);

export type EyeLook = { white?: Paint; iris: [string, string]; irisSize?: number; pupilSize?: number; slim?: number; lid: Paint; yaw?: number; pitch?: number; glint?: number };
export type Eye = { ball: Bone; lid: Bone; glint: Bone };
/** Big glossy eye with an eyelid. Call eyeBones before model(), eyeModel inside it. */
export function eyeBones(rig: Rig, head: Bone, x: number, y: number, z: number): Eye {
  return { ball: rig.bone(head, x, y, z), lid: rig.bone(head, x, y, z), glint: rig.bone(head, x, y, z) };
}
export function eyeModel(rig: Rig, eye: Eye, r: number, o: EyeLook) {
  const n = rig.n(20), rot: Vec = [o.pitch ?? 0, o.yaw ?? 0, 0], iris = o.irisSize ?? 0.95, pupil = o.pupilSize ?? 0.6;
  const dark = new Color("#1c0f33"), top = new Color(o.iris[0]), low = new Color(o.iris[1]);
  rig.add("gloss", ball(r, n), o.white ?? "#fff6e6", eye.ball);
  rig.add("gloss", cap(r * 1.02, iris + 0.13, n), dark, eye.ball, { r: rot });
  rig.add("gloss", cap(r * 1.04, iris, n, 4), (p, _n, out) => { out.copy(top).lerp(low, smooth(r * 0.45, -r * 0.6, p.y)); }, eye.ball, { r: rot });
  rig.add("gloss", slit(cap(r * 1.058, pupil, n, 4), r * 1.058, o.slim ?? 1), "#150a26", eye.ball, { r: rot });
  const g = o.glint ?? 1;
  // The catchlights keep still while the eye looks about.
  rig.add("lit", ball(r * 0.23 * g, 8, 1, 1.15, 0.4), "#ffffff", eye.glint, { p: glintAt(r, -0.36, 0.42), r: [-0.45, -0.38, 0] });
  rig.add("lit", ball(r * 0.1 * g, 6, 1, 1, 0.4), "#ffffff", eye.glint, { p: glintAt(r, 0.36, -0.36), r: [0.38, 0.38, 0] });
  rig.add("matte", cap(r * 1.12, Math.PI * 0.52, n, 6), o.lid, eye.lid, { r: [-Math.PI / 2, 0, 0] });
}
function glintAt(r: number, x: number, y: number): Vec {
  return [x * r * 1.05, y * r * 1.05, Math.sqrt(1 - x * x - y * y) * r * 1.05];
}
/** Narrows a cap from side to side but keeps it on the eyeball. */
const slit = (g: BufferGeometry, r: number, slim: number) => (slim === 1 ? g : sculpt(g, (p) => { p.x *= slim; p.z = Math.sqrt(Math.max(0, r * r - p.x * p.x - p.y * p.y)); }));
/** shut 0 is wide awake, 1 is asleep. Negative opens further, in surprise. */
export const setLid = (eye: Eye, shut: number, slant = 0) => { eye.lid.rotation.set(-1.12 + shut * 2.5, 0, slant); eye.glint.scale.setScalar(shut > 0.5 ? 0.001 : 1); };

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

/** A few glowing billboards (halos, stars, flames, bolts) in one draw. */
export const GLOW = 0, STAR = 1, FLAME = 2, HALO = 3, BOLT = 4, DUST = 5;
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
void main(){ gl_FragColor = moteShape(vUv, vTint, vKind, vSeed);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
});
