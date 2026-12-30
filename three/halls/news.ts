/** The Evening Cinder: a printing press that grew a front door and never stopped the presses. */
import { BufferAttribute, CanvasTexture, Color, DoubleSide, Group, Mesh, RepeatWrapping, SRGBColorSpace, Vector3, CatmullRomCurve3 } from "three";
import type { Building, Quality } from "../contracts";
import { PLACE_BY_ID } from "../path";
import { toyOwn } from "../toy";
import {
  at, Bag, blob, Bounce, box, cogShape, disposeTree, glassMaterial, instances, lathe, letters, MATTE, meshOf, patch, Poser, Puffs, ring, segsFor, SHINY, slab, softShape, sway, sweep, type P3, type Puff,
} from "./kit";

const PLUM = "#5a2f86", CORAL = "#e8506a", BRASS = "#eba53a", GOLD = "#ffc74a", TEAL = "#1f8592", CREAM = "#fff0d2", IRON = "#43327a", HOLE = "#24123f";

/** A strip of the late edition: columns, headlines and woodcuts, no readable words. */
function newsprint() {
  const c = document.createElement("canvas"); c.width = 128; c.height = 512;
  const g = c.getContext("2d");
  if (g) {
    g.fillStyle = "#fff4dc"; g.fillRect(0, 0, 128, 512);
    g.fillStyle = "#e9d3ab"; g.fillRect(0, 0, 4, 512); g.fillRect(124, 0, 4, 512);
    g.lineCap = "round";
    const line = (x: number, y: number, w: number, h: number, col: string) => { g.strokeStyle = col; g.lineWidth = h; g.beginPath(); g.moveTo(x + h / 2, y); g.lineTo(x + w - h / 2, y); g.stroke(); };
    for (let p = 0; p < 2; p++) {
      const y = p * 256;
      line(12, y + 20, 104, 15, p ? "#c2365a" : "#3b1f6e"); line(22, y + 40, 84, 7, "#3b1f6e");
      g.fillStyle = p ? "#ffb347" : "#58c9a6"; g.beginPath(); g.roundRect(p ? 12 : 66, y + 56, 50, 62, 8); g.fill();
      g.fillStyle = "#3b1f6e"; g.beginPath(); if (p) { g.moveTo(37, y + 66); g.quadraticCurveTo(58, y + 92, 37, y + 110); g.quadraticCurveTo(16, y + 92, 37, y + 66); } else g.arc(91, y + 87, 17, 0, 7); g.fill();
      for (let i = 0; i < 6; i++) line(p ? 70 : 12, y + 60 + i * 11, 44 - ((i * 7) % 13), 4.5, "#8b78a8");
      line(12, y + 136, 90, 9, "#3b1f6e");
      for (let i = 0; i < 7; i++) { line(12, y + 154 + i * 13, 46 - ((i * 5) % 14), 4.5, "#8b78a8"); line(70, y + 154 + i * 13, 46 - ((i * 9) % 17), 4.5, "#8b78a8"); }
    }
  }
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
  return t;
}
/** A paper strip along a curve. across(u) gives the direction of its width. */
function strip(points: readonly P3[], width: number, seg: number, across: (u: number) => P3, start: number) {
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, "centripetal"), c = new Vector3(), len = curve.getLength(), side = new Vector3();
  const g = patch((u, v, o) => { curve.getPointAt(v, c); side.set(...across(v)).normalize(); o.copy(c).addScaledVector(side, (u - 0.5) * width); }, 2, seg);
  const uv = g.attributes.uv, loose = new Float32Array(uv.count);
  for (let i = 0; i < uv.count; i++) { loose[i] = uv.getY(i); uv.setY(i, -(start + uv.getY(i) * len) / (width * 4)); }
  g.setAttribute("aLoose", new BufferAttribute(loose, 1));
  return { g, end: start + len };
}

export function makeNews(q: Quality): Building {
  const n = segsFor(q, q === 2 ? 0.94 : 0.8), m = new Bag(), s = new Bag(), g = new Bag(), small = q === 0, fine = q === 2 ? 2 : 1;
  const F = -2.35; // front wall

  // ---- plinth and body
  m.add(box(7.9, 0.95, 5.6, 0.24, 2), "#7d68b4", at(0, 0.47, -5.0));
  for (let i = 0; i < 6; i++) m.add(box(1.05 + (i % 2) * 0.2, 0.34, 0.16, 0.09), i % 2 ? "#9a84d0" : "#6c57a6", at(-3.2 + i * 1.28 + (i > 2 ? 0.0 : 0), 0.5 + (i % 3) * 0.1, -2.2));
  m.add(box(6.7, 7.0, 4.7, 0.5, 3), PLUM, at(0, 4.3, -4.85, 0, 0, 0.012));
  // Two great side frames, scrolled at the top like a sleigh.
  const frame = softShape([[-5.0, 0], [-2.4, 0], [0.3, 0.02], [0.5, 0.6], [0.32, 1.5], [0.0, 2.8], [0.02, 4.6], [0.35, 5.8], [0.78, 6.7], [0.6, 7.75], [-0.2, 8.2], [-1.1, 7.85], [-1.8, 7.2], [-3.4, 7.0], [-5.0, 6.9], [-5.1, 3.4]], n(44, 20));
  for (const d of [-1, 1]) {
    m.add(slab(frame, 0.55, 0.13), d < 0 ? CORAL : "#dc4563", at(d * 3.62, 0.5, F + 0.1, 0, -Math.PI / 2, 0));
    s.add(lathe([[0, -0.5], [0.42, -0.5], [0.42, 0.42], [0.28, 0.52], [0, 0.54]], n(22), 0.08), BRASS, at(d * 3.62, 7.5, F + 0.1, 0, 0, -d * Math.PI / 2));
    for (const [y, z] of [[1.0, 0.62], [3.4, 0.22], [4.7, 0.28]] as const) s.add(blob(0.15, 0.15, 0.1, 8), GOLD, at(d * 3.62, y + 0.4, F + z));
  }
  // Humped roof of riveted copper sheets.
  const roof: [number, number][] = [[-3.9, 0], [3.9, 0], [3.7, 0.7], [2.9, 1.35], [1.5, 1.8], [0.2, 1.75], [-1.2, 2.15], [-2.7, 1.9], [-3.6, 1.0]];
  m.add(slab(softShape(roof, n(34, 16)), 4.6, 0.16), "#27979f", at(0, 7.75, -5.1));
  for (let i = 0; i < 4; i++) m.add(slab(softShape(roof, n(34, 16)), 0.16, 0.09), "#45c0b0", at(0, 7.79, -3.0 - i * 1.3, 0, 0, 0, 1.018));
  s.add(box(3.1, 0.34, 0.9, 0.12, fine), BRASS, at(-1.3, 9.92, -4.3, 0, 0, 0.1)); s.add(box(2.7, 0.2, 0.5, 0.08), HOLE, at(-1.31, 10.05, -4.3, 0, 0, 0.1));

  // ---- the works: brackets, ink pots and pipes
  for (const d of [-1, 1]) {
    s.add(sweep([[d * 3.0, 2.2, F + 0.1], [d * 2.95, 2.9, F + 0.35], [d * 3.05, 3.6, F + 0.3], [d * 3.0, 4.3, F + 0.1]], 0.13, 0.13, { seg: n(10), rad: n(8, 5) }), "#c9683f");
    // Bay windows, two different sizes.
    const w = d < 0 ? 0.62 : 0.52, y = d < 0 ? 2.35 : 2.5, f = at(d * 2.05, y, F + 0.05);
    g.in(f, () => { g.add(blob(w, w * 1.25, 0.2, n(20)), "#ffae3f"); });
    s.in(f, () => { s.add(ring(w * 1.08, 0.12, n(28), 6), BRASS, at(0, 0, 0.05, 0, 0, 0, 1, 1.24, 1)); for (const a of [-0.2, 1.35]) s.add(box(w * 2.1, 0.08, 0.08, 0.03), BRASS, at(0, 0, 0.22, 0, 0, a)); s.add(box(w * 2.3, 0.16, 0.4, 0.06), "#c9683f", at(0, -w * 1.35, 0.1, 0, 0, d * 0.04)); });
  }
  // The gable ends show their workings: a gear train and a lit porthole.
  for (const d of [-1, 1]) m.in(at(d * 4.0, 0, 0, 0, d * Math.PI / 2, 0), () => {
    const px = d * 5.9, gear = (x: number, y: number, r: number, teeth: number, c: string) => { s.in(at(d * 4.0, 0, 0, 0, d * Math.PI / 2, 0), () => { s.add(slab(cogShape(r, teeth, 0.15), 0.16, 0.05, 1, 1), c, at(x, y, 0.14)); s.add(ring(r * 0.55, 0.09, n(20), 5), GOLD, at(x, y, 0.28)); s.add(blob(r * 0.24, r * 0.24, 0.16, 9), CORAL, at(x, y, 0.26)); }); };
    gear(d * 4.35, 4.9, 1.15, 12, BRASS); gear(d * 5.75, 3.55, 0.75, 8, "#c9683f");
    m.add(blob(0.95, 0.95, 0.16, n(20)), PLUM, at(px, 5.95, 0)); s.add(ring(0.74, 0.12, n(24), 6), BRASS, at(d * 4.12, 5.95, -5.9, 0, Math.PI / 2, 0)); g.add(blob(0.12, 0.7, 0.7, n(16)), "#ffae3f", at(d * 4.12, 5.95, -5.9));
    m.add(box(3.6, 0.26, 0.24, 0.08), GOLD, at(d * 5.2, 1.7, 0.02, 0, 0, 0.03)); m.add(box(3.6, 0.26, 0.24, 0.08), GOLD, at(d * 5.2, 7.35, 0.02));
  });
  // Flywheels and gauges.
  s.add(lathe([[0, 0.12], [0.34, 0.1], [0.46, 0.14], [0.48, 0], [0.48, -0.1]], n(22), 0.05), BRASS, at(-3.62, 4.0, F + 0.3, Math.PI / 2)); g.add(blob(0.34, 0.34, 0.08, n(14)), "#ffe2a0", at(-3.62, 4.0, F + 0.42)); s.add(box(0.05, 0.3, 0.04, 0.015), CORAL, at(-3.55, 4.06, F + 0.52, 0, 0, -0.7));

  // ---- door, up its typewriter stair
  m.in(at(0, 0.95, F), () => {
    m.add(slab([[-0.95, 0], [0.95, 0], [1.0, 1.7], [0.72, 2.28], [0, 2.52], [-0.72, 2.28], [-1.0, 1.7]], 0.34, 0.1), GOLD, at(0, 0, 0.05));
    m.add(slab([[-0.72, 0], [0.72, 0], [0.76, 1.6], [0.52, 2.06], [0, 2.24], [-0.52, 2.06], [-0.76, 1.6]], 0.3, 0.06), "#1c8f86", at(0, 0.02, 0.16));
    for (const [x, y] of [[-0.34, 0.5], [0.34, 0.5]] as const) m.add(box(0.5, 0.62, 0.08, 0.07), "#2cb39f", at(x, y, 0.37));
  });
  g.add(slab([[-0.46, 0], [0.46, 0], [0.48, 0.42], [0.3, 0.72], [0, 0.82], [-0.3, 0.72], [-0.48, 0.42]], 0.06, 0.04), "#ffb648", at(0, 2.02, F + 0.36)); s.add(box(0.06, 0.8, 0.06, 0.02), GOLD, at(0, 2.4, F + 0.43)); s.add(blob(0.1, 0.1, 0.1, 9), GOLD, at(0.52, 1.95, F + 0.42));
  // Stair body: stepped iron type-bed.
  const ROWS = 4;
  for (let i = 0; i < ROWS; i++) m.add(box(3.7 - i * 0.18, 0.26 + i * 0.22, 0.52, 0.09, fine), i % 2 ? IRON : "#533d92", at(0, (0.26 + i * 0.22) / 2 - 0.04, -0.3 - i * 0.48));
  for (const d of [-1, 1]) m.add(sweep([[d * 2.02, 0.1, -0.05], [d * 1.98, 0.5, -0.5], [d * 1.9, 0.98, -1.5], [d * 1.86, 1.15, -2.2]], 0.17, 0.2, { seg: n(10), rad: n(8, 6) }), CORAL);
  const keys = new Bag(), spans: number[] = [];
  const words = ["GLOW", "SCOOP", "EXTRA", "NEWS"];
  words.forEach((word, r) => [...word].forEach((ch, i) => {
    const R = 0.285, x = (i - (word.length - 1) / 2) * 0.68 + (r % 2 ? 0.04 : -0.04), y = 0.24 + r * 0.22, z = -0.27 - r * 0.48;
    let tri = 0; const tally = (b: Bag) => { const geo = b.build(); tri = geo.attributes.position.count; geo.dispose(); };
    const make = (b: Bag) => b.in(at(x, y, z, 0.2, 0, 0), () => {
      b.add(lathe([[0, -0.1], [R * 0.7, -0.1], [R, 0.05], [R, 0.13], [R * 0.86, 0.16], [R * 0.8, 0.13], [0, 0.11]], n(16, 9), 0.03), GOLD, undefined, { shade: 0.6 });
      b.add(lathe([[0, 0.1], [R * 0.82, 0.1], [R * 0.78, 0.17], [0, 0.145]], n(14, 8), 0.02), (r + i) % 5 === 2 ? "#ff7f9c" : (r * 2 + i) % 5 === 0 ? "#7fe0c4" : CREAM, undefined, { shade: 0.2 });
      if (!small) letters(b, ch, at(0, 0.165, 0, -Math.PI / 2), { size: 0.25, fat: 0.13, color: "#3b1f6e", rough: true, wobble: 0.2 });
    });
    make(keys); const probe = new Bag(); make(probe); tally(probe); spans.push(tri);
  }));
  const keyGeo = keys.build(), beat = new Float32Array(keyGeo.attributes.position.count);
  let from = 0; spans.forEach((c, i) => { beat.fill(((i * 7) % spans.length) / spans.length, from, from + c); from += c; });
  keyGeo.setAttribute("aBeat", new BufferAttribute(beat, 1));

  // ---- chimney with a cinder in a cage
  const CX = 2.35, CY = 9.15, CIZ = -4.6;
  m.add(lathe([[0, 0], [0.72, 0], [0.62, 0.9], [0.66, 1.25], [0, 1.25]], n(20), 0.12), CORAL, at(CX, CY - 0.6, CIZ, 0, 0, -0.06));
  s.in(at(CX + 0.05, CY + 0.65, CIZ, 0, 0, -0.06), () => {
    s.add(lathe([[0, 0], [0.8, 0], [0.98, 0.14], [0.92, 0.3], [0.5, 0.26], [0, 0.26]], n(26), 0.07), BRASS);
    const bars = small ? 6 : 8;
    for (let i = 0; i < bars; i++) { const a = (i / bars) * Math.PI * 2 + 0.2, c = Math.cos(a), si = Math.sin(a); s.add(sweep([[c * 0.8, 0.2, si * 0.8], [c * 1.12, 0.95, si * 1.12], [c * 0.72, 1.75, si * 0.72], [c * 0.1, 2.1, si * 0.1]], 0.06, 0.06, { seg: n(9), rad: 5 }), "#b8652f"); }
    s.add(ring(1.08, 0.055, n(28), 5), "#b8652f", at(0, 0.95, 0, Math.PI / 2));
    s.add(lathe([[0, 2.0], [0.42, 2.0], [0.46, 2.1], [0.16, 2.4], [0, 2.42]], n(18), 0.05), GOLD); s.add(ring(0.17, 0.05, 14, 6), GOLD, at(0, 2.58, 0));
  });
  // The cinder itself: a lumpy coal with bright cracks painted by height noise.
  const coal = blob(0.78, 0.74, 0.78, n(22)), cp = coal.attributes.position;
  for (let i = 0; i < cp.count; i++) { const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i), k = 1 + 0.1 * Math.sin(x * 6 + 1) * Math.cos(y * 5) + 0.08 * Math.sin(z * 7 + y * 4); cp.setXYZ(i, x * k, y * k, z * k); }
  coal.computeVertexNormals();
  g.add(coal, "#ff3a12", at(CX + 0.1, CY + 1.62, CIZ), { shade: 0, paint: (p, c) => { const v = Math.sin(p.x * 7 + p.y * 3) * Math.cos(p.y * 8 - p.z * 4) + Math.sin(p.z * 9) * 0.4; if (v > 0.35) c.set("#ffb12e"); else if (v < -0.45) c.set("#a81616"); } });

  // ---- rollers
  const roll = new Bag(), LEN = 5.7;
  roll.add(lathe([[0, -LEN / 2 - 0.35], [0.26, -LEN / 2 - 0.35], [0.26, -LEN / 2], [0.9, -LEN / 2], [1, -LEN / 2 + 0.12], [1, LEN / 2 - 0.12], [0.9, LEN / 2], [0.26, LEN / 2], [0.26, LEN / 2 + 0.35], [0, LEN / 2 + 0.35]], n(30), 0.06), BRASS, at(0, 0, 0, 0, 0, Math.PI / 2), { shade: 0.35 });
  for (const x of [-2.62, 2.62]) roll.add(slab(cogShape(1.2, small ? 9 : 14, 0.14), 0.2, 0.04, 1, fine), "#c9683f", at(x, 0, 0, 0, Math.PI / 2, 0), { shade: 0.2 });
  // Raised type wrapped round the barrel, so you can see it turn.
  const blocks = [8, 11, 18][q];
  for (let i = 0; i < blocks; i++) { const a = i * 2.39996, x = -2.1 + ((i * 0.618) % 1) * 4.2; roll.add(box(0.36 + (i % 3) * 0.2, 0.18, 0.3, 0.05), i % 4 === 0 ? CORAL : "#ffd873", at(x, Math.cos(a) * 0.99, Math.sin(a) * 0.99, a, 0, 0), { shade: 0.2 }); }
  const ROLL = [[4.72, F + 0.55, 0.62, 1], [5.98, F + 0.42, 0.74, -1], [7.25, F + 0.5, 0.6, 1]] as const;

  // ---- paper: up through the rollers, then out of the roof and folded along the eaves
  const tex = newsprint();
  const paper = toyOwn("#ffffff", { side: DoubleSide, rough: 0.85, paint: 0.25, glow: "#ffffff", glowPower: 0.16 });
  paper.map = tex; paper.emissiveMap = tex;
  const time = { value: 0 }, beatOn = { value: 1 };
  sway(paper, "attribute float aLoose; uniform float uT;", "transformed.y += sin(aLoose * 22. - uT * 3.2) * .13 * smoothstep(.02, .2, aLoose) * smoothstep(1., .8, aLoose); transformed.z += sin(aLoose * 15. - uT * 2.3) * .1 * smoothstep(.02, .3, aLoose);", { uT: time }, "paper");
  const X: P3 = [1, 0, 0];
  const web = strip([[-0.35, 4.0, F + 0.3], [-0.35, 4.15, F + 1.0], [-0.35, 4.75, F + 1.22], [-0.35, 5.3, F + 0.75], [-0.35, 5.6, F - 0.1], [-0.35, 6.5, F - 0.2], [-0.35, 6.75, F + 0.6], [-0.35, 7.0, F + 1.02], [-0.35, 7.5, F + 1.1], [-0.35, 7.92, F + 0.6], [-0.35, 8.0, F - 0.2]], 3.0, small ? 22 : 40, () => X, 0);
  // The loose stream: a great loop off the roof, then a concertina along the gutter.
  const stream: P3[] = [[-1.3, 9.9, -4.3], [-1.35, 11.0, -4.2], [-1.2, 11.9, -3.9], [-1.7, 12.3, -3.2], [-2.6, 11.9, -2.6], [-3.3, 10.8, -2.4], [-3.9, 9.6, -1.9], [-4.15, 8.6, -1.25], [-4.05, 7.5, -0.95], [-4.2, 6.4, -1.1], [-4.1, 5.2, -0.95], [-3.95, 4.35, -0.9], [-3.45, 3.9, -0.85]];
  const folds: P3[] = []; for (let i = 0; i < 13; i++) folds.push([-2.95 + i * 0.5, 3.84 + Math.cos(i * 0.52) * 0.05, F + 1.36 + (i % 2 ? 0.24 : -0.2)]);
  const tail: P3[] = [[3.5, 3.75, -0.85], [3.95, 3.35, -0.7], [3.85, 2.8, -0.55]];
  const all = [...stream, ...folds, ...tail];
  const bend = (u: number) => Math.min(1, Math.max(0, (u - 0.545) / 0.07));
  const flow = strip(all, 0.95, small ? 80 : 150, (u) => { const k = bend(u) * bend(u) * (3 - 2 * bend(u)) * Math.PI / 2, e = u > 0.94 ? (u - 0.94) * 9 : 0; return [Math.cos(k) + e, Math.sin(k), 0.05]; }, 0);
  // The gutter rail the fold hangs from.
  s.add(sweep([[-3.4, 4.24, F + 1.2], [0, 4.3, F + 1.22], [3.4, 4.22, F + 1.2]], 0.06, 0.06, { seg: 8, rad: 6 }), "#c9683f");

  // ---- sign: a masthead on two chains
  const sign = new Group(), sb = new Bag(), scale = 0.5;
  const plate = (k: number, h: number) => softShape([[-2.75 * k, -h], [0, -h * 1.06], [2.7 * k, -h * 0.98], [2.98 * k, -h * 0.4], [2.86 * k, h * 0.72], [1.7 * k, h * 1.02], [0.2, h * 1.16], [-1.8 * k, h * 1.0], [-2.95 * k, h * 0.7], [-3.02 * k, -h * 0.5]], n(36, 18));
  sb.add(slab(plate(1, 1.12), 0.22, 0.1), GOLD); sb.add(slab(plate(0.95, 0.98), 0.24, 0.07), "#2a1746", at(0, 0, 0.08), { shade: 0.3 });
  const [w1, w2] = PLACE_BY_ID.news.name.toUpperCase().split(/ (?=\S+$)/);
  letters(sb, w1, at(0, 0.52, 0.32), { size: scale, fat: 0.15, gap: 0.09, color: CREAM, rough: q < 2 });
  letters(sb, w2, at(0, -0.4, 0.32), { size: 0.84, fat: 0.155, gap: 0.12, color: "#ff8a4a", rough: q < 2 });
  for (const d of [-1, 1]) { sb.add(sweep([[d * 1.7, -0.3, -0.1], [d * 1.72, -0.6, -0.8]], 0.09, 0.09, { seg: 2, rad: 6 }), GOLD); }
  sign.position.set(0.1, 9.1, F + 0.65); sign.rotation.z = 0.02;

  // ---- assemble
  const root = new Group(), hall = new Group(), glass = glassMaterial(), poser = new Poser();
  const rollers = instances(roll, SHINY(), 3), tint = new Color(); ["#ffffff", "#ffd2b0", "#fff0c8"].forEach((c, i) => rollers.setColorAt(i, tint.set(c)));
  const keyMat = toyOwn("#ffffff", { vertex: true, rough: 0.45, rim: 0.8 });
  sway(keyMat, "attribute float aBeat; uniform float uT; uniform float uBeat;", "float tap = pow(max(0., sin(uT * 2.1 * uBeat + aBeat * 6.283 * 3.)), 14.); transformed.y -= tap * .1; transformed.z += tap * .02;", { uT: time, uBeat: beatOn }, "keys");
  const keyMesh = new Mesh(keyGeo, keyMat); keyMesh.receiveShadow = true;
  const webMesh = new Mesh(web.g, paper), flowMesh = new Mesh(flow.g, paper); flowMesh.castShadow = true;
  sign.add(meshOf(sb, MATTE()));
  const HOT = [CX + 0.1, CY + 1.62, CIZ] as const;
  const puffs: Puff[] = [
    { p: [HOT[0], HOT[1], HOT[2] + 0.6], color: "#ff4a1c", size: 2.9, power: 0.5 }, { p: [HOT[0], HOT[1], HOT[2] + 0.8], color: "#ffb347", size: 1.3, power: 0.3 },
    { p: [-2.05, 2.35, F + 0.5], color: "#ff9a35", size: 1.5, power: 0.3 }, { p: [2.05, 2.5, F + 0.5], color: "#ff9a35", size: 1.35, power: 0.3 }, { p: [0, 2.4, F + 0.7], color: "#ff9a35", size: 1.2, power: 0.25 },
  ];
  for (let i = 0; i < 5; i++) puffs.push({ p: [HOT[0], HOT[1] + 1.0, HOT[2]], color: "#6a4a94", size: 0.62, rise: 2.8, rate: 0.18, phase: i / 5, drift: [0.8, 0, -0.3], light: 0 });
  for (let i = 0; i < [8, 14, 20][q]; i++) puffs.push({ p: [HOT[0] + Math.sin(i * 5) * 0.5, HOT[1] + 0.3, HOT[2] + Math.cos(i * 4) * 0.5], color: i % 3 ? "#ff7a2a" : "#ffd05a", size: 0.13, power: 1.6, rise: 2.4 + (i % 4) * 0.5, rate: 0.36 + (i % 3) * 0.06, drift: [Math.sin(i * 2.2) * 0.9, 0, Math.cos(i * 3.1) * 0.9] });
  const air = new Puffs(puffs);
  hall.add(meshOf(m, MATTE()), meshOf(s, SHINY()), meshOf(g, glass, false), rollers, webMesh, flowMesh, keyMesh, sign);
  root.add(hall, air.mesh);

  const bounce = new Bounce(hall, sign, 0.03);
  let turn = 0, speed = 1;
  return {
    object: root, focus: { y: 5.2, distance: 15 },
    hover: (on) => bounce.hover(on),
    update(dt, t) {
      const lamp = bounce.step(dt, t);
      speed += ((bounce.on ? 2.6 : 1) - speed) * Math.min(1, dt * 4);
      turn += dt * speed * 0.9; time.value = t;
      // Clank: every beat the whole press shrugs.
      const clank = Math.pow(Math.max(0, Math.sin(turn * 3.2)), 12);
      hall.scale.y *= 1 + clank * 0.006;
      ROLL.forEach(([y, z, r, d], i) => poser.set(rollers, i, Math.sin(turn * 3.2 + i) * 0.015, y - clank * 0.04 * (i - 1), z, (d * turn * 0.62) / r, 0, 0, 1, r, r));
      rollers.instanceMatrix.needsUpdate = true;
      tex.offset.y = (turn * 0.62) / 6 % 1;
      glass.uniforms.uPower.value = lamp * (1 + clank * 0.08); glass.uniforms.uT.value = t; air.update(t, lamp * (0.94 + 0.06 * Math.sin(t * 5.3)));
    },
    dispose() { tex.dispose(); disposeTree(root, [glass, paper, keyMat, air.mesh.material]); },
  };
}
