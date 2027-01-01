/** Presses the woven sheet of head-topo.ts onto the clay of head-sculpt.ts. Run by hand when the clay changes; see the end of the file. */
import { writeFileSync } from "node:fs";
import { EYE_R, eyeAt, PEOPLE, stretch, type Person, type V3 } from "./head-people";
import { lidEdge, lidZ, lipLine, sculpt, type Field } from "./head-sculpt";
import { at, CELLS, COLS, EYE, eyeAtRing, HALF, MOUTH, mouthAt, ROWS, seam } from "./head-topo";

const lerp = (a: number, b: number, t: number) => a + (b - a) * t, clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const slope = (f: Field, x: number, y: number, z: number, e = 0.4): V3 => {
  const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e);
  const X = a - b - c + d, Y = -a - b + c + d, Z = -a + b - c + d, l = Math.hypot(X, Y, Z) || 1; return [X / l, Y / l, Z / l];
};
/** From outside along a ray to the first skin. */
function strike(f: Field, o: V3, d: V3, far = 190): V3 {
  let t = far; for (let i = 0; i < 220; i++) { const s = f(o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t); if (s < 0.01) break; t -= Math.max(0.05, s * 0.6); if (t < 4) { t = 4; break; } }
  return [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
}
const table = (rows: [number, number, number][], j: number): [number, number] => { let k = 0; while (k < rows.length - 2 && rows[k + 1][0] < j) k++; const [a, y0, z0] = rows[k], [b, y1, z1] = rows[k + 1], t = clamp((j - a) / (b - a)); return [lerp(y0, y1, t), lerp(z0, z1, t)]; };

/** Rows whose middle point stays put: bridge, tip, root of the nose, lips and chin. The rest settle between them. */
const HOLD = new Set([12, 22, 46, 51, 56]);
export function press(p: Person): { pos: Float32Array; nor: Float32Array; shade: Float32Array } {
  const f = sculpt(p), P = new Float32Array(HALF * 3), pin = new Uint8Array(HALF), E = eyeAt(p), tipY = -38 + p.nose.up, chinY = -p.chin[2], sub = -50 + p.nose.up * 0.3;
  const put = (v: number, q: V3) => { P[v * 3] = q[0]; P[v * 3 + 1] = q[1]; P[v * 3 + 2] = q[2]; };
  const get = (v: number): V3 => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]];
  // Hints for the middle line, front and back: row, height, depth.
  const lipTop = lipLine(p, 0, "up")[1], lipLow = lipLine(p, 0, "low")[1];
  const front: [number, number, number][] = [[0, 116, -11], [3, 104, 40], [6, 76, 72], [9, 46, 90], [12, 20, 94], [14, 9, 92], [19, -19 + p.nose.up * 0.3, 102 + p.nose.tip * 0.5], [22, tipY, 118 + p.nose.tip], [23, tipY - 4, 118 + p.nose.tip], [24, tipY - 8, 115 + p.nose.tip], [26, tipY - 10, 108 + p.nose.tip], [29, sub, 98], [32, lipTop + 4.5, 99], [40, lipLow - 6, 90], [43, -99 + chinY, 92], [46, -113 + chinY, 80], [48, -113 + chinY, 62], [51, -114 - p.jowl, 30], [56, -172, 26]];
  const back: [number, number, number][] = [[0, 116, -11], [4, 100, -60], [9, 60, -95], [14, 25, -99], [22, -15, -90], [32, -52, -76], [40, -80, -74], [56, -172, -80]];
  const widths = (j: number, i: number) => {
    const w = smooth(24, 32, j), a8 = lerp(lerp(15.5, 17.5 + p.nose.wing, smooth(16, 24, j)), 32 + p.lip.wide, w), a18 = lerp(50, 57, w);
    return i <= 8 ? (a8 * i) / 8 : lerp(a8, a18, (i - 8) / 10);
  };
  for (let j = 0; j <= ROWS; j++) {
    const [fy, fz] = table(front, j), [by, bz] = table(back, j), rad = 72 * Math.min(1, 0.25 + 0.75 * Math.sin(clamp(j / 11) * Math.PI / 2));
    for (let i = 0; i <= COLS; i++) {
      const v = at(i, j); if (v < 0) continue;
      if (j === 0) { put(v, strike(f, [0, 20, -11], [0, 1, 0])); pin[v] = 1; continue; }
      const edge = Math.asin(Math.min(0.99, widths(j, Math.min(i, 18)) / (j > 46 ? 60 : 72))), a = i <= 18 ? edge : lerp(edge, Math.PI, (i - 18) / (COLS - 18)), k = (1 - Math.cos(a)) / 2, y = lerp(fy, by, k), c: V3 = [0, lerp(fy, by, 0.5) * (j < 12 ? 0.55 : 1), j < 12 ? -5 : lerp(fz, bz, 0.5)];
      const q: V3 = [Math.sin(a) * rad, y, lerp(fz, bz, k)], o: V3 = j > 11 && j < 52 ? [0, y, c[2]] : c, d: V3 = [q[0] - o[0], q[1] - o[1], q[2] - o[2]], l = Math.hypot(...d);
      if (i === 0 && j >= 12) { // The nose and the chin are struck from inside themselves, so their undersides are found.
        const from: V3 = j > 19 && j < 30 ? [0, -28 + p.nose.up * 0.6, 86 + p.nose.tip * 0.3] : j > 41 && j < 51 ? [0, -88 + chinY * 0.6, 46] : [0, fy, 0], s = strike(f, from, norm([0, fy - from[1], fz - from[2]]), 120); put(v, s); pin[v] = Number(HOLD.has(j)); continue; }
      put(v, strike(f, o, [d[0] / l, d[1] / l, d[2] / l])); if (i === 0 || i === COLS || j === ROWS) pin[v] = 1;
    }
  }
  // The nostrils: a rim of points, then two steps up inside.
  const settle = (q: V3): V3 => { let [x, y, z] = q; for (let i = 0; i < 8; i++) { const d = f(x, y, z), g = slope(f, x, y, z); x -= g[0] * d; y -= g[1] * d; z -= g[2] * d; } return [x, y, z]; }, wing = 11.3 + p.nose.wing;
  for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) {
    const u = a / 2, w = b / 2, x = u * Math.sqrt(1 - (w * w) / 2), y = w * Math.sqrt(1 - (u * u) / 2), deep = 2 - Math.max(Math.abs(a), Math.abs(b)), v = at(3 + a, 27 + b), side = 3.3 + p.nose.wing * 0.2;
    const rim = settle([wing * 0.63 + (x * side + y * 1.2) * (deep ? 1.15 : 1), -48.5 + p.nose.up * 0.6, 102.5 + p.nose.tip * 0.4 - y * 6.8 * (deep ? 1.1 : 1)]);
    if (a === -2) { const c = at(0, 27 + b); const mid = settle([0, rim[1] - 1, rim[2] + (b < 0 ? 1.5 : 0)]), flat = [0, 0.1, 0.3, 0.5, 0.75][b + 2]; put(c, [0, lerp(mid[1], rim[1] - 0.8, flat), lerp(mid[2], rim[2] + 1, flat)]); pin[c] = 1; }
    put(v, deep ? [rim[0], Math.max(rim[1], -48 + p.nose.up * 0.6) + deep * 2.2, rim[2] - deep * 0.8] : rim); pin[v] = 1;
  }
  // Loops of the eye: 8 touches the ball, 6 is the front edge of the lid, 4 the crease.
  const R = EYE.rings, half = EYE.around / 2;
  for (let k = 0; k < EYE.around; k++) {
    const upper = k <= half, s = upper ? k / half : (EYE.around - k) / half, m = lidEdge(p, s, upper), arch = Math.sin(Math.PI * s), edge = get(eyeAtRing(0, k));
    const on = (x: number, y: number, r: number): V3 => [E[0] + x, E[1] + y, E[2] + lidZ(x, y, r)];
    put(eyeAtRing(R, k), on(m[0] * 0.985, m[1], EYE_R - 0.5)); put(eyeAtRing(R - 1, k), on(m[0], m[1] + (upper ? 0.1 : -0.1) * arch, EYE_R + 0.6)); put(eyeAtRing(R - 2, k), on(m[0] * 1.01, m[1] + (upper ? 0.6 : -0.55) * arch, EYE_R + 1.9));
    for (let r = R; r >= R - 2; r--) pin[eyeAtRing(r, k)] = 1;

    const over = upper ? 4.4 - p.eye.hood * 0.5 : -4.2, far = m[1] + over * Math.sin(Math.PI * Math.min(1, s * 0.9 + 0.07)) ** 0.7;
    for (const [r, t] of [[5, 0.5], [4, 1]]) { const y = lerp(m[1], far, t), q = on(m[0] * (1 + 0.03 * t), y, EYE_R + 2); put(eyeAtRing(r, k), strike(f, [q[0] * 0.8, q[1], 20], norm([q[0] * 0.2, 0, q[2] - 20]), 110)); pin[eyeAtRing(r, k)] = 1; }
    const fold = get(eyeAtRing(4, k));
    for (let r = 1; r < 4; r++) { const t = r / 4, q: V3 = [lerp(edge[0], fold[0], t), lerp(edge[1], fold[1], t), lerp(edge[2], fold[2], t) + 30]; put(eyeAtRing(r, k), strike(f, [q[0] * 0.6, q[1], 20], norm([q[0] * 0.4, 0, q[2] - 20]), 130)); }
  }
  // Loops of the mouth: 4 is the edge of the red, 6 the meeting of the lips, 8 is well inside.
  const M = MOUTH.rings, H = MOUTH.around / 2;
  for (let k = 0; k <= MOUTH.around; k++) {
    const upper = k <= H, t = Math.sin(((upper ? k : MOUTH.around - k) / H) * Math.PI / 2 * 0.999), red = lipLine(p, t, upper ? "up" : "low"), sm = lipLine(p, t, "seam");
    const hit = (x: number, y: number) => strike(f, [x * 0.5, y, 20], norm([x * 0.5, 0, 75]), 120), edge = get(mouthAt(0, k)), r4 = hit(red[0] + (t > 0.9 ? (t - 0.9) * 8 : 0), red[1]);
    for (let r = 1; r < 4; r++) put(mouthAt(r, k), hit(lerp(edge[0], r4[0], r / 4), lerp(edge[1], r4[1], r / 4)));
    put(mouthAt(4, k), r4); const r5 = hit(lerp(red[0], sm[0], 0.55), lerp(red[1], sm[1], 0.55)); put(mouthAt(5, k), r5);
    const r6 = hit(sm[0], sm[1] + (upper ? 0.35 : -0.35) * (1 - t)); put(mouthAt(6, k), [r6[0], r6[1], r6[2] - 0.3]); put(mouthAt(7, k), [r6[0] * 0.97, sm[1], r6[2] - 3]); put(mouthAt(8, k), [r6[0] * 0.93, sm[1] + (upper ? 1.5 : -1.5) * (1 - t), r6[2] - 7]);
    for (let r = 4; r <= M; r++) pin[mouthAt(r, k)] = 1;
  }
  // Let every free point slide until the sheet lies easy.
  const near: Set<number>[] = Array.from({ length: HALF }, () => new Set());
  for (const { v } of CELLS) for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) { const c = v[b * 3 + a]; if (a < 2) { near[c].add(v[b * 3 + a + 1]); near[v[b * 3 + a + 1]].add(c); } if (b < 2) { near[c].add(v[b * 3 + a + 3]); near[v[b * 3 + a + 3]].add(c); } }
  const around = new Uint8Array(HALF); for (let r = 0; r <= M; r++) for (let k = 0; k <= MOUTH.around; k++) around[mouthAt(r, k)] = 1;
  const links = near.map((s, i) => [...s].filter((x) => x !== i));
  for (let it = 0; it < 90; it++) for (let v = 0; v < HALF; v++) {
    if (pin[v]) continue;
    // The nose end and the fold over the lid hold more points than the cheek.
    let x = 0, y = 0, z = 0, m = 0; for (const o of links[v]) { const a = P[o * 3], b = P[o * 3 + 1], c = P[o * 3 + 2], w = 1 + (around[v] ? 0 : 2.6) * Math.exp(-((a / 11) ** 2) - ((b - tipY + 4) / 8) ** 2 - ((c - 109 - p.nose.tip) / 13) ** 2) + 1.5 * Math.exp(-(((a - E[0]) / 20) ** 2) - ((b - 7) / 5) ** 2); x += a * w; y += b * w; z += c * w; m += w; } if (!m) continue;
    const k = 0.5; x = lerp(P[v * 3], x / m, k); y = lerp(P[v * 3 + 1], y / m, k); z = lerp(P[v * 3 + 2], z / m, k); if (seam[v]) x = 0; else x = Math.max(0.3, x);
    const last = it > 84 ? 3 : 1; for (let q = 0; q < last; q++) { const d = f(x, y, z), g = slope(f, x, y, z); x -= g[0] * d * 0.9; y -= g[1] * d * 0.9; z -= g[2] * d * 0.9; }
    put(v, [seam[v] ? 0 : Math.max(0, x), y, z]);
  }
  const done = finish(f, P, E); for (let v = 0; v < HALF; v++) P[v * 3 + 1] = stretch(p, P[v * 3 + 1]);
  return { pos: P, ...done };
}
const norm = (d: V3): V3 => { const l = Math.hypot(...d); return [d[0] / l, d[1] / l, d[2] / l]; };

/** Skin normals, and how much of the sky each point can see. */
function finish(f: Field, P: Float32Array, E: V3) {
  const nor = new Float32Array(HALF * 3), shade = new Float32Array(HALF), dirs: V3[] = [];
  for (let i = 0; i < 48; i++) { const y = 1 - (i + 0.5) / 48, r = Math.sqrt(1 - y * y), a = i * 2.39996; dirs.push([Math.cos(a) * r, Math.sin(a) * r, y]); }
  // Loop normals of the sheet itself: right at the lids and lips, where it leaves the clay.
  for (const { v } of CELLS) for (const k of [0, 1, 3, 4]) { const a = v[k], b = v[k + 1], c = v[k + 4], d = v[k + 3]; if (a === c || b === d) continue; const e = [0, 1, 2].map((i) => P[c * 3 + i] - P[a * 3 + i]), g = [0, 1, 2].map((i) => P[d * 3 + i] - P[b * 3 + i]), m = [g[1] * e[2] - g[2] * e[1], g[2] * e[0] - g[0] * e[2], g[0] * e[1] - g[1] * e[0]]; for (const w of [a, b, c, d]) for (let i = 0; i < 3; i++) nor[w * 3 + i] += m[i]; }
  for (let v = 0; v < HALF; v++) {
    if (seam[v]) nor[v * 3] = 0;
    let N = norm([nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]]);
    const [x, y, z] = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], off = f(x, y, z);
    if (Math.abs(off) < 0.25) { const g = slope(f, x, y, z, 0.8); if (seam[v]) g[0] = 0; N = norm([lerp(N[0], g[0], 0.7), lerp(N[1], g[1], 0.7), lerp(N[2], g[2], 0.7)]); }
    nor.set(N, v * 3);
    const up: V3 = Math.abs(N[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], T = norm([up[1] * N[2] - up[2] * N[1], up[2] * N[0] - up[0] * N[2], up[0] * N[1] - up[1] * N[0]]), B: V3 = [N[1] * T[2] - N[2] * T[1], N[2] * T[0] - N[0] * T[2], N[0] * T[1] - N[1] * T[0]];
    let sum = 0, all = 0;
    for (const d of dirs) {
      const D: V3 = [0, 1, 2].map((i) => T[i] * d[0] + B[i] * d[1] + N[i] * d[2]) as V3; let t = 1.2, open = 1;
      for (let i = 0; i < 12 && t < 45; i++) { const q: V3 = [x + N[0] * 0.5 + D[0] * t, y + N[1] * 0.5 + D[1] * t, z + N[2] * 0.5 + D[2] * t], s = Math.min(f(...q), Math.hypot(Math.abs(q[0]) - E[0], q[1] - E[1], q[2] - E[2]) - EYE_R); open = Math.min(open, clamp((s + 0.25) * 8 / (t + 2))); if (open <= 0.02) break; t += Math.max(1, s * 0.9); }
      sum += open * d[2]; all += d[2];
    }
    shade[v] = sum / all;
  }
  return { nor, shade };
}

/** Directions from the middle of the head, for anything that has to fit the skull: 33 round from the face to the back, 49 from the crown down. */
const SKULL = { around: 33, down: 49 };
function skull(p: Person): number[] {
  const f = sculpt(p), out: number[] = [];
  for (let j = 0; j < SKULL.down; j++) for (let i = 0; i < SKULL.around; i++) { const t = (j / (SKULL.down - 1)) * Math.PI, a = (i / (SKULL.around - 1)) * Math.PI, q = strike(f, [0, 0, 0], [Math.sin(t) * Math.sin(a), Math.cos(t), Math.sin(t) * Math.cos(a)], 150); q[1] = stretch(p, q[1]); out.push(Math.min(150, Math.hypot(...q))); }
  return out;
}
/** Small steps from one number to the next in one byte each; a big step is a marker and two bytes. */
function pack(values: number[], out: number[]) { let last = 0; for (const v of values) { const d = v - last; last = v; if (d > -127 && d < 127) out.push(d & 255); else out.push(128, d & 255, (d >> 8) & 255); } }
/** HEAD_OUT=three/avatar/head-data.ts node <this file, bundled by esbuild>. Writes everybody, in fiftieths of a millimetre, as steps away from the average head. */
if (process.env.HEAD_OUT) {
  const all = PEOPLE.map((p) => press(p)), skulls = PEOPLE.map(skull), q = all.map((m) => Array.from(m.pos, (v) => Math.round(v * 50))), mean = q[0].map((_, i) => Math.round(q.reduce((s, o) => s + o[i], 0) / q.length)), out: number[] = [];
  const axis = (a: number[], c: number) => a.filter((_, i) => i % 3 === c);
  for (let c = 0; c < 3; c++) pack(axis(mean, c), out);
  for (const o of q) { const d = o.map((v, i) => v - mean[i]); for (let c = 0; c < 3; c++) pack(axis(d, c), out); }
  for (const s of skulls) pack(s.map((v) => Math.round(v * 10)), out);
  for (let v = 0; v < HALF; v++) out.push(Math.round((all.reduce((s, m) => s + m.shade[v], 0) / all.length) * 255));
  writeFileSync(process.env.HEAD_OUT, `/** Baked by head-bake.ts from the clay in head-sculpt.ts. Do not edit. */\nexport const BAKED = "${Buffer.from(out).toString("base64")}";\n`);
  console.log("baked", out.length, "bytes");
}
