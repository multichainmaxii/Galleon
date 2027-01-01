import { InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial } from "three";
import type { Actor, Quality } from "../contracts";
import type { Chimney } from "./houses";
import { NOISE, time } from "./kit";

/** Warm breath from a copper or a drain: pale, quick, and gone within a metre or so. */
export type Puff = { x: number; y: number; z: number; size: number };
export function makeSteam(from: Puff[], q: Quality): Actor {
  const each = [3, 5, 7][q], n = from.length * each, at = new Float32Array(n * 4), seed = new Float32Array(n * 2), g = new InstancedBufferGeometry(), quad = new PlaneGeometry(2, 2);
  from.forEach((p, i) => { for (let k = 0; k < each; k++) { at.set([p.x, p.y, p.z, p.size], (i * each + k) * 4); seed.set([(k + (i * 0.37) % 1) / each, (k * 0.618 + i * 0.29) % 1], (i * each + k) * 2); } });
  g.index = quad.index; g.setAttribute("position", quad.attributes.position); g.setAttribute("aAt", new InstancedBufferAttribute(at, 4)); g.setAttribute("aSeed", new InstancedBufferAttribute(seed, 2)); g.instanceCount = n;
  const m = new ShaderMaterial({
    uniforms: { uTime: time }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aAt; attribute vec2 aSeed; uniform float uTime; varying vec2 vP; varying vec3 vK;
void main(){ float l = fract(uTime * .17 + aSeed.x), a = uTime * .6 + aSeed.y * 20.; vec3 p = aAt.xyz + vec3(l * l * .5 + sin(a + l * 4.) * .10 * l, l * 1.5, cos(a * .8 + l * 3.) * .10 * l) * aAt.w; float r = aSeed.y * 6.28 + l * 1.5; vP = position.xy; vK = vec3(l, aSeed);
  vec4 mv = modelViewMatrix * vec4(p, 1.); vK.x = mix(1., l, smoothstep(1.2, 3., -mv.z)); mv.xy += mat2(cos(r), sin(r), -sin(r), cos(r)) * position.xy * (.10 + l * .55) * aAt.w; gl_Position = -mv.z > 30. ? vec4(2., 2., 2., 1.) : projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vP; varying vec3 vK; ${NOISE}
void main(){ float l = vK.x, r = length(vP), fade = smoothstep(0., .15, l) * pow(1. - l, 1.6) * .34; if (r > 1. || fade < .004) discard; float n = fbm(vP * 1.7 + vK.yz * 40.); gl_FragColor = vec4(mix(vec3(.20, .16, .125), vec3(.13, .135, .15), l), smoothstep(1., .1, r + (n - .5) * 1.1) * fade); }`,
  });
  const object = new Mesh(g, m); object.frustumCulled = false; object.renderOrder = 4; return { object, update() {}, dispose() { g.dispose(); quad.dispose(); m.dispose(); } };
}
/** Coal smoke: soft, grey, torn by the wind, a little warm where it leaves the pot. */
export function makeSmoke(pots: Chimney[], q: Quality): Actor {
  const each = [4, 7, 11][q], use = pots.filter((p, i) => (q === 0 ? i % 3 === 0 : p.hue > 0.35)), n = use.length * each;
  const at = new Float32Array(n * 4), seed = new Float32Array(n * 2);
  use.forEach((p, i) => { for (let k = 0; k < each; k++) { const j = i * each + k; at.set([p.x, p.y, p.z, k / each], j * 4); seed.set([p.hue, (k * 0.618 + p.hue * 7) % 1], j * 2); } });
  const g = new InstancedBufferGeometry(), quad = new PlaneGeometry(2, 2);
  g.index = quad.index; g.setAttribute("position", quad.attributes.position);
  g.setAttribute("aAt", new InstancedBufferAttribute(at, 4)); g.setAttribute("aSeed", new InstancedBufferAttribute(seed, 2)); g.instanceCount = n;
  const m = new ShaderMaterial({
    uniforms: { uTime: time }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aAt; attribute vec2 aSeed; uniform float uTime; varying vec2 vP; varying vec3 vK;
void main(){ float l = fract(uTime * .05 + aAt.w + aSeed.x * 3.), a = uTime * .35 + aSeed.x * 20.; float lean = l * l;
  vec3 p = aAt.xyz + vec3(lean * 4.6 + sin(a + l * 5.) * .35 * l, l * 5.4 - lean * 1.2, lean * 1.1 + cos(a * .8 + l * 4.) * .3 * l);
  float s = .20 + l * 1.75, r = aSeed.y * 6.28 + l * (aSeed.y - .5) * 2.; vP = position.xy; vK = vec3(l, aSeed); vec4 mv = modelViewMatrix * vec4(p, 1.);
  mv.xy += mat2(cos(r), sin(r), -sin(r), cos(r)) * position.xy * s; gl_Position = l > .93 ? vec4(2., 2., 2., 1.) : projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vP; varying vec3 vK; ${NOISE}
void main(){ float l = vK.x, r = length(vP); if (r > 1.) discard; float fade = smoothstep(0., .07, l) * pow(1. - l, 1.4) * .44 * (1. - smoothstep(.86, .93, l)); if (fade < .004) discard; float n = fbm(vP * (1.5 + l) + vK.yz * 40. + l * 1.4); float a = smoothstep(1., .1, r + (n - .5) * 1.1); 
  a *= fade; vec3 c = mix(vec3(.105, .112, .125), vec3(.05, .055, .066), smoothstep(.35, .7, n)); c += vec3(.16, .07, .025) * exp(-l * 14.); gl_FragColor = vec4(c, a); }`,
  });
  const object = new Mesh(g, m); object.frustumCulled = false; object.renderOrder = 4;
  return { object, update() {}, dispose() { g.dispose(); quad.dispose(); m.dispose(); } };
}
