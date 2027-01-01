/**
 * The clay. Six heads described as bone, fat and skin in millimetres, one half each:
 * origin half way between chin and crown, x to the side, y up, z out of the face.
 * Only three/avatar/head-bake.ts runs this; the site loads what it bakes.
 */
import { EYE_R, eyeAt, type Person, type V3 } from "./head-people";

export type Field = (x: number, y: number, z: number) => number;

const hyp = Math.hypot;
const smin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);
const ell = (x: number, y: number, z: number, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number) => {
  const X = (x - cx) / rx, Y = (y - cy) / ry, Z = (z - cz) / rz, k0 = hyp(X, Y, Z), k1 = hyp(X / rx, Y / ry, Z / rz);
  return k1 < 1e-9 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
};
/** Bar from a to b whose thickness runs from ra to rb. */
const bar = (x: number, y: number, z: number, a: V3, b: V3, ra: number, rb: number) => {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
  const t = Math.min(1, Math.max(0, (px * ux + py * uy + pz * uz) / (ux * ux + uy * uy + uz * uz)));
  return hyp(px - ux * t, py - uy * t, pz - uz * t) - ra - (rb - ra) * t;
};
const dot3 = (x: number, y: number, z: number, c: V3, rx: number, ry = rx, rz = rx) => Math.exp(-(((x - c[0]) / rx) ** 2) - ((y - c[1]) / ry) ** 2 - ((z - c[2]) / rz) ** 2);
/** A soft stroke along a polyline: 1 on the line, fading over w. */
const stroke = (x: number, y: number, z: number, line: V3[], w: number) => {
  let d = 1e9; for (let i = 1; i < line.length; i++) d = Math.min(d, bar(x, y, z, line[i - 1], line[i], 0, 0));
  return Math.exp(-((d / w) ** 2));
};
/** Eyes are drawn a little larger than life. */
const EYE_BIG = 1.13;
/** The upper (s from 0 at the nose to 1 at the temple) and lower edge of the lids, from the middle of the eye. */
export function lidEdge(p: Person, s: number, upper: boolean): V3 {
  const e = p.eye, w = EYE_BIG * (1 + e.wide / 30);
  const U: [number, number][] = [[-15.6, -2.9], [-12.8, -0.7], [-9.3, 2], [-4.6, 3.75], [0.4, 4.2], [5.4, 3.7], [10, 2.05], [13.6, -0.5]];
  const D: [number, number][] = [[-15.6, -2.9], [-12.6, -3.5], [-9, -4.35], [-4.4, -5.15], [0.9, -5.5], [5.9, -4.9], [10.3, -3.2], [13.6, -0.5]];
  const P = upper ? U : D, f = s * (P.length - 1), i = Math.min(P.length - 2, Math.floor(f)), t = f - i, at = (k: number, c: 0 | 1) => P[Math.min(P.length - 1, Math.max(0, k))][c];
  const cr = (c: 0 | 1) => { const a = at(i - 1, c), b = at(i, c), d = at(i + 1, c), g = at(i + 2, c); return 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - g) * t * t + (3 * b - a - 3 * d + g) * t * t * t); };
  const arch = Math.sin(Math.PI * Math.min(1, Math.max(0, s))) ** 0.8, x = cr(0) * w, y = cr(1) * EYE_BIG + arch * (upper ? e.up : -e.low) + (x + 1) * 0.02 * e.slant;
  return [x, y, 0];
}
/** Depth of the lid's skin at x, y from the middle of the eye: it lies on the ball, and leaves it at the inner corner. */
export const lidZ = (x: number, y: number, r: number) => {
  const on = Math.sqrt(Math.max(0.5, r * r - x * x - y * y)), inner = 5.8 - 0.05 * (x + 14.5) ** 2;
  return x < -6 ? -smin(-on, -inner, 3) : on;
};
/** Line where the lips meet, and the edges of the red of them. t runs 0 in the middle to 1 at the corner. */
export function lipLine(p: Person, t: number, which: "seam" | "up" | "low"): V3 {
  const l = p.lip, w = 25 + l.wide, x = w * t, seam = -70.3 + 0.9 * t * t * (1 - t) * 4 * 0.4 - 0.6 * Math.exp(-((x / 4) ** 2)) + l.lift * t ** 3;
  const z = 95.6 + l.out - 15 * t ** 2;
  if (which === "seam") return [x, seam, z];
  const bow = Math.exp(-(((x - 5.2) / 3.8) ** 2)) * 1.2 - Math.exp(-((x / 2.6) ** 2)) * 0.8;
  if (which === "up") return [x, seam + (6.9 * l.up * (1 - t ** 1.45) + bow * (0.6 + 0.4 * l.up)) * (1 - t ** 8), z + 1.6 * (1 - t)];
  return [x, seam - 8.6 * l.low * (1 - t ** 2.1), z + 0.4 * (1 - t)];
}

export function sculpt(p: Person): Field {
  const n = p.nose, e = p.eye, l = p.lip, E = eyeAt(p), ch = p.chin, tipZ = 105.5 + n.tip, tipY = -38.5 + n.up, ball = 9.8 + n.ball, wing = 11.3 + n.wing, zy = p.cheek, jw = p.jaw, sm = p.smile;
  const C = (t: number) => lipLine(p, t, "seam"), c0 = C(0), c1 = C(0.45), c2 = C(0.97);
  const red = Array.from({ length: 9 }, (_, i) => lipLine(p, i / 8, "up")), under = Array.from({ length: 9 }, (_, i) => lipLine(p, i / 8, "low"));
  const along = (upper: boolean, off: number) => Array.from({ length: 11 }, (_, i): V3 => { const s = i / 10, [a, b] = lidEdge(p, s, upper), yy = b + off * Math.sin(Math.PI * Math.min(1, s * 0.9 + 0.07)) ** 0.7; return [E[0] + a * 1.03, E[1] + yy, 0]; });
  const crease = along(true, 4.4 - e.hood * 0.5), bag = along(false, -5.5);
  return (X, y, z) => {
    const x = Math.sqrt(X * X + 1.5) - 0.3;
    // Skull: the vault, the forehead, and the ridge over the eyes.
    let d = ell(x, y, z, 0, 34, -11, 74 + p.skull, 82, 88);
    d = smin(d, ell(x, y, z, 0, 43, 26 - p.slope * 0.5, 58 + p.skull * 0.8, 58, 62.5), 20);
    d = smin(d, bar(x, y, z, [4, 17 + p.brow, 82 + p.ridge], [43, 17 + p.brow, 61 + p.ridge * 0.6], 9.5, 7.5), 22);
    d = smin(d, ell(x, y, z, 0, 19 + p.brow * 0.5, 80 + p.ridge * 0.8, 15, 13, 12.5), 16);
    // Upper jaw, cheekbones, jaw.
    d = smin(d, ell(x, y, z, 0, -38, 38, 44, 46, 49), 18);
    d = smin(d, ell(x, y, z, 20, -32, 61, 17, 22, 19), 18);
    d = smin(d, ell(x, y, z, 32, -36, 57.5 - p.hollow, 16, 23, 17), 18);
    d = smin(d, ell(x, y, z, 0, -61, 54, 32, 33, 37.5 + l.out * 0.6), 18);
    d = smin(d, bar(x, y, z, [35, -24 + sm, 64], [51 + zy * 0.8, -18 + sm * 0.5, 32], 11, 9), 20);
    d = smin(d, bar(x, y, z, [51 + zy * 0.8, -18, 32], [57.5 + zy * 0.5, -11, -8], 8, 6), 26);
    d = smin(d, bar(x, y, z, [15, -98 + ch[2] * 0.6, 69 + ch[1] * 0.6], [43 + jw, -76, 12], 10.5, 9), 15);
    d = smin(d, bar(x, y, z, [43 + jw, -76, 12], [55 + jw * 0.4, -18, -2], 9, 8.5), 18);
    d = smin(d, ell(x, y, z, 38 + jw * 0.6, -48, 22, 16, 32, 26), 18);
    d = smin(d, ell(x, y, z, 27, -50, 41, 20 + p.fat * 0.8, 31, 29 + p.fat * 0.5), 18);
    d = smin(d, ell(x, y, z, 0, -98.5 - ch[2], 78 + ch[1], 15.5 + ch[0], 14.5, 16.5), 11);
    // Throat and neck.
    d = smin(d, ell(x, y, z, 0, -88 - p.jowl * 0.7, 30, 42, 20 + p.jowl * 0.5, 42), 16);
    d = smin(d, bar(x, y, z, [0, -56, -20], [0, -210, -26], 45 + p.neck, 50 + p.neck), 26);
    // Sockets, then a lidded ball in each, under the fold of the brow.
    d = smax(d, -ell(x, y, z, E[0] - 2, E[1] + 1, E[2] + 20, 19, 11, 11), 12);
    d = smin(d, hyp(x - E[0], y - E[1], z - E[2]) - EYE_R - 1.9, 7);
    d = smin(d, bar(x, y, z, [E[0] - 11, 12.5 - e.hood * 0.5 + p.brow * 0.4, E[2] + 6.5], [E[0] + 15, 9.5 - e.hood + p.brow * 0.4, E[2] - 1.5], 4.6, 5), 5);
    d = smin(d, bar(x, y, z, [46 + e.gap, 14 + p.brow * 0.5, 55], [49 + zy * 0.6, -18, 50], 7, 8), 16);
    d = smin(d, ell(x, y, z, 49, -32, 14, 10, 22, 26), 18);
    if (sm > 0) d = smin(d, ell(x, y, z, 34, -27 + sm * 0.6, 68, 12, 9, 5 + sm * 0.6), 14);
    // The crease of the upper lid, and the soft line under the lower one.
    if (y > -16 && y < 20 && z > 50 && x > 10 && x < 52) { d += 1.9 * stroke(x, y, 0, crease, 1.05) - 0.7 * stroke(x, y - 2.8, 0, crease, 2); d += (0.3 + p.age * 0.7) * stroke(x, y, 0, bag, 1.7); }
    // The upper jaw carries the lip a little forward, from the root of the nose down.
    d = smin(d, ell(x, y, z, 0, -56, 83.5 + l.out * 0.8, 15, 13, 14), 12);
    // Nose: bridge, side walls, ball, wings, the strip between the nostrils.
    let s = bar(x, y, z, [0, 9, 83.5 + n.root], [0, -32 + n.up * 0.5, 104 + n.tip * 0.85], 5.6 + n.bridge, 7.2 + n.bridge * 0.5);
    s = smin(s, bar(x, y, z, [3, 2, 77 + n.root * 0.7], [10 + n.wing * 0.4, -40, 87], 8, 10), 12);
    s = smin(s, ell(x, y, z, 0, tipY - 0.5, tipZ, ball, ball * 0.93, ball), 8);
    s = smin(s, ell(x, y, z, wing, -41.5 + n.up * 0.5, 97 + n.tip * 0.25, 6, 6.6, 9.3), 5);
    s = smin(s, bar(x, y, z, [0, tipY - 7, tipZ - 2], [0, -47.5, 95], 3.8, 4.4), 7);
    if (n.hump) s -= n.hump * dot3(x, y, z, [0, -9, 96], 9, 10, 14);
    d = smin(d, s, 9);
    d = smax(d, -ell(x, y, z, wing * 0.63, -49.5 + n.up * 0.6, 102 + n.tip * 0.4, 2.7 + n.wing * 0.15, 7, 5.6), 2.4);
    d += 1.2 * stroke(x, y, z, [[wing - 2.5, -33 + n.up * 0.5, 104 + n.tip * 0.4], [wing + 3.5, -34 + n.up * 0.5, 98.5], [wing + 6.8, -39.5 + n.up * 0.5, 93], [wing + 6, -46 + n.up * 0.5, 90.5]], 2.4);
    // Lips: two soft rolls that meet and press together.
    const up = smin(bar(x, y, z, [0, c0[1] + 3.6 * l.up, c0[2] - 2.4], [c1[0], c1[1] + 3.5 * l.up, c1[2] - 2.6], 5, 4.6), bar(x, y, z, [c1[0], c1[1] + 3.5 * l.up, c1[2] - 2.6], [c2[0], c2[1] + 0.6, c2[2] - 2.5], 4.6, 1.8), 1.5);
    const low = smin(bar(x, y, z, [0, c0[1] - 5 * l.low, c0[2] - 5], [c1[0], c1[1] - 4.8 * l.low, c1[2] - 5], 6, 5.6), bar(x, y, z, [c1[0], c1[1] - 4.8 * l.low, c1[2] - 5], [c2[0], c2[1] - 1, c2[2] - 2.5], 5.6, 1.8), 1.5);
    d = smin(d, smin(up, low, 0.8), 7);
    // The rolled edge where skin turns to lip.
    if (z > 70 && y < -52 && y > -92) d -= 0.35 * stroke(x, y - 1, 0, red.map(([a, b]) => [a, b, 0]), 1.1) - 0.5 * stroke(x, y + 1.2, 0, under.map(([a, b]) => [a, b, 0]), 1.6);
    // Strokes: the groove under the nose, the fold beside the mouth, the dip under the lip, the corner of the mouth.
    d += 1.0 * stroke(x, y, z, [[0, -53, 97], [0, -61, 98]], 3.2) - 0.7 * stroke(x, y, z, [[5.2, -53, 96], [5.8, -61, 97]], 3);
    d += (0.35 + p.age * 1.7 + sm * 0.14) * stroke(x, y, z, [[20 + n.wing, -42, 90], [27, -53, 86], [32 + l.wide, -64, 80]], 4);
    if (p.age > 0.3) d += 1.3 * (p.age - 0.2) * stroke(x, y, z, [[29 + l.wide, -74, 81], [32 + l.wide, -92, 72]], 3) + 0.8 * p.age * stroke(x, y, z, [[19, -7, 80], [29, -19, 79], [38, -23, 73]], 3);
    d += 0.9 * dot3(x, y, z, [0, -87, 90], 17, 5, 14) + 1.6 * dot3(x, y, z, [27 + l.wide, -70 + l.lift, 80], 4, 3.4, 8);
    // The planes that make a face: cheekbone standing out over a hollow, temple, corner of the jaw, its edge and the soft throat under it.
    const lean = Math.max(0.25, 1 - 0.15 * Math.max(0, p.fat));
    d -= 2.9 * dot3(x, y, z, [44 + zy * 0.6, -22 + sm * 0.5, 64], 17, 11, 18) + 0.6 * dot3(x, y, z, [57 + zy, -17, 30], 13, 9, 22);
    d += (1.0 * lean + p.hollow * 0.6) * dot3(x, y, z, [47, -51, 48], 17, 19, 28) + 1.7 * dot3(x, y, z, [63, 22, 42], 15, 17, 22);
    d -= 2 * lean * dot3(x, y, z, [52 + jw, -73, 6], 14, 12, 16) + 1.5 * lean * stroke(x, y, z, [[50 + jw, -80, 12], [36 + jw * 0.6, -98, 46], [20 + ch[0], -108 - ch[2], 74 + ch[1]]], 6);
    d += 4 * lean * stroke(x, y, z, [[48 + jw, -96, 6], [32, -113, 38], [14, -119 - ch[2], 62]], 9);
    // Cords of the neck, and the voice box.
    d -= 2.4 * stroke(x, y, z, [[57, -45, -20], [44, -110, 4], [14, -195, 22]], 8) + (p.apple ?? 0) * dot3(x, y, z, [0, -140, 30], 9, 12, 14);
    // A hollow for the ear to sit in.
    d += 9 * dot3(x, y, z, [70, -14, -12], 14, 15, 10);
    return d;
  };
}
