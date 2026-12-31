/** Sleeping things for the Menagerie, and the wicker they sleep in. */
import type { ColorRepresentation } from "three";
import { ball, BRASS, IRON, M, OAK, Raw, rod, skin, smooth, timber, turned, type PutOptions, type V3, type Works } from "./kit";

/** Slow breath: the flank lifts, the ground side stays put. */
const breath = (y: number, high: number, phase: number): PutOptions["sway"] => (p, o) => { const k = smooth(y + high * 0.25, y + high, p.y) * high * 0.045; o[1] = k; o[3] = phase; };
/** A cat curled nose to tail. Length about 0.5 m at size 1. */
export function cat(w: Works, at: V3, turn: number, k: number, coat: ColorRepresentation, o: PutOptions & { pale?: ColorRepresentation; phase?: number } = {}) {
  const q = w.q, n = [9, 14, 20][q], y0 = w.spot(at)[1], sway = breath(y0, 0.2 * k, o.phase ?? 0), opt: PutOptions = { ...o, sway, vary: 0.04 }, pale = o.pale ?? "#8b7d68";
  w.in(M(...at, 0, turn, 0, k), () => {
    // a crescent of a body: thick at the haunch, tucked at the chest, banded like a tabby
    const body = skin((u, v) => { const a = -0.5 + u * 4.3, c = v * 6.2832, t = 0.098 * Math.sin(Math.PI * (0.12 + u * 0.80)) ** 0.55 * (1.12 - 0.3 * u), r = 0.135; return [Math.cos(a) * r * 1.25 + Math.cos(a) * Math.cos(c) * t, 0.085 + Math.sin(c) * t * (Math.sin(c) < 0 ? 0.85 : 1.12), Math.sin(a) * r + Math.sin(a) * Math.cos(c) * t]; }, n * 2, n), p = body.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), s = 0.42 + 0.75 * smooth(-0.25, 0.25, Math.sin(a * 11 + Math.sin(p.getY(i) * 30) * 0.8)); col.fill(p.getY(i) < 0.05 ? 1.1 : s, i * 3, i * 3 + 3); }
    body.setAttribute("color", new (p.constructor as typeof import("three").BufferAttribute)(col, 3)); w.put(body, coat, "skin", undefined, opt); w.put(ball(0.12, n, n - 3), coat, "skin", M(0.02, 0.075, 0.0, 0, 0, 0, 1.15, 0.62, 0.95), opt); w.put(ball(0.1, n, n - 3), coat, "skin", M(0.15, 0.095, -0.075, 0, 0.5, 0, 1.15, 0.9, 0.95), opt);
    // the head lies on the paws, chin down
    w.in(M(-0.13, 0.115, 0.185, 0.16, 0.1, 0.12, 1.32), () => {
      w.put(ball(0.074, n, n - 2), coat, "skin", M(0, 0, 0, 0, 0, 0, 1.08, 0.88, 0.98), opt); w.put(ball(0.034, 9, 7), pale, "skin", M(0, -0.022, 0.06, 0, 0, 0, 1.25, 0.72, 0.8), opt); w.put(ball(0.0075, 6, 4), "#4a2f2a", "skin", M(0, -0.007, 0.088, 0, 0, 0, 1.3, 0.8, 0.8), opt);
      for (const s of [-1, 1]) { w.put(turned([[0.031, 0], [0.026, 0.02], [0.013, 0.045], [0, 0.062]], 7), coat, "skin", M(s * 0.044, 0.045, 0, -0.1, 0, -s * 0.38, 1, 1, 0.55), opt); w.put(turned([[0.019, 0], [0.008, 0.028], [0, 0.04]], 6), "#5b3f38", "skin", M(s * 0.044, 0.05, 0.011, -0.1, 0, -s * 0.38, 1, 1, 0.4), opt); w.put(rod([[s * 0.016, 0.008, 0.073], [s * 0.031, 0.0, 0.071], [s * 0.046, 0.009, 0.059]], 0.0028, 5, 4), "#120e0c", "plain", undefined, opt); if (q === 2) for (const y of [-0.004, 0.006, 0.016]) w.put(rod([[s * 0.03, -0.018, 0.075], [s * 0.06, -0.02 + y, 0.08], [s * 0.088, -0.032 + y * 2, 0.068]], 0.0007, 4, 3), "#6f6759", "plain", undefined, { ...opt, ghost: true }); }
    });
    w.put(ball(0.062, n, n - 3), pale, "skin", M(-0.045, 0.072, 0.17, 0, 0.3, 0, 1.2, 0.8, 0.9), opt); w.put(rod([[0.21, 0.05, -0.09], [0.24, 0.045, 0.04], [0.18, 0.04, 0.17], [0.05, 0.036, 0.235], [-0.06, 0.035, 0.29], [-0.2, 0.036, 0.3]], 0.032, n, 8, (u) => 1.05 - u * 0.35), coat, "skin", undefined, opt); w.put(ball(0.0225, 8, 6), coat, "skin", M(-0.2, 0.036, 0.3), opt); for (const s of [-1, 1]) w.put(ball(0.03, 8, 6), pale, "skin", M(-0.13 + s * 0.045, 0.026, 0.27, 0, 0.2, 0, 1, 0.7, 1.5), opt);
  });
}
/** An owl asleep on its feet, head sunk, eyes shut. About 0.36 m tall at size 1. */
export function owl(w: Works, at: V3, turn: number, k: number, coat: ColorRepresentation, o: PutOptions & { pale?: ColorRepresentation; tufts?: boolean; awake?: boolean } = {}) {
  const n = [8, 12, 16][w.q], pale = o.pale ?? "#a08e72", opt = { ...o, vary: 0.06 };
  w.in(M(...at, 0.05, turn, 0, k), () => {
    const body = turned([[0, 0], [0.05, 0.012], [0.088, 0.07], [0.104, 0.14], [0.097, 0.21], [0.075, 0.25], [0, 0.27]], n), p = body.attributes.position, col = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) col.fill(p.getZ(i) > 0.04 ? 1.25 + 0.35 * Math.sin(p.getY(i) * 130 + Math.sin(p.getX(i) * 90)) : 0.85, i * 3, i * 3 + 3);
    body.setAttribute("color", new (p.constructor as typeof import("three").BufferAttribute)(col, 3)); w.put(body, coat, "fur", undefined, opt); w.put(ball(0.086, n, n - 3), coat, "fur", M(0, 0.275, 0.008, 0.15, 0, 0, 1.08, 0.88, 0.95), opt);
    for (const s of [-1, 1]) {
      w.put(skin((u, v) => { const a = s * (0.55 + u * 1.5), r = 0.112 - 0.012 * u + 0.004 * Math.cos(v * 26), y = 0.225 - v * (0.2 + 0.05 * u); return [Math.sin(a) * r * (1 - v * v * 0.25), y, Math.cos(a) * r * (1 - v * 0.2)]; }, 5, 7), coat, "fur", undefined, { ...opt, vary: 0.3 });
      w.put(ball(0.04, n - 2, 6), pale, "fur", M(s * 0.035, 0.278, 0.066, 0.1, s * 0.35, 0, 1, 1.08, 0.42), opt); if (o.awake) { w.put(ball(0.0185, n, 8), "#c98a2c", "glaze", M(s * 0.036, 0.282, 0.0795, 0, s * 0.3, 0, 1, 1, 0.5), opt); w.put(ball(0.0105, 8, 6), "#060505", "glaze", M(s * 0.0375, 0.282, 0.0875, 0, s * 0.3, 0, 1, 1, 0.45), opt); } else w.put(rod([[s * 0.017, 0.279, 0.0855], [s * 0.034, 0.27, 0.086], [s * 0.052, 0.281, 0.078]], 0.0032, 5, 4), "#140f0c", "plain", undefined, opt); if (o.tufts) w.put(turned([[0.016, 0], [0.009, 0.03], [0, 0.058]], 5), coat, "fur", M(s * 0.05, 0.335, 0.005, 0, 0, -s * 0.42), opt);
      for (const e of [-1, 0, 1]) w.put(rod([[s * 0.036 + e * 0.012, 0.014, 0.045], [s * 0.036 + e * 0.014, 0.008, 0.066], [s * 0.036 + e * 0.014, -0.012, 0.07]], 0.0055, 4, 4), "#4a4238", "skin", undefined, { ...opt, ghost: true });
    }
    w.put(turned([[0.011, 0], [0.008, 0.016], [0, 0.032]], 6), "#3a322a", "glaze", M(0, 0.274, 0.088, 2.65), opt); w.put(timber([0, 0.05, -0.075], [0, -0.075, -0.115], 0.07, 0.02), coat, "fur", undefined, opt);
  });
}
/** A stout toad sitting up, its throat going. About 0.24 m across at size 1. */
export function toad(w: Works, at: V3, turn: number, k: number, coat: ColorRepresentation, o: PutOptions & { pale?: ColorRepresentation } = {}) {
  const n = [8, 12, 16][w.q], y0 = w.spot(at)[1], pale = o.pale ?? "#a59a72", opt: PutOptions = { ...o, vary: 0.12, sway: breath(y0, 0.13 * k, 2.1) };
  w.in(M(...at, 0, turn, 0, k), () => {
    w.put(ball(0.1, n + 2, n), coat, "skin", M(0, 0.082, -0.02, -0.42, 0, 0, 1.12, 0.76, 1.2), opt); w.put(ball(0.074, n + 2, n), coat, "skin", M(0, 0.135, 0.062, -0.08, 0, 0, 1.24, 0.66, 0.98), opt); w.put(ball(0.074, n, n - 2), pale, "skin", M(0, 0.092, 0.062, 0, 0, 0, 1.08, 0.86, 0.86), opt);
    w.put(rod([[-0.084, 0.133, 0.082], [-0.05, 0.121, 0.127], [0, 0.117, 0.141], [0.05, 0.121, 0.127], [0.084, 0.133, 0.082]], 0.0042, 10, 4), "#2a2418", "plain", undefined, opt);
    for (const s of [-1, 1]) {
      w.put(ball(0.03, n, 8), coat, "skin", M(s * 0.057, 0.176, 0.062), opt); w.put(ball(0.0225, n, 8), "#b9862f", "glaze", M(s * 0.064, 0.18, 0.076), opt); w.put(ball(0.011, 8, 6), "#070605", "glaze", M(s * 0.069, 0.181, 0.0935, 0, s * 0.4, 0, 1.5, 0.75, 0.6), opt);
      w.put(ball(0.055, n, 8), coat, "skin", M(s * 0.106, 0.052, -0.055, 0, s * 0.3, 0, 0.85, 0.9, 1.45), opt); w.put(rod([[s * 0.088, 0.09, 0.055], [s * 0.118, 0.045, 0.09], [s * 0.1, 0.012, 0.118]], 0.021, 6, 7, (u) => 1 - u * 0.35), coat, "skin", undefined, opt);
      for (const e of [-1, 0, 1]) { w.put(rod([[s * 0.1, 0.012, 0.115], [s * 0.1 + e * 0.024, 0.008, 0.15]], 0.0065, 2, 4), coat, "skin", undefined, opt); w.put(rod([[s * 0.12, 0.012, 0.0], [s * 0.145 + e * 0.02, 0.008, 0.045]], 0.007, 2, 4), coat, "skin", undefined, opt); }
      if (w.fine) for (let i = 0; i < 7; i++) w.put(ball(0.009 + (i % 3) * 0.003, 6, 4), coat, "skin", M(s * (0.02 + (i % 4) * 0.02), 0.148 - i * 0.011, 0.0 - i * 0.016), opt);
    }
  });
}
/** A rat up on its haunches, paws together. About 0.26 m tall at size 1. */
export function rat(w: Works, at: V3, turn: number, k: number, coat: ColorRepresentation, o: PutOptions & { pale?: ColorRepresentation } = {}) {
  const n = [8, 12, 16][w.q], y0 = w.spot(at)[1], pale = o.pale ?? "#c2b69c", pink = "#9a6f5e", opt: PutOptions = { ...o, vary: 0.05, sway: (p, out) => { out[0] = smooth(y0 + 0.08 * k, y0 + 0.25 * k, p.y) * 0.006 * k; out[1] = out[0] * 0.4; out[3] = 4.3; } };
  w.in(M(...at, 0, turn, 0, k), () => {
    w.put(turned([[0, 0], [0.062, 0.008], [0.082, 0.05], [0.074, 0.1], [0.052, 0.15], [0.036, 0.185], [0, 0.195]], n + 2), coat, "fur", undefined, opt); w.put(ball(0.05, n, n - 2), pale, "fur", M(0, 0.085, 0.043, 0.12, 0, 0, 0.92, 1.45, 0.75), opt);
    w.put(turned([[0, -0.052], [0.034, -0.038], [0.046, 0], [0.036, 0.04], [0.018, 0.078], [0.008, 0.092], [0, 0.094]], n), coat, "fur", M(0, 0.208, 0.026, 1.42), opt); w.put(ball(0.0095, 7, 5), pink, "skin", M(0, 0.222, 0.121), opt);
    for (const s of [-1, 1]) {
      w.put(ball(0.029, n, 8), coat, "fur", M(s * 0.04, 0.25, 0.002, -0.1, s * 0.45, 0, 1, 1.05, 0.22), opt); w.put(ball(0.022, n, 8), pink, "skin", M(s * 0.041, 0.25, 0.0075, -0.1, s * 0.45, 0, 1, 1.05, 0.16), opt); w.put(ball(0.0085, 8, 6), "#050404", "glaze", M(s * 0.03, 0.225, 0.066), opt);
      w.put(rod([[s * 0.045, 0.15, 0.03], [s * 0.05, 0.12, 0.075], [s * 0.012, 0.125, 0.1]], 0.0125, 6, 6, (u) => 1 - u * 0.4), coat, "fur", undefined, opt); w.put(ball(0.0105, 7, 5), pink, "skin", M(s * 0.01, 0.126, 0.102), opt); w.put(ball(0.05, n, 8), coat, "fur", M(s * 0.052, 0.045, 0.02, 0, s * 0.25, 0, 0.7, 0.9, 1.15), opt); w.put(ball(0.016, 7, 5), pink, "skin", M(s * 0.05, 0.011, 0.085, 0, 0, 0, 0.85, 0.5, 1.9), opt);
      if (w.fine) for (const y of [-0.01, 0.004]) w.put(rod([[s * 0.01, 0.217, 0.108], [s * 0.035, 0.219 + y, 0.11], [s * 0.06, 0.21 + y * 2.4, 0.1]], 0.0008, 4, 3), "#a89c86", "plain", undefined, { ...opt, ghost: true });
    }
    w.put(rod([[0.02, 0.02, -0.07], [0.1, 0.012, -0.08], [0.16, 0.01, -0.01], [0.13, 0.01, 0.07], [0.17, 0.01, 0.12]], 0.0105, 14, 6, (u) => 1 - u * 0.7), pink, "skin", undefined, o);
  });
}
/** A domed wicker cage, its floor at the origin. */
export function cage(w: Works, at: V3, r: number, h: number, o: PutOptions & { hold?: "owl" | "cat" | "none"; hung?: number; coat?: string; seed?: number } = {}) {
  const n = [9, 14, 20][w.q], opt: PutOptions = { ...o, ghost: true, vary: 0.35 }, cane = "#4c3a27", up = 0.62, seed = o.seed ?? 1;
  w.in(M(...at, 0, seed, 0), () => {
    w.put(turned([[0, 0], [r * 1.05, 0], [r * 1.08, 0.02], [r * 1.05, 0.05], [0, 0.05]], n + 2), "#6b4c30", "cloth", undefined, { ...o, vary: 0.1 });
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, s = Math.sin(a), c = Math.cos(a); w.put(rod([[s * r, 0.03, c * r], [s * r * 1.02, h * up * 0.5, c * r * 1.02], [s * r, h * up, c * r], [s * r * 0.68, h * 0.88, c * r * 0.68], [0, h, 0]], w.q ? 0.006 : 0.009, w.q === 2 ? 8 : 5, 3), cane, "bark", undefined, opt); }
    for (const [y, k] of [[0.075, 1], [0.1, 1], [h * up * 0.5, 1.02], [h * up, 1], [h * up + 0.022, 0.99], [h * 0.88, 0.68]]) w.put(rod(Array.from({ length: 13 }, (_, i): V3 => [Math.sin((i / 12) * 6.2832) * r * k, y, Math.cos((i / 12) * 6.2832) * r * k]), 0.008, w.q === 2 ? 22 : 12, 3), cane, "bark", undefined, opt);
    w.put(rod([[0, h, 0], [0.03, h + 0.03, 0], [0, h + 0.065, 0], [-0.03, h + 0.03, 0], [0, h, 0]], 0.007, 9, 4), IRON, "iron", undefined, opt); if (o.hung) w.put(rod([[0, h + 0.06, 0], [0, h + o.hung, 0]], 0.007, 1, 4), IRON, "iron", undefined, opt);
    if (o.hold === "owl") { w.put(timber([-r * 0.95, h * 0.24, 0], [r * 0.95, h * 0.24, 0], 0.024, 0.024), OAK, "timber", undefined, opt); owl(w, [0, h * 0.24 + 0.014, 0], -seed + 0.2, Math.min(1, (h * 0.62) / 0.36), o.coat ?? "#5b4634", { ...o, ghost: true, tufts: seed % 2 > 1 }); }
    else if (o.hold === "cat") cat(w, [0, 0.05, 0], -seed + 0.3, (r / 0.27) * 0.95, o.coat ?? "#4a3f38", { ...o, ghost: true, phase: seed });
    if (o.hold !== "none" && w.fine) w.put(turned([[0, 0], [0.03, 0], [0.036, 0.022], [0.032, 0.022], [0, 0.01]], 9), BRASS, "brass", M(r * 0.6, 0.05, r * 0.5), opt);
  });
}
/** Loose straw. */
export function straw(w: Works, at: V3, rx: number, rz: number, count: number, o: PutOptions = {}) {
  const r = new Raw(); for (let i = 0; i < count; i++) { const a = w.r() * 6.28, d = Math.sqrt(w.r()), x = Math.cos(a) * d * rx, z = Math.sin(a) * d * rz, t = w.r() * 6.28, L = 0.05 + w.r() * 0.09, y = 0.012 + w.r() * 0.05 * (1 - d), dx = Math.cos(t) * L, dz = Math.sin(t) * L, e = 0.0035; r.face([x - dz * e / L, y, z + dx * e / L], [x + dz * e / L, y, z - dx * e / L], [x + dx + dz * e / L, y + 0.02 * w.r(), z + dz - dx * e / L], [x + dx - dz * e / L, y + 0.012, z + dz + dx * e / L], [0, 1, 0], 0.6 + w.r() * 0.7); }
  w.put(r.geo(), "#9c8350", "paper", M(...at), { ...o, ghost: true });
}
