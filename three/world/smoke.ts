import { Color, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial } from "three";
import type { Actor, Quality } from "../contracts";
import type { Chimney } from "./houses";
import { NOISE, OUT, time } from "./kit";

/** Fat painted puffs that corkscrew out of every chimney in sherbet colours. */
export function makeSmoke(pots: Chimney[], q: Quality): Actor {
  const each = [4, 6, 8][q], use = q === 0 ? pots.filter((_, i) => i % 2 === 0) : pots, n = use.length * each;
  const at = new Float32Array(n * 4), tint = new Float32Array(n * 4), c = new Color(), hues = ["#ff7fc0", "#a878ff", "#4fe0b8", "#ffab62", "#6fa8ff"];
  use.forEach((p, i) => { for (let k = 0; k < each; k++) { const j = (i * each + k) * 4; at.set([p.x, p.y, p.z, k / each], j); c.set(hues[Math.floor(p.hue * 5) % 5]); tint.set([c.r, c.g, c.b, p.hue], j); } });
  const g = new InstancedBufferGeometry(), quad = new PlaneGeometry(2, 2);
  g.index = quad.index; g.setAttribute("position", quad.attributes.position);
  g.setAttribute("aAt", new InstancedBufferAttribute(at, 4)); g.setAttribute("aTint", new InstancedBufferAttribute(tint, 4)); g.instanceCount = n;
  const m = new ShaderMaterial({
    uniforms: { uTime: time }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aAt, aTint; uniform float uTime; varying vec2 vP; varying vec4 vC; varying float vL;
void main(){ float l = fract(uTime * .075 + aAt.w + aTint.a * 3.); float a = l * 9. + aTint.a * 20.; vec3 p = aAt.xyz + vec3(sin(a) * (.1 + l * .75) + l * l * 2.2, l * 5.2, cos(a) * (.1 + l * .6));
  float s = .3 + l * 1.25; float r = a * .5; vP = position.xy; vC = aTint; vL = l; vec4 mv = modelViewMatrix * vec4(p, 1.); mv.xy += mat2(cos(r), sin(r), -sin(r), cos(r)) * position.xy * s; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vP; varying vec4 vC; varying float vL; ${NOISE}
void main(){ float an = atan(vP.y, vP.x), r = length(vP); float edge = .78 + .1 * sin(an * 5. + vC.a * 30.) + .05 * sin(an * 9.); float a = smoothstep(edge, edge - .16, r);
  float curl = smoothstep(.09, .02, abs(r - .12 - .085 * (an + 3.1416))) * step(r, .62); float lit = smoothstep(-.7, .6, -vP.y * .3 + vP.x * .5);
  vec3 c = mix(vC.rgb * vec3(.55, .42, .78), vC.rgb * 1.05, lit); c = mix(c, c * 1.3 + .06, curl * .7);
  gl_FragColor = vec4(c, a * smoothstep(0., .12, vL) * smoothstep(1., .45, vL) * .82); ${OUT} }`,
  });
  const object = new Mesh(g, m); object.frustumCulled = false; object.renderOrder = 4;
  return { object, update() {}, dispose() { g.dispose(); quad.dispose(); m.dispose(); } };
}
