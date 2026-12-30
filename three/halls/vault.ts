/**
 * The Ember Vault: a pot-bellied stove that swallowed a bank. The round door is its
 * mouth, two lidded portholes are its eyes, and $GALLEON goes up inside as witchfire.
 */
import { BufferAttribute, Color, CustomBlending, Group, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Building, Quality } from "../contracts";
import { PLACE_BY_ID } from "../path";
import { makeCorvina } from "./corvina";
import {
  at, Bag, blob, Bounce, box, clamp, disposeTree, foggy, glassMaterial, GLSL_NOISE, instances, lathe, letters, MATTE, meshOf, patch, Poser, Puffs, ring, segsFor, SHINY, slab, Spring, sweep, type P3, type Puff,
} from "./kit";

export type VaultBuilding = Building & { flare(power: number): void };

const ENAMEL = "#237f86", ENAMEL_DARK = "#184f5c", PLUM = "#4b2c78", GOLD = "#ffc23a", BRASS = "#e09a35", COPPER = "#d9684a", FIRE = "#35e85c";
const CZ = -7.2, BELLY: readonly (readonly [number, number])[] = [[0, 1.9], [2.7, 1.9], [3.9, 2.7], [4.55, 4.1], [4.5, 5.6], [3.95, 7.1], [3.05, 8.35], [2.45, 9.0]];
/** Front of the belly at a height. */
function reach(y: number) {
  for (let i = 1; i < BELLY.length; i++) { const [r0, y0] = BELLY[i - 1], [r1, y1] = BELLY[i]; if (y <= y1 && y1 > y0) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0); }
  return 2.4;
}
const DOOR = { y: 4.75, z: CZ + 4.62, r: 2.05 };
/** A point on the belly, a radians round from the front. */
const on = (y: number, a: number, off = 0): P3 => { const r = reach(y) + off; return [Math.sin(a) * r, y, CZ + Math.cos(a) * r]; };

function fire(q: Quality) {
  const n = segsFor(q), disc = patch((u, v, o) => { const a = u * Math.PI * 2, r = v * 1.72; o.set(Math.cos(a) * r, Math.sin(a) * r, 0.16 * (1 - v * v)); }, n(32), n(8), true);
  const parts = [disc];
  const tongue: number[] = new Array(disc.attributes.position.count).fill(0);
  // Flames that lick out past the door in a flare.
  for (let i = 0; i < 7; i++) {
    const f = (i - 3) / 3, g = new PlaneGeometry(1.5, 3.1 - Math.abs(f) * 0.9, 1, 4).translate(0, 1.2, 0);
    g.applyMatrix4(at(f * 1.35, -0.1 - Math.abs(f) * 0.5, 0.5 + (i % 2) * 0.16, 0.12, 0, -f * 0.5));
    g.deleteAttribute("normal"); parts.push(g);
    for (let k = 0; k < g.attributes.position.count; k++) tongue.push(1 + i);
  }
  disc.deleteAttribute("normal");
  const geo = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  if (!geo) throw new Error("vault: no fire");
  geo.setAttribute("aTongue", new BufferAttribute(new Float32Array(tongue), 1));
  const mat = new ShaderMaterial({
    transparent: true, depthWrite: false, fog: true, side: 2, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    uniforms: foggy({ uT: { value: 0 }, uPower: { value: 1 }, uFlare: { value: 0 } }),
    vertexShader: `#include <fog_pars_vertex>
attribute float aTongue; uniform float uT, uFlare; varying vec2 vQ, vUv2; varying float vTongue;
void main(){ vQ = position.xy; vUv2 = uv; vTongue = aTongue; vec3 p = position;
  if (aTongue > .5) { p.x += sin(uT * 9. + aTongue * 2. + uv.y * 3.) * .22 * uv.y; p.y *= .45 + .65 * min(uFlare, 1.5); }
  vec4 mvPosition = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `#include <common>
#include <fog_pars_fragment>
uniform float uT, uPower, uFlare; varying vec2 vQ, vUv2; varying float vTongue; ${GLSL_NOISE}
vec3 ember(float h){ vec3 c = mix(vec3(.004,.035,.04), vec3(.0,.22,.09), smoothstep(.05,.4,h)); c = mix(c, vec3(.03,.72,.17), smoothstep(.36,.66,h)); return mix(c, vec3(.75,1.35,.22), smoothstep(.7,1.02,h)); }
void main(){
  if (vTongue < .5) {
    vec2 p = vQ; float sp = 1.3 + uFlare;
    vec2 w = vec2(fbm(p * 1.3 + vec2(0., -uT * sp)), fbm(p * 1.3 + vec2(5., -uT * sp * .8))) - .5;
    float f = fbm(vec2(p.x * 1.9 + w.x * 1.6, p.y * .85 - uT * sp * 1.5 + w.y));
    float curl = abs(fbm(vec2(p.x * 2.6 + w.y * 2., p.y * 1.2 - uT * sp * 2.1)) - .5) * 2.;
    float h = (f - .5) * 1.9 + .56 + (1. - curl) * .32 - (p.y + 1.7) * .15 - .08 + min(uFlare, 1.5) * .1;
    // Three hand-cut bands, like painted flame.
    float cut = floor(h * 5.) / 5. + smoothstep(.75, 1., fract(h * 5.)) / 5.;
    vec3 c = ember(mix(h, cut, .55)) * uPower * (1. + min(uFlare, 1.5) * .22);
    c += vec3(.45,.9,.12) * exp(-dot(p - vec2(0., -1.5), p - vec2(0., -1.5)) * .9) * .7;
    gl_FragColor = vec4(c, 1.);
  } else {
    vec2 u = vec2(vUv2.x * 2. - 1., vUv2.y);
    float edge = abs(u.x + (fbm(vec2(u.y * 2. - uT * 2.6, vTongue)) - .5) * 1.1 * u.y) / (.85 * pow(1. - u.y, .75) * smoothstep(-.12, .2, u.y) + .001);
    float a = smoothstep(1., .72, edge) * smoothstep(.12, .7, uFlare); if (a < .01) discard;
    vec3 c = ember(1.02 - edge * .55 - u.y * .3) * .95;
    gl_FragColor = vec4(c * a, a * .75);
  }
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`,
  });
  const mesh = new Mesh(geo, mat); mesh.renderOrder = 2;
  return { mesh, mat };
}

export function makeVault(q: Quality): VaultBuilding {
  const n = segsFor(q, 0.88), m = new Bag(), s = new Bag(), g = new Bag(), small = q === 0;

  // ---- steps: three fat curved treads and a landing
  const TREADS = [[4.9, 0.0, 0.42], [4.25, 0.42, 0.42], [3.6, 0.84, 0.42]] as const;
  TREADS.forEach(([r, y, h], i) => {
    const z = -4.6 + i * -0.28;
    m.add(lathe([[0, 0], [r, 0], [r, h], [0, h]], n(36), 0.12, Math.PI, -Math.PI / 2), ["#7560ab", "#8670bd", "#9a84d0"][i], at(0, y, z, 0, 0, 0, 1, 1, 0.93));
    s.add(sweep(Array.from({ length: 11 }, (_, k): P3 => { const a = (k / 10 - 0.5) * Math.PI * 0.98; return [Math.sin(a) * (r - 0.02), y + h - 0.03, z + Math.cos(a) * (r - 0.02) * 0.93]; }), 0.075, 0.075, { seg: n(28), rad: 5 }), BRASS);
  });
  m.add(box(12.6, 0.5, 6.6, 0.18, 2), "#6d58a4", at(0, 0.25, -8.3));
  m.add(box(10.8, 0.72, 5.8, 0.2, 2), "#7d68b4", at(0, 0.86, -8.0));

  // ---- the belly
  const belly = lathe([...BELLY, [0, 9.0]], n(56), 0.7);
  m.add(belly, ENAMEL, at(0, 0, CZ), { shade: 1.05 });
  // Brass hoops with rivets.
  const hoop = (y: number, w: number, off: number, rivets: number) => {
    const r = reach(y);
    s.add(lathe([[r - 0.15, y - w], [r + off, y - w * 0.9], [r + off, y + w * 0.9], [r - 0.15, y + w]], n(56), 0.05), BRASS, at(0, 0, CZ));
    for (let i = 0; i < rivets; i++) {
      const a = (i / (rivets - 1) - 0.5) * Math.PI * 1.15, p = on(y, a, off);
      if (Math.hypot(p[0], y - DOOR.y) > DOOR.r + 0.6) s.add(blob(0.12, 0.12, 0.08, 7), GOLD, at(p[0], y, p[2], 0, a, 0));
    }
  };
  hoop(2.75, 0.24, 0.12, [7, 11, 17][q]); hoop(6.95, 0.2, 0.1, [7, 13, 19][q]); hoop(8.75, 0.34, 0.2, [5, 9, 13][q]);
  // Raised enamel ribs curving over the shoulders.
  for (const a of [-1.3, -0.82, 0.82, 1.3]) m.add(sweep([on(3.1, a, 0), on(4.4, a * 1.02, 0.06), on(5.6, a * 1.02, 0.07), on(6.7, a, 0.04)], (u) => 0.13 + Math.sin(u * Math.PI) * 0.1, 0.09, { seg: n(10), rad: 6, up: [Math.sin(a), 0, Math.cos(a)] }), "#2b8d92");
  // Four stubby feet with rolled toes.
  for (const [x, z] of [[-2.9, -4.7], [2.9, -4.7], [-3, -9.6], [3, -9.6]] as const) {
    const d = Math.sign(x);
    s.add(sweep([[x - d * 0.4, 2.75, z - 0.3], [x + d * 0.25, 2.15, z + 0.15], [x + d * 0.05, 1.6, z + 0.25], [x + d * 0.4, 1.32, z + 0.6]], (u) => 0.52 - u * 0.2, (u) => 0.5 - u * 0.2, { seg: n(10), rad: n(9, 6) }), BRASS);
    s.add(blob(0.36, 0.3, 0.36, n(12)), GOLD, at(x + d * 0.5, 1.45, z + 0.72));
  }
  // Ash drawer, glowing underneath.
  g.add(box(3.4, 0.5, 0.3, 0.1), "#1cc944", at(0, 1.95, -4.15));
  for (let i = 0; i < 6; i++) s.add(box(0.13, 0.62, 0.2, 0.05), COPPER, at(-1.35 + i * 0.54, 1.95, -3.98, 0, 0, (i - 2.5) * 0.05));

  // ---- the door
  m.in(at(0, DOOR.y, DOOR.z), () => {
    m.add(lathe([[0, -0.7], [2.3, -0.7], [2.3, 0], [1.78, 0], [1.72, -0.32], [0, -0.34]], n(44), 0.08), ENAMEL_DARK, at(0, 0, 0, Math.PI / 2));
    // Knuckled hinges on the left.
    for (const y of [0.95, -0.95]) m.add(box(1.15, 0.5, 0.42, 0.18, 2), COPPER, at(-2.35, y, 0.04, 0, -0.35, y * 0.12));
  });
  s.in(at(0, DOOR.y, DOOR.z), () => {
    s.add(lathe([[1.7, -0.2], [1.74, 0.16], [1.95, 0.32], [2.36, 0.26], [2.46, -0.05], [2.4, -0.6]], n(48), 0.09), BRASS, at(0, 0, 0, Math.PI / 2));
    const bolts = [8, 12, 14][q];
    for (let i = 0; i < bolts; i++) { const a = ((i + 0.5) / bolts) * Math.PI * 2; s.add(blob(0.15, 0.15, 0.11, 8), GOLD, at(Math.cos(a) * 2.12, Math.sin(a) * 2.12, 0.31)); }
    // Grille: bowed bars, all slightly out of true.
    for (let i = 0; i < (small ? 7 : 10); i++) {
      const a = (i / (small ? 7 : 10)) * Math.PI * 2 + 0.16, w = Math.sin(i * 3.1) * 0.05, c = Math.cos(a), si = Math.sin(a);
      s.add(sweep([[c * 0.55, si * 0.55, 0.34], [c * 1.15 - si * 0.12, si * 1.15 + c * 0.12, 0.42 + w], [c * 1.76, si * 1.76, 0.2]], (u) => 0.075 + u * 0.045, 0.07, { seg: n(6, 3), rad: 5 }), i % 2 ? "#b86d2c" : BRASS);
    }
    s.add(ring(1.2, 0.07, n(36), 6), "#b86d2c", at(0, 0, 0.4));
    s.add(lathe([[0, 0.1], [0.62, 0.1], [0.66, 0.36], [0.48, 0.52], [0, 0.56]], n(24), 0.08), COPPER, at(0, 0, 0, Math.PI / 2));
    // Bolt bars, right side.
    for (const y of [0.8, 0, -0.8]) s.add(sweep([[2.25, y, 0.12], [2.75, y * 1.04, 0.0], [3.0, y * 1.06, -0.14]], 0.17, 0.17, { seg: 5, rad: n(8, 6) }), GOLD);
  });
  // The wheel, on its own spindle.
  const wb = new Bag();
  wb.add(ring(0.98, 0.115, n(32), n(8, 5)), GOLD);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2, c = Math.cos(a), si = Math.sin(a);
    wb.add(sweep([[0, 0, 0.06], [c * 0.5 - si * 0.1, si * 0.5 + c * 0.1, 0.07], [c * 1.0, si * 1.0, 0]], (u) => 0.13 - u * 0.04, 0.08, { seg: 5, rad: 6 }), BRASS);
    wb.add(blob(0.2, 0.2, 0.2, n(12)), i === 0 ? "#ff5d73" : "#fff0d2", at(c * 1.2, si * 1.2, 0));
  }
  wb.add(blob(0.3, 0.3, 0.2, n(14)), COPPER, at(0, 0, 0.1)); wb.add(blob(0.13, 0.13, 0.09, 9), GOLD, at(0, 0, 0.28));

  // ---- eyes: portholes with heavy, contented brass lids
  for (const d of [-1, 1]) {
    const a = d * 0.42, p = on(7.55, a, 0.02), tilt = -0.5;
    const frame = at(p[0], p[1] + 0.12, p[2], tilt, a, d * -0.08);
    g.in(frame, () => {
      g.add(blob(0.62, 0.62, 0.2, n(20)), "#ffc65a", at(0, 0, 0.12), { shade: 0.35 });
      g.add(blob(0.085, 0.095, 0.05, 8), "#fff6d8", at(-d * 0.1 + 0.1, 0.02, 0.42), { shade: 0 });
    });
    s.in(frame, () => {
      s.add(blob(0.29, 0.33, 0.13, n(14)), "#123d3a", at(-d * 0.1, -0.12, 0.3), { shade: 0.6 });
      s.add(lathe([[0.6, -0.3], [0.62, 0.2], [0.72, 0.3], [0.85, 0.22], [0.9, -0.35]], n(30), 0.06), BRASS, at(0, 0, 0, Math.PI / 2));
      s.add(patch((u, v, o) => { const e = 0.12 + u * (Math.PI - 0.24), w = v * 1.05; o.set(Math.cos(e) * 0.74, Math.sin(e) * 0.74 * Math.cos(w) + 0.02, 0.2 + Math.sin(w) * 0.42 * Math.sin(e)); }, n(14), n(6), true), COPPER, undefined, { shade: 0.5 });
      s.add(sweep([[-0.86, 0.1, 0.3], [-0.45, 0.36, 0.5], [0, 0.42, 0.58], [0.45, 0.36, 0.5], [0.86, 0.1, 0.3]], 0.07, 0.07, { seg: n(12), rad: 5 }), GOLD);
    });
  }
  // Cheek dials: rosy as a well-fed baker.
  for (const d of [-1, 1]) { const p = on(6.1, d * 0.72, 0); s.add(lathe([[0, 0.16], [0.36, 0.14], [0.44, 0.02], [0.44, -0.1]], n(20), 0.06), "#ff7a72", at(p[0], p[1], p[2], 0, d * 0.72, 0).multiply(at(0, 0, 0, Math.PI / 2)), { shade: 0.5 }); }

  // ---- crown: domed lid, and stovepipes with ideas of their own
  m.add(lathe([[2.45, 9.0], [2.2, 9.5], [1.5, 10.1], [0.95, 10.35], [0, 10.4]], n(40), 0.25), PLUM, at(0, 0, CZ));
  for (let i = 0; i < (small ? 5 : 9); i++) {
    const a = ((i / (small ? 4 : 8)) - 0.5) * Math.PI * 1.1, r = 2.62;
    s.in(at(Math.sin(a) * r, 9.0, CZ + Math.cos(a) * r, 0, a, 0), () => { s.add(slab([[-0.24, 0], [0.24, 0], [0.3, 0.42], [0, 0.78], [-0.3, 0.42]], 0.12, 0.05), GOLD, at(0, 0.02, 0, 0.14)); });
  }
  const pipe = (pts: P3[], r: number, color: string, cap: string, bands: number) => {
    m.add(sweep(pts, r, r, { seg: n(18), rad: n(14, 7), up: [0, 0.02, 1] }), color);
    const top = pts[pts.length - 1], prev = pts[pts.length - 2], lean = Math.atan2(prev[0] - top[0], top[1] - prev[1]);
    for (let i = 1; i <= bands; i++) { const p = pts[i]; if (!p) break; s.add(lathe([[r - 0.02, -0.16], [r + 0.13, -0.13], [r + 0.13, 0.13], [r - 0.02, 0.16]], n(20), 0.05), BRASS, at(p[0], p[1], p[2], 0, 0, i < pts.length - 1 ? Math.atan2(pts[i - 1][0] - pts[i + 1][0], pts[i + 1][1] - pts[i - 1][1]) : lean)); }
    s.in(at(top[0], top[1], top[2], 0, 0, lean), () => {
      s.add(lathe([[r, -0.12], [r + 0.24, 0.02], [r + 0.26, 0.2], [r * 0.78, 0.24], [r * 0.74, 0.0]], n(22), 0.06), BRASS);
      for (const a of [0.6, 2.2, 3.8, 5.4]) s.add(box(0.08, 0.6, 0.08, 0.03), BRASS, at(Math.cos(a) * r * 0.85, 0.42, Math.sin(a) * r * 0.85));
      s.add(lathe([[r + 0.42, 0.62], [r + 0.46, 0.7], [r * 0.6, 1.08], [0.1, 1.5], [0, 1.52]], n(22), 0.08), cap);
      s.add(blob(0.15, 0.2, 0.15, 9), GOLD, at(0, 1.6, 0));
    });
    g.add(blob(r * 0.72, 0.36, r * 0.72, n(12)), "#1fd048", at(top[0], top[1] + 0.26, top[2]), { shade: 0 });
    return top;
  };
  const pipes = [
    pipe([[0.1, 9.9, CZ], [0.2, 10.7, CZ], [-0.15, 11.5, CZ], [0.12, 12.1, CZ]], 0.82, ENAMEL, "#ff6f61", 3),
    pipe([[-3.1, 7.1, CZ - 0.6], [-4.2, 7.9, CZ - 0.5], [-4.35, 9.0, CZ - 0.4], [-4.0, 10.1, CZ - 0.4]], 0.55, COPPER, PLUM, 3),
    pipe([[3.2, 7.2, CZ - 0.6], [4.0, 7.7, CZ - 0.5], [4.45, 8.5, CZ - 0.4], [4.25, 9.2, CZ - 0.4]], 0.62, PLUM, "#24b98a", 3),
  ];
  // Tiny stove-tower windows.
  for (const [x, y, z, r] of [[0.02, 11.2, CZ + 0.82, 0.28], [-4.3, 9.1, CZ + 0.14, 0.2], [4.42, 8.4, CZ + 0.24, 0.22]] as const) { g.add(blob(r, r * 1.2, 0.08, n(12)), "#ffb347", at(x, y, z)); s.add(ring(r * 1.15, 0.06, n(18), 5), GOLD, at(x, y, z, 0, 0, 0, 1, 1.2, 1)); }

  // ---- warming ovens either side close off the street
  for (const d of [-1, 1]) {
    const x = d * 5.15, h = d < 0 ? 4.9 : 4.3;
    m.in(at(x, 0.5, -8.6, 0, 0, d * -0.025), () => {
      m.add(box(2.5, h, 5.4, 0.45, 3), d < 0 ? PLUM : "#1d5a72", at(0, h / 2, 0));
      m.add(lathe([[0, 0], [1.36, 0], [1.42, 0.2], [0, 0.9]], n(28), 0.14), d < 0 ? "#e8566f" : "#e59a36", at(0, h - 0.05, 0.6, 0, 0, 0, 1, 1, 1.7));
    });
    s.in(at(x, 0.5, -8.6, 0, 0, d * -0.025), () => {
      for (const y of [0.55, h - 0.5]) s.add(box(2.62, 0.24, 5.52, 0.1), BRASS, at(0, y, 0));
      s.add(blob(0.24, 0.3, 0.24, 10), GOLD, at(0, h + 1.02, 0.6));
      s.add(lathe([[0.62, -0.1], [0.66, 0.1], [0.8, 0.14], [0.86, -0.1]], n(26), 0.05), GOLD, at(d * 0.1, h * 0.56, 2.72, Math.PI / 2));
      for (const a of [0.4, 1.5]) s.add(box(1.28, 0.08, 0.08, 0.03), BRASS, at(d * 0.1, h * 0.56, 2.86, 0, 0, a));
    });
    g.add(blob(0.68, 0.68, 0.14, n(18)), "#ff9b3d", at(x + d * 0.1, 0.5 + h * 0.56, -5.88));
  }

  // ---- coins: two tall columns each side, and spills on the steps
  const coin = new Bag(), CR = 0.62;
  coin.add(lathe([[CR * 0.94, 0], [CR, 0.05], [CR, 0.18], [CR * 0.94, 0.23], [CR * 0.8, 0.23], [CR * 0.74, 0.18], [0, 0.18]], n(18, 9), 0), GOLD, undefined, { shade: 0.6 });
  coin.add(blob(0.2, 0.05, 0.28, 6), "#ffe38a", at(0, 0.19, 0));
  type Coin = { x: number; y: number; z: number; rx: number; ry: number; rz: number; s: number; k: number };
  const coins: Coin[] = [];
  const stack = (x: number, z: number, y: number, count: number, size: number) => { for (let i = 0; i < count; i++) coins.push({ x: x + Math.sin(i * 1.9 + x) * 0.075, y: y + i * 0.235 * size, z: z + Math.cos(i * 2.3 + x) * 0.06, rx: 0, ry: i * 1.3, rz: Math.sin(i * 2.7) * 0.02, s: size, k: i / count }); };
  const TOPS = [[-5.0, -4.0, 13], [5.0, -4.0, 16]] as const;
  for (const [x, z, c] of TOPS) stack(x, z, 0.42, small ? Math.round(c * 0.7) : c, small ? 1.45 : 1.08);
  stack(-3.85, -3.4, 0.42, small ? 3 : 6, 0.85); stack(3.95, -3.3, 0.42, small ? 2 : 4, 0.9);
  for (const [x, y, z, rx, rz] of [[-3.0, 0.5, -0.9, 0.1, 0.12], [-2.45, 0.95, -1.55, -0.1, -0.2], [-3.6, 0.03, -1.0, 0, 0], [3.35, 0.03, -0.75, 0, 0.0], [-1.9, 1.29, -2.0, 0, 0.05], [2.9, 0.5, -1.3, 1.2, 0.2]] as const) coins.push({ x, y, z, rx, ry: x * 3, rz, s: 0.62, k: 0 });
  // Witchlamp bowls stand on the columns.
  const bowls = TOPS.map(([x, z, c]) => { const y = 0.42 + (small ? Math.round(c * 0.7) * 1.45 : c * 1.08) * 0.235;
    m.add(box(1.75, 0.42, 1.75, 0.14, 2), "#8a74c4", at(x, 0.25, z, 0, 0.1, 0));
    s.add(lathe([[0, 0], [0.34, 0], [0.2, 0.18], [0.28, 0.3], [0.72, 0.55], [0.8, 0.8], [0.66, 0.8], [0.4, 0.6], [0, 0.55]], n(24), 0.05), COPPER, at(x, y, z));
    g.add(blob(0.5, 0.5, 0.5, n(12)), "#17c43f", at(x, y + 0.86, z), { shade: 0.4 }); g.add(sweep([[x, y + 0.9, z], [x + 0.13, y + 1.35, z], [x - 0.06, y + 1.8, z]], (u) => 0.4 * (1 - u * 0.95), (u) => 0.4 * (1 - u * 0.95), { seg: 8, rad: 8 }), "#35e055", undefined, { shade: 0 });
    return [x, y + 1.05, z] as const; });

  // ---- sign: an arched brass-edged banner across the brow
  const sign = new Group(), sb = new Bag(), R = 7.5, half = 0.53;
  const arc = (r: number, k: number): [number, number] => [Math.sin(k) * r, Math.cos(k) * r - R];
  const band = (o: number, i: number, h: number) => { const N = small ? 8 : 14, pts: [number, number][] = []; for (let k = 0; k <= N; k++) pts.push(arc(o, -h + (k / N) * 2 * h)); for (let k = N; k >= 0; k--) pts.push(arc(i, -h + (k / N) * 2 * h)); return pts; };
  sb.add(slab(band(R + 0.68, R - 0.68, half + 0.022), 0.22, 0.1), GOLD); sb.add(slab(band(R + 0.55, R - 0.55, half), 0.24, 0.08), "#2a1746", at(0, 0, 0.09), { shade: 0.3 });
  letters(sb, PLACE_BY_ID.vault.name.toUpperCase(), at(0, 0.0, 0.33), { size: 0.56, fat: 0.15, color: "#ffe39a", arch: R, gap: 0.08, rough: q < 2 });
  for (const d of [-1, 1]) { const [x, y] = arc(R, d * (half + 0.05)); sb.add(blob(0.4, 0.4, 0.26, n(14)), "#ff6f61", at(x, y, 0.1)); sb.add(blob(0.17, 0.17, 0.14, 9), GOLD, at(x, y, 0.32)); }
  sign.position.set(0, 9.55, CZ + 3.3); sign.rotation.x = 0.06;

  // ---- assemble
  const root = new Group(), hall = new Group(), wheel = new Group(), glass = glassMaterial(), flames = fire(q);
  const poser = new Poser(), purse = instances(coin, SHINY(), coins.length);
  coins.forEach((c, i) => poser.set(purse, i, c.x, c.y, c.z, c.rx, c.ry, c.rz, c.s));
  const tint = new Color(); coins.forEach((_, i) => purse.setColorAt(i, tint.set(["#ffffff", "#ffe2b8", "#fff2c0"][i % 3])));
  wheel.add(meshOf(wb, SHINY())); wheel.position.set(0, DOOR.y, DOOR.z + 0.82);
  flames.mesh.position.set(0, DOOR.y, DOOR.z + 0.02);
  sign.add(meshOf(sb, MATTE()));

  const puffs: Puff[] = [
    { p: [0, DOOR.y, DOOR.z + 0.6], color: FIRE, size: 4.2, power: 0.1 }, { p: [0, 1.7, -3.4], color: FIRE, size: 2.6, power: 0.16 },
    { p: [0, DOOR.y + 0.4, DOOR.z + 1.6], color: "#2fe04c", size: 7, power: 0.22, flare: 1 },
    ...bowls.map(([x, y, z]): Puff => ({ p: [x, y + 0.1, z + 0.3], color: FIRE, size: 1.9, power: 0.3 })),
    ...[-1, 1].map((d): Puff => { const p = on(7.6, d * 0.42, 0.5); return { p, color: "#ffb347", size: 1.7, power: 0.32 }; }),
    ...[-1, 1].map((d): Puff => ({ p: [d * 5.25, 3, -5.5], color: "#ff9340", size: 1.8, power: 0.3 })),
  ];
  const many = [8, 14, 20][q];
  pipes.forEach(([x, y, z], k) => {
    puffs.push({ p: [x, y + 0.4, z + 0.5], color: FIRE, size: 1.4, power: 0.3 });
    for (let i = 0; i < 4; i++) puffs.push({ p: [x, y + 1.0, z], color: ["#5d4a9e", "#3f7d84", "#6e55ac"][k], size: 0.8, rise: 3.4, rate: 0.17, phase: i / 4 + k * 0.13, drift: [0.9 + k * 0.2, 0, -0.4], light: 0 });
    for (let i = 0; i < many / 2; i++) puffs.push({ p: [x + Math.sin(i * 5) * 0.4, y + 0.6, z + Math.cos(i * 4) * 0.4], color: i % 3 ? FIRE : "#c8f04a", size: 0.17, power: 1.3, rise: 2.6 + (i % 4) * 0.5, rate: 0.34 + (i % 3) * 0.07, drift: [Math.sin(i * 2.2), 0, Math.cos(i * 3.1)] });
  });
  for (let i = 0; i < many; i++) puffs.push({ p: [Math.sin(i * 2.4) * 1.4, DOOR.y - 0.6 + Math.cos(i * 1.7) * 0.9, DOOR.z + 0.5], color: i % 3 ? FIRE : "#c8f04a", size: 0.15, power: 1.3, rise: 2.2 + (i % 3) * 0.6, rate: 0.4, drift: [Math.sin(i * 1.3), 0, 0.8 + (i % 3) * 0.5] });
  for (let i = 0; i < many * 2; i++) puffs.push({ p: [Math.sin(i * 2.4) * 1.6, DOOR.y - 0.4 + Math.cos(i * 1.7) * 1.2, DOOR.z + 0.7], color: i % 4 ? FIRE : "#ffb52e", size: 0.24, power: 1.3, rise: 3.5 + (i % 5) * 0.8, rate: 0.9 + (i % 3) * 0.15, drift: [Math.sin(i * 1.9) * 3, 0, 1.5 + (i % 4)], flare: 1 });
  const air = new Puffs(puffs);

  const corvina = makeCorvina(q);
  corvina.object.position.set(1.95, 0.84, -1.02); corvina.object.rotation.y = -0.14; corvina.object.scale.setScalar(1.25);
  hall.add(meshOf(m, MATTE()), meshOf(s, SHINY()), meshOf(g, glass, false), flames.mesh, wheel, purse, sign);
  root.add(hall, air.mesh, corvina.object);

  const bounce = new Bounce(hall, sign, 0.004), roar = new Spring(0, 60, 13);
  let heat = 0, roarSize = 1, spin = 0, turn = 0.35, rattled = false;
  return {
    object: root, focus: { y: 5.6, distance: 19 },
    hover(on) { if (on && !bounce.on) corvina.cheer(); bounce.hover(on); },
    flare(power) { const p = clamp(power, 0.15, 2); heat = Math.max(heat, 1.15); roar.v += 5 * p; roarSize = p; bounce.kick(0.7 * p); corvina.cheer(); },
    update(dt, t) {
      heat = Math.max(0, heat - dt);
      const f = Math.max(0, roar.step(heat > 0.15 ? roarSize : 0, dt)), lamp = bounce.step(dt, t);
      // The wheel ticks round in lazy eighths, and whirls in a flare.
      const tick = Math.pow(clamp((t * 0.4) % 1 / 0.45), 3);
      turn += dt * f * 5; spin = (Math.floor(t * 0.4) + tick) * (Math.PI / 4) + turn;
      wheel.rotation.z = -spin;
      glass.uniforms.uPower.value = lamp * (1 + Math.min(f, 1.5) * 0.12); glass.uniforms.uT.value = t;
      const u = flames.mat.uniforms; u.uT.value = t; u.uPower.value = 0.75 + lamp * 0.25; u.uFlare.value = f;
      air.update(t, lamp, f);
      const jump = clamp(f, 0, 1.5) + (bounce.on ? 0.12 : 0);
      if (jump > 0.01 || rattled) {
        for (let i = 0; i < coins.length; i++) { const c = coins[i], h = Math.abs(Math.sin(t * 11 + i * 1.7)) * jump * 0.12 * (0.2 + c.k); poser.set(purse, i, c.x + Math.sin(t * 8 + i) * jump * 0.03 * c.k, c.y + h + c.k * jump * 0.12, c.z, c.rx, c.ry, c.rz + Math.sin(t * 13 + i) * jump * 0.03, c.s); }
        purse.instanceMatrix.needsUpdate = true; rattled = jump > 0.01;
      }
      corvina.update(dt, t);
    },
    dispose() { disposeTree(root, [glass, flames.mat, air.mesh.material]); },
  };
}
