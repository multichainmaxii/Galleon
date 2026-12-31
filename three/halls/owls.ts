/** Hoot & Quill: a flint and oak dovecote tower with owls in the nesting holes, and a sorting counter under a lantern. */
import { lettering } from "../shops/kit";
import { Color, Group, Matrix4, Vector3, type Mesh } from "three";
import type { Building, Quality } from "../contracts";
import { fabric } from "./kit";
import {
  signBoard, signLamps, at, Bag, ball, block, C, chain, chance, clamp, disposeTree, douse, instances, lantern, lathe, lightAt, opening, Panes, plume, Poser, Puffs, quoins, raise, ring, rivets, rod, segsFor, shape, slab, slates, smooth, solid, stray, sweep, voussoirs, Welcome, Works, patch,
  type P3, type Puff,
} from "./kit";

const RIV = ball(1, 1, 0.6, 7);
const TX = -0.95, TZ = -3.7, FACETS = 16, UR = 3.12, JETTY = 4.72;
/** The tower leans a little on its footings, and is wider at the foot. */
const girth = (y: number) => 2.98 - 0.26 * smooth(0, 4.4, y);
const wall = (y: number, a: number, off = 0): P3 => [TX + Math.sin(a) * (girth(y) + off), y, TZ + Math.cos(a) * (girth(y) + off)];
const onWall = (y: number, a: number, off = 0) => { const p = wall(y, a, off); return at(p[0], p[1], p[2], 0, a, 0); };

/** A tawny owl about 45 cm tall, in three pieces: body, head, eyelids. */
function owlParts(q: Quality) {
  const n = segsFor(q), body = new Bag(), head = new Bag(), lid = new Bag(), brown = "#6a5a45", dark = "#33291f", pale = "#c4b596", f = plume(0.075, 0.05, 0.5, 2), long = plume(0.2, 0.05, 0.6, 3);
  body.add(ball(0.105, 0.17, 0.1, n(14, 8)), pale, at(0, 0.2, 0.01, 0.1), "fur", 0.8);
  // Breast feathers in rows, each with a dark shaft streak.
  const rows = [3, 5, 7][q];
  for (let r = 0; r < rows; r++) for (let i = 0; i < 7; i++) {
    const y = 0.33 - (r / rows) * 0.25, a = (i - 3 + (r % 2) * 0.5) * 0.3, w = Math.sqrt(Math.max(0.05, 1 - ((y - 0.2) / 0.175) ** 2)), m = at(Math.sin(a) * 0.107 * w, y + 0.02, 0.012 + Math.cos(a) * 0.104 * w, -0.12 + (y - 0.2) * -2.2, a, stray(i + r * 9) * 0.12, 1.25);
    body.add(f, (i * 5 + r * 3) % 7 ? pale : "#94815f", m, "fur");
  }
  for (const s of [-1, 1]) {
    body.add(ball(0.04, 0.135, 0.085, n(10, 6)), brown, at(s * 0.098, 0.215, -0.015, 0.16, 0, s * -0.1), "fur");
    for (let l = 0; l < 3; l++) for (let i = 0; i < 4; i++) body.add(l < 2 ? f : long, [brown, "#84694a", dark][(l + i) % 3], at(s * (0.132 + l * 0.004), 0.3 - l * 0.07, 0.055 - i * 0.04, 0.12 + l * 0.05, s * 1.35, 0, l < 2 ? 1.25 : 0.95), "fur");
    for (let k = -1; k <= 1; k++) body.add(sweep([[s * 0.045, 0.035, 0.03], [s * 0.045 + k * 0.016, 0.022, 0.06], [s * 0.045 + k * 0.022, -0.004, 0.078]], (u) => 0.011 * (1 - u * 0.6), 0.01, { seg: 3, rad: 4 }), "#2a2622", null, "leather");
  }
  for (let i = -2; i <= 2; i++) body.add(long, i % 2 ? dark : brown, at(i * 0.022, 0.13, -0.085, 0.5, Math.PI, i * 0.07, 1.05), "fur");
  // Head: the two pale dishes of the face, dark-rimmed.
  head.add(ball(0.112, 0.098, 0.1, n(16, 9)), brown, at(0, 0.055, 0), "fur");
  for (const s of [-1, 1]) {
    const m = at(s * 0.043, 0.052, 0.076, 0.02, s * 0.34, 0);
    head.in(m, () => {
      head.add(lathe([[0, 0.004], [0.028, 0.006], [0.052, 0.02], [0.058, 0.014], [0.05, -0.02]], n(18, 9)), "#c4b18d", at(0, 0, 0, Math.PI / 2, 0, 0, 1, 1, 1.12), "fur");
      head.add(ring(0.056, 0.006, n(18, 9), 4), dark, at(0, 0, 0.012, 0, 0, 0, 1, 1.12, 1), "fur");
      head.add(ball(0.027, 0.027, 0.016, n(12, 7)), "#b06f1c", at(-s * 0.004, 0.002, 0.014), "glaze"); head.add(ball(0.019, 0.019, 0.013, n(10, 6)), "#050505", at(-s * 0.004, 0.002, 0.02), "glaze");
      for (let i = 0; i < (q ? 8 : 0); i++) { const a = (i / 8) * Math.PI * 2; head.add(block(0.004, 0.022, 0.003, 0), "#8b7452", at(Math.sin(a) * 0.04, Math.cos(a) * 0.044, 0.02, 0, 0, -a), "fur"); }
    });
    lid.add(ball(0.031, 0.031, 0.021, 9), "#7d6648", at(s * 0.043, 0.054, 0.086, 0.02, s * 0.34, 0), "fur");
    head.add(sweep([[s * 0.006, 0.075, 0.098], [s * 0.035, 0.112, 0.085], [s * 0.078, 0.128, 0.045]], (u) => 0.012 * (1 - u * 0.5), 0.008, { seg: 5, rad: 4 }), "#d0bf9b", null, "fur");
  }
  head.add(sweep([[0, 0.064, 0.096], [0, 0.044, 0.12], [0, 0.018, 0.11]], (u) => 0.013 * (1 - u * 0.75), 0.012, { seg: 5, rad: 5 }), "#8a7b4e", null, "glaze");
  for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.3 + Math.PI; head.add(f, i % 2 ? dark : brown, at(Math.sin(a) * 0.09, 0.09, Math.cos(a) * 0.08, 0.3, a, 0, 0.9), "fur"); }
  return [body, head, lid];
}

export function makeOwls(q: Quality): Building {
  const n = segsFor(q), W = new Works(), u = W.up, glass = new Panes(), many = q === 2;
  const perches: { m: Matrix4; size: number; tint: string }[] = [], tints = ["#ffffff", "#d8cdbd", "#a89c8e", "#ffe9cc"];
  const perch = (m: Matrix4, size = 1) => perches.push({ m, size: 1.22 * size * (0.94 + chance(perches.length * 3) * 0.16), tint: tints[perches.length % 4] });

  // ---- tower: footings, flint, and lacing courses of dressed stone
  u.add(lathe([[0, 0], [3.2, 0], [3.18, 0.26], [3.06, 0.36], [0, 0.36]], n(44, 20)), C.soot, at(TX, 0, TZ), "rock", 0.8);
  u.add(patch((a, v, o) => { const y = v * JETTY, k = (a - 0.5) * Math.PI * 2, p = wall(y, k, Math.sin(k * 5 + y * 2) * 0.012); o.set(p[0], p[1], p[2]); }, n(48, 20), 8), "#6a6252", null, "rock", 0.75);
  for (const [y, h] of [[1.02, 0.17], [2.42, 0.15], [3.78, 0.16]] as const) {
    const c = many ? 40 : 28; for (let i = 0; i < c; i++) { const a = ((i + 0.5) / c - 0.5) * Math.PI * 1.3; u.add(block((girth(y) * Math.PI * 1.3) / c - 0.014, h + stray(i) * 0.015, 0.2, 0.015), i % 5 ? C.lime : C.soot, onWall(y + stray(i * 3) * 0.01, a, -0.05), "rock"); }
  }
  // Knapped flints, laid one by one in rough courses in the mortar: dark glassy faces, pale rinds.
  const course = [0.32, 0.25, 0.18][q], knap = [5, 6, 5].map((k, i) => { const g = ball(0.5, 0.5, 0.5, k), p = g.attributes.position; for (let v = 0; v < p.count; v++) { const x = p.getX(v), y = p.getY(v), z = p.getZ(v), f = 1 + 0.16 * Math.sin(x * 9 + i * 2) * Math.cos(y * 8 + i) + 0.1 * Math.sin(z * 11 + i); p.setXYZ(v, x * f, y * f, Math.min(z * f, 0.3 + x * 0.12)); } const flat = g.toNonIndexed(); flat.computeVertexNormals(); return flat; });
  for (let r = 0, y = 0.46; y < 4.5; r++, y = 0.46 + r * course) { if (Math.abs(y - 1.02) < 0.13 || Math.abs(y - 2.42) < 0.13 || Math.abs(y - 3.78) < 0.13) continue; const c = Math.round((girth(y) * 3) / (course * 1.12)); for (let i = 0; i < c; i++) { const id = r * 61 + i, a = ((i + 0.5 + (r % 2) * 0.5 + stray(id) * 0.16) / c - 0.5) * 3; if (Math.abs(a) < 0.27 && y < 2.4) continue; const s = course * (0.9 + chance(id * 3) * 0.32), rind = chance(id * 11); u.add(knap[id % 3], rind > 0.8 ? "#837d6e" : rind > 0.45 ? "#4e5154" : rind > 0.2 ? "#3a3d42" : "#66625a", onWall(y + stray(id * 7) * course * 0.14, a, 0.0).multiply(at(0, 0, 0, 0, 0, stray(id * 5) * 0.7, s * 1.42, s * 1.14, 0.1 + chance(id * 9) * 0.05)), "rock"); } }

  // ---- door in a stone surround
  const DZ = wall(1, 0)[2] + 0.24, spring = 1.72, dw = 1.06;
  u.in(at(TX, 0, 0), () => {
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) u.add(block(i % 2 ? 0.3 : 0.4, spring / 5 - 0.012, 0.5, 0.022), C.lime, at(s * (dw / 2 + (i % 2 ? 0.15 : 0.2)), (i + 0.5) * (spring / 5) + 0.16, DZ - 0.25), "rock");
    voussoirs(u, 0, spring + 0.16 - 0.1, DZ - 0.25, dw / 2 + 0.03, 0.3, 0.52, 9, C.lime, "rock", Math.PI / 2 * 0.99);
    u.add(slab(opening(dw + 0.12, 0.14, spring + 0.1, dw / 2 + 0.04), 0.05), "#0d0b0a", at(0, 0, DZ - 0.3), "plain");
    // Oak planks, studs, long strap hinges, a wicket for the night post.
    const boards = 6; for (let i = 0; i < boards; i++) { const w = dw / boards, x = -dw / 2 + (i + 0.5) * w, top = spring + 0.08 + Math.sqrt(Math.max(0, (dw / 2) ** 2 - x * x)); u.add(block(w - 0.012, top - 0.18, 0.06, 0.01), i % 2 ? "#4c3626" : "#432e21", at(x, 0.18 + (top - 0.18) / 2, DZ - 0.17 + stray(i) * 0.004), "timber"); }
    for (const y of [0.58, 1.66]) { u.add(slab([[-0.52, -0.035], [0.3, -0.022], [0.4, -0.07], [0.46, 0], [0.4, 0.07], [0.3, 0.022], [-0.52, 0.035]], 0.02, 0.004), C.iron, at(0, y, DZ - 0.115), "iron"); rivets(u, [-0.45, y, DZ - 0.114], [0.24, y, DZ - 0.114], 6, 0.016); }
    for (let r = 0; r < 4; r++) rivets(u, [-0.44, 0.8 + r * 0.2, DZ - 0.138], [0.44, 0.8 + r * 0.2, DZ - 0.138], 6, 0.013);
    u.add(ring(0.065, 0.011, 16, 5), C.brass, at(0.38, 1.12, DZ - 0.1, 0.15), "brass"); u.add(block(0.09, 0.2, 0.02, 0.006), C.iron, at(0.38, 1.16, DZ - 0.125), "iron");
    u.add(block(0.34, 0.07, 0.03, 0.008), C.brass, at(-0.06, 1.2, DZ - 0.125), "brass", 0.9); u.add(block(0.26, 0.022, 0.035, 0), "#0a0908", at(-0.06, 1.2, DZ - 0.12));
    u.add(block(1.75, 0.17, 0.62, 0.03), C.soot, at(0, 0.085, DZ + 0.02, 0.012, 0.01), "rock"); u.add(block(1.35, 0.13, 0.5, 0.03), C.lime, at(0.02, 0.2, DZ - 0.12), "rock", 0.8);
  });

  // ---- nesting holes in the flint: sill, jambs, lintel, and the dark behind
  const hole = (m: Matrix4, w: number, h: number, stone: boolean) => W.in(m, () => {
    const c = stone ? C.lime : C.oak, k = stone ? "rock" as const : "timber" as const, d = stone ? 0.26 : 0.2;
    u.add(block(w, h, 0.02, 0), "#060505", at(0, h / 2, -0.08)); u.add(block(w + 0.36, 0.085, d + 0.22, 0.016), c, at(0, -0.045, d / 2 - 0.04, 0.03), k);
    for (const s of [-1, 1]) u.add(block(0.12, h, d, 0.014), c, at(s * (w / 2 + 0.06), h / 2, 0), k, 0.95);
    u.add(block(w + 0.34, 0.13, d + 0.05, 0.018), c, at(0, h + 0.06, 0.01), k);
    // Straw poking over the sill.
    for (let i = 0; i < (q ? 7 : 3); i++) u.add(block(0.008, 0.2, 0.008, 0), "#8c7a4a", at(stray(i * 3 + m.elements[12]) * w * 0.45, 0.004, d * 0.55 + 0.03, 1.2 + stray(i) * 0.3, stray(i * 5), stray(i * 9)), "paper");
  });
  for (const a of [-1.02, -0.5, 0.0, 0.48]) { const m = onWall(2.78, a, 0.03); hole(m, 0.5, 0.62, true); perch(m.clone().multiply(at(stray(a) * 0.05, 0.0, 0.12)), 1); }

  // ---- jetty: carved brackets, a bressummer, and the oak storey above
  const step = (Math.PI * 2) / FACETS, span = 2 * UR * Math.tan(step / 2);
  const lean = at(TX, 0, TZ, 0.004, 0, 0.014).multiply(at(-TX, 0, -TZ));
  const bracket = shape([[0, 0], [0.5, 0], [0.5, -0.1], [0.4, -0.13], [0.36, -0.24], [0.2, -0.33], [0.16, -0.52], [0.06, -0.62], [0, -0.66]]), prop = slab(bracket, 0.15, 0.014, 4);
  for (let i = 0; i < FACETS; i++) {
    const a = i * step + step / 2; if (Math.cos(a) < -0.35) continue;
    u.add(prop, C.oak, at(TX + Math.sin(a) * girth(4.6), JETTY - 0.04, TZ + Math.cos(a) * girth(4.6), 0, a - Math.PI / 2, 0).multiply(at(-0.06, 0, 0.075)), "timber");
  }
  W.in(lean, () => {
    u.add(lathe([[2.4, JETTY - 0.03], [UR + 0.05, JETTY - 0.03], [UR + 0.05, JETTY + 0.02], [2.4, JETTY + 0.02]], n(32, 16)), C.bog, at(TX, 0, TZ), "timber");
    for (let i = 0; i < FACETS; i++) {
      const a = i * step - (Math.floor(FACETS / 2) * step), front = Math.cos(a); if (front < -0.4) continue;
      const f = at(TX + Math.sin(a) * UR, 0, TZ + Math.cos(a) * UR, 0, a, 0), sag = stray(i) * 0.02;
      W.in(f, () => {
        W.beam(span + 0.1, 0.26, 0.24, C.oak, at(0, JETTY + 0.13, 0.03, 0, 0, sag * 0.4)); W.beam(span + 0.04, 0.2, 0.2, C.oak, at(0, 7.42, 0.0)); W.beam(span, 0.13, 0.15, C.bog, at(0, 6.74 + sag, 0));
        u.add(block(span, 2.6, 0.06, 0), C.wash, at(0, 6.1, -0.06), "plaster", 0.82 + chance(i) * 0.2);
        W.post(0.2, 2.6, 0.2, C.oak, at(-span / 2, 6.1, 0.015, 0, -step / 2, stray(i * 3) * 0.008));
        for (const y of [JETTY + 0.12, 7.42]) for (const s of [-1, 1]) u.add(rod(0.014, 0.05, 6), "#5c4330", at(s * (span / 2 - 0.13), y, 0.14, Math.PI / 2), "timber");
        const kind = Math.abs(i - 8) % 2;
        if (kind === 0 && front > 0.1) { const m = at(0, 5.72, 0.05); hole(m, 0.5, 0.62, false); if (front > 0.3) perch(lean.clone().multiply(f).multiply(m).multiply(at(stray(i) * 0.06, 0, 0.13)), 1.02); }
        else if (front > 0.1) {
          for (const s of [-1, 1]) { const len = 1.0; W.post(0.12, len, 0.12, C.oak, at(s * 0.3, 5.36, 0.0, 0, 0, s * 0.42)); }
          glass.add(0.46, 0.62, at(0, 0, 0).multiply(lean).multiply(f).multiply(at(0, 6.32, 0.0)), "#ff9d47", 1, i * 1.7, 0.75); for (const s of [-1, 1]) W.post(0.07, 0.72, 0.12, C.bog, at(s * 0.26, 6.32, 0.02)); W.beam(0.6, 0.07, 0.14, C.bog, at(0, 5.98, 0.03)); W.beam(0.6, 0.07, 0.12, C.bog, at(0, 6.67, 0.02)); u.add(block(0.03, 0.62, 0.05, 0.004), C.lead, at(0, 6.32, 0.01), "iron");
        }
      });
    }
    // ---- roof: a slated cone with a kick at the eaves, sagging to the left
    const cone = (t: number, v: number, o: Vector3) => { const a = (t - 0.5) * Math.PI * 1.36, r = 0.72 + 2.95 * Math.pow(1 - v, 1.18) + 0.03 * Math.sin(a * 4 + v * 3), y = 7.36 + v * 3.95 - 0.13 * Math.sin(v * Math.PI) * (1 + Math.sin(a + 0.8)); o.set(TX + Math.sin(a) * r - v * 0.12, y, TZ + Math.cos(a) * r); };
    u.add(patch((a, b, o) => { cone(a, b, o); o.y -= 0.03; }, n(36, 18), 8), "#1f2226", null, "plain");
    slates(u, cone, (v) => ((0.72 + 2.95 * Math.pow(1 - v, 1.18)) * Math.PI * 1.36) / (many ? 0.27 : 0.4), [9, 13, 19][q], 3);
    u.add(lathe([[3.3, 7.34], [3.62, 7.3], [3.6, 7.36], [3.3, 7.44]], n(40, 20)), C.bog, at(TX, 0, TZ), "timber");
    // Louvred lantern, lead cap, and a quill for a weathervane.
    u.in(at(TX - 0.12, 11.2, TZ, 0, 0, 0.03), () => {
      u.add(lathe([[0, 0], [0.86, 0], [0.8, 0.14], [0, 0.14]], 8), C.lead, null, "iron");
      for (let i = 0; i < 8; i++) { const a = (i + 0.5) * (Math.PI / 4); u.add(block(0.1, 0.95, 0.1, 0.012), C.oak, at(Math.sin(a) * 0.62, 0.6, Math.cos(a) * 0.62, 0, a, 0), "timber"); for (let k = 0; k < 4; k++) u.add(block(0.42, 0.02, 0.13, 0), C.bog, at(Math.sin(a + Math.PI / 8) * 0.57, 0.28 + k * 0.21, Math.cos(a + Math.PI / 8) * 0.57, 0, a + Math.PI / 8, 0).multiply(at(0, 0, 0, 0.6)), "timber"); }
      u.add(lathe([[0, 1.05], [0.85, 1.02], [0.82, 1.1], [0.42, 1.5], [0.12, 2.2], [0, 2.3]], 16), C.lead, null, "iron");
      u.add(rod(0.022, 1.3, 6), C.iron, at(0, 2.8, 0), "iron"); u.add(ball(0.075, 0.075, 0.075, 8), C.brass, at(0, 2.5, 0), "brass");
      u.add(sweep([[-0.62, 3.0, 0], [0, 3.05, 0], [0.75, 3.32, 0]], (k) => 0.02 + Math.sin(clamp(k * 1.25 - 0.25) * Math.PI) * 0.13, 0.012, { seg: 12, rad: 4 }), C.iron, null, "iron");
    });
    glass.add(0.7, 0.8, lean.clone().multiply(at(TX - 0.12, 11.8, TZ + 0.3)), "#ff9d47", 1, 4, 0.6);
  });

  // ---- the sorting wing on the right: flint, quoins, a sagging slate roof
  const X0 = 1.35, X1 = 4.55, WZ = -2.35;
  u.add(block(X1 - X0, 3.7, 4.5, 0.02), C.flint, at((X0 + X1) / 2, 1.85, WZ - 2.25), "rock"); quoins(u, X1, WZ, 0, 3.6, -1);
  const wingRoof = (a: number, v: number, o: Vector3) => { o.set(X0 - 0.5 + a * (X1 - X0 + 0.75), 3.52 + v * 2.05 - 0.16 * Math.sin(a * Math.PI) * v - 0.05 * Math.sin(v * Math.PI), WZ + 0.28 - v * 2.5); };
  u.add(patch((a, b, o) => { wingRoof(a, b, o); o.y -= 0.03; }, 8, 4), "#1f2226"); slates(u, wingRoof, many ? 14 : 9, [6, 8, 12][q], 7);
  for (let i = 0; i < 9; i++) { const o = new Vector3(); wingRoof((i + 0.5) / 9, 1, o); u.add(sweep([[-0.24, 0, 0], [0.24, 0, 0]], 0.1, 0.09, { seg: 2, rad: 6 }), "#4d4640", at(o.x, o.y + 0.04, o.z, 0, 0, stray(i) * 0.04), "brick"); }
  u.add(slab([[-2.6, 0], [0.1, 0], [-1.25, 1.95]], 0.12), C.wash, at(X1 - 0.02, 3.62, WZ + 0.05, 0, Math.PI / 2, 0).multiply(at(1.25, 0, 0)), "plaster", 0.7);

  // ---- counter under a pent roof
  const post = (x: number) => { W.post(0.17, 2.6, 0.17, C.oak, at(x, 1.42, -0.3, 0, 0, stray(x) * 0.012)); u.add(block(0.32, 0.2, 0.32, 0.03), C.soot, at(x, 0.1, -0.3), "rock"); for (const s of [-1, 1]) if ((x < 2 && s > 0) || (x > 2 && s < 0)) W.post(0.1, 0.72, 0.1, C.oak, at(x + s * 0.25, 2.43, -0.3, 0, 0, -s * 0.78)); };
  post(0.98); post(4.42);
  W.beam(3.75, 0.2, 0.2, C.oak, at(2.7, 2.76, -0.3, 0, 0, -0.012)); W.beam(3.3, 0.14, 0.14, C.bog, at(2.95, 3.28, WZ + 0.1));
  const pent = (a: number, v: number, o: Vector3) => { o.set(0.72 + a * 3.98, 2.8 + v * 0.72 - 0.05 * Math.sin(a * Math.PI) - a * 0.03, -0.02 - v * 2.3); };
  for (let i = 0; i < 8; i++) u.add(block(0.08, 0.1, 2.5, 0.01), C.bog, at(0.95 + i * 0.5, 3.07, -1.15, 0.302), "timber");
  u.add(patch((a, b, o) => { pent(a, b, o); o.y -= 0.02; }, 6, 2, true), "#17140f", null, "timber"); u.add(patch((a, b, o) => { pent(a, b, o); o.y -= 0.02; }, 6, 2), "#1f2226"); slates(u, pent, many ? 16 : 10, [5, 7, 9][q], 11);
  // Lead gutter and downpipe.
  u.add(sweep([[0.7, 2.74, 0.06], [2.7, 2.69, 0.06], [4.74, 2.7, 0.06]], 0.055, 0.045, { seg: 8, rad: 6 }), C.lead, null, "iron"); u.add(sweep([[4.68, 2.68, 0.05], [4.7, 2.5, -0.1], [4.66, 2.3, -0.24], [4.66, 0.1, -0.24]], 0.04, 0.04, { seg: 12, rad: 6 }), C.lead, null, "iron");
  // The counter: panelled oak, thick worn top, brass foot rail.
  const CZ = -0.85; W.beam(3.24, 0.075, 0.62, "#5b4030", at(2.72, 1.04, CZ, 0.0, 0, 0.004), 0.014, 1.1); W.beam(3.1, 0.1, 0.44, C.oak, at(2.72, 0.95, CZ));
  for (let i = 0; i < 5; i++) { const x = 1.42 + i * 0.65; W.post(0.1, 0.84, 0.07, C.oak, at(x - 0.3, 0.48, CZ + 0.2)); u.add(block(0.5, 0.66, 0.035, 0.012), "#3b281c", at(x, 0.5, CZ + 0.16), "timber"); u.add(block(0.36, 0.5, 0.03, 0.014), "#46301f", at(x, 0.5, CZ + 0.185), "timber"); }
  W.beam(3.15, 0.12, 0.1, C.bog, at(2.72, 0.1, CZ + 0.2)); u.add(sweep([[1.2, 0.2, CZ + 0.4], [4.25, 0.2, CZ + 0.4]], 0.022, 0.022, { seg: 2, rad: 8 }), C.brass, null, "brass"); for (const x of [1.3, 2.7, 4.15]) u.add(rod(0.016, 0.2, 6), C.brass, at(x, 0.2, CZ + 0.31, Math.PI / 2), "brass");
  // Pigeonholes behind, stuffed.
  const RX = 1.62, RW = 2.72, RY = 1.12, RH = 1.6, cols = 9, rows = 5; u.add(block(RW, RH, 0.04, 0), "#120d09", at(RX + RW / 2, RY + RH / 2, WZ + 0.03), "timber");
  for (let r = 0; r <= rows; r++) W.beam(RW + 0.06, 0.028, 0.32, r === rows || r === 0 ? C.oak : "#5a412c", at(RX + RW / 2, RY + (r / rows) * RH, WZ + 0.18), 0.005);
  for (let c = 0; c <= cols; c++) W.post(0.024, RH, 0.31, "#5a412c", at(RX + (c / cols) * RW, RY + RH / 2, WZ + 0.18), 0.004);
  const cw = RW / cols, ch = RH / rows;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const id = r * 17 + c, x = RX + (c + 0.5) * cw, y = RY + r * ch + 0.02, full = chance(id); if (full < 0.14) continue;
    if (full > 0.85) { for (let k = 0; k < 4; k++) u.add(rod(0.028, 0.3, 7), k % 2 ? C.paper : "#b5a37c", at(x - 0.07 + (k % 3) * 0.062, y + 0.034 + (k > 2 ? 0.055 : 0), WZ + 0.2, Math.PI / 2, 0, 0), "paper"); continue; }
    for (let k = 0; k < (q ? 2 + Math.floor(full * 5) : 2); k++) u.add(block(cw * (0.6 + chance(id + k) * 0.24), 0.017, 0.24, 0), ["#cdbb95", "#bda97f", "#a8946b", "#d6c8a6"][(id + k) % 4], at(x + stray(id * 3 + k) * 0.02, y + 0.012 + k * 0.022, WZ + 0.21 + stray(id + k * 7) * 0.05, 0, stray(id + k) * 0.12, 0), "paper");
    if (chance(id * 7) > 0.55) u.add(block(0.17, 0.12, 0.008, 0), "#c2b088", at(x, y + 0.1, WZ + 0.3, -0.28, stray(id) * 0.2, stray(id * 5) * 0.15), "paper");
    u.add(block(0.07, 0.022, 0.006, 0), C.brass, at(x, y - 0.018, WZ + 0.345), "brass");
  }
  // On the counter: letter stacks tied in string, brass scales, ink and quill, a ledger, parcels.
  u.in(at(0, 1.08, CZ), () => {
    for (const [x, z, k] of [[1.42, 0.04, 9], [1.72, -0.08, 5], [3.55, 0.06, 12], [3.95, -0.05, 7]] as const) { for (let i = 0; i < k; i++) u.add(block(0.23, 0.013, 0.15, 0), i % 3 ? C.paper : "#ab9871", at(x + stray(i + x) * 0.012, 0.007 + i * 0.0145, z, 0, stray(i * 3 + x) * 0.1, 0), "paper"); u.add(block(0.008, k * 0.0148, 0.158, 0), C.blood, at(x, k * 0.0074, z), "cloth"); u.add(rod(0.018, 0.008, 8), "#6b2a22", at(x + 0.05, k * 0.0148, z), "glaze"); }
    const sx = 2.32; u.add(lathe([[0, 0], [0.13, 0], [0.12, 0.025], [0.03, 0.05], [0.016, 0.09], [0.014, 0.36], [0.03, 0.38], [0, 0.42]], n(16, 9)), C.brass, at(sx, 0, 0), "brass"); u.add(sweep([[sx - 0.23, 0.34, 0], [sx, 0.38, 0], [sx + 0.23, 0.37, 0]], 0.012, 0.01, { seg: 6, rad: 5 }), C.brass, null, "brass");
    for (const s of [-1, 1]) { const y = s < 0 ? 0.34 : 0.37; u.add(lathe([[0, 0], [0.07, 0.006], [0.1, 0.028], [0.095, 0.03], [0, 0.01]], n(16, 9)), C.brass, at(sx + s * 0.23, y - 0.24, 0), "brass"); for (const k of [-1, 0, 1]) u.add(sweep([[sx + s * 0.23, y, 0], [sx + s * 0.23 + k * 0.08, y - 0.215, 0.04 - Math.abs(k) * 0.06]], 0.003, 0.003, { seg: 1, rad: 3 }), C.brass, null, "brass"); }
    u.add(block(0.1, 0.012, 0.07, 0), C.paper, at(sx - 0.23, 0.115, 0, 0, 0.3), "paper");
    u.add(lathe([[0, 0], [0.045, 0], [0.05, 0.04], [0.022, 0.06], [0.024, 0.075], [0, 0.075]], 10), "#14161c", at(2.86, 0, 0.1), "glaze"); u.add(plume(0.3, 0.05, 0.7, 5), "#a89c86", at(2.93, 0.33, 0.02, 0.3, 0, -0.35), "fur");
    u.add(block(0.4, 0.045, 0.28, 0.01), C.blood, at(3.1, 0.024, -0.03, 0, -0.12), "leather"); for (const s of [-1, 1]) u.add(block(0.18, 0.012, 0.25, 0.004), C.paper, at(3.1 + s * 0.095, 0.05, -0.03 + s * -0.011, 0, -0.12, s * -0.06), "paper");
  });
  const parcel = (x: number, y: number, z: number, w: number, h: number, d: number, ry: number) => u.in(at(x, y + h / 2, z, 0, ry), () => { u.add(block(w, h, d, 0.012), "#8a7250", null, "paper"); u.add(block(w + 0.01, 0.012, d + 0.01, 0), "#3f3322", at(0, 0.02, 0), "cloth"); u.add(block(0.012, h + 0.01, d + 0.01, 0), "#3f3322", at(w * 0.1, 0, 0), "cloth"); u.add(block(w * 0.36, h * 0.3, 0.006, 0), C.paper, at(-w * 0.18, h * 0.2, d / 2), "paper"); u.add(rod(0.022, 0.012, 8), "#6b2a22", at(w * 0.1, 0.02, d / 2 + 0.004, Math.PI / 2), "glaze"); });
  // Wicker hampers and parcels by the steps.
  parcel(0.62, 0, -0.42, 0.5, 0.34, 0.42, 0.2); parcel(0.58, 0.34, -0.45, 0.34, 0.24, 0.3, -0.25); parcel(-2.55, 0, -0.42, 0.62, 0.44, 0.46, 0.12); parcel(-2.5, 0.44, -0.46, 0.4, 0.26, 0.36, -0.2); parcel(-3.12, 0, -0.62, 0.42, 0.3, 0.42, 0.5);
  // An empty travelling cage.
  u.in(at(0.66, 0.58, -0.48, 0, 0.3), () => { u.add(lathe([[0, 0], [0.15, 0], [0.15, 0.03], [0, 0.03]], 14), C.brass, null, "brass", 0.7); for (let i = 0; i < (q ? 14 : 8); i++) { const a = (i / (q ? 14 : 8)) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); u.add(sweep([[c * 0.14, 0.02, s * 0.14], [c * 0.145, 0.24, s * 0.145], [c * 0.09, 0.35, s * 0.09], [0, 0.39, 0]], 0.0045, 0.0045, { seg: 6, rad: 3 }), C.brass, null, "brass"); } u.add(ring(0.145, 0.006, 18, 4), C.brass, at(0, 0.2, 0, Math.PI / 2), "brass"); u.add(ring(0.035, 0.006, 12, 4), C.brass, at(0, 0.42, 0), "brass"); });

  // ---- brass speaking tubes, clipped to the flint, from the counter to the loft
  for (let i = 0; i < 4; i++) {
    const a = 0.54 + i * 0.047, low = 1.28 + (i % 2) * 0.17 + i * 0.03, lip = wall(low, a, 0.34);
    u.add(sweep([[lip[0] - 0.05 + i * 0.03, low, lip[2]], wall(low + 0.02, a, 0.2), wall(low + 0.24, a, 0.06), wall(2.2, a, 0.06), wall(3.4, a, 0.06), wall(4.3, a, 0.07), [wall(4.6, a, 0.5)[0], 4.62, wall(4.6, a, 0.5)[2]], [wall(4.7, a, 0.42)[0], 5.1 + i * 0.07, wall(4.7, a, 0.42)[2]]], 0.031, 0.031, { seg: n(34, 14), rad: n(8, 5) }), i % 2 ? C.brass : "#8f6532", null, "brass");
    u.add(lathe([[0.03, 0], [0.034, 0.04], [0.055, 0.085], [0.1, 0.115], [0.1, 0.122], [0.05, 0.09], [0, 0.03]], n(18, 9)), C.brass, at(lip[0] - 0.05 + i * 0.03, low, lip[2], Math.PI / 2 - 0.2, 0, 0), "brass", 1.1);
  }
  for (const y of [1.95, 2.75, 3.6]) u.add(block(0.62, 0.05, 0.02, 0.005), C.iron, onWall(y, 0.61, 0.1), "iron");

  // ---- signs
  const front = new Group(), board = new Bag(), blade = new Group(), leaf = new Bag();
  board.add(block(3.05, 0.6, 0.06, 0.012), "#2a1d15", null, "timber"); for (const s of [-1, 1]) { board.add(block(3.13, 0.05, 0.1, 0.01), C.oak, at(0, s * 0.3, 0), "timber", 1.1); board.add(block(0.05, 0.62, 0.1, 0.01), C.oak, at(s * 1.54, 0, 0), "timber", 1.1); board.add(RIV, C.iron, at(s * 1.43, 0.2, 0.03, 0, 0, 0, 0.02), "iron"); chain(board, [[s * 1.2, 0.3, 0], [s * 1.2, 0.52, 0]], 0.026); }
  signLamps(board, [-0.8, 0.8], 0.3, 0, n);
  const B = shape([[-0.42, 0.3], [0.42, 0.3], [0.44, -0.1], [0.3, -0.36], [0, -0.52], [-0.3, -0.36], [-0.44, -0.1]]); leaf.add(slab(B, 0.05, 0.01), "#2a1d15", at(0, 0, 0.025), "timber");
  for (const s of [0, Math.PI]) leaf.in(at(0, 0, 0, 0, s), () => {
    // A gilded owl in relief.
    leaf.add(ball(0.15, 0.2, 0.05, 12), "#b98a45", at(0, -0.09, 0.02), "brass"); leaf.add(ball(0.14, 0.1, 0.055, 12), "#b98a45", at(0, 0.13, 0.025), "brass"); for (const k of [-1, 1]) { leaf.add(ring(0.045, 0.013, 14, 5), "#d9a95a", at(k * 0.06, 0.13, 0.075), "brass"); leaf.add(ball(0.02, 0.02, 0.014, 7), "#0a0908", at(k * 0.06, 0.13, 0.075), "glaze"); leaf.add(plume(0.3, 0.12, 0.5, 4), "#a87b3c", at(k * 0.12, 0.05, 0.05, 0, k * 0.4, k * 0.14), "brass"); }
  });
  for (const s of [-1, 1]) chain(leaf, [[s * 0.32, 0.28, 0], [s * 0.32, 0.48, 0]], 0.024);
  front.position.set(TX + 0.05, 4.36 + 0.3, TZ + UR + 0.24); for (const m of [board]) front.add(solid(m, signBoard("owl-board", [-0.8, 0.8], 0.3))); front.children[0].position.y = -0.52; front.rotation.y = 0.02;
  const name = [{ text: "HOOT & QUILL", size: 0.37, w: 2.7, at: at(0, 0, 0.036) }], gilt = lettering(q, name, []); front.children[0].add(gilt.sheet(name, 0, () => {}));
  blade.position.set(4.35, 4.3, 0.62); const hung = solid(leaf, fabric("owl-sign")); hung.position.y = -0.5; hung.rotation.y = Math.PI / 2; blade.add(hung);
  u.add(sweep([[4.35, 4.34, -2.2], [4.35, 4.34, 1.12]], 0.024, 0.024, { seg: 2, rad: 6 }), C.iron, null, "iron"); u.add(sweep([[4.35, 3.55, -2.1], [4.35, 3.85, -1.1], [4.35, 4.3, -0.4], [4.35, 4.22, 0.0], [4.35, 4.1, -0.25]], 0.02, 0.02, { seg: 14, rad: 5 }), C.iron, null, "iron"); u.add(ball(0.05, 0.05, 0.05, 8), C.iron, at(4.35, 4.34, 1.14), "iron");
  perch(at(4.35, 4.36, 0.16, 0, 0.5), 0.95); perch(at(-1.95, 4.62, TZ + UR + 0.26, 0, 0.2), 0.95); perch(at(3.62, 2.93, -0.25, 0, -0.35), 1.05); perch(at(4.1, 1.08, -0.72, 0, -0.5), 1.08);

  // ---- lanterns, and lines of drying letters
  lantern(u, glass, 2.45, 2.6, -0.36, 0.62); u.add(rod(0.008, 0.12, 5), C.iron, at(2.45, 2.62, -0.36), "iron");
  u.add(sweep([[TX - 1.0, 2.35, wall(2.3, -0.36)[2]], [TX - 1.02, 2.62, wall(2.3, -0.36)[2] + 0.2], [TX - 1.02, 2.56, wall(2.3, -0.36)[2] + 0.42]], 0.017, 0.017, { seg: 8, rad: 5 }), C.iron, null, "iron"); lantern(u, glass, TX - 1.02, 2.56, wall(2.3, -0.36)[2] + 0.42, 0.5, "#ffb163", 2);
  const L: [P3, P3, number][] = [[[-3.72, 4.38, -1.9], [4.4, 4.05, 0.05], 0.42]];
  const line = (k: number, v: number): P3 => { const [a, b, sag] = L[k], s = Math.sin(v * Math.PI); return [a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v - s * sag, a[2] + (b[2] - a[2]) * v + s * (k ? 0.75 : 0.95)]; };
  for (let k = 0; k < L.length; k++) u.add(sweep(Array.from({ length: 9 }, (_, i) => line(k, i / 8)), 0.008, 0.008, { seg: n(22, 10), rad: 4 }), C.rope, null, "cloth");
  W.post(0.08, 1.35, 0.08, C.oak, at(4.4, 3.5, -0.02));
  const mail = new Bag(); mail.add(block(0.27, 0.18, 0.006, 0), "#c9b78f", at(0, -0.1, 0), "paper"); mail.add(slab([[-0.13, 0], [0.13, 0], [0, -0.09]], 0.006), "#b5a27a", at(0, -0.012, 0.007), "paper"); mail.add(rod(0.02, 0.01, 8), "#6b2a22", at(0, -0.09, 0.006, Math.PI / 2), "glaze"); mail.add(block(0.02, 0.06, 0.02, 0), C.oak, at(0.07, 0.01, 0), "timber"); mail.add(block(0.02, 0.06, 0.02, 0), C.oak, at(-0.07, 0.01, 0), "timber");
  const pegs: { p: P3; r: number; s: number }[] = []; for (const [k, c] of [[0, [9, 13, 17][q]]] as const) for (let i = 0; i < c; i++) pegs.push({ p: line(k, (i + 0.7 + stray(i * 3 + k) * 0.22) / (c + 0.4)), r: stray(i * 7) * 0.35, s: 0.85 + chance(i * 5 + k) * 0.45 });

  // ---- assemble
  const shade = `float r = length(p.xz - vec2(${TX.toFixed(2)}, ${TZ.toFixed(2)}));
ao *= mix(.5, 1., smoothstep(0., .8, p.y)); if (p.y < ${JETTY.toFixed(2)} && r < 3.2) ao *= mix(.34, 1., smoothstep(0., 1.5, ${JETTY.toFixed(2)} - p.y));
if (p.y > 6.2 && p.y < 7.35 && r < 3.3) ao *= mix(.4, 1., smoothstep(0., .9, 7.35 - p.y));
if (p.x > .9 && p.y < 3.3 && p.z < -.3) ao *= mix(1., .5, smoothstep(.3, 2.2, -p.z)) * mix(.55, 1., smoothstep(3.1, 2.2, p.y));
if (p.x > .9 && p.z > -1.2 && p.z < -.5 && p.y < .95) ao *= .62;`;
  const root = new Group(), built = raise(W, "owls", shade), lit = glass.build(), feather = fabric("owl-feather"), poser = new Poser(), tint = new Color(), parts = owlParts(q), count = q === 0 ? Math.min(9, perches.length) : perches.length;
  const [bodies, heads, lids] = parts.map((b) => instances(b.build(), feather, count)), post2 = instances(mail.build(), fabric("owl-sign", "", { side: 2 }), pegs.length);
  for (let i = 0; i < count; i++) { bodies.setColorAt(i, tint.set(perches[i].tint)); heads.setColorAt(i, tint); poser.set(bodies, i, 0, 0, 0, 0, 0, 0, perches[i].size, undefined, undefined, perches[i].m); }
  const puffs: Puff[] = [{ p: [2.45, 2.2, -0.2], color: "#ff9a42", size: 0.75, power: 0.12 }, { p: [TX - 1.02, 2.2, wall(2.3, -0.36)[2] + 0.5], color: "#ff9a42", size: 0.6, power: 0.1 }];
  for (let i = 0; i < [3, 6, 9][q]; i++) puffs.push({ p: [stray(i) * 3.5, 2.6 + chance(i) * 3, 0.1], color: "#8d8069", size: 0.03, rise: -1.6, rate: 0.07, drift: [stray(i * 3) * 0.8, 0, 0.3], light: 0, power: 1.4 });
  const air = new Puffs(puffs), welcome = new Welcome([{ object: front, axis: "x", amount: 0.5 }, { object: blade, axis: "z", amount: 1.4 }]);
  const lights = [lightAt("owls", 2.45, 2.15, -0.15, "#ffb070", 11), lightAt("owls", TX - 1.02, 2.2, wall(2.3, -0.36)[2] + 0.6, "#ffae6c", 5)], full = lights.map((l) => l.power);
  root.add(...built.meshes, lit, bodies, heads, lids, post2, front, blade, air.mesh);
  const turned = perches.map(() => 0), own = [...built.own, lit.material, feather, air.mesh.material, ...[front.children[0], blade.children[0], post2].map((m) => (m as Mesh).material as { dispose(): void })];
  return {
    object: root, focus: { y: 4.6, distance: 15, sign: { x: TX, y: 4.75, z: TZ + UR, back: 1.5, turn: 0.42 } },
    hover: (on) => welcome.hover(on),
    update(dt, t) {
      const lamp = welcome.step(dt, t); lit.material.uniforms.uPower.value = lamp; lit.material.uniforms.uT.value = t; air.update(t, lamp);
      for (let i = 0; i < lights.length; i++) lights[i].power = full[i] * lamp;
      for (let i = 0; i < count; i++) {
        const o = perches[i], beat = Math.floor(t * (0.28 + (i % 3) * 0.07) + i * 1.7), want = Math.sin(beat * 2.3 + i) * (welcome.on ? 0.35 : 1.15) * (chance(beat + i * 31) > 0.35 ? 1 : 0.2);
        // Heads turn in quick owlish jerks, then hold quite still.
        turned[i] += (want - turned[i]) * Math.min(1, dt * 7);
        const breath = Math.sin(t * 1.3 + i * 1.9) * 0.008, tilt = Math.sin(beat * 1.7 + i * 5) * 0.16, w = (t * (0.17 + (i % 4) * 0.03) + i * 0.29) % 1, sleepy = i % 5 === 3 ? 0.5 : 0, lid = Math.max(sleepy, w > 0.96 ? 1 - Math.abs((w - 0.98) / 0.02) : 0);
        const y = (0.335 + breath) * o.size, shift = Math.sin(t * 0.31 + i * 3) * 0.05;
        poser.set(bodies, i, 0, 0, 0, 0, shift, Math.sin(t * 0.43 + i) * 0.03, o.size, o.size * (1 + breath), o.size, o.m);
        poser.set(heads, i, 0, y, 0.012, 0, turned[i], tilt * 0.6, o.size, o.size, o.size, o.m); poser.set(lids, i, 0, y + (1 - lid) * 0.024 * o.size, 0.012 - (1 - lid) * 0.02 * o.size, 0, turned[i], tilt * 0.6, o.size, o.size, o.size, o.m);
      }
      bodies.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = lids.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < pegs.length; i++) { const k = pegs[i]; poser.set(post2, i, k.p[0], k.p[1], k.p[2], Math.sin(t * 1.6 + i * 1.3) * 0.16 + Math.sin(t * 0.6 + k.p[0]) * 0.14, k.r + Math.sin(t * 0.8 + i) * 0.12, Math.sin(t * 1.1 + i * 2) * 0.05, k.s); }
      post2.instanceMatrix.needsUpdate = true;
    },
    dispose() { gilt.dispose(); douse(lights); disposeTree(root, own); },
  };
}

