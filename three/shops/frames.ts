/** Whole storeys: framed walls, gables, chimneys and shopfronts, shared by the three shops. */
import type { ColorRepresentation } from "three";
import { ball, block, BOG, IRON, LEAD, M, OAK, rod, sawn, SOOT, timber, turned, wall, type Hole, type V3, type Works } from "./kit";
import { moss } from "./parts";

/** Oak posts, rails and braces with limewashed panels between. Origin: middle of the storey's foot, on its face. */
export function framed(w: Works, W: number, H: number, holes: Hole[], o: { oak?: ColorRepresentation; wash?: ColorRepresentation; posts?: number[]; mid?: number; brace?: boolean; studs?: number; deep?: number } = {}) {
  const oak = o.oak ?? BOG, z = 0.035;
  w.put(wall(W, H, holes, { step: w.q === 2 ? 0.42 : 0.7, deep: o.deep ?? 0.24, rough: 0.026 }), o.wash ?? "#8f846b", "plaster", undefined, { vary: 0.05 });
  const free = (x: number, y0: number, y1: number, pad = 0.04) => { // the stretches of a post that miss the windows
    let runs: [number, number][] = [[y0, y1]]; for (const k of holes) if (Math.abs(x - k.x) < k.w / 2 + pad) runs = runs.flatMap(([a, b]): [number, number][] => (b <= k.y || a >= k.y + k.h ? [[a, b]] : ([[a, k.y], [k.y + k.h, b]] as [number, number][]).filter(([p, q]) => q - p > 0.12))); return runs;
  };
  w.beam([-W / 2 - 0.06, 0.1, z + 0.02], [W / 2 + 0.06, 0.1, z + 0.02], 0.2, 0.16, oak); w.beam([-W / 2 - 0.03, H - 0.09, z + 0.01], [W / 2 + 0.03, H - 0.09, z + 0.01], 0.19, 0.15, oak);
  const posts = o.posts ?? [-W / 2 + 0.1, W / 2 - 0.1]; for (const x of posts) for (const [a, b] of free(x, 0.18, H - 0.17, 0.06)) w.beam([x, a, z], [x + (w.r() - 0.5) * 0.04, b, z], 0.19, 0.13, oak);
  const n = o.studs ?? 0; for (let i = 1; i < n; i++) { const x = (i / n - 0.5) * W; if (posts.some((p) => Math.abs(p - x) < 0.2)) continue; for (const [a, b] of free(x, 0.18, H - 0.17)) w.beam([x, a, z - 0.012], [x + (w.r() - 0.5) * 0.05, b, z - 0.012], 0.1 + w.r() * 0.04, 0.1, oak); }
  if (o.mid) { let x = -W / 2 + 0.18; for (const k of [...holes].sort((a, b) => a.x - b.x)) if (o.mid > k.y - 0.05 && o.mid < k.y + k.h + 0.05) { if (k.x - k.w / 2 - x > 0.15) w.beam([x, o.mid, z - 0.008], [k.x - k.w / 2, o.mid, z - 0.008], 0.14, 0.11, oak); x = k.x + k.w / 2; } if (W / 2 - 0.18 - x > 0.15) w.beam([x, o.mid, z - 0.008], [W / 2 - 0.18, o.mid, z - 0.008], 0.14, 0.11, oak); }
  if (o.brace !== false) for (const s of [-1, 1]) { const x = s * (W / 2 - 0.16), far = s * (W / 2 - 0.95); if (holes.some((k) => Math.abs((x + far) / 2 - k.x) < k.w / 2 + 0.3)) continue; const p: V3[] = [[x, H * 0.62, z - 0.014], [s * (W / 2 - 0.33), H * 0.34, z - 0.014], [far, 0.18, z - 0.014]]; w.beam(p[0], p[1], 0.14, 0.09, oak); w.beam(p[1], p[2], 0.14, 0.09, oak); }
  if (w.fine) for (const x of posts) for (const y of [0.1, H - 0.09]) for (const e of [-0.045, 0.045]) w.put(turned([[0.016, 0], [0.013, 0.018], [0, 0.022]], 5), OAK, "timber", M(x + e, y + e, z + 0.1, Math.PI / 2), { ghost: true });
}
/** The overhang of an upper floor: bressumer, moulding and the ends of the joists. */
export function jetty(w: Works, W: number, reach: number, o: { oak?: ColorRepresentation; carved?: boolean } = {}) {
  const c = o.oak ?? BOG; w.put(block(W, 0.05, reach + 0.1, 0.004), "#1c1613", "timber", M(0, 0.03, -reach / 2)); 
  const n = Math.round(W / (w.fine ? 0.46 : 0.9)); for (let i = 0; i <= n; i++) w.beam([(i / n - 0.5) * (W - 0.2), -0.075, -reach - 0.05], [(i / n - 0.5) * (W - 0.2) + (w.r() - 0.5) * 0.03, -0.075, 0.07 + w.r() * 0.035], 0.13, 0.16, OAK, { parts: 1 });
  w.beam([-W / 2 - 0.07, 0.09, 0.05], [W / 2 + 0.07, 0.09, 0.05], 0.22, 0.2, c); if (!w.fine) return;
  w.beam([-W / 2 - 0.1, 0.215, 0.08], [W / 2 + 0.1, 0.215, 0.08], 0.05, 0.27, c, { parts: 2 });
  if (o.carved) { const k = Math.round(W / 0.29); for (let i = 0; i < k; i++) w.put(sawn([[-0.1, 0], [0.1, 0], [0.06, 0.055], [0, 0.085], [-0.06, 0.055]], 0.03, 0.008, 1), OAK, "timber", M(((i + 0.5) / k - 0.5) * W, 0.045, 0.155), { ghost: true }); }
}
/** Bargeboards along a gable from its feet to its peak, with a cusped lower edge. */
export function barge(w: Works, half: number, rise: number, z: number, color: ColorRepresentation = BOG, drop = 0.26) {
  const L = Math.hypot(half, rise), a = Math.atan2(rise, half), n = w.fine ? Math.max(4, Math.round(L / 0.42)) : 1;
  for (const s of [-1, 1]) {
    const pts: [number, number][] = [[0, 0.07], [L, 0.07]]; if (w.fine) for (let i = n; i > 0; i--) { const x0 = (i / n) * L, d = L / n; pts.push([x0, -drop * 0.55], [x0 - d * 0.22, -drop * 0.6], [x0 - d * 0.5, -drop], [x0 - d * 0.78, -drop * 0.6]); } pts.push([0, -drop * 0.55]);
    w.put(sawn(pts, 0.07, 0.01), color, "timber", s > 0 ? M(half, 0, z, 0, Math.PI, 0).multiply(M(0, 0, 0, 0, 0, a)) : M(-half, 0, z, 0, 0, a));
    w.beam([s * (half + 0.03), 0.08, z + 0.03], [0, rise + 0.09, z + 0.03], 0.05, 0.17, color, { parts: 3 });
  }
}
export function chimney(w: Works, at: V3, W: number, D: number, H: number, pots = 2) {
  w.in(M(...at, 0, 0, 0.012), () => {
    for (const [x, z, a, l] of [[0, D / 2, 0, W], [0, -D / 2, Math.PI, W], [W / 2, 0, Math.PI / 2, D], [-W / 2, 0, -Math.PI / 2, D]] as const) w.put(wall(l, H, [], { step: 1, rough: 0.012 }), "#5b4238", "brick", M(x, 0, z, 0, a, 0), { vary: 0 });
    for (const [k, y, h] of [[0.07, H - 0.34, 0.08], [0.13, H - 0.25, 0.1], [0.2, H - 0.14, 0.12], [0.1, H, 0.1]] as const) w.put(block(W + k, h, D + k, 0.012), k > 0.15 ? SOOT : "#54403a", k > 0.15 ? "rock" : "brick", M(0, y, 0));
    for (let i = 0; i < pots; i++) w.put(turned([[0.13, 0], [0.14, 0.05], [0.105, 0.1], [0.095, 0.42], [0.13, 0.46], [0.125, 0.52], [0.08, 0.52], [0.08, 0.3]], w.fine ? 12 : 7), "#6b4a38", "rock", M(((i + 0.5) / pots - 0.5) * (W - 0.1), H + 0.04, 0, 0, i, (w.r() - 0.5) * 0.1));
    w.put(block(W + 0.24, 0.05, D + 0.24, 0.01), LEAD, "iron", M(0, 0.42, 0, 0.1)); moss(w, [W / 2, H - 0.08, D / 2], 0.09);
  });
}
/** A wrought finial with a thistle, for a gable's peak. */
export function thistle(w: Works, at: V3, k = 1) {
  w.in(M(...at, 0, 0, 0.03, k), () => {
    w.put(turned([[0.06, -0.1], [0.055, 0], [0.025, 0.05], [0.02, 0.55], [0.045, 0.58], [0.02, 0.62], [0.016, 1.0]], 8), IRON, "iron"); w.put(ball(0.09, 9, 7), IRON, "iron", M(0, 1.08, 0, 0, 0, 0, 1, 1.1, 1)); const n = w.fine ? 9 : 5;
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; w.put(rod([[0, 1.14, 0], [Math.sin(a) * 0.07, 1.26, Math.cos(a) * 0.07], [Math.sin(a) * 0.13, 1.4, Math.cos(a) * 0.13]], 0.011, 3, 4, (u) => 1 - u * 0.7), IRON, "iron"); }
    for (const s of [-1, 1]) { w.put(rod([[0, 0.3, 0], [s * 0.16, 0.42, 0], [s * 0.3, 0.66, 0], [s * 0.24, 0.86, 0], [s * 0.15, 0.78, 0], [s * 0.2, 0.7, 0]], 0.013, w.fine ? 12 : 6, 4), IRON, "iron"); w.put(sawn([[0, 0], [0.07, 0.05], [0.05, 0.1], [0.12, 0.14], [0.08, 0.19], [0.14, 0.28], [0.02, 0.2], [-0.03, 0.1]], 0.014, 0.003, 1), IRON, "iron", M(s * 0.02, 0.44, 0, 0, s < 0 ? Math.PI : 0, 0)); }
  });
}
/** A painted shop board with mouldings, for gilded letters. Origin: centre of its face. */
export function fascia(w: Works, W: number, H: number, color: ColorRepresentation) {
  w.put(block(W, H, 0.08, 0.012), color, "timber", M(0, 0, -0.04), { vary: 0 }, true); w.beam([-W / 2 - 0.05, H / 2 + 0.03, 0.02], [W / 2 + 0.05, H / 2 + 0.03, 0.02], 0.08, 0.15, BOG, { parts: 2 }); w.beam([-W / 2 - 0.09, H / 2 + 0.085, 0.05], [W / 2 + 0.09, H / 2 + 0.085, 0.05], 0.045, 0.24, BOG, { parts: 2 }); w.beam([-W / 2 - 0.03, -H / 2 - 0.02, 0.015], [W / 2 + 0.03, -H / 2 - 0.02, 0.015], 0.06, 0.12, BOG, { parts: 2 });
  if (w.fine) for (const y of [-H / 2 + 0.035, H / 2 - 0.035]) w.put(timber([-W / 2 + 0.04, y, 0.004], [W / 2 - 0.04, y, 0.004], 0.014, 0.012, { c: 0.004, parts: 1 }), "#a87b3c", "brass", undefined, { ghost: true });
}
/** One side of a storey, from its front corner back into the hill. `s` is the side it faces. */
export function flank(w: Works, x: number, y: number, z0: number, z1: number, H: number, s: 1 | -1, holes: Hole[] = [], o: Parameters<typeof framed>[4] & { stone?: boolean } = {}) {
  const L = z0 - z1; w.in(M(x, y, (z0 + z1) / 2, 0, (s * Math.PI) / 2, 0), () => { if (o.stone) w.put(wall(L, H, holes, { step: 0.7, rough: 0.03 }), SOOT, "ashlar", undefined, { vary: 0 }); else framed(w, L, H, holes, { studs: Math.round(L / 0.7), posts: [-L / 2 + 0.1, 0.1, L / 2 - 0.1], ...o }); });
}
