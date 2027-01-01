import { BackSide, BoxGeometry, ConeGeometry, CylinderGeometry, Group, Mesh, ShaderMaterial, SphereGeometry } from "three";
import { rng } from "@/lib/look";
import type { Actor, Quality } from "../contracts";
import { LENGTH, streetAt } from "../path";
import { matIndex } from "../surface";
import { mergeToy, type Part } from "../toy";
import { deform, M, NOISE, sweep, time } from "./kit";

/**
 * Blue hour. film.ts lays fog over everything, the sky included, so this is drawn brighter than it reads.
 * It is drawn last of the solid things, at the far plane, so pixels behind houses cost nothing.
 */
function dome(q: Quality) {
  const m = new ShaderMaterial({
    side: BackSide, depthWrite: false, uniforms: { uTime: time }, defines: { FINE: q },
    vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = vec4(p.xy, p.w * .999999, p.w); }`,
    fragmentShader: `varying vec3 vD; uniform float uTime; ${NOISE}
const mat2 TURN = mat2(.8, .6, -.6, .8);
float deep(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4 + FINE; i++){ s += a * vnoise(p); p = TURN * p * 2.07 + 3.1; a *= .5; } return s; }
float h31(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
void main(){
  vec3 d = normalize(vD); float e = d.y;
  vec3 col = mix(vec3(.062, .098, .122), vec3(.026, .054, .098), smoothstep(.02, .28, e)); col = mix(col, vec3(.006, .014, .038), smoothstep(.20, .7, e));
  // the last of the sun, low behind the hill
  vec2 flat2 = normalize(d.xz + 1e-5); float west = pow(max(0., dot(flat2, normalize(vec2(-.30, -1.)))), 7.);
  float ember = west * exp(-max(0., e - .07) * 13.); col += vec3(1.45, .60, .12) * ember;
  // a small moon behind thin cloud
  vec3 md = normalize(vec3(.17, .50, -1.)); float mc = dot(d, md), ma = acos(min(1., mc)); vec3 mr = normalize(cross(md, vec3(0., 1., 0.))), mu = cross(mr, md); vec2 mp = vec2(dot(d, mr), dot(d, mu)) / .0185;
  float disc = smoothstep(1.04, .94, length(mp)) * step(0., mc); float seas = vnoise(mp * 1.6 + 4.) * .55 + vnoise(mp * 4.) * .25;
  vec3 moon = vec3(1.02, .95, .78) * (1. - seas * .85) * disc;
  // stars: one to a cell, most of them too faint to count
  vec3 sp = d * 95., id = floor(sp), f = fract(sp) - .5; float r = h31(id); vec3 off = (vec3(h31(id + 7.), h31(id + 13.), h31(id + 29.)) - .5) * .5;
  float star = step(.93, r) * smoothstep(.13, .02, length(f - off)) * pow(fract(r * 91.7), 3.) * (.75 + .25 * sin(uTime * 1.7 + r * 900.)) * smoothstep(.16, .5, e); col += vec3(.75, .85, 1.) * star * 1.8 * (1. - disc);
  // two decks of cloud on flat ceilings: a high thin veil, then a low broken one
  float veil = 0.;
  { vec2 p = d.xz / (max(e, 0.) + .10) * vec2(.7, 1.6) + vec2(uTime * .004, 0.); float n = deep(p + deep(p * .6 + 5.) * 1.3); veil = smoothstep(.40, .78, n) * smoothstep(.02, .2, e); 
    col = mix(col, vec3(.050, .066, .098) + vec3(.40, .17, .04) * ember, veil * .55); }
  col += moon * (1. - veil * .75) + vec3(.26, .30, .34) * exp(-ma * 20.) * (.2 + veil * .5) + vec3(.030, .040, .056) * exp(-ma * 4.);
  { vec2 p = d.xz / (max(e, 0.) + .20) * 1.55 + vec2(uTime * .009, uTime * .003) + 13.; float w = deep(p * .7); float n = deep(p + w * 1.5); 
    vec2 sun = normalize(mix(vec2(-.30, -1.), md.xz, smoothstep(.12, .42, e))) * .22; float n2 = deep(p + sun + w * 1.5);
    float a = smoothstep(.45, .60, n) * smoothstep(-.02, .1, e); float edge = clamp((n - n2) * 5. + .25, 0., 1.) * (1. - smoothstep(.55, .85, n) * .6);
    vec3 c = mix(vec3(.013, .018, .028), vec3(.052, .064, .086), smoothstep(.35, .05, e)); c += edge * (vec3(1.5, .60, .14) * ember + vec3(.085, .110, .155) * (.30 + exp(-ma * 4.) * 2.2));
    col = mix(col, c, a * .88); }
  col = mix(col, vec3(.10, .125, .165) + vec3(.2, .085, .02) * west, smoothstep(.05, -.03, e));
  gl_FragColor = vec4(col * 1.75, 1.); }`,
  });
  const mesh = new Mesh(new SphereGeometry(180, 32, 20), m);
  mesh.frustumCulled = false; mesh.renderOrder = 50;
  return mesh;
}

/** The old town climbing the hill past the end of the lane, and the bell tower that keeps its hours. Fixed in the world, so it grows as you walk. */
function hill(q: Quality) {
  const parts: Part[] = [], r = rng("hill"), end = streetAt(LENGTH), rise = (x: number, z: number) => 25 * Math.exp(-((x + 9) ** 2) / 1500) * Math.min(1, Math.max(0, (-z - 4) / 34)) + Math.sin(x * 0.21) * 0.8;
  const stone = ["#23272e", "#2a2c30", "#262a31", "#1f242c"], slab = new BoxGeometry(1, 1, 1), pane = new BoxGeometry(0.34, 0.6, 0.08);
  const gable = new CylinderGeometry(0.001, 1, 1, 4, 1).rotateY(Math.PI / 4).scale(Math.SQRT1_2, 1, Math.SQRT1_2);
  const mound = deform(new BoxGeometry(170, 1, 46, 28, 1, 8), (v) => { if (v.y > 0) v.y = rise(v.x, v.z - 23) - 1.2; else v.y = -6; });
  parts.push({ geo: mound, color: "#14181b", at: M(0, 0, -23) });
  for (let row = 0; row < [2, 3, 4][q]; row++) for (let x = -72; x < 72; x += 3.2 + r() * 2.6) {
    const z = -6 - row * 9.5 - r() * 4, y = rise(x, z) - 1.5, w = 3.4 + r() * 2.6, h = 4.4 + r() * 4.2, d = 5, top = y + h, roof = 2.6 + r() * 3.4, lean = (r() - 0.5) * 0.05;
    if (Math.abs(x + 9) < 5 && row > 1) continue;
    parts.push({ geo: slab, color: stone[Math.floor(r() * 4)], at: M(x, y + h / 2, z, 0, 0, lean, w, h, d) });
    // sharp gables, some along the hill and some across it
    parts.push({ geo: gable, color: "#171b22", at: M(x, top + roof / 2 - 0.05, z, 0, 0, lean, w * 1.16, roof, d * (r() < 0.5 ? 1.15 : 1.9)) });
    const n = 1 + Math.floor(r() * 2);
    for (let i = 0; i < n; i++) { const cx = x + (r() - 0.5) * w * 0.7; parts.push({ geo: slab, color: "#1b1e23", at: M(cx, top + roof * 0.55, z - 0.3, 0, 0, lean, 0.62, 2 + r() * 1.5, 0.62) }); }
    for (let i = 0; i < 3; i++) if (r() < 0.42) parts.push({ geo: pane, color: r() < 0.7 ? "#e08a38" : "#a8683a", mat: "glaze", at: M(x + (r() - 0.5) * w * 0.66, y + h * (0.5 + r() * 0.36), z + d / 2 + 0.04) });
  }
  const tx = -9, tz = -34, ty = rise(tx, tz) - 2, put = (geo: Part["geo"], color: string, x: number, y: number, z: number, sx: number, sy: number, sz = sx, mat?: Part["mat"], rz = 0) => parts.push({ geo, color, mat, at: M(tx + x, ty + y, tz + z, 0, 0, rz, sx, sy, sz) });
  put(slab, "#262a30", 0, 8.5, 0, 6.2, 17); put(slab, "#2c3036", 0, 17.2, 0, 6.9, 0.5); put(slab, "#22262d", 0, 11.2, 0, 6.6, 0.4);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { put(slab, "#262a30", x * 2.55, 20, z * 2.55, 1.1, 5.4); put(slab, "#20242a", x * 3, 7, z * 3, 1.3, 14); put(gable, "#1a1e24", x * 2.75, 24.6, z * 2.75, 1.3, 3.2); }
  put(slab, "#262a30", 0, 22.6, 0, 5.8, 0.9); put(slab, "#2c3036", 0, 23.2, 0, 6.8, 0.35);
  parts.push({ geo: new CylinderGeometry(0.45, 1.25, 2.1, 10), color: "#0f1114", at: M(tx, ty + 19.9, tz) });
  parts.push({ geo: new ConeGeometry(3.7, 11, 8), color: "#161a21", at: M(tx, ty + 28.8, tz) }); put(slab, "#14171c", 0, 35.4, 0, 0.13, 3.4); put(slab, "#14171c", 0.2, 36, 0, 1.3, 0.13, 0.1);
  parts.push({ geo: new CylinderGeometry(1.35, 1.35, 0.2, 20).rotateX(Math.PI / 2), color: "#94683a", mat: "glaze", at: M(tx, ty + 14.2, tz + 3.12) });
  put(slab, "#14110d", 0, 14.65, 3.26, 0.13, 1); put(slab, "#14110d", 0.36, 14.2, 3.26, 0.8, 0.12);
  const geo = mergeToy(parts); new Set(parts.map((p) => p.geo)).forEach((g) => g.dispose());
  const m = new ShaderMaterial({
    uniforms: { uTime: time },
    vertexShader: `attribute float aMat; varying vec3 vC, vN; varying float vY, vZ; flat varying float vL; void main(){ vZ = -position.z; vL = step(${(matIndex("glaze") - 0.5).toFixed(1)}, aMat); vC = color; vN = mat3(modelMatrix) * normal; vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec3 vC, vN; varying float vY, vZ; flat varying float vL; void main(){ vec3 n = normalize(vN); float cool = .35 + 1.5 * max(0., n.y) + 1.3 * max(0., n.x * .8 + n.z * .1); float haze = clamp(vZ * .019, 0., .8) + .55 * exp(-max(vY, 0.) * .16) * (1. - vL);
  vec3 air = vec3(.030, .040, .056) + vec3(.050, .024, .010) * exp(-max(vY, 0.) * .12);
  gl_FragColor = vec4(mix(mix(vC * cool * vec3(.8, .95, 1.2), vC * 2.6 * (.7 + .3 * sin(vZ * 40.)), vL), air, min(haze, .85) * (1. - vL * .5)), 1.); }`, vertexColors: true,
  });
  const mesh = new Mesh(geo, m); mesh.position.set(end.x, 0, end.z - 18); mesh.frustumCulled = false;
  return mesh;
}

export function makeSky(q: Quality): Actor & { follow(x: number, z: number): void } {
  const object = new Group(), d = dome(q), h = hill(q);
  object.add(d, h);
  return {
    object,
    follow(x, z) { d.position.set(x, 0, z); },
    update() {},
    dispose() { sweep(object, [d.material, h.material]); },
  };
}
