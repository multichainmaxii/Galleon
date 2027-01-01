/**
 * A burn. Old gold falls out of the air and clatters into a heap, green fire takes it, the coins
 * redden, sag and run together, and then it all goes up at once and pushes a wave out through the
 * mist. Every motion is a function of age in the shaders, so a burn costs the CPU one buffer
 * write; four draws while it lasts and none at rest. The light it throws is a real lamp.
 */
import {
  BufferAttribute, Color, CustomBlending, Data3DTexture, Group, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, Mesh, OneFactor, OneMinusSrcAlphaFactor,
  RedFormat, RepeatWrapping, ShaderMaterial, Vector3,
} from "three";
import type { Fx, Quality } from "../contracts";
import { LAMP_COUNT, lampAt, lamps, lampTint, type Lamp } from "../surface";
import { smooth, turned } from "../props/shapes";
import { BLAST, FLASH, JOY, LIFE, POOL, POP, PUFF, RISE, SOOT, SPARK, WAVE, coinFragment, coinVertex, flatFragment, flatVertex, pyreFragment, pyreVertex, quadFragment, quadVertex } from "./shaders";

/** How hard a burn is lighting the street right now, 0 to about 0.5. Feed it to film.flare, and burnAt to film.flareAt. */
export const burnLight = { value: 0 };
export const burnAt = new Vector3(0, -99, 0);

const SETUP = [{ quads: 260, coins: 60, steps: 9 }, { quads: 620, coins: 130, steps: 14 }, { quads: 1300, coins: 260, steps: 30 }] as const;
const REST = 1e5;

/** Tiling cloud noise, three octaves deep. */
function cloud(n = 32): Data3DTexture {
  const out = new Uint8Array(n * n * n), lattice = (p: number, x: number, y: number, z: number, s: number) => { const v = Math.sin((x % p) * 127.1 + (y % p) * 311.7 + (z % p) * 74.7 + s * 19.3) * 43758.5453; return v - Math.floor(v); };
  const e = (t: number) => t * t * (3 - 2 * t);
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let sum = 0;
    for (const [p, a] of [[4, 0.55], [8, 0.29], [16, 0.16]] as const) {
      const X = (x / n) * p, Y = (y / n) * p, Z = (z / n) * p, i = Math.floor(X), j = Math.floor(Y), k = Math.floor(Z), u = e(X - i), v = e(Y - j), w = e(Z - k);
      const at = (dx: number, dy: number, dz: number) => lattice(p, i + dx, j + dy, k + dz, p), row = (dy: number, dz: number) => at(0, dy, dz) * (1 - u) + at(1, dy, dz) * u;
      sum += a * ((row(0, 0) * (1 - v) + row(1, 0) * v) * (1 - w) + (row(0, 1) * (1 - v) + row(1, 1) * v) * w);
    }
    out[x + n * (y + n * z)] = Math.min(255, sum * 255);
  }
  const t = new Data3DTexture(out, n, n, n);
  t.format = RedFormat; t.minFilter = t.magFilter = LinearFilter; t.wrapS = t.wrapT = t.wrapR = RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}
/** A worn coin whose every point also knows its place on a drop, so it can melt. */
function softCoin(r: number, h: number, seg: number) {
  const line = [[0, -0.42], [0.76, -0.42], [0.86, -0.56], [0.97, -0.5], [1, -0.3], [1, 0.3], [0.97, 0.5], [0.86, 0.56], [0.76, 0.42], [0, 0.42]].map(([x, y]) => [x * r, y * h] as const);
  const g = turned(line, seg), n = line.length, count = g.attributes.position.count, ball = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) { const a = (Math.floor(i / n) / seg) * Math.PI * 2, lat = ((i % n) / (n - 1) - 0.5) * Math.PI; ball.set([Math.sin(a) * Math.cos(lat), Math.sin(lat), Math.cos(a) * Math.cos(lat)], i * 3); }
  g.setAttribute("aBall", new BufferAttribute(ball, 3));
  return g;
}

export function makeFx(q: Quality): Fx {
  const { quads, coins, steps } = SETUP[q], object = new Group(), uTime = { value: 0 }, uFire = { value: 0 }, uNoise = { value: cloud() }, tint = new Color(), rand = Math.random;
  type Pool = { geo: InstancedBufferGeometry; at: Record<string, InstancedBufferAttribute>; next: number; count: number; mesh: Mesh };
  const pool = (count: number, geo: InstancedBufferGeometry, sizes: Record<string, number>, mat: ShaderMaterial, order: number): Pool => {
    const at: Record<string, InstancedBufferAttribute> = {};
    for (const [name, size] of Object.entries(sizes)) { const a = new InstancedBufferAttribute(new Float32Array(count * size), size); at[name] = a; geo.setAttribute(name, a); }
    for (let i = 0; i < count; i++) at.aFrom.setW(i, -REST);
    geo.instanceCount = count;
    const mesh = new Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = order; mesh.visible = false; object.add(mesh);
    return { geo, at, next: 0, count, mesh };
  };
  const square = () => { const g = new InstancedBufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
  const airy = { transparent: true, depthWrite: false, side: 2, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: OneFactor, blendDstAlpha: OneMinusSrcAlphaFactor } as const;
  const shape = softCoin(0.075, 0.016, [10, 14, 24][q]), disc = new InstancedBufferGeometry();
  disc.index = shape.index; for (const n of ["position", "normal", "aBall"]) disc.setAttribute(n, shape.attributes[n]);
  const C = pool(coins, disc, { aFrom: 4, aSeed: 4, aSlot: 4, aInfo: 2 }, new ShaderMaterial({ uniforms: { uTime, uFire, uLamp: lampAt, uLampC: lampTint }, vertexShader: coinVertex, fragmentShader: coinFragment(LAMP_COUNT[q]) }), 0);
  const L = pool(6, square(), { aFrom: 4, aInfo: 4 }, new ShaderMaterial({ uniforms: { uTime, uNoise }, vertexShader: flatVertex, fragmentShader: flatFragment, ...airy }), 4);
  const Y = pool(3, square(), { aFrom: 4, aInfo: 4 }, new ShaderMaterial({ uniforms: { uTime, uNoise }, vertexShader: pyreVertex, fragmentShader: pyreFragment(steps), ...airy }), 5);
  const Q = pool(quads, square(), { aFrom: 4, aSeed: 4, aTint: 4, aInfo: 3 }, new ShaderMaterial({ uniforms: { uTime }, vertexShader: quadVertex, fragmentShader: quadFragment, ...airy }), 6);
  const all = [C, L, Y, Q];

  const lamp: Lamp = { x: REST, y: 1, z: REST, color: "#26f07a", power: 0, live: true };
  lamps.push(lamp);
  let now = 0, born = -REST, force = 0, burnUntil = -1, quadsUntil = -1;
  const take = (p: Pool, at: Vector3) => { const i = p.next; p.next = (i + 1) % p.count; p.at.aFrom.setXYZW(i, at.x, at.y, at.z, now); return i; };
  const put = (at: Vector3, kind: number, size: number, color: string, alpha: number, a = rand(), b = rand(), c = rand(), d = rand()) => {
    const i = take(Q, at); Q.at.aSeed.setXYZW(i, a, b, c, d); tint.set(color); Q.at.aTint.setXYZW(i, tint.r, tint.g, tint.b, alpha); Q.at.aInfo.setXYZ(i, kind, 0, size);
  };
  const sent = (p: Pool) => { for (const a of Object.values(p.at)) a.needsUpdate = true; };
  const GREENS = ["#22c95e", "#3fe07c", "#8ff0b0", "#12a04a"];
  return {
    object,
    burn(at, power) {
      const p = smooth(0.55, 1.75, power), size = 0.62 + 0.5 * p, k = [0.42, 0.62, 1][q], some = (a: number, b: number) => Math.round((a + b * p) * k);
      const sparks = some(60, 90), blast = some(70, 130), puffs = some(14, 14), rise = some(60, 80), soot = some(8, 8), heap = Math.min(coins >> 1, Math.round((34 + 90 * p) * [0.5, 0.8, 1][q]));
      if (Q.next + sparks + blast + puffs + rise + soot + 2 > quads) Q.next = 0;
      if (C.next + heap > coins) C.next = 0;
      for (const kind of [POOL, WAVE]) L.at.aInfo.setXYZW(take(L, at), size, kind, rand(), p);
      Y.at.aInfo.setXYZW(take(Y, at), size, p, rand(), 0);
      // A heap is a cone of slots, filled from the floor up, so the first to fall lie deepest.
      for (let j = 0; j < heap; j++) {
        const v = j / heap, tall = 0.34 * Math.pow(v, 1.25), r = 0.40 * (1 - Math.pow(v, 1.6)) * Math.sqrt(rand()) + 0.02, a = j * 2.39996 + rand(), i = take(C, at);
        C.at.aSeed.setXYZW(i, rand(), rand(), 0.02 + v * 0.42 + rand() * 0.06, rand()); C.at.aSlot.setXYZW(i, Math.cos(a) * r, 0.012 + tall * (1 - r * 1.1), Math.sin(a) * r, 1 - v); C.at.aInfo.setXY(i, p, size);
      }
      for (let i = 0; i < soot; i++) put(at, SOOT, size, "#2a302e", 1);
      for (let i = 0; i < puffs; i++) put(at, PUFF, size, "#2f9a5c", 1, (i + rand()) / puffs);
      put(at, FLASH, size, "#35e07a", 0.8, 0); put(at, FLASH, size, "#4df093", 0.4, 1);
      for (let i = 0; i < sparks; i++) put(at, SPARK, size, i % 4 ? GREENS[i & 3] : "#ffb04a", 2);
      for (let i = 0; i < blast; i++) put(at, BLAST, size, i % 3 ? GREENS[i & 3] : "#ffa53c", 3);
      for (let i = 0; i < rise; i++) put(at, RISE, size, i % 5 ? GREENS[i & 3] : "#ffb866", 2);
      all.forEach(sent); burnUntil = now + LIFE; quadsUntil = Math.max(quadsUntil, burnUntil);
      born = now; force = 0.7 + 0.3 * p; lamp.x = at.x; lamp.z = at.z; lamp.y = at.y + 0.95 * size; burnAt.set(at.x, at.y + 0.9 * size, at.z);
    },
    sparkle(at, color, count = 14) {
      const n = Math.min(Math.round(count * 1.6), q === 0 ? 24 : 70);
      for (let i = 0; i < n; i++) put(at, JOY, 1, i % 4 === 3 ? "#ffe0a8" : color, 1);
      sent(Q); quadsUntil = Math.max(quadsUntil, now + 1.8);
    },
    update(_dt, t) {
      now = t; uTime.value = t; const on = t < burnUntil; C.mesh.visible = L.mesh.visible = Y.mesh.visible = on; Q.mesh.visible = t < quadsUntil;
      const a = t - born, pop = smooth(POP - 0.07, POP, a) * Math.exp(-Math.max(0, a - POP) * 4), glow = on ? smooth(0.05, 0.7, a) * (1 - smooth(1.9, 3.1, a)) * (0.86 + 0.09 * Math.sin(a * 23) + 0.07 * Math.sin(a * 37 + 1)) + pop * 0.8 : 0;
      uFire.value = glow * force; burnLight.value = glow * force * 0.018; lamp.power = glow * force * 6;
      if (!on && lamp.x !== REST) { lamp.x = lamp.z = REST; burnAt.y = -99; }
    },
    dispose() {
      for (const p of all) { p.geo.dispose(); (p.mesh.material as ShaderMaterial).dispose(); } shape.dispose(); uNoise.value.dispose(); object.removeFromParent(); burnLight.value = 0; burnAt.set(0, -99, 0);
      const i = lamps.indexOf(lamp); if (i >= 0) lamps.splice(i, 1);
    },
  };
}
