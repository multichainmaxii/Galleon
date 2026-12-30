/** Hoot & Quill: a tower of hatboxes, parcels and pigeonholes, tied with ribbon and full of owls. */
import { Color, Group, Matrix4, Vector3 } from "three";
import type { Building, Quality } from "../contracts";
import { PLACE_BY_ID } from "../path";
import { toy } from "../toy";
import {
  at, Bag, blob, Bounce, box, clamp, disposeTree, glassMaterial, instances, lathe, letters, MATTE, meshOf, Poser, Puffs, ring, segsFor, SHINY, slab, smooth, sweep, type P3, type Puff,
} from "./kit";

const CREAM = "#fff0d2", VIOLET = "#7d55d6", RIBBON = "#ef3f7d", BRASS = "#eba53a", KRAFT = "#dc9a5e", TEAL = "#219aa0", HOLE = "#24123f", PAPER = "#fff6e3", INKY = "#3c37b8";
const Z = -4.4;

export function makeOwls(q: Quality): Building {
  const n = segsFor(q, 0.94), m = new Bag(), s = new Bag(), g = new Bag(), small = q === 0, fine = q === 2 ? 2 : 1;

  /** Each tier sits on the one below and leans its own way. */
  const T1 = at(0.1, 0, Z, 0, 0, 0.012), T2 = at(-0.45, 3.2, Z + 0.1, 0, 0.24, 0.05), T3 = at(0.62, 5.42, Z + 0.15, 0, 0, -0.085), T4 = at(-0.15, 7.42, Z + 0.1, 0, -0.26, 0.09), T5 = at(0.3, 9.02, Z + 0.1, 0, 0, -0.13);
  const from = (tier: Matrix4, x: number, y: number, z: number): P3 => { const v = new Vector3(x, y, z).applyMatrix4(tier); return [v.x, v.y, v.z]; };

  const hatbox = (r: number, h: number, lid: number, body: string, top: string, second: string, stripes: number) => {
    const seg = stripes ? stripes * 2 : n(40);
    m.add(lathe([[0, 0], [r, 0], [r * 1.015, h * 0.5], [r, h], [0, h]], seg, 0.14), body, undefined, { shade: 0.9, paint: stripes ? (p, c) => {
      if (Math.floor(((Math.atan2(p.x, p.z) + Math.PI * 2) / (Math.PI * 2)) * stripes) % 2) c.set(second);
    } : undefined });
    if (lid) m.add(lathe([[r, h - lid], [r + 0.15, h - lid], [r + 0.17, h + 0.08], [r * 0.7, h + 0.2], [0, h + 0.22]], n(44), 0.12), top, undefined, { shade: 0.7 });
  };
  const eyes: { m: Matrix4; owl: number }[] = [], owls: { m: Matrix4; size: number; phase: number; tint: string }[] = [];
  /** A round doorway with a brass collar. Somebody lives in each one. */
  const hole = (tier: Matrix4, x: number, y: number, z: number, ry: number, r: number, tint?: string) => {
    const f = tier.clone().multiply(at(x, y, z, 0, ry, 0));
    m.in(f, () => { m.add(blob(r, r, 0.09, n(20)), HOLE, undefined, { shade: 0.4 }); });
    s.in(f, () => { s.add(ring(r * 1.05, 0.1, n(26), n(8, 5)), BRASS, at(0, 0, 0.05)); s.add(sweep([[-0.06, -r - 0.12, 0.05], [0, -r - 0.18, 0.34], [0, -r - 0.18, 0.62]], 0.055, 0.055, { seg: 4, rad: 5 }), BRASS); s.add(sweep([[-0.32, -r - 0.18, 0.62], [0.32, -r - 0.18, 0.62]], 0.07, 0.07, { seg: 2, rad: 6 }), "#a8663c"); });
    if (tint) { owls.push({ m: f, size: r / 0.62, phase: owls.length * 0.37 + 0.1, tint }); eyes.push({ m: f, owl: owls.length - 1 }); }
    else eyes.push({ m: f.multiply(at(0, 0, 0.1, 0, 0, 0, r * 1.05)), owl: -1 });
  };
  const letter = (x: number, y: number, z: number, rz: number, w = 0.5, seal = "#ef3f7d", ry = 0, rx = 0) => m.in(at(x, y, z, rx, ry, rz), () => {
    m.add(box(w, w * 0.68, 0.06, 0.025), PAPER, undefined, { shade: 0.5 });
    m.add(slab([[-w * 0.44, w * 0.28], [w * 0.44, w * 0.28], [0, -w * 0.06]], 0.015, 0.012), "#f0d6ae", at(0, 0, 0.035), { shade: 0.3 });
    m.add(blob(w * 0.12, w * 0.12, 0.035, 7), seal, at(0, -w * 0.03, 0.05));
  });

  // ---- tier 1: a hatbox big enough for a giant's Sunday best
  m.in(T1, () => hatbox(3.2, 3.12, 0.62, CREAM, "#5d3bb8", VIOLET, small ? 16 : 24));
  m.add(lathe([[0, 0], [3.55, 0], [3.5, 0.2], [0, 0.22]], n(40), 0.08), "#7d68b4", at(0.1, 0, Z));
  // ---- tier 2: brown-paper parcel
  m.in(T2, () => {
    m.add(box(5.0, 2.3, 4.2, 0.26, 2), KRAFT, at(0, 1.15, 0));
    for (const d of [-1, 1]) m.add(slab([[-1.0, 0], [1.0, 0], [0, -0.95]], 0.04, 0.03), "#c78349", at(d * 2.52, 2.1, 0, 0, d * Math.PI / 2));
    // Stamp and a customs label.
    m.add(box(0.72, 0.84, 0.07, 0.04), PAPER, at(-1.95, 1.62, 2.12, 0, 0, 0.1)); m.add(box(0.54, 0.64, 0.05, 0.03), "#2fb58c", at(-1.95, 1.62, 2.16, 0, 0, 0.1));
    m.add(blob(0.16, 0.2, 0.04, 9), "#ffd166", at(-1.95, 1.6, 2.19));
  });
  // ---- tier 3: spotted hatbox with the grandest hole
  m.in(T3, () => {
    hatbox(2.05, 1.95, 0.42, TEAL, "#ffb23e", TEAL, 0);
    for (let i = 0; i < (small ? 12 : 20); i++) { const a = i * 2.39996, y = 0.28 + ((i * 0.618) % 1) * 1.05; if (Math.abs(Math.atan2(Math.sin(a - 0.1), Math.cos(a - 0.1))) > 0.55) m.add(blob(0.19, 0.19, 0.05, 9), "#bff5e2", at(Math.sin(a) * 2.06, y, Math.cos(a) * 2.06, 0, a, 0), { shade: 0.2 }); }
  });
  hole(T3, 0.15, 0.82, 2.05, 0.07, 0.72, "#ffffff");
  // ---- tier 4: a chest of pigeonhole drawers
  m.in(T4, () => {
    m.add(box(3.5, 1.62, 2.5, 0.16, 2), "#d9574f", at(0, 0.81, 0)); m.add(box(3.75, 0.2, 2.75, 0.09), "#8f2f5b", at(0, 1.6, 0)); m.add(box(3.7, 0.18, 2.7, 0.08), "#8f2f5b", at(0, 0.07, 0));
    for (let c = 0; c < 3; c++) for (let r = 0; r < 2; r++) {
      if (c === 1 && r < 2) continue;
      const out = c === 2 && r === 1 ? 0.5 : c === 0 && r === 0 ? 0.24 : 0.02;
      m.add(box(0.94, 0.62, 0.5, 0.08), ["#ffb23e", "#f3805c"][(c + r) % 2 ? 1 : 0], at(-1.14 + c * 1.14, 0.46 + r * 0.7, 1.05 + out));
      if (out > 0.4) { letter(1.0, 1.42, 1.5, 0.2, 0.5, "#2fb58c"); letter(1.3, 1.4, 1.36, -0.25, 0.46); }
    }
  });
  s.in(T4, () => { for (const c of [0, 2]) for (let r = 0; r < 2; r++) s.add(blob(0.1, 0.1, 0.1, 9), "#ffd166", at(-1.14 + c * 1.14, 0.46 + r * 0.7, 1.36 + (c === 2 && r ? 0.5 : c === 0 && !r ? 0.24 : 0.02))); });
  hole(T4, 0.0, 0.84, 1.27, 0, 0.52, "#ffd9e6");
  // ---- tier 5: top hatbox, lid tipped by its lodger
  m.in(T5, () => {
    m.add(lathe([[0, 0], [1.28, 0], [1.3, 1.0], [1.18, 1.02], [1.16, 0.5], [0, 0.5]], small ? 20 : 32, 0.08), "#ffcf5a", undefined, { paint: (p, c) => { if (Math.floor(((Math.atan2(p.x, p.z) + Math.PI * 2) / (Math.PI * 2)) * 16) % 2) c.set("#fff0d2"); } });
    m.in(at(-0.36, 1.72, -0.4, -0.5, 0, 0.3), () => { m.add(lathe([[1.36, -0.2], [1.46, -0.2], [1.48, 0.22], [1.0, 0.34], [0, 0.36], [0, 0.2], [1.3, 0.14]], n(32), 0.08), "#c94fd0"); m.add(blob(0.2, 0.16, 0.2, 10), RIBBON, at(0, 0.42, 0)); });
  });
  owls.push({ m: T5.clone().multiply(at(0.2, 1.3, 0.62, -0.02, 0.05, 0.05)), size: 1.0, phase: 0.62, tint: "#fff3d0" }); eyes.push({ m: owls[owls.length - 1].m, owl: owls.length - 1 });

  // ---- the pigeonhole annexe leaning on the right
  const A = at(3.05, 0, -2.75, 0, -0.16, 0.035);
  m.in(A, () => {
    m.add(box(2.35, 3.0, 1.9, 0.18, 2), "#2b7f95", at(0, 1.5, 0)); m.add(box(2.6, 0.24, 2.15, 0.1), "#ffb23e", at(0, 3.02, 0, 0, 0, -0.02));
    m.add(slab([[-1.3, 0], [1.3, 0], [0.9, 0.55], [0.1, 0.8], [-0.8, 0.5]], 1.7, 0.1), "#d9574f", at(0, 3.12, 0));
    for (let c = 0; c < 2; c++) for (let r = 0; r < 3; r++) {
      const x = -0.52 + c * 1.04, y = 0.6 + r * 0.88;
      m.add(box(0.88, 0.7, 0.1, 0.09), "#ffcf8a", at(x, y, 0.93)); m.add(box(0.72, 0.54, 0.1, 0.08), HOLE, at(x, y, 0.955), { shade: 0.3 });
      if ((c + r) % 2 === 0) { letter(x - 0.1, y - 0.05, 1.08, 0.24, 0.5, ["#ef3f7d", "#2fb58c", "#7d55d6"][r]); letter(x + 0.16, y - 0.07, 1.04, -0.2, 0.46, "#ffb23e"); }
      else if (r !== 1) eyes.push({ m: A.clone().multiply(at(x, y, 1.0, 0, 0, 0, 0.42)), owl: -1 });
      else for (let k = 0; k < 3; k++) m.add(sweep([[x - 0.2 + k * 0.2, y - 0.1, 0.8], [x - 0.2 + k * 0.2, y - 0.1, 1.2 + k * 0.06]], 0.1, 0.1, { seg: 2, rad: 7, up: [0, 1, 0] }), k === 1 ? "#f0d6ae" : PAPER);
    }
  });
  // Small parcels waiting on the left.
  for (const [x, y, z, w, h, d, ry, c, r] of [[-3.55, 0, -2.3, 1.35, 1.0, 1.2, 0.3, "#e8794a", CREAM], [-3.45, 1.0, -2.4, 1.0, 0.7, 0.9, -0.25, "#58b88c", RIBBON], [-3.6, 1.7, -2.35, 0.62, 0.5, 0.6, 0.5, "#ffcf5a", VIOLET]] as const) m.in(at(x, y, z, 0, ry, 0), () => {
    m.add(box(w, h, d, 0.09, fine), c, at(0, h / 2, 0)); m.add(box(w + 0.05, 0.13, d + 0.05, 0.03), r, at(0, h * 0.55, 0)); m.add(box(0.14, h + 0.05, d + 0.05, 0.03), r, at(0.05, h / 2, 0));
    for (const k of [-1, 1]) m.add(ring(0.13, 0.045, 10, 5), r, at(0.05 + k * 0.13, h + 0.07, 0.1, 0.9, k * 0.4, 0));
  });

  // ---- ribbon round the whole tottering lot, and a bow to be proud of
  const tie = (pts: P3[], w: number, up: P3) => m.add(sweep(pts, w, 0.045, { seg: n(16), rad: 6, up }), RIBBON, undefined, { shade: 0.5 });
  tie([from(T2, 1.55, 0, 2.14), from(T2, 1.5, 1.1, 2.16), from(T2, 1.5, 2.2, 2.14), from(T2, 1.5, 2.36, 1.9)], 0.25, [0, 0.02, 1]);
  tie([from(T2, -2.45, 0.75, 2.14), from(T2, 0, 0.78, 2.16), from(T2, 2.45, 0.75, 2.14)], 0.22, [0, 0.02, 1]);
  tie([from(T3, 1.52, 0, 1.44), from(T3, 1.52, 0.9, 1.46), from(T3, 1.62, 1.95, 1.56), from(T3, 1.0, 2.2, 0.8)], 0.22, [0.7, 0, 0.7]);
  tie([from(T1, -1.62, 0, 2.8), from(T1, -1.64, 1.5, 2.84), from(T1, -1.72, 3.05, 2.96), from(T1, -1.3, 3.36, 2.2)], 0.27, [-0.5, 0, 0.86]);
  m.in(at(2.78, 5.35, -2.0, 0.05, 0.5, -0.24, 0.84), () => {
    for (const d of [-1, 1]) {
      m.add(sweep([[0, 0, 0.05], [d * 0.7, 0.62, 0.32], [d * 1.4, 0.55, 0.1], [d * 1.36, -0.1, 0.05], [d * 0.6, -0.12, 0.12], [0, 0, 0.1]], (u) => 0.16 + Math.sin(u * Math.PI) * 0.24, 0.06, { seg: n(20), rad: 7, up: [0, 0.3, 0.75] }), d < 0 ? RIBBON : "#ff5b92");
      m.add(sweep([[0, 0, 0], [d * 0.36, -0.7, 0.22], [d * 0.42, -1.4, 0.02], [d * 0.75, -2.0, 0.24]], (u) => 0.16 + u * 0.16, 0.05, { seg: n(14), rad: 6 }), "#d92f6c");
    }
    m.add(blob(0.3, 0.27, 0.24, n(12)), "#ff7fab", at(0, 0.02, 0.16));
  });

  // ---- the quill, straight through the top like a mast
  const Q = at(0.35, 9.3, Z - 0.35, 0.05, 0.12, -0.5);
  m.in(Q, () => {
    const L = 5.0;
    m.add(sweep([[0, -2.6, 0], [0.04, 0, 0], [0.0, 2.2, 0], [0.42, L - 0.1, 0]], (u) => 0.15 - u * 0.09, (u) => 0.15 - u * 0.09, { seg: n(14), rad: 7 }), CREAM);
    // Barbs in chunky combed clumps, longer on one side.
    const clumps = small ? 7 : 11;
    for (const d of [-1, 1]) for (let i = 0; i < clumps; i++) {
      const u = i / (clumps - 1), y = 1.0 + u * (L - 1.35), cx = 0.02 + u * u * 0.38, w = (d < 0 ? 1.2 : 0.8) * Math.pow(Math.sin((u * 0.78 + 0.16) * Math.PI), 0.7) * (i % 4 === 2 ? 0.86 : 1);
      m.add(sweep([[cx, y - 0.12, 0], [cx + d * w * 0.55, y + 0.22, 0.1], [cx + d * w, y + 0.85, 0.02]], (k) => 0.28 * (1 - Math.pow(k, 4) * 0.72), 0.06, { seg: small ? 4 : 6, rad: 5 }), new Color("#8a4be0").lerp(new Color(u < 0.5 ? "#ff5f8f" : "#ffc44d"), u < 0.5 ? u * 2 : 0.35 + (u - 0.5) * 1.3), undefined, { shade: 0.35 });
    }
  });
  s.in(Q, () => { s.add(sweep([[0, -2.3, 0], [0, -2.9, 0.04], [0, -3.65, 0]], (u) => 0.24 * Math.sin(Math.min(1, u * 1.1 + 0.42) * Math.PI * 0.98) + 0.02, 0.11, { seg: 8, rad: 7 }), "#ffc23a"); s.add(blob(0.05, 0.05, 0.13, 7), HOLE, at(0, -2.85, 0.02)); });
  m.add(blob(0.13, 0.2, 0.13, 9), INKY, new Matrix4().multiplyMatrices(Q, at(0, -3.85, 0)));

  // ---- the porch: a squat ink bottle you can walk into
  m.in(at(0, 0, -1.55, 0, 0, -0.012), () => {
    m.add(box(2.9, 2.35, 2.3, 0.55, 4), INKY, at(0, 1.18, 0));
    m.add(lathe([[0, 2.2], [0.86, 2.2], [0.62, 2.5], [0.62, 2.7], [0.8, 2.76], [0.8, 2.98], [0.5, 3.0], [0, 3.0]], n(28), 0.07), "#5653da");
    m.add(lathe([[0, 2.85], [0.5, 2.85], [0.56, 3.36], [0.48, 3.44], [0, 3.46]], n(18), 0.05), "#c98a55", at(0, 0, 0, 0.0, 0, -0.03));
    // Ink that never minded its manners.
    for (const [x, l] of [[-0.95, 0.75], [-0.62, 0.38], [1.02, 0.55]] as const) m.add(sweep([[x * 0.6, 2.42, 0.75], [x, 2.22, 1.1], [x, 2.2 - l * 0.5, 1.18], [x, 2.2 - l, 1.18]], (u) => 0.1 + u * u * 0.05, 0.08, { seg: 7, rad: 6 }), "#231a70");
    m.add(slab([[-0.82, 0], [0.82, 0], [0.82, 1.2], [0.58, 1.72], [0, 1.96], [-0.58, 1.72], [-0.82, 1.2]], 0.2, 0.08), "#ffcf8a", at(0, 0.02, 1.1));
    m.add(slab([[-0.62, 0], [0.62, 0], [0.62, 1.15], [0.42, 1.56], [0, 1.74], [-0.42, 1.56], [-0.62, 1.15]], 0.16, 0.05), "#a83262", at(0, 0.03, 1.2));
    for (const x of [-0.3, 0.02, 0.33]) m.add(box(0.035, 1.35, 0.03, 0.01), "#6f1d4a", at(x, 0.72, 1.335));
    m.add(blob(0.24, 0.24, 0.05, n(14)), HOLE, at(0, 1.22, 1.33));
  });
  s.in(at(0, 0, -1.55), () => { s.add(ring(0.26, 0.055, n(18), 6), BRASS, at(0, 1.22, 1.34)); s.add(blob(0.09, 0.09, 0.09, 9), "#ffd166", at(0.43, 0.72, 1.37)); s.add(sweep([[-0.24, 0.42, 1.35], [0.2, 0.42, 1.35]], 0.05, 0.04, { seg: 2, rad: 6 }), "#ffd166"); });
  eyes.push({ m: at(0, 1.22, -0.2, 0, 0, 0, 0.3), owl: -1 });
  m.add(box(2.2, 0.16, 0.7, 0.07, fine), "#8a74c4", at(0, 0.06, -0.12, 0, 0.03));
  // Side windows in the striped box.
  for (const a of [-1.02]) { const p = from(T1, Math.sin(a) * 3.2, 1.55, Math.cos(a) * 3.2), f = at(p[0], p[1], p[2], 0, a, 0); g.add(blob(0.5, 0.62, 0.1, n(18)), "#ffb33f", f); s.in(f, () => { s.add(ring(0.55, 0.1, n(24), 6), BRASS, at(0, 0, 0.02, 0, 0, 0, 1, 1.22, 1)); s.add(box(0.07, 1.2, 0.07, 0.025), BRASS, at(0, 0, 0.12)); s.add(box(1, 0.07, 0.07, 0.025), BRASS, at(0, 0.08, 0.12)); }); }
  // Porch lamps shaped like ink drops, hung from curled wire.
  const lamps: P3[] = [];
  for (const d of [-1, 1]) { const x = d * 1.72, y = d < 0 ? 2.15 : 2.4; s.add(sweep([[d * 1.2, y + 0.3, -1], [d * 1.45, y + 0.72, -0.6], [x, y + 0.66, -0.35], [x, y + 0.36, -0.35]], 0.045, 0.045, { seg: 9, rad: 5 }), BRASS); g.add(lathe([[0, -0.32], [0.22, -0.22], [0.27, 0], [0.12, 0.26], [0, 0.4]], n(16), 0.05), "#ffc04a", at(x, y, -0.35)); s.add(lathe([[0.2, 0.16], [0.24, 0.2], [0.06, 0.42], [0, 0.44]], n(14), 0.02), BRASS, at(x, y, -0.35)); lamps.push([x, y, -0.2]); }
  // Attic light under the tipped lid.
  g.add(blob(1.05, 0.16, 1.05, n(16)), "#ffae3d", T5.clone().multiply(at(0, 0.62, 0)));

  // ---- sign: a sealed envelope, slightly late
  const sign = new Group(), sb = new Bag();
  sb.add(box(4.3, 1.95, 0.24, 0.12, 2), "#5d2f8f", at(0, 0, 0)); sb.add(box(4.1, 1.75, 0.2, 0.1, 2), PAPER, at(0, 0, 0.09), { shade: 0.35 });
  sb.add(sweep([[-1.98, 0.8, 0.2], [-0.9, 0.34, 0.2], [0, 0.0, 0.2], [0.9, 0.34, 0.2], [1.98, 0.8, 0.2]], 0.035, 0.03, { seg: n(12), rad: 5 }), "#e7c493");
  const [w1, w2] = PLACE_BY_ID.owls.name.toUpperCase().split(" & ");
  letters(sb, w1, at(-0.75, 0.4, 0.25, 0, 0, 0.03), { size: 0.58, fat: 0.15, color: "#5a2fb0", gap: 0.08, rough: q < 2 });
  letters(sb, w2, at(0.62, -0.42, 0.25, 0, 0, 0.03), { size: 0.58, fat: 0.15, color: "#5a2fb0", gap: 0.08, rough: q < 2 });
  sb.add(lathe([[0, 0], [0.42, 0], [0.45, 0.1], [0.3, 0.16], [0, 0.15]], n(18), 0.05), RIBBON, at(1.42, 0.38, 0.18, Math.PI / 2)); letters(sb, "&", at(1.42, 0.38, 0.36), { size: 0.36, fat: 0.13, color: CREAM, rough: q < 2 });
  sign.position.set(-0.6, 4.55, -1.55); sign.rotation.y = 0.14;

  // ---- owls, their eyes, and the post
  const owl = new Bag();
  owl.add(blob(0.54, 0.56, 0.5, n(18)), "#a8693f", at(0, 0, 0)); owl.add(blob(0.5, 0.5, 0.5, n(12)), "#8a5236", at(0, -0.5, -0.12));
  owl.add(blob(0.3, 0.26, 0.2, n(12)), "#ffe3b8", at(0, -0.4, 0.28));
  for (const d of [-1, 1]) {
    owl.add(blob(0.28, 0.3, 0.12, n(14)), "#ffe3b8", at(d * 0.21, 0.04, 0.4, -0.05, d * 0.3, 0));
    owl.add(sweep([[d * 0.24, 0.38, 0.1], [d * 0.4, 0.62, 0.1], [d * 0.56, 0.86, 0.02]], (u) => 0.17 * (1 - u * 0.85), 0.09, { seg: 5, rad: 6 }), "#6f3f33");
    owl.add(sweep([[d * 0.06, 0.33, 0.47], [d * 0.24, 0.43, 0.43], [d * 0.45, 0.36, 0.3]], (u) => 0.075 * (1 - u * 0.5), 0.05, { seg: 5, rad: 5 }), "#6f3f33");
  }
  owl.add(sweep([[0, 0.05, 0.5], [0, -0.04, 0.66], [0, -0.2, 0.62]], (u) => 0.1 * (1 - u * 0.75), 0.07, { seg: 5, rad: 6, up: [0, 0.3, 1] }), "#ffa52e");
  const eye = new Bag();
  for (const d of [-1, 1]) { eye.add(blob(0.19, 0.2, 0.08, n(14)), "#ffcf45", at(d * 0.21, 0, 0), { shade: 0.4 }); eye.add(blob(0.115, 0.125, 0.05, n(12)), "#1d0d33", at(d * 0.2, 0, 0.055), { shade: 0 }); eye.add(blob(0.04, 0.045, 0.02, 6), "#ffffff", at(d * 0.2 + 0.045, 0.05, 0.1), { shade: 0 }); }
  const mail = new Bag();
  mail.add(box(0.44, 0.3, 0.04, 0.018), PAPER); mail.add(slab([[-0.19, 0.12], [0.19, 0.12], [0, -0.03]], 0.05, 0.012), "#f0d6ae"); mail.add(blob(0.055, 0.055, 0.05, 6), RIBBON, at(0, -0.02, 0));

  const root = new Group(), hall = new Group(), glass = glassMaterial(), poser = new Poser(), tint = new Color();
  const flock = instances(owl, MATTE(), owls.length), stare = instances(eye, toy("#ffffff", { vertex: true, rough: 0.3, glow: "#5c3a10", glowPower: 0.7 }), eyes.length), post = instances(mail, MATTE(), [6, 9, 12][q]);
  stare.castShadow = false; owls.forEach((o, i) => flock.setColorAt(i, tint.set(o.tint)));
  sign.add(meshOf(sb, MATTE()));
  const puffs: Puff[] = [...lamps.map((p): Puff => ({ p, color: "#ffab3d", size: 1.35, power: 0.45 })), { p: from(T5, 0, 1.0, 0.5), color: "#ffab3d", size: 2.2, power: 0.3 }, { p: from(T1, -2.6, 1.55, 2.3), color: "#ff9a35", size: 1.6, power: 0.3 }];
  for (let i = 0; i < [6, 10, 16][q]; i++) puffs.push({ p: [Math.sin(i * 2.4) * 3, 3 + (i % 5) * 1.4, -1.4 + Math.cos(i) * 0.5], color: i % 3 ? "#ffc75e" : "#c79bff", size: 0.09, power: 1.2, rise: 1.6, rate: 0.16, drift: [Math.sin(i) * 0.6, 0, 0.4] });
  const air = new Puffs(puffs);
  hall.add(meshOf(m, MATTE()), meshOf(s, SHINY()), meshOf(g, glass, false), flock, stare, sign);
  root.add(hall, post, air.mesh);

  const bounce = new Bounce(hall, sign, 0.05), popped = owls.map(() => 0), turned = owls.map(() => 0);
  return {
    object: root, focus: { y: 5.0, distance: 15 },
    hover: (on) => bounce.hover(on),
    update(dt, t) {
      const lamp = bounce.step(dt, t);
      glass.uniforms.uPower.value = lamp; glass.uniforms.uT.value = t; air.update(t, lamp);
      owls.forEach((o, i) => {
        const cyc = (t * 0.11 + o.phase) % 1, want = bounce.on ? 1 : Math.max(i === owls.length - 1 ? 0.72 : 0, smooth(0.05, 0.11, cyc) * (1 - smooth(0.8, 0.86, cyc)));
        popped[i] += (want - popped[i]) * Math.min(1, dt * 9);
        // Heads swivel in quick owlish jerks.
        turned[i] += (Math.sin(Math.floor(t * 0.7 + i * 1.7) * 2.3 + i) * 0.65 - turned[i]) * Math.min(1, dt * 10);
        const p = popped[i], up = i === owls.length - 1 ? 1 : 0;
        poser.set(flock, i, 0, up ? -0.5 + p * 0.62 : 0, up ? 0 : (-0.62 + p * 0.78) * o.size, 0, turned[i] * p, Math.sin(t * 1.7 + i) * 0.07 * p, o.size * 0.92, o.size * 0.92, o.size * 0.92, o.m);
      });
      flock.instanceMatrix.needsUpdate = true;
      eyes.forEach((e, i) => {
        const w = (t * (0.21 + (i % 3) * 0.04) + i * 0.29) % 1, lid = w > 0.95 ? clamp(Math.abs((w - 0.975) / 0.025), 0.05, 1) : 1;
        if (e.owl < 0) { const glance = Math.sin(Math.floor(t * 0.6 + i) * 3.1) * 0.07; poser.set(stare, i, glance, 0, 0, 0, glance * 2, 0, 1, lid, 1, e.m); return; }
        const o = owls[e.owl], p = popped[e.owl], a = turned[e.owl] * p, k = o.size * 0.92, up = e.owl === owls.length - 1;
        // Riding on the front of the turning face.
        const reach = 0.5 * k; poser.set(stare, i, Math.sin(a) * reach, (up ? -0.5 + p * 0.62 : 0) + 0.06 * k, (up ? 0 : (-0.62 + p * 0.78) * o.size) + Math.cos(a) * reach, 0, a, 0, k, k * lid, k, o.m);
      });
      stare.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < post.count; i++) {
        const k = (t * (0.045 + (i % 3) * 0.008) + i / post.count) % 1, a = i * 2.4 + k * 7, r = 2.7 + Math.sin(k * 5 + i) * 0.55 + (1 - k) * 0.5, size = smooth(0, 0.08, k) * (1 - smooth(0.9, 1, k)) * 1.05;
        const back = Math.max(0, -Math.cos(a)) * 0.6;
        poser.set(post, i, Math.sin(a) * r, 2.7 + k * 8, Z + 0.7 + Math.cos(a) * (r - back) * 0.95, Math.sin(t * 3 + i) * 0.5, a + Math.sin(t * 2 + i) * 0.5, Math.sin(t * 4 + i * 2) * 0.45, size);
      }
      post.instanceMatrix.needsUpdate = true;
    },
    dispose() { disposeTree(root, [glass, air.mesh.material]); },
  };
}
