/** Moonthread & Hem: a weaver's house of limewash and close-set oak, with the loom still working upstairs. */
import type { Vector3 } from "three";
import type { Building, Quality } from "../contracts";
import { barge, chimney, fascia, flank, framed, jetty } from "./frames";
import { ball, block, BOG, BRASS, IRON, LEAD, M, OAK, PARCHMENT, raise, Raw, rod, sawn, skin, smooth, SOOT, STONE, timber, turned, wall, Works, type V3 } from "./kit";
import { bootScraper, bracket, candle, casement, chain, gutter, ironArm, lantern, moss, plankDoor, quoins, slates, step } from "./parts";

const F = -1.3, NAME = "MOONTHREAD & HEM", WARM = "#ffcb94";
const settle = (p: Vector3) => {
  const x = p.x, y = p.y; p.x -= 0.016 * y + 0.04 * Math.sin(y * 0.6); p.z += 0.025 * Math.sin(y * 0.5);
  p.y -= smooth(2.6, 4, y) * (0.05 * Math.sin(x * 0.7 + 1.2) + (x < 0 ? -x * 0.02 : 0)) + smooth(6.6, 9.6, y) * 0.26 * Math.cos((Math.min(3.8, Math.abs(x)) / 3.8) * 1.5);
};
/** A robe on a turned stand: pleats fall from a yoke, sleeves hang empty. */
function robe(w: Works, at: V3, turn: number, o: { cloth: string; trim: string; high?: number; cape?: boolean; hat?: boolean }) {
  const h = o.high ?? 1.42, q = w.q, nu = [12, 26, 44][q], nv = [5, 9, 13][q], inn = { inside: true };
  w.in(M(...at, 0, turn, 0), () => {
    w.put(turned([[0.17, 0], [0.18, 0.02], [0.05, 0.05], [0.025, 0.1], [0.022, h - 0.02], [0.05, h], [0.05, h + 0.035], [0.028, h + 0.05], [0.046, h + 0.075], [0.046, h + 0.1], [0, h + 0.125]], 9), OAK, "timber", undefined, inn);
    const prof = (v: number) => 0.055 + 0.15 * smooth(0, 0.16, v) + (v > 0.16 ? (v - 0.16) * 0.12 : 0) - 0.035 * Math.exp(-((v - 0.38) ** 2) * 60) + 0.055 * smooth(0.4, 1, v);
    w.put(skin((u, v) => { const a = u * 6.2832, f = smooth(0.12, 0.9, v), r = prof(v) * (1 + f * (0.10 * Math.cos(a * 11 + Math.sin(v * 3) * 0.5) + 0.05 * Math.cos(a * 5 + 1))), wide = 1.28 - 0.18 * v; return [Math.sin(a) * r * wide, h - v * (h - 0.12) + 0.012 * Math.cos(a * 11) * f, Math.cos(a) * r * 0.82]; }, nu, nv), o.cloth, "cloth", undefined, { inside: true, vary: 0.05 });
    for (const s of [-1, 1]) { w.put(rod([[s * 0.17, h - 0.1, 0], [s * 0.27, h - 0.3, 0.02], [s * 0.3, h - 0.56, 0.05], [s * 0.29, h - 0.76, 0.07]], 0.055, q ? 7 : 4, q ? 9 : 5, (u) => 1 + u * 0.75), o.cloth, "cloth", undefined, { inside: true, vary: 0.05 }); w.put(turned([[0.094, 0], [0.104, 0.02], [0.1, 0.05]], q ? 10 : 6), o.trim, "cloth", M(s * 0.29, h - 0.79, 0.072), inn); w.beam([s * 0.035, h - 0.08, 0.13], [s * 0.05, 0.2, 0.235], 0.028, 0.012, o.trim, { mat: "cloth", inside: true, parts: 4, wob: 0.006 }); }
    if (w.fine) for (let i = 0; i < 5; i++) w.put(ball(0.012, 6, 4), BRASS, "brass", M(0, h - 0.2 - i * 0.12, 0.165 + (i > 1 ? 0.004 * i : 0.006)), { inside: true, ghost: true });
    w.put(turned([[0.075, 0], [0.09, 0.03], [0.07, 0.075], [0.062, 0.07]], q ? 14 : 8), o.trim, "cloth", M(0, h - 0.035, 0, 0.1), inn);
    if (o.cape) w.put(skin((u, v) => { const a = u * 6.2832, r = 0.075 + Math.sqrt(v) * 0.165 * (1 + 0.09 * Math.cos(a * 9) * v); return [Math.sin(a) * r * 1.3, h - 0.02 - v * v * 0.3 - v * 0.04 + 0.02 * Math.cos(a * 9) * v, Math.cos(a) * r * 0.86]; }, nu, 6), o.cloth, "cloth", undefined, inn);
    if (o.hat) w.put(turned([[0.27, 0], [0.265, 0.012], [0.13, 0.025], [0.115, 0.05], [0.085, 0.2], [0.05, 0.36], [0.015, 0.5], [0, 0.52]], q ? 16 : 9), o.cloth, "cloth", M(0, h + 0.1, 0, 0.05, 0, 0.09), inn);
  });
}
const WOOLS = ["#23303a", "#46302b", "#39402f", "#6b5a3c", "#2b2430", "#8b7b5c", "#1f2226", "#5b4634"];
function bolt(w: Works, m: ReturnType<typeof M>, L: number, r: number, c: string, inside = true) {
  w.in(m, () => { w.put(turned([[0, 0], [r * 0.96, 0], [r, 0.008], [r * 1.01, L * 0.3], [r * 0.99, L * 0.7], [r, L - 0.008], [r * 0.96, L], [0, L]], w.fine ? 12 : 7), c, "cloth", undefined, { inside, vary: 0.2 }); if (w.fine) { w.put(turned([[0, 0], [0.018, 0], [0.018, L + 0.05], [0, L + 0.05]], 6), OAK, "timber", undefined, { inside, ghost: true }); for (const k of [0.45, 0.7]) w.put(turned([[r * k, 0], [r * k + 0.004, 0.004], [r * k + 0.008, 0]], 12), "#0f0f10", "cloth", M(0, L, 0), { inside, ghost: true }); } });
}

export function makeRobes(q: Quality): Building {
  const w = new Works(q, 29), fine = q > 0, inn = { inside: true } as const, WASH = "#b3a78c";
  const BX = -1.22, BW = 2.75, DX = 1.4, foot = 0.5, head = 2.72, back = F - 1.25;
  /* ---------- ground floor ---------- */
  w.in(M(0, 0, F), () => {
    w.put(wall(6.9, 3.6, [{ x: BX, y: foot, w: BW, h: head - foot }, { x: DX, y: 0.2, w: 1.34, h: 2.4 }], { deep: 0.34, rough: 0.02 }), "#8d8269", "plaster", undefined, { vary: 0 });
    quoins(w, -3.45, 0.02, 0, 3.45, 1, "#7d7667"); quoins(w, 3.45, 0.02, 0, 3.45, -1, "#7d7667");
    for (let x = -3.2; x < 3.3; x += 0.55) if (Math.abs(x - DX) > 0.95) w.put(block(0.53, 0.44, 0.2, 0.022), STONE, "rock", M(x, 0.22, 0.02), { vary: 0.35 });
    for (const x of [BX - BW / 2 - 0.1, BX + BW / 2 + 0.1, DX + 0.8]) { w.beam([x, 0.4, 0.07], [x, 2.95, 0.07], 0.2, 0.18, BOG); w.put(block(0.27, 0.42, 0.26, 0.02), SOOT, "rock", M(x, 0.21, 0.07)); bracket(w, [x, 3.0, 0.14], 0.24, 0.5, 0.15, BOG); }
    if (fine) for (const [x, y] of [[2.85, 1.1], [2.85, 2.1]]) { w.beam([x - 0.3, y, 0.02], [x + 0.32, y + 0.02, 0.02], 0.13, 0.1, BOG); }
  });
  // deep window: heavy frame, tall lights, a row of small leaded ones above
  w.beam([BX - BW / 2 - 0.12, foot - 0.02, F + 0.13], [BX + BW / 2 + 0.12, foot - 0.02, F + 0.13], 0.11, 0.42, OAK); w.beam([BX - BW / 2, 2.16, F + 0.03], [BX + BW / 2, 2.16, F + 0.03], 0.085, 0.15, BOG); w.beam([BX - BW / 2 - 0.12, head + 0.05, F + 0.08], [BX + BW / 2 + 0.12, head + 0.05, F + 0.08], 0.13, 0.24, BOG);
  for (let i = 0; i <= 4; i++) { const x = BX + (i / 4 - 0.5) * (BW - 0.07); w.beam([x, foot, F + 0.03], [x, head, F + 0.03], i % 4 ? 0.06 : 0.1, 0.13, BOG, { wob: 0.005 }); if (i < 4) { const L = BW / 4; w.pane({ at: M(x + L / 2, (foot + 2.12) / 2 + 0.02, F + 0.03), w: L - 0.06, h: 2.12 - foot - 0.06, mode: 0, cell: [L / 3, 0.31], seed: 3 + i * 2.3 }); w.pane({ at: M(x + L / 2, (2.2 + head) / 2, F + 0.03), w: L - 0.06, h: head - 2.2, mode: 0, cell: [0.11, 0.14], diamond: true, seed: 13 + i * 1.7 }); if (fine) for (const e of [-1, 1]) w.put(sawn([[0, 0], [0.16, 0], [0.05, -0.05], [0, -0.16]], 0.05, 0.006, 1), BOG, "timber", M(x + L / 2 + e * (L / 2 - 0.03), 2.12, F + 0.03, 0, e > 0 ? Math.PI : 0, 0), { ghost: true }); } }
  /* the display */
  w.put(block(BW + 0.2, 0.06, 1.3, 0.004), "#4a3626", "timber", M(BX, foot + 0.02, F - 0.6), inn); w.put(block(BW + 0.4, 2.6, 0.06, 0.002), "#5a4b38", "plaster", M(BX, 1.75, back - 0.02), inn); for (const s of [-1, 1]) w.put(block(0.05, 2.5, 1.2, 0.002), "#3b2b20", "timber", M(BX + s * (BW / 2 + 0.05), 1.7, F - 0.63), inn); w.put(block(BW + 0.2, 0.05, 1.3, 0.002), "#241a14", "timber", M(BX, head + 0.06, F - 0.6), inn);
  robe(w, [BX - 0.86, foot + 0.05, F - 0.38], 0.22, { cloth: "#20303c", trim: "#8b7b5c", high: 1.2, hat: true }); robe(w, [BX + 0.02, foot + 0.05, F - 0.5], -0.1, { cloth: "#2a2b30", trim: "#5e5238", high: 1.5, cape: true }); robe(w, [BX + 0.9, foot + 0.05, F - 0.36], -0.28, { cloth: "#40302a", trim: "#a08a5a", high: 1.36 });
  for (let k = 0; k < 3; k++) { const y = 1.12 + k * 0.52; w.beam([BX - BW / 2, y, back + 0.2], [BX + BW / 2, y, back + 0.2], 0.04, 0.4, OAK, { ...inn, parts: 1 }); const n = fine ? 13 : 7; for (let i = 0; i < n; i++) bolt(w, M(BX + ((i + 0.5) / n - 0.5) * (BW - 0.1), y + 0.12, back + 0.02, Math.PI / 2, 0, 0), 0.36 + w.r() * 0.06, (BW / n) * 0.47, WOOLS[Math.floor(w.r() * 8)]); }
  if (fine) { for (let i = 0; i < 4; i++) bolt(w, M(BX - 0.52 + i * 0.03, foot + 0.12 + i * 0.11, F - 0.12, 0, 0.2 - i * 0.12, -Math.PI / 2), 0.5, 0.055, WOOLS[(i * 3 + 1) % 8]); w.put(ball(0.075, 10, 7), "#5a3d33", "cloth", M(BX + 0.5, foot + 0.11, F - 0.06), inn); w.put(ball(0.06, 10, 7), "#8b7b5c", "cloth", M(BX + 0.36, foot + 0.1, F - 0.02), inn); for (const s of [-1, 1]) w.put(rod([[0, 0, 0], [s * 0.012, 0.09, 0], [s * 0.03, 0.12, 0], [s * 0.028, 0.16, 0], [0, 0.155, 0]], 0.005, 8, 4), BRASS, "brass", M(BX + 0.46, foot + 0.06, F + 0.04, -1.45, 0, 0.6), inn); }
  for (const x of [-0.66, 0.68]) { w.put(rod([[BX + x, head + 0.05, F - 0.16], [BX + x, 2.4, F - 0.16]], 0.007, 1, 4), BRASS, "brass", undefined, { ...inn, ghost: true }); w.put(turned([[0.13, 0], [0.12, 0.02], [0.05, 0.09], [0.015, 0.12], [0, 0.12]], 12), "#6d5a38", "brass", M(BX + x, 2.33, F - 0.16), { ...inn, ghost: true }); w.put(turned([[0, -0.06], [0.026, -0.04], [0.03, 0], [0, 0.03]], 7), "#ffffff", "glaze", M(BX + x, 2.33, F - 0.16), { glow: [8, 4.4, 1.7], ghost: true, vary: 0 }); w.light([BX + x, 2.24, F - 0.1], WARM, 6.6, 3.2); }
  w.light([BX, 1.0, F + 0.05], WARM, 2.2, 2.0); w.torch([BX, 1.1, F + 1.0], 3.6);
  plankDoor(w, M(DX, 0.22, F - 0.03), { w: 1.0, h: 2.14, color: "#33403c", hinge: 1, light: true }); step(w, M(DX, 0, F + 0.42), 1.75, 0.23, 0.62, "#67625a"); bootScraper(w, DX + 1.18, 0, F + 0.5);
  ironArm(w, M(2.56, 2.72, F + 0.06), 0.46, { rise: 0.3 }); lantern(w, [2.56, 2.69, F + 0.46], { size: 1.05, power: 11 });
  w.in(M(-0.05, 3.26, F + 0.34, 0.09), () => fascia(w, 5.9, 0.5, "#1c2220")); w.light([-0.1, 3.6, F + 0.95], WARM, 0.8, 3.2);
  if (fine) { // offcuts and a basket by the wall
    w.put(turned([[0.17, 0], [0.24, 0.1], [0.25, 0.28], [0.23, 0.3], [0.22, 0.26]], 14), "#6b5030", "cloth", M(3.1, 0.02, F + 0.38)); for (let i = 0; i < 4; i++) bolt(w, M(3.02 + i * 0.05, 0.1, F + 0.34 + (i % 2) * 0.09, 0.12 - i * 0.07, 0, 0.16 - i * 0.12), 0.72 + i * 0.05, 0.045, WOOLS[i * 2 + 1], false);
  }

  /* ---------- the weaving floor: one long window, and the loom behind it ---------- */
  const J1 = F + 0.5, Y1 = 3.62, wy = Y1 + 0.2 + 0.62, WW = 4.3, WH = 1.5;
  w.in(M(0, Y1, J1), () => { jetty(w, 7.1, 0.5, { carved: false }); w.in(M(0, 0.2, 0), () => framed(w, 7.1, 2.6, [{ x: -0.1, y: 0.62, w: WW, h: WH }], { posts: [-3.45, -2.36, 2.16, 3.45], studs: 17, wash: WASH, brace: false, deep: 0.16 })); });
  for (const x of [-3.35, 0.2, 3.35]) bracket(w, [x, Y1 - 0.02, F + 0.04], 0.42, 0.6, 0.16);
  w.in(M(-0.1, 0, J1), () => {
    for (let i = 0; i <= 8; i++) { const x = (i / 8 - 0.5) * (WW - 0.07); w.beam([x, wy, -0.03], [x, wy + WH, -0.03], i % 4 ? 0.05 : 0.1, 0.12, BOG, { wob: 0.004 }); if (i < 8) w.pane({ at: M(x + WW / 16, wy + WH / 2, -0.03), w: WW / 8 - 0.04, h: WH - 0.08, mode: 0, cell: [0.12, 0.16], seed: 40 + i * 1.9 }); }
    for (const [y, h, d] of [[wy + 0.02, 0.09, 0.16], [wy + WH * 0.62, 0.05, 0.11], [wy + WH - 0.03, 0.09, 0.16]]) w.beam([-WW / 2, y, -0.02], [WW / 2, y, -0.02], h, d, BOG, { wob: 0.004 }); w.beam([-WW / 2 - 0.1, wy - 0.05, 0.05], [WW / 2 + 0.1, wy - 0.05, 0.05], 0.07, 0.24, OAK); w.beam([-WW / 2 - 0.12, wy + WH + 0.08, 0.06], [WW / 2 + 0.12, wy + WH + 0.08, 0.06], 0.1, 0.22, BOG);
    // the room
    const b = -1.9; w.put(block(WW + 0.7, 2.6, 0.05, 0.002), "#8d8066", "plaster", M(0, wy + 0.7, b), inn); w.put(block(WW + 0.7, 0.05, 1.8, 0.002), "#3b2b1f", "timber", M(0, wy - 0.22, b / 2 - 0.1), inn); w.put(block(WW + 0.7, 0.05, 1.8, 0.002), "#2b1f18", "timber", M(0, wy + WH + 0.32, b / 2 - 0.1), inn); for (const s of [-1, 1]) w.put(block(0.05, 2.4, 1.8, 0.002), "#7d715a", "plaster", M(s * (WW / 2 + 0.3), wy + 0.6, b / 2 - 0.1), inn);
    for (let i = 0; i < 5; i++) w.beam([-2.1 + i * 1.05, wy + WH + 0.22, b], [-2.1 + i * 1.05, wy + WH + 0.22, -0.2], 0.12, 0.13, OAK, { ...inn, parts: 1 });
    // loom: four posts, a castle, breast and cloth beams, shafts, warp
    const lx = -0.75, Lw = 1.5; for (const s of [-1, 1]) for (const z of [-0.55, -1.45]) w.beam([lx + s * Lw * 0.55, wy - 0.2, z], [lx + s * Lw * 0.55, wy + 1.42, z], 0.1, 0.1, "#6b4c33", inn);
    for (const [y, z, k] of [[1.38, -0.55, 0.1], [1.38, -1.45, 0.1], [0.3, -0.5, 0.12], [0.42, -1.5, 0.14], [0.98, -0.95, 0.07], [1.16, -1.02, 0.07]]) w.beam([lx - Lw * 0.62, wy + y, z], [lx + Lw * 0.62, wy + y, z], k, k, "#76563a", { ...inn, parts: 1 });
    for (const s of [-1, 1]) w.beam([lx + s * Lw * 0.55, wy + 1.38, -0.5], [lx + s * Lw * 0.55, wy + 1.38, -1.5], 0.09, 0.1, "#6b4c33", { ...inn, parts: 1 });
    w.put(turned([[0, 0], [0.11, 0], [0.115, Lw * 0.96], [0, Lw * 0.96]], 12), "#2d3c46", "cloth", M(lx - Lw * 0.48, wy + 0.3, -0.42, 0, 0, -Math.PI / 2), inn);
    const t = new Raw(), n = [10, 26, 54][q]; for (let i = 0; i < n; i++) { const x = lx + ((i + 0.5) / n - 0.5) * Lw * 0.94, hw = 0.0045 + (q ? 0 : 0.01), y0 = wy + 0.42, y1 = wy + 1.3 + (i % 2) * 0.03; t.face([x - hw, y0, -0.5], [x + hw, y0, -0.5], [x + hw, y1, -1.0], [x - hw, y1, -1.0], [0, 0.5, 0.86], i % 9 < 2 ? 0.45 : 1); } w.put(t.geo(), PARCHMENT, "cloth", undefined, { ...inn, ghost: true, vary: 0 });
    w.put(skin((u, v) => [lx + (u - 0.5) * Lw * 0.94, wy + 0.41 + v * 0.24, -0.47 - v * 0.14], 6, 3), "#39505c", "cloth", undefined, { ...inn, ghost: true });
    for (let i = 0; i < (fine ? 6 : 3); i++) { const x = 0.55 + (i % 3) * 0.55, z = -1.55; w.put(skin((u, v) => [x + (u - 0.5) * 0.44 + 0.02 * Math.sin(v * 5 + i), wy + 1.32 - v * (0.75 + (i % 3) * 0.12), z + Math.sin(u * 14 + i) * 0.028 * (0.3 + v) + (i > 2 ? 0.25 : 0)], 14, 4), WOOLS[(i * 3 + 1) % 8], "cloth", undefined, { ...inn, ghost: true }); w.put(skin((u, v) => [x + (0.5 - u) * 0.44, wy + 1.32 - v * 0.75, z - 0.02], 2, 1), "#111111", "cloth", undefined, { ...inn, ghost: true }); } w.beam([0.25, wy + 1.34, -1.55], [2.0, wy + 1.34, -1.55], 0.03, 0.03, OAK, { ...inn, parts: 1 });
    // a table with thread and a lamp
    w.beam([0.55, wy + 0.2, -0.75], [1.85, wy + 0.2, -0.75], 0.05, 0.5, "#6b4c33", { ...inn, parts: 1 }); if (fine) for (let i = 0; i < 7; i++) w.put(turned([[0.045, 0], [0.045, 0.015], [0.03, 0.02], [0.032, 0.09], [0.045, 0.1], [0.045, 0.115]], 8), WOOLS[i], "cloth", M(0.7 + i * 0.12, wy + 0.225, -0.62 - (i % 2) * 0.13), { ...inn, ghost: true }); candle(w, [1.68, wy + 0.225, -0.62], 0.16);
    w.put(turned([[0, -0.07], [0.03, -0.04], [0.035, 0.01], [0, 0.05]], 8), "#ffffff", "glaze", M(0.28, wy + 1.18, -0.75), { glow: [8, 4.4, 1.7], ghost: true, vary: 0 }); w.put(turned([[0.15, 0], [0.14, 0.02], [0.05, 0.1], [0, 0.12]], 12), "#6d5a38", "brass", M(0.28, wy + 1.2, -0.75), { ...inn, ghost: true }); w.light([0.28, wy + 1.08, -0.72], WARM, 5.4, 3.6); w.light([1.5, wy + 0.8, -0.6], WARM, 2.6, 2.6); w.light([-1.75, wy + 0.95, -0.4], WARM, 1.6, 2.2);
  });
  /* ---------- roof along the lane, with a hoist gable ---------- */
  const EY = Y1 + 2.75, RY = 9.75, RZ = -3.75, ez = J1 + 0.42, run = ez - RZ, L = Math.hypot(run, RY - EY), up = (RY - EY) / L, out = run / L;
  slates(w, { from: [-3.95, EY - 0.12, ez], u: [1, 0, 0], v: [0, up, -out], n: [0, out, up], long: 7.9, high: L, sag: (u, v) => 0.12 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI) + 0.05 * Math.sin(u * 9) * (1 - v), seed: 61, keep: (u, v) => !(Math.abs(u - 4.0) < 1.05 && v < 2.75) });
  if (fine) slates(w, { from: [3.95, EY - 0.12, RZ - run], u: [-1, 0, 0], v: [0, up, out], n: [0, out, -up], long: 7.9, high: L, seed: 62, big: 2 });
  for (const s of [-1, 1] as const) {
    flank(w, s * 3.45, 0, F + 0.02, -7, 3.7, s, [], { stone: true }); flank(w, s * 3.53, Y1 + 0.12, J1, -7, 2.7, s, s < 0 ? [{ x: 1.3, y: 0.8, w: 0.95, h: 1.0 }] : [], { wash: "#a59a80", mid: 1.3 });
    w.in(M(s * 3.55, EY - 0.02, RZ, 0, (s * Math.PI) / 2, 0), () => { const g = run - 0.38, rise = RY - EY - 0.12; w.put(wall(g * 2, rise, [], { step: 0.6, top: (x) => rise * (1 - Math.abs(x) / g) }), "#a59a80", "plaster", undefined, { vary: 0 }); w.beam([0, 0, 0.03], [0, rise - 0.2, 0.03], 0.17, 0.12, BOG); w.beam([-g * 0.5, rise * 0.48, 0.03], [g * 0.5, rise * 0.48, 0.03], 0.16, 0.12, BOG); for (const e of [-1, 1]) w.beam([e * g * 0.62, 0.1, 0.02], [e * 0.1, rise * 0.46, 0.02], 0.13, 0.1, BOG); w.in(M(0, -0.1, 0), () => barge(w, run, RY - EY + 0.05, 0.36, BOG, 0.24)); });
  }
  w.in(M(-3.53, Y1 + 0.12, (J1 - 7) / 2, 0, -Math.PI / 2, 0), () => casement(w, 0, { x: 1.3, y: 0.8, w: 0.95, h: 1.0, nx: 2, mode: 1, sill: BOG, seed: 51 }));
  w.put(rod([[-4.0, RY + 0.05, RZ], [-2, RY + 0.02, RZ], [0, RY + 0.03, RZ], [2, RY + 0.02, RZ], [4.0, RY + 0.05, RZ]], 0.1, 12, 7), LEAD, "iron");
  w.in(M(0.05, EY, J1 + 0.06), () => { // hoist gable
    const g = 1.05, h = 1.05, rise = 1.25, deep = 3.0; w.put(wall(g * 2, h + rise, [{ x: 0, y: 0.18, w: 1.1, h: 1.35 }], { step: 0.4, top: (x) => h + rise * (1 - Math.abs(x) / g), deep: 0.14 }), WASH, "plaster", undefined, { vary: 0 }); for (const s of [-1, 1] as const) w.put(wall(deep, h, [], { step: 0.8 }), "#a59a80", "plaster", M(s * g, 0, -deep / 2, 0, (s * Math.PI) / 2, 0), { vary: 0 });
    for (const s of [-1, 1]) { w.beam([s * (g - 0.08), 0, 0.03], [s * (g - 0.08), h + 0.05, 0.03], 0.16, 0.13, BOG); w.beam([s * 0.63, 0.1, 0.03], [s * 0.63, 1.62, 0.03], 0.12, 0.12, BOG); } w.beam([-g - 0.05, 0.08, 0.05], [g + 0.05, 0.08, 0.05], 0.17, 0.17, BOG); w.beam([-0.75, 1.62, 0.03], [0.75, 1.62, 0.03], 0.14, 0.13, BOG);
    // loading door: one leaf ajar, light behind
    w.pane({ at: M(0, 0.86, -0.12), w: 1.1, h: 1.35, mode: 1, cell: [2, 2], seed: 71 }); for (let i = 0; i < 3; i++) w.put(block(0.175, 1.33, 0.045, 0.008), "#4a3a2c", "timber", M(-0.46 + i * 0.182, 0.86, -0.05)); w.in(M(0.55, 0.86, -0.02, 0, 0.95, 0), () => { for (let i = 0; i < 3; i++) w.put(block(0.175, 1.33, 0.045, 0.008), "#4a3a2c", "timber", M(-0.09 - i * 0.182, 0, 0)); for (const y of [-0.45, 0.45]) w.put(block(0.5, 0.05, 0.012, 0.003), IRON, "iron", M(-0.27, y, 0.03)); });
    const l = Math.hypot(1.35, 1.6), c = 1.35 / l, k = 1.6 / l; for (const s of [-1, 1]) slates(w, { from: [s * 1.35, h - 0.22, 0.5], u: [0, 0, -1], v: [-s * c, k, 0], n: [s * k, c, 0], long: 3.6, high: l, seed: 70 + s }); w.in(M(0, h - 0.2, 0), () => barge(w, 1.35, 1.6, 0.44, BOG, 0.18)); w.put(rod([[0, h + 1.42, 0.52], [0, h + 1.42, -1.2], [0, h + 1.42, -3]], 0.075, 4, 6), LEAD, "iron");
    // hoist
    w.beam([0, 1.92, -0.6], [0, 1.96, 1.05], 0.14, 0.17, OAK); w.beam([0, 1.35, 0.06], [0, 1.88, 0.62], 0.1, 0.11, OAK, { parts: 1 }); w.put(turned([[0, -0.03], [0.1, -0.03], [0.075, 0], [0.1, 0.03], [0, 0.03]], 14), IRON, "iron", M(0, 1.72, 0.92, 0, 0, Math.PI / 2)); w.put(rod([[0, 1.9, 0.92], [0, 1.72, 0.92]], 0.014, 1, 5), IRON, "iron");
  });
  chimney(w, [-2.35, 8.0, -4.3], 1.2, 0.75, 3.7, 3); gutter(w, [-3.95, EY - 0.2, ez + 0.03], [-1.05, EY - 0.24, ez + 0.03]); gutter(w, [1.2, EY - 0.24, ez + 0.03], [3.95, EY - 0.2, ez + 0.03]); w.put(rod([[3.62, EY - 0.22, ez], [3.62, EY - 0.45, J1 + 0.1], [3.6, 4.2, J1 + 0.08], [3.58, 3.6, J1 + 0.02], [3.52, 3.3, F + 0.1], [3.52, 0.25, F + 0.1], [3.52, 0.12, F + 0.25]], 0.05, 20, 6), LEAD, "iron");
  // the old weavers' moon, silver gone black at the edges
  w.in(M(1.9, RY + 0.08, RZ, 0, 0, -0.05), () => { w.put(turned([[0.07, 0], [0.05, 0.08], [0.022, 0.12], [0.02, 0.75], [0.05, 0.78], [0.02, 0.83]], 8), IRON, "iron"); w.put(skin((u, v) => { const a = -2.2 + u * 4.4, c = v * 6.2832, t = 0.012 + 0.13 * Math.cos(((u - 0.5) * Math.PI) * 0.98) ** 1.1, r = 0.42 - t * 0.4 + Math.cos(c) * t * 0.62; return [Math.cos(a - Math.PI / 2 - 0.35) * r, 1.2 + Math.sin(a - Math.PI / 2 - 0.35) * r, Math.sin(c) * 0.035]; }, q ? 26 : 14, 8), "#a9adb0", "brass"); });
  if (fine) for (const [x, y, z, r] of [[-3.3, 0.02, F + 0.25, 0.12], [2.35, 0.02, F + 0.3, 0.1], [0.6, 0.02, F + 0.25, 0.09], [-3.6, EY - 0.05, ez - 0.05, 0.1], [2.9, EY, ez - 0.1, 0.12], [0.9, EY + 0.2, ez - 0.3, 0.1]] as const) moss(w, [x, y, z], r);

  const yaw = -1.02, dir: V3 = [Math.cos(yaw), 0, -Math.sin(yaw)], root: V3 = [-2.95, 5.25, J1 + 0.12]; ironArm(w, M(...root, 0, Math.atan2(dir[0], dir[2]), 0), 1.75, { rise: 0.62, thick: 0.022 });
  return raise("robes", {
    works: w, warp: settle, focus: { y: 4, distance: 12.5 },
    letters: [{ text: NAME, size: 0.3, w: 3.72, at: M(-0.1, 3.255, F + 0.352, 0.09) }],
    sign: {
      at: [root[0] + dir[0] * 0.98, root[1] - 0.02, root[2] + dir[2] * 0.98], yaw,
      build(b) {
        for (const s of [-1, 1]) chain(b, [s * 0.5, 0, 0], [s * 0.5, -0.2, 0], 0.024);
        const oval: [number, number][] = []; for (let i = 0; i < 28; i++) { const a = (i / 28) * 6.2832, c = Math.cos(a), s = Math.sin(a); oval.push([Math.sign(c) * Math.abs(c) ** 0.8 * 0.77, -0.71 + Math.sign(s) * Math.abs(s) ** 0.8 * 0.53]); } b.put(sawn(oval, 0.075, 0.016), "#1c2422", "timber");
        b.put(rod([...oval, oval[0]].map(([x, y]): V3 => [x * 0.985, -0.71 + (y + 0.71) * 0.985, 0]), 0.03, q ? 56 : 28, 5), BRASS, "brass");
        for (const z of [0.05, -0.05]) { // shears and a needle's thread
          for (const s of [-1, 1]) { b.put(sawn([[0, 0], [0.035, 0.02], [0.03, 0.3], [0, 0.4]], 0.014, 0.003, 1), "#a9adb0", "brass", M(0, -0.56, z, 0, s < 0 ? Math.PI : 0, s * -0.16)); b.put(rod([[0, 0, 0], [0.05, -0.05, 0], [0.12, -0.05, 0], [0.13, 0.02, 0], [0.07, 0.04, 0], [0, 0, 0]], 0.013, 14, 5), BRASS, "brass", M(0, -0.57, z, 0, s < 0 ? Math.PI : 0, 0)); } }
      },
      letters: [{ text: "MOONTHREAD", size: 0.15, w: 1.16, at: M(0, -0.75, 0.045), both: 0.09 }, { text: "& HEM", size: 0.15, w: 0.7, at: M(0, -0.95, 0.045), both: 0.09 }],
    },
    movers: [{ at: [0.05, EY + 1.72, J1 + 1.0], base: [0.1, 0.055, 0.03], tick: (g, t) => { g.rotation.z = 0.035 * Math.sin(t * 0.83); g.rotation.x = 0.03 * Math.sin(t * 0.71 + 1); g.rotation.y = 0.25 * Math.sin(t * 0.21); },
      build(b) { b.put(rod([[0.1, 0, 0], [0.1, -0.6, 0]], 0.011, 2, 5), "#7a6846", "cloth"); b.put(rod([[0.1, -0.6, 0], [0.12, -0.67, 0], [0.09, -0.72, 0], [0.06, -0.68, 0]], 0.013, 6, 5), IRON, "iron"); for (let i = 0; i < 5; i++) bolt(b, M(-0.32 + 0.1, -1.05 + Math.floor(i / 3) * 0.15, -0.14 + (i % 3) * 0.15 + (i > 2 ? 0.07 : 0), 0, 0, -Math.PI / 2), 0.68, 0.078, WOOLS[(i * 5 + 1) % 8], false); for (const x of [-0.12, 0.32]) b.put(rod([[x, -1.14, 0], [x, -1.04, 0.22], [x, -0.83, 0.12], [0.1, -0.7, 0], [x, -0.83, -0.14], [x, -1.04, -0.23], [x, -1.14, 0]], 0.011, 14, 4), "#7a6846", "cloth"); } }],
  });
}
