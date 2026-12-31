/** The Evening Cinder: a soot-black brick print works, its iron press turning behind the big window. */
import { lettering } from "../shops/kit";
import { CanvasTexture, DoubleSide, Group, InstancedBufferAttribute, Mesh, PlaneGeometry, RepeatWrapping, SRGBColorSpace, Vector3, CatmullRomCurve3 } from "three";
import type { Building, Quality } from "../contracts";
import { toyOwn } from "../toy";
import {
  signBoard, signLamps, at, Bag, ball, block, C, chain, chance, cog, disposeTree, douse, fabric, instances, lantern, lathe, letters, lightAt, opening, Panes, patch, Poser, Puffs, raise, ring, rivets, rod, segsFor, shape, slab, slates, solid, stray, sweep, voussoirs, Welcome, Works,
  type P3, type Puff,
} from "./kit";

const F = -0.75, HW = 4.25, EAVES = 6.5, PEAK = 9.3;
/** The three openings: the press window, the door, the counting-house window. */
const BIG = { x: -1.55, w: 3.3, y0: 0.72, spring: 3.35, rise: 0.75 }, DOOR = { x: 1.42, w: 1.3, y0: 0, spring: 2.5, rise: 0.5 }, SIDE = { x: 3.15, w: 1.15, y0: 1.0, spring: 3.05, rise: 0.42 };

/** One sheet of tonight's edition, with a second page below it. Headlines read; the columns are only texture. */
function newsprint() {
  const c = document.createElement("canvas"); c.width = 512; c.height = 1024;
  const g = c.getContext("2d");
  if (g) {
    g.fillStyle = "#d3c29c"; g.fillRect(0, 0, 512, 1024);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${i % 2 ? "90,64,34" : "230,214,176"},${0.02 + chance(i) * 0.05})`; g.beginPath(); g.arc(chance(i * 3) * 512, chance(i * 5) * 1024, 8 + chance(i * 7) * 46, 0, 7); g.fill(); }
    const ink = "#1c1712", serif = "Georgia, 'Times New Roman', serif";
    g.textAlign = "center"; g.textBaseline = "middle";
    const text = (s: string, y: number, size: number, wide = 460) => { g.font = `bold ${size}px ${serif}`; g.fillStyle = ink; g.fillText(s, 256, y, wide); };
    const column = (x: number, y: number, w: number, n: number, seed: number) => { g.fillStyle = "rgba(28,23,18,.74)"; for (let i = 0; i < n; i++) { let k = x; const end = x + w - (i % 7 === 6 ? w * 0.5 : 0); while (k < end) { const l = 6 + chance(seed + i * 13 + k) * 20; g.fillRect(k, y + i * 9, Math.min(l, end - k), 3.6); k += l + 4; } } };
    const plate = (x: number, y: number, w: number, h: number, seed: number) => { g.fillStyle = "#8f7f60"; g.fillRect(x, y, w, h); g.strokeStyle = ink; for (let i = 0; i < 70; i++) { const u = i / 70, d = 0.5 + 0.5 * Math.sin(u * 9 + seed); g.lineWidth = 0.5 + d * 2.6; g.beginPath(); g.moveTo(x, y + u * h); g.bezierCurveTo(x + w * 0.3, y + u * h - 16 * d, x + w * 0.7, y + u * h + 18 * d, x + w, y + u * h); g.stroke(); } g.fillStyle = ink; g.beginPath(); g.moveTo(x + w * 0.12, y + h); g.lineTo(x + w * 0.2, y + h * 0.5); g.lineTo(x + w * 0.34, y + h * 0.28); g.lineTo(x + w * 0.46, y + h * 0.55); g.lineTo(x + w * 0.62, y + h * 0.42); g.lineTo(x + w * 0.82, y + h * 0.66); g.lineTo(x + w * 0.9, y + h); g.fill(); g.lineWidth = 3; g.strokeRect(x, y, w, h); };
    text("THE EVENING CINDER", 46, 50); g.fillRect(24, 80, 464, 3); g.fillRect(24, 87, 464, 1.5); text("LATE EDITION", 100, 15); g.fillRect(24, 112, 464, 1.5);
    text("GREEN FIRE AT THE VAULT", 142, 36); column(26, 176, 142, 34, 1); plate(182, 178, 304, 196, 2); column(182, 388, 145, 11, 5); column(341, 388, 145, 11, 9);
    g.fillStyle = ink; g.fillRect(0, 510, 512, 4); text("OWLS LATE AGAIN", 552, 46); g.fillRect(24, 584, 464, 2); plate(26, 602, 206, 150, 5); column(248, 604, 116, 42, 11); column(374, 604, 112, 42, 17); column(26, 768, 206, 24, 23);
  }
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** The press: cast side frames, three cylinders, a gear train and a flywheel. Origin on the floor, 2.6 m wide. */
function press(q: Quality) {
  const n = segsFor(q), W = new Works(), u = W.up, green = "#22302a", red = "#51302a";
  const cheek = shape([[-0.95, 0], [-0.55, 0], [-0.45, 0.22], [0.45, 0.22], [0.55, 0], [0.95, 0], [0.82, 0.4], [0.62, 0.7], [0.72, 1.3], [0.55, 1.75], [0.28, 2.0], [0.2, 2.35], [-0.2, 2.35], [-0.28, 2.0], [-0.55, 1.75], [-0.72, 1.3], [-0.62, 0.7], [-0.82, 0.4]],
    [Array.from({ length: 14 }, (_, i): [number, number] => { const a = (i / 14) * -Math.PI * 2; return [Math.cos(a) * 0.3, 0.62 + Math.sin(a) * 0.2]; })]);
  for (const s of [-1, 1]) {
    u.add(slab(cheek, 0.12, 0.018, 4), green, at(s * 1.18 + 0.06, 0, 0, 0, Math.PI / 2), "iron", 1.5);
    for (const [y, r] of [[1.0, 0.17], [1.62, 0.14], [2.12, 0.1]] as const) { u.add(lathe([[0, 0], [r, 0], [r, 0.05], [r * 0.6, 0.08], [0, 0.09]], n(14, 8)), C.brass, at(s * 1.25, y, 0, 0, 0, -s * Math.PI / 2), "brass"); }
    for (let i = 0; i < 6; i++) u.add(ball(0.024, 0.024, 0.024, 6), "#4a4640", at(s * 1.25, 0.34 + i * 0.09, 0.62 - i * 0.028), "iron");
  }
  for (const [y, z] of [[0.3, 0.42], [0.3, -0.42], [2.28, 0]] as const) u.add(rod(0.05, 2.36, 8), "#3c3f41", at(0, y, z, 0, 0, Math.PI / 2), "iron");
  // Ink duct, feed board, delivery table with a stack of finished copies.
  u.add(slab([[-0.16, 0], [0.16, 0], [0.2, 0.22], [-0.2, 0.22]], 2.2, 0.01), red, at(-1.1, 1.98, -0.42, 0, -Math.PI / 2, 0), "iron", 1.3);
  W.beam(2.2, 0.03, 0.75, C.oak, at(0, 0.92, 0.72, 0.16)); W.beam(2.2, 0.03, 0.7, C.oak, at(0, 1.98, -0.75, 0.3)); u.add(block(1.5, 0.2, 0.5, 0), C.paper, at(0, 1.02, 0.78, 0.16), "paper", 1.05);
  for (let i = 0; i < 5; i++) u.add(block(1.5, 0.004, 0.5, 0), i % 2 ? "#8f8160" : C.paper, at(stray(i) * 0.02, 1.0 + i * 0.045, 0.785, 0.16, stray(i) * 0.03), "paper");
  letters(u, "PROPHET", at(0, 2.29, 0.06), { size: 0.12, gap: 0.3 });
  // Turning things, each modelled about its own axle, lying along X.
  const roll = new Bag(); roll.add(rod(1, 2.18, n(26, 14)), "#5b5a55", at(0, 0, 0, 0, 0, Math.PI / 2), "iron", 1.5);
  for (let i = 0; i < 12; i++) roll.add(block(0.28 + (i % 3) * 0.12, 0.05, 0.36, 0), "#8d8779", at(-0.85 + (i % 6) * 0.34, Math.cos(i * 1.05) * 0.99, Math.sin(i * 1.05) * 0.99, i * 1.05), "iron");
  const gear = new Bag(); gear.add(slab(cog(1, q ? 30 : 18, 0.085, 0.62), 0.14), "#6a5436", at(0, 0, 0, 0, Math.PI / 2), "iron", 1.4); for (let i = 0; i < 5; i++) gear.add(block(0.11, 1.3, 0.1, 0.01), "#6a5436", at(-0.07, 0, 0, (i / 5) * Math.PI).multiply(at(0, 0, 0)), "iron", 1.4); gear.add(rod(0.17, 0.24, 10), C.brass, at(0, 0, 0, 0, 0, Math.PI / 2), "brass");
  const fly = new Bag(); fly.add(ring(0.78, 0.05, n(40, 22), 6), "#2f3331", at(0, 0, 0, 0, Math.PI / 2, 0, 1, 1, 1.4), "iron", 1.5); fly.add(ring(0.72, 0.016, n(40, 22), 4), red, at(0.07, 0, 0, 0, Math.PI / 2), "iron", 1.6);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); fly.add(sweep([[0, c * 0.08, s * 0.08], [0, c * 0.4 - s * 0.1, s * 0.4 + c * 0.1], [0, c * 0.76, s * 0.76]], (k) => 0.045 - k * 0.015, 0.03, { seg: 6, rad: 6, up: [1, 0, 0] }), "#2f3331", null, "iron", 1.5); }
  fly.add(rod(0.12, 0.26, 12), C.brass, at(0, 0, 0, 0, 0, Math.PI / 2), "brass");
  return { W, roll, gear, fly };
}
/** A ribbon of paper along a curve, its uv running with its length. */
function strip(points: readonly P3[], width: number, seg: number) {
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, "centripetal"), len = curve.getLength(), c = new Vector3(), g = patch((u, v, o) => { curve.getPointAt(v, c); o.set(c.x + (u - 0.5) * width, c.y, c.z); }, 1, seg), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setY(i, -(uv.getY(i) * len) / (width * 2));
  return g;
}

export function makeNews(q: Quality): Building {
  const n = segsFor(q), W = new Works(), u = W.up, glass = new Panes(), many = q === 2;
  // ---- front wall: one sheet of brick, pierced by the openings, so the reveals are real
  const gable: [number, number][] = [[-HW, 0], [HW, 0], [HW, EAVES], [2.9, EAVES + 0.5], [2.9, EAVES + 0.95], [1.65, EAVES + 1.45], [1.65, EAVES + 1.9], [0.78, EAVES + 2.25], [0.78, PEAK], [-0.78, PEAK], [-0.78, EAVES + 2.25], [-1.65, EAVES + 1.9], [-1.65, EAVES + 1.45], [-2.9, EAVES + 0.95], [-2.9, EAVES + 0.5], [-HW, EAVES]];
  const cut = (o: typeof BIG) => opening(o.w, o.y0, o.spring, o.rise, o.x, 14), LOFT = { x: 0, w: 1.25, y0: 6.55, spring: 7.55, rise: 0.4 };
  const door = cut(DOOR).map(([x, y]): [number, number] => [x, Math.max(y, 0.02)]);
  u.add(slab(shape(gable, [cut(BIG), door, cut(SIDE), cut(LOFT)].map((h) => [...h].reverse())), 0.42), C.brick, at(0, 0, F), "brick");
  for (const s of [-1, 1]) u.add(block(0.3, EAVES, 5.4, 0), C.brick, at(s * (HW - 0.15), EAVES / 2, F - 2.9), "brick", 0.9);
  // Engineering-brick arches, ring on ring, with a stone key.
  for (const [o, c] of [[BIG, 27], [DOOR, 13], [SIDE, 11], [LOFT, 11]] as const) { const r = (o.w * o.w * 0.25 + o.rise * o.rise) / (2 * o.rise), a = Math.asin(o.w / 2 / r); voussoirs(u, o.x, o.spring + o.rise - r, F - 0.1, r, 0.23, 0.3, c, "#43332e", "rock", a, 1.35); if (o !== LOFT) voussoirs(u, o.x, o.spring + o.rise - r, F - 0.12, r + 0.245, 0.1, 0.3, Math.round(c * 1.2) | 1, "#574039", "rock", a, 1); }
  // Brick piers with stone offsets; plinth; string courses; dentils under the eaves.
  for (const [x, w] of [[-HW + 0.2, 0.62], [0.42, 0.44], [2.36, 0.4], [HW - 0.2, 0.62]] as const) {
    u.add(block(w, 4.55, 0.2, 0.012), C.brick, at(x, 2.6, F + 0.1), "brick"); u.add(block(w + 0.12, 0.42, 0.3, 0.03), C.soot, at(x, 0.21, F + 0.13), "rock"); u.add(slab([[0, 0], [0.24, 0], [0.24, 0.05], [0, 0.26]], w + 0.06, 0.008), C.soot, at(x - w / 2 - 0.03, 4.85, F, 0, -Math.PI / 2), "rock");
  }
  for (let i = 0; i < 9; i++) { const x = -HW + 0.5 + i * 0.98; if (Math.abs(x - DOOR.x) < 0.8) continue; u.add(block(0.96, 0.3, 0.12, 0.02), C.soot, at(x, 0.15, F + 0.05 + stray(i) * 0.01), "rock", 0.85); }
  W.up.add(block(HW * 2 + 0.16, 0.16, 0.2, 0.025), C.soot, at(0, 4.98, F + 0.08), "rock"); W.up.add(block(HW * 2 + 0.16, 0.14, 0.22, 0.025), C.soot, at(0, 6.02, F + 0.08), "rock");
  for (let i = 0; i < (many ? 34 : 20); i++) { const c = many ? 34 : 20; u.add(block(0.11, 0.16, 0.12, 0), "#43332e", at(-HW + 0.12 + (i * (HW * 2 - 0.24)) / (c - 1), 5.86, F + 0.05), "rock"); }
  // Coping stones up the stepped gable.
  for (let i = 0; i < gable.length; i++) { const a = gable[i], b = gable[(i + 1) % gable.length]; if (a[1] < EAVES || b[1] < EAVES || Math.abs(a[0] - b[0]) < 0.1) continue; const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); u.add(block(l + 0.1, 0.12, 0.6, 0.025), C.soot, at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.05, F - 0.2, 0, 0, Math.atan2(dy, dx) + (dx < 0 ? Math.PI : 0)), "rock"); }
  u.add(ball(0.2, 0.2, 0.2, n(14, 8)), C.soot, at(0, PEAK + 0.42, F - 0.2), "rock"); u.add(lathe([[0, 0], [0.24, 0], [0.24, 0.08], [0.1, 0.16], [0.1, 0.26], [0, 0.26]], n(14, 8)), C.soot, at(0, PEAK + 0.08, F - 0.2), "rock");
  // Iron tie plates holding the old wall in.
  for (const [x, y, r] of [[-3.55, 5.5, 0.1], [3.55, 5.5, -0.2], [-1.75, 7.3, 0.3], [1.75, 7.3, 0]] as const) u.in(at(x, y, F + 0.02, 0, 0, r + Math.PI / 4), () => { for (const a of [0, Math.PI / 2]) u.add(block(0.62, 0.07, 0.035, 0.01), C.iron, at(0, 0, 0.02, 0, 0, a), "iron"); u.add(ball(0.06, 0.06, 0.04, 8), C.iron, at(0, 0, 0.05), "iron"); });

  // ---- roof behind the gable, sagging, with a tall stack
  for (const s of [-1, 1]) { const f = (a: number, v: number, o: Vector3) => { const x = HW + 0.25 - v * (HW + 0.25); o.set(s * x, EAVES - 0.1 + v * 2.55 - 0.18 * Math.sin(a * Math.PI) * v, s > 0 ? F - 0.35 - a * 5.5 : F - 5.85 + a * 5.5); }; u.add(patch((a, b, o) => { f(a, b, o); o.y -= 0.03; }, 6, 3), "#1f2226"); slates(u, f, many ? 18 : 11, [6, 8, 12][q], 5 + s); }
  u.in(at(2.55, 0, -4.3, 0, 0, 0.018), () => { u.add(block(1.1, 5.4, 0.95, 0.02), C.brick, at(0, 8.4, 0), "brick"); for (const [y, w] of [[10.7, 1.3], [10.95, 1.42], [11.15, 1.26]] as const) u.add(block(w, 0.2, w * 0.88, 0.02), y === 10.95 ? C.soot : C.brick, at(0, y, 0), y === 10.95 ? "rock" : "brick"); for (const x of [-0.27, 0.27]) u.add(lathe([[0.1, 0], [0.19, 0], [0.16, 0.5], [0.2, 0.56], [0.18, 0.62], [0.1, 0.6]], n(14, 8)), "#6a4a3a", at(x, 11.2, 0), "brick"); });
  // Loft doors, hoist beam, pulley and a bundle on the hook.
  u.add(block(1.3, 1.6, 0.06, 0), "#120d0a", at(0, 7.2, F - 0.36)); for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) W.post(0.19, 1.2, 0.05, C.bog, at(s * (0.12 + i * 0.2), 7.18, F - 0.22)); for (const y of [6.85, 7.5]) u.add(block(0.5, 0.05, 0.02, 0.004), C.iron, at(s * 0.32, y, F - 0.18), "iron"); }
  u.add(block(0.18, 0.22, 1.7, 0.02), C.oak, at(0, 8.35, F + 0.35), "timber"); u.add(lathe([[0, -0.03], [0.13, -0.03], [0.1, 0], [0.13, 0.03], [0, 0.03]], 14), C.iron, at(0, 8.1, F + 1.0, 0, 0, Math.PI / 2), "iron"); chain(u, [[0, 8.05, F + 1.1], [0, 6.95, F + 1.1]], 0.026);
  const bundle = (x: number, y: number, z: number, ry: number, k = 7, s = 1) => u.in(at(x, y, z, 0, ry, 0, s), () => { for (let i = 0; i < k; i++) u.add(block(0.42, 0.034, 0.3, 0), ["#c4b38c", "#a99a77", "#b8a57d"][i % 3], at(stray(i + x) * 0.012, 0.02 + i * 0.036, 0, 0, stray(i * 3) * 0.05), "paper"); for (const o of [[0.012, 0.31, 0, 0.09], [0.012, 0.31, 0, -0.09]] as const) u.add(block(o[0], k * 0.0375, o[1], 0), "#40331f", at(o[3], k * 0.018, 0), "cloth"); u.add(block(0.43, k * 0.0375, 0.012, 0), "#40331f", at(0, k * 0.018, 0), "cloth"); });
  bundle(0, 6.55, F + 1.1, 0.3, 9, 1.1);

  // ---- fascia: riveted iron, gilded letters
  const fascia = new Bag(); fascia.add(block(4.5, 1.16, 0.07, 0.012), "#35261b", null, "rock"); for (const y of [-0.59, 0.59]) fascia.add(block(4.6, 0.06, 0.13, 0.012), "#6d5230", at(0, y, 0.01), "brass"); for (const x of [-2.27, 2.27]) fascia.add(block(0.06, 1.22, 0.13, 0.012), "#6d5230", at(x, 0, 0.01), "brass");
  rivets(fascia, [-2.15, 0.5, 0.036], [2.15, 0.5, 0.036], many ? 17 : 9, 0.018); rivets(fascia, [-2.15, -0.5, 0.036], [2.15, -0.5, 0.036], many ? 17 : 9, 0.018);
  // two lines, so the whole name can be read from across a narrow lane
  signLamps(fascia, [-1.35, 1.35], 0.61, 0, n);
  const plate = solid(fascia, signBoard("news-board", [-1.35, 1.35], 0.61)); plate.position.set(-0.2, 5.62, F + 0.16); plate.rotation.set(0.05, 0, -0.006);
  const name = [{ text: "THE EVENING", size: 0.31, w: 2.9, at: at(0, 0.27, 0.042) }, { text: "CINDER", size: 0.43, w: 3.5, at: at(0, -0.21, 0.042) }], gilt = lettering(q, name, []); plate.add(gilt.sheet(name, 0, () => {}));

  // ---- the big window: iron frame, slender bars, a hopper light left open. The press is really in there.
  const bars = (o: typeof BIG, cols: number, rows: number, z: number, kind: number, power: number) => {
    const r = (o.w * o.w * 0.25 + o.rise * o.rise) / (2 * o.rise), cy = o.spring + o.rise - r, topAt = (x: number) => cy + Math.sqrt(Math.max(0, r * r - x * x));
    for (let i = 0; i <= cols; i++) { const x = -o.w / 2 + (i / cols) * o.w, t = topAt(x), edge = i === 0 || i === cols; u.add(block(edge ? 0.09 : i % 2 && cols > 4 ? 0.028 : 0.05, t - o.y0, edge ? 0.12 : 0.07, 0.006), C.iron, at(o.x + x * 0.985, (t + o.y0) / 2, z), "iron"); }
    for (let i = 0; i <= rows; i++) { const y = o.y0 + (i / rows) * (o.spring - o.y0); u.add(block(o.w, i === 0 || i === rows ? 0.08 : 0.028, 0.08, 0.006), C.iron, at(o.x, y, z), "iron"); }
    if (kind >= 0) for (let i = 0; i < cols; i++) { const w = o.w / cols, h = o.spring + o.rise - o.y0; glass.add(w, h, at(o.x - o.w / 2 + (i + 0.5) * w, o.y0 + h / 2, z - 0.02), "#ff9d47", kind, i + o.x, power); }
    u.add(block(o.w + 0.36, 0.14, 0.62, 0.025), C.soot, at(o.x, o.y0 - 0.07, F - 0.08, 0.04), "rock");
  };
  bars(BIG, 8, 5, F - 0.24, -1, 1); bars(SIDE, 4, 4, F - 0.24, 0, 0.95);
  // The machine room.
  const RZ = -4.4, RX = BIG.x; u.add(patch((a, b, o) => o.set(RX - 2.3 + a * 4.6, b * 4.6, RZ), 6, 5), "#6d4c3c", null, "brick"); u.add(block(4.6, 0.1, 3.6, 0), "#3a2c22", at(RX, 0.4, RZ + 1.75), "timber");
  for (const s of [-1, 1]) u.add(block(0.08, 4.6, 3.6, 0), "#5f4336", at(RX + s * 2.28, 2.3, RZ + 1.75), "brick"); u.add(block(4.6, 0.1, 3.6, 0), "#2a2019", at(RX, 4.55, RZ + 1.75), "timber"); for (let i = 0; i < 4; i++) W.beam(4.5, 0.2, 0.14, C.bog, at(RX, 4.4, RZ + 0.4 + i * 0.85));
  // Type cases on the back wall and a shade lamp over the press.
  for (let r = 0; r < 3; r++) W.beam(3.6, 0.04, 0.3, C.oak, at(RX, 1.2 + r * 0.75, RZ + 0.18)); for (let i = 0; i < [10, 18, 27][q]; i++) u.add(block(0.18 + chance(i) * 0.2, 0.16 + chance(i * 3) * 0.32, 0.2, 0), [C.oak, "#7a6748", C.iron, C.paper][i % 4], at(RX - 1.6 + (i % 9) * 0.4, 1.34 + (i % 3) * 0.75, RZ + 0.2), "timber");
  const lampAt = (x: number, y: number, z: number) => { u.add(rod(0.008, 4.4 - y, 4), C.iron, at(x, (4.4 + y) / 2, z), "iron"); u.add(lathe([[0.03, 0.1], [0.05, 0.08], [0.2, 0], [0.19, -0.01], [0.04, 0.06]], n(16, 9)), "#22302a", at(x, y, z), "iron", 1.4); glass.flame(at(x, y - 0.06, z), 0.11, "#ffb163", 7); };
  lampAt(RX - 0.75, 3.35, -1.95); lampAt(RX + 0.85, 3.3, -2.1);
  const P = press(q), PY = 0.45, PZ = -2.65, inner = at(RX, PY, PZ); W.up.in(inner, () => { }); // the press stands on the machine-room floor
  // Newsprint hung to dry indoors, high up.
  const lines: { p: P3; ry: number; s: number }[] = [];
  const rail = (a: P3, b: P3, count: number, sag: number, s: number) => { const p = (v: number): P3 => [a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v - Math.sin(v * Math.PI) * sag, a[2] + (b[2] - a[2]) * v]; u.add(sweep([p(0), p(0.25), p(0.5), p(0.75), p(1)], 0.009, 0.009, { seg: 12, rad: 4 }), C.rope, null, "cloth"); for (let i = 0; i < count; i++) lines.push({ p: p((i + 0.5) / count), ry: Math.atan2(-(b[2] - a[2]), b[0] - a[0]) + stray(i * 3) * 0.05, s }); };
  rail([RX - 2.2, 4.1, -1.65], [RX + 2.2, 4.05, -1.75], 6, 0.06, 0.62);
  // Outside: from an iron bracket by the door across to the corner pier, and one swung over the lane.
  rail([0.42, 4.56, 0.1], [4.35, 4.42, 0.05], [4, 5, 5][q], 0.16, 0.7);
  for (const x of [0.42, 4.32]) { u.add(sweep([[x, 4.5, F], [x, 4.55, 0.16]], 0.02, 0.02, { seg: 2, rad: 6 }), C.iron, null, "iron"); u.add(sweep([[x, 4.0, F], [x, 4.15, F + 0.4], [x, 4.5, F + 0.62]], 0.014, 0.014, { seg: 6, rad: 5 }), C.iron, null, "iron"); }

  // ---- door: panelled oak, brass plate, fanlight, worn steps
  const dz = F - 0.26, dx = DOOR.x; for (const s of [-1, 1]) W.post(0.1, 2.9, 0.16, C.bog, at(dx + s * (DOOR.w / 2 - 0.05), 1.62, dz)); W.beam(DOOR.w, 0.1, 0.18, C.bog, at(dx, 2.42, dz));
  u.add(block(DOOR.w - 0.18, 2.05, 0.06, 0.006), "#2c2a22", at(dx, 1.38, dz - 0.02), "timber", 1.1); for (const [x, y, w, h] of [[-0.26, 0.82, 0.4, 0.62], [0.26, 0.82, 0.4, 0.62], [-0.26, 1.72, 0.4, 0.92], [0.26, 1.72, 0.4, 0.92]] as const) { u.add(block(w, h, 0.05, 0.02), "#38342a", at(dx + x, y, dz + 0.01), "timber", 1.1); u.add(block(w - 0.12, h - 0.12, 0.04, 0.016), "#2f2c23", at(dx + x, y, dz + 0.025), "timber", 1.1); }
  u.add(block(0.32, 0.07, 0.025, 0.006), C.brass, at(dx, 1.22, dz + 0.04), "brass"); u.add(block(0.24, 0.02, 0.03, 0), "#070606", at(dx, 1.22, dz + 0.042)); u.add(ball(0.045, 0.045, 0.045, 10), C.brass, at(dx + 0.47, 1.22, dz + 0.07), "brass"); u.add(block(DOOR.w - 0.2, 0.22, 0.012, 0.004), C.brass, at(dx, 0.5, dz + 0.022), "brass", 0.75);
  glass.add(DOOR.w - 0.18, 0.55, at(dx, 2.74, dz), "#ff9d47", 1, 5, 1.1, 0.42); for (const a of [-0.8, -0.27, 0.27, 0.8]) u.add(block(0.03, 0.62, 0.05, 0), C.iron, at(dx + Math.sin(a) * 0.3, 2.47 + Math.cos(a) * 0.3, dz + 0.03, 0, 0, -a), "iron");
  u.add(block(1.75, 0.17, 0.75, 0.035), C.lime, at(dx, 0.085, F + 0.36, 0.01, 0.012), "rock", 0.75); u.add(block(1.45, 0.17, 0.55, 0.03), C.lime, at(dx + 0.01, 0.255, F + 0.1), "rock", 0.8);
  u.add(sweep([[dx + 0.86, 0.1, 0.02], [dx + 0.86, 1.05, 0.0], [dx + 0.86, 1.12, -0.25], [dx + 0.86, 1.25, F + 0.02]], 0.02, 0.02, { seg: 10, rad: 6 }), C.iron, null, "iron");
  // Notice board of front pages, coal chute, drain, downpipe with a lead hopper.
  u.add(slab([[-0.3, 0], [0.3, 0], [0.3, 0.42], [-0.3, 0.42]], 0.05, 0.012), C.iron, at(-3.75, 0.06, F + 0.3), "iron"); u.add(sweep([[HW + 0.06, 6.4, F + 0.1], [HW + 0.02, 6.1, F + 0.14], [HW + 0.02, 0.1, F + 0.14]], 0.052, 0.052, { seg: 10, rad: 7 }), C.lead, null, "iron"); u.add(slab([[-0.12, 0], [0.12, 0], [0.18, 0.28], [-0.18, 0.28]], 0.22, 0.012), C.lead, at(HW + 0.04, 6.1, F + 0.26), "iron"); for (const y of [1.2, 2.9, 4.6]) u.add(block(0.17, 0.05, 0.13, 0.006), C.iron, at(HW + 0.02, y, F + 0.13), "iron");
  // Paper-boys' stand with today's front page; bundles waiting by the step and on the sill.
  const poster: { m: P3; ry: number; s: number }[] = [{ m: [-3.55, 2.72, F + 0.055], ry: 0, s: 1.05 }];
  bundle(0.32, 0, -0.1, 0.25, 9); bundle(0.36, 0.33, -0.12, -0.1, 7); bundle(-0.22, 0, -0.18, -0.35, 6); bundle(-0.9, 0.72, F + 0.02, 0.1, 4, 0.8);
  u.in(at(2.62, 0, 0.0, 0, -0.25), () => { for (const s of [-1, 1]) for (const z of [-1, 1]) W.post(0.05, 1.25, 0.05, C.oak, at(0, 0, 0).multiply(at(2.62 + s * 0.3, 0.6, z * 0.16 + 0.02, -z * 0.17))); });
  poster.push({ m: [2.62, 1.22, 0.19], ry: -0.03, s: 0.98 });

  // ---- brazier: riveted iron basket, glowing coke, a kettle for the night shift
  const BX = -3.35, BZ = 0.02; u.in(at(BX, 0, BZ), () => {
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.4; u.add(sweep([[Math.sin(a) * 0.36, 0, Math.cos(a) * 0.36], [Math.sin(a) * 0.24, 0.24, Math.cos(a) * 0.24], [Math.sin(a) * 0.29, 0.5, Math.cos(a) * 0.29]], 0.024, 0.024, { seg: 6, rad: 5 }), C.iron, null, "iron"); }
    const bars2 = [10, 14, 20][q]; for (let i = 0; i < bars2; i++) { const a = (i / bars2) * Math.PI * 2; u.add(block(0.03, 0.52, 0.018, 0), C.iron, at(Math.sin(a) * 0.32, 0.7, Math.cos(a) * 0.32, 0.17 * Math.cos(a), 0, -0.17 * Math.sin(a)).multiply(at(0, 0, 0, 0, a)), "iron"); }
    for (const [y, r] of [[0.46, 0.28], [0.7, 0.325], [0.95, 0.375]] as const) u.add(ring(r, 0.02, n(24, 12), 5), C.iron, at(0, y, 0, Math.PI / 2, 0, 0, 1, 1, 1.6), "iron"); u.add(rod(0.26, 0.03, 14), C.iron, at(0, 0.46, 0), "iron");
    for (let i = 0; i < [14, 24, 40][q]; i++) { const a = i * 2.4, r = Math.sqrt(chance(i)) * 0.3, s = 0.055 + chance(i * 3) * 0.04; u.add(ball(s, s * 0.8, s, 5), "#171311", at(Math.sin(a) * r, 0.9 + (0.3 - r) * 0.35 + stray(i) * 0.03, Math.cos(a) * r, i, i * 2), "rock"); }
    u.add(lathe([[0, 0], [0.11, 0], [0.12, 0.05], [0.1, 0.14], [0.05, 0.18], [0, 0.19]], n(14, 8)), "#33302c", at(0.14, 1.03, 0.1, 0.06), "iron"); u.add(sweep([[0.23, 1.1, 0.13], [0.3, 1.15, 0.15], [0.33, 1.2, 0.16]], 0.016, 0.016, { seg: 4, rad: 5 }), "#33302c", null, "iron"); u.add(ring(0.08, 0.008, 12, 4, Math.PI), "#33302c", at(0.14, 1.2, 0.1), "iron");
  });
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; glass.add(0.21, 0.42, at(BX + Math.sin(a) * 0.285, 0.7, BZ + Math.cos(a) * 0.285, 0, a), "#ff5a1c", 5, i, 2.6); } glass.add(0.62, 0.62, at(BX, 0.93, BZ, -Math.PI / 2), "#ff6a20", 5, 3, 3.4);
  for (let i = 0; i < 3; i++) glass.flame(at(BX + stray(i * 3) * 0.1, 1.2 + chance(i) * 0.08, BZ + stray(i * 7) * 0.1, 0, i), 0.32 + chance(i) * 0.08, "#ff7a2a", 1.7);
  // Coal heap and shovel.
  for (let i = 0; i < [12, 26, 44][q]; i++) { const a = i * 2.4, r = Math.sqrt(chance(i * 11)) * 0.42, s = 0.05 + chance(i * 5) * 0.06; u.add(ball(s * 1.2, s, s, 5), "#1b1a1b", at(-4.05 + Math.sin(a) * r, 0.03 + (0.42 - r) * 0.55, -0.2 + Math.cos(a) * r * 0.7, i, i * 3), "rock"); }
  W.post(0.03, 1.05, 0.03, C.oak, at(-3.85, 0.75, -0.42, 0.18, 0, -0.12)); u.add(slab([[-0.12, 0], [0.12, 0], [0.11, 0.28], [0, 0.32], [-0.11, 0.28]], 0.015), C.iron, at(-3.8, 0.02, -0.29, 0.18), "iron");
  lantern(u, glass, 0.42, 3.42, 0.02, 0.56); u.add(sweep([[0.42, 3.2, F + 0.2], [0.42, 3.55, F + 0.35], [0.42, 3.62, -0.1], [0.42, 3.42, 0.02]], 0.018, 0.018, { seg: 12, rad: 5 }), C.iron, null, "iron");
  // Blade sign down the lane: an iron pen nib.
  const blade = new Group(), nib = new Bag(); nib.add(slab([[-0.09, 0.42], [0.09, 0.42], [0.24, -0.02], [0.2, -0.22], [0, -0.6], [-0.2, -0.22], [-0.24, -0.02]], 0.05, 0.012), "#8d6a38", at(0, 0, 0.025), "brass"); nib.add(rod(0.045, 0.07, 10), "#070606", at(0, -0.1, 0, Math.PI / 2)); nib.add(block(0.012, 0.42, 0.062, 0), "#070606", at(0, -0.36, 0)); nib.add(ring(0.62, 0.022, n(32, 18), 5), C.iron, at(0, -0.06, 0), "iron"); chain(nib, [[0, 0.55, 0], [0, 0.72, 0]], 0.024);
  const hung = solid(nib, fabric("news-sign")); hung.position.y = -0.74; hung.rotation.y = Math.PI / 2; blade.add(hung); blade.position.set(-4.2, 4.72, 0.62);
  u.add(sweep([[-4.2, 4.74, F], [-4.2, 4.74, 1.05]], 0.024, 0.024, { seg: 2, rad: 6 }), C.iron, null, "iron"); u.add(sweep([[-4.2, 3.95, F + 0.2], [-4.2, 4.2, F + 0.6], [-4.2, 4.7, 0.3]], 0.018, 0.018, { seg: 8, rad: 5 }), C.iron, null, "iron");

  // ---- assemble
  const shade = `ao *= mix(.5, 1., smoothstep(0., .9, p.y)); if (p.z < ${(F - 0.05).toFixed(2)} && p.z > -4.6 && p.y < 4.6) ao *= p.z < ${(F - 0.5).toFixed(2)} ? mix(.55, 1., smoothstep(.3, 1.6, p.y)) : .7;
if (p.z > ${(F - 0.03).toFixed(2)} && p.y < 4.9) ao *= mix(.55, 1., smoothstep(0., .5, 4.9 - p.y)); if (p.y > 5.05 && p.y < 5.95) ao *= mix(.6, 1., smoothstep(0., .4, 5.95 - p.y));`;
  const root = new Group(), built = raise(W, "news", shade), iron = raise(P.W, "news-press", "ao *= mix(.5, 1., smoothstep(0., .8, p.y));"), lit = glass.build(), poser = new Poser(), metal = fabric("news-sign"), machine = new Group();
  const rolls = instances(P.roll.build(), metal, 3), gears = instances(P.gear.build(), metal, 3), wheel = new Mesh(P.fly.build(), metal); wheel.position.set(1.52, 1.0, -0.1);
  const tex = newsprint(), moving = tex.clone(); moving.needsUpdate = true;
  const page = (map: CanvasTexture | typeof moving) => { const m = toyOwn("#d8d0bf", { side: DoubleSide, rough: 0.9, paint: 0.5, mat: "paper", glow: "#ffffff", glowPower: 0.05 }); m.map = map; m.emissiveMap = map; return m; };
  const still = page(tex), running = page(moving);
  const web = new Mesh(strip([[0, 1.9, -1.05], [0, 2.02, -0.6], [0, 1.84, -0.1], [0, 1.62, 0.21], [0, 1.36, 0.1], [0, 1.24, 0.24], [0, 1.02, 0.36], [0, 0.98, 0.6], [0, 1.02, 0.98]], 1.7, [16, 26, 40][q]), running);
  machine.add(...iron.meshes, rolls, gears, wheel, web); machine.position.set(RX, PY, PZ); machine.scale.setScalar(1.12);
  // Hanging sheets: a curl at the foot, pinned at the top.
  const sheet = new PlaneGeometry(0.62, 0.86, 2, 5).translate(0, -0.43, 0), sp = sheet.attributes.position; for (let i = 0; i < sp.count; i++) { const y = -sp.getY(i) / 0.86; sp.setZ(i, Math.sin(y * 2.6) * 0.05 + Math.abs(sp.getX(i)) * 0.06 * y); } const suv = sheet.attributes.uv; for (let i = 0; i < suv.count; i++) suv.setY(i, 0.5 + suv.getY(i) * 0.5); sheet.computeVertexNormals();
  sheet.setAttribute("aPhase", new InstancedBufferAttribute(new Float32Array(lines.length + poster.length), 1)); const sheets = instances(sheet, still, lines.length + poster.length);
  poster.forEach((p, i) => poser.set(sheets, lines.length + i, p.m[0], p.m[1] + (i ? 0 : 0.2), p.m[2], i ? -0.17 : 0, p.ry, stray(i) * 0.02, p.s, p.s, i ? 0.1 : 0.05));
  const puffs: Puff[] = [{ p: [BX, 1.0, BZ + 0.2], color: "#ff6a24", size: 0.9, power: 0.22 }, { p: [0.42, 3.05, 0.1], color: "#ff9a42", size: 0.7, power: 0.12 }];
  for (let i = 0; i < 5; i++) puffs.push({ p: [2.5, 11.7, -4.3], color: "#2b2c30", size: 0.75, rise: 3.6, rate: 0.13, phase: i / 5, drift: [1.6, 0, -0.5], light: 0.3, power: 0.65 });
  for (let i = 0; i < [6, 12, 20][q]; i++) puffs.push({ p: [BX + stray(i) * 0.2, 1.0, BZ + stray(i * 5) * 0.2], color: i % 3 ? "#ff7a2a" : "#ffc070", size: 0.022, power: 5, rise: 1.4 + chance(i) * 1.6, rate: 0.3 + chance(i * 3) * 0.3, drift: [0.3 + stray(i) * 0.4, 0, 0.2] });
  const air = new Puffs(puffs), welcome = new Welcome([{ object: blade, axis: "z", amount: 1.4 }]);
  const lights = [lightAt("news", RX, 3.1, -1.7, "#ffb070", 12), lightAt("news", BX + 0.1, 1.25, BZ + 0.35, "#ff8440", 7), lightAt("news", 0.42, 3.0, 0.3, "#ffb070", 5.5)], full = lights.map((l) => l.power);
  root.add(...built.meshes, machine, plate, lit, sheets, blade, air.mesh);
  const CYL = [[1.0, 0, 0.33, 1], [1.62, 0, 0.27, -1], [2.12, 0, 0.17, 1]] as const, GEAR = [[-1.36, 1.0, 0, 0.42, 1], [-1.36, 1.7, 0.0, 0.3, -1.4], [-1.36, 1.32, 0.58, 0.24, -1.75]] as const;
  let turn = 0, speed = 1;
  return {
    object: root, focus: { y: 4.6, distance: 15, sign: { x: -0.2, y: 6.4, z: F, back: 1.3, turn: 0.42 } },
    hover: (on) => welcome.hover(on),
    update(dt, t) {
      const lamp = welcome.step(dt, t); speed += ((welcome.on ? 1.9 : 1) - speed) * Math.min(1, dt * 1.5); turn += dt * speed * 1.15;
      wheel.rotation.x = -turn * 1.3;
      for (let i = 0; i < 3; i++) { const [y, z, r, d] = CYL[i], g = GEAR[i]; poser.set(rolls, i, 0, y, z, turn * d * (0.33 / r), 0, 0, 1, r, r); poser.set(gears, i, g[0], g[1], g[2], turn * g[4], 0, 0, 0.8, g[3], g[3]); }
      rolls.instanceMatrix.needsUpdate = gears.instanceMatrix.needsUpdate = true; moving.offset.y = (turn * 0.097) % 1;
      for (let i = 0; i < lines.length; i++) { const l = lines[i], out = l.p[2] > -1 ? 1 : 0.25; poser.set(sheets, i, l.p[0], l.p[1], l.p[2], (Math.sin(t * 1.1 + i * 0.9) * 0.07 + Math.sin(t * 0.47 + i * 0.3) * 0.08) * out, l.ry, stray(i * 5) * 0.02, l.s, l.s * (0.95 + chance(i) * 0.12), l.s); }
      sheets.instanceMatrix.needsUpdate = true;
      const un = lit.material.uniforms; un.uPower.value = lamp; un.uT.value = t; air.update(t, lamp); for (let i = 0; i < lights.length; i++) lights[i].power = full[i] * lamp;
    },
    dispose() { gilt.dispose(); douse(lights); tex.dispose(); moving.dispose(); disposeTree(root, [...built.own, ...iron.own, lit.material, still, running, metal, plate.material as typeof metal, hung.material as typeof metal, air.mesh.material]); },
  };
}
