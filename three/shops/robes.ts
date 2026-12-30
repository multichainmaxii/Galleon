/** Moonthread & Hem: a cotton reel for a giantess, with the moon kept on top. */
import { Color, InstancedMesh, Object3D, Path, Shape, Sphere, Vector3 } from "three";
import { GUILD_COLORS } from "@/lib/items";
import type { Building, Quality } from "../contracts";
import { PALETTE } from "../toy";
import {
  Bag, M, Spring, assemble, ball, bay, both, door, extrude, glimmers, lamp, leaf, living, lump, plank, potted, rbox, ring, seg, sign, slab, smooth, solid, turned, vine,
  type Glimmer, type Sway, type V3,
} from "./kit";

const CZ = -4.1, R = 2.45;
/** The reel tilts a little and swells in the middle. */
const tip = (p: Vector3) => { p.x -= 0.075 * Math.max(0, p.y - 0.5); p.z -= 0.02 * p.y; };
const on = (az: number, y: number, r: number, tilt = 0, roll = 0) => M(Math.sin(az) * r, y, CZ + Math.cos(az) * r, 0, az, 0).multiply(M(0, 0, 0, tilt, 0, roll));
const belly = (y: number) => R + 0.34 * Math.sin(Math.PI * Math.min(1, Math.max(0, (y - 0.8) / 5)));

export function makeRobes(q: Quality): Building {
  const time = { value: 0 }, b = new Bag(q), glow = new Bag(q), lights: Glimmer[] = [];
  const honey = new Color("#e2954a"), pale = new Color("#ffc67c"), bark = new Color("#a35a38");
  const grain = (p: Vector3, c: Color) => { c.copy(honey).lerp(pale, 0.5 + 0.5 * Math.sin(Math.hypot(p.x, p.z - CZ) * 9 + Math.sin(p.x * 2) * 1.4)); };

  // The reel: two fat wooden ends.
  b.add(turned(q, [[0, 0], [2.95, 0], [3.2, 0.1], [3.28, 0.32], [3.2, 0.52], [2.9, 0.64], [2.6, 0.82], [2.3, 0.95]], 14, 40), honey, M(0, 0, CZ), { tint: grain });
  b.add(turned(q, [[2.2, 5.45], [2.6, 5.62], [3.0, 5.82], [3.3, 5.98], [3.4, 6.2], [3.3, 6.42], [3.05, 6.52], [1.2, 6.55], [0.9, 6.45], [0, 6.45]], 18, 40), honey, M(0, 0, CZ), { tint: grain });
  b.add(turned(q, [[3.42, 6.1], [3.48, 6.2], [3.42, 6.3]], 3, 40), PALETTE.gold, M(0, 0, CZ), { shine: 1 });

  // Teal thread, wound by hand: every turn has its own thickness and shade.
  const turns = q === 0 ? 13 : 21, line: [number, number][] = [], low = 0.85, high = 5.6;
  for (let i = 0; i < turns; i++) for (const [f, bump] of [[0, 0], [0.2, 0.09], [0.5, 0.14], [0.8, 0.09]]) {
    const y = low + ((i + f) / turns) * (high - low);
    line.push([belly(y) + bump * (1 + 0.3 * Math.sin(i * 2.3)), y]);
  }
  line.push([belly(high), high]);
  const teal = new Color("#0cc494"), aqua = new Color("#4cf2be"), deep = new Color("#0f9f94");
  b.add(turned(q, line, 0, 40, false), teal, M(0, 0, CZ), {
    shine: 0.3, tint: (p, c) => { const f = ((p.y - low) / (high - low)) * turns, k = Math.floor(f + 0.01); c.copy(teal).lerp(k % 3 === 0 ? aqua : deep, k % 3 === 2 ? 0.05 : 0.42).multiplyScalar(0.62 + 0.45 * Math.sin(Math.PI * (f - Math.floor(f)))); },
  });
  // Stray turns that cross the others.
  for (const [y0, y1, a0, span, color] of [[1.6, 3.4, 1.2, 2.6, "#5ff0de"], [4.9, 3.6, -1.25, -2.2, "#2fd0d6"], [2.4, 5.1, 2.2, 2.4, "#1a86b8"]] as const) {
    const pts: V3[] = [];
    for (let i = 0; i <= 8; i++) { const u = i / 8, y = y0 + (y1 - y0) * u, a = a0 + span * u, r = belly(y) + 0.13; pts.push([Math.sin(a) * r, y, CZ + Math.cos(a) * r]); }
    b.add(vine(q, pts, () => 0.11, 22, 6), color, undefined, { shine: 0.3 });
  }

  // Front door, with a moon-bright peephole.
  both(b, glow, M(0.72, 0.42, CZ + 2.64), () => door(b, glow, { kind: "arch", w: 1.45, h: 2.05, color: "#e2476f", trim: "#fff0d2", depth: 0.72 }));
  slab(b, 2.9, 0.2, 1.7, M(0.8, 0, -0.75, 0, 0.1, 0), "#9382c4");
  // The second step is a coat button.
  b.in(M(0.75, 0.2, -0.95), () => {
    b.add(turned(q, [[0, 0], [0.95, 0], [1.02, 0.08], [0.98, 0.18], [0.84, 0.2], [0.78, 0.15], [0, 0.15]], 12, 26, false), "#ffc53d", M(0, 0, 0, 0, 0, 0, 1, 1, 0.72), { shine: 0.5 });
  });

  // The fitting-room window: a robe, a hat on a stand, folded cloth.
  both(b, glow, on(-0.62, 0.95, 2.52), () => {
    bay(b, glow, { kind: "arch", w: 2.05, h: 1.75, frame: 0.19, depth: 0.82, back: 0.46, color: "#fff0d2", hot: "#fff0b0", warm: "#ff9438" });
    // Robe on a turned form.
    b.in(M(-0.48, 0.02, 0.58, 0, 0.2, 0, 1.05), () => {
      b.add(turned(q, [[0.33, 0.12], [0.31, 0.2], [0.2, 0.6], [0.17, 0.82], [0.2, 0.98], [0.14, 1.08], [0.05, 1.12]], 12, 14), "#8a3fd0", undefined, { tint: (p, c) => { c.lerp(PINK, smooth(1.4, 1.05, p.y) * 0.4); } });
      for (const s of [-1, 1]) b.add(vine(q, [[s * 0.15, 1.0, 0], [s * 0.3, 0.8, 0.04], [s * 0.33, 0.52, 0.1]], (u) => 0.07 + u * 0.05, 5, 7), "#7a35c0");
      b.add(ring(q, 0.17, 0.045, 14), PALETTE.gold, M(0, 0.62, 0, Math.PI / 2), { shine: 1 });
      b.add(ball(q, 0.075, 8), "#e2954a", M(0, 1.2, 0)); b.add(turned(q, [[0.2, 0], [0.18, 0.05], [0.04, 0.08], [0.04, 0.2]], 5, 10), "#7a4732");
    });
    // A slouching hat.
    b.in(M(0.3, 0.0, 0.6), () => {
      b.add(turned(q, [[0.19, 0], [0.16, 0.05], [0.04, 0.1], [0.045, 0.55]], 6, 10), "#7a4732");
      b.add(turned(q, [[0.36, 0.56], [0.38, 0.6], [0.2, 0.65], [0.17, 0.8]], 7, 16), "#ff9340");
      b.add(vine(q, [[0, 0.68, 0], [0.01, 0.92, 0], [0.1, 1.1, 0], [0.24, 1.08, 0.03]], (u) => 0.18 * (1 - u) + 0.02, 8, 10), "#ff9340");
      b.add(ring(q, 0.18, 0.04, 14), "#2a7f8c", M(0, 0.7, 0, Math.PI / 2));
    });
    ["#ff7a9c", "#ffd166", "#43c6c0"].forEach((c, i) => b.add(rbox(q, 0.46 - i * 0.04, 0.14, 0.36, 0.06), c, M(0.74, 0.1 + i * 0.145, 0.62, 0, i * 0.2 - 0.2, 0)));
  });

  // Striped awning, laid over both like a skirt.
  const stripes = 13, a0 = -1.24, a1 = 0.76, cloth = q === 0 ? 1 : 2;
  const wave: Sway = (p, o) => { const d = smooth(3.2, 4.0, Math.hypot(p.x, p.z - CZ)); o.set(0, d * 0.05, d * 0.03, p.x * 1.6); };
  for (let i = 0; i < stripes; i++) {
    const w = (a1 - a0) / stripes, az = a0 + (i + 0.5) * w;
    const half = Math.tan(w / 2) * 1.02;
    b.add(leaf(q, 1.36, (v) => (2.5 + 1.28 * v) * half * (v > 0.9 ? Math.sqrt(Math.max(0, 1 - ((v - 0.9) / 0.1) ** 2)) : 1), { thick: 0.055, rows: 9, around: 4 + cloth }), i % 2 ? "#fff3dc" : "#ff5f86", on(az, 3.72, 2.6, 2.08), { sway: wave });
    b.add(ball(q, 0.075, 6), PALETTE.gold, on(az, 3.05, 3.76), { shine: 1, sway: wave });
  }
  b.add(vine(q, Array.from({ length: 9 }, (_, i): V3 => { const a = a0 - 0.03 + (i / 8) * (a1 - a0 + 0.06); return [Math.sin(a) * 2.72, 3.76, CZ + Math.cos(a) * 2.72]; }), () => 0.085, 20, 6), PALETTE.gold, undefined, { shine: 1 });

  // Four guild banners, one shop, no favourites.
  Object.values(GUILD_COLORS).forEach(([main, trim], i) => {
    const az = [-0.94, -0.62, 0.62, 0.94][i], len = [1.75, 1.9, 1.95, 1.75][i], y = 6.0, r = 3.56;
    const flap: Sway = (p, o) => { const k = smooth(y, y - len, p.y); o.set(Math.sin(az) * k * 0.13, 0, Math.cos(az) * k * 0.13, p.y * 2.6 + i * 1.9); };
    const flag = (w: number, h: number, dip: number) => { const s = new Shape(); s.moveTo(-w, 0); for (let n = 1; n <= 7; n++) s.lineTo(-w, (-h * n) / 7); s.lineTo(0, -h + dip); for (let n = 7; n >= 0; n--) s.lineTo(w, (-h * n) / 7); return s; };
    b.in(on(az, y, r), () => {
      b.add(vine(q, [[-0.46, 0.02, 0], [0, 0, 0], [0.46, 0.02, 0]], () => 0.05, 4, 6), PALETTE.gold, undefined, { shine: 1 });
      for (const x of [-0.48, 0.48]) b.add(ball(q, 0.085, 7), PALETTE.gold, M(x, 0.02, 0), { shine: 1 });
      b.add(extrude(q, flag(0.37, len, 0.28), 0.06, 0.02, 3), trim, M(0, 0, -0.02), { sway: flap });
      b.add(extrude(q, flag(0.27, len - 0.17, 0.25), 0.05, 0.015, 3), main, M(0, 0, 0.045), { sway: flap });
      // A plain stitched badge: disc, ring or lozenge.
      b.add(i % 2 ? ring(q, 0.12, 0.045, 14) : ball(q, 0.14, 8), trim, M(0, -len * 0.45, 0.11, 0, 0, 0, 1, 1, 0.4), { sway: flap });
      b.add(ball(q, 0.06, 6), trim, M(0, -len * 0.45 - 0.3, 0.11, 0, 0, 0, 1, 1, 0.5), { sway: flap });
    });
  });

  // The needle, threaded, planted and flying the shop flag.
  const eye = new Shape(); eye.absellipse(0, 0, 0.27, 0.62, 0, Math.PI * 2, false);
  const slot = new Path(); slot.absellipse(0, 0.02, 0.12, 0.42, 0, Math.PI * 2, true); eye.holes.push(slot);
  b.in(M(3.35, 0, -2.6, 0.03, 0.15, -0.04), () => {
    b.add(vine(q, [[0, 0, 0], [0, 2.5, 0], [0, 5.5, 0], [0, 8.1, 0]], (u) => 0.05 + 0.13 * smooth(0, 0.35, u), 10, 9), "#cfd6f5", undefined, { shine: 1 });
    b.add(extrude(q, eye, 0.24, 0.07, 12), "#cfd6f5", M(0, 8.55, -0.12), { shine: 1 });
    const fly: Sway = (p, o) => { const k = Math.max(0, p.x - 3.75); o.set(0, k * 0.06, k * 0.2, -p.x * 2.4); };
    const pennant = new Shape(); pennant.moveTo(0, 0); for (let n = 1; n <= 6; n++) pennant.lineTo(n * 0.26, -n * 0.035); pennant.lineTo(1.25, -0.48); for (let n = 6; n >= 0; n--) pennant.lineTo(n * 0.26, -0.98 + n * 0.035);
    b.add(extrude(q, pennant, 0.07, 0.025, 3), "#ffc53d", M(0.12, 7.8, -0.03), { sway: fly });
    b.add(ball(q, 0.2, 10), "#6a3fc4", M(0.55, 7.33, 0.06, 0, 0, 0, 1, 1, 0.3), { sway: fly });
    b.add(lump(q, 0.6, 0.06, 2), "#e2476f", M(0, 0.32, 0, 0, 0, 0, 1.1, 0.72, 1.1));
    b.add(turned(q, [[0.3, 0.72], [0.12, 0.8], [0, 0.78]], 4, 9), "#2fb56a");
    for (let i = 0; i < 5; i++) { const a = i * 1.5 - 1; b.add(vine(q, [[Math.sin(a) * 0.3, 0.6, Math.cos(a) * 0.3], [Math.sin(a) * 0.75, 1.0, Math.cos(a) * 0.75]], () => 0.018, 2, 4), "#dfe4ff", undefined, { shine: 1 }); b.add(ball(q, 0.085, 7), ["#ffd166", "#6ad8d0", "#fff0d2"][i % 3], M(Math.sin(a) * 0.76, 1.02, Math.cos(a) * 0.76), { shine: 0.6 }); }
  });
  // Thread swoops from the reel up through the eye and trails away.
  const slack: Sway = (p, o) => { const k = Math.sin(Math.PI * smooth(2, 5.2, p.x)); o.set(0, k * 0.1, k * 0.05, p.x); };
  b.add(vine(q, [[2.55, 5.2, CZ + 0.4], [3.3, 4.7, CZ + 1.1], [4.1, 5.8, -2.9], [4.0, 7.6, -2.9], [3.69, 8.58, -2.34], [3.4, 8.2, -1.8], [3.3, 7.4, -1.7], [3.5, 6.75, -1.65]], () => 0.06, 30, 6), "#5ff0de", undefined, { sway: slack, shine: 0.3 });

  // Weathervane mast at the back, for the scissors.
  const mast: V3 = [-1.7, 8.6, CZ + 0.2];
  b.add(vine(q, [[-1.5, 6.4, mast[2]], [-1.45, 7.4, mast[2]], [-1.7, 8.6, mast[2]]], (u) => 0.12 - u * 0.05, 8, 7), PALETTE.brass, undefined, { shine: 1 });
  b.add(ball(q, 0.2, 9), PALETTE.gold, M(-1.45, 7.3, mast[2]), { shine: 1 });

  // Planting and lamps.
  potted(b, M(-3.35, 0, -1.0, 0, 0, 0, 1.1), { pot: "#ff9340", leaf: "#00a85a", bloom: "#c79cff", seed: 4, kind: "bells" });
  potted(b, M(2.45, 0, -0.75, 0, 0, 0, 0.9), { pot: "#6a3fc4", leaf: "#00a04a", bloom: "#ff6fae", seed: 9 });
  lamp(b, glow, M(1.95, 2.1, -0.95));
  b.add(vine(q, [[1.75, 2.95, CZ + 2.1], [1.98, 2.95, -1.2], [1.96, 2.62, -0.95]], () => 0.045, 6, 5), PALETTE.gold, undefined, { shine: 1 });
  lights.push({ kind: "halo", at: [1.85, 2.3, -0.7], size: 1.3, color: "#ffb14a", strength: 0.85 });
  lights.push({ kind: "halo", at: [-1.75, 1.8, -0.6], size: 2.4, color: "#ff9a3c", strength: 0.5 });
  lights.push({ kind: "halo", at: [0.7, 8.2, CZ + 0.9], size: 4.0, color: "#ffd98a", strength: 0.42 });

  // The moon, asleep on its back, with a padded seat in the crook.
  const wood = living(time);
  const moonBag = new Bag(q), moonGlow = new Color("#fff0ad"), shade = new Color("#ffb95e"), MR = 1.7;
  const crescent = new Shape(), n = 26, open = 0.75, off = 0.55;
  const a = Math.PI / 2 - open, end = [Math.cos(a) * MR, Math.sin(a) * MR];
  const inner = Math.atan2(end[1] - off, end[0]);
  for (let i = 0; i <= n; i++) { const t = a - (i / n) * (Math.PI * 2 - open * 2), x = Math.cos(t) * MR, y = Math.sin(t) * MR; if (i) crescent.lineTo(x, y); else crescent.moveTo(x, y); }
  const span = Math.PI + inner * 2, k = end[0] / Math.cos(inner);
  for (let i = 1; i < n; i++) { const t = Math.PI - inner + (i / n) * span; crescent.lineTo(Math.cos(t) * k, off + Math.sin(t) * k); }
  moonBag.add(extrude(q, crescent, 0.95, 0.17, 8), "#fff", M(0, 0, -0.47), { tint: (p, c) => { c.copy(shade).lerp(moonGlow, smooth(-1.6, 1.2, p.y + p.x * 0.4)); } });
  for (const [x, y, s] of [[-1.3, -0.25, 0.14], [-0.85, -1.0, 0.17], [1.05, -0.8, 0.2], [0.15, -1.32, 0.11]]) moonBag.add(ring(q, s, 0.045, 14), "#ffc874", M(x, y, 0.47, 0, 0, 0, 1, 1, 0.6));
  moonBag.add(lump(q, 0.55, 0.05, 1), "#e2476f", M(0, -0.62, 0.05, 0, 0, 0, 1.5, 0.45, 1.05));
  moonBag.add(lump(q, 0.36, 0.05, 2), "#43c6c0", M(-0.72, -0.35, 0, 0, 0, -0.9, 1, 0.5, 1)); moonBag.add(lump(q, 0.3, 0.05, 3), "#8a4fd8", M(0.66, -0.42, 0.05, 0, 0, 0.8, 1, 0.55, 1));
  const moonMat = living(time, { glow: "#ffb347", glowPower: 0.3, rough: 0.6 });
  // A star lantern on the upper horn.
  const star = new Shape();
  for (let i = 0; i < 10; i++) { const t = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.15 : 0.32; if (i) star.lineTo(Math.cos(t) * r, Math.sin(t) * r); else star.moveTo(Math.cos(t) * r, Math.sin(t) * r); }
  moonBag.add(vine(q, [[1.12, 1.2, 0], [0.85, 1.0, 0], [0.6, 0.55, 0]], () => 0.022, 3, 4), "#ffe9b0");
  moonBag.add(extrude(q, star, 0.2, 0.07, 3), "#fff3a8", M(0.48, 0.3, -0.1, 0, 0, -0.4));
  const moon = solid(moonBag.build(), moonMat), seat = new Vector3(1.15, 6.5, CZ + 0.55);
  tip(seat);

  // Shears big enough to cut the evening short.
  const blade = new Bag(q), edge = new Shape();
  edge.moveTo(-0.15, -0.2); edge.lineTo(0.17, -0.15); edge.quadraticCurveTo(0.28, 0.9, 0.02, 2.05); edge.quadraticCurveTo(-0.13, 1.1, -0.15, -0.2);
  blade.add(extrude(q, edge, 0.12, 0.035, 8), "#ffd98a", M(0, 0, 0.0), { shine: 1 });
  blade.add(vine(q, [[0, 0, 0.06], [-0.1, -0.35, 0.06], [-0.32, -0.62, 0.06]], () => 0.12, 6, 8), PALETTE.gold, undefined, { shine: 1 });
  blade.add(ring(q, 0.42, 0.115, 22), "#f0a02c", M(-0.55, -1.02, 0.06, 0, 0, 0.35, 0.9, 1.15, 1), { shine: 1 });
  blade.add(ball(q, 0.13, 8), "#c86a2c", M(0, 0, 0.12, 0, 0, 0, 1, 1, 0.6), { shine: 1 });
  const shears = new InstancedMesh(blade.build(), wood, 2);
  shears.castShadow = true;
  const o = new Object3D();
  const snip = (gap: number) => {
    o.rotation.set(0, 0, -gap); o.updateMatrix(); shears.setMatrixAt(0, o.matrix);
    o.rotation.set(0, Math.PI, -gap); o.updateMatrix(); shears.setMatrixAt(1, o.matrix);
    shears.instanceMatrix.needsUpdate = true;
  };
  snip(0.35);
  shears.boundingSphere = new Sphere(new Vector3(0, 0.3, 0), 2.6);
  const perch = new Vector3(-1.7, 8.7, mast[2]); tip(perch);
  shears.position.copy(perch);

  const board = sign(q, wood, {
    lines: ["MOONTHREAD", "& HEM"], w: 2.7, h: 1.18, y: -0.72, board: plank(2.95, 1.36, -0.72, 0.03, 1), color: "#4a2a9a", ink: "#ffd34f", face: "#fff0a6", shade: "#22103f",
    extra(x) {
      for (const px of [-0.95, 0.95]) x.add(vine(q, [[px, 0.12, 0], [px, -0.05, 0.1], [px, -0.22, 0]], () => 0.045, 5, 5), "#5ff0de");
      // Running stitches round the edge.
      for (let i = 0; i < 18; i++) { const t = (i / 18) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); x.add(vine(q, [[-0.07, 0, 0], [0, 0.0, 0.03], [0.07, 0, 0]], () => 0.022, 2, 4), "#5ff0de", M(Math.sign(c) * Math.abs(c) ** 0.42 * 1.39, -0.72 + Math.sign(s) * Math.abs(s) ** 0.42 * 0.6, 0.1, 0, 0, Math.atan2(c * 0.45, -s))); }
    },
  });
  const hang = new Vector3(0.02, 5.55, CZ + 3.28); tip(hang);
  board.group.position.copy(hang);
  board.group.rotation.set(0, -0.08, 0.03);

  const cut = new Spring(0, 220, 14);
  let next = 2;
  return assemble({
    q, time, body: solid(b.build({ warp: tip, ground: true }), wood), glow: glow.build({ warp: tip }), sign: board,
    glimmer: glimmers(time, lights, new Sphere(new Vector3(0, 5, CZ), 9)), focus: { y: 4.3, distance: 15 }, movers: [moon, shears],
    tick: (dt, t, lit) => {
      const rock = 0.36 + Math.sin(t * 0.75) * 0.055 + lit * 0.05 * Math.sin(t * 3);
      // Rolls on its curved back, never slides.
      moon.position.set(seat.x - (rock - 0.36) * MR, seat.y + MR - 0.02, seat.z);
      moon.rotation.set(0, -0.12, rock);
      if (t > next) { cut.kick(9); next = t + 3.4 + (Math.sin(t) + 1) * 1.6; }
      snip(0.36 - Math.min(0.36, Math.max(-0.1, cut.step(dt))) + 0.02 * Math.sin(t * 1.3));
      shears.rotation.set(0, Math.sin(t * 0.33) * 0.55 + Math.sin(t * 0.9) * 0.12, 0.5);
    },
    disposers: [() => { moon.geometry.dispose(); moonMat.dispose(); shears.geometry.dispose(); shears.dispose(); wood.dispose(); }],
  });
}
const PINK = new Color("#ff7fc4");
