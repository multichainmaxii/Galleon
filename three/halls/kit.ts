/** Shared shapes, light and springs for the three halls. */
import {
  BufferAttribute, BufferGeometry, CapsuleGeometry, CatmullRomCurve3, Color, CustomBlending, Euler, ExtrudeGeometry, Group,
  InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, LatheGeometry, Matrix4, Mesh, OneFactor, OneMinusSrcAlphaFactor,
  Quaternion, ShaderMaterial, Shape, Sphere, SphereGeometry, TorusGeometry, UniformsLib, UniformsUtils, Vector2, Vector3,
  type ColorRepresentation, type IUniform, type Material, type MeshStandardMaterial, type Object3D,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Quality } from "../contracts";
import { mergeToy, toy, type Part } from "../toy";

export type P3 = readonly [number, number, number];
type Along = number | ((u: number) => number);
const val = (a: Along, u: number) => (typeof a === "number" ? a : a(u));
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a: number, b: number, v: number) => { const x = clamp((v - a) / (b - a)); return x * x * (3 - 2 * x); };

export function at(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx): Matrix4 {
  return new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz)), new Vector3(sx, sy, sz));
}

/** Scales segment counts to the device. */
export const segsFor = (q: Quality, trim = 1) => (n: number, min = 5) => Math.max(min, Math.round(n * [0.48, 0.72, 1][q] * trim));

// ---------------------------------------------------------------- shapes
export const box = (w: number, h: number, d: number, r = 0.12, seg = 1): BufferGeometry =>
  new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const blob = (rx: number, ry = rx, rz = rx, seg = 14): BufferGeometry => new SphereGeometry(1, seg, Math.max(5, Math.round(seg * 0.65))).scale(rx, ry, rz);
export const ring = (r: number, tube: number, seg = 24, rad = 6): BufferGeometry => new TorusGeometry(r, tube, rad, seg);

/** Turned on a lathe, every corner rounded. */
export function lathe(points: readonly (readonly [number, number])[], seg = 24, r = 0.08, arc = Math.PI * 2, start = 0): BufferGeometry {
  const out: Vector2[] = [];
  // Profiles must run anticlockwise for the skin to face outwards.
  const area = points.reduce((sum, [x, y], i) => { const [a, b] = points[(i + 1) % points.length]; return sum + x * b - a * y; }, 0);
  if (area < 0) points = [...points].reverse();
  points.forEach(([x, y], i) => {
    const p = new Vector2(x, y);
    if (i === 0 || i === points.length - 1 || r <= 0) { out.push(p); return; }
    const a = new Vector2(...points[i - 1]).sub(p), b = new Vector2(...points[i + 1]).sub(p);
    const cut = Math.min(r, a.length() * 0.45, b.length() * 0.45);
    if (Math.abs(a.angleTo(b)) > 2.75) { out.push(p); return; }
    const p0 = p.clone().add(a.setLength(cut)), p2 = p.clone().add(b.setLength(cut));
    if (r > 0.12) out.push(p0, p0.clone().add(p2).multiplyScalar(0.25).addScaledVector(p, 0.5), p2); else out.push(p0, p2);
  });
  return new LatheGeometry(out, seg, start, arc);
}

export type SweepOptions = { seg?: number; rad?: number; /** Which way the flat face looks. */ up?: P3 | ((u: number) => P3); closed?: boolean; straight?: boolean };
/** An oval drawn along a soft curve: ribbons, feathers, stems, claws. rx is the width, ry the thickness. */
export function sweep(points: readonly P3[], rx: Along, ry: Along, o: SweepOptions = {}): BufferGeometry {
  const seg = o.seg ?? 14, rad = o.rad ?? 6;
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)), o.closed ?? false, "centripetal");
  const pos: number[] = [], index: number[] = [];
  const c = new Vector3(), t = new Vector3(), side = new Vector3(), up = new Vector3(), v = new Vector3();
  const rows = o.closed ? seg + 1 : seg + 3;
  for (let i = 0; i < rows; i++) {
    const cap = !o.closed && (i === 0 || i === rows - 1);
    const u = o.closed ? i / seg : clamp((i - 1) / seg);
    curve.getPoint(u % (o.closed ? 1 : 2), c); curve.getTangent(u % (o.closed ? 1 : 2), t);
    const w = typeof o.up === "function" ? o.up(u) : (o.up ?? [0, 0.02, 1]);
    side.crossVectors(t, up.set(w[0], w[1], w[2])).normalize();
    up.crossVectors(side, t).normalize();
    for (let j = 0; j < rad; j++) {
      const a = (j / rad) * Math.PI * 2, k = cap ? 0 : 1;
      v.copy(c).addScaledVector(side, Math.cos(a) * val(rx, u) * k).addScaledVector(up, Math.sin(a) * val(ry, u) * k);
      if (cap) v.addScaledVector(t, (i === 0 ? -1 : 1) * val(ry, u) * 0.6);
      pos.push(v.x, v.y, v.z);
      if (i < rows - 1) { const p = i * rad + j, n = i * rad + ((j + 1) % rad); index.push(p, p + rad, n, n, p + rad, n + rad); }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(index); g.computeVertexNormals();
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
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(pos, 3)); g.setAttribute("uv", new BufferAttribute(uv, 2));
  g.setIndex(index); g.computeVertexNormals();
  return g;
}
/** A flat outline with thickness and soft edges, centred on z. */
export function slab(points: readonly (readonly [number, number])[] | Shape, depth: number, bevel = 0.06, curve = 6, rounds = 2): BufferGeometry {
  const s = points instanceof Shape ? points : new Shape(points.map((p) => new Vector2(...p)));
  const g = new ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: rounds, curveSegments: curve, steps: 1 });
  // Round where it curves, crisp where it turns.
  const soft = toCreasedNormals(g, 0.75); if (soft !== g) g.dispose();
  return soft.translate(0, 0, -depth / 2);
}
/** A closed outline through every point, without corners. */
export function softShape(points: readonly (readonly [number, number])[], steps: number): Shape {
  const curve = new CatmullRomCurve3(points.map(([x, y]) => new Vector3(x, y, 0)), true, "centripetal");
  return new Shape(curve.getPoints(steps).slice(0, -1).map((p) => new Vector2(p.x, p.y)));
}
export function cogShape(r: number, teeth: number, bite = 0.16): Shape {
  const s = new Shape();
  for (let i = 0; i < teeth; i++) for (const [k, f] of [[0.05, 1 - bite], [0.25, 1], [0.6, 1], [0.8, 1 - bite]] as const) {
    const a = ((i + k) / teeth) * Math.PI * 2, x = Math.cos(a) * r * f, y = Math.sin(a) * r * f;
    if (i === 0 && k === 0.05) s.moveTo(x, y); else s.lineTo(x, y);
  }
  s.closePath();
  return s;
}

// ---------------------------------------------------------------- painting and merging
type Paint = (centre: Vector3, color: Color) => void;
/** Collects parts, then bakes them with a hand-painted light-to-dusk wash on every piece. */
export class Bag {
  private parts: Part[] = [];
  private washes: { shade: number; colors: Float32Array | null; count: number }[] = [];
  private frames: Matrix4[] = [];
  add(geo: BufferGeometry, color: ColorRepresentation, m?: Matrix4, o: { shade?: number; paint?: Paint } = {}): this {
    const world = this.frames.reduce((acc, f) => acc.multiply(f), new Matrix4());
    if (m) world.multiply(m);
    const count = geo.index ? geo.index.count : geo.attributes.position.count;
    let colors: Float32Array | null = null;
    if (o.paint) {
      colors = new Float32Array(count * 3);
      const p = geo.attributes.position, c = new Color(), mid = new Vector3(), v = new Vector3();
      for (let i = 0; i < count; i += 3) {
        mid.set(0, 0, 0);
        for (let k = 0; k < 3; k++) mid.add(v.fromBufferAttribute(p, geo.index ? geo.index.getX(i + k) : i + k));
        o.paint(mid.multiplyScalar(1 / 3), c.set(color));
        for (let k = 0; k < 3; k++) c.toArray(colors, (i + k) * 3);
      }
    }
    this.parts.push({ geo, color, at: world });
    this.washes.push({ shade: o.shade ?? 1, colors, count });
    return this;
  }
  /** Everything added inside fn is placed relative to m. */
  in(m: Matrix4, fn: () => void): this { this.frames.push(m); fn(); this.frames.pop(); return this; }
  get empty() { return this.parts.length === 0; }
  build(): BufferGeometry {
    const g = mergeToy(this.parts);
    const p = g.attributes.position, c = g.attributes.color as BufferAttribute;
    let from = 0;
    for (const { shade, colors, count } of this.washes) {
      let lo = Infinity, hi = -Infinity;
      for (let i = from; i < from + count; i++) { const y = p.getY(i); if (y < lo) lo = y; if (y > hi) hi = y; }
      const h = Math.max(hi - lo, 1e-3), depth = shade * clamp(h * 1.4, 0.25, 1);
      for (let i = from; i < from + count; i++) {
        const k = (p.getY(i) - lo) / h, f = 1 + (0.7 + 0.42 * k - 1) * depth, cool = (1 - k) * 0.1 * depth, j = i - from;
        const r = colors ? colors[j * 3] : c.getX(i), gr = colors ? colors[j * 3 + 1] : c.getY(i), b = colors ? colors[j * 3 + 2] : c.getZ(i);
        c.setXYZ(i, r * f, gr * (f - cool), b * (f + cool));
      }
      from += count;
    }
    for (const { geo } of this.parts) geo.dispose();
    this.parts = []; this.washes = [];
    return g;
  }
}
export const MATTE = () => toy("#ffffff", { vertex: true, rough: 0.74 });
export const SHINY = () => toy("#ffffff", { vertex: true, rough: 0.34, metal: 0.22, rim: 0.85, paint: 0.4 });

export function meshOf(bag: Bag, material: Material, shadow = true): Mesh {
  const m = new Mesh(bag.build(), material);
  m.castShadow = shadow; m.receiveShadow = shadow;
  return m;
}

/** Adds a vertex wobble to a private toy material. */
export function sway(m: MeshStandardMaterial, head: string, body: string, uniforms: Record<string, IUniform>, key: string) {
  const dress = m.onBeforeCompile;
  m.onBeforeCompile = (shader, renderer) => {
    dress.call(m, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `${head}\n#include <common>`).replace("#include <begin_vertex>", `#include <begin_vertex>\n${body}`);
  };
  m.customProgramCacheKey = () => `halls-${key}`;
  return m;
}

// ---------------------------------------------------------------- light
const NOISE = `
float h21(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ return n2(p)*.55 + n2(p*2.1+3.)*.3 + n2(p*4.3+7.)*.15; }`;
export const GLSL_NOISE = NOISE;
export const foggy = (u: Record<string, IUniform>) => UniformsUtils.merge([UniformsLib.fog, u]) as Record<string, IUniform>;

/** Lamplit glass. Vertex colour is the light behind the pane. */
export function glassMaterial() {
  return new ShaderMaterial({
    fog: true, vertexColors: true, uniforms: foggy({ uPower: { value: 1 }, uT: { value: 0 } }),
    vertexShader: `#include <fog_pars_vertex>
varying vec3 vC, vN, vV, vP;
void main(){ vC = color; vP = position; vN = normalize(normalMatrix * normal); vec4 mvPosition = modelViewMatrix * vec4(position, 1.); vV = -mvPosition.xyz; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `#include <common>
#include <fog_pars_fragment>
uniform float uPower, uT; varying vec3 vC, vN, vV, vP; ${NOISE}
void main(){ float f = clamp(dot(normalize(vN), normalize(vV)), 0., 1.);
  float room = fbm(vP.xy * 1.7 + vP.z) ;
  float lick = .94 + .06 * sin(uT * 5. + vP.x * 3.) * sin(uT * 3.1 + vP.y * 2.);
  vec3 c = vC * (.62 + .75 * f * f) * (.72 + .62 * room) * lick * uPower;
  c += vC * vC * pow(f, 5.) * .5 * uPower + vec3(.25,.35,.5) * pow(1. - f, 3.) * .5;
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`,
  });
}

export type Puff = {
  p: P3; color: ColorRepresentation; size: number; power?: number;
  /** Metres travelled in one life; none means a still glow. */ rise?: number; /** Lives per second. */ rate?: number; phase?: number; drift?: P3;
  /** 1 is light, 0 is smoke. */ light?: number;
  /** 0: always seen. 1: only during a flare. */ flare?: number;
};
/** Glows, sparks and smoke, all in one draw. */
export class Puffs {
  mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  constructor(list: readonly Puff[]) {
    const g = new InstancedBufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const c = new Color(), col = new Float32Array(list.length * 4), pos = new Float32Array(list.length * 4), info = new Float32Array(list.length * 4), dr = new Float32Array(list.length * 4);
    const ball = new Sphere(new Vector3(0, 5, -4), 14);
    list.forEach((s, i) => {
      c.set(s.color); const k = s.power ?? 1;
      col.set([c.r * k, c.g * k, c.b * k, s.light ?? 1], i * 4);
      pos.set([...s.p, s.size], i * 4);
      info.set([s.rise ?? 0, s.rate ?? 0.3, s.phase ?? (i * 0.618) % 1, s.flare ?? 0], i * 4);
      dr.set([...(s.drift ?? [0, 0, 0]), 0], i * 4);
    });
    g.setAttribute("aCol", new InstancedBufferAttribute(col, 4)); g.setAttribute("aPos", new InstancedBufferAttribute(pos, 4));
    g.setAttribute("aInfo", new InstancedBufferAttribute(info, 4)); g.setAttribute("aDrift", new InstancedBufferAttribute(dr, 4));
    g.instanceCount = list.length; g.boundingSphere = ball;
    this.mesh = new Mesh(g, new ShaderMaterial({
      transparent: true, depthWrite: false, fog: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
      uniforms: foggy({ uT: { value: 0 }, uPower: { value: 1 }, uFlare: { value: 0 } }),
      vertexShader: `#include <fog_pars_vertex>
attribute vec4 aCol, aPos, aInfo, aDrift; uniform float uT, uPower, uFlare; varying vec4 vC; varying vec2 vQ; varying float vStill;
void main(){ float life = fract(uT * aInfo.y + aInfo.z), still = step(aInfo.x, .001); vec3 p = aPos.xyz; float size = aPos.w, a;
  float puff = 1. - (1. - life) * (1. - life);
  p.y += aInfo.x * (life * .75 + puff * .25) * (1. + uFlare * .35);
  p += aDrift.xyz * life * life; p.x += sin(life * 7. + aInfo.z * 40.) * .16 * aInfo.x * .3 * (1. - still); p.z += cos(life * 6. + aInfo.z * 31.) * .1 * aInfo.x * .3 * (1. - still);
  float grow = mix(mix(.35, 1.25, puff), 1. - life * .75, aCol.a);
  size *= mix(grow, .96 + .06 * sin(uT * 4. + aInfo.z * 20.), still);
  a = mix(smoothstep(0., .12, life) * (1. - smoothstep(.45, 1., life)), uPower * (.92 + .08 * sin(uT * 7.3 + aInfo.z * 50.)), still);
  a *= mix(1. + min(uFlare, 1.5) * .25 * aCol.a, clamp(uFlare, 0., 1.6), aInfo.w);
  vStill = still; vQ = position.xy; vC = vec4(aCol.rgb * a, a * (1. - aCol.a));
  vec4 mvPosition = modelViewMatrix * vec4(p, 1.); mvPosition.xy += position.xy * size; mvPosition.z += min(size * .45, .8);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
      fragmentShader: `#include <common>
#include <fog_pars_fragment>
varying vec4 vC; varying vec2 vQ; varying float vStill;
void main(){ float d = length(vQ); if (d > 1.) discard;
  float soft = pow(1. - d, 2.2), core = smoothstep(1., .55, d) * (.72 + .28 * vQ.y);
  float light = step(vC.a, .0001); float k = mix(smoothstep(1., .25, d) * .62 * (.8 + .2 * vQ.y), vStill > .5 ? soft : soft * 1.6 + smoothstep(.35, .0, d), light);
  gl_FragColor = vec4(vC.rgb * k, vC.a * k * .85);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      float haze = 1. - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
    #else
      float haze = smoothstep(fogNear, fogFar, vFogDepth);
    #endif
    gl_FragColor *= 1. - haze;
  #endif
}`,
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
    this.m.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(rx, ry, rz)), this.s.set(sx, sy, sz));
    if (base) this.m.premultiply(base);
    mesh.setMatrixAt(i, this.m);
  }
}
export function instances(bag: Bag, material: Material, count: number): InstancedMesh {
  const m = new InstancedMesh(bag.build(), material, count);
  m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
  return m;
}
/** The whole hall leans and squashes from the doorstep; the sign and lamps have their own springs. */
export class Bounce {
  private body = new Spring(0, 150, 8); private lamp = new Spring(1, 60, 11); private swing = new Spring(0, 90, 4.2); on = false;
  constructor(private root: Group, private sign: Object3D, private lean = 0.02) {}
  hover(on: boolean) { if (on === this.on) return; this.on = on; this.body.v += on ? 0.95 : -0.45; this.swing.v += on ? 2.6 : -1.1; }
  kick(power: number) { this.body.v += power; this.swing.v += power; }
  /** Returns lamp brightness. */
  step(dt: number, t: number) {
    const b = this.body.step(this.on ? 0.028 : 0, dt), breathe = Math.sin(t * 1.3) * 0.004;
    this.root.scale.set(1 - (b + breathe) * 0.55, 1 + b + breathe, 1 - (b + breathe) * 0.55);
    this.root.rotation.z = Math.sin(t * 0.7) * 0.0035 + b * this.lean * 8;
    const s = this.swing.step(0, dt);
    this.sign.rotation.z = s * 0.35 + Math.sin(t * 1.1) * 0.012;
    this.sign.scale.setScalar(1 + Math.abs(b) * 1.6 + (this.on ? 0.03 : 0));
    return this.lamp.step(this.on ? 1.55 : 1, dt);
  }
}
export function disposeTree(root: Object3D, own: readonly Material[]) {
  root.traverse((o) => { if (o instanceof InstancedMesh) o.dispose(); if (o instanceof Mesh) (o.geometry as BufferGeometry).dispose(); });
  for (const m of own) m.dispose();
}

// ---------------------------------------------------------------- lettering
/** Our own fat round capitals, drawn as strokes. "~" marks a curve, "o" a closed one. */
const GLYPHS: Record<string, [number, ...string[]]> = {
  A: [0.74, "0 0 .37 1 .74 0", ".15 .34 .59 .34"], B: [0.6, "0 0 0 1", "~0 1 .4 .98 .5 .76 .34 .55 0 .54", "~0 .54 .42 .52 .6 .27 .42 .02 0 0"],
  C: [0.66, "~.64 .82 .36 1 .05 .74 .04 .28 .33 0 .66 .17"], D: [0.66, "0 0 0 1", "~0 1 .38 .95 .66 .5 .38 .05 0 0"],
  E: [0.56, ".54 1 0 1 0 0 .56 0", "0 .52 .44 .52"], F: [0.54, ".54 1 0 1 0 0", "0 .5 .42 .5"],
  G: [0.7, "~.64 .84 .36 1 .05 .74 .04 .28 .34 0 .68 .12 .7 .44", ".42 .44 .7 .44"], H: [0.64, "0 0 0 1", ".64 0 .64 1", "0 .5 .64 .5"],
  I: [0.06, ".03 0 .03 1"], J: [0.5, "~.5 1 .5 .3 .26 0 0 .2"], K: [0.6, "0 0 0 1", ".56 1 .04 .46 .6 0"], L: [0.52, "0 1 0 0 .52 0"],
  M: [0.82, "0 0 .08 1 .41 .36 .74 1 .82 0"], N: [0.66, "0 0 0 1 .66 0 .66 1"], O: [0.76, "o.38 1 .04 .72 .04 .28 .38 0 .72 .28 .72 .72"],
  P: [0.56, "0 0 0 1", "~0 1 .4 .98 .56 .72 .4 .46 0 .44"], Q: [0.78, "o.38 1 .04 .72 .04 .28 .38 0 .72 .28 .72 .72", ".48 .26 .8 -.08"],
  R: [0.6, "0 0 0 1", "~0 1 .4 .98 .54 .74 .38 .5 0 .48", ".28 .46 .6 0"], S: [0.56, "~.54 .84 .28 1 .03 .78 .28 .52 .56 .25 .3 0 0 .15"],
  T: [0.64, "0 1 .64 1", ".32 1 .32 0"], U: [0.64, "~0 1 .01 .3 .32 0 .63 .3 .64 1"], V: [0.7, "0 1 .35 0 .7 1"], W: [0.92, "0 1 .22 0 .46 .7 .7 0 .92 1"],
  X: [0.62, "0 0 .62 1", "0 1 .62 0"], Y: [0.66, "0 1 .33 .5 .66 1", ".33 .5 .33 0"], Z: [0.6, "0 1 .6 1 0 0 .6 0"],
  "&": [0.76, "~.76 0 .2 .7 .26 .97 .5 .92 .46 .66 .06 .36 .1 .06 .4 .02 .74 .4"], "'": [0.06, ".05 1 .02 .8"], " ": [0.2],
};
export type LetterOptions = { size: number; fat?: number; color: ColorRepresentation; gap?: number; /** Radius of an arch; none is straight. */ arch?: number; wobble?: number; rough?: boolean };
/** Raised vinyl letters centred on the origin, facing +Z. */
export function letters(bag: Bag, text: string, m: Matrix4, o: LetterOptions) {
  const fat = o.fat ?? 0.12, gap = (o.gap ?? 0.17) + fat * 2;
  const glyphs = [...text].map((ch) => GLYPHS[ch] ?? GLYPHS[" "]);
  const total = glyphs.reduce((s, g) => s + g[0] + gap, -gap);
  let x = -total / 2;
  const dir = new Vector3(), quat = new Quaternion(), Y = new Vector3(0, 1, 0);
  glyphs.forEach(([w, ...strokes], i) => {
    const mid = (x + w / 2) * o.size, bob = Math.sin(i * 2.4 + 1) * (o.wobble ?? 0.05), a = o.arch ? mid / o.arch : 0;
    const place = o.arch ? at(Math.sin(a) * o.arch, (Math.cos(a) - 1) * o.arch, 0, 0, 0, -a) : at(mid, 0, 0);
    bag.in(m.clone().multiply(place).multiply(at(0, bob * o.size * 0.5, 0, 0, 0, bob, o.size)), () => {
      for (const s of strokes) {
        const kind = s[0] === "~" || s[0] === "o" ? s[0] : "", n = (kind ? s.slice(1) : s).trim().split(/\s+/).map(Number), pts: P3[] = [];
        for (let k = 0; k < n.length; k += 2) pts.push([n[k] - w / 2, n[k + 1] - 0.5, 0]);
        if (kind) bag.add(sweep(pts, fat, fat * 0.85, { seg: o.rough ? 7 : 12, rad: o.rough ? 4 : 6, closed: kind === "o" }), o.color, undefined, { shade: 0.5 });
        else for (let k = 0; k < pts.length - 1; k++) {
          const p = new Vector3(...pts[k]), q = new Vector3(...pts[k + 1]), len = p.distanceTo(q);
          quat.setFromUnitVectors(Y, dir.copy(q).sub(p).normalize());
          bag.add(new CapsuleGeometry(fat, len, o.rough ? 1 : 2, o.rough ? 4 : 6), o.color, new Matrix4().compose(p.add(q).multiplyScalar(0.5), quat.clone(), new Vector3(1, 1, 0.85)), { shade: 0.5 });
        }
      }
    });
    x += w + gap;
  });
}
