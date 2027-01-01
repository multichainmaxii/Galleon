/** What a guild gives its people: a woven baldric over the left shoulder, and an old struck medal with the guild's animal in relief. */
import { Vector3, type BufferGeometry } from "three";
import { GUILD_COLORS } from "@/lib/items";
import { dye, STUFF } from "./dye";
import { bump, clamp, grid, blob, lerp, lock, mat, mix, ring, smooth, type Bind, type Kit, type P3, type Paint } from "./sculpt";
import type { Coat } from "./tailor";

/** Height of the baldric round the body: over the left shoulder, down across the chest to the right hip. */
function slung(coat: Coat, a: number) {
  const { b, waist } = coat, high = lerp(b.forkY, b.neckY, 0.925), low = waist - 0.035;
  return lerp(low, high, Math.pow(0.5 + 0.5 * Math.sin(a + 0.1 * Math.cos(a)), 0.82));
}
export function buildGuild({ matte, s }: Kit, coat: Coat, id: string, lift: number): void {
  const [one, two] = GUILD_COLORS[id].map((c) => dye(c, "herald")), WIDE = 0.066, v3 = new Vector3(), deep = mix(one, "#0c0a09", 0.5);
  // Three woven stripes with turned edges. It rides up over the lapels and sinks a little between folds.
  const across = (a: number) => WIDE * (1 - 0.3 * bump(a, 1.45, 0.5)), rows = s(7, 3) + 2;
  matte.add(grid(s(64, 20), rows, (u, v, o) => {
    const a = u * Math.PI * 2, j = Math.round(v * rows), q = clamp((j - 1) / (rows - 2)), under = j === 0 || j === rows, front = smooth(-0.1, 0.3, Math.cos(a));
    coat.at(a, slung(coat, a) + (0.5 - q) * across(a), under ? 0.001 : lift * (0.78 + 0.22 * front) + 0.0035 * Math.sqrt(Math.sin(clamp(q, 0.03, 0.97) * Math.PI)) + 0.0016 * Math.sin(a * 9 + q * 4), o);
  }, true), (c, _p, u, v) => { const q = Math.abs(v - 0.5); c.copy(q < 0.17 ? two : one).lerp(deep, 0.7 * smooth(0.4, 0.5, q) + 0.25 * bump(q, 0.18, 0.03) + 0.1 * Math.sin(u * 60)); }, coat.bind, { mat: "cloth", fx: (o, _p, u, v) => { o.x = u * 1.4; o.y = (Math.abs(v - 0.5) - 0.36) * WIDE; } });
  // Gathered through a brass ring at the hip; two ends hang.
  const hip = -1.3, y = slung(coat, hip), on = (a: number, h: number, l: number): P3 => { coat.at(a, h, l, v3); return [v3.x, v3.y, v3.z]; }, face: P3 = [Math.sin(hip), 0, Math.cos(hip)];
  for (const [da, long] of [[-0.12, 0.17], [0.12, 0.235]]) matte.add(lock([on(hip, y - 0.005, 0.02), on(hip + da * 0.5, y - long * 0.45, 0.024), on(hip + da, y - long, 0.018)], (t) => 0.014 + 0.014 * smooth(0, 0.5, t), { sides: s(9, 6), steps: s(9, 5), flat: 0.16, face, end: false }), (c, _p, _u, v) => c.copy(v > 0.84 ? two : one).lerp(deep, 0.5 * smooth(0.25, 0, v)), coat.bind, { mat: "cloth" });
  matte.add(ring(0.024, 0.0042, s(18, 10), 5), STUFF.brass, coat.bind, { at: coat.frame(hip, y, 0.022, 0.5).multiply(mat([0, 0, 0], [Math.PI / 2, 0, 0])), mat: "brass" });
  badge({ matte, s }, id, coat.frame(0.2, slung(coat, 0.2), lift + 0.006), coat.bind, 0.28);
}

/** The medal, drawn 0.25 m across and worn at `size` of that. */
export function badge({ matte, s }: Pick<Kit, "matte" | "s">, id: string, at: ReturnType<typeof mat>, bind: Bind, size: number) {
  const [dye1, dye2] = GUILD_COLORS[id].map((c) => dye(c, "herald")), one = mix(mix(dye1, STUFF.gold, 0.84), "#1d130b", 0.3), two = mix(dye2, "#14110e", 0.35), pale = mix(mix("#a59a82", STUFF.gold, 0.45), "#1d130b", 0.25);
  /** Raised work is worn metal; the ground behind it is enamel. */
  const put = (g: BufferGeometry, c: Paint, p: P3 = [0, 0, 0], r: P3 = [0, 0, 0], ground = false) => matte.add(g, c, bind, { mat: ground ? "glaze" : "brass", at: at.clone().multiply(mat([0, 0, 0], [0, 0, 0], size)).multiply(mat(p, r)) });
  const R = 0.108, eye = (x: number, y: number, z: number, r = 0.011) => put(blob(r * 0.62, r * 0.5, r * 0.5, 5, 4), "#2a1b0e", [x, y, z - r * 0.25]);
  put(ring(R, 0.017, s(28, 12), 5, (a) => ({ r: 1 + 0.025 * Math.cos(a * 8) })), STUFF.brass, [0, 0, 0.004], [Math.PI / 2, 0, 0]);
  put(grid(s(16, 9), 1, (u, v, o) => { const a = -u * Math.PI * 2; o.set(Math.sin(a) * v * R, Math.cos(a) * v * R, 0.016 - 0.008 * v); }, true), id === "guild-moonhare" ? mix(dye1, "#1c2030", 0.6) : two, [0, 0, 0], [0, 0, 0], true);
  // From across the lane it is a bright disc and no more.
  if (s(100) < 50) return;
  if (id === "guild-cinderfox") {
    // Wide-cheeked fox with ears like two candle flames.
    put(blob(0.068, 0.05, 0.034, s(12, 7), 6, (p) => { p.x *= 1 + 0.25 * smooth(-0.4, 0.3, p.y) - 0.45 * smooth(-0.1, -1, p.y); }), one, [0, -0.012, 0.022]);
    for (const e of [1, -1]) {
      put(lock([[e * 0.036, 0.012, 0.026], [e * 0.06, 0.05, 0.026], [e * 0.052, 0.084, 0.026], [e * 0.066, 0.104, 0.026]], (t) => 0.027 * (1 - 0.8 * t), { sides: 5, steps: 5 }), (c, _p, _u, v) => c.set(one).multiplyScalar(1 + 0.3 * smooth(0.45, 0.9, v)));
      put(blob(0.034, 0.02, 0.016, 6, 4), pale, [e * 0.036, -0.026, 0.043], [0, 0, e * 0.4]);
      eye(e * 0.03, 0.004, 0.056);
    }
    put(blob(0.012, 0.01, 0.01, 5, 4), "#2a1b0e", [0, -0.044, 0.055]);
  } else if (id === "guild-mossbear") {
    for (const e of [1, -1]) { put(blob(0.028, 0.028, 0.018, 7, 5), one, [e * 0.056, 0.05, 0.02]); eye(e * 0.029, 0.012, 0.056); }
    put(blob(0.076, 0.066, 0.036, s(12, 7), 6), one, [0, -0.004, 0.02]);
    put(blob(0.034, 0.026, 0.018, 7, 5), pale, [0, -0.024, 0.05]);
    put(blob(0.015, 0.011, 0.01, 5, 4), "#2a1b0e", [0, -0.013, 0.067]);
    // Moss tuft and a sprout on top.
    for (let i = -1; i < 2; i++) put(blob(0.021, 0.021, 0.016, 5, 4), one, [i * 0.024, 0.058 - Math.abs(i) * 0.006, 0.034]);
    put(lock([[0, 0.06, 0.04], [0.004, 0.086, 0.042], [0.03, 0.104, 0.042]], (t) => 0.007 + 0.016 * Math.sin(t * Math.PI) * t, { sides: 5, steps: 4 }), one);
  } else if (id === "guild-moonhare") {
    // The hare is curled inside its own crescent.
    put(lock([-2.5, -1.7, -0.9, -0.1, 0.7].map((a): P3 => [Math.cos(a) * 0.076, Math.sin(a) * 0.076 + 0.004, 0.018]), (t) => 0.004 + 0.022 * Math.sin(t * Math.PI), { sides: 5, steps: 9 }), STUFF.gold);
    put(blob(0.05, 0.045, 0.032, s(11, 7), 6), pale, [0, -0.014, 0.024]);
    put(lock([[0.018, 0.016, 0.026], [0.028, 0.06, 0.026], [0.026, 0.108, 0.026]], (t) => 0.013 + 0.012 * Math.sin(t * Math.PI), { sides: 5, steps: 5 }), pale);
    put(lock([[-0.018, 0.016, 0.026], [-0.032, 0.06, 0.028], [-0.06, 0.078, 0.032], [-0.082, 0.062, 0.034]], (t) => 0.013 + 0.012 * Math.sin(t * Math.PI), { sides: 5, steps: 6 }), pale);
    for (const e of [1, -1]) eye(e * 0.021, -0.008, 0.053);
    put(blob(0.008, 0.006, 0.006, 5, 4), "#2a1b0e", [0, -0.022, 0.056]);
  } else {
    // Fat whale, tail up, blowing a bolt.
    put(blob(0.074, 0.05, 0.034, s(12, 7), 6, (p) => { p.y *= 1 + 0.22 * p.x; }), one, [0.008, -0.024, 0.02]);
    put(blob(0.055, 0.024, 0.024, 7, 4), pale, [0.018, -0.046, 0.031]);
    put(lock([[-0.05, -0.024, 0.022], [-0.082, 0.0, 0.022], [-0.084, 0.034, 0.024]], (t) => 0.027 * (1 - 0.6 * t), { sides: 5, steps: 4 }), one);
    for (const e of [1, -1]) put(blob(0.024, 0.0115, 0.012, 5, 4), one, [-0.084 + e * 0.016, 0.044, 0.026], [0, 0, e * 0.55]);
    eye(0.05, -0.014, 0.047, 0.012);
    put(lock([[0.018, 0.028, 0.024], [0.04, 0.052, 0.026], [0.016, 0.056, 0.026], [0.042, 0.098, 0.026]], (t) => 0.0105 * (1.1 - 0.5 * t), { sides: 4, steps: 8 }), STUFF.gold);
  }
}
