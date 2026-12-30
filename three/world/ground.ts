import { BufferAttribute, BufferGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, ShaderMaterial, AdditiveBlending, type ColorRepresentation } from "three";
import { rng } from "@/lib/look";
import type { Actor, Quality } from "../contracts";
import { beside, PLACES, streetAt } from "../path";
import { mergeToy, PALETTE, toy, type Part } from "../toy";
import { box, lathe, M, NOISE, OUT, sweep, time } from "./kit";

export const START = -30, END = 91;
/** The gold runnel wanders down the middle of the lane. */
export const runnel = (s: number) => -0.35 + 0.55 * Math.sin(s * 0.31) + 0.2 * Math.sin(s * 0.83);
const POOLS = [[-4.5, 2.6, 1.5], [6.5, -2.6, 1.3], [12.2, 2.7, 1.5], [19.5, 2.9, 1.2], [23, -2.7, 1.6], [33.5, 2.9, 1.4], [38, -2.6, 1.1], [46.5, 2.8, 1.7], [51, -2.9, 1.3], [60.5, -2.6, 1.5], [65, 2.9, 1.4], [74, 2.7, 1.6], [80, -2.8, 1.4]] as const;

type Row = { off: (s: number) => number; y: number; color: ColorRepresentation; v: number };
/** A strip that follows the Row, with one column of vertices for each entry. */
function ribbon(rows: Row[], step: number, from = START, to = END): BufferGeometry {
  const n = Math.ceil((to - from) / step), pos: number[] = [], col: number[] = [], uv: number[] = [], idx: number[] = [], c = new Color(), w = rows.length;
  for (let i = 0; i <= n; i++) {
    const s = from + ((to - from) * i) / n;
    rows.forEach((r, j) => {
      const p = beside(s, r.off(s));
      pos.push(p.x, r.y, p.z); c.set(r.color); col.push(c.r, c.g, c.b); uv.push(r.v, s);
      if (i < n && j < w - 1) { const a = i * w + j; idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
    });
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("color", new BufferAttribute(new Float32Array(col), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const fixed = (off: number) => () => off;

type Cobbles = { chunks: { mesh: InstancedMesh; z: number }[]; /** round stones by the camera, simpler ones further off */ near(z: number): void; dispose(): void };
function cobbles(q: Quality): Cobbles {
  const r = rng("cobbles"), dz = q === 0 ? 0.92 : 0.6, dx = q === 0 ? 1.0 : 0.7, m = new Matrix4(), c = new Color();
  const tints = ["#6652a0", "#584a8a", "#7560a8", "#6c4c94", "#8c68a4", "#514690", "#a5788f"];
  const list: { s: number; m: Matrix4; c: Color }[] = [];
  const stone = (s: number, off: number, w: number, l: number, h: number, color: ColorRepresentation, y = 0) => {
    const p = streetAt(s), at = beside(s, off);
    m.copy(M(at.x, y + h * 0.18, at.z, (r() - 0.5) * 0.12, Math.atan2(-p.tx, -p.tz) + (r() - 0.5) * 0.18, (r() - 0.5) * 0.12, w, h, l)).multiply(M(0, 0, 0, 0, r() * 6.28));
    list.push({ s, m: m.clone(), c: c.clone().set(color) });
  };
  let line = 0;
  for (let s = START; s < END - 0.4; s += dz, line++) {
    const shift = (line % 2) * dx * 0.5;
    for (let off = -4.15 + shift * 0.8; off < 4.2; off += dx) {
      const o = off + (r() - 0.5) * 0.12, ss = s + (r() - 0.5) * 0.12 + Math.sin(off * 1.1) * 0.22;
      if (Math.abs(o - runnel(ss)) < 0.66) continue;
      if (POOLS.some(([ps, po, pr]) => Math.hypot(ss - ps, (o - po) * 1.25) < pr * 0.78)) continue;
      stone(ss, o, dx * (0.98 + r() * 0.16), dz * (0.98 + r() * 0.18), 0.17 + r() * 0.09, tints[Math.floor(r() * tints.length)]);
    }
    // kerbs along the houses and a low lip along the gold
    if (q > 0 || line % 2 === 0) for (const side of [-1, 1]) {
      stone(s, side * 4.62, 0.42, dz * 1.12, 0.42 + r() * 0.1, r() < 0.3 ? "#c3a4d6" : "#a08bc9");
      stone(s + r() * 0.1, runnel(s) + side * 0.46, 0.34, dz * 1.1, 0.24 + r() * 0.06, r() < 0.35 ? "#d08a5a" : "#96607e");
    }
  }
  const out: Cobbles["chunks"] = [], span = 11;
  const fine = lathe(q === 2 ? [[0.5, -0.25], [0.5, 0.06], [0.44, 0.29], [0.28, 0.44], [0, 0.5]] : [[0.5, -0.2], [0.49, 0.1], [0.38, 0.37], [0, 0.5]], [7, 10, 11][q]), plain = lathe([[0.51, -0.25], [0.42, 0.33], [0, 0.5]], q === 0 ? 5 : 6), pebble = q === 2 ? plain : lathe([[0.52, 0], [0, 0.5]], q === 0 ? 5 : 6);
  for (let a = START; a < END; a += span) {
    const part = list.filter((e) => e.s >= a && e.s < a + span);
    const mesh = new InstancedMesh(plain, toy("#ffffff", { rough: 0.5, rim: 0.35, paint: 0.8 }), part.length);
    part.forEach((e, i) => { mesh.setMatrixAt(i, e.m); mesh.setColorAt(i, e.c); });
    mesh.computeBoundingSphere(); mesh.receiveShadow = true;
    out.push({ mesh, z: -(a + span / 2) });
  }
  return { chunks: out, near(z) { for (const c of out) { const d = Math.abs(c.z - z + 4); c.mesh.geometry = d < [5.5, 7, 9.5][q] ? fine : d < 26 ? plain : pebble; } }, dispose() { fine.dispose(); plain.dispose(); pebble.dispose(); for (const c of out) c.mesh.dispose(); } };
}

const FLOW_V = `varying vec2 vU; varying float vZ; void main(){ vU = uv; vec4 mv = modelViewMatrix * vec4(position, 1.); vZ = -mv.z; gl_Position = projectionMatrix * mv; }`;

function puddles() {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], r = rng("puddle");
  for (const [s, off, size] of POOLS) {
    const base = pos.length / 3, p = beside(s, off), k = r() * 9; pos.push(p.x, 0.085, p.z); uv.push(0, 0);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2, rad = size * (0.78 + 0.16 * Math.sin(a * 2 + k) + 0.1 * Math.sin(a * 3 + k * 2));
      pos.push(p.x + Math.cos(a) * rad * 0.8, 0.085, p.z + Math.sin(a) * rad * 1.05); uv.push(Math.cos(a), Math.sin(a));
      idx.push(base, base + 1 + ((i + 1) % 26), base + 1 + i);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  // A painted reflection: dusk sky by view angle, with long wobbling lamp streaks.
  const m = new ShaderMaterial({
    uniforms: { uTime: time }, transparent: true, depthWrite: false,
    vertexShader: `varying vec2 vU; varying vec3 vW; void main(){ vU = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec2 vU; varying vec3 vW; uniform float uTime; ${NOISE}
void main(){ float r = length(vU); vec3 v = normalize(vW - cameraPosition);
  float rip = sin(length(vU - vec2(.2, .1)) * 16. - uTime * 2.) * .22 * smoothstep(1., .3, r) + vnoise(vW.xz * 6. + uTime * .4) - .5;
  float up = clamp(-v.y + rip * .05, 0., 1.);
  vec3 col = mix(vec3(.55, .13, .30), vec3(.16, .05, .36), smoothstep(.08, .4, up)); col = mix(col, vec3(.04, .02, .20), smoothstep(.35, .8, up));
  float x = vW.x * 1.5 + rip * .12; float lamp = pow(max(0., sin(x * 2.1 + 1.)), 18.) * smoothstep(1., .2, r);
  col += vec3(.55, .16, .03) * lamp * (.7 + .3 * sin(uTime * 3. + x));
  float edge = smoothstep(1., .9, r); col += vec3(.35, .14, .32) * smoothstep(.84, .95, r) * .5;
  gl_FragColor = vec4(col, edge * .93); ${OUT} }`,
  });
  const mesh = new Mesh(g, m); mesh.renderOrder = 1;
  return mesh;
}

function gold() {
  const to = 89.6;
  const w = (k: number) => (s: number) => runnel(s) + k;
  const melt = new ShaderMaterial({
    uniforms: { uTime: time }, vertexShader: FLOW_V,
    fragmentShader: `varying vec2 vU; varying float vZ; uniform float uTime; ${NOISE}
void main(){ vec2 p = vec2(vU.x * 2.2, vU.y * 1.25 - uTime * .85); p.x += sin(vU.y * 1.7 + uTime * .6) * .25;
  float n = fbm(p + fbm(p * 1.8 - uTime * .12) * 1.3); float e = 1. - abs(vU.x);
  vec3 c = mix(vec3(1.0, .20, .02), vec3(1.25, .46, .03), smoothstep(.25, .52, n)); c = mix(c, vec3(1.7, 1.0, .16), smoothstep(.54, .72, n)); c += vec3(1., .8, .4) * smoothstep(.73, .77, n);
  c = mix(vec3(.75, .13, .04), c, smoothstep(0., .4, e)); gl_FragColor = vec4(c, 1.); ${OUT} }`,
  });
  const halo = new ShaderMaterial({
    uniforms: { uTime: time }, vertexShader: FLOW_V, transparent: true, depthWrite: false, blending: AdditiveBlending,
    fragmentShader: `varying vec2 vU; varying float vZ; uniform float uTime;
void main(){ float a = 1. - abs(vU.x); a = a * a * a; float w = .85 + .15 * sin(vU.y * .9 - uTime * 1.3) + .08 * sin(vU.y * 3.1 - uTime * 2.);
  gl_FragColor = vec4(vec3(.95, .42, .10) * a * w * .5, 1.); }`,
  });
  const col = "#ffffff";
  const a = new Mesh(ribbon([{ off: w(-0.4), y: 0.075, color: col, v: -1 }, { off: w(0), y: 0.075, color: col, v: 0 }, { off: w(0.4), y: 0.075, color: col, v: 1 }], 0.7, START, to), melt);
  const b = new Mesh(ribbon([{ off: w(-2.3), y: 0.16, color: col, v: -1 }, { off: w(0), y: 0.2, color: col, v: 0 }, { off: w(2.3), y: 0.16, color: col, v: 1 }], 1.4, START, to), halo);
  b.renderOrder = 2;
  return [a, b];
}

/** Humpbacked plank bridges over the gold, one for each shop door. */
function planks(q: Quality) {
  const parts: Part[] = [], g = box(1.5, 0.11, 0.34, 0.05), rail = box(0.12, 0.13, 1.9, 0.05), r = rng("planks");
  for (const p of PLACES) if (p.side) {
    const s = p.s, c = beside(s, runnel(s)), yaw = Math.atan2(streetAt(s).tx, streetAt(s).tz) + Math.PI / 2, at = M(c.x, 0.1, c.z, 0, yaw);
    for (let i = -2; i <= 2; i++) parts.push({ geo: g, color: ["#9a5f3e", "#7a4732", "#b3754a"][Math.floor(r() * 3)], at: at.clone().multiply(M((r() - 0.5) * 0.08, 0.2 - i * i * 0.045, i * 0.36, i * 0.22, (r() - 0.5) * 0.06)) });
    if (q > 0) for (const e of [-0.68, 0.68]) parts.push({ geo: rail, color: PALETTE.brass, at: at.clone().multiply(M(e, 0.26, 0, 0, 0, 0, 1, 1, 0.55)) });
  }
  const mesh = new Mesh(mergeToy(parts), toy("#ffffff", { vertex: true }));
  g.dispose(); rail.dispose(); mesh.receiveShadow = true;
  return mesh;
}

export function makeGround(q: Quality): Actor & { near(z: number): void } {
  const object = new Group();
  const base = new Mesh(ribbon([
    { off: fixed(-34), y: -0.02, color: "#3b1f6e", v: 0 }, { off: fixed(-9), y: -0.02, color: "#3b1f6e", v: 0 }, { off: fixed(-5.4), y: 0, color: "#4c3288", v: 0 },
    { off: fixed(-4.5), y: 0, color: "#4a2f74", v: 0 }, { off: fixed(-2), y: 0.01, color: "#4e2f6c", v: 0 }, { off: fixed(0), y: 0.01, color: "#5a3068", v: 0 }, { off: fixed(2), y: 0.01, color: "#4e2f6c", v: 0 },
    { off: fixed(4.5), y: 0, color: "#4a2f74", v: 0 }, { off: fixed(5.4), y: 0, color: "#4c3288", v: 0 }, { off: fixed(9), y: -0.02, color: "#3b1f6e", v: 0 }, { off: fixed(34), y: -0.02, color: "#3b1f6e", v: 0 },
  ], 2, START - 6, 120), toy("#ffffff", { vertex: true, rough: 0.95 }));
  base.receiveShadow = true;
  const pools = puddles(), melt = gold(), stones = cobbles(q);
  object.add(base, ...stones.chunks.map((c) => c.mesh), pools, ...melt, planks(q));
  return { object, near: stones.near, update() {}, dispose() { stones.dispose(); sweep(object, [pools.material, ...melt.map((m) => m.material)]); } };
}
