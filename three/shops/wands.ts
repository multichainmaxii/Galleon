/** Thistle & Spark: a tall turner's workshop in black oak, with a bowed window of wands and a great wheel still turning. */
import type { Vector3 } from "three";
import type { Building, Quality } from "../contracts";
import { barge, chimney, fascia, flank, framed, jetty, thistle } from "./frames";
import { ball, block, BOG, BRASS, IRON, LEAD, M, OAK, raise, Raw, rod, sawn, skin, smooth, SOOT, STONE, timber, turned, wall, Works, type V3 } from "./kit";
import { bootScraper, bracket, candle, casement, chain, gutter, ironArm, lantern, moss, pegs, plankDoor, quoins, slates, step } from "./parts";

const F = -1.35, BLACK = "#241c18", NAME = "THISTLE & SPARK";
/** Two hundred years of settling: a lean, a dropped corner and a tired ridge. */
const settle = (p: Vector3) => {
  const y = p.y, x = p.x; p.x += 0.022 * y + 0.05 * Math.sin(y * 0.55); p.z += 0.03 * Math.sin(y * 0.42 + 1) - 0.025;
  p.y -= smooth(2.5, 4, y) * (0.045 * Math.sin((x + 3) * 0.5) + (x > 0 ? x * 0.022 : 0)) + smooth(8, 12.4, y) * 0.24 * Math.sin((Math.min(0, Math.max(-7.2, p.z)) / -7.2) * Math.PI);
};
const WOODS = ["#5a3a22", "#2a1c15", "#7a5a38", "#3d2417", "#8b7350", "#4a2a1e"];
function wand(w: Works, m: ReturnType<typeof M>, len: number, i: number) {
  const k = len, knob = 0.010 + (i % 3) * 0.002;
  w.put(turned([[0, 0], [knob * 1.3, 0.01 * k], [knob * 1.5, 0.05 * k], [knob, 0.09 * k], [knob * 1.35, 0.16 * k], [knob * 1.25, 0.24 * k], [knob * 0.8, 0.27 * k], [0.009, 0.3 * k], [0.007, 0.7 * k], [0.003, k]], w.q === 2 ? 7 : 5), WOODS[i % 6], "glaze", m, { ghost: true, inside: true });
}
const BOXES = ["#4a2f28", "#3b3c30", "#4b3b2a", "#363b40", "#5e4c32", "#3a3030", "#544a3d"];
function boxes(w: Works, x: number, y: number, z: number, wide: number, high: number, cols: number, rows: number) {
  const bw = wide / cols, bh = high / rows; for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) if (w.r() > 0.06) { const out = w.r() < 0.12 ? 0.05 : w.r() * 0.02; w.put(w.q === 2 ? block(bw * 0.93, bh * 0.86, 0.3, 0.005) : timber([x, y, z], [x, y + 0.01, z], 0.01, 0.01), BOXES[Math.floor(w.r() * 7)], "paper", M(x + (i + 0.5 - cols / 2) * bw, y + (j + 0.45) * bh, z + out, 0, 0, (w.r() - 0.5) * 0.03), { inside: true, vary: 0.5, ghost: j % 3 > 0 }); if (w.q === 2 && w.r() < 0.75) w.put(block(bw * 0.5, bh * 0.4, 0.004, 0.001), "#8a7a58", "paper", M(x + (i + 0.5 - cols / 2) * bw, y + (j + 0.45) * bh, z + out + 0.152), { inside: true, ghost: true }); }
}

export function makeWands(q: Quality): Building {
  const w = new Works(q, 11), fine = q > 0;
  /* ---------- ground floor: black shopfront between stone piers ---------- */
  const BX = -1.32, BW = 2.6, DX = 1.36, foot = 0.76, head = 2.62;
  w.in(M(0.2, 0, F), () => {
    w.put(wall(6.4, 3.75, [{ x: BX - 0.2, y: foot, w: BW, h: head - foot }, { x: DX - 0.2, y: 0.36, w: 1.3, h: 2.36 }], { deep: 0.3, rough: 0.012 }), BLACK, "timber", undefined, { vary: 0 });
    quoins(w, -3.2, 0.02, 0, 3.7, 1, SOOT); quoins(w, 3.2, 0.02, 0, 3.7, -1, SOOT);
    for (let x = -3.0; x < 3.1; x += 0.62) if (Math.abs(x - DX + 0.2) > 0.95 && (x < BX - 0.2 - BW / 2 || x > BX - 0.2 + BW / 2)) w.put(block(0.58, 0.4, 0.22, 0.025), STONE, "rock", M(x, 0.2, 0.03), { vary: 0.3 });
    for (const x of [0.36, 2.02]) { w.beam([x, 0.38, 0.05], [x, 3.0, 0.05], 0.2, 0.2, BOG); w.put(block(0.28, 0.42, 0.28, 0.02), SOOT, "rock", M(x, 0.2, 0.05)); w.beam([x - 0.13, 2.86, 0.07], [x + 0.13, 2.86, 0.07], 0.07, 0.28, BOG, { parts: 1 }); if (fine) for (const e of [-0.045, 0, 0.045]) w.beam([x + e, 0.7, 0.155], [x + e, 2.7, 0.155], 0.018, 0.02, OAK, { parts: 1, ghost: true }); }
    // panelling between the door and the pier
    if (fine) for (const y of [0.45, 1.35, 2.2]) w.put(block(0.5, 0.72, 0.05, 0.02), "#2c221c", "timber", M(2.5, y + 0.36, 0.03));
  });
  /* the bowed window */
  const N = q === 0 ? 5 : 7, R = 1.85, half = Math.asin(BW / 2 / R), arc = (u: number, out = 0): V3 => { const a = (u * 2 - 1) * half, r = R + out; return [BX + Math.sin(a) * r, 0, F + Math.cos(a) * r - Math.cos(half) * R]; };
  for (let i = 0; i < N; i++) {
    const a = arc(i / N), b = arc((i + 1) / N), mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2, yaw = Math.atan2(b[0] - a[0], b[2] - a[2]) - Math.PI / 2, L = Math.hypot(b[0] - a[0], b[2] - a[2]);
    w.in(M(mx, 0, mz, 0, yaw, 0), () => {
      const E = L / 2 + 0.012; w.put(block(L + 0.02, foot - 0.12, 0.07, 0.004), BLACK, "timber", M(0, foot / 2 + 0.05, -0.03)); w.put(block(L * 0.78, foot * 0.56, 0.05, 0.022), "#30251f", "timber", M(0, foot * 0.55, 0.02)); w.put(block(L + 0.06, 0.16, 0.14, 0.02), SOOT, "rock", M(0, 0.08, 0.0));
      for (const [y, h, d, z] of [[foot, 0.1, 0.24, 0.04], [foot - 0.075, 0.05, 0.16, 0.03], [2.12, 0.055, 0.1, 0], [head, 0.11, 0.17, 0.02], [head + 0.09, 0.05, 0.27, 0.05]]) w.beam([-E, y, z], [E, y, z], h, d, y === foot ? OAK : BOG, { parts: 1, wob: 0 });
      const low = foot + 0.05, mid = 2.095, top = head - 0.055; w.pane({ at: M(0, (low + mid) / 2, 0.0), w: L - 0.05, h: mid - low, mode: 0, cell: [(L - 0.05) / 2, 0.24], seed: i * 3.7 + 1 }); w.pane({ at: M(0, (2.15 + top) / 2, 0.0), w: L - 0.05, h: top - 2.15, mode: 0, cell: [0.1, 0.13], diamond: true, seed: i * 2.1 + 9 });
      if (fine) w.beam([0, low, 0.002], [0, mid, 0.002], 0.024, 0.045, BOG, { parts: 1, wob: 0 });
    });
  }
  for (let i = 0; i <= N; i++) { const p = arc(i / N, 0.012); w.beam([p[0], foot, p[2]], [p[0], head, p[2]], 0.062, 0.095, BOG, { parts: 2, wob: 0.004 }); if (fine) for (const y of [foot + 0.12, 2.0, 2.26]) w.put(turned([[0.036, 0], [0.056, 0.018], [0.036, 0.04]], 7), OAK, "timber", M(p[0], y, p[2] + 0.012), { ghost: true }); }
  w.put(skin((u, v) => { const p = arc(u, 0.16), k = v; return [p[0] * (1 - k * 0.06) + BX * k * 0.06, head + 0.11 + 0.2 * Math.sin((k * Math.PI) / 2), p[2] + (F + 0.02 - p[2]) * k]; }, N, 4), "#4a4f55", "iron"); if (fine) for (let i = 0; i <= N; i++) { const p = arc(i / N, 0.17); w.put(rod([[p[0], head + 0.13, p[2]], [p[0] * 0.98 + BX * 0.02, head + 0.27, p[2] * 0.6 + F * 0.4], [p[0] * 0.94 + BX * 0.06, head + 0.33, F + 0.03]], 0.016, 4, 4), LEAD, "iron", undefined, { ghost: true }); }
  /* what the window holds */
  const inn = { inside: true } as const, back = F - 0.95;
  w.put(skin((u, v) => { const p = arc(u, -0.05); return [p[0], foot + 0.04, p[2] + (back - p[2]) * (1 - v)]; }, 6, 4), "#3a281d", "timber", undefined, inn);
  w.put(block(BW + 0.1, 2.3, 0.05, 0.002), "#2a1d16", "timber", M(BX, 1.85, back - 0.02), inn); for (const s of [-1, 1]) w.put(block(0.05, 2.3, 1.0, 0.002), "#33241a", "timber", M(BX + s * (BW / 2 + 0.02), 1.85, F - 0.48), inn); w.put(block(BW, 0.05, 1.5, 0.002), "#241a14", "timber", M(BX, head + 0.02, F - 0.3), inn);
  if (q === 2) { for (let k = 0; k < 4; k++) { boxes(w, BX, 1.02 + k * 0.42, back + 0.16, BW - 0.16, 0.36, 20, 5); w.beam([BX - BW / 2, 0.98 + k * 0.42, back + 0.17], [BX + BW / 2, 0.98 + k * 0.42, back + 0.17], 0.035, 0.36, OAK, { ...inn, parts: 1 }); } for (const x of [-0.5, 0.48]) w.beam([BX + x, 0.85, back + 0.33], [BX + x, 2.8, back + 0.33], 0.05, 0.05, OAK, inn); }
  else { const r = new Raw(); for (let k = 0; k < 4; k++) for (let i = 0; i < 16; i++) for (let j = 0; j < 5; j++) { const x = BX - 1.22 + i * 0.152, y = 1.02 + k * 0.45 + j * 0.077, d = back + 0.3 + w.r() * 0.03; r.face([x, y, d], [x + 0.14, y, d], [x + 0.14, y + 0.066, d], [x, y + 0.066, d], [0, 0, 1], 0.35 + w.r() * 1.1); } w.put(r.geo(), "#5f4a35", "paper", undefined, { ...inn, ghost: true }); }
  for (let k = 0; k < 3; k++) { // stepped racks under worn velvet
    const y = foot + 0.06 + k * 0.25, z = F + 0.33 - k * 0.3, L = 1.75 - k * 0.12 + (k === 0 ? 0.0 : 0.3); w.put(block(L, 0.25, 0.3, 0.02), k % 2 ? "#33201d" : "#3b2622", "cloth", M(BX, y + 0.1, z), { inside: true, vary: 0.1 }); w.beam([BX - L / 2, y + 0.24, z + 0.13], [BX + L / 2, y + 0.24, z + 0.13], 0.022, 0.03, BRASS, { ...inn, mat: "brass", parts: 1, ghost: true });
    const n = Math.round(L / (fine ? 0.15 : 0.26)); for (let i = 0; i < n; i++) wand(w, M(BX + ((i + 0.5) / n - 0.5) * L + (w.r() - 0.5) * 0.03, y + 0.23, z + 0.05, -0.32 - w.r() * 0.1, 0, (w.r() - 0.5) * 0.24), 0.36 + w.r() * 0.13, Math.floor(w.r() * 60));
  }
  if (fine) for (const [x, z, n, a] of [[-2.42, F + 0.02, 7, 0.3], [-0.24, F + 0.06, 6, -0.25], [-2.3, F - 0.3, 11, 0.1], [-0.36, F - 0.35, 10, -0.1]]) for (let i = 0; i < n; i++) w.put(block(0.1, 0.065, 0.36, 0.006), BOXES[(i * 3 + n) % 7], "paper", M(x + (w.r() - 0.5) * 0.03, foot + 0.09 + i * 0.069, z, 0, a + (w.r() - 0.5) * 0.35, 0), { inside: true, vary: 0.4 });
  // a brass lamp over the display
  w.in(M(BX, 2.28, F + 0.1), () => { w.put(rod([[0, 0.38, 0], [0, 0.2, 0]], 0.008, 1, 4), BRASS, "brass", undefined, inn); w.put(turned([[0.2, 0.0], [0.185, 0.025], [0.09, 0.12], [0.03, 0.16], [0.03, 0.2], [0, 0.21]], 16), "#6d5a38", "brass", undefined, { inside: true, ghost: true }); w.put(turned([[0, -0.16], [0.07, -0.14], [0.09, -0.1], [0.05, -0.06], [0.03, -0.04]], 12), BRASS, "brass", undefined, { inside: true, ghost: true }); w.put(turned([[0, -0.04], [0.032, -0.03], [0.04, 0.02], [0.026, 0.09], [0, 0.1]], 8), "#ffffff", "glaze", undefined, { glow: [8, 4, 1.35], ghost: true, vary: 0 }); });
  w.light([BX, 2.14, F + 0.14], "#ffcb94", 7.4, 3.4); w.light([BX - 0.85, 1.8, F + 0.12], "#ffc58a", 1.7, 2.2); w.light([BX + 0.85, 1.8, F + 0.12], "#ffc58a", 1.7, 2.2); w.torch([BX, 1.2, F + 1.15], 3.6);
  candle(w, [BX - 0.85, 1.6, F - 0.26], 0.14); candle(w, [BX + 0.88, 1.6, F - 0.26], 0.1);

  /* door, steps, lantern */
  plankDoor(w, M(DX, 0.38, F - 0.03), { w: 0.98, h: 2.12, color: "#3a2a20", hinge: 1, light: true });
  step(w, M(DX, 0, F + 0.62), 1.95, 0.21, 0.62, "#67625a"); step(w, M(DX - 0.03, 0.18, F + 0.36), 1.6, 0.18, 0.5, "#5f5b54"); bootScraper(w, DX + 1.12, 0, F + 0.6);
  ironArm(w, M(2.62, 2.75, F + 0.1), 0.46, { rise: 0.3 }); lantern(w, [2.62, 2.72, F + 0.5], { size: 1.05, power: 11 });
  /* name board */
  w.in(M(0.2, 3.38, F + 0.34, 0.09), () => fascia(w, 5.7, 0.56, "#17130f")); for (const x of [-2.85, 3.25]) bracket(w, [x, 3.74, F + 0.02], 0.42, 0.72, 0.17, BOG);
  w.light([0.2, 3.75, F + 0.85], "#ffcb94", 0.8, 3.2);

  /* ---------- first floor ---------- */
  const J1 = F + 0.42; w.in(M(0.2, 3.8, J1), () => { jetty(w, 6.6, 0.44, { carved: true }); w.in(M(0, 0.2, 0), () => framed(w, 6.6, 2.45, [{ x: -0.15, y: 0.55, w: 2.9, h: 1.45 }], { posts: [-3.2, -1.72, 1.42, 3.2], studs: 13, mid: 1.28, wash: "#a3987c" })); });
  casement(w, J1, { x: 0.05, y: 4.55, w: 2.9, h: 1.45, nx: 5, ny: 2, mode: 1, diamond: true, cell: [0.12, 0.15], hood: true, sill: BOG, seed: 3 }); w.light([0.05, 5.1, J1 + 0.3], "#ffc58a", 0.5, 2.2);
  if (fine) for (let i = 0; i < 5; i++) { const x = 0.05 + (i - 2) * 0.565; w.put(rod([[x - 0.21, 5.66, J1 - 0.02], [x - 0.14, 5.86, J1 - 0.02], [x, 5.95, J1 - 0.02], [x + 0.14, 5.86, J1 - 0.02], [x + 0.21, 5.66, J1 - 0.02]], 0.013, 8, 4), IRON, "iron", undefined, { ghost: true }); w.put(rod([[x, 5.92, J1 - 0.02], [x - 0.08, 5.78, J1 - 0.02], [x, 5.68, J1 - 0.02], [x + 0.08, 5.78, J1 - 0.02], [x, 5.92, J1 - 0.02]], 0.01, 8, 4), IRON, "iron", undefined, { ghost: true }); }
  for (const x of [-3.0, 3.4]) bracket(w, [x, 6.42, J1 + 0.02], 0.36, 0.7, 0.16);
  /* ---------- second floor and gable ---------- */
  const J2 = J1 + 0.36, GY = 8.55, PK = 12.7; w.in(M(0.2, 6.45, J2), () => { jetty(w, 6.75, 0.38); w.in(M(0, 0.2, 0), () => framed(w, 6.75, 2.05, [{ x: -1.55, y: 0.6, w: 1.25, h: 1.05 }, { x: 1.55, y: 0.6, w: 1.25, h: 1.05 }], { posts: [-3.27, -0.6, 0.6, 3.27], studs: 11, wash: "#9c9177" })); });
  casement(w, J2, { x: -1.35, y: 7.25, w: 1.25, h: 1.05, nx: 2, mode: 1, diamond: true, sill: BOG, seed: 8 }); casement(w, J2, { x: 1.75, y: 7.25, w: 1.25, h: 1.05, nx: 2, mode: 3, diamond: true, sill: BOG, seed: 14 });
  w.in(M(0.2, GY + 0.1, J2 + 0.02), () => {
    const g = 3.42, rise = PK - GY - 0.1; w.put(wall(g * 2, rise, [{ x: 0, y: 0.75, w: 1.0, h: 1.3 }], { step: 0.36, top: (x) => rise * (1 - Math.abs(x) / g), deep: 0.2 }), "#9c9177", "plaster", undefined, { vary: 0 });
    w.beam([-g, 0.08, 0.05], [g, 0.08, 0.05], 0.2, 0.18, BOG); w.beam([0, 2.1, 0.03], [0, rise - 0.2, 0.03], 0.18, 0.12, BOG); w.beam([-1.55, 2.12, 0.03], [1.55, 2.12, 0.03], 0.16, 0.12, BOG); for (const s of [-1, 1]) { w.beam([s * 0.62, 0.2, 0.03], [s * 0.62, 2.1, 0.03], 0.16, 0.12, BOG); w.beam([s * 2.75, 0.2, 0.025], [s * 1.35, 2.05, 0.025], 0.15, 0.1, BOG); w.beam([s * 0.7, 0.22, 0.02], [s * 1.7, 1.55, 0.02], 0.12, 0.09, OAK); w.beam([s * 1.1, 2.2, 0.02], [0, 3.2, 0.02], 0.12, 0.09, OAK); }
    pegs(w, [[-0.6, 2.12], [0.6, 2.12], [0, 2.12], [-1.3, 2.12], [1.3, 2.12]], 0.09);
  });
  casement(w, J2 + 0.02, { x: 0.2, y: GY + 0.85, w: 1.0, h: 1.3, nx: 2, ny: 2, mode: 1, diamond: true, sill: BOG, seed: 21 });
  const eave = 3.78, L = Math.hypot(eave, PK - GY + 0.5), up = (PK - GY + 0.5) / L, run = eave / L, zf = J2 + 0.42;
  for (const s of [-1, 1]) slates(w, { from: [0.2 + s * eave, GY - 0.38, zf], u: [0, 0, -1], v: [-s * run, up, 0], n: [s * up, run, 0], long: 7.0, high: L, sag: (u, v) => 0.1 * Math.sin(u * 5) * (1 - v) * 0.4 + 0.07 * Math.sin(v * Math.PI), seed: 5 + s, keep: s > 0 ? undefined : (u, v) => !(u > 2.6 && u < 4.1 && v > 1.2 && v < 2.7) });
  w.in(M(0.2, 0, 0), () => { w.in(M(0, GY - 0.36, 0), () => barge(w, eave, PK - GY + 0.45, zf - 0.06, BOG, 0.3)); w.put(rod([[0, PK + 0.15, zf + 0.03], [0, PK + 0.14, -3], [0, PK + 0.15, zf - 7]], 0.1, 10, 7), LEAD, "iron"); thistle(w, [0, PK + 0.18, zf - 0.05], 1.25); thistle(w, [0, PK + 0.16, zf - 6.6], 0.8); });
  // a small dormer looking back down the lane
  w.in(M(-1.95, 10.1, -2.95, 0, -Math.PI / 2, 0), () => { w.put(block(1.3, 1.5, 1.6, 0.02), "#8f856d", "plaster", M(0, 0.1, -0.75)); casement(w, 0.06, { x: 0, y: -0.25, w: 0.9, h: 0.85, nx: 2, mode: 1, diamond: true, sill: BOG, seed: 31 }); for (const s of [-1, 1]) { w.beam([s * 0.58, -0.6, 0.06], [s * 0.58, 0.8, 0.06], 0.14, 0.14, BOG); slates(w, { from: [s * 0.85, 0.68, 0.3], u: [0, 0, -1], v: [-s * 0.72, 0.69, 0], n: [s * 0.69, 0.72, 0], long: 2.1, high: 1.15, seed: 9 + s }); } w.beam([-0.6, 0.8, 0.07], [0.6, 0.8, 0.07], 0.14, 0.14, BOG); barge(w, 0.82, 0.78, 0.26, BOG, 0.14); w.put(wall(1.2, 0.7, [], { top: (x) => 0.7 * (1 - Math.abs(x) / 0.62) }), "#8f856d", "plaster", M(0, 0.86, 0.05)); });
  chimney(w, [2.0, 8.6, -4.6], 1.15, 0.8, 5.2, 3);
  /* ---------- the long sides ---------- */
  for (const s of [-1, 1] as const) {
    flank(w, 0.2 + s * 3.2, 0, F + 0.02, -7, 3.85, s, [], { stone: true });
    flank(w, 0.2 + s * 3.28, 3.95, J1, -7, 2.5, s, s < 0 ? [{ x: 0.9, y: 0.75, w: 0.95, h: 1.05 }] : [], { mid: 1.25, wash: "#978c73" }); flank(w, 0.2 + s * 3.35, 6.4, J2, -7, 2.3, s, s < 0 ? [{ x: -0.9, y: 0.7, w: 0.85, h: 0.95 }] : [], { wash: "#8f856d" });
    if (s < 0) { w.in(M(-3.08, 3.95, (J1 - 7) / 2, 0, -Math.PI / 2, 0), () => casement(w, 0, { x: 0.9, y: 0.75, w: 0.95, h: 1.05, nx: 2, mode: 1, diamond: true, sill: BOG, seed: 41 })); w.in(M(-3.15, 6.4, (J2 - 7) / 2, 0, -Math.PI / 2, 0), () => casement(w, 0, { x: -0.9, y: 0.7, w: 0.85, h: 0.95, nx: 2, mode: 3, diamond: true, sill: BOG, seed: 44 })); }
  }
  gutter(w, [0.2 + eave + 0.04, GY - 0.42, zf - 0.1], [0.2 + eave + 0.04, GY - 0.48, -6.8]); gutter(w, [0.2 - eave - 0.04, GY - 0.42, zf - 0.1], [0.2 - eave - 0.04, GY - 0.5, -6.8]); w.put(rod([[3.62, 8.0, J2 - 0.3], [3.62, 6.6, J2 - 0.4], [3.52, 6.2, J1 - 0.3], [3.52, 4.0, J1 - 0.35], [3.48, 3.5, F - 0.2], [3.48, 0.2, F - 0.2]], 0.05, 18, 6), LEAD, "iron");
  if (fine) for (const [x, y, z, r] of [[-2.9, 0.42, F + 0.12, 0.09], [0.42, 0.02, F + 0.32, 0.1], [2.75, 0.02, F + 0.25, 0.12], [-1.6, 3.33, F + 0.3, 0.07], [3.1, 0.4, F + 0.13, 0.08]]) moss(w, [x, y, z], r);

  /* ---------- the turning shed ---------- */
  w.in(M(-3.05, 0, F), () => {
    for (const z of [0.1, -3.2]) { w.beam([-1.55, 0.14, z], [-1.55, 2.5, z], 0.17, 0.17, OAK); w.put(block(0.32, 0.16, 0.32, 0.02), STONE, "rock", M(-1.55, 0.08, z)); w.beam([-1.55, 1.8, z], [-1.0, 2.45, z], 0.11, 0.1, OAK); }
    w.beam([-1.55, 2.52, 0.3], [-1.55, 2.47, -3.5], 0.16, 0.18, OAK); w.beam([-1.75, 2.55, 0.1], [-0.02, 3.3, 0.1], 0.14, 0.14, OAK); w.beam([-1.75, 2.5, -1.5], [-0.02, 3.3, -1.5], 0.12, 0.14, OAK);
    const l = Math.hypot(1.95, 0.88); slates(w, { from: [-1.93, 2.5, 0.42], u: [0, 0, -1], v: [1.95 / l, 0.88 / l, 0], n: [-0.88 / l, 1.95 / l, 0], long: 4.0, high: l, seed: 17, sag: (u) => 0.07 * Math.sin(u * Math.PI) });
    w.put(wall(1.6, 3.1, [], { step: 0.5, top: (x) => 2.86 + x * 0.46 }), "#3a2c22", "timber", M(-0.8, 0, -3.3), { vary: 0 }); w.put(block(1.7, 0.05, 3.7, 0.01), "#4a4540", "rock", M(-0.8, 0.02, -1.5));
    // lathe bed, poppets and the work between them
    w.beam([-1.42, 0.86, -0.42], [-0.08, 0.86, -0.42], 0.13, 0.1, OAK); w.beam([-1.42, 0.86, -0.62], [-0.08, 0.86, -0.62], 0.13, 0.1, OAK); for (const x of [-1.3, -0.2]) { w.beam([x, 0, -0.32], [x, 0.9, -0.45], 0.1, 0.1, OAK); w.beam([x, 0, -0.74], [x, 0.9, -0.6], 0.1, 0.1, OAK); } for (const x of [-1.15, -0.3]) w.beam([x, 0.75, -0.52], [x, 1.28, -0.52], 0.13, 0.14, BOG);
    w.put(turned([[0.02, 0], [0.05, 0.03], [0.035, 0.12], [0.055, 0.2], [0.03, 0.3], [0.04, 0.5], [0.022, 0.7], [0.018, 0.74]], 10), "#8b6a43", "timber", M(-1.08, 1.17, -0.52, 0, 0, -Math.PI / 2)); w.beam([-1.05, 1.06, -0.36], [-0.4, 1.06, -0.36], 0.05, 0.06, OAK, { parts: 1 });
    w.put(rod([[-0.95, 1.95, -1.3], [-0.9, 1.4, -0.62], [-0.88, 1.21, -0.5]], 0.01, 5, 4), "#8a7650", "cloth", undefined, { ghost: true });
    for (const s of [-1, 1]) { w.beam([-0.82 + s * 0.42, 0, -1.6], [-0.82 + s * 0.1, 1.38, -1.6], 0.1, 0.09, OAK); }
    // chisels, billets and shavings
    if (fine) { for (let i = 0; i < 6; i++) { w.put(turned([[0.006, 0], [0.008, 0.2], [0.02, 0.21], [0.024, 0.28], [0.014, 0.33], [0, 0.34]], 6), i % 2 ? "#6b4a2c" : "#4a3020", "timber", M(-1.3 + i * 0.11, 1.75, -3.2), { ghost: true }); } w.beam([-1.4, 2.0, -3.2], [-0.6, 2.0, -3.2], 0.05, 0.09, OAK, { parts: 1 });
      for (let i = 0; i < 13; i++) w.put(turned([[0, 0], [0.055, 0], [0.06, 0.02], [0.056, 0.9], [0, 0.9]], 7), i % 3 ? "#54402e" : "#6b5136", "bark", M(-1.38 + (i % 5) * 0.125 + Math.floor(i / 5) * 0.06, 0.1 + Math.floor(i / 5) * 0.11, -2.2, Math.PI / 2 + 0.02, 0, 0), { vary: 0.4 }); }
    const curls = q === 2 ? 70 : q === 1 ? 34 : 10; for (let i = 0; i < curls; i++) { const a = w.r() * 6.28, d = Math.sqrt(w.r()) * 0.62, R0 = 0.022 + w.r() * 0.025, t = 1.2 + w.r() * 1.3, wd = 0.018 + w.r() * 0.02; w.put(skin((u, v) => { const k = u * 6.28 * t, r = R0 * (1 - u * 0.45); return [Math.cos(k) * r, Math.sin(k) * r + R0, u * 0.06 + v * wd]; }, 9, 1), i % 4 ? "#a88a5c" : "#c2a878", "paper", M(-0.72 + Math.cos(a) * d * 1.05, 0.05 + 0.16 * Math.exp(-d * d * 7) * w.r(), -0.4 + Math.sin(a) * d, 0, w.r() * 6.3, 0), { ghost: true }); }
    lantern(w, [-0.75, 2.62, -0.35], { size: 0.85, power: 9, bake: 1.6 }); w.put(rod([[-0.75, 2.95, -0.35], [-0.75, 2.6, -0.35]], 0.006, 1, 4), IRON, "iron", undefined, { ghost: true });
  });

  /* ---------- hanging sign ---------- */
  const yaw = -1.02, dir: V3 = [Math.cos(yaw), 0, -Math.sin(yaw)], root: V3 = [-2.75, 5.35, J1 + 0.1]; ironArm(w, M(...root, 0, Math.atan2(dir[0], dir[2]), 0), 1.75, { rise: 0.62, thick: 0.022, leaf: true });
  return raise("wands", {
    works: w, warp: settle, focus: { y: 4.2, distance: 12.5 },
    letters: [{ text: NAME, size: 0.34, w: 3.72, at: M(-0.12, 3.375, F + 0.352, 0.09) }],
    sign: {
      at: [root[0] + dir[0] * 0.98, root[1] - 0.02, root[2] + dir[2] * 0.98], yaw,
      build(b) {
        for (const s of [-1, 1]) chain(b, [s * 0.5, 0, 0], [s * 0.5, -0.2, 0], 0.024);
        b.put(sawn([[-0.72, -0.2], [-0.3, -0.24], [0, -0.17], [0.3, -0.24], [0.72, -0.2], [0.76, -0.45], [0.7, -0.98], [0.42, -1.05], [0, -1.24], [-0.42, -1.05], [-0.7, -0.98], [-0.76, -0.45]], 0.075, 0.016), "#1d1714", "timber");
        for (const z of [0.045, -0.045]) { for (const s of [-1, 1]) b.put(turned([[0, 0], [0.028, 0.02], [0.021, 0.09], [0.03, 0.15], [0.018, 0.2], [0.014, 0.24], [0.004, 0.84]], 7), BRASS, "brass", M(s * 0.4, -0.72, z * (1 + s * 0.12), 0, 0, s * 1.06)); b.put(ball(0.045, 8, 6), BRASS, "brass", M(0, -0.45, z)); }
        for (const s of [-1, 1]) b.beam([s * 0.71, -0.24, 0], [s * 0.7, -0.96, 0], 0.04, 0.11, IRON, { mat: "iron", parts: 1 });
      },
      letters: [{ text: NAME, size: 0.17, w: 1.26, at: M(0, -0.86, 0.045), both: 0.09 }],
    },
    movers: [{ at: [-3.87, 1.38, F - 1.48], base: [0.55, 0.27, 0.09], tick: (g, t) => { g.rotation.z = t * 0.55 + 0.12 * Math.sin(t * 1.1); },
      build(b) { const n = 8, R1 = 0.78; b.put(skin((u, v) => { const a = u * 6.2832, c = v * 6.2832, r = R1 + Math.cos(c) * 0.055; return [Math.cos(a) * r, Math.sin(a) * r, Math.sin(c) * 0.05]; }, q ? 36 : 18, 6), OAK, "timber"); for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832; b.put(timber([Math.cos(a) * 0.08, Math.sin(a) * 0.08, 0], [Math.cos(a) * R1, Math.sin(a) * R1, 0], 0.05, 0.05), "#5b4230", "timber"); } b.put(turned([[0, -0.12], [0.06, -0.12], [0.11, -0.05], [0.11, 0.05], [0.06, 0.12], [0, 0.12]], 12), BOG, "timber", M(0, 0, 0, Math.PI / 2)); b.put(rod([[0, 0, 0.1], [0, 0, 0.18], [0.2, 0.05, 0.2], [0.22, 0.05, 0.36]], 0.014, 8, 5), IRON, "iron"); } }],
  });
}
