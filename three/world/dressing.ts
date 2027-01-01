/**
 * Everything people have put out in the lane: stalls, barrows, seats and stock along the walls, signs,
 * lanterns and flags overhead. Made after makeHouses (which says where doors, windows and hooks are) and
 * before the lamps are baked. Still things are merged per stretch of lane; things that swing share one
 * more mesh per stretch and are moved entirely by the graphics card.
 */
import { BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, PlaneGeometry, ShaderMaterial, Vector3, type BufferGeometry, type MeshStandardMaterial } from "three";
import { rng } from "@/lib/look";
import type { Actor, Quality } from "../contracts";
import { beside, PLACES, streetAt } from "../path";
import type { Lamp } from "../surface";
import { toyOwn } from "../toy";
import { plainer } from "./afar";
import { board, barrel, barrow, basket, bell, bench, books, bottle, butt, cat, churn, crate, GLASS, heap, ladder, logs, on, pail, pots, rolls, rope, sack, tail, tub, type Good } from "./dressing-yard";
import { flagLine, lanternLine, tradeSign, vane, washLine } from "./dressing-signs";
import { lean, stall, type Street, type Trade } from "./dressing-stalls";
import { DYES, fronts, Mason, pick, pile, Sink, smooth, type Pile } from "./houses";
import { paving, runnel } from "./ground";
import { M, makeGlows, sweep, time, type Glow, type V3 } from "./kit";
import { makeSteam, type Puff } from "./smoke";

type Side = -1 | 1;
/** How strong the market's lights are beside the street lanterns: they should pool by the stalls, not flood the lane. */
const DIM = 0.38;
const SPAN = 6, GROUND = 0.085, FLAGS = 0.17;
/** Where the market stands: metres along the lane, side, and trade. Never across from a shop, where the camera stands for a visit. */
const MARKET: [number, Side, Trade][] = [
  [3.4, -1, "bakes"], [3.0, 1, "greens"], [6.9, -1, "lamps"], [7.5, 1, "tonics"], [20.9, -1, "cloth"], [20.4, 1, "books"], [33.4, -1, "herbs"], [34.5, 1, "brass"],
  [47.4, -1, "tonics"], [46.5, 1, "gourds"], [60.6, -1, "lamps"], [63.1, 1, "bakes"], [74.8, 1, "greens"],
];
const BARROWS: [number, Side, Good][] = [[-3.6, -1, "pumpkin"], [17.6, 1, "turnip"], [23.8, 1, "pumpkin"], [30.4, -1, "apple"], [38.2, 1, "coal"], [52.2, -1, "cabbage"], [57.6, -1, "pumpkin"], [66.8, 1, "apple"], [79.4, -1, "loaf"]];
/** Lines across the lane: lanterns or flags, and washing high above, where each end is, and how high. Shop signs are left in plain view. */
const LINES: ["lamps" | "flags" | "wash", number, number, number, number][] = [
  ["lamps", 3.6, 5.2, 4.5, 4.9], ["flags", 7.2, 6.4, 5.0, 4.6], ["lamps", 18.6, 20.2, 4.7, 4.4], ["lamps", 31.6, 32.8, 4.4, 4.8], ["flags", 36.6, 35.8, 4.9, 4.5],
  ["lamps", 46.0, 47.4, 4.6, 4.9], ["lamps", 59.6, 61.0, 5.8, 5.1], ["flags", 64.6, 65.2, 6.1, 6.4], ["lamps", 73.0, 72.4, 4.7, 5.0],
  ["wash", 12.6, 13.8, 7.6, 7.1], ["wash", 26.2, 25.4, 7.0, 7.7], ["wash", 42.0, 40.6, 7.8, 7.2], ["wash", 55.4, 56.2, 7.2, 7.9], ["wash", 69.6, 68.4, 7.7, 7.0],
];

/** The street's own surface, with lit glass wherever the fourth colour byte says so, and a swing if asked. */
function paint(swings: boolean): MeshStandardMaterial {
  const m = toyOwn("#ffffff", { vertex: true, rim: 0.1, wetness: 0.6 }), dress = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    dress.call(m, s, r); s.uniforms.uTime = time;
    // one mesh holds timber laid every way: the material's byte also says which way its grain runs
    s.vertexShader = s.vertexShader.replace("vMat = aMat;", "vMat = mod(aMat, 16.);").replace("vAz = normalize(sfV[2]);", `vAz = normalize(sfV[2]);
if (aMat > 31.5) { vSp = vec3(-position.y, position.x, position.z); vSn = vec3(-normal.y, normal.x, normal.z); vec3 k = vAx; vAx = -vAy; vAy = k; }
else if (aMat > 15.5) { vSp = vec3(position.x, position.z, -position.y); vSn = vec3(normal.x, normal.z, -normal.y); vec3 k = vAy; vAy = vAz; vAz = -k; }`);
    if (swings) s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 aHang, aSwing; uniform float uTime;").replace("#include <begin_vertex>", `#include <begin_vertex>
{ vec3 k = vec3(aSwing.x, 0., aSwing.y), p = transformed - aHang.xyz; float drop = -p.y * aSwing.w, a = aSwing.z * (.35 + .65 * min(1., abs(p.y) * (.4 + aSwing.w))) * (sin(uTime * 1.35 + aHang.w - drop) * .6 + sin(uTime * 2.3 + aHang.w * 1.7 - drop * 1.6) * .4), c = cos(a), n = sin(a);
transformed = aHang.xyz + p * c + cross(k, p) * n + k * dot(k, p) * (1. - c); }`);
    s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n{ float f = abs(dot(normal, normalize(vViewPosition))); totalEmissiveRadiance += vColor.rgb * (1. - vColor.a) * mix(.4, 2.6, f * f) * vBeat; }");
  };
  m.customProgramCacheKey = () => `${key}-dressing-${swings}`; return m;
}
/** Soft shade under whatever stands on the paving. */
function shade(list: [Matrix4, number, number][]) {
  const m = new ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: "varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position.x, 0., position.y, 1.); }",
    fragmentShader: "varying vec2 vP; void main(){ vec2 q = smoothstep(1., .45, abs(vP)); gl_FragColor = vec4(.004, .005, .007, q.x * q.y * .72); }",
  }), mesh = new InstancedMesh(new PlaneGeometry(2, 2).rotateX(Math.PI), m, list.length);
  list.forEach(([at, w, d], i) => mesh.setMatrixAt(i, at.clone().multiply(M(0, 0, 0, 0, 0, 0, w / 2, 1, d / 2)))); mesh.frustumCulled = false; mesh.renderOrder = 1; return mesh;
}

export type Dressing = Actor & { /** Chooses detail for a camera at this point along the lane. */ near(s: number): void; /** Every light the market and the shop windows add. They only need baking: see bakeLamps. */ lamps: Lamp[] };
export function makeDressing(q: Quality): Dressing {
  const object = new Group(), r = rng("market"), b = new Mason(q, r), h = new Mason(q, r), lamps: Lamp[] = fronts.spill.map((l) => ({ ...l, power: l.power * DIM })), halos: Glow[] = [], puffs: Puff[] = [], shades: [Matrix4, number, number][] = [], v = new Vector3();
  const blocks = new Map<number, { still: Pile; sway: Sink; hang: number[]; swing: number[] }>(); let now = { still: pile(), sway: new Sink(), hang: [] as number[], swing: [] as number[] }; h.mode = 1; b.single = h.single = true; b.least = [0.1, 0.07, 0.05][q];
  const go = (s: number) => { const k = Math.floor(s / SPAN); let p = blocks.get(k); if (!p) blocks.set(k, (p = { still: pile(), sway: new Sink(), hang: [], swing: [] })); now = p; b.out = p.still; h.out = { x: p.sway, y: p.sway, z: p.sway, far: p.sway }; };
  /** A frame on the paving, facing the middle of the lane. */
  const stand = (s: number, off: number, y = FLAGS, turn = 0) => { go(s); const p = beside(s, off), c = streetAt(s); b.at = M(p.x, y, p.z, 0, Math.atan2(c.x - p.x, c.z - p.z) + turn); };
  const world = (p: V3) => v.set(...p).applyMatrix4(b.at);
  const st: Street = {
    hang(pivot, axis, amp, wave, draw) {
      const from = now.sway.n; h.at = b.at; draw(h); world(pivot); const e = b.at.elements, k = axis === "x" ? 0 : 8, l = Math.hypot(e[k], e[k + 2]) || 1, phase = (v.x * 1.3 + v.z * 0.7) % 6.283;
      for (let i = from; i < now.sway.n; i++) { now.hang.push(v.x, v.y, v.z, phase); now.swing.push(e[k] / l, e[k + 2] / l, amp, wave); }
    },
    lamp(at, power, color = "#ff9c46") { world(at); lamps.push({ x: v.x, y: v.y, z: v.z, color, power: power * DIM, bare: true }); },
    halo(at, size, color = "#8a4715") { world(at); halos.push({ x: v.x, y: v.y, z: v.z, size, color, flicker: 0.6 }); },
    steam(at, size) { world(at); puffs.push({ x: v.x, y: v.y, z: v.z, size }); },
  };
  const under = (w: number, d: number, x = 0, z = 0) => shades.push([on(b.at, x, 0.055, z), w, d]);

  /** Lays the next thing flat on the paving. */
  const flat = (s: number, o: number, ds: number, lift: number) => { const p = beside(s + ds, o), t = streetAt(s); b.at = M(p.x, paving(s + ds, o) + lift, p.z, 0, Math.atan2(-t.tx, -t.tz)); };
  /** Straw, with a leaf for every so many stalks, over an oval `w` across the lane and `d` along it. */
  const strew = (s: number, off: number, n: number, w: number, d: number, leaves: number) => {
    for (let i = 0; i < n; i++) {
      const a = r() * 6.28, e = Math.sqrt(r()) * (0.5 + r() * 0.5), o = off + Math.cos(a) * e * w, ds = Math.sin(a) * e * d; flat(s, o, ds, 0.014 + r() * 0.02); b.at.multiply(M(0, 0, 0, (r() - 0.5) * 0.3, r() * 6.3, (r() - 0.5) * 0.3)); const l = 0.06 + r() * 0.11;
      if (i % leaves) b.poly([[-0.005, 0, -l], [0.005, 0, -l], [0.005, 0.004, l], [-0.005, 0.004, l]], pick(r, ["#a08a54", "#8a7443", "#b39b62"]), "plain", [0, -1, 0]); else b.poly([[0, 0, -0.05], [0.032, 0.008, 0], [0, 0.004, 0.05], [-0.032, 0.01, 0]], pick(r, ["#6a4a28", "#7a5228", "#4f5a30"]), "plain", [0, -1, 0]);
    }
  };
  /** Trodden straw, leaves and a dropped bill or two before a stall, and boards laid over the channel to reach it. All of it lies flat underfoot. */
  const litter = (s: number, side: Side) => {
    const c = runnel(s); go(s); b.shade = () => 1; b.at = new Matrix4(); { const p = beside(s, c), t = streetAt(s); b.at = M(p.x, 0.118, p.z, 0, Math.atan2(-t.tx, -t.tz)); for (let i = 0; i < 5; i++) b.bar(M((r() - 0.5) * 0.08, r() * 0.008, (i - 2) * 0.235, 0, (r() - 0.5) * 0.04, 0), [1.15, 0.035, 0.215], pick(r, ["#55432f", "#4a3a2a", "#5f4c36"]), "timber", { bev: 0.008 }); for (const x of [-0.42, 0.42]) b.bar([x, -0.03, 0], [0.09, 0.035, 1.1], "#3b2d23", "timber"); }
    b.mode = 1;
    strew(s, side * 2.75, [50, 120, 230][q], 1, 2.2, 9);
    for (let i = 0; i < 2; i++) { flat(s, side * (2.2 + r()), (r() - 0.5) * 3, 0.026); b.at.multiply(M(0, 0, 0, 0, r() * 6)); b.poly([[-0.09, 0, -0.12], [0.09, 0.006, -0.12], [0.09, 0, 0.12], [-0.09, 0.012, 0.12]], "#a8987a", "paper", [0, -1, 0]); }
    b.mode = 0;
  };
  MARKET.forEach(([s, side, trade], n) => { stand(s, side * 3.85, GROUND, (r() - 0.5) * 0.09); b.shade = (p) => 0.5 + 0.5 * smooth(0, 0.7, p.y); stall(b, st, trade, n); under(3.7, 2.2, 0, 0.15); litter(s, side); });
  for (const [s, side, load] of BARROWS) { stand(s, side * 4.02, GROUND, Math.PI / 2 + (r() - 0.5) * 0.5); b.shade = (p) => 0.55 + 0.45 * smooth(0, 0.5, p.y); barrow(b, M(), load); under(1.4, 2.0); }

  // along the walls, a fresh cluster every couple of metres, never before a door or under a visitor's nose
  const stock = (k: number, low: boolean, turn: number): [number, number] => {
    if (k === 0) { barrel(b, M(-0.35, 0, 0, 0, turn)); barrel(b, M(0.36, 0, 0.06, 0, 1)); if (!low) barrel(b, M(0.02, 0.85, 0, 0, 2)); else { basket(b, M(0.36, 0.85, 0.06), 0.24, 0.2); heap(b, "pear", M(0.36, 0.97, 0.06), 0.4, 0.4, true); } }
    else if (k === 1) { crate(b, M(-0.3, 0, 0, 0, turn * 0.4)); crate(b, M(0.42, 0, 0.05, 0, turn), 0.5); heap(b, "apple", M(0.42, 0.42, 0.05, 0, turn), 0.44, 0.44); if (!low) { crate(b, M(-0.24, 0.53, 0, 0, turn), 0.48); crate(b, M(-0.3, 0.93, -0.02, 0, -turn), 0.4); } }
    else if (k === 2) { bench(b, M(0, 0, -0.06)); tub(b, M(1.05, 0, 0), 0.6, ["#8a3a30", "#a04a38"]); return [2.2, 0.8]; }
    else if (k === 3) { butt(b, M(-0.2, 0, -0.05)); rope(b, M(0.45, 0, 0.1)); pail(b, M(0.62, 0.12, 0.2)); }
    else if (k === 4) { tub(b, M(-0.42, 0, 0), 0.95); tub(b, M(0.3, 0, 0.08, 0, 1, 0, 0.8), 0.55, ["#b59a55", "#c9b27a"]); }
    else if (k === 5 && !low) board(b, M(0, 0, 0.05, 0, turn * 0.2));
    else if (k === 6) { pots(b, M(-0.3, 0, 0)); churn(b, M(0.22, 0, 0)); churn(b, M(0.56, 0, 0.12, 0, 1, 0, 0.85)); }
    else if (k === 7) { logs(b, M(0, 0, -0.12)); basket(b, M(0.78, 0, 0.05), 0.28, 0.3); heap(b, "coal", M(0.78, 0.18, 0.05), 0.46, 0.46, true); }
    else if (k === 8) { crate(b, M(-0.35, 0, 0, 0, turn), 0.56); for (let i = 0; i < 9; i++) bottle(b, M(-0.53 + (i % 3) * 0.17, 0.46, -0.16 + Math.floor(i / 3) * 0.16), 0.22 + r() * 0.08, i, pick(r, GLASS)); crate(b, M(0.34, 0, 0.04, 0, -turn), 0.46); rope(b, M(0.34, 0.39, 0.04, 0, 0, 0, 0.85)); }
    else if (k === 9 && !low) { ladder(b, M(0.42, 0, 0.16, -0.17)); sack(b, M(-0.2, 0, 0)); pail(b, M(-0.62, 0, 0.1)); }
    else if (k === 10) { rolls(b, M(-0.2, 0, -0.06), 3); basket(b, M(0.5, 0, 0.05), 0.26, 0.26); heap(b, "onion", M(0.5, 0.16, 0.05), 0.42, 0.42, true); }
    else if (k === 11) { bell(b, M(-0.15, 0, 0, 0, turn)); rope(b, M(0.6, 0, 0.12)); }
    else if (k === 12) { crate(b, M(-0.3, 0, 0, 0, turn), 0.58); books(b, M(-0.3, 0.48, 0), 6); books(b, M(0.28, 0, 0.06), 9); books(b, M(0.55, 0, 0), 5); }
    else if (k === 13) { sack(b, M(-0.3, 0, 0, 0, 1, 0.1)); sack(b, M(0.24, 0, 0.05, 0, 3, -0.08)); sack(b, M(-0.02, 0.36, -0.04, 0, 5, 0.1, 0.9)); basket(b, M(0.72, 0, 0.1), 0.24, 0.24, true); heap(b, "egg", M(0.72, 0.14, 0.1), 0.38, 0.38, true); }
    else { basket(b, M(-0.5, 0, 0.02), 0.28, 0.26); heap(b, "cabbage", M(-0.5, 0.15, 0.02), 0.46, 0.46, true); basket(b, M(0.12, 0, 0.06), 0.27, 0.24); heap(b, "turnip", M(0.12, 0.14, 0.06), 0.44, 0.44, true); crate(b, M(0.68, 0, 0), 0.48); }
    return [1.7, 0.8];
  };
  // Low things left by the gutter wherever the road would be bare: the middle two metres stay clear for walking.
  let left = 0, last = -1; for (let s = 9; s < 82; s += 0.6) for (const side of [-last, last]) {
    const o = side * 3.12, busy = (at: number, e: number, room: number) => e === side && Math.abs(at - s) < room;
    if (PLACES.some((p) => busy(p.s, p.side, 3.2) || busy(p.s, -p.side, 2.2)) || MARKET.some(([at, e]) => busy(at, e, 2.3)) || BARROWS.some(([at, e]) => busy(at, e, 1.5))) continue;
    const k = left++ % 5; b.shade = (p) => 0.5 + 0.5 * smooth(0, 0.35, p.y); b.mode = 1; strew(s, o - side * 0.35, [16, 40, 70][q], 0.7, 1.1, k === 3 ? 1 : 4); b.mode = 0;
    stand(s, o, paving(s, o), (r() - 0.5) * 1.2);
    if (k === 0) { crate(b, M(0, 0, 0, 0, 0.3), 0.46); crate(b, M(0.5, 0, 0.1, 0, -0.5), 0.4); heap(b, "turnip", M(0.5, 0.3, 0.1, 0, -0.5), 0.34, 0.34); }
    else if (k === 1) { sack(b, M(-0.15, 0, 0, 0, 1, 0.1, 0.9)); heap(b, "coal", M(0.35, -0.02, 0.05), 0.5, 0.4, true); }
    else if (k === 2) { pail(b, M(-0.2, 0, 0)); rope(b, M(0.25, 0, 0.05)); }
    else if (k === 3) { basket(b, M(0, 0, 0), 0.24, 0.24); heap(b, "onion", M(0, 0.14, 0), 0.38, 0.38, true); }
    else { sack(b, M(0.1, 0.16, 0, 0, 0, 1.35, 0.85)); crate(b, M(-0.5, 0, 0.02, 0, 0.2), 0.42); }
    under(1.3, 0.8); last = side; s += 2.4; break;
  }
  b.shade = () => 1;
  let cats = 0; const order: number[] = [];
  for (const side of [-1, 1] as const) for (let s = -6.4; s < 86; s += 0.55) {
    if (PLACES.some((p) => p.side === side && Math.abs(p.s - s) < 5.3)) continue;
    const spot = beside(s, side * 5), near = (door: boolean) => Math.min(9, ...fronts.marks.filter((m) => m.door === door).map((m) => Math.hypot(m.x - spot.x, m.z - spot.z))); if (near(true) < 1.35) continue;
    const low = near(false) < 1.3 || PLACES.some((p) => p.side === -side && Math.abs(p.s - s) < 4.4); if (!order.length) for (let i = 0; i < 15; i++) order.splice(Math.floor(r() * (order.length + 1)), 0, i);
    stand(s, side * (4.94 + r() * 0.06), s < 0 ? 0.03 : FLAGS); b.shade = (p) => 0.45 + 0.55 * smooth(0, 0.5, p.y);
    const k = order.pop()!, [w, d] = stock(k, low, (r() - 0.5) * 0.8); under(w, d); s += 1.55 + r() * 0.5;
    if (k === 2 && cats < 2) { const c = ["#2a2522", "#8a6238"][cats], sit = cats++ === 0, m = M(0.34, 0.48, 0, 0, sit ? 0.4 : 1.3); cat(b, m, c, sit); const o = on(m, 0, 0.06, -0.14); v.setFromMatrixPosition(o); st.hang([v.x, v.y, v.z], "z", 0.16, 2, (t) => tail(c, t, m, sit)); }
    if (k === 1 && !low && r() < 0.7) lean(b, 2.0, DYES[Math.floor(r() * DYES.length)]);
  }
  b.shade = () => 1;

  // boards close the gaps beside the shops
  for (const p of PLACES) if (p.side) for (const e of [-1, 1]) { stand(p.s + e * 4.85, p.side * 5.75, 0.1); for (let i = 0; i < 9; i++) b.bar(M(-0.8 + i * 0.2, 1.25 + r() * 0.08, 0, 0, 0, (r() - 0.5) * 0.02), [0.185, 2.5, 0.035], "#4a3728", "timber", { bev: 0.008 }); for (const y of [0.5, 1.9]) b.bar([0, y, 0.04], [1.8, 0.11, 0.05], "#3b2d23", "timber"); }

  // overhead
  let n = 0; for (const k of fronts.hooks) {
    v.setFromMatrixPosition(k.at); const s = -v.z, side = Math.sign(v.x - streetAt(s).x); go(s); b.at = k.at;
    if (k.kind === "ridge") { if (n % 2 === 0) vane(b, st, n); }
    else if (!PLACES.some((p) => p.side === side && p.s - s > 4 && p.s - s < 8.5)) tradeSign(b, st, n);
    n++;
  }
  LINES.forEach(([kind, s0, s1, y0, y1], i) => { if (q === 0 && i % 3 === 2) return; const a = beside(s0, -5.3), c = beside(s1, 5.3); go(s0); b.at = new Matrix4(); if (kind === "lamps") lanternLine(b, st, [a.x, y0, a.z], [c.x, y1, c.z], [4, 5, 6][q], i); else if (kind === "flags") flagLine(b, st, [a.x, y0, a.z], [c.x, y1, c.z], [9, 12, 15][q], i); else washLine(b, st, [a.x, y0, a.z], [c.x, y1, c.z], [6, 8, 9][q], i); });
  // breath from the drains
  for (const [s, off] of [[12, -4.2], [39, 4.2], [57, -4.2], [66, 4.2]]) { stand(s, off, GROUND); st.steam([0, 0.05, 0], 1.1); }

  const still = paint(false), moving = paint(true), lodge: { body: Mesh; sway: Mesh | null; looks: (BufferGeometry | null)[]; swings: BufferGeometry[]; from: number }[] = [];
  const lay = (g: BufferGeometry, mat: MeshStandardMaterial) => { const m = new Mesh(g, mat); m.receiveShadow = true; m.renderOrder = -1; object.add(m); return m; };
  for (const [k, p] of blocks) {
    const near = p.still.y.geometry(), far = p.still.far.geometry(), swing = p.sway.geometry(), looks = [near && plainer(near, [0.035, 0.024, 0.014][q]), far && plainer(far, [0.08, 0.055, 0.035][q]), far && plainer(far, [0.2, 0.15, 0.11][q])]; if (!looks[0]) continue;
    if (swing) { swing.setAttribute("aHang", new BufferAttribute(new Float32Array(p.hang), 4)); swing.setAttribute("aSwing", new BufferAttribute(new Float32Array(p.swing), 4)); swing.boundingSphere!.radius += 0.5; }
    lodge.push({ body: lay(looks[0], still), sway: swing && lay(swing, moving), looks, swings: swing ? [plainer(swing, [0.02, 0.014, 0.008][q]), plainer(swing, [0.06, 0.045, 0.03][q]), plainer(swing, [0.12, 0.09, 0.07][q])] : [], from: k * SPAN });
  }
  blocks.clear();
  const pads = shade(shades), glows = makeGlows(halos, 0.4), steam = makeSteam(puffs, q); object.add(pads, glows, steam.object);
  const crisp = [3, 5, 7][q], dim = [11, 16, 22][q], reach = [34, 50, 90][q];
  return {
    object, lamps, update() {},
    near(s) { for (const c of lodge) { const ahead = c.from - s, seen = ahead + SPAN > -2, look = ahead < crisp ? 0 : ahead < dim ? 1 : 2, g = c.looks[look]; c.body.visible = seen && g !== null; if (g) c.body.geometry = g; if (c.sway) { c.sway.visible = seen && ahead < reach; c.sway.geometry = c.swings[look]; } } },
    dispose() { for (const c of lodge) for (const g of [...c.looks, ...c.swings]) g?.dispose(); steam.dispose(); object.remove(steam.object); sweep(object, [still, moving, pads.material as ShaderMaterial, glows.material]); pads.dispose(); },
  };
}
