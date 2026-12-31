/** The Purring Cauldron: a low coaching inn grown up around a great copper still, whose steam keeps the animals warm. */
import { BufferAttribute, type Vector3 } from "three";
import type { Building, Quality } from "../contracts";
import { cage, cat, owl, rat, straw, toad } from "./beasts";
import { barge, chimney, flank } from "./frames";
import { ball, block, BOG, BRASS, IRON, LEAD, M, OAK, raise, rod, sawn, skin, smooth, SOOT, timber, turned, wall, Works, type Puff, type V3 } from "./kit";
import { bootScraper, bracket, casement, chain, gutter, ironArm, lantern, moss, plankDoor, quoins, slates, step } from "./parts";

const F = -1.3, WARM = "#ffcb94", SX = 2.35, SZ = -1.45;
const settle = (p: Vector3) => {
  const x = p.x, y = p.y; p.x += 0.02 * Math.sin(y * 0.8); p.z += 0.006 * Math.sin(x * 1.3) * smooth(0.5, 3, y);
  p.y -= smooth(1.6, 3.2, y) * (0.055 * Math.sin(x * 0.85 + 0.6) + 0.012 * x) + smooth(4.2, 7.2, y) * 0.34 * Math.cos((Math.min(4.3, Math.abs(x + 0.4)) / 4.3) * 1.5);
};
/** Copper with fire-dark patches, and verdigris running from its seams. */
function copper(pts: [number, number][], around: number, seams: number[]) {
  const g = turned(pts, around), p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), n = Math.sin(a * 5 + y * 3) * 0.5 + Math.sin(a * 13 - y * 7) * 0.3 + Math.sin(a * 29 + y * 2) * 0.2; let green = 0; for (const s of seams) if (y < s + 0.02) green = Math.max(green, Math.exp(-(s - y) * 5.5) * smooth(-0.25, 0.8, n)); const soot = smooth(1.75, 1.05, y + n * 0.16) * 0.55;
    const k = (1 - soot) * (0.86 + n * 0.16); c.set([(0.40 * (1 - green) + 0.085 * green) * k, (0.155 * (1 - green) + 0.15 * green) * k, (0.075 * (1 - green) + 0.115 * green) * k], i * 3);
  }
  g.setAttribute("color", new BufferAttribute(c, 3)); return g;
}

export function makePets(q: Quality): Building {
  const STO = "#6a6457", w = new Works(q, 47), fine = q > 0, inn = { inside: true } as const, WALL = "#5f594e", WASH = "#a3967b";
  const WX = -1.52, WWd = 1.62, wy = 0.92, wh = 1.42, DX = 0.27, AX = -3.42;
  /* ---------- rubble front ---------- */
  const arch = (x: number) => 2.05 + 0.32 * Math.sqrt(Math.max(0, 1 - (x / 0.66) ** 2));
  w.in(M(0, 0, F), () => {
    w.in(M(-1.55, 0, 0), () => w.put(wall(5.4, 3.15, [{ x: WX + 1.55, y: wy, w: WWd, h: wh }, { x: DX + 1.55, y: 0.18, w: 1.28, h: 2.3 }, { x: AX + 1.55, y: 0, w: 1.32, h: 2.05 }], { deep: 0.42, rough: 0.05, step: 0.36 }), WALL, "ashlar", undefined, { vary: 0 }));
    quoins(w, -4.25, 0.03, 0, 3.1, 1, STO); w.put(wall(0.6, 3.15, [], { rough: 0.04 }), WALL, "ashlar", M(3.95, 0, 0), { vary: 0 }); quoins(w, 4.25, 0.03, 0, 3.1, -1, STO);
    // stone heads and jambs, each one cut and set
    for (const [cx, half, top, n] of [[AX, 0.66, 2.05, 7]] as const) { for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + ((i + 0.5) / n) * Math.PI; w.put(sawn([[-0.105, 0], [0.105, 0], [0.145, 0.3], [-0.145, 0.3]], 0.3, 0.014, 1), STO, "rock", M(cx + Math.sin(a) * half, top + Math.cos(a) * 0.0 + Math.cos(a) * half * 0.5, 0.02, 0, 0, -a * 0.8), { vary: 0.35 }); } w.put(skin((u, v) => { const x = (u - 0.5) * 1.32; return [cx + x, top - 0.02 + v * (arch(x) - top + 0.02), -0.12]; }, 8, 1), "#0d0c0c", "plain", undefined, { inside: true }); for (const s of [-1, 1]) for (let j = 0; j < 6; j++) w.put(block(j % 2 ? 0.3 : 0.2, 0.33, 0.3, 0.018), STO, "rock", M(cx + s * (half + (j % 2 ? 0.13 : 0.08)), 0.17 + j * 0.345, 0.02), { vary: 0.35 }); }
    w.put(block(WWd + 0.5, 0.24, 0.3, 0.025), STO, "rock", M(WX, wy + wh + 0.12, 0.03)); for (const s of [-1, 1]) for (let j = 0; j < 4; j++) w.put(block(j % 2 ? 0.28 : 0.18, 0.34, 0.24, 0.02), STO, "rock", M(WX + s * (WWd / 2 + (j % 2 ? 0.13 : 0.08)), wy + 0.18 + j * 0.355, 0.015), { vary: 0.35 });
    if (fine) for (let x = -4.1; x < 1.0; x += 0.48 + w.r() * 0.2) if (Math.abs(x - DX) > 0.85 && Math.abs(x - AX) > 0.95) w.put(block(0.42 + w.r() * 0.1, 0.26 + w.r() * 0.1, 0.2, 0.05), SOOT, "rock", M(x, 0.14, 0.05, 0, (w.r() - 0.5) * 0.1, (w.r() - 0.5) * 0.06), { vary: 0.4 });
  });
  /* window of cages, with the cat on its sill */
  casement(w, F, { x: WX, y: wy, w: WWd, h: wh, nx: 3, ny: 2, mode: 0, cell: [0.15, 0.2], recess: 0.2, sill: false }); w.put(block(WWd + 0.42, 0.13, 0.52, 0.03), STO, "rock", M(WX, wy - 0.05, F + 0.12, 0.04)); for (const s of [-1, 1]) bracket(w, [WX + s * 0.72, wy - 0.12, F + 0.02], 0.26, 0.3, 0.14, STO, "rock");
  cat(w, [WX + 0.38, wy + 0.02, F + 0.13], 0.1, 1.12, "#66574a", { pale: "#b5a488" });
  w.put(block(WWd + 0.5, 0.06, 1.4, 0.004), "#4a3626", "timber", M(WX, wy + 0.02, F - 0.95), inn); w.put(block(WWd + 1.1, 2.3, 0.05, 0.002), "#6b5a43", "plaster", M(WX, 1.7, F - 1.62), inn); for (const s of [-1, 1]) w.put(block(0.05, 2.3, 1.3, 0.002), "#5b4a36", "timber", M(WX + s * 1.12, 1.7, F - 1.0), inn); w.put(block(WWd + 1.1, 0.05, 1.4, 0.002), "#2b1f18", "timber", M(WX, 2.62, F - 0.95), inn);
  w.beam([WX - 1.05, 1.62, F - 1.42], [WX + 1.05, 1.62, F - 1.42], 0.045, 0.4, OAK, { ...inn, parts: 1 });
  // the stock, out of its cages and up at the glass: a wakeful owl on a stump, a toad, a rat, and a kitten in a basket
  const by = wy + 0.05, bz = F - 0.52, box = (x: number, z: number, W: number, h: number) => { w.put(block(W, h, 0.3, 0.008), "#5b432f", "timber", M(x, by + h / 2, z), inn); for (const y of [0.03, h - 0.03]) w.put(block(W + 0.012, 0.02, 0.312, 0.003), IRON, "iron", M(x, by + y, z), inn); };
  w.put(turned([[0.13, 0], [0.105, 0.04], [0.095, 0.2], [0.11, 0.3], [0, 0.3]], 12), "#6a5238", "bark", M(WX - 0.55, by, bz), inn); owl(w, [WX - 0.55, by + 0.3, bz], 0.18, 1.35, "#a08a6a", { ...inn, pale: "#e2d6ba", tufts: true, awake: true });
  box(WX - 0.12, bz, 0.4, 0.27); toad(w, [WX - 0.13, by + 0.27, bz + 0.01], 0.22, 1.25, "#7d7a4c", { ...inn, pale: "#cfc596" });
  box(WX + 0.23, bz - 0.12, 0.28, 0.4); rat(w, [WX + 0.22, by + 0.4, bz - 0.08], -0.2, 1.2, "#8d8478", { ...inn, pale: "#ddd3c0" });
  box(WX + 0.6, bz, 0.46, 0.26); w.put(turned([[0, 0], [0.2, 0], [0.235, 0.05], [0.245, 0.09], [0.225, 0.09], [0.2, 0.035], [0, 0.03]], 18), "#6f5233", "cloth", M(WX + 0.6, by + 0.26, bz), inn); cat(w, [WX + 0.6, by + 0.29, bz], 0.35, 0.82, "#b08a5c", { ...inn, pale: "#e6dac2", phase: 2.7 }); cage(w, [WX - 0.62, 1.65, F - 1.4], 0.2, 0.5, { ...inn, hold: "owl", coat: "#7a6a54", seed: 3.1 }); cage(w, [WX + 0.02, 1.65, F - 1.4], 0.19, 0.42, { ...inn, hold: "cat", coat: "#3a3431", seed: 4.2 }); cage(w, [WX + 0.62, 1.65, F - 1.4], 0.2, 0.5, { ...inn, hold: "owl", coat: "#4a3a2c", seed: 5.0 });
  if (fine) { straw(w, [WX, wy + 0.05, F - 0.6], 0.85, 0.4, q === 2 ? 170 : 60, inn); for (let i = 0; i < 0; i++) w.put(turned([[0.045, 0], [0.05, 0.03], [0.045, 0.11], [0.03, 0.13], [0.034, 0.15], [0, 0.15]], 9), ["#5a4a30", "#3b4a42", "#6b5a3c", "#4a2f26", "#54503f"][i], "glaze", M(WX + 0.62 + (i % 3) * 0.11, wy + 0.05, F - 0.45 - (i > 2 ? 0.13 : 0)), inn); }
  w.put(turned([[0.15, 0], [0.14, 0.02], [0.05, 0.1], [0.012, 0.13], [0.012, 0.3], [0, 0.3]], 14), "#6d5a38", "brass", M(WX + 0.02, 2.28, F - 0.62), { ...inn, ghost: true }); w.put(turned([[0, -0.08], [0.03, -0.05], [0.036, 0], [0, 0.04]], 8), "#ffffff", "glaze", M(WX + 0.02, 2.27, F - 0.62), { glow: [8, 4.3, 1.6], ghost: true, vary: 0 }); w.light([WX + 0.02, 2.14, F - 0.6], WARM, 5.2, 3.2); w.light([WX - 0.15, 1.75, F - 0.12], WARM, 1.9, 1.9); w.light([WX + 0.1, 1.7, F - 1.0], "#ffe0b8", 1.2, 1.3); w.torch([WX, 1.2, F + 1.0], 3.4);

  /* door */
  plankDoor(w, M(DX, 0.22, F - 0.09), { w: 0.96, h: 2.04, color: "#4a2c26", frame: OAK, hinge: -1, light: true }); step(w, M(DX, 0, F + 0.4), 1.7, 0.23, 0.66, "#67625a"); bootScraper(w, DX - 0.98, 0, F + 0.56);
  // a gilded board under the eaves
  w.in(M(-0.98, 2.78, F + 0.16, 0.1, 0, 0, 0.88), () => { w.put(block(3.6, 0.36, 0.07, 0.014), "#1f1a16", "timber", undefined, { vary: 0 }, true); w.beam([-1.85, 0.2, 0.03], [1.85, 0.2, 0.03], 0.05, 0.14, BOG, { parts: 2 }); w.beam([-1.82, -0.2, 0.02], [1.82, -0.2, 0.02], 0.045, 0.1, BOG, { parts: 2 }); for (const s of [-1, 1]) w.put(block(0.05, 0.46, 0.13, 0.01), IRON, "iron", M(s * 1.72, 0, 0.0)); }); w.light([-0.72, 2.45, F + 0.95], WARM, 0.9, 2.6);

  /* ---------- the stable arch: perches and hanging wicker ---------- */
  w.in(M(AX, 0, F), () => {
    w.put(block(2.1, 2.9, 0.05, 0.002), "#54483a", "ashlar", M(0, 1.45, -1.9), inn); for (const s of [-1, 1]) w.put(block(0.05, 2.9, 1.5, 0.002), "#54483a", "ashlar", M(s * 0.95, 1.45, -1.15), inn); w.put(block(2.0, 0.04, 2.2, 0.002), "#4a4238", "rock", M(0, 0.02, -0.9), inn); w.put(block(2.0, 0.05, 1.6, 0.002), "#2b1f18", "timber", M(0, 2.65, -1.1), inn);
    w.beam([-0.9, 1.55, -1.1], [0.9, 1.55, -1.1], 0.055, 0.055, OAK, { ...inn, parts: 1 }); owl(w, [-0.32, 1.58, -1.1], 0.2, 1.15, "#6b543c", { ...inn, tufts: true }); owl(w, [0.05, 1.58, -1.1], -0.1, 0.95, "#8b7d68", { ...inn, pale: "#c2b69c" }); owl(w, [0.36, 1.58, -1.12], -0.3, 1.05, "#4a3a2c", inn);
    cage(w, [-0.33, 0.04, -0.75], 0.28, 0.66, { ...inn, hold: "cat", coat: "#6b5a48", seed: 6.1 }); cage(w, [0.3, 0.04, -0.95], 0.25, 0.72, { ...inn, hold: "owl", coat: "#7a6a54", seed: 7.7 }); straw(w, [0, 0.04, -0.55], 0.7, 0.55, fine ? 140 : 30, inn);
    w.light([0.05, 2.15, -0.62], WARM, 5.2, 3); w.put(turned([[0, -0.07], [0.03, -0.04], [0.035, 0], [0, 0.05]], 8), "#ffffff", "glaze", M(0.05, 2.28, -0.62), { glow: [7, 3.7, 1.4], ghost: true, vary: 0 }); w.put(turned([[0.13, 0], [0.12, 0.02], [0.04, 0.09], [0.01, 0.35]], 12), "#6d5a38", "brass", M(0.05, 2.3, -0.62), { ...inn, ghost: true });
  });
  ironArm(w, M(-2.52, 2.5, F + 0.05), 0.5, { rise: 0.32 }); lantern(w, [-2.52, 2.47, F + 0.48], { size: 1.05, power: 11 });
  if (fine) { // crates and a perch on the pavement
    w.put(turned([[0.2, 0], [0.24, 0.12], [0.255, 0.3], [0.24, 0.48], [0.2, 0.6], [0.18, 0.6], [0, 0.57]], 14), "#5b4230", "timber", M(-2.52, 0.02, F + 0.32)); for (const y of [0.1, 0.5]) w.put(turned([[0.236 + (y === 0.1 ? 0 : 0.004), 0], [0.25, 0.0], [0.25, 0.045], [0.238, 0.045]], 14), IRON, "iron", M(-2.52, y, F + 0.32)); cage(w, [-2.52, 0.62, F + 0.32], 0.19, 0.46, { hold: "owl", coat: "#6b543c", seed: 8.2 });
    for (const [x, y, z, r] of [[-4.1, 0.02, F + 0.25, 0.13], [0.98, 0.02, F + 0.32, 0.1], [-0.55, 0.02, F + 0.3, 0.1], [-2.15, 0.03, F + 0.3, 0.11], [WX - 0.7, wy + 0.03, F + 0.18, 0.05]]) moss(w, [x, y, z], r);
  }

  /* ---------- the great still ---------- */
  const R = 0.98, ar = [18, 30, 44][q];
  w.in(M(SX, 0, SZ), () => {
    const drum = wallRing(R + 0.13, 1.12, ar); w.put(drum, "#58433a", "brick", undefined, { vary: 0 }); w.put(turned([[R + 0.2, 0], [R + 0.2, 0.16], [R + 0.12, 0.2]], ar), SOOT, "rock"); w.put(turned([[R + 0.12, 1.08], [R + 0.22, 1.1], [R + 0.22, 1.2], [R - 0.05, 1.23]], ar), SOOT, "rock");
    w.put(copper([[0.6, 1.12], [R * 0.93, 1.2], [R * 0.995, 1.36], [R, 1.6], [R * 0.985, 1.96], [R * 0.975, 2.28], [R * 1.0, 2.31], [R * 1.0, 2.36], [R * 0.965, 2.39], [R * 0.93, 2.58], [R * 0.80, 2.8], [R * 0.60, 2.98], [R * 0.47, 3.08], [R * 0.49, 3.11], [R * 0.49, 3.16], [R * 0.45, 3.19], [R * 0.52, 3.32], [R * 0.59, 3.5], [R * 0.55, 3.7], [R * 0.4, 3.9], [R * 0.24, 4.05], [R * 0.17, 4.2]], ar, [2.28, 3.08, 1.6, 3.7]), "#ffffff", "brass", undefined, { vary: 0 });
    const bolts = [10, 28, 44][q]; for (const [y, r] of [[2.335, R * 1.0], [3.135, R * 0.49], [1.6, R * 1.0]]) for (let i = 0; i < bolts * (r < 0.6 ? 0.55 : 1); i++) { const a = (i / (bolts * (r < 0.6 ? 0.55 : 1))) * 6.2832; if (Math.cos(a) > -0.25) w.put(ball(0.017, 5, 3), "#7d4a30", "brass", M(Math.sin(a) * r, y, Math.cos(a) * r, 0, a, 0, 1, 1, 0.7), { ghost: true }); }
    // swan neck, running back to the condenser in the roof
    w.put(rod([[0, 4.15, 0], [0.02, 4.55, 0], [-0.15, 4.92, -0.05], [-0.55, 5.03, -0.25], [-0.95, 4.85, -0.6], [-1.2, 4.4, -1.0]], 0.165, [10, 18, 28][q], [7, 10, 14][q], (u) => 1.05 - u * 0.35), "#8a5236", "brass"); for (const [x, y, z, r] of [[0.0, 4.32, 0, 0.0], [-0.55, 5.03, -0.25, 1.2]]) w.put(turned([[0.17, -0.035], [0.2, -0.035], [0.2, 0.035], [0.17, 0.035]], 14), BRASS, "brass", M(x, y, z, 0, r ? 0.4 : 0, r));
    // gauge, tap and try-cocks at eye level
    w.in(M(-0.3, 1.98, 0, 0, -0.3, 0), () => { w.in(M(0, 0, R - 0.0), () => { w.put(turned([[0.1, 0], [0.145, 0.01], [0.15, 0.05], [0.125, 0.065], [0.12, 0.05], [0, 0.05]], 20), BRASS, "brass", M(0, 0, 0, Math.PI / 2)); w.put(turned([[0, 0], [0.118, 0], [0.118, 0.004], [0, 0.004]], 18), "#b5a682", "paper", M(0, 0, 0.05, Math.PI / 2), { glow: [0.35, 0.19, 0.07] }); w.put(timber([0, 0, 0.058], [0.06, 0.07, 0.058], 0.009, 0.004, { c: 0.001 }), "#1a1512", "iron", undefined, { ghost: true }); if (fine) for (let i = 0; i < 9; i++) { const a = -2.2 + i * 0.55; w.put(timber([Math.sin(a) * 0.085, Math.cos(a) * 0.085, 0.056], [Math.sin(a) * 0.106, Math.cos(a) * 0.106, 0.056], 0.006, 0.003, { c: 0.001 }), "#1a1512", "iron", undefined, { ghost: true }); } }); });
    w.in(M(0, 1.42, 0, 0, 0.42, 0), () => { w.put(turned([[0.05, 0], [0.055, 0.03], [0.03, 0.04], [0.028, 0.16], [0.045, 0.17], [0.045, 0.21], [0, 0.21]], 10), BRASS, "brass", M(0, 0, R - 0.02, Math.PI / 2)); w.put(rod([[0, 0, R + 0.16], [0, -0.05, R + 0.21], [0, -0.13, R + 0.21]], 0.02, 5, 7), BRASS, "brass"); w.beam([-0.06, 0.07, R + 0.13], [0.06, 0.07, R + 0.13], 0.018, 0.018, BRASS, { mat: "brass", parts: 1 }); });
    if (fine) w.put(rod([[-0.86, 1.3, 0.52], [-1.06, 1.45, 0.62], [-1.08, 2.1, 0.62], [-1.05, 2.7, 0.55], [-0.95, 2.95, 0.4], [-0.66, 2.96, 0.3]], 0.03, 20, 7), "#8a5236", "brass");
    // fire door
    w.in(M(0, 0, 0, 0, -0.16, 0), () => { const z = R + 0.13; w.put(sawn([[-0.34, 0], [0.34, 0], [0.34, 0.36], [0.24, 0.55], [0, 0.63], [-0.24, 0.55], [-0.34, 0.36]], 0.14, 0.015, 3), "#8a8271", "rock", M(0, 0.24, z - 0.02)); w.put(sawn([[-0.25, 0], [0.25, 0], [0.25, 0.3], [0.17, 0.45], [0, 0.5], [-0.17, 0.45], [-0.25, 0.3]], 0.02, 0.002, 3), "#0c0807", "plain", M(0, 0.29, z + 0.056), { glow: [1.6, 0.36, 0.05] });
      for (let i = 0; i < (fine ? 26 : 10); i++) { const x = (w.r() - 0.5) * 0.44, y = w.r() * 0.13; w.put(ball(0.03 + w.r() * 0.025, 5, 4), w.r() < 0.35 ? "#1a1311" : "#ffffff", "bark", M(x, 0.32 + y, z + 0.075 - y * 0.2), { ghost: true, glow: w.r() < 0.35 ? [0.7, 0.2, 0.04] : [2.6 + w.r() * 1.6, 0.55 + w.r() * 0.45, 0.07], vary: 0.6 }); } for (let i = 0; i < 6; i++) w.put(timber([-0.21 + i * 0.084, 0.29, z + 0.1], [-0.21 + i * 0.084, 0.29 + 0.46 - Math.abs(i - 2.5) * 0.05, z + 0.1], 0.016, 0.016, { c: 0.004 }), IRON, "iron", undefined, { ghost: true }); w.put(timber([-0.25, 0.5, z + 0.1], [0.25, 0.5, z + 0.1], 0.024, 0.02, { c: 0.004 }), IRON, "iron", undefined, { ghost: true }); w.put(block(0.8, 0.05, 0.34, 0.012), IRON, "iron", M(0, 0.235, z + 0.12)); w.light([0, 0.55, z + 0.34], "#ff9a4a", 1.7, 2.6); w.torch([0, 0.62, z + 0.6], 7); });
    if (fine) for (let i = 0; i < 11; i++) w.put(turned([[0, 0], [0.05, 0], [0.056, 0.02], [0.05, 0.42], [0, 0.42]], 7), i % 3 ? "#54402e" : "#6b5136", "bark", M(-1.0 + (i % 4) * 0.1 + Math.floor(i / 4) * 0.05, 0.08 + Math.floor(i / 4) * 0.09, 1.18, Math.PI / 2, 0, 0), { vary: 0.4 });
    w.light([0, 3.4, 1.25], WARM, 1.5, 2.6);
  });
  /* the still house: oak frame, open front, its own gable */
  const gz = F + 0.62, gy = 4.42, gh = 1.38, pk = 1.75; w.in(M(SX, 0, 0), () => {
    for (const s of [-1, 1]) { w.beam([s * gh, 0.3, gz], [s * gh, gy, gz], 0.2, 0.2, OAK); w.put(block(0.36, 0.32, 0.36, 0.03), STO, "rock", M(s * gh, 0.16, gz)); w.beam([s * gh, 3.35, gz], [s * (gh - 0.72), gy - 0.02, gz], 0.14, 0.13, OAK); w.beam([s * gh, gy, gz + 0.2], [s * gh, gy, -3.4], 0.18, 0.2, OAK); w.beam([s * gh, 3.05, gz], [s * gh, 3.05, F], 0.14, 0.16, OAK, { parts: 1 }); }
    w.beam([-gh - 0.16, gy, gz], [gh + 0.16, gy, gz], 0.22, 0.2, OAK); w.beam([0, gy + 0.1, gz], [0, gy + pk - 0.1, gz], 0.15, 0.13, OAK); for (const s of [-1, 1]) w.beam([s * 0.95, gy + 0.1, gz - 0.01], [s * 0.1, gy + 0.85, gz - 0.01], 0.12, 0.1, OAK);
    // louvres let the steam out
    for (let i = 0; i < (fine ? 8 : 4); i++) { const y = gy + 0.2 + i * (fine ? 0.17 : 0.34), W = (gh + 0.12) * (1 - (y - gy) / pk) * 2 - 0.12; if (W > 0.15) w.put(block(W, 0.022, 0.17, 0.004), "#54402e", "timber", M(0, y, gz - 0.1, 0.62), { vary: 0.4 }, true); }
    w.put(block(gh * 2 + 0.3, 0.04, 2.0, 0.002), "#1b1512", "timber", M(0, gy + 0.08, gz - 1.7)); w.put(wall(gh * 2, 4.4, [], { step: 0.6 }), "#5a5044", "ashlar", M(0, 0, -2.75), { inside: true }); for (const s of [-1, 1]) w.put(block(0.1, 4.4, 1.5, 0.01), "#5a5044", "ashlar", M(s * (gh + 0.0), 2.2, -2.05), { inside: true });
    const half = gh + 0.36, rise = pk + 0.42, l = Math.hypot(half, rise), c = half / l, k = rise / l; for (const s of [-1, 1]) slates(w, { from: [s * half, gy - 0.3, gz + 0.36], u: [0, 0, -1], v: [-s * c, k, 0], n: [s * k, c, 0], long: 4.2, high: l, seed: 90 + s, sag: (u) => 0.06 * Math.sin(u * Math.PI) }); w.in(M(0, gy - 0.28, 0), () => barge(w, half, rise, gz + 0.3, OAK, 0.2)); w.put(rod([[0, gy + rise - 0.24, gz + 0.38], [0, gy + rise - 0.26, gz - 1.5], [0, gy + rise - 0.24, gz - 3.7]], 0.085, 6, 7), LEAD, "iron");
    w.in(M(0, gy + rise - 0.3, -2.0), () => { w.put(turned([[0.2, 0], [0.19, 0.5], [0.24, 0.53], [0.24, 0.58], [0.18, 0.6]], 14), "#7d4a30", "brass"); w.put(turned([[0.36, 0.72], [0.34, 0.75], [0.1, 0.95], [0.03, 1.05], [0.02, 1.25], [0, 1.26]], 14), "#4f6f63", "brass"); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; w.put(timber([Math.sin(a) * 0.2, 0.55, Math.cos(a) * 0.2], [Math.sin(a) * 0.29, 0.76, Math.cos(a) * 0.29], 0.02, 0.02), IRON, "iron", undefined, { ghost: true }); } });
  });

  /* ---------- the big sagging roof ---------- */
  const ey = 3.08, ez = F + 0.62, RY = 7.15, RZ = -4.25, run = ez - RZ, L = Math.hypot(run, RY - ey), up = (RY - ey) / L, out = run / L, EYES = [-1.95, 0.05];
  slates(w, { from: [-4.62, ey - 0.06, ez], u: [1, 0, 0], v: [0, up, -out], n: [0, out, up], long: 9.2, high: L, seed: 83, sag: (u, v) => 0.13 * Math.sin(v * Math.PI) * (0.6 + 0.4 * Math.sin(u * 7)) + 0.05 * Math.sin(u * 13) * (1 - v), keep: (u, v) => !(Math.abs(u - 4.62 - SX) < gh + 0.1 && v < 2.5) && !EYES.some((x) => Math.abs(u - 4.62 - x) < 0.42 && v > 1.3 && v < 2.05) });
  if (fine) slates(w, { from: [4.58, ey - 0.06, RZ - run], u: [-1, 0, 0], v: [0, up, out], n: [0, out, -up], long: 9.2, high: L, seed: 84, big: 2 });
  w.put(rod([[-4.7, RY + 0.05, RZ], [-2.4, RY, RZ], [0, RY + 0.02, RZ], [2.4, RY, RZ], [4.65, RY + 0.05, RZ]], 0.11, 14, 7), LEAD, "iron"); w.beam([-4.45, ey - 0.13, F + 0.12], [0.9, ey - 0.13, F + 0.12], 0.16, 0.18, BOG);
  if (fine) for (let i = 0; i < 13; i++) { const x = -4.3 + i * 0.42; w.beam([x, ey - 0.13, F - 0.05], [x, ey - 0.16, ez - 0.06], 0.09, 0.11, OAK, { parts: 1 }); } gutter(w, [-4.66, ey - 0.15, ez + 0.04], [0.88, ey - 0.2, ez + 0.04], { x: -4.42, to: 0.15, z: F + 0.12 });
  // two round attic lights, side by side. Whoever sleeps up there keeps blinking.
  for (const x of EYES) w.in(M(x, 4.52, ez - 0.72), () => {
    const r = 0.47; w.put(skin((u, v) => { const a = -1.95 + u * 3.9, k = r + 0.16 + 0.035 * Math.sin(v * 9); return [Math.sin(a) * k * 1.06, Math.cos(a) * k + 0.02 + 0.05 * (1 - v), 0.2 - v * 1.75]; }, [9, 14, 20][q], fine ? 9 : 3), "#454b52", "iron"); w.put(skin((u, v) => { const a = -1.95 + u * 3.9, k = r + 0.08 + v * 0.1; return [Math.sin(a) * k * 1.05, Math.cos(a) * k + 0.05, 0.2]; }, 20, 1), OAK, "timber");
    const n = fine ? 11 : 7; for (let i = 0; i < n; i++) { const a0 = (i / n) * 6.2832, a1 = ((i + 1) / n) * 6.2832; w.put(timber([Math.sin(a0) * r, Math.cos(a0) * r, 0.06], [Math.sin(a1) * r, Math.cos(a1) * r, 0.06], 0.13, 0.17, { parts: 1 }), OAK, "timber", undefined, { vary: 0.3 }); }
    w.pane({ at: M(0, 0, 0.03), w: r * 2 - 0.06, h: r * 2 - 0.06, mode: 2, cell: [0.12, 0.15], diamond: true, round: true, seed: 6 }); w.put(turned([[0, 0], [r, 0], [r, 0.02], [0, 0.02]], 18), "#0a0a0b", "plain", M(0, 0, -0.06, Math.PI / 2)); w.beam([0, -r, 0.05], [0, r, 0.05], 0.045, 0.07, BOG, { parts: 1 }); w.beam([-r, 0.03, 0.05], [r, 0.03, 0.05], 0.04, 0.065, BOG, { parts: 1 }); w.put(block(1.3, 0.05, 0.34, 0.01), LEAD, "iron", M(0, -r - 0.12, 0.05, 0.3)); w.light([0, 0, 0.5], WARM, 0.35, 1.5);
  });
  for (const s of [-1, 1] as const) { flank(w, s * 4.25, 0, F + 0.02, -7.1, 3.2, s, [], { stone: true }); w.in(M(s * 4.3, ey, RZ, 0, (s * Math.PI) / 2, 0), () => { const g = run - 0.5, rise = RY - ey - 0.2; w.put(wall(g * 2, rise, [{ x: 0.1, y: 0.75, w: 0.8, h: 0.9 }], { step: 0.6, top: (x) => rise * (1 - Math.abs(x) / g) }), WASH, "plaster", undefined, { vary: 0 }); casement(w, 0, { x: 0.1, y: 0.75, w: 0.8, h: 0.9, nx: 2, mode: 1, diamond: true, sill: BOG, seed: 60 + s }); w.beam([-g, 0.08, 0.03], [g, 0.08, 0.03], 0.2, 0.15, BOG); w.beam([0, 1.75, 0.03], [0, rise - 0.2, 0.03], 0.16, 0.12, BOG); for (const e of [-1, 1]) { w.beam([e * 0.62, 0.1, 0.03], [e * 0.62, 2.2, 0.03], 0.15, 0.12, BOG); w.beam([e * g * 0.75, 0.15, 0.02], [e * 0.7, 1.9, 0.02], 0.13, 0.1, BOG); } w.in(M(0, -0.1, 0), () => barge(w, run, RY - ey + 0.05, 0.3, BOG, 0.24)); }); }
  chimney(w, [-3.3, 5.3, -4.5], 1.15, 0.85, 3.6, 3); if (fine) for (const [x, z] of [[-4.2, 0.2], [-2.9, 0.35], [-0.9, 0.15], [0.6, 0.4], [-3.6, 1.0]]) moss(w, [x, ey + z * 1.08, ez - z * 0.86], 0.13, 0.5);

  const puffs: Puff[] = []; for (let i = 0; i < (fine ? 15 : 7); i++) puffs.push({ at: [SX - 0.05, 6.95, -2.0], go: [0.8, 3.0, 0.25], size: 1.05, seed: (i * 0.618) % 1, rate: 0.1, warm: 0.12 }); for (let i = 0; i < (fine ? 7 : 3); i++) puffs.push({ at: [SX - 1.05, 2.9, SZ + 0.55], go: [-0.35, 0.8, 0.35], size: 0.34, seed: (i * 0.618 + 0.3) % 1, rate: 0.3, warm: 0.8 });
  const yaw = 1.02, dir: V3 = [-Math.cos(yaw), 0, Math.sin(yaw)], root: V3 = [SX + gh, 4.12, gz + 0.12]; ironArm(w, M(...root, 0, Math.atan2(dir[0], dir[2]), 0), 1.75, { rise: 0.6, thick: 0.022 });
  return raise("pets", {
    works: w, warp: settle, focus: { y: 3.4, distance: 12 }, puffs,
    letters: [{ text: "THE PURRING CAULDRON", size: 0.25, w: 2.82, at: M(-0.98, 2.783, F + 0.206, 0.1) }],
    sign: {
      at: [root[0] + dir[0] * 0.98, root[1] - 0.02, root[2] + dir[2] * 0.98], yaw,
      build(b) {
        for (const s of [-1, 1]) chain(b, [s * 0.5, 0, 0], [s * 0.5, -0.2, 0], 0.024); b.put(sawn([[-0.74, -0.24], [-0.4, -0.2], [0, -0.13], [0.4, -0.2], [0.74, -0.24], [0.78, -0.3], [0.78, -1.1], [0.72, -1.16], [-0.72, -1.16], [-0.78, -1.1], [-0.78, -0.3]], 0.075, 0.016), "#221c18", "timber");
        // a sitting cat, cut from sheet brass
        const c: [number, number][] = [[-0.12, 0], [0.13, 0], [0.24, 0.02], [0.27, 0.07], [0.22, 0.09], [0.14, 0.07], [0.145, 0.16], [0.1, 0.26], [0.07, 0.3], [0.085, 0.36], [0.08, 0.44], [0.04, 0.405], [-0.005, 0.405], [-0.045, 0.44], [-0.05, 0.35], [-0.035, 0.29], [-0.07, 0.2], [-0.09, 0.08]]; for (const s of [1, -1]) b.put(sawn(c, 0.02, 0.005, 1), BRASS, "brass", M(-0.03 * s, -0.7, 0.048 * s, 0, s < 0 ? Math.PI : 0, 0));
        for (const x of [-0.75, 0.75]) b.beam([x, -0.28, 0], [x, -1.12, 0], 0.045, 0.11, IRON, { mat: "iron", parts: 1 });
      },
      letters: [{ text: "PURRING", size: 0.13, w: 0.86, at: M(0, -0.8, 0.045), both: 0.09 }, { text: "CAULDRON", size: 0.16, w: 1.3, at: M(0, -0.99, 0.045), both: 0.09 }],
    },
  });
}
/** Brick laid in a ring. */
function wallRing(r: number, h: number, around: number) { return turned([[r, 0], [r, h * 0.33], [r, h * 0.66], [r, h]], around); }
