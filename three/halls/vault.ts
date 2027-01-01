/**
 * The Ember Vault: a bell-foundry turned treasury, closing the end of the lane. Buttressed black stone, a furnace door
 * of riveted iron and bronze, and witchfire behind the grille. The one place on the street where green rules.
 */
import { lettering } from "../shops/kit";
import { AdditiveBlending, BufferAttribute, BufferGeometry, Group, Matrix4, Mesh, PlaneGeometry, ShaderMaterial, Vector3, type InstancedMesh } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Building, Quality } from "../contracts";
import { getState } from "@/lib/store";
import { makeCorvina } from "./corvina";
import {
  smooth, signBoard, signLamps, at, Bag, ball, block, C, chain, chance, clamp, cog, disposeTree, douse, fabric, instances, lantern, lathe, lightAt, NOISE, opening, Panes, patch, Poser, Puffs, quoins, raise, ring, rivets, RIVET, rod, segsFor, shape, slab, slates, solid, Spring, stray, sweep, voussoirs, Welcome, Works,
  type P3, type Puff,
} from "./kit";

export type VaultBuilding = Building & { flare(power: number): void };

const FIRE = "#2dff86", WZ = -4.6, DOOR = { x: 0, y: 4.15, z: WZ + 0.12, r: 2.3 }, LAND = 1.19, STEPS = 7, RISE = 0.17, TREAD = 0.46;
const EMBER = `vec3 ember(float h){ vec3 c = mix(vec3(.0, .012, .008), vec3(.004, .13, .055), smoothstep(.05, .35, h)); c = mix(c, vec3(.03, .85, .30), smoothstep(.3, .62, h)); c = mix(c, vec3(.30, 2.1, .72), smoothstep(.6, .86, h)); return mix(c, vec3(2.2, 4.6, 2.6), smoothstep(.88, 1.1, h)); }`;

/** Witchfire in the furnace: sheets of flame at several depths, seen with true parallax through the grille. */
function furnace(q: Quality) {
  const m = new ShaderMaterial({
    uniforms: { uT: { value: 0 }, uPower: { value: 1 }, uFlare: { value: 0 } },
    vertexShader: `varying vec3 vP, vV; void main(){ vP = position; vV = position - (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform float uT, uPower, uFlare; varying vec3 vP, vV; ${NOISE} ${EMBER}
void main(){ vec3 v = normalize(vV); vec2 slide = v.xy / max(-v.z, .2); vec3 c = vec3(.001, .012, .006); float speed = 1.15 + uFlare * .9;
  for (int i = ${[2, 3, 5][q] - 1}; i >= 0; i--) { float k = float(i); vec2 p = vP.xy + slide * (.25 + k * .55); float y = (p.y + 2.3) / 4.6;
    vec2 w = vec2(fbm(vec2(p.x * .9 + k * 3.7, p.y * .55 - uT * speed * .8)), fbm(vec2(p.x * 1.1 + 7. + k, p.y * .6 - uT * speed * .95))) - .5;
    float f = fbm(vec2(p.x * 1.25 + w.x * 2.1 + k * 5.1, p.y * .62 - uT * speed * (1.25 + k * .12) + w.y * 1.4)), fine = ${q ? "n2(vec2(p.x * 5.2 + w.x * 7., p.y * 2.1 - uT * speed * 3.1 + k))" : ".5"};
    float lick = 1. - abs(fbm(vec2(p.x * 2.1 + w.y * 2.6, p.y * .8 - uT * speed * 1.7 + k * 2.)) - .5) * 4.2; float body = f * 1.15 + (fine - .5) * .28 + lick * .26 + .10 - y * (.80 - min(uFlare, 1.5) * .35) + (1. - abs(p.x) * .34) * .16; float h = smoothstep(.36, 1.06, body);
    c = mix(c, ember(h) * (1. - k * .13), smoothstep(.02, .5, h) * .82); }
  float bed = smoothstep(-1.15, -2.2, vP.y); float coal = fbm(vP.xy * 5. + 3.); c = mix(c, vec3(.4, 2.6, .9) * smoothstep(.42, .72, coal + .08 * sin(uT * 2. + vP.x * 5.)) + vec3(.01, .12, .05), bed * .8);
  gl_FragColor = vec4(c * uPower * (.85 + min(uFlare, 2.) * .3), 1.); }`,
  });
  return new Mesh(patch((u, v, o) => { const a = u * Math.PI * 2, r = v * 2.28; o.set(Math.cos(a) * r, Math.sin(a) * r, 0); }, 32, 1, true), m);
}
/** Light through the grille, hanging in the fog: the shadow of the bars, sliced and drawn ever wider and fainter. */
function shafts(q: Quality) {
  const count = [4, 8, 14][q], parts: BufferGeometry[] = [];
  for (let i = 0; i < count; i++) { const z = 0.35 + Math.pow((i + 0.5) / count, 1.2) * 4.6, k = 1 + z * 0.16, g = new PlaneGeometry(2.25 * 2 * k, 2.25 * 2 * k); g.translate(0, -z * 0.2, z); g.deleteAttribute("normal"); parts.push(g); }
  const geo = mergeGeometries(parts, false); if (!geo) throw new Error("vault: no light");
  const m = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uT: { value: 0 }, uPower: { value: 1 }, uFlare: { value: 0 } },
    vertexShader: `varying vec2 vQ; varying float vZ; void main(){ vQ = uv * 2. - 1.; vZ = position.z; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform float uT, uPower, uFlare; varying vec2 vQ; varying float vZ; ${NOISE}
void main(){ float r = length(vQ); if (r > 1.) discard; float a = atan(vQ.y, vQ.x), soft = .05 + vZ * .035; float rib = abs(fract(a * 8. / 6.28318 + .5) - .5) * r; float gap = mix(.45, 1., smoothstep(.02, .06 + soft, rib)) * smoothstep(.27, .30 + soft, r) * smoothstep(1., .82 - soft, r); gap *= 1. - .6 * exp(-pow((r - .53) / (.03 + soft * .5), 2.));
  float smoke = .35 + 1.1 * fbm(vQ * 2.2 + vec2(uT * .11, -uT * .23 - vZ * .7)); float beam = .55 + .45 * n2(vec2(a * 5., uT * .8)); float fall = exp(-vZ * .42) * smoothstep(5.2, 3.6, vZ);
  gl_FragColor = vec4(vec3(.05, .62, .27) * gap * smoke * beam * fall * uPower * ${(0.62 / count).toFixed(4)} * (1. + min(uFlare, 1.6) * .9), 1.); }`,
  });
  const mesh = new Mesh(geo, m); mesh.renderOrder = 4; return mesh;
}
/** Tongues that burst between the bars in a flare: they jump clear of the door, then climb. Always turned to the eye. */
function jets(q: Quality) {
  const count = [6, 11, 18][q], pos = new Float32Array(count * 12), uv = new Float32Array(count * 8), id = new Float32Array(count * 4), index: number[] = [];
  for (let i = 0; i < count; i++) {
    const a = i * 2.39996, r = 0.55 + 1.05 * Math.sqrt((i + 0.5) / count), o = i * 4;
    for (let k = 0; k < 4; k++) { pos.set([Math.cos(a) * r, Math.sin(a) * r, 0.45 + chance(i * 3) * 1.3], (o + k) * 3); uv.set([k & 1, k >> 1], (o + k) * 2); id[o + k] = i; } index.push(o, o + 1, o + 2, o + 2, o + 1, o + 3);
  }
  const geo = new BufferGeometry(); geo.setAttribute("position", new BufferAttribute(pos, 3)); geo.setAttribute("uv", new BufferAttribute(uv, 2)); geo.setAttribute("aId", new BufferAttribute(id, 1)); geo.setIndex(index);
  const m = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uT: { value: 0 }, uFlare: { value: 0 } },
    vertexShader: `attribute float aId; uniform float uT, uFlare; varying vec3 vQ; varying float vA; void main(){ vQ = vec3(uv, aId); float puff = fract(uT * (1.1 + fract(aId * .37) * .7) + aId * .618), k = min(uFlare, 1.7); vA = sin(puff * 3.1416) * smoothstep(.03, .45, uFlare); vec3 p = position; p.z += puff * 1.5 * k; p.y += puff * puff * 2.2 * k; p.xy *= 1. + puff * .25; vec4 mv = modelViewMatrix * vec4(p, 1.); mv.xy += vec2((uv.x - .5) * 1.75, uv.y * 2.5 - .7) * (.55 + .55 * k) * (.6 + puff * .6); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uT; varying vec3 vQ; varying float vA; ${NOISE} ${EMBER}
void main(){ vec2 p = vec2(vQ.x * 2. - 1., vQ.y); float s = vQ.z * 5.7; p.x += (fbm(vec2(p.x * 1.2 + s, p.y * 2.4 - uT * 2.8)) - .5) * 1.3 * p.y; float body = 1. - length(vec2(p.x * 1.5 / (1.05 - p.y * .75), (p.y - .3) * (p.y > .3 ? 1.45 : 3.1)));
  float n = fbm(vec2(p.x * 2.6 + s, p.y * 2.3 - uT * 4.4)), h = body * 1.15 + (n - .5) * 1.7; h = smoothstep(.08, .95, h); if (h < .01) discard; gl_FragColor = vec4(ember(h * .93) * h * vA * .5, 1.); }`,
  });
  const mesh = new Mesh(geo, m); mesh.renderOrder = 6; mesh.frustumCulled = false; mesh.visible = false; return mesh;
}

export function makeVault(q: Quality): VaultBuilding {
  const n = segsFor(q), W = new Works(), u = W.up, glass = new Panes(), many = q === 2;
  const dark = "#59564f", pale = "#78715f", bronze = "#7d5a30", oldBronze = "#5f4a30";

  // ---- steps: seven courses of worn slabs, each stone laid on its own, between cheek walls
  for (let i = 0; i < STEPS; i++) {
    const w = 8.1 - i * 0.06, c = [4, 5, 6][q] + (i % 2), z = 0.12 - i * TREAD; let x = -w / 2;
    for (let k = 0; k < c; k++) { const l = k === c - 1 ? w / 2 - x : (w / c) * (1 + stray(i * 9 + k) * 0.22); u.add(block(l - 0.012, RISE, TREAD + 0.12, 0.022), (i + k) % 3 ? pale : C.soot, at(x + l / 2, (i + 0.5) * RISE + stray(i * 5 + k) * 0.007, z - TREAD / 2 - 0.04 + stray(i * 7 + k) * 0.012, stray(k + i * 3) * 0.008, 0, stray(k * 3 + i) * 0.004), "rock"); x += l; }
    u.add(block(w, RISE, 4, 0), "#2a2927", at(0, (i + 0.5) * RISE - 0.03, z - TREAD - 2), "rock");
  }
  for (let i = 0; i < 6; i++) for (let k = 0; k < 2; k++) u.add(block(1.33, 0.06, 0.82, 0.015), i % 2 ? pale : C.soot, at(-3.38 + i * 1.35 + (k ? 0.4 : 0), LAND - 0.02 + stray(i + k * 7) * 0.006, -3.42 - k * 0.83), "rock");
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) { const h = 0.62 + i * 0.3, z = 0.15 - i * 0.86; u.add(block(0.86, h, 0.88, 0.03), dark, at(s * 4.5, h / 2, z - 0.44), "ashlar"); u.add(block(1.0, 0.13, 0.94, 0.03), pale, at(s * 4.5, h + 0.06, z - 0.44, 0, stray(i) * 0.01, stray(i + s) * 0.01), "rock"); }
    // Piers for the braziers.
    u.add(block(1.0, 1.25, 1.0, 0.035), dark, at(s * 4.5, 0.62, 0.55), "ashlar"); u.add(block(1.2, 0.2, 1.2, 0.04), C.soot, at(s * 4.5, 0.12, 0.55), "rock"); u.add(block(1.16, 0.15, 1.16, 0.035), pale, at(s * 4.5, 1.32, 0.55), "rock"); u.add(block(0.9, 0.1, 0.9, 0.03), C.soot, at(s * 4.5, 1.44, 0.55), "rock");
  }

  // ---- the front: a sheet of ashlar pierced by the furnace mouth and three bell openings
  const TOP = 11.3, BELLS = [-1.95, 0, 1.95], mouth: [number, number][] = []; for (let i = 0; i <= 36; i++) { const a = -Math.PI / 2 - 0.001 + (i / 36) * Math.PI * 2; mouth.push([Math.cos(a) * 2.8, DOOR.y + Math.sin(a) * 2.8]); }
  u.add(slab(shape([[-4.6, 0], [4.6, 0], [4.5, TOP], [-4.5, TOP]], [mouth, ...BELLS.map((x) => opening(1.15, 9.15, 10.25, 0.5, x, 10))].map((h) => [...h].reverse())), 0.9), dark, at(0, 0, WZ), "ashlar");
  for (const s of [-1, 1]) u.add(block(0.3, TOP, 4.6, 0), dark, at(s * 4.4, TOP / 2, WZ - 2.9), "ashlar");
  // Rock-faced blocks standing out of the coursing, so the wall catches light unevenly.
  for (let i = 0; i < [26, 60, 130][q]; i++) { const x = stray(i * 3) * 4.2, y = 1.4 + Math.floor(chance(i * 7) * 24) * 0.4; if (Math.hypot(x, y - DOOR.y) < 4.0 || (y > 7.5 && y < 10.9 && Math.abs(x) < 3.6)) continue; u.add(block(0.5 + chance(i) * 0.35, 0.37, 0.14, 0.035), i % 3 ? dark : pale, at(x, y, WZ + 0.02 + chance(i * 5) * 0.03), "rock"); }
  // Three orders of arch stones round the mouth.
  const orders: [number, number, number, number, string][] = [[2.8, 0.4, 0.5, 0.22, pale], [3.21, 0.36, 0.42, 0.06, C.soot], [3.58, 0.3, 0.36, -0.02, dark]];
  for (const [r, deep, thick, out, c] of orders) voussoirs(u, 0, DOOR.y, WZ + out, r, deep, thick, [17, 23, 29][q], c, "rock", 2.18, 1.3);
  u.add(block(0.62, 0.95, 0.85, 0.05), pale, at(0, DOOR.y + 3.3, WZ + 0.3), "rock"); u.add(lathe([[0, 0], [0.2, 0], [0.19, 0.05], [0.13, 0.14], [0.1, 0.27], [0.03, 0.33], [0, 0.34]], n(16, 9)), C.brass, at(0, DOOR.y + 3.16, WZ + 0.74), "brass");
  // Buttresses, course by course, stepping back with stone weatherings.
  for (const s of [-1, 1]) {
    const x = s * 4.78, stages = [[0, 4.8, -2.55, 1.28], [4.8, 8.0, -3.2, 1.14], [8.0, 10.6, -3.75, 1.0]] as const;
    for (const [y0, y1, z, w] of stages) {
      const c = Math.round((y1 - y0) / 0.42), h = (y1 - y0) / c, d = z - WZ + 0.2;
      for (let i = 0; i < c; i++) { const id = i + y0 * 3 + s; u.add(block(w + stray(id) * 0.035, h - 0.014, d, 0.028), chance(id * 3) > 0.6 ? pale : dark, at(x + stray(id * 5) * 0.012, y0 + (i + 0.5) * h, z - d / 2 + stray(id * 7) * 0.018), "rock"); }
      u.add(slab([[0, 0], [0.8, 0], [0.8, 0.1], [0.05, 0.72], [0, 0.72]], w + 0.12, 0.02), pale, at(x - (w + 0.12) / 2, y1, z - 0.7, 0, -Math.PI / 2), "rock");
    }
    u.add(block(1.55, 0.7, 2.5, 0.05), C.soot, at(x, 0.35, -3.35), "rock", 0.85);
    u.add(lathe([[0, 0], [0.42, 0], [0.42, 0.14], [0.3, 0.22], [0.3, 0.5], [0.05, 1.7], [0, 1.75]], 4), pale, at(x, 11.2, -4.35, 0, Math.PI / 4), "rock"); u.add(block(1.0, 0.65, 1.0, 0.03), dark, at(x, 10.9, -4.35), "rock"); u.add(ball(0.1, 0.13, 0.1, 8), C.brass, at(x, 13.0, -4.35), "brass");
    // Iron wall rings and draped chain from the pier to the buttress.
    u.add(ring(0.14, 0.026, 14, 6), C.iron, at(s * 4.35, 3.1, -2.42, 0.2), "iron"); u.add(ball(0.08, 0.08, 0.06, 8), C.iron, at(s * 4.35, 3.25, -2.52), "iron");
    chain(u, [[s * 4.36, 2.98, -2.4], [s * 4.3, 1.95, -1.2], [s * 4.32, 1.75, -0.4], [s * 4.42, 2.15, 0.42]], many ? 0.055 : 0.075);
  }
  // String course, bell-chamber sills and arches, corbel table, cornice.
  u.add(block(8.3, 0.2, 0.3, 0.035), pale, at(0, 8.98, WZ + 0.1), "rock"); u.add(block(9.3, 0.24, 0.5, 0.04), pale, at(0, TOP + 0.02, WZ + 0.14), "rock"); u.add(block(9.0, 0.16, 0.34, 0.03), C.soot, at(0, TOP - 0.18, WZ + 0.1), "rock");
  for (let i = 0; i < (many ? 22 : 13); i++) { const c = many ? 22 : 13, x = -4.2 + (i * 8.4) / (c - 1); u.add(slab([[0, 0], [0.3, 0], [0.3, -0.12], [0.1, -0.34], [0, -0.34]], 0.17, 0.014), i % 3 ? C.soot : pale, at(x - 0.085, TOP - 0.26, WZ, 0, -Math.PI / 2), "rock"); }
  for (const x of BELLS) { const r = (1.15 * 1.15 * 0.25 + 0.25) / 1; voussoirs(u, x, 10.25 + 0.5 - r, WZ + 0.02, r + 0.01, 0.26, 0.3, 9, pale, "rock", Math.asin(0.575 / r), 1.35); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) u.add(block(i % 2 ? 0.2 : 0.28, 0.36, 0.26, 0.02), pale, at(x + s * (0.575 + (i % 2 ? 0.1 : 0.14)), 9.27 + i * 0.37, WZ + 0.02), "rock"); u.add(block(1.05, 0.13, 0.14, 0.012), C.bog, at(x, 10.5, WZ - 0.42), "timber"); }
  u.add(block(7, 2.4, 0.1, 0), "#0b0b0c", at(0, 10, WZ - 2.2));

  // ---- the roof: steep lead-grey slate over a sagging ridge, with a bronze ventilator
  const RY = TOP + 0.16, roof = (a: number, v: number, o: Vector3) => { o.set((a - 0.5) * 2 * (4.95 - v * 2.5) + v * 0.12, RY + v * 4.3 - 0.22 * Math.sin(v * Math.PI) - 0.17 * Math.sin(a * Math.PI) * v, WZ + 0.55 - v * 2.7 - 0.1 * Math.sin(v * Math.PI)); };
  u.add(patch((a, b, o) => { roof(a, b, o); o.y -= 0.04; }, 10, 6), "#1f2226"); slates(u, roof, many ? (v) => (9.9 - v * 5) / 0.36 : (v) => (9.9 - v * 5) / 0.55, [7, 10, 15][q], 21, C.slate, 0.035);
  for (const s of [-1, 1]) { const side = (a: number, v: number, o: Vector3) => { const d = WZ + 0.55 - 2.7 * v - (s > 0 ? a : 1 - a) * (5.4 - 5.2 * v); o.set(s * (4.95 - v * 2.5) + v * 0.12, RY + v * 4.3 - 0.22 * Math.sin(v * Math.PI), d); }; u.add(patch((a, b, o) => side(a, b, o), 4, 5), "#2b3036", null, "slate"); const e: P3[] = [0, 0.33, 0.66, 1].map((v): P3 => { const o = new Vector3(); roof(s > 0 ? 1 : 0, v, o); return [o.x, o.y + 0.05, o.z]; }); u.add(sweep(e, 0.1, 0.07, { seg: 10, rad: 6 }), C.lead, null, "iron"); }
  u.in(at(0.12, RY + 4.1, WZ - 2.2, 0, 0, 0.015), () => {
    u.add(block(4.9, 0.18, 0.34, 0.04), C.lead, at(0, 0, 0, 0, 0, -0.005), "iron"); if (q) for (let i = 0; i < 17; i++) u.add(lathe([[0, 0], [0.05, 0], [0.02, 0.1], [0.045, 0.2], [0, 0.34]], 6), C.iron, at(-2.3 + i * 0.29, 0.06, 0), "iron");
    u.add(lathe([[0, 0], [0.95, 0], [0.9, 0.2], [0.78, 0.25], [0.78, 1.1], [0.95, 1.16], [0.9, 1.3], [0.62, 1.62], [0.46, 2.2], [0.2, 2.75], [0.08, 2.9], [0.06, 3.5], [0, 3.55]], n(24, 12)), C.verdigris, at(0, 0, 0), "brass", 0.72); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; glass.add(0.34, 0.6, at(0.12, RY + 4.1, WZ - 2.2, 0, 0, 0.015).multiply(at(Math.sin(a) * 0.8, 0.68, Math.cos(a) * 0.8, 0, a)), FIRE, 1, i, 0.3, 0.17); }
  });

  // ---- wings: lower casting sheds, each with a banded bronze stack
  const stack = (x: number, z: number, y0: number, y1: number, r: number, lean: number) => u.in(at(x, y0, z, 0, 0, lean), () => {
    const h = y1 - y0, top = r * 0.72; u.add(lathe([[0, 0], [r * 1.25, 0], [r * 1.22, 0.3], [r, 0.5], [top, h - 0.5], [top * 1.35, h - 0.34], [top * 1.4, h - 0.12], [top * 1.15, h], [top * 0.86, h], [top * 0.8, h - 0.4], [0, h - 0.5]], n(28, 13)), bronze, null, "brass", 0.8);
    const bands = 5; for (let i = 0; i < bands; i++) { const v = (i + 0.7) / (bands + 0.6), R = r + (top - r) * v, y = 0.5 + v * (h - 1); u.add(lathe([[R - 0.03, -0.1], [R + 0.05, -0.1], [R + 0.05, 0.1], [R - 0.03, 0.1]], n(28, 13)), i % 2 ? oldBronze : C.verdigris, at(0, y, 0), "brass", 0.8); const c = [6, 9, 13][q]; for (let k = 0; k < c; k++) { const a = (k / (c - 1) - 0.5) * 2.7; u.add(RIVET, oldBronze, at(Math.sin(a) * (R + 0.045), y, Math.cos(a) * (R + 0.045), 0, a, 0, 0.032), "brass", 1.3); } }
  });
  const CHIM = [[-6.35, -6.3, 14.9, 0.66, 0.012], [6.5, -6.5, 13.2, 0.72, -0.022]] as const;
  for (const s of [-1, 1]) {
    const h = s < 0 ? 5.9 : 5.3, x = s * 6.6, z = -5.0; W.in(at(x, 0, z, 0, 0, s * -0.008), () => {
      u.add(block(3.2, h, 4.6, 0.03), dark, at(0, h / 2, -2.3), "ashlar"); quoins(u, s * 1.6, 0, 0, h, s > 0 ? -1 : 1, pale, 0.4); u.add(block(3.4, 0.6, 0.3, 0.04), C.soot, at(0, 0.3, 0.05), "rock");
      const r = (a: number, v: number, o: Vector3) => { o.set(-1.8 + a * 3.6, h - 0.05 + v * 2.1 - 0.09 * Math.sin(a * Math.PI) * (1 + v), 0.32 - v * 2.6); }; u.add(patch((a, b, o) => { r(a, b, o); o.y -= 0.03; }, 5, 3), "#1f2226"); slates(u, r, many ? 11 : 7, [4, 6, 8][q], 31 + s, C.slate, 0.034);
      W.beam(3.5, 0.16, 0.18, C.bog, at(0, h - 0.12, 0.12));
      // Tall slits: treasure light on one side, furnace light on the other.
      for (const k of [-0.62, 0.62]) { const cx = k, c = cx * s > 0 ? "#ff9a42" : FIRE; u.add(block(0.62, 2.5, 0.05, 0), "#0b0b0b", at(cx, 2.95, 0.0)); glass.add(0.42, 2.2, at(x + cx, 2.95, z + 0.045), c, c === FIRE ? 2 : 1, k + s * 3, c === FIRE ? 0.4 : 0.7, 0.21); for (const e of [-1, 1]) for (let i = 0; i < 5; i++) u.add(block(i % 2 ? 0.16 : 0.24, 0.45, 0.24, 0.02), pale, at(cx + e * (0.21 + (i % 2 ? 0.08 : 0.12)), 2.02 + i * 0.46, 0.04), "rock"); u.add(block(0.95, 0.15, 0.34, 0.025), pale, at(cx, 1.75, 0.07), "rock"); u.add(block(0.86, 0.3, 0.26, 0.03), pale, at(cx, 4.2, 0.04), "rock"); for (let i = 0; i < 4; i++) u.add(block(0.5, 0.03, 0.03, 0), C.iron, at(cx, 2.2 + i * 0.5, 0.1), "iron"); u.add(rod(0.018, 2.3, 6), C.iron, at(cx, 2.95, 0.11), "iron"); }
    });
  }
  for (const [x, z, y1, r, lean] of CHIM) stack(x, z, 5.8, y1, r, lean);
  // A great flue from the furnace to each stack.
  for (const s of [-1, 1]) u.add(sweep([[s * 4.3, 7.6, WZ - 0.9], [s * 5.2, 7.75, WZ - 1.1], [s * 6.0, 7.95, WZ - 1.5], [s * 6.4, 8.6, WZ - 1.8]], 0.3, 0.3, { seg: n(14, 8), rad: n(14, 8) }), oldBronze, null, "brass");

  // ---- the door
  const D = at(DOOR.x, DOOR.y, DOOR.z), round = (pts: [number, number][], seg = 64) => lathe(pts, n(seg, 26)).rotateX(Math.PI / 2);
  u.in(D, () => {
    // Throat of firebrick, scorched, then the bronze casing.
    u.add(lathe([[2.32, -1.6], [2.3, 0.05], [2.42, 0.05], [2.42, -1.6]], n(56, 24)).rotateX(Math.PI / 2), "#3a322c", null, "brick"); u.add(round([[2.3, -0.1], [2.3, 0.2], [2.36, 0.27], [2.5, 0.27], [2.54, 0.2], [2.62, 0.2], [2.68, 0.3], [2.8, 0.3], [2.86, 0.18], [2.86, -0.2]]), bronze, null, "brass");
    const bolts = [16, 28, 40][q]; for (let i = 0; i < bolts; i++) { const a = ((i + 0.5) / bolts) * Math.PI * 2; u.add(RIVET, oldBronze, at(Math.cos(a) * 2.43, Math.sin(a) * 2.43, 0.265, 0, 0, 0, 0.05), "brass", 1.5); }
    // The iron door: rim, eight tapered ribs, a middle hoop, slender bars between.
    u.add(round([[1.7, -0.12], [1.7, 0.1], [1.76, 0.16], [1.92, 0.16], [1.96, 0.1], [1.96, -0.12]]), "#34373a", null, "iron"); u.add(round([[1.08, 0.0], [1.08, 0.12], [1.22, 0.12], [1.22, 0.0]]), "#34373a", null, "iron");
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; u.in(at(0, 0, 0, 0, 0, a), () => {
      u.add(slab([[0.5, -0.17], [1.75, -0.09], [1.75, 0.09], [0.5, 0.17]], 0.14, 0.014), "#3a3d40", at(0, 0, 0.17), "iron"); u.add(slab([[0.55, -0.045], [1.72, -0.03], [1.72, 0.03], [0.55, 0.045]], 0.08, 0.01), "#2c2f31", at(0, 0, 0.25), "iron");
      for (let k = 0; k < (q ? 5 : 3); k++) for (const e of [-1, 1]) u.add(RIVET, "#55575a", at(0.68 + k * 0.23, e * (0.105 - k * 0.009), 0.17, 0, 0, 0, 0.026), "iron", 1.3); });
      const bars = q ? [0.26, 0.5, 0.74] : [0.5]; for (const f of bars) { const b = a + f * (Math.PI / 4); u.add(rod(0.026, 1.15, 6), "#2c2f31", at(Math.cos(b) * 1.2, Math.sin(b) * 1.2, 0.03, 0, 0, b - Math.PI / 2), "iron"); }
      // Guides for the locking bolts.
      const g = a + Math.PI / 8; for (const r of [1.84, 2.42]) u.add(block(0.14, 0.34, 0.16, 0.02), oldBronze, at(Math.cos(g) * r, Math.sin(g) * r, r > 2 ? 0.36 : 0.24, 0, 0, g), "brass", 1.2);
    }
    u.add(round([[0, 0.05], [0.62, 0.05], [0.62, 0.22], [0.56, 0.3], [0.44, 0.32], [0.38, 0.46], [0.16, 0.52], [0, 0.52]], 36), bronze, null, "brass"); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; u.add(RIVET, oldBronze, at(Math.cos(a) * 0.52, Math.sin(a) * 0.52, 0.29, 0, 0, 0, 0.034), "brass", 1.5); }
    // Hinges a man could sit on.
    for (const y of [1.25, -1.25]) { u.add(slab([[-3.55, -0.24], [-1.35, -0.12], [-1.2, 0], [-1.35, 0.12], [-3.55, 0.24]], 0.12, 0.02), "#303336", at(0, y, 0.42), "iron", 1.1); for (let i = 0; i < 7; i++) u.add(RIVET, "#55575a", at(-1.6 - i * 0.29, y, 0.42, 0, 0, 0, 0.05), "iron", 1.3); for (let i = 0; i < 3; i++) u.add(rod(0.19, 0.26, n(16, 9)), i % 2 ? bronze : "#3a3d40", at(-3.5, y - 0.28 + i * 0.28, 0.42), i % 2 ? "brass" : "iron"); u.add(ball(0.14, 0.12, 0.14, 10), C.brass, at(-3.5, y + 0.45, 0.42), "brass"); }
  });
  // Under the door: ash gate, and a gutter where slag once ran.
  for (let i = 0; i < 3; i++) u.add(block(0.05, 0.2, 0.05, 0.006), C.iron, at(-0.6 + i * 0.6, LAND + 0.09, WZ + 0.36), "iron"); glass.add(1.8, 0.2, at(0, LAND + 0.09, WZ + 0.31), "#ff8a3a", 5, 2, 0.5); // a plain ember glow in the ash grate

  // Turning pieces: the gear ring one way, the handwheel the other, and a pinion that drives them.
  const gearBag = new Bag(); gearBag.add(slab(cog(2.29, many ? 64 : 40, 0.045, 2.0), 0.16, 0), "#4b4335", at(0, 0, 0.1), "iron", 1.35); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; gearBag.add(RIVET, bronze, at(Math.cos(a) * 2.09, Math.sin(a) * 2.09, 0.1, 0, 0, 0, 0.034), "brass"); }
  const wheelBag = new Bag(); wheelBag.add(ring(0.92, 0.055, n(48, 24), n(10, 6)), C.brass, null, "brass", 1.1); wheelBag.add(round([[0, -0.1], [0.2, -0.1], [0.22, 0.04], [0.14, 0.14], [0, 0.17]], 24), bronze, null, "brass");
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; wheelBag.in(at(0, 0, 0, 0, 0, a), () => { wheelBag.add(sweep([[0.12, 0, 0], [0.5, 0, 0.02], [0.92, 0, 0]], (k) => 0.05 - Math.sin(k * Math.PI) * 0.014, 0.04, { seg: 6, rad: 6 }), bronze, null, "brass"); wheelBag.add(lathe([[0, 0], [0.04, 0], [0.032, 0.08], [0.052, 0.2], [0.045, 0.28], [0, 0.31]], n(12, 7)), C.bog, at(0.95, 0, 0, 0, 0, -Math.PI / 2), "timber", 1.6); wheelBag.add(ring(0.045, 0.014, 10, 5), C.brass, at(0.985, 0, 0, 0, Math.PI / 2), "brass"); }); }
  const pinBag = new Bag(); pinBag.add(slab(cog(0.42, 12, 0.24, 0.16), 0.2, 0.01), "#4b4335", at(0, 0, 0.1), "iron", 1.4); pinBag.add(round([[0, -0.1], [0.17, -0.1], [0.17, 0.2], [0.1, 0.26], [0, 0.27]], 14), C.brass, null, "brass");
  const boltBag = new Bag(); boltBag.add(rod(0.1, 0.78, n(16, 9)), "#6d6a62", at(0, 0, 0, 0, 0, Math.PI / 2), "iron", 1.3); boltBag.add(rod(0.125, 0.1, n(16, 9)), C.brass, at(-0.4, 0, 0, 0, 0, Math.PI / 2), "brass"); boltBag.add(rod(0.103, 0.02, n(16, 9)), C.brass, at(0.3, 0, 0, 0, 0, Math.PI / 2), "brass");

  // ---- bells, bronze gone green at the shoulder
  const bellBag = new Bag(); bellBag.add(lathe([[0, 0.02], [0.4, -0.72], [0.44, -0.78], [0.42, -0.82], [0.36, -0.76], [0.3, -0.55], [0.25, -0.25], [0.2, -0.08], [0.1, 0], [0, 0.02]].map(([a, b]): [number, number] => [a, b]), n(28, 14)), oldBronze, null, "brass", 1.3); bellBag.add(lathe([[0.31, -0.5], [0.325, -0.5], [0.335, -0.56], [0.32, -0.56]], n(28, 14)), C.verdigris, null, "brass"); bellBag.add(ring(0.07, 0.022, 10, 5), oldBronze, at(0, 0.06, 0), "brass"); bellBag.add(ball(0.07, 0.09, 0.07, 8), C.iron, at(0, -0.8, 0), "iron"); bellBag.add(rod(0.014, 0.7, 5), C.iron, at(0, -0.4, 0), "iron");

  // ---- the working floor: two strongboxes, one chained; what came out of the fire, and the tools that tend it
  const chest = (m: Matrix4, w: number, h: number, d: number, openBy = 0) => W.in(m, () => {
    const wood = "#3c2b1f", lid = h * 0.32; u.add(block(w, h, d, 0.015), wood, at(0, h / 2, 0), "timber"); if (openBy) u.add(block(w - 0.1, 0.02, d - 0.1, 0), "#0d0a08", at(0, h + 0.002, 0));
    W.in(at(0, h, -d / 2, -openBy), () => { u.add(slab([[0, 0], [d, 0], [d, lid * 0.55], [d * 0.8, lid * 0.95], [d * 0.2, lid * 0.95], [0, lid * 0.55]], w, 0.012), wood, at(-w / 2, 0, 0, 0, -Math.PI / 2, 0).multiply(at(0, 0, 0)), "timber", 1.1); for (const x of [-0.36, 0, 0.36]) u.add(slab([[-0.015, 0], [d + 0.015, 0], [d + 0.015, lid * 0.56], [d * 0.8, lid + 0.005], [d * 0.2, lid + 0.005], [-0.015, lid * 0.56]], 0.08, 0.006), "#2d3033", at(x * w - 0.04, 0, 0, 0, -Math.PI / 2, 0), "iron"); });
    for (const x of [-0.36, 0, 0.36]) { u.add(block(0.08, h, d + 0.03, 0.006), "#2d3033", at(x * w, h / 2, 0), "iron"); rivets(u, [x * w, h * 0.15, d / 2 + 0.015], [x * w, h * 0.85, d / 2 + 0.015], 3, 0.016, "#55575a"); } for (const y of [0.05, h - 0.04]) u.add(block(w + 0.03, 0.07, d + 0.03, 0.006), "#2d3033", at(0, y, 0), "iron");
    for (const e of [-1, 1]) { u.add(block(0.09, h, 0.09, 0.006), "#2d3033", at(e * (w / 2 - 0.02), h / 2, d / 2 - 0.02), "iron"); u.add(ring(0.08, 0.014, 12, 5, Math.PI), C.iron, at(e * (w / 2 + 0.03), h * 0.62, 0, Math.PI, e * Math.PI / 2, 0), "iron"); }
    u.add(block(0.18, 0.22, 0.05, 0.012), C.brass, at(0, h * 0.86, d / 2 + 0.035), "brass"); u.add(block(0.025, 0.07, 0.054, 0), "#050505", at(0, h * 0.84, d / 2 + 0.036)); if (!openBy) u.add(ring(0.055, 0.014, 12, 5, Math.PI), "#6d6a62", at(0, h * 0.97, d / 2 + 0.04), "iron");
  });
  const y = (z: number) => clamp(Math.floor((0.12 - z) / TREAD) + 1, 0, STEPS) * RISE;
  chest(at(-3.35, LAND, -4.0, 0, 0.12), 1.15, 0.62, 0.72); chest(at(3.3, LAND, -3.95, 0, -0.22), 1.2, 0.6, 0.72);
  chain(u, [[-3.98, LAND + 0.1, -3.6], [-3.75, LAND + 0.72, -3.62], [-3.2, LAND + 0.66, -3.6], [-2.85, LAND + 0.3, -3.55], [-2.62, LAND + 0.05, -3.4]], many ? 0.042 : 0.06);
  /** An iron ingot mould, long side along x: some still hold their bar. */
  const mould = (m: Matrix4, bar: string | null) => u.in(m, () => {
    const L = 0.62, D = 0.25, H = 0.13; u.add(block(L, 0.035, D, 0.008), "#34373a", at(0, 0.02, 0), "iron");
    for (const e of [-1, 1]) { u.add(slab([[-L / 2, 0], [L / 2, 0], [L / 2 + 0.02, H], [-L / 2 - 0.02, H]], 0.03, 0.005), "#3d4043", at(0, 0.01, e * (D / 2 - 0.02) + 0.015, e * 0.14), "iron", 1.1); u.add(block(0.03, H, D, 0.005), "#3d4043", at(e * (L / 2 - 0.01), H / 2 + 0.01, 0, 0, 0, e * -0.1), "iron", 1.1); u.add(ring(0.045, 0.011, 10, 5), C.iron, at(e * (L / 2 + 0.045), 0.1, 0, 0.3, Math.PI / 2, 0), "iron"); }
    if (bar) u.add(slab([[-0.27, 0], [0.27, 0], [0.24, 0.085], [-0.24, 0.085]], 0.17, 0.012), bar, at(0, 0.04, 0.085), bar === C.iron ? "iron" : "brass", 1.2);
  });
  const INGOT = "#8d6a35";
  for (const [x, z, turn, bar, up] of [[2.45, -3.75, 0.1, INGOT, 0], [2.52, -3.42, -0.06, null, 0], [2.5, -3.7, 0.3, INGOT, 1], [-2.3, -3.85, -0.12, INGOT, 0], [-2.2, -3.5, 0.2, null, 0], [-3.3, -1.68, 0.14, INGOT, 0], [-3.42, -1.7, -0.2, null, 1], [3.35, -1.7, -0.3, INGOT, 0]] as const) mould(at(x, (z < -3 ? LAND : y(z)) + up * 0.145, z, 0, turn), bar);
  // Bars cooling in a cross-laid stack.
  for (let i = 0; i < 9; i++) { const lay = Math.floor(i / 3), k = (i % 3) - 1; u.in(at(3.2, y(-2.55) + lay * 0.088, -2.55, 0, lay % 2 ? Math.PI / 2 + 0.05 : 0.02 * k), () => u.add(slab([[-0.25, 0], [0.25, 0], [0.22, 0.082], [-0.22, 0.082]], 0.13, 0.012), i === 7 ? "#6f5330" : INGOT, at(0, 0, k * 0.17 + 0.065), "brass", 1.2)); }
  // Ash rakes and a long iron hook, leaned on the wall by the mouth.
  for (const [x, lean, head] of [[3.72, -0.1, 0], [3.98, -0.02, 1], [-3.95, 0.07, 0]] as const) u.in(at(x, LAND + (x > 0 ? 0 : 0.02), WZ + 0.95, -0.17, 0, lean), () => {
    u.add(rod(0.021, 2.5, 7), "#4c3826", at(0, 1.25, 0), "timber"); u.add(rod(0.026, 0.5, 7), "#34373a", at(0, 2.45, 0), "iron");
    if (head) u.add(sweep([[0, 2.66, 0], [0, 2.86, 0], [0.09, 2.94, 0], [0.15, 2.84, 0]], (v) => 0.02 - v * 0.012, 0.018, { seg: 9, rad: 6 }), "#34373a", null, "iron");
    else { u.add(block(0.46, 0.05, 0.05, 0.01), "#34373a", at(0, 2.7, 0), "iron"); for (let k = 0; k < 7; k++) u.add(block(0.022, 0.13, 0.03, 0.006), "#34373a", at(-0.2 + k * 0.067, 2.78, 0), "iron"); }
  });
  // A rack of ledgers: every burn since the fire was lit, one line each.
  u.in(at(-2.75, LAND, -3.25, 0, 0.5), () => {
    for (const e of [-1, 1]) u.add(block(0.05, 1.25, 0.34, 0.01), "#3c2b1f", at(e * 0.42, 0.625, 0), "timber"); for (const h of [0.08, 0.45, 0.82, 1.2]) u.add(block(0.86, 0.035, 0.34, 0.008), "#3c2b1f", at(0, h, 0), "timber"); u.add(block(0.84, 1.2, 0.02, 0), "#1d150f", at(0, 0.62, -0.16), "timber");
    for (let r = 0; r < 3; r++) { let x = -0.37; for (let k = 0; x < 0.3; k++) { const w = 0.05 + chance(k * 5 + r * 11) * 0.05, h = 0.25 + chance(k * 3 + r * 7) * 0.05, lean = k % 5 === 4 ? 0.14 : 0; u.add(block(w - 0.006, h, 0.24, 0.008), ["#4a2a20", "#2f3a36", "#54402a", "#2b2f3a"][(k + r) % 4], at(x + w / 2 + lean * 0.1, 0.1 + r * 0.37 + h / 2, 0.02 + stray(k + r) * 0.015, 0, 0, lean), "leather"); if (many) u.add(block(w - 0.004, 0.012, 0.243, 0.002), C.brass, at(x + w / 2 + lean * 0.1, 0.1 + r * 0.37 + h * 0.78, 0.02 + stray(k + r) * 0.015, 0, 0, lean), "brass"); x += w + lean * 0.3; } }
    u.add(block(0.3, 0.05, 0.22, 0.01), "#4a2a20", at(-0.1, 1.245, 0, 0, 0.3), "leather"); u.add(block(0.26, 0.045, 0.2, 0.01), "#2f3a36", at(-0.08, 1.292, 0, 0, -0.1), "leather");
  });
  const coins: Matrix4[] = [], heap = (x: number, y0: number, z: number, r: number, h: number, count: number) => {
    u.add(patch((a, v, o) => { const k = a * Math.PI * 2, R = v * r * (1 + 0.12 * Math.sin(k * 3 + x)); o.set(x + Math.sin(k) * R, y0 + h * Math.pow(1 - v, 1.25) - 0.02, z + Math.cos(k) * R * 0.75); }, 16, 5), "#6b4d22", null, "brass", 0.75);
    for (let i = 0; i < count; i++) { const v = Math.sqrt((i + 0.5) / count) * 1.12, a = i * 2.39996, R = v * r * (1 + 0.12 * Math.sin(a * 3 + x)), slope = v < 1 ? 0.5 * (h / r) * 1.25 : 0; coins.push(at(x + Math.sin(a) * R, y0 + (v < 1 ? h * Math.pow(1 - v, 1.25) : 0) + 0.012 + chance(i) * 0.02, z + Math.cos(a) * R * 0.75, Math.cos(a) * slope + stray(i * 3) * 0.42, i * 1.7, -Math.sin(a) * slope + stray(i * 7) * 0.42, 0.85 + chance(i * 5) * 0.35)); }
  };
  const K = [0.35, 0.6, 1][q]; heap(1.75, LAND, -3.95, 0.5, 0.24, Math.round(90 * K));
  for (let i = 0; i < Math.round(30 * K); i++) { const s = i % 2 ? 1 : -1, z = -0.1 - chance(i * 3) * 2.9, x = s * (3.9 - Math.pow(chance(i * 7), 0.6) * 2.4); coins.push(at(x, y(z) + 0.012, z, stray(i) * 0.05, i, stray(i * 5) * 0.05, 0.95)); }
  for (const [x, z, c] of [[1.85, -3.4, 6], [-2.75, -1.35, 7]] as const) for (let i = 0; i < c; i++) coins.push(at(x + stray(i + x) * 0.012, y(z) + 0.012 + i * 0.0235, z + stray(i * 3 + z) * 0.012, 0, i * 1.3, 0));
  const coinBag = new Bag(); coinBag.add(q ? lathe([[0.095, 0], [0.095, 0.02], [0.088, 0.025], [0.077, 0.018], [0, 0.018]], many ? 14 : 9) : rod(0.095, 0.022, 7), "#a5762f", null, "brass"); if (many) coinBag.add(slab([[0, 0.05], [0.032, -0.012], [0.02, -0.045], [-0.02, -0.045], [-0.032, -0.012]], 0.006), "#8a6229", at(0, 0.022, 0, -Math.PI / 2), "brass");

  // ---- braziers on the piers: amber, so the green has something to be green against
  const BR: P3[] = [[-4.5, 1.49, 0.55], [4.5, 1.49, 0.55]];
  for (const [i, [x, y0, z]] of BR.entries()) u.in(at(x, y0, z), () => {
    u.add(lathe([[0, 0], [0.26, 0], [0.24, 0.06], [0.08, 0.12], [0.07, 0.3], [0.13, 0.36], [0.38, 0.5], [0.5, 0.72], [0.54, 0.74], [0.54, 0.79], [0.47, 0.78], [0.36, 0.6], [0, 0.52]], n(26, 13)), oldBronze, null, "brass"); for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; u.add(sweep([[Math.sin(a) * 0.52, 0.78, Math.cos(a) * 0.52], [Math.sin(a) * 0.62, 0.95, Math.cos(a) * 0.62], [Math.sin(a) * 0.54, 1.12, Math.cos(a) * 0.54]], (v) => 0.03 * (1 - v * 0.6), 0.02, { seg: 5, rad: 5 }), C.iron, null, "iron"); }
    for (let k = 0; k < [12, 20, 34][q]; k++) { const a = k * 2.4, r = Math.sqrt(chance(k + i)) * 0.42, s = 0.06 + chance(k * 3) * 0.045; u.add(ball(s, s * 0.8, s, 5), "#151211", at(Math.sin(a) * r, 0.72 + (0.42 - r) * 0.36, Math.cos(a) * r, k, k * 2), "rock"); }
    glass.add(0.86, 0.86, at(x, y0 + 0.74, z, -Math.PI / 2), "#ff6a20", 5, i, 3); for (let k = 0; k < 4; k++) glass.flame(at(x + stray(k * 3 + i) * 0.17, y0 + 1.12 + chance(k + i) * 0.14, z + stray(k * 7 + i) * 0.17, 0, k), 0.44 + chance(k * 5) * 0.12, "#ff7a2a", 1.7);
  });

  // A lantern on a hooked iron staff, so the banker can read by it.
  const HER: P3 = [2.35, RISE, -0.12], [lx, ly, lz] = [HER[0] + 0.62, RISE * 2, -0.55];
  u.add(rod(0.02, 1.75, 7), C.iron, at(lx, ly + 0.87, lz), "iron"); u.add(rod(0.16, 0.05, 12), C.iron, at(lx, ly + 0.03, lz), "iron"); u.add(sweep([[lx, ly + 1.72, lz], [lx, ly + 1.98, lz + 0.07], [lx - 0.02, ly + 1.98, lz + 0.29], [lx - 0.04, ly + 1.84, lz + 0.33]], 0.016, 0.016, { seg: 10, rad: 6 }), C.iron, null, "iron"); lantern(u, glass, lx - 0.04, ly + 1.85, lz + 0.33, 0.44, "#ffb163", 1.8);
  // ---- name board: bronze letters on riveted iron, hung on the string course
  const board = new Bag(); board.add(block(6.3, 0.86, 0.12, 0.02), "#35261b", null, "rock"); for (const e of [-1, 1]) { board.add(block(6.46, 0.09, 0.2, 0.02), bronze, at(0, e * 0.43, 0.01), "brass"); board.add(block(0.09, 0.94, 0.2, 0.02), bronze, at(e * 3.18, 0, 0.01), "brass"); board.add(block(0.14, 0.9, 0.24, 0.02), "#303336", at(e * 2.75, 0.42, -0.06), "iron"); }
  rivets(board, [-3.05, 0.31, 0.06], [3.05, 0.31, 0.06], many ? 25 : 13, 0.026, "#55575a"); rivets(board, [-3.05, -0.31, 0.06], [3.05, -0.31, 0.06], many ? 25 : 13, 0.026, "#55575a");
  signLamps(board, [-2, 0, 2], 0.45, 0.02, n);

  // ---- assemble
  const shade = `float dr = length(p.xy - vec2(0., ${DOOR.y})); ao *= mix(.62, 1., smoothstep(0., 1., p.y + step(-3.1, p.z) * step(abs(p.x), 4.1) - ${LAND} * step(p.z, -3.1) * step(abs(p.x), 4.)));
if (p.z < ${(WZ + 0.5).toFixed(2)} && p.y > 9. && p.y < ${TOP}) ao *= mix(.45, 1., smoothstep(0., .8, ${TOP} - p.y)); if (p.z < ${(WZ - 0.15).toFixed(2)} && p.y > 9. && p.y < 10.9) ao *= .3;
if (p.z < ${(WZ + 0.3).toFixed(2)} && dr > 2.8 && dr < 4.6) ao *= mix(.55, 1., smoothstep(3.85, 4.5, dr)); if (abs(p.x) < 4.2 && p.z < ${(WZ + 0.35).toFixed(2)}) ao *= mix(.55, 1., smoothstep(0., 1., 4.25 - abs(p.x)));`;
  const metalShade = "ao *= .92;", root = new Group(), built = raise(W, "vault", shade), lit = glass.build(), metal = fabric("vault-metal", metalShade), kick = { value: 0 }, clock = { value: 0 };
  const gold = fabric("vault-coin", "", { rough: 0.62, wetness: 0.3 }, { uniforms: { uKick: kick, uClock: clock }, head: "uniform float uKick, uClock;", vertex: "float hop = fract(instanceMatrix[3].x * 7.31 + instanceMatrix[3].z * 3.7); transformed.y += uKick * hop * .32 * abs(sin(uClock * (9. + hop * 6.) + hop * 20.)); transformed.xz *= 1. - .25 * min(uKick, 1.) * hop * abs(sin(uClock * 17. + hop * 9.));" });
  const door = new Group(), flames = furnace(q), light = shafts(q), tongues = jets(q), gear = solid(gearBag, metal), wheel = solid(wheelBag, metal), pinion = solid(pinBag, metal), bolts = instances(boltBag.build(), metal, 8), purse = instances(coinBag.build(), gold, coins.length), poser = new Poser();
  coins.forEach((m, i) => purse.setMatrixAt(i, m)); flames.position.z = -0.75; gear.position.z = 0.0; wheel.position.z = 0.66; pinion.position.set(1.86, -1.86, 0.3); door.position.set(DOOR.x, DOOR.y, DOOR.z); door.add(flames, light, tongues, gear, wheel, pinion, bolts);
  const boarding = signBoard("vault-board", [-2, 0, 2], 0.45), plate = solid(board, boarding), bellGeo = bellBag.build(), bells = BELLS.map((x) => { const b = new Mesh(bellGeo, metal); b.position.set(x, 10.38, WZ - 0.42); b.scale.setScalar(x ? 1 : 1.18); return b; });
  plate.position.set(0.02, 8.4, WZ + 0.36); plate.rotation.set(0.07, 0, 0.006);
  const name = [{ text: "THE EMBER VAULT", size: 0.52, w: 5.3, at: at(0, 0, 0.07) }], gilt = lettering(q, name, []); plate.add(gilt.sheet(name, 0, () => {}));

  const tops = CHIM.map(([x, z, y1, , lean]): P3 => [x - Math.sin(lean) * (y1 - 5.8), y1, z]);
  const puffs: Puff[] = [{ p: [0, DOOR.y - 0.4, DOOR.z + 1.4], color: FIRE, size: 3.4, power: 0.005 }, ...BR.map(([x, y0, z]): Puff => ({ p: [x, y0 + 1, z + 0.1], color: "#ff7a2a", size: 1.0, power: 0.16 })), { p: [0, DOOR.y, DOOR.z + 2.2], color: FIRE, size: 4.5, power: 0.05, flare: 1 }];
  const fog = [5, 9, 16][q]; for (let i = 0; i < fog; i++) puffs.push({ p: [stray(i * 3) * 3.4, 0.55 + chance(i) * 0.7, -2.9 + chance(i * 5) * 1.2], color: "#3a4650", size: 1.05 + chance(i) * 0.7, rise: -0.45, rate: 0.055 + chance(i * 7) * 0.03, drift: [stray(i) * 1.6, 0, 3.6], light: 0.72, power: 0.12 });
  for (const [k, [x, y1, z]] of tops.entries()) {
    for (let i = 0; i < 6; i++) puffs.push({ p: [x, y1 + 0.1, z], color: ["#26302f", "#262e33"][i % 2], size: 0.85, rise: 4.6, rate: 0.12, phase: i / 6 + k * 0.1, drift: [1.9 + k * 0.4, 0, -0.6], light: 0.3, power: 0.6 });
    puffs.push({ p: [x, y1 + 0.15, z + 0.3], color: FIRE, size: 0.9, power: 0.07 }); for (let i = 0; i < [3, 6, 10][q]; i++) puffs.push({ p: [x + stray(i) * 0.25, y1, z], color: i % 3 ? FIRE : "#b6ffcf", size: 0.05, power: 4, rise: 2.4 + chance(i) * 2, rate: 0.25 + chance(i * 3) * 0.2, drift: [0.9 + stray(i), 0, stray(i * 5) * 0.5] }); for (let i = 0; i < 5; i++) puffs.push({ p: [x, y1 - 0.1, z], color: FIRE, size: 1.0, power: 1.1, rise: 3.4, rate: 1.4, phase: i / 5, drift: [0.5, 0, 0], flare: 1 });
  }
  const sparks = [10, 20, 34][q]; for (let i = 0; i < sparks; i++) puffs.push({ p: [Math.cos(i * 2.4) * 1.35, DOOR.y + Math.sin(i * 2.4) * 1.2, DOOR.z + 0.35], color: i % 4 ? FIRE : "#c9ffdc", size: 0.026, power: 7, rise: 1.2 + chance(i) * 2.2, rate: 0.22 + chance(i * 3) * 0.3, drift: [stray(i * 5) * 1.3, 0, 1.2 + chance(i * 7) * 2.2] });
  // In a flare, sparks are thrown out and fall in arcs down the steps.
  for (let i = 0; i < sparks * 4; i++) puffs.push({ p: [Math.cos(i * 2.4) * (0.7 + chance(i) * 1.1), DOOR.y + Math.sin(i * 2.4) * 1.6, DOOR.z + 0.5], color: i % 3 ? FIRE : "#d6ffe4", size: 0.035 + chance(i) * 0.03, power: 9, rise: i % 2 ? 3 + chance(i * 3) * 4 : -2.2 - chance(i) * 1.6, rate: 0.7 + chance(i * 9) * 0.8, drift: [stray(i * 11) * 4.6, 0, 2.5 + chance(i * 13) * 5], flare: 1 });
  for (let i = 0; i < sparks; i++) { const b = BR[i % 2]; puffs.push({ p: [b[0] + stray(i) * 0.25, b[1] + 0.85, b[2] + stray(i * 5) * 0.25], color: "#ff8a3a", size: 0.024, power: 5, rise: 1.6 + chance(i) * 1.6, rate: 0.3 + chance(i * 3) * 0.3, drift: [stray(i * 9) * 0.6, 0, 0.3] }); }
  const air = new Puffs(puffs, 20);
  // What the lane is lit by is the banked fire; a burn adds a lamp of its own for as long as it lasts.
  const lights = [lightAt("vault", 0, 2.9, -2.2, FIRE, 5), lightAt("vault", 0, 2.1, -2.6, FIRE, 3), lightAt("vault", BR[0][0] + 0.45, 3.0, 0.6, "#ff9a54", 24), lightAt("vault", BR[1][0] - 0.45, 3.0, 0.6, "#ff9a54", 24), lightAt("vault", 0, 4.3, -5.1, FIRE, 3), lightAt("vault", lx, ly + 1.8, lz + 0.7, "#ffc391", 6)], blaze = lightAt("vault", 0, 2.9, -1.6, FIRE, 0), full = lights.map((l) => l.power);

  blaze.live = true;
  const banker = makeCorvina(q); banker.object.position.set(...HER); banker.object.rotation.y = -0.32;
  root.add(...built.meshes, door, lit, purse, plate, ...bells, banker.object, air.mesh);
  const welcome = new Welcome([]), roar = new Spring(0, 46, 11), toll = [new Spring(0, 9, 0.35), new Spring(0, 7.6, 0.3), new Spring(0, 9.8, 0.35)], draw = new Spring(0, 40, 9); let heat = 0, size = 1, calm = 0, turn = 0, spin = 0.12;
  const slide = (m: InstancedMesh, out: number) => { for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8, r = 2.16 - out * 0.3; poser.set(m, i, Math.cos(a) * r, Math.sin(a) * r, 0.36, 0, 0, a); } m.instanceMatrix.needsUpdate = true; };
  return {
    object: root, focus: { y: 5.6, distance: 19, sign: { x: 0, y: 9.0, z: WZ + 0.4, back: 4.5, turn: 0 } },
    hover(on) { if (on && !welcome.on) banker.bow(); welcome.hover(on); },
    flare(power) { const p = clamp(power, 0.15, 2); heat = Math.max(heat, 0.9 + p * 0.7); size = Math.max(p, heat > 1.7 ? size : 0); roar.v += 6 * p; toll.forEach((b, i) => { b.v += (i % 2 ? -1 : 1) * 0.9 * p; }); banker.cheer(); },
    update(dt, t) {
      heat = Math.max(0, heat - dt); const f = Math.max(0, roar.step(heat > 0.1 ? size : 0, dt)), lamp = welcome.step(dt, t), out = clamp(draw.step(f > 0.15 ? 1 : 0, dt), -0.1, 1.1);
      // The works never stop: a slow, heavy turn, quickened by a burn.
      spin += (0.12 + (welcome.on ? 0.1 : 0) + f * 1.6 - spin) * Math.min(1, dt * 2.2); turn += dt * spin; gear.rotation.z = turn * 0.5; wheel.rotation.z = -turn; pinion.rotation.z = -turn * 2.6; slide(bolts, out);
      for (let i = 0; i < bells.length; i++) bells[i].rotation.x = toll[i].step(0, dt) * 0.4 + Math.sin(t * 0.7 + i) * 0.012;
      // a banked fire until something burns: only then does the light leave the grille
      calm += ((getState().builder ? 1 : 0) - calm) * Math.min(1, dt * 4); const wake = smooth(0, 0.55, f), beat = 0.98 + 0.02 * Math.sin(t * 2.1) * Math.sin(t * 3.7), u1 = flames.material.uniforms, u2 = light.material.uniforms, u3 = tongues.material.uniforms, u4 = lit.material.uniforms;
      u1.uT.value = u2.uT.value = u3.uT.value = u4.uT.value = clock.value = t; u1.uFlare.value = u2.uFlare.value = u3.uFlare.value = u4.uFlare.value = f; u1.uPower.value = (0.85 + lamp * 0.15) * beat * (0.3 + 0.7 * wake); u2.uPower.value = lamp * beat * (0.3 + 0.7 * wake); u1.uPower.value *= 1 - calm * 0.8; u2.uPower.value *= 1 - calm * 0.8; u4.uPower.value = lamp; blaze.power = 15 * wake * (0.7 + Math.min(f, 1.6) * 0.3); tongues.visible = f > 0.02; kick.value = clamp(f, 0, 1.6);
      for (let i = 0; i < lights.length; i++) lights[i].power = full[i] * lamp * (i < 2 || i === 4 ? beat * (i ? wake : 0.2 + 0.8 * wake) * (1 + Math.min(f, 1.6) * 0.55) : 1);
      air.update(t, lamp, f); banker.update(dt, t);
    },
    dispose() { gilt.dispose(); douse([...lights, blaze]); banker.dispose(); disposeTree(root, [...built.own, lit.material, flames.material, light.material, tongues.material, metal, gold, boarding, air.mesh.material]); },
  };
}
