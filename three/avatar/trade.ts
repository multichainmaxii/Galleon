/** What residents wear to work: an apron, and for the keeper of the furnace goggles and a tally chain. */
import { Color, Vector3 } from "three";
import { STUFF, type Folk } from "./dye";
import { headSurface, type HeadShape } from "./head-form";
import { B } from "./rig";
import { bump, grid, lerp, lock, mat, ring, smooth, type Kit, type P3 } from "./sculpt";
import type { Coat } from "./tailor";

/** Cloudy from 0 to 1, for soot and ink. */
export const blot = (x: number, y: number, fine: number) => 0.5 + 0.25 * Math.sin(x * fine + 2.1 * Math.sin(y * fine * 0.7)) + 0.25 * Math.sin(y * fine * 1.3 + 1.7 * Math.sin(x * fine * 0.9 + 1));

export function buildApron({ matte, s }: Kit, coat: Coat, trade: NonNullable<Folk["trade"]>): void {
  const { b, waist } = coat, keeper = trade === "keeper", up = (t: number) => lerp(b.forkY, b.neckY, t), k = b.height / 1.86, top = up(0.845), low = lerp(b.kneeY, coat.hemY, keeper ? 0.35 : 0), v3 = new Vector3();
  const base = new Color(keeper ? "#5b3d28" : "#8b8069"), worn = new Color(keeper ? "#94704a" : "#aa9e84"), dark = new Color(keeper ? "#120e0b" : "#14161b"), mat3 = keeper ? "leather" : "cloth";
  const on = (x: number, y: number, lift: number): P3 => { coat.at(x / Math.max(0.1, coat.wide(y)), y, lift, v3); return [v3.x, v3.y, v3.z]; };
  /** Half its width: a bib as far as the belt, then a skirt. */
  const half = (y: number) => lerp(0.24, 0.105, smooth(waist - 0.03, waist + 0.12, y)) * k * (1 + 0.1 * smooth(waist, low, y));
  matte.add(grid(s(30, 14), s(30, 14), (u, v, o) => {
    const y = lerp(top, low, v), x = (u - 0.5) * 2, edge = Math.max(Math.abs(x), Math.abs(v - 0.5) * 2) > 0.99;
    o.set(...on(x * half(y), y + 0.012 * x * x * smooth(0.8, 1, v), edge ? 0.005 : 0.025 + 0.003 * Math.sin(x * 7 + v * 3) * smooth(0.35, 1, v)));
  }), (c, p, u, v) => {
    const hem = smooth(0.84, 0.97, Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5)) * 2), rub = bump(v, 0.52, 0.16) * bump(u, 0.5, 0.3), soil = blot(p.x, p.y, keeper ? 21 : 27);
    c.copy(base).lerp(worn, 0.6 * rub + 0.35 * hem).lerp(dark, keeper ? 0.75 * smooth(0.45, 0.95, soil) * (0.35 + 0.65 * v) : 0.62 * smooth(0.5, 0.95, soil) * (0.5 + 0.5 * smooth(0.1, 0.5, v)));
  }, coat.bind, { mat: mat3, fx: (o, p, u, v) => { o.x = p.y; o.y = Math.min(0.5 - Math.abs(u - 0.5), 0.5 - Math.abs(v - 0.5)) * 0.45 - 0.014; } });
  // Strings round the waist, and a strap over each shoulder.
  matte.add(grid(s(44, 18), 3, (u, v, o) => { const a = u * Math.PI * 2; coat.at(a, waist + (0.5 - v) * 0.03 + 0.004 * Math.cos(a), v === 0 || v === 1 ? 0.008 : 0.029, o); }, true), (c, _p, _u, v) => c.copy(base).lerp(dark, v === 0 || v === 1 ? 0.5 : 0.2), coat.bind, { mat: mat3 });
  for (const e of [1, -1]) {
    matte.add(lock([on(e * 0.09 * k, top - 0.012, 0.028), on(e * 0.1 * k, up(0.91), 0.024), on(e * 0.088 * k, up(0.965), 0.026), on(e * 0.06 * k, b.neckY - 0.004, 0.022)], () => 0.014, { sides: 6, steps: s(9, 5), flat: 0.16, face: [e * 0.25, 0.5, 1] }), (c) => c.copy(base).lerp(dark, 0.25), coat.bind, { mat: mat3 });
    matte.add(ring(0.0085, 0.002, 8, 4), STUFF.brass, coat.bind, { mat: "brass", at: coat.frame((e * 0.09 * k) / coat.wide(top), top - 0.012, 0.032).multiply(mat([0, 0, 0], [Math.PI / 2, 0, 0])) });
  }
  // Pockets with the trade in them: proofs, or the keeper's count of what has gone in.
  const pocket = (x: number, y: number, w: number, h: number) => matte.add(grid(s(8, 5), s(6, 4), (u, v, o) => { const q = (u - 0.5) * 2; o.set(...on(x + q * w, y - (v - 0.5) * h, Math.abs(q) > 0.99 || v > 0.99 ? 0.02 : 0.033)); }), (c, _p, _u, v) => c.copy(base).lerp(worn, 0.5 * smooth(0.25, 0, v)).lerp(dark, 0.18), coat.bind, { mat: mat3, fx: (o, p, u, v) => { o.x = p.x; o.y = Math.min(1 - v, 0.5 - Math.abs(u - 0.5)) * 0.1 - 0.008; } });
  pocket(-0.095 * k, waist - 0.13 * k, 0.062 * k, 0.11 * k);
  if (!keeper) {
    pocket(0.095 * k, waist - 0.13 * k, 0.062 * k, 0.11 * k);
    for (const [x, tall] of [[0.075, 0.1], [0.115, 0.07]]) matte.add(grid(2, 2, (u, v, o) => { o.set(...on((x + (u - 0.5) * 0.05) * k, waist - 0.1 * k + (v - 0.35) * tall, 0.0295)); }), "#b5aa8e", coat.bind, { mat: "cloth" });
    return;
  }
  // Two swags of links from the belt, with a struck tally on every fourth.
  for (const [drop, n] of [[0.085, 17], [0.15, 21]]) for (let i = 0; i <= n; i++) {
    const t = i / n, x = lerp(0.03, 0.235, t) * k, y = waist - 0.004 - drop * k * 4 * t * (1 - t), slope = (-drop * 4 * (1 - 2 * t)) / 0.205, at = coat.frame(x / coat.wide(y), y, 0.036, Math.atan(slope));
    if (i % 4 === 2) matte.add(grid(7, 2, (u, v, o) => { const a = -u * Math.PI * 2; o.set(Math.sin(a) * v * 0.0125, -0.013 + Math.cos(a) * v * 0.0125, v === 1 ? -0.001 : 0.003); }, true), STUFF.gold, coat.bind, { mat: "brass", at });
    matte.add(ring(0.0062, 0.0014, 6, 3, undefined, 1, 0.62), STUFF.brass, coat.bind, { mat: "brass", at: at.multiply(mat([0, 0, 0], [i % 2 ? Math.PI / 2 : 0.35, 0, 0])) });
  }
}

/** Furnace goggles pushed up over the hair: two deep brass cups, smoked glass and a strap. */
export function buildGoggles({ matte, s }: Kit, head: HeadShape): void {
  const mm = head.size * 0.001, v = new Vector3(), dir = new Vector3(), p = (x: number, y: number, z: number, out: number): P3 => { headSurface(head, dir.set(x, y, z), v); const r = v.length(); v.multiplyScalar((r + out * mm) / r); return [v.x, v.y, v.z]; };
  const band = (a: number): P3 => p(Math.sin(a), 0.5 + 0.18 * Math.cos(a), Math.cos(a), 13 + 5 * bump(Math.cos(a), -1, 0.4));
  matte.add(grid(s(36, 16), 2, (u, w, o) => { const [x, y, z] = band(u * Math.PI * 2), r = w === 0.5 ? 1.02 : 0.99; o.set(x * r, y + (0.5 - w) * 15 * mm, z * r); }, true), "#2c1e15", B.head, { mat: "leather" });
  for (const e of [1, -1]) {
    const [x, y, z] = band(e * 0.36), at = mat([x, y, z + 1 * mm], [-0.5, e * 0.3, 0]);
    const rings: [number, number][] = [[17, -9], [18.5, 2], [21.5, 5], [22, 11], [20, 13.5], [17.5, 12.5], [17, 9]], n = rings.length - 1;
    matte.add(grid(s(18, 8), n, (u, w, o) => { const [r, h] = rings[Math.round(w * n)], a = -u * Math.PI * 2; o.set(Math.sin(a) * r * mm, Math.cos(a) * r * mm, h * mm); }, true), (c, _p, _u, w) => c.set(STUFF.brass).multiplyScalar(w > 0.8 ? 0.45 : w < 0.25 ? 0.55 : 1), B.head, { mat: "brass", at });
    matte.add(grid(s(14, 7), 2, (u, w, o) => { const a = -u * Math.PI * 2; o.set(Math.sin(a) * w * 17 * mm, Math.cos(a) * w * 17 * mm, (12.5 - 3 * w * w) * mm); }, true), "#14201c", B.head, { mat: "glaze", fx: [0, 9, 0, 0], at });
  }
  const bar = ([-1, 0, 1] as const).map((e): P3 => { const [x, y, z] = band(e * 0.14); return [x, y, z + (e ? 2 : 4) * mm]; }); matte.add(lock(bar, () => 3 * mm, { sides: 5, steps: 4 }), STUFF.brass, B.head, { mat: "brass" });
}
