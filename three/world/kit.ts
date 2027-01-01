/** Small modelling tools shared by the street's scenery. */
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, Euler, InstancedBufferAttribute, InstancedBufferGeometry, LatheGeometry, Matrix4,
  Mesh, PlaneGeometry, Quaternion, ShaderMaterial, SphereGeometry, TubeGeometry, Vector2, Vector3,
  type ColorRepresentation, type MeshStandardMaterial, type Object3D,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { toyOwn, type ToyOptions } from "../toy";

/** Seconds since the street opened. One uniform shared by every shader here. */
export const time = { value: 0 };
/** The fog itself is made in three/film.ts. These keep hand-written shaders from adding a second one. */
export const FOG = { color: "#2b3340", near: 1e5, far: 2e5 } as const;

export type V3 = [number, number, number];
export const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz)), new Vector3(sx, sy, sz));
export const box = (w: number, h: number, d: number, r = 0.1, seg = 1) =>
  new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.02, h / 2.02, d / 2.02));
export const ball = (r: number, w = 10, h = 7) => new SphereGeometry(r, w, h);
export const lathe = (pts: [number, number][], seg = 12) => new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), seg);

export function tube(pts: V3[], r: number, steps = 10, radial = 6, taper?: (u: number) => number): BufferGeometry {
  const curve = new CatmullRomCurve3(pts.map((p) => new Vector3(...p)));
  const g = new TubeGeometry(curve, steps, r, radial, false);
  if (taper) {
    const pos = g.attributes.position as BufferAttribute, c = new Vector3(), v = new Vector3();
    for (let i = 0; i < pos.count; i++) {
      const u = Math.floor(i / (radial + 1)) / steps;
      curve.getPointAt(u, c);
      v.fromBufferAttribute(pos, i).sub(c).multiplyScalar(taper(u)).add(c);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
  }
  return g;
}
/** A piece of cloth seen from both sides: `at(u, v)` gives its points, and only the part of it from u0 to u1 is made, so stripes can be laid side by side. */
export function sheet(at: (u: number, v: number) => V3, nu: number, nv: number, u0 = 0, u1 = 1): BufferGeometry {
  const n = (nu + 1) * (nv + 1), pos = new Float32Array(n * 6), nor = new Float32Array(n * 6), idx: number[] = [], a = new Vector3(), b = new Vector3(), e = 0.004;
  for (let j = 0, i = 0; j <= nv; j++) for (let k = 0; k <= nu; k++, i++) {
    const u = u0 + ((u1 - u0) * k) / nu, v = j / nv, p = at(u, v), q = at(u - e, v), r = at(u, v - e);
    a.set(...at(u + e, v)).sub(b.set(...q)); b.set(...at(u, v + e)); b.x -= r[0]; b.y -= r[1]; b.z -= r[2]; a.cross(b).normalize();
    for (const s of [0, 1]) { pos.set(p, (i + s * n) * 3); nor.set(s ? [-a.x, -a.y, -a.z] : [a.x, a.y, a.z], (i + s * n) * 3); }
    if (j < nv && k < nu) { const c = i + nu + 1; idx.push(i, i + 1, c, i + 1, c + 1, c, i + n, c + n, i + 1 + n, i + 1 + n, c + n, c + 1 + n); }
  }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(pos, 3)); g.setAttribute("normal", new BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
/** Moves every vertex. Pass smooth for shapes whose shading must follow the new surface. */
export function deform(geo: BufferGeometry, fn: (v: Vector3) => void, smooth = false): BufferGeometry {
  let g = geo;
  if (smooth) {
    for (const n of Object.keys(g.attributes)) if (n !== "position") g.deleteAttribute(n);
    g = mergeVertices(g, 1e-3);
    geo.dispose();
  }
  const pos = g.attributes.position as BufferAttribute, v = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    fn(v.fromBufferAttribute(pos, i));
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  if (smooth) g.computeVertexNormals();
  return g;
}
/** Paints soft dark contact shading up from the ground into baked colours. */
export function grounded(g: BufferGeometry, height = 1.6, floor = 0.5) {
  const pos = g.attributes.position, col = g.attributes.color;
  for (let i = 0; i < pos.count; i++) {
    const q = Math.min(1, Math.max(0, pos.getY(i) / height)), k = floor + (1 - floor) * q * (2 - q);
    col.setXYZ(i, col.getX(i) * k, col.getY(i) * k, col.getZ(i) * (k * 0.8 + 0.2));
  }
  return g;
}
/** A toy material whose vertices move. `body` may change `transformed` and read uTime. */
export function living(color: ColorRepresentation, o: ToyOptions, key: string, body: string, head = ""): MeshStandardMaterial {
  const m = toyOwn(color, o), base = m.onBeforeCompile;
  m.onBeforeCompile = (shader, renderer) => {
    base.call(m, shader, renderer);
    shader.uniforms.uTime = time;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nuniform float uTime;\n${head}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${body}`);
  };
  m.customProgramCacheKey = () => `toy-${key}`;
  return m;
}

export const NOISE = `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ return vnoise(p)*.53 + vnoise(p*2.1+7.)*.29 + vnoise(p*4.3+19.)*.18; }`;
export const OUT = `\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n`;

export type Glow = { x: number; y: number; z: number; size: number; color: ColorRepresentation; /** 0 steady, 1 lively */ flicker?: number };
/** Every soft light bloom in one draw call. Added straight onto the finished picture, so no tone mapping. `lie` lays them on the ground as pools of light. */
export function makeGlows(list: Glow[], gain = 1, lie = false, move = ""): Mesh<InstancedBufferGeometry, ShaderMaterial> {
  const g = new InstancedBufferGeometry(), quad = new PlaneGeometry(2, 2), c = new Color();
  g.index = quad.index;
  g.setAttribute("position", quad.attributes.position);
  const at = new Float32Array(list.length * 4), tint = new Float32Array(list.length * 4);
  list.forEach((l, i) => {
    at.set([l.x, l.y, l.z, l.size], i * 4);
    c.set(l.color);
    tint.set([c.r, c.g, c.b, l.flicker ?? 0.5], i * 4);
  });
  g.setAttribute("aAt", new InstancedBufferAttribute(at, 4));
  g.setAttribute("aTint", new InstancedBufferAttribute(tint, 4));
  g.instanceCount = list.length;
  const m = new ShaderMaterial({
    uniforms: { uTime: time, uGain: { value: gain } }, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `attribute vec4 aAt; attribute vec4 aTint; uniform float uTime; varying vec2 vP; varying vec4 vC;
void main(){ vP = position.xy; vec3 at = aAt.xyz; ${move}
  float s = dot(aAt.xyz, vec3(3.1, 1.7, 2.3));
  float f = 1. + aTint.w * (.16 * sin(uTime * 5.3 + s) + .1 * sin(uTime * 11.7 + s * 2.) + .08 * sin(uTime * 1.3 + s));
  ${lie ? "vec4 mv = modelViewMatrix * vec4(at + vec3(position.x, 0., position.y) * aAt.w, 1.);"
    : "vec4 mv = modelViewMatrix * vec4(at, 1.); mv.xyz *= 1. - min(.5, -mv.z * .1) / max(.01, -mv.z); mv.xy += position.xy * aAt.w * (.92 + .08 * f);"}
  float d = -mv.z; vC = vec4(aTint.rgb * f, smoothstep(.8, 5., d) * (1. - smoothstep(70., 150., d) * .7));
  gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uGain; varying vec2 vP; varying vec4 vC;
void main(){ float r = length(vP); if (r > 1.) discard; float a = 1. - r;
  float g = ${lie ? "a * a * (3. - 2. * a) * .55" : "a * a * a * .62 + exp(-r * r * 26.) * .8"};
  gl_FragColor = vec4(pow(vC.rgb, vec3(.6)) * g * vC.a * uGain, 1.); }`,
  });
  const mesh = new Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = lie ? 3 : 6;
  return mesh;
}
/** Frees geometries, and materials that are not from the shared toy() cache. */
export function sweep(root: Object3D, own: { dispose(): void }[] = []) {
  root.traverse((o) => { if (o instanceof Mesh) (o.geometry as BufferGeometry).dispose(); });
  for (const m of own) m.dispose();
}
