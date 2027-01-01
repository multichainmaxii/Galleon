/** The wardrobe: four coats, each cut, sewn once for a build and quality, and dyed for whoever wears it. */
import { Color, type Vector4 } from "three";
import { GUILD_COLORS } from "@/lib/items";
import { BODIES, ROBE_COLORS, type Look, type Outfit } from "@/lib/look";
import { dye, STUFF, type Folk } from "./dye";
import { buildGuild } from "./guild";
import type { Body } from "./rig";
import { blob, bump, grid, keep, lerp, lock, mat, mix, ring, smooth, type AddOptions, type Kit, type P3, type Seg } from "./sculpt";
import { buildApron } from "./trade";
import { Bench, Coat, dust, PARTS, WEAVE, type Cut, type Part, type Sewn } from "./tailor";

export type RobeId = "starter" | "plum" | "tide" | "aurum";
export const robeId = (o: Outfit): RobeId => (o.robe === "robe-plum" ? "plum" : o.robe === "robe-tidesilk" ? "tide" : o.robe === "robe-aurum" ? "aurum" : "starter");

const CUTS: Record<RobeId, Cut> = {
  starter: { weave: WEAVE.tweed, hem: 0.125, train: 0.015, flare: 1.11, folds: 0.036, ease: 0.011, waist: 0.011, close: 0.56, throat: 0.052, over: 0.03, part: 0.4, gap: 0.085, sleeve: { ease: 0.008, end: 0.915, bell: 0.008, from: 0.6, drop: 0 } },
  plum: { weave: WEAVE.felt, hem: 0.15, train: 0, flare: 1.14, folds: 0.03, ease: 0.015, waist: 0.015, close: 0.87, throat: 0.05, over: 0.045, part: 0.33, gap: 0.05, sleeve: { ease: 0.009, end: 0.9, bell: 0.01, from: 0.5, drop: 0 } },
  tide: { weave: WEAVE.felt, hem: 0.085, train: 0.05, flare: 1.15, folds: 0.044, ease: 0.01, waist: 0.008, close: 0.5, throat: 0.056, over: 0.05, part: 0.3, gap: 0.075, sleeve: { ease: 0.0075, end: 0.9, bell: 0.05, from: 0.48, drop: 0.13 } },
  aurum: { weave: WEAVE.felt, hem: 0.07, train: 0.07, flare: 1.17, folds: 0.039, ease: 0.011, waist: 0.01, close: 0.56, throat: 0.054, over: 0.004, part: 0.56, gap: 0.12, sleeve: { ease: 0.0075, end: 0.91, bell: 0.02, from: 0.62, drop: 0.02 } },
};
const HIDE: AddOptions = { mat: "leather" }, FLEECE = (o: Vector4) => { o.y = 9; o.w = WEAVE.fleece; };
/** A seam y metres away, its stitches x metres along. */
const sew = (o: Vector4, x: number, y: number) => { o.x = x; o.y = y; };
/** Thread-of-gold or silver work: x runs along the band, y across it from the middle. */
const work = (weave: number, across: number) => (o: Vector4, _p: unknown, u: number, v: number) => { o.x = u * 1.5; o.y = (v - 0.5) * across; o.w = weave; };

/** Everything about a robe that does not depend on who wears it. `wrapped` leaves room for a scarf at the neck. */
function make(id: RobeId, coat: Coat, bench: Bench, guild: boolean, wrapped: boolean): void {
  const { b, s, waist, closeY } = coat, up = (t: number) => lerp(b.forkY, b.neckY, t), under = -coat.cut.ease, vest = under + (coat.low ? 0.001 : 0.0035), front = (y: number) => coat.edge(y), LAP = 0.0075, k = b.height / 1.86;
  bench.body(); bench.sleeves();
  /** Soft cloth wound twice round the neck and tied. */
  const neckcloth = (high: number, tails: number) => {
    bench.add("throat", grid(s(34, 14), s(9, 5), (u, v, o) => {
      const a = u * Math.PI * 2, c = Math.cos(a), y = b.neckY + lerp(high, -0.034, v) - 0.012 * smooth(0.2, 1, c) * (1 - v), fold = 0.0026 * Math.sin(v * 13 + Math.sin(a) * 1.6 + a * 0.5);
      coat.at(a, y, lerp(-0.0085, 0.004, smooth(0, 0.2, v)) + (coat.low ? 0.006 : 0) + fold - 0.008 * smooth(0.85, 1, v), o);
    }, true), (c, _p, u, v) => c.setRGB(0.45 * (0.5 - 0.5 * Math.sin(v * 13 + Math.sin(u * 6.28) * 1.6 + u * 3.1)) + 0.4 * smooth(0.25, 0, v), 0.3 * bump(v, 0.3, 0.2), 0), coat.bind);
    if (!tails) return;
    const y = b.neckY - 0.03;
    for (const [e, long] of [[1, tails], [-1, tails * 0.86]]) bench.add("throat", lock([bench.on(e * 0.03, y, 0.008), bench.on(e * 0.1, y - long * 0.4, 0.012), bench.on(e * 0.075, y - long, 0.001)], (t) => (0.007 + 0.0095 * smooth(0, 0.6, t)) * (1 - 0.55 * smooth(0.86, 1, t)), { sides: s(14, 8), steps: s(9, 5), flat: 0.34, groove: [6, 0.2], face: [e * 0.1, 0.1, 1], end: false }), (c, _p, u, v) => c.setRGB(0.35 * (0.5 - 0.5 * Math.cos(u * 31)) + 0.5 * smooth(0.2, 0, v), 0.2, 0), coat.bind);
    bench.add("throat", blob(0.0165, 0.0145, 0.0105, s(11, 7), 6, (p) => p.multiplyScalar(1 + 0.08 * Math.sin(p.x * 7 + p.y * 5))), dust(0.1, 0.3), coat.bind, { mat: "cloth", at: coat.frame(0, y + 0.002, 0.012, 0.15) });
  };
  /** Strap, buckle, keeper, and an end that hangs. */
  const belt = (wide: number, y = waist) => {
    const line = (a: number) => y + 0.005 * Math.sin(a + 0.6) - 0.004 * Math.cos(a), at = 0.1;
    bench.band("hide", line, wide, 0.006, 0.0035, (c, _p, u, v) => c.setRGB(0.25 * bump(u, 0.02, 0.03), 0.5 * bump(v, 0.15, 0.08) + 0.3 * bump(v, 0.85, 0.08), 0), { ...HIDE, around: 50, rows: 4, fx: (o, _p, u, v) => sew(o, u * 1.1, (Math.abs(v - 0.5) - 0.3) * wide) });
    const f = coat.frame(at, line(at), 0.0115), put = (g: Parameters<typeof bench.add>[1], p: P3, r: P3) => bench.add("brass", g, dust(), coat.bind, { mat: "brass", at: f.clone().multiply(mat(p, r)) });
    put(ring(wide * 0.82, 0.0031, 4, 5, undefined, 1, 1.06), [0, 0, 0.001], [Math.PI / 2, Math.PI / 4, 0]); put(lock([[-wide * 0.55, 0, 0.002], [wide * 0.62, 0, 0.004]], (t) => 0.0026 - 0.001 * t, { sides: 5, steps: 2 }), [0, 0, 0], [0, 0, 0]);
    bench.patch("hide", at - 0.3, line(at - 0.3), 0.012, wide * 1.12, 0.0135, { ...HIDE, nu: 4, nv: 5 });
    // The end is long, goes behind the strap once, and hangs with its own weight.
    bench.patch("hide", at - 0.47, y - 0.075 * k, wide * 0.82, 0.19 * k, 0.0125, { ...HIDE, tilt: -0.05, nu: 5, nv: 9, cut: (x, q) => [x * (q < -0.7 ? 1 - 0.75 * ((-0.7 - q) / 0.3) : 1), q], fx: (o, p) => sew(o, p.y, 9) });
  };
  const buttons = (part: Part, ys: number[], r: number, opt?: AddOptions, x = 0.018) => { for (const y of ys) bench.button(part, front(y) + coat.turnOf(x, y), y, r, LAP + 0.0035, opt); };
  const vestButtons = (from: number, to: number, n: number, part: Part, r: number, lift: number) => { for (let i = 0; i < n; i++) bench.button(part, 0, lerp(from, to, n > 1 ? i / (n - 1) : 0), r, lift); };
  const shirt = () => bench.front("linen", up(0.955), up(coat.low ? 0.72 : 0.6), under + (coat.low ? -0.001 : 0.0015), () => 0, undefined, coat.low ? 0.5 : 0.8, 8);
  /** The plain notched collar of a working coat. */
  const notch = (q: number) => (q < 0.5 ? 0.088 * Math.pow(smooth(0, 0.43, q), 0.8) : 0.064) * k * (q < 0.505 ? 1 - 0.6 * bump(q, 0.5, 0.032) : 1);

  if (id === "starter") {
    // A good tweed travelling coat over a wool waistcoat: one careful patch, pockets that have carried things.
    shirt(); if (!wrapped) neckcloth(0.02, 0.085 * k);
    // A yoke across the shoulder blades, where the weight of the coat hangs.
    const yoke = (a: number) => up(0.775) - 0.014 * Math.cos(2 * (a - Math.PI)) + 0.01 * smooth(0.2, 0, Math.abs(a - Math.PI));
    bench.add("main", grid(s(40, 14), 4, (u, v, o) => { const a = Math.PI + (u - 0.5) * 2.1, j = Math.round(v * 4); coat.at(a, lerp(coat.top, yoke(a), Math.min(1, j / 3)), j === 4 || u === 0 || u === 1 ? -0.001 : 0.0042, o); }), (c, _p, _u, v) => c.setRGB(0.3 * smooth(0.9, 1, v), 0.1 + 0.3 * bump(v, 0.7, 0.15), 0), coat.bind, { mat: "cloth", fx: (o, p, u) => { sew(o, u * 0.5, p.y - yoke(Math.PI + (u - 0.5) * 2.1) - 0.008); o.w = WEAVE.tweed; } });
    bench.front("vest", up(0.9), waist, vest, (q) => 0.062 * k * (1 - q), (o, p) => sew(o, p.y, Math.abs(p.x + 0.014) < 0.05 ? p.x + 0.014 : 9), 0.62);
    vestButtons(up(0.785), up(0.56), 4, "horn", 0.0062, vest + 0.0027);
    bench.collar(guild ? "trim" : "main", { stand: wrapped ? 0.012 : 0.023, fall: notch, thick: 0.0065, bend: [0.455, 0.56] });
    bench.cuff("trim", 0.066 * k, 0.0055, (o, x, y) => sew(o, x, 0.054 * k - y));
    buttons("brass", [closeY - 0.004, lerp(closeY, waist, 0.55), waist - 0.085 * k], 0.0105);
    for (const e of coat.low ? [] : [1, -1]) {
      bench.button("brass", Math.PI - e * 0.27, waist + 0.012, 0.0095, 0.003);
      bench.patch("main", e * 1.0, coat.hipY + 0.012, 0.135 * k, 0.056 * k, 0.0085, { tilt: e * 0.1, paint: (c, _p, _u, v) => c.setRGB(0.5 * smooth(0.12, 0, v), 0.35 * smooth(0.6, 0.95, v), 0), fx: (o, _p, u, v) => { sew(o, u * 0.135, Math.min(0.9 - v, 0.46 - Math.abs(u - 0.5)) * 0.05); o.w = WEAVE.tweed; } });
      bench.button("horn", e * 1.0, coat.hipY - 0.002, 0.0075, 0.01);
    }
    if (!guild) {
      belt(0.033);
      const a = -0.86, pouch = coat.frame(a, waist - 0.066 * k, 0.027);
      bench.add("hide", blob(0.042, 0.047, 0.022, s(14, 8), s(9, 6), (p) => { p.x = Math.sign(p.x) * Math.pow(Math.abs(p.x), 0.72) * (1 - 0.12 * p.y); p.y = Math.sign(p.y) * Math.pow(Math.abs(p.y), 0.78); }), (c, p) => c.setRGB(0.5 * smooth(0, -0.04, p.y), 0.4, 0), coat.bind, { ...HIDE, at: pouch });
      bench.add("hide", grid(s(10, 6), s(8, 5), (u, v, o) => { const x = (u - 0.5) * 2, t = v * 1.75; o.set(x * 0.043 * (1 - 0.2 * Math.max(0, v - 0.55)), 0.044 - 0.053 * Math.max(0, t - 0.4) * (1 - 0.18 * x * x) + 0.004 * Math.sin(Math.min(1, t) * Math.PI), -0.018 + 0.0425 * Math.sin(Math.min(1, t / 0.75) * Math.PI * 0.5) - 0.006 * x * x); }), dust(0.35), coat.bind, { ...HIDE, at: pouch, fx: (o, _p, u, v) => sew(o, u * 0.09, (v - 0.88) * 0.08) });
      bench.add("brass", blob(0.006, 0.006, 0.004, 7, 4), dust(), coat.bind, { mat: "brass", at: pouch.clone().multiply(mat([0, -0.008, 0.026])) });
    }
    // Mended by lamplight, in the nearest brown that was to hand.
    const side = (u: number, v: number) => Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5)) * 2;
    bench.patch("patch", 0.9, b.kneeY + 0.03, 0.07, 0.066, 0.007, { tilt: 0.16, nu: 8, nv: 8, fx: (o, _p, u, v) => sew(o, (Math.abs(u - 0.5) > Math.abs(v - 0.5) ? v : u) * 0.07, (side(u, v) - 0.78) * 0.035) });
  } else if (id === "plum") {
    // Boiled wool and sheepskin for the worst of the winter: horn toggles on rope, storm shoulders, a hood asleep on the back.
    if (!wrapped) neckcloth(0.022, 0);
    // A second thickness over the shoulders, where rain lands.
    bench.add("main", grid(s(52, 20), s(9, 5) + 1, (u, v, o) => { const n = s(9, 5) + 1, j = Math.round(v * n), q = Math.min(1, j / (n - 1)), a = lerp(front(closeY), Math.PI * 2 - front(closeY), u), low = up(0.735) + 0.018 * Math.cos(a * 2) - 0.012 * bump(Math.cos(a), -1, 0.3); coat.at(a, lerp(coat.top, low, Math.pow(q, 1.1)), (j === n ? -0.001 : 0.0055) + (u < 0.5 ? coat.lap(a, closeY) : 0), o); }), (c, _p, _u, v) => c.setRGB(0.25 * smooth(0.92, 1, v), 0.3 + 0.35 * bump(v, 0.3, 0.2), 0), coat.bind, { mat: "cloth", fx: (o, _p, u, v) => { sew(o, u * 1.2, (0.86 - v) * 0.19); o.w = WEAVE.felt + 0.2; } });
    bench.collar("fleece", { stand: wrapped ? 0.014 : 0.028, fall: (q) => (0.058 + 0.026 * smooth(0.1, 0.6, q)) * k, thick: 0.021, lean: 0.016, tuft: 0.0014, round: true, meet: 0.01, bend: [0.02, 0.42] }, { mat: "cloth", fx: FLEECE });
    bench.cuff("fleece", 0.06 * k, 0.016, FLEECE, undefined, 0.0016);
    bench.band("fleece", (a) => coat.hemAt(a) + 0.034 * k, 0.074 * k, 0.003, 0.017, (c, p, _u, v) => c.setRGB(0.4 * smooth(0.6, 1, v) + 0.5 * smooth(0.05, -0.4, coat.fold(Math.atan2(p.x, p.z), p.y) / coat.cut.folds), 0.4 * bump(v, 0.3, 0.2), 0.5 * smooth(0.6, 1, v)), { fx: FLEECE, around: 76, rows: 6, open: true, ripple: (u, q) => 0.0016 * Math.sin(u * 290 + q * 50) });
    for (const t of [0.74, 0.58, 0.42, 0.25]) {
      const y = up(t), f = coat.frame(front(y) + coat.turnOf(0.045, y), y, LAP + 0.006, 0.05);
      for (const e of [1, -1]) {
        bench.add("patch", lock([[e * 0.056, 0, -0.003], [e * 0.04, 0.0065, 0.001], [e * 0.008, 0.005, 0.0045], [e * 0.008, -0.005, 0.0045], [e * 0.04, -0.0065, 0.001], [e * 0.056, 0, -0.003]], () => 0.0026, { sides: 4, steps: s(12, 8) }), dust(0, 0.5), coat.bind, { mat: "cloth", at: f });
        bench.add("hide", grid(4, 4, (u, v, o) => { const x = (u - 0.5) * 2, q = (0.5 - v) * 2, edge = Math.max(Math.abs(x), Math.abs(q)) > 0.9; o.set(e * 0.06 + x * 0.0135 * (1 - 0.35 * Math.max(0, e * x)), q * 0.0165 * (1 - 0.3 * Math.max(0, e * x)), edge ? -0.007 : 0); }), dust(0.1, 0.3), coat.bind, { ...HIDE, at: f });
      }
      bench.add("horn", lock([[0.002, 0.029, 0.0065], [0, 0, 0.011], [-0.003, -0.029, 0.0065]], (q) => 0.0076 * (0.6 + 0.5 * Math.sin(q * Math.PI)), { sides: s(8, 5), steps: s(8, 5) }), (c, p) => c.setRGB(0.75 * smooth(0.01, 0.03, Math.abs(p.y)) + 0.15 * Math.sin(p.y * 300), 0.2, 0), coat.bind, { mat: "glaze", at: f });
    }
    for (const e of [1, -1]) {
      const a = e * 0.98, y = coat.hipY - 0.035 * k;
      bench.patch("main", a, y, 0.15 * k, 0.165 * k, 0.0075, { tilt: e * 0.04, cut: (x, q) => [x * (q < -0.6 ? 1 - 0.12 * ((-0.6 - q) / 0.4) ** 2 : 1), q], paint: dust(0.05, 0.3), fx: (o, _p, u, v) => { sew(o, u * 0.15, (0.45 - Math.max(Math.abs(u - 0.5), v - 0.5)) * 0.16); o.w = WEAVE.felt + 0.3; } });
      bench.patch("main", a, y + 0.076 * k, 0.16 * k, 0.052 * k, 0.0135, { tilt: e * 0.04, nv: 5, paint: (c, _p, _u, v) => c.setRGB(0.12 + 0.3 * smooth(0.15, 0, v), 0.5 * smooth(0.7, 0.95, v), 0), fx: (o, _p, u, v) => { sew(o, u * 0.16, (0.84 - v) * 0.052); o.w = WEAVE.felt; } });
      bench.button("horn", a, y + 0.066 * k, 0.0085, 0.0155, { mat: "glaze" });
    }
    // The hood: a slack mouth round the collar, and a weight of cloth folded below it.
    const hood = (u: number, v: number): [number, number, number] => { const x = (u - 0.5) * 2, fall = lerp(0.965, 0.63, v) - 0.05 * x * x * v; return [Math.PI + x * lerp(1.15, 0.5, Math.pow(v, 1.3)), up(fall), 0.012 + (0.05 * Math.sin(Math.pow(v, 0.8) * Math.PI) + 0.012 * Math.sin(v * 15 + x * x * 4)) * (1 - x * x) + 0.016 * (1 - v)]; };
    bench.add("main", grid(s(20, 10), s(18, 9), (u, v, o) => { const [a, y, l] = hood(u, v); coat.at(a, y, v > 0.99 ? 0 : l, o); }), (c, _p, u, v) => c.setRGB(0.45 * (0.5 - 0.5 * Math.sin(v * 15 + 4 * (u * 2 - 1) ** 2)) + 0.4 * smooth(0.35, 0.5, Math.abs(u - 0.5)), 0.5 * bump(v, 0.45, 0.2), 0), coat.bind, { mat: "cloth", fx: (o, _p, u, v) => { sew(o, v * 0.25, (u - 0.5) * 0.3); o.w = WEAVE.felt + 0.5; } });
  } else if (id === "tide") {
    // Ink silk cut full and crossed over, silver thread at every edge, one river pearl.
    shirt();
    bench.front("under", up(0.935), waist, vest, (q) => 0.13 * k * (1 - q), (o, p) => { sew(o, p.y, 9); o.w = WEAVE.brocade; }, 0.62);
    const silver = (across: number): AddOptions => ({ mat: "cloth", fx: work(WEAVE.silverwork, across) });
    bench.collar("trim", { stand: wrapped ? 0.016 : 0.036, fall: (q) => (0.034 + 0.016 * smooth(0.3, 0.7, q)) * k, thick: 0.004, lean: 0.01 }, { mat: "cloth", fx: (o, _p, u, v) => { o.x = u * 1.3; o.y = (v - 0.66) * 0.085; o.w = WEAVE.silverwork; } });
    bench.facing("trim", waist - 0.05, 0, 0.042 * k, 0.004, { fx: (o, p, u) => { o.x = p.y; o.y = (u - 0.5) * 0.05; o.w = WEAVE.silverwork; } });
    const edge = (a: number) => up(0.5) + 0.02 * Math.cos(a * 2) - 0.035 * smooth(0.2, 1, -Math.cos(a)) + 0.045 * smooth(0.3, 1, Math.cos(a));
    bench.cape("main", edge, 0.004, 0.5, { mat: "cloth", fx: (o) => { o.y = 9; o.w = WEAVE.felt + 0.1; } }, { part: "trim", wide: 0.86, weave: WEAVE.silverwork, opt: silver(0.05) });
    bench.cuff("trim", 0.05 * k, 0.0035, (o, x, y) => { o.x = x * 1.4; o.y = y - 0.025 * k; o.w = WEAVE.silverwork; });
    bench.band("trim", (a) => coat.hemAt(a) + 0.03 * k, 0.05 * k, 0.001, 0.003, (c, p) => c.setRGB(0.6 * smooth(0.05, -0.4, coat.fold(Math.atan2(p.x, p.z), p.y) / coat.cut.folds), 0.1, 0.35), { ...silver(0.055), around: 76, rows: 2, open: true });
    // A broad sash, pleated by being tied, and the cord that holds it.
    const line = (a: number) => waist + 0.004 + 0.006 * Math.sin(a);
    const pleat = (u: number, q: number) => Math.sin(q * 17 + Math.sin(u * 13) * 1.1 + u * 9);
    bench.band("under", line, 0.092 * k, 0.009, 0.006, (c, _p, u, v) => c.setRGB(0.4 - 0.4 * pleat(u, v), 0.25, 0), { around: 56, rows: 13, ripple: (u, q) => 0.0032 * pleat(u, q), fx: (o) => { o.y = 9; o.w = WEAVE.felt + 0.75; } });
    bench.band("silver", line, 0.0085, 0.0175, 0.004, (c, _p, u) => c.setRGB(0.35 * Math.abs(Math.sin(u * 300)), 0.2, 0), { mat: "iron", around: 50, rows: 2 });
    const knot = -0.34;
    bench.add("silver", blob(0.011, 0.0095, 0.008, 9, 5), dust(0.1), coat.bind, { mat: "iron", at: coat.frame(knot, line(knot), 0.023) });
    for (const [da, long] of [[-0.06, 0.25], [0.07, 0.31]]) {
      const y = line(knot), at = (q: number, l: number) => bench.on(knot + da * Math.sqrt(q), y - long * k * q, l);
      bench.add("silver", lock([at(0, 0.022), at(0.35, 0.024), at(0.75, 0.022), at(1, 0.02)], () => 0.0032, { sides: 5, steps: s(9, 5) }), dust(0.15), coat.bind, { mat: "iron" });
      bench.add("silver", lock([at(0.97, 0.02), at(1.05, 0.021), at(1.3, 0.02)], (t) => 0.0045 + 0.006 * smooth(0, 0.3, t), { sides: s(9, 6), steps: 5, groove: [5, 0.16], end: false }), (c, _p, _u, v) => c.setRGB(0.6 * bump(v, 0.28, 0.06), 0.1, 0), coat.bind, { mat: "fur", strands: 30 });
    }
    // The clasp joins the cape across the breastbone.
    const y = up(0.83), c0 = coat.frame(0, y, 0.03);
    bench.add("silver", ring(0.0165, 0.0032, s(18, 11), 5, (a) => ({ r: 1 + 0.08 * Math.cos(a * 6) })), dust(), coat.bind, { mat: "iron", at: c0.clone().multiply(mat([0, 0, 0], [Math.PI / 2, 0, 0])) });
    bench.add("pearl", blob(0.0125, 0.0125, 0.0105, s(12, 7), s(8, 5)), dust(), coat.bind, { mat: "glaze", at: c0 });
    bench.add("silver", lock([[-0.056, 0.004, -0.004], [-0.025, -0.001, 0], [0.025, -0.001, 0], [0.056, 0.004, -0.004]], (t) => 0.0022 + 0.0062 * Math.pow(Math.sin(t * Math.PI), 3) + 0.0022 * (bump(t, 0.04, 0.05) + bump(t, 0.96, 0.05)), { sides: s(8, 5), steps: s(16, 9), flat: 0.5, face: [0, 0, 1] }), (c, _p, _u, v) => c.setRGB(0.5 * bump(Math.abs(v - 0.5), 0.2, 0.03), 0.2, 0), coat.bind, { mat: "iron", at: c0.clone().multiply(mat([0, 0, -0.003])) });
  } else {
    // Umber broadcloth with metal still moving in the weave, worn open over oxblood brocade; every edge is couched in gold.
    shirt(); if (!wrapped) neckcloth(0.03, 0.09 * k);
    const gold = (across: number): AddOptions => ({ mat: "cloth", fx: work(WEAVE.goldwork, across) }), low = b.kneeY + 0.02;
    bench.front("vest", up(0.895), low, vest, (q) => 0.085 * k * (1 - q), (o, p) => { sew(o, p.y, 9); o.w = WEAVE.brocade; }, 0.72, 24);
    vestButtons(up(0.75), low + 0.12, coat.low ? 3 : 11, "gold", 0.0066, vest + 0.0025);
    bench.add("trim", grid(s(18, 7), 2, (u, v, o) => { const a = lerp(-0.72, 0.72, u); coat.at(a, low + 0.032 * (1 - v), vest + 0.0025, o); }), dust(0.1), coat.bind, gold(0.036));
    bench.collar("trim", { stand: wrapped ? 0.02 : 0.052, fall: (q) => lerp(0.052, 0.022, smooth(0.42, 0.62, q)) * k, thick: 0.0055, lean: 0.02 }, { mat: "cloth", fx: (o, _p, u, v) => { o.x = u * 1.3; o.y = (v - 0.62) * 0.085; o.w = WEAVE.goldwork; } });
    bench.facing("trim", closeY, 0, 0.056 * k, 0.0045, { fx: (o, p, u) => { o.x = p.y; o.y = (u - 0.5) * 0.066; o.w = WEAVE.goldwork; } });
    bench.band("trim", (a) => coat.hemAt(a) + 0.04 * k, 0.07 * k, 0.001, 0.0035, (c, p) => c.setRGB(0.6 * smooth(0.05, -0.4, coat.fold(Math.atan2(p.x, p.z), p.y) / coat.cut.folds), 0.1, 0.25), { ...gold(0.078), around: 76, rows: 3, open: true });
    // Stiffened shoulder pieces, and cuffs deep enough to hide a letter.
    bench.cape("main", (a) => up(0.79) - 0.035 * Math.pow(Math.abs(Math.sin(a)), 2) - 0.02 * bump(Math.cos(a), -1, 0.12), 0.002, 0.95, { mat: "cloth", fx: (o) => { o.y = 9; o.w = WEAVE.felt + 0.05; } }, { part: "trim", wide: 0.72, weave: WEAVE.goldwork, opt: gold(0.06) });
    bench.cuff("trim", 0.1 * k, 0.006, (o, x, y) => { o.x = x * 1.4; o.y = y - 0.05 * k; o.w = WEAVE.goldwork; });
    belt(0.042);
    // One great clasp holds the coat across the chest: a beaten lozenge round a garnet.
    const f = coat.frame(0, closeY + 0.004, 0.019), kite = (r: number, high: number) => grid(8, 3, (u, v, o) => { const q = -u * Math.PI * 2, k2 = [0, 0.72, 0.94, 1][Math.round(v * 3)] * r / (Math.abs(Math.sin(q)) * 1.1 + Math.abs(Math.cos(q)) * 0.82); o.set(Math.sin(q) * k2, Math.cos(q) * k2, [high, high, high * 0.7, -0.004][Math.round(v * 3)]); }, true);
    bench.add("gold", kite(0.036, 0.003), (c, _p, _u, v) => c.setRGB(0.35 * bump(v, 0.66, 0.15), 0.2, 0), coat.bind, { mat: "brass", at: f }); bench.add("gold", kite(0.022, 0.0065), dust(), coat.bind, { mat: "brass", at: f });
    bench.add("stone", blob(0.0095, 0.0115, 0.0065, s(11, 7), 5), dust(), coat.bind, { mat: "glaze", fx: [0, 9, 0.25, 0], at: f.clone().multiply(mat([0, 0, 0.0065])) });
    for (const e of [1, -1]) bench.add("gold", blob(0.0038, 0.0038, 0.003, 6, 4), dust(), coat.bind, { mat: "brass", at: f.clone().multiply(mat([e * 0.0245, 0, 0.003])) });
  }
}

const coats = new Map<string, { coat: Coat; sewn: Sewn }>();
function tailored(b: Body, build: string, id: RobeId, s: Seg, guild: boolean, wrapped: boolean) {
  return keep(coats, `${build} ${id} ${s(100)} ${guild} ${wrapped}`, 12, () => { const coat = new Coat(b, CUTS[id], s), bench = new Bench(coat); make(id, coat, bench, guild, wrapped); return { coat, sewn: bench.sewn() }; });
}

type Dyes = Record<Part, Color>;
function dyes(look: Look, o: Outfit): Dyes {
  const id = robeId(o), c = (x: string) => new Color(x), coat = dye(ROBE_COLORS[look.robe], "wool"), g = o.guild ? GUILD_COLORS[o.guild] : undefined;
  const all: Dyes = { main: coat, trim: mix(coat, "#15110e", 0.35), lining: mix(coat, "#1b1411", 0.5), vest: c(["#4a4136", "#4b3226", "#3c4038", "#2e3436", "#54452f", "#4a3026"][look.robe]), linen: c(STUFF.linen), throat: c(["#7c6f58", "#5f2f29", "#8a8069", "#3f4b4c", "#8a8069", "#6e5a35"][look.robe]), hide: c(STUFF.saddle), brass: c(STUFF.brass), gold: c(STUFF.gold), silver: c("#85898a"), horn: c(STUFF.horn), fleece: c("#a39579"), patch: mix(coat, "#54432f", 0.5), stone: c("#4a1210"), pearl: c("#b5b2a6"), under: c("#3f5459") };
  if (id === "plum") Object.assign(all, { main: c("#563553"), lining: c("#241a1c"), throat: c("#6d6250"), patch: c("#7a6a50"), hide: c("#4b3122") });
  else if (id === "tide") Object.assign(all, { main: c("#1d4450"), trim: c("#14303b"), lining: c("#0b161c"), hide: c("#20282b") });
  else if (id === "aurum") Object.assign(all, { main: c("#3a281d"), trim: c("#291b13"), lining: c("#4a1b18"), vest: c("#5e1f1d"), throat: c("#a89a7c"), hide: c("#2c1d14"), brass: c(STUFF.gold) });
  if (g) Object.assign(all, { trim: mix(dye(g[0], "herald"), all.main, id === "starter" ? 0.1 : 0.55), lining: mix(dye(g[1], "herald"), "#14100e", 0.6) });
  return all;
}
/** Cloth wears pale and gathers mud; metal and hide only darken. */
const SOFT = new Set<Part>(["main", "trim", "lining", "vest", "linen", "fleece", "patch", "throat", "under"]);

export function buildRobe(k: Kit, b: Body, look: Look & Folk, o: Outfit): void {
  const id = robeId(o), { coat, sewn } = tailored(b, BODIES[look.body], id, k.s, !!o.guild, !!o.scarf), col = dyes(look, o), t = new Color(), mud = new Color("#1d1712");
  // Enchanted cloth moves, so whatever is sewn flat to it is made of it too.
  const cloth = new Set<Part>(id === "tide" || id === "aurum" ? ["main", "trim"] : []);
  for (const part of PARTS) {
    const clay = sewn[part]; if (!clay) continue;
    const base = col[part], soft = SOFT.has(part), high = mix(base, soft ? "#b3a68d" : "#a08a68", soft ? 0.16 : 0.3);
    (cloth.has(part) ? k.cloth : k.matte).stamp(clay, (c) => { t.copy(base).lerp(high, c.g).multiplyScalar(1 - 0.72 * c.r).lerp(mud, c.b); c.copy(t); });
  }
  if (o.guild && GUILD_COLORS[o.guild]) buildGuild(k, coat, o.guild, 0.022);
  if (look.trade) buildApron(k, coat, look.trade);
}
