/** Robes, sleeves, hands and boots. */
import { BufferGeometry, Color, Vector3, type Matrix4 } from "three";
import { GUILD_COLORS } from "@/lib/items";
import { ROBE_COLORS, type Look, type Outfit } from "@/lib/look";
import { dye, STUFF } from "./dye";
import { flushOf, skinOf } from "./face";
import { B, foldAt, robeAt, robeBind, robeFrame, type Body } from "./rig";
import { blob, bump, clamp, grid, lerp, lit, lock, mat, mix, pad, ring, smooth, type AddOptions, type Batch, type Bind, type Fx, type Kit, type P3, type Paint, type PaintFn } from "./sculpt";

export type RobeId = "starter" | "plum" | "tide" | "aurum";
export const robeId = (o: Outfit): RobeId => (o.robe === "robe-plum" ? "plum" : o.robe === "robe-tidesilk" ? "tide" : o.robe === "robe-aurum" ? "aurum" : "starter");
type Colours = { main: Color; trim: Color; trim2: Color; lining: Color };
const WOOL: AddOptions = { mat: "cloth" }, HIDE: AddOptions = { mat: "leather" }, BRASS: AddOptions = { mat: "brass" };
/** A line of stitches along u at v = at, on a sheet `long` by `deep` metres. */
const stitch = (long: number, deep: number, at: number): Fx => (o, _p, u, v) => { o.x = u * long; o.y = (v - at) * deep; };

export function robeColours(look: Look, o: Outfit): Colours {
  const id = robeId(o), g = o.guild ? GUILD_COLORS[o.guild] : undefined, starter = dye(ROBE_COLORS[look.robe], "wool");
  const c: Colours = id === "plum" ? { main: dye("#7d2f93", "wool"), trim: new Color("#9b8d73"), trim2: new Color(STUFF.horn), lining: new Color("#1d1418") }
    : id === "tide" ? { main: new Color("#1d3a44"), trim: new Color("#6f8685"), trim2: new Color("#8d8a7c"), lining: new Color("#0c151a") }
    : id === "aurum" ? { main: new Color("#2b1f18"), trim: new Color(STUFF.gold), trim2: new Color("#54201c"), lining: new Color("#120c08") }
    : { main: starter, trim: mix(starter, STUFF.linen, 0.42), trim2: new Color("#5c4632"), lining: mix(starter, "#0f0c0a", 0.72) };
  return g ? { ...c, trim: dye(g[0], "herald"), trim2: dye(g[1], "herald") } : c;
}

export function buildRobe(k: Kit, b: Body, look: Look, o: Outfit, hands: boolean): void {
  const { matte, s } = k, id = robeId(o), col = robeColours(look, o), { main } = col, v3 = new Vector3(), bind = robeBind(b), tall = b.neckY - b.hemY;
  const magic = id === "tide" || id === "aurum", skin: Batch = magic ? k.cloth : matte, mud = mix(main, "#1a1511", 0.72), high = mix(main, "#b3a68d", 0.1);
  /** Dark in the valleys, rubbed pale on the crests, muddy at the bottom. */
  const paint: PaintFn = (c, p) => {
    const h = (b.neckY - p.y) / tall, k2 = smooth(0.42, 0.8, h), f = foldAt(Math.atan2(p.x, p.z));
    c.copy(main).lerp(high, 0.7 * smooth(0.35, 0, h) + 0.5 * k2 * smooth(0.8, 1, f)).multiplyScalar(1 - 0.6 * k2 * smooth(0.6, 0.05, f)).lerp(mud, 0.88 * smooth(0.74, 1.0, h + 0.045 * Math.sin(p.x * 21 + 2) * Math.sin(p.z * 17) + 0.02 * Math.sin(p.x * 60)));
  };
  const on = (a: number, h: number, lift: number): P3 => { robeAt(b, a, h, lift, v3); return [v3.x, v3.y, v3.z]; };
  const sheet = (into: Batch, c: Paint, h0: number, h1: (a: number) => number, lift: (v: number, a: number) => number, nv: number, nu = 40, opt: AddOptions = WOOL) =>
    into.add(grid(s(nu), nv, (u, v, out) => { const a = u * Math.PI * 2; robeAt(b, a, lerp(h0, h1(a), v), lift(v, a), out); }, true), c, bind, opt);
  const around = (h: number) => { const i = Math.min(4, Math.floor(h * 5)); return Math.PI * 2 * lerp(b.radii[i], b.radii[i + 1], 0.5); };

  sheet(skin, paint, 0, () => 1, () => 0, s(26, 14), 88);
  // The turned-in hem and the dark inside, so the bell never looks hollow.
  matte.add(grid(s(66, 30), 4, (u, v, out) => { const a = u * Math.PI * 2; robeAt(b, a, 1, -0.012 * smooth(0, 0.3, v), out); const t = 1 - 0.7 * smooth(0.2, 1, v); out.set(out.x * t, out.y + (v < 0.3 ? -0.004 * Math.sin((v / 0.3) * Math.PI) : 0.05 * v), out.z * t); }, true), (c, _p, _u, v) => c.copy(col.lining).lerp(mud, smooth(0.3, 0, v)), bind, WOOL);
  // Hem band, worn through to a paler thread at the edge.
  const hem = around(0.95), band = (h0: number, h1: number, c: Color, at: number) => sheet(matte, (o2, p, _u, v) => { o2.copy(c).multiplyScalar(1 - 0.5 * smooth(0.6, 0.05, foldAt(Math.atan2(p.x, p.z)))).lerp(mud, 0.55 + 0.4 * smooth(0.2, 1, v)); }, h0, () => h1, (v) => 0.0015 + 0.009 * Math.pow(Math.max(0, Math.sin(v * Math.PI)), 0.35), s(6, 5), 88, { mat: "cloth", fx: stitch(hem, (h1 - h0) * tall, at) });
  band(0.918, 1.004, id === "aurum" ? new Color("#3a2a1c") : col.trim, 0.2);
  // Front opening: a stitched facing that wanders with the cloth.
  const edge = (h: number) => 0.1 + 0.12 * h + 0.03 * Math.sin(h * 9), facing = id === "plum" ? 0.032 : 0.02;
  matte.add(grid(6, s(26, 14), (u, v, out) => { const h = lerp(0.06, 1, v); robeAt(b, edge(h) + (u - 0.5) * 2 * facing / lerp(b.radii[2], b.radii[4], h), h, 0.0015 + 0.0075 * Math.pow(Math.sin(clamp(u, 0.001, 0.999) * Math.PI), 0.4), out); }), (c, p, u) => { paint(c, p, 0, 0); c.lerp(col.trim, id === "starter" ? 0.7 : 0.8).multiplyScalar(1 - 0.35 * smooth(0.75, 1, u)); }, bind, { mat: "cloth", fx: (o2, _p, u, v) => { o2.x = v * tall; o2.y = (u - 0.22) * facing * 2; } });
  /** How far a cape is held out by the arms beneath it, and how much of it goes with them. */
  const over = Math.max(0.014, b.armX + 0.066 * b.sleeve - b.radii[2] * 0.985), reach = (a: number, h: number) => over * Math.pow(Math.abs(Math.sin(a)), 3) * smooth(0.0, 0.13, h);
  const yoke: Bind = (p, _u, _v, set) => { const w = 0.62 * smooth(b.radii[2] * 0.75, b.armX + 0.05, Math.abs(p.x)) * smooth(b.neckY - 0.04, b.neckY - 0.16, p.y); set(B.chest, 1 - w); set(p.x > 0 ? B.armL : B.armR, w); };
  const hang = (a: number, v: number) => smooth(0.25, 1, v) * (0.0105 * Math.sin(a * 8 + Math.sin(a * 3) * 1.4) + 0.006 * Math.sin(a * 13 + 1) - 0.006);
  /** A layer lying over the shoulders, with its own thickness and a stitched edge. */
  const mantle = (deep: (a: number) => number, lift: number, c: Paint, into: Batch = matte) => {
    into.add(grid(s(66, 32), s(12, 7), (u, v, out) => { const a = u * Math.PI * 2, h = lerp(0.004, deep(a), v); robeAt(b, a, h, lift * smooth(0, 0.15, v) + 0.012 * v + reach(a, h) + hang(a, v), out); }, true), c, yoke, into === matte ? { mat: "cloth", fx: (o2, _p, u, v) => { o2.x = u * around(0.17) * 1.15; o2.y = (v - 0.93) * tall * 0.24; } } : WOOL);
  };
  const lip = (deep: (a: number) => number, lift: number, c: Paint) => matte.add(grid(s(66, 32), 3, (u, v, out) => { const a = u * Math.PI * 2; robeAt(b, a, deep(a) - 0.002 * v, lift + 0.012 - (lift + 0.01) * v + reach(a, deep(a)) * (1 - 0.12 * v) + hang(a, 1), out); }, true), c, yoke, WOOL);
  /** Collar that stands and folds over. */
  const collar = (c: Paint, up: number, wide: number, opt: AddOptions = WOOL) => matte.add(grid(s(40, 22), s(8, 6), (u, v, out) => {
    const a = lerp(0.3, Math.PI * 2 - 0.16, u), t = v * 2, rise = t < 1 ? Math.sin((t * Math.PI) / 2) : Math.cos(((t - 1) * Math.PI) / 2 * 1.35), r = b.radii[0] * 1.02 + 0.012 + (t < 1 ? 0.012 * t : 0.012 + wide * Math.sin(((t - 1) * Math.PI) / 2)), dip = (0.62 + 0.38 * smooth(0.95, 0.1, Math.cos(a))) * (0.45 + 0.55 * smooth(0, 0.07, u) * smooth(1, 0.93, u));
    out.set(Math.sin(a) * r, b.neckY - 0.022 + up * rise * dip, Math.cos(a) * r * 0.97);
  }), c, B.chest, { at: k.unchest, ...opt });
  /** Leather belt: strap, buckle, prong, and a tail that hangs. */
  const belt = (h: number, wide: number, c: string) => {
    const L = around(h) * 1.05;
    matte.add(grid(s(64, 30), 7, (u, v, out) => { const a = u * Math.PI * 2, t = v * Math.PI * 2; robeAt(b, a, h + 0.008 * Math.sin(a + 1) - (Math.cos(t) * wide) / 2 / tall, 0.008 + Math.sin(t) * 0.0065, out); }, true), (c2, _p, u) => c2.set(c).multiplyScalar(0.85 + 0.25 * Math.abs(Math.sin(u * 40))), bind, { mat: "leather", fx: (o2, _p, u, v) => { const c3 = -Math.cos(v * Math.PI * 2) / 2, side = Math.sin(v * Math.PI * 2) > 0; o2.x = u * L; o2.y = side ? (0.36 - Math.abs(c3)) * wide : 9; } });
    const f = robeFrame(b, -0.1, h, 0.02), W = wide * 0.62, put = (g: BufferGeometry, p: P3 = [0, 0, 0], r: P3 = [0, 0, 0]) => matte.add(g, STUFF.brass, bind, { at: f.clone().multiply(mat(p, r)), ...BRASS });
    for (const [a, c2] of [[[-W, -W], [W, -W]], [[W, -W], [W, W]], [[W, W], [-W, W]], [[-W, W], [-W, -W]]] as const) put(lock([[a[0], a[1], 0], [c2[0], c2[1], 0]], () => 0.0046, { sides: 6, steps: 3 }));
    put(lock([[-W, 0, 0.002], [W * 1.05, 0, 0.006]], (t) => 0.0034 * (1 - 0.4 * t), { sides: 5, steps: 3 }));
    const end = -0.1 - 0.42;
    matte.add(grid(5, 8, (u, v, out) => { const a = lerp(end + 0.2, end, Math.min(1, v * 1.6)), hh = h + 0.02 + 0.13 * v * v; robeAt(b, a + (u - 0.5) * 0.1 * smooth(0.2, 0.6, v), hh + (u - 0.5) * (wide / tall) * 0.8 * smooth(0.7, 0.2, v), 0.02 + 0.003 * Math.sin(u * Math.PI), out); }), c, bind, HIDE);
  };
  const buttons = (list: number[], c: string, r: number) => { for (const h of list) { const f = robeFrame(b, edge(h) - 0.012 / b.radii[2], h, 0.011); matte.add(blob(r, r, r * 0.42, s(11, 8), 6), c, bind, { at: f, ...BRASS }); matte.add(ring(r * 0.86, r * 0.16, s(12, 8), 4), c, bind, { at: f.clone().multiply(mat([0, 0, r * 0.22], [Math.PI / 2, 0, 0])), ...BRASS }); } };

  if (id === "starter") {
    // An old travelling coat: caped shoulders, a proper belt, a pouch, and one careful patch.
    const cape = (a: number) => 0.265 + 0.02 * Math.cos(a * 2) + 0.007 * Math.sin(a * 7) - 0.03 * bump(a > Math.PI ? a - Math.PI * 2 : a, 0.13, 0.2);
    const capeC: PaintFn = (c, _p, u, v) => c.copy(main).lerp(high, 0.45).multiplyScalar(0.9 + 24 * hang(u * Math.PI * 2, v) - 0.16 * v);
    mantle(cape, 0.012, capeC); lip(cape, 0.012, mix(main, "#15110e", 0.35));
    // pale braid sewn along the edge of the cape and round the hem
    const braid = (h: (a: number) => number, lift: number, r: number, out2: number) => matte.add(grid(s(88, 40), 5, (u, v, out) => { const a = u * Math.PI * 2, t = v * Math.PI * 2; robeAt(b, a, h(a) + (Math.cos(t) * r * 1.5) / tall, lift + Math.sin(t) * r + out2 * (reach(a, h(a)) + hang(a, 1)), out); }, true), (c, _p, u) => c.copy(col.trim).lerp(new Color(STUFF.linen), 0.45).multiplyScalar(0.72 + 0.4 * Math.abs(Math.sin(u * 240))), out2 ? yoke : bind, WOOL);
    braid((a) => cape(a) - 0.012, 0.0235, 0.0045, 1); braid(() => 0.914, 0.006, 0.004, 0);
    collar((c, _p, _u, v) => c.copy(main).lerp(col.trim, 0.35 * smooth(0.5, 0.6, v)).multiplyScalar(0.75 + 0.3 * smooth(0.35, 0.6, v)), 0.052, 0.036, { mat: "cloth", fx: (o2, _p, u, v) => { o2.x = u * 0.7; o2.y = (v - 0.9) * 0.08; } });
    const f = robeFrame(b, 0.1, 0.075, 0.018);
    matte.add(blob(0.0125, 0.0125, 0.006, s(12, 8), 6), STUFF.brass, bind, { at: f, ...BRASS });
    buttons([0.31, 0.395], STUFF.brass, 0.0085);
    if (!o.guild) {
      belt(0.5, 0.034, STUFF.saddle);
      const pouch = robeFrame(b, -0.92, 0.585, 0.026);
      matte.add(blob(0.044, 0.05, 0.026, s(16, 9), s(11, 7), (p) => { p.x = Math.sign(p.x) * Math.pow(Math.abs(p.x), 0.7) * (1 - 0.12 * p.y); p.y = Math.sign(p.y) * Math.pow(Math.abs(p.y), 0.75); }), STUFF.tan, bind, { at: pouch, ...HIDE });
      matte.add(grid(s(12, 7), s(8, 5), (u, v, out) => { const x = (u - 0.5) * 2, t = v * 1.75; out.set(x * 0.045 * (1 - 0.18 * Math.max(0, v - 0.55)), 0.046 - 0.056 * Math.max(0, t - 0.4) * (1 - 0.18 * x * x) + 0.004 * Math.sin(Math.min(1, t) * Math.PI), -0.02 + 0.049 * Math.sin(Math.min(1, t / 0.75) * Math.PI * 0.5) - 0.006 * x * x); }), STUFF.saddle, bind, { at: pouch, mat: "leather", fx: (o2, _p, u, v) => { o2.x = u * 0.09; o2.y = (v - 0.9) * 0.08; } });
      matte.add(blob(0.0065, 0.0065, 0.004, 8, 5), STUFF.brass, bind, { at: pouch.clone().multiply(mat([0, -0.008, 0.031])), ...BRASS });
    }
    let spot = 0.45; for (let a = 0.4; a < 1; a += 0.03) if (foldAt(a) > foldAt(spot)) spot = a;
    const side = (u: number, v: number) => Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5)) * 2;
    matte.add(grid(10, 10, (u, v, out) => { const x = (u - 0.5) * 0.074, y = (v - 0.5) * 0.068; robeAt(b, spot + (x * 0.98 - y * 0.2) / b.radii[4], 0.735 + (y * 0.98 + x * 0.2) / tall, 0.0006 + 0.0042 * smooth(1, 0.82, side(u, v)), out); }), mix(main, "#54432f", 0.6), bind, { mat: "cloth", fx: (o2, _p, u, v) => { o2.x = (Math.abs(u - 0.5) > Math.abs(v - 0.5) ? v : u) * 0.07; o2.y = (side(u, v) - 0.8) * 0.035; } });
  } else if (id === "plum") {
    // Boiled wool and sheepskin: a hood asleep on the shoulders, horn toggles, real pockets.
    const fleece = (g: BufferGeometry, to: Bind, at?: Matrix4) => matte.add(g, (c, p) => c.copy(col.trim).multiplyScalar(0.78 + 0.3 * Math.sin(p.x * 130 + Math.sin(p.y * 170) * 2) * Math.sin(p.z * 140 + p.y * 90)), to, { at, mat: "fur", strands: 60 });
    const tuft = (u: number, v: number) => 0.0055 * Math.sin(u * 190 + Math.sin(v * 21) * 2) * Math.sin(v * 17 + u * 60);
    fleece(grid(s(88, 40), s(8, 6), (u, v, out) => { const a = u * Math.PI * 2, t = v * Math.PI * 2; robeAt(b, a, 0.962 - Math.cos(t) * 0.047, 0.006 + Math.sin(t) * 0.017 + tuft(u, v), out); }, true), bind);
    const shR = b.radii[2], cy = tall * 0.3;
    matte.add(ring(shR * 0.66, 0.05, s(44, 22), s(12, 8), (a) => ({ y: 0.008 * Math.sin(a * 3) + 0.03 * Math.cos(a), k: 1 - 0.42 * Math.max(0, Math.cos(a)) ** 3 + 0.05 * Math.sin(a * 9) }), 0.8, b.depth), (c, p) => c.copy(main).lerp(high, 0.6).multiplyScalar(0.8 + 0.25 * smooth(-0.03, 0.03, p.y)), B.chest, { at: mat([0, cy - 0.04, -0.012]), ...WOOL });
    fleece(ring(shR * 0.56, 0.025, s(56, 26), s(9, 6), (a) => ({ y: 0.024 * Math.cos(a), k: 1 + 0.12 * Math.sin(a * 23) * Math.sin(a * 7) }), 0.95, b.depth), B.chest, mat([0, cy - 0.006, -0.004]));
    // The hood hangs from the collar: slack at the top, folded in the middle, drawn to a point.
    const hood = (u: number, v: number, out: Vector3) => { const a = lerp(-1.35, 1.35, u), x = Math.sin(a), wide2 = shR * lerp(0.92, 0.2, Math.pow(v, 1.5)), sagY = 0.02 * Math.cos(u * Math.PI * 2) * (1 - v); out.set(-x * wide2, cy - 0.005 - 0.27 * v - sagY + 0.05 * v * x * x, -b.radii[2] * b.depth * 0.9 - Math.cos(a) * (0.03 + 0.062 * Math.sin(Math.min(1, v * 1.15) * Math.PI)) - 0.007 * Math.sin(v * 17 + x * x * 5) * Math.cos(a) - 0.012 * v + 0.05 * x * x * (1 - v)); };
    matte.add(grid(s(26, 14), s(22, 12), hood), (c, _p, u, v) => c.copy(high).multiplyScalar((0.62 + 0.4 * Math.sin(clamp(u) * Math.PI)) * (0.88 + 0.18 * Math.sin(v * 17 + 2))), B.chest, { mat: "cloth", fx: (o2, _p, u, v) => { o2.x = v * 0.3; o2.y = (u - 0.5) * 0.25; } });
    for (const h of [0.27, 0.41, 0.55]) {
      const f = robeFrame(b, edge(h), h, 0.017).multiply(mat([0, 0, 0], [0, 0, 0.06]));
      for (const e of [1, -1]) matte.add(lock([[e * 0.062, 0, -0.008], [e * 0.045, 0.007, 0.001], [e * 0.008, 0.005, 0.004], [e * 0.008, -0.005, 0.004], [e * 0.045, -0.007, 0.001], [e * 0.062, 0, -0.008]], () => 0.0032, { sides: 5, steps: s(12, 8) }), "#6d5c44", bind, { at: f, ...WOOL });
      for (const e of [1, -1]) matte.add(pad(0.013, 0.0155, 0.004, 10, 4), STUFF.saddle, bind, { at: f.clone().multiply(mat([e * 0.064, 0, -0.006])), ...HIDE });
      matte.add(lock([[0.002, 0.034, 0.007], [0, 0, 0.012], [-0.003, -0.034, 0.007]], (t) => 0.0092 * (0.62 + 0.5 * Math.sin(t * Math.PI)), { sides: s(9, 6), steps: s(9, 6) }), (c, p) => c.set(STUFF.horn).lerp(new Color("#2e2118"), 0.75 * smooth(0.012, 0.034, Math.abs(p.y)) + 0.2 * Math.sin(p.y * 300)), bind, { at: f, mat: "glaze" });
    }
    for (const e of [1, -1]) {
      const f = robeFrame(b, e * 0.86, 0.66, 0.006).multiply(mat([0, 0, 0], [0, 0, e * 0.06]));
      matte.add(pad(0.055, 0.058, 0.012, s(20, 12), 5), mix(main, high, 0.5), bind, { at: f, mat: "cloth", fx: (o2, p) => { o2.x = Math.atan2(p.y, p.x) * 0.055; o2.y = Math.max(Math.abs(p.x), Math.abs(p.y)) - 0.047; } });
      matte.add(pad(0.058, 0.02, 0.009, s(18, 10), 5), mix(main, "#120d10", 0.22), bind, { at: f.clone().multiply(mat([0, 0.045, 0.011])), mat: "cloth", fx: (o2, p) => { o2.x = p.x; o2.y = p.y + 0.012; } });
      matte.add(blob(0.0075, 0.0075, 0.004, 9, 5), STUFF.horn, bind, { at: f.clone().multiply(mat([0, 0.04, 0.021])), mat: "glaze" });
    }
  } else if (id === "tide") {
    // Ink silk in two falls, silver cord, and a clasp of river pearl.
    sheet(skin, paint, 0.475, (a) => 0.77 + 0.012 * Math.sin(a * 9 + 1), (v) => 0.003 + 0.022 * v, s(9, 6), 88);
    const cape = (a: number) => 0.27 + 0.022 * Math.cos(a * 2 + 0.3) + 0.01 * Math.sin(a * 6);
    mantle(cape, 0.011, mix(main, "#6d8a90", 0.12), skin); lip(cape, 0.011, mix(main, "#0a1216", 0.4));
    const cord = (h: (a: number) => number, lift: number, r: number, out2 = 0) => matte.add(grid(s(88, 40), 5, (u, v, out) => { const a = u * Math.PI * 2, t = v * Math.PI * 2; robeAt(b, a, h(a) + (Math.cos(t) * r) / tall, lift + Math.sin(t) * r + out2 * reach(a, h(a)), out); }, true), (c, _p, u) => c.copy(col.trim).multiplyScalar(0.7 + 0.35 * Math.abs(Math.sin(u * 260))), out2 ? yoke : bind, { mat: "iron" });
    cord(cape, 0.024, 0.0032, 1); cord((a) => 0.77 + 0.012 * Math.sin(a * 9 + 1), 0.027, 0.0032);
    collar((c, _p, _u, v) => c.copy(main).multiplyScalar(0.7 + 0.5 * smooth(0.3, 0.6, v)), 0.078, 0.045);
    belt(0.45, 0.022, "#20282b");
    const clasp = robeFrame(b, 0.1, 0.11, 0.024);
    matte.add(ring(0.019, 0.0034, s(20, 12), 5, (a) => ({ r: 1 + 0.06 * Math.cos(a * 6) })), "#77807e", bind, { at: clasp.clone().multiply(mat([0, 0, 0], [Math.PI / 2, 0, 0])), mat: "iron" });
    matte.add(blob(0.0135, 0.0135, 0.0105, s(12, 8), s(9, 6)), "#a8a79c", bind, { at: clasp, mat: "glaze", fx: lit(0.12) });
  } else {
    // Dark cloth with the metal still moving in it: beaten gold only at the edges.
    const cape = (a: number) => 0.275 + 0.018 * Math.cos(a * 2) + 0.012 * Math.abs(Math.sin(a * 5));
    mantle(cape, 0.013, mix(main, "#5c3d22", 0.18), k.cloth); lip(cape, 0.013, "#17100b");
    const bead = (h: (a: number) => number, lift: number, r: number, out2 = 0) => matte.add(grid(s(96, 44), 5, (u, v, out) => { const a = u * Math.PI * 2, t = v * Math.PI * 2, R = r * (0.82 + 0.36 * Math.abs(Math.sin(a * 41))); robeAt(b, a, h(a) + (Math.cos(t) * R) / tall, lift + Math.sin(t) * R + out2 * reach(a, h(a)), out); }, true), STUFF.gold, out2 ? yoke : bind, { mat: "brass", fx: lit(0.06) });
    bead(cape, 0.026, 0.0052, 1); bead(() => 0.918, 0.004, 0.0036); bead(() => 0.985, 0.006, 0.0048);
    // Drops that ran from the cape and set where they stopped.
    for (let i = 0; i < 13; i++) { const a = (i / 13) * Math.PI * 2 + 0.2, len = 0.02 + 0.045 * Math.abs(Math.sin(i * 1.9)), h = cape(a); const q = reach(a, h); matte.add(lock([on(a, h, 0.024 + q), on(a, h + len * 0.6, 0.02 + q), on(a, h + len, 0.018 + q)], (t) => 0.0042 * (0.55 + 0.9 * smooth(0.5, 0.9, t)), { sides: 6, steps: s(8, 6) }), STUFF.gold, yoke, { mat: "brass", fx: (o2, _p, _u, v) => { o2.z = 0.05 + 0.5 * smooth(0.6, 1, v); } }); }
    collar((c, _p, _u, v) => c.set("#241a14").lerp(new Color("#4a2f1a"), 0.4 * smooth(0.5, 0.9, v)), 0.09, 0.03);
    matte.add(grid(s(48, 26), 5, (u, v, out) => { const a = lerp(0.3, Math.PI * 2 - 0.16, u), t = v * Math.PI * 2, dip = 0.5 + 0.5 * smooth(0.95, 0.1, Math.cos(a)), r = b.radii[0] * 1.02 + 0.025 + Math.sin(t) * 0.0045; out.set(Math.sin(a) * r, b.neckY - 0.02 + 0.09 * dip + Math.cos(t) * 0.0045, Math.cos(a) * r * 0.97); }), STUFF.gold, B.chest, { at: k.unchest, mat: "brass", fx: lit(0.08) });
    belt(0.49, 0.036, "#2c1d14");
    const seal = robeFrame(b, 0.1, 0.13, 0.026);
    matte.add(blob(0.026, 0.026, 0.007, s(20, 12), 6, (p) => p.multiplyScalar(1 + 0.05 * Math.sin(Math.atan2(p.y, p.x) * 8))), STUFF.gold, bind, { at: seal, ...BRASS });
    matte.add(blob(0.0125, 0.0145, 0.008, 8, 6), "#4a1210", bind, { at: seal.clone().multiply(mat([0, 0, 0.005])), mat: "glaze", fx: lit(0.7) });
  }
  if (o.guild && GUILD_COLORS[o.guild]) guild(k, b, o.guild, on, bind);
  sleeves(k, b, look, id, col, paint, hands);
  if (hands) boots(k, b, look, id);
}

function sleeves({ matte, cloth, s }: Kit, b: Body, look: Look, id: RobeId, col: Colours, paint: PaintFn, hands: boolean) {
  const L = b.arm, w = b.sleeve, skinC = skinOf(look), flush = flushOf(look), magic = id === "tide" || id === "aurum", into = magic ? cloth : matte;
  const flare = id === "plum" ? 0.074 : id === "tide" ? 0.112 : id === "aurum" ? 0.1 : 0.084;
  for (const e of [1, -1]) {
    const arm = e > 0 ? B.armL : B.armR, fore = e > 0 ? B.foreL : B.foreR, hand = e > 0 ? B.handL : B.handR, top = b.neckY - 0.13, x = e * b.armX;
    const bend: Bind = (p, _u, _v, set) => {
      const t = (top - p.y) / L, f = smooth(0.32, 0.68, t), sh = 0.7 * smooth(0.2, -0.14, t);
      set(B.chest, sh); set(arm, (1 - f) * (1 - sh)); set(fore, f);
    };
    const len = L * 0.965, wide = (t: number) => (lerp(0.082, 0.064, smooth(0, 0.42, t)) + (flare - 0.064) * smooth(0.45, 1, t)) * w;
    /** Creases that wrap the elbow on the inside and slacken towards the cuff. */
    const crease = (h: number, a: number) => { const q = a - e * 0.4; return Math.sin(h * 46 + Math.cos(q) * 2.2 + Math.sin(a * 2 + e)) * (0.075 * Math.exp(-(((h - 0.46) / 0.15) ** 2)) + 0.035 * Math.exp(-(((h - 0.16) / 0.1) ** 2)) + 0.03 * smooth(0.6, 0.95, h)) * (0.65 + 0.35 * Math.cos(q)); };
    const sleeve = (h: number, a: number, lift: number, out: Vector3) => {
      const r = (h < 0.2 ? Math.sqrt(Math.max(0, 1 - (1 - h / 0.2) ** 2)) : 1) * (wide(h) * (1 + crease(h, a)) + lift), sag = (magic ? 0.075 : 0.032) * smooth(0.6, 1, h) * Math.max(0, -Math.cos(a));
      out.set(x + Math.sin(a) * r * 0.9, top + 0.04 * w - h * (len + 0.04 * w) - sag, Math.cos(a) * r);
    };
    const high = b.neckY - 0.1 * (b.neckY - b.hemY), tone = new Vector3();
    into.add(grid(s(30, 16), s(26, 14), (u, v, out) => sleeve(Math.pow(v, 1.3), u * Math.PI * 2, 0, out), true), (c, p, u, v) => { paint(c, tone.set(0.1, high, 1), u, v); c.multiplyScalar(1 + 2.6 * crease(Math.pow(v, 1.3), u * Math.PI * 2)); }, bend, WOOL);
    matte.add(grid(s(22, 12), 3, (u, v, out) => { sleeve(1, u * Math.PI * 2, -0.006, out); const t = 1 - v * 0.55; out.set(x + (out.x - x) * t, out.y + v * 0.06, out.z * t); }, true), col.lining, bend, WOOL);
    // Turned-back cuff, or a run of fleece.
    const deep = id === "plum" ? 0.05 : 0.062, thick = id === "plum" ? 0.014 : 0.0045;
    matte.add(grid(s(34, 18), 8, (u, v, out) => { const t = v * Math.PI * 2, a = u * Math.PI * 2; sleeve(0.945 - Math.cos(t) * deep, a, 0.005 + Math.sin(t) * thick + (id === "plum" ? 0.004 * Math.sin(u * 90) * Math.sin(v * 15) : 0), out); }, true),
      (c, _p, u, v) => { if (id === "aurum") c.set("#3a2a1c"); else c.copy(col.trim); c.multiplyScalar(id === "plum" ? 0.8 + 0.25 * Math.sin(u * 90) * Math.sin(v * 15) : 0.95 - 0.25 * smooth(0.7, 1, v)); }, bend, id === "plum" ? { mat: "fur", strands: 40 } : { mat: "cloth", fx: (o2, _p, u, v) => { o2.x = u * wide(0.94) * 6.2; o2.y = Math.sin(v * Math.PI * 2) > 0 ? (Math.abs(Math.cos(v * Math.PI * 2)) - 0.72) * deep * L : 9; } });
    if (id === "aurum") for (const h of [0.888, 1.0]) matte.add(grid(s(34, 18), 4, (u, v, out) => { const t = v * Math.PI * 2; sleeve(h + (Math.cos(t) * 0.004) / L, u * Math.PI * 2, 0.007 + Math.sin(t) * 0.004, out); }, true), STUFF.gold, bend, { mat: "brass", fx: lit(0.06) });
    if (id === "starter") for (const i of [0, 1]) matte.add(blob(0.0068, 0.0068, 0.0035, 9, 5), STUFF.brass, fore, { at: mat([e * (wide(0.93) * 0.9 + 0.008), -L * (0.405 + 0.04 * i), 0.018], [0, e * Math.PI / 2, 0]), ...BRASS });
    if (!hands) continue;
    const h = b.hand * 1.1, shade = mix(skinC, "#3a1a14", 0.4), HAND: AddOptions = { mat: "skin" };
    // Linen shirt cuff at the wrist.
    matte.add(grid(s(16, 10), 4, (u, v, o) => { const a = u * Math.PI * 2, r = (0.033 + 0.005 * Math.sin(v * Math.PI)) * h; o.set(Math.sin(a) * r * 0.85, 0.05 - v * 0.066 * h, Math.cos(a) * r * 1.1); }, true), (c, _p, _u, v) => c.set(STUFF.linen).multiplyScalar(0.45 + 0.5 * v), hand, WOOL);
    // The palm faces the thigh, thumb forward; knuckles and fingertips run a little pink.
    const tone2: PaintFn = (c, p) => c.copy(skinC).lerp(shade, 0.35 * smooth(0.0, -e * 0.012 * h, p.x * e));
    matte.add(blob(0.0245 * h, 0.064 * h, 0.044 * h, s(18, 10), s(13, 8), (p) => { p.z *= 1 + 0.12 * smooth(0.1, -0.7, p.y) - 0.28 * smooth(0.2, 1, p.y); p.x *= 1 - e * p.x * 0.12 + 0.12 * Math.cos(p.z * 11) * smooth(0, -0.7, p.y) * (p.x * e > 0 ? 1 : 0); if (p.y < -0.55) p.y = -0.55 - (Math.abs(p.y) - 0.55) * 0.5; }), tone2, hand, { at: mat([0, -0.052 * h, 0]), ...HAND });
    const curl = e > 0 ? B.curlL : B.curlR, tip = e > 0 ? B.tipL : B.tipR;
    for (let i = 0; i < 4; i++) {
      const z = (0.0305 - i * 0.0203) * h, long = [0.082, 0.091, 0.084, 0.066][i] * h, r = [0.0138, 0.0142, 0.0136, 0.0118][i] * h, spread = (1.5 - i) * 0.05, y0 = -0.083 * h + (i === 3 ? 0.007 * h : 0);
      const joint: Bind = (_p, _u, v, set) => { const q = smooth(0.44, 0.62, v), k = smooth(0.02, 0.2, v); set(hand, (1 - k) * (1 - q)); set(curl, k * (1 - q)); set(tip, q); };
      const pts: P3[] = [0, 0.18, 0.52, 0.78, 1].map((t): P3 => [-e * 0.007 * h * t * t, y0 - long * t, z + spread * long * t]);
      matte.add(lock(pts, (t) => r * (1 - 0.2 * t + 0.09 * bump(t, 0.5, 0.07) + 0.08 * bump(t, 0.14, 0.09)), { sides: s(9, 6), steps: s(13, 8) }), (c, _p, _u, v) => c.copy(skinC).lerp(flush, 0.35 * bump(v, 0.5, 0.06) + 0.5 * smooth(0.75, 1, v)).lerp(shade, 0.5 * smooth(0.14, 0.02, v)), joint, { at: HANDS.at[e > 0 ? 0 : 1], ...HAND });
      matte.add(blob(r * 0.3, r * 0.78, r * 0.62, 7, 5), mix(skinC, "#c9b6a0", 0.35), tip, { at: mat([e * r * 0.66 - e * 0.004 * h, y0 - long * 0.93 + 0.148 * h, z + spread * long * 0.93]), mat: "glaze" });
    }
    const thumb: P3[] = [[-e * 0.004 * h, -0.022 * h, 0.022 * h], [-e * 0.009 * h, -0.044 * h, 0.046 * h], [-e * 0.014 * h, -0.071 * h, 0.06 * h], [-e * 0.018 * h, -0.099 * h, 0.063 * h]];
    matte.add(lock(thumb, (t) => (0.0198 - 0.0052 * t + 0.0012 * bump(t, 0.62, 0.08)) * h, { sides: s(10, 6), steps: s(11, 7) }), (c, _p, _u, v) => c.copy(skinC).lerp(flush, 0.45 * smooth(0.7, 1, v)), hand, HAND);
  }
}
/** Body-space placement of the hands, set by the builder. Fingers are weighted across three bones, so they are modelled there. */
export const HANDS: { at: [Matrix4, Matrix4] } = { at: [mat(), mat()] };

function boots({ matte, s }: Kit, b: Body, look: Look, id: RobeId) {
  const leather = new Color(id === "aurum" ? "#33201a" : id === "tide" ? "#23282b" : id === "plum" ? "#54381f" : ["#4a2f1e", "#3a2a22", "#4b2f28", "#33271f", "#2c2624", "#59402a"][look.robe]);
  const dark = mix(leather, "#0d0a08", 0.6), worn = mix(leather, "#a08a68", 0.3), k = b.boot, topY = Math.max(0.235, (b.hemY + 0.13) / k);
  for (const e of [1, -1]) {
    const foot = e > 0 ? B.footL : B.footR, turn = mat([0, 0, 0], [0, e * 0.18, 0], k);
    const add = (g: BufferGeometry, c: Paint, at = mat(), opt: AddOptions = HIDE) => matte.add(g, c, foot, { at: turn.clone().multiply(at), ...opt });
    /** Outline of the sole: broad at the ball, narrow in the waist. */
    const plan = (a: number, grow: number): [number, number] => { const z = Math.cos(a), x = Math.sin(a); return [x * (0.055 + 0.011 * smooth(-0.3, 0.6, z) - 0.008 * bump(z, -0.25, 0.3) + grow) + e * -0.006 * smooth(0.2, 1, z), z * (0.128 + grow) + 0.036]; };
    const slab = (y0: number, y1: number, grow: number, c: Paint, from = -1) => add(grid(s(30, 16), 6, (u, v, o) => { const a = u * Math.PI * 2, [x, z0] = plan(a, 0), t = clamp(v * 3 - 1), k2 = v < 0.34 ? smooth(0, 0.33, v) : v > 0.66 ? smooth(1, 0.67, v) : 1, g = 1 + grow / 0.06, z = Math.min(z0 * 1, from > 0 ? -0.018 : 9); o.set(x * g * k2, lerp(y1, y0, t) + 0.012 * smooth(0.1, 0.17, z0) * 1, (z - 0.036) * (1 + grow / 0.13) * k2 + 0.036 - (from > 0 ? 0.02 * (1 - k2) : 0)); }, true), c);
    slab(0.012, 0.024, 0.004, "#1b1410"); slab(0.0, 0.0125, 0.001, "#120e0b", 1); slab(0.024, 0.029, 0.0065, worn);
    // Vamp and toe, creased where the foot bends.
    add(grid(s(32, 18), s(22, 12), (u, v, o) => {
      const a = u * Math.PI * 2, t = 1 - v, [x, z] = plan(a, -0.003), up = Math.sin(t * Math.PI * 0.5), k2 = Math.cos(t * Math.PI * 0.5), high = lerp(0.058, 0.125, smooth(0.11, -0.03, z)), pinch = 0.0035 * Math.sin(z * 260) * bump(z, 0.05, 0.03) * up;
      o.set(x * Math.pow(k2, 0.6), 0.026 + up * high * (0.7 + 0.3 * k2) + pinch + 0.012 * smooth(0.1, 0.17, z), (z - 0.0) * Math.pow(k2, 0.45) - 0.03 * (1 - Math.pow(k2, 0.45)));
    }, true), (c, p) => c.copy(leather).lerp(worn, 0.5 * smooth(0.1, 0.16, p.z) + 0.2 * bump(p.z, 0.05, 0.02)).lerp(dark, 0.65 * smooth(0.05, 0.028, p.y)), mat(), { mat: "leather", fx: (o, p) => { o.x = p.x * 1.4; o.y = p.y > 0.03 ? p.z - 0.095 - p.x * p.x * 6 : 9; } });
    // Shaft with slouch rings, rolled top, strap and buckle.
    add(grid(s(24, 14), s(18, 10), (u, v, o) => { const a = u * Math.PI * 2, y = lerp(topY, 0.05, v), q = (y - 0.05) / (topY - 0.05), r = 0.05 + 0.012 * q + 0.0045 * Math.sin(y * 150 + Math.sin(a + 1) * 1.6) * smooth(1, 0.55, q) * smooth(0, 0.2, q); o.set(Math.sin(a) * r, y, Math.cos(a) * r * 1.1 - 0.03 - 0.004 * q); }, true), (c, p) => c.copy(leather).multiplyScalar(0.86 + 0.24 * Math.sin(p.y * 150 + 1)), mat(), { mat: "leather", fx: (o, p) => { o.x = p.y; o.y = p.z > -0.03 ? 9 : p.x; } });
    add(ring(0.0615, 0.0062, s(24, 14), 6, undefined, 1.4, 1.1), worn, mat([0, topY, -0.034]));
    for (const [y, r] of [[0.118, 0.0565], [topY - 0.03, 0.064]] as const) {
      add(grid(s(24, 14), 6, (u, v, o) => { const a = u * Math.PI * 2, t = v * Math.PI * 2, q = r + 0.003 + Math.sin(t) * 0.0032; o.set(Math.sin(a) * q, Math.cos(t) * 0.0085, Math.cos(a) * q * 1.1); }, true), dark, mat([0, y, -0.031], [0.08, 0, 0]));
      const f = mat([e * (r + 0.0055) * 0.9, y, -0.012], [0, e * 1.15, 0]);
      add(ring(0.0105, 0.0022, 10, 5, undefined, 1, 1.15), STUFF.brass, f.clone().multiply(mat([0, 0, 0.002], [Math.PI / 2, Math.PI / 4, 0])), BRASS);
      add(lock([[-0.01, 0, 0.003], [0.011, 0, 0.004]], () => 0.0016, { sides: 4, steps: 2 }), STUFF.brass, f, BRASS);
    }
  }
}

/** Sash over the left shoulder and a medal with the guild's animal in relief. */
function guild({ matte, s }: Kit, b: Body, id: string, on: (a: number, h: number, lift: number) => P3, bind: Bind) {
  const [one, two] = GUILD_COLORS[id].map((c) => dye(c, "herald"));
  const run = (a: number) => 0.33 - 0.25 * Math.sin(a) + 0.02 * Math.sin(a * 2), tall = b.neckY - b.hemY;
  // Three woven stripes, edges turned and stitched.
  const wide = 0.034 / tall, L = b.radii[2] * 7;
  matte.add(grid(s(72, 36), s(12, 8), (u, v, o) => { const a = u * Math.PI * 2, t = v * 2 - 1; robeAt(b, a, run(a) + t * wide, 0.021 + 0.0045 * Math.pow(Math.max(0, 1 - t ** 6), 0.5) + 0.002 * Math.sin(a * 9 + t * 3), o); }, true), (c, _p, u, v) => c.copy(Math.abs(v - 0.5) < 0.2 ? two : one).multiplyScalar(0.85 + 0.15 * Math.sin(u * 70)), bind, { mat: "cloth", fx: (o, _p, u, v) => { o.x = u * L; o.y = (Math.abs(v - 0.5) - 0.42) * 0.068; } });
  // Knot and two tails at the hip.
  const hip = -1.25, face: P3 = [Math.sin(hip), 0, Math.cos(hip)];
  for (const [da, len] of [[-0.1, 0.16], [0.14, 0.22]]) matte.add(lock([on(hip, run(hip) + 0.02, 0.03), on(hip + da * 0.7, run(hip) + len * 0.55, 0.036), on(hip + da, run(hip) + len, 0.03)], (t) => 0.017 + 0.016 * t, { sides: s(10, 6), steps: s(10, 6), flat: 0.2, face, end: false }), (c, _p, _u, v) => c.copy(v > 0.82 ? two : one).multiplyScalar(0.7 + 0.3 * v), bind, WOOL);
  matte.add(blob(0.028, 0.025, 0.017, s(12, 8), s(9, 6), (p) => { p.multiplyScalar(1 + 0.07 * Math.sin(p.x * 6 + p.y * 9)); }), one, bind, { at: robeFrame(b, hip, run(hip) + 0.01, 0.03), ...WOOL });
  badge({ matte, s }, id, robeFrame(b, -0.24, run(-0.24), 0.034), bind, 0.46);
}

export function badge({ matte, s }: Pick<Kit, "matte" | "s">, id: string, at: ReturnType<typeof mat>, bind: Bind, size: number) {
  const [dye1, dye2] = GUILD_COLORS[id].map((c) => dye(c, "herald")), one = mix(dye1, STUFF.gold, 0.45), two = mix(dye2, "#14110e", 0.35), pale = mix("#a59a82", STUFF.gold, 0.25);
  /** Raised work is worn metal; the ground behind it is enamel. */
  const put = (g: BufferGeometry, c: Paint, p: P3 = [0, 0, 0], r: P3 = [0, 0, 0], ground = false) => matte.add(g, c, bind, { mat: ground ? "glaze" : "brass", at: at.clone().multiply(mat([0, 0, 0], [0, 0, 0], size)).multiply(mat(p, r)) });
  const R = 0.108, eye = (x: number, y: number, z: number, r = 0.011) => put(blob(r, r * 1.2, r * 0.7, 7, 5), "#17120e", [x, y, z]);
  put(ring(R, 0.017, s(26), 7, (a) => ({ r: 1 + 0.025 * Math.cos(a * 8) })), STUFF.brass, [0, 0, 0.004], [Math.PI / 2, 0, 0]);
  if (id === "guild-cinderfox") {
    put(blob(R, R, 0.02, s(20), 6), two, [0, 0, 0], [0, 0, 0], true);
    // Wide-cheeked fox with ears like two candle flames.
    put(blob(0.068, 0.05, 0.034, s(14), 9, (p) => { p.x *= 1 + 0.25 * smooth(-0.4, 0.3, p.y) - 0.45 * smooth(-0.1, -1, p.y); }), one, [0, -0.012, 0.022]);
    for (const e of [1, -1]) {
      put(lock([[e * 0.036, 0.012, 0.026], [e * 0.06, 0.05, 0.026], [e * 0.052, 0.084, 0.026], [e * 0.066, 0.104, 0.026]], (t) => 0.027 * (1 - 0.8 * t), { sides: 7, steps: 7 }), (c, _p, _u, v) => c.set(one).lerp(new Color(STUFF.gold), smooth(0.45, 0.9, v)));
      put(blob(0.034, 0.02, 0.016, 8, 6), "#a08d68", [e * 0.036, -0.026, 0.043], [0, 0, e * 0.4]);
      eye(e * 0.03, 0.004, 0.056);
    }
    put(blob(0.012, 0.01, 0.01, 7, 5), "#17120e", [0, -0.044, 0.055]);
  } else if (id === "guild-mossbear") {
    put(blob(R, R, 0.02, s(20), 6), two, [0, 0, 0], [0, 0, 0], true);
    for (const e of [1, -1]) { put(blob(0.028, 0.028, 0.018, 9, 7), one, [e * 0.056, 0.05, 0.02]); put(blob(0.014, 0.014, 0.01, 7, 5), "#3c3a22", [e * 0.056, 0.05, 0.034]); eye(e * 0.029, 0.012, 0.056); }
    put(blob(0.076, 0.066, 0.036, s(14), 9), one, [0, -0.004, 0.02]);
    put(blob(0.034, 0.026, 0.018, 9, 7), "#a08d68", [0, -0.024, 0.05]);
    put(blob(0.015, 0.011, 0.01, 7, 5), "#17120e", [0, -0.013, 0.067]);
    // Moss tuft and a sprout on top.
    for (let i = -1; i < 2; i++) put(blob(0.021, 0.021, 0.016, 7, 5), "#55603a", [i * 0.024, 0.058 - Math.abs(i) * 0.006, 0.034]);
    put(lock([[0, 0.06, 0.04], [0.004, 0.086, 0.042], [0.03, 0.104, 0.042]], (t) => 0.007 + 0.016 * Math.sin(t * Math.PI) * t, { sides: 6, steps: 6 }), "#77804a");
  } else if (id === "guild-moonhare") {
    put(blob(R, R, 0.02, s(20), 6), mix(dye1, "#1c2030", 0.6), [0, 0, 0], [0, 0, 0], true);
    // The hare is curled inside its own crescent.
    put(lock([-2.5, -1.7, -0.9, -0.1, 0.7].map((a): P3 => [Math.cos(a) * 0.076, Math.sin(a) * 0.076 + 0.004, 0.018]), (t) => 0.004 + 0.022 * Math.sin(t * Math.PI), { sides: 7, steps: 12 }), STUFF.gold);
    put(blob(0.05, 0.045, 0.032, s(12), 8), pale, [0, -0.014, 0.024]);
    put(lock([[0.018, 0.016, 0.026], [0.028, 0.06, 0.026], [0.026, 0.108, 0.026]], (t) => 0.013 + 0.012 * Math.sin(t * Math.PI), { sides: 7, steps: 7 }), pale);
    put(lock([[-0.018, 0.016, 0.026], [-0.032, 0.06, 0.028], [-0.06, 0.078, 0.032], [-0.082, 0.062, 0.034]], (t) => 0.013 + 0.012 * Math.sin(t * Math.PI), { sides: 7, steps: 8 }), pale);
    for (const e of [1, -1]) { eye(e * 0.021, -0.008, 0.053); put(blob(0.011, 0.007, 0.006, 6, 4), "#7c5648", [e * 0.034, -0.026, 0.047]); }
    put(blob(0.008, 0.006, 0.006, 6, 4), "#5e3a32", [0, -0.022, 0.056]);
  } else {
    put(blob(R, R, 0.02, s(20), 6), two, [0, 0, 0], [0, 0, 0], true);
    // Fat whale, tail up, blowing a bolt.
    put(blob(0.074, 0.05, 0.034, s(14), 9, (p) => { p.y *= 1 + 0.22 * p.x; }), one, [0.008, -0.024, 0.02]);
    put(blob(0.055, 0.024, 0.024, 10, 6), "#9a9076", [0.018, -0.046, 0.031]);
    put(lock([[-0.05, -0.024, 0.022], [-0.082, 0.0, 0.022], [-0.084, 0.034, 0.024]], (t) => 0.027 * (1 - 0.6 * t), { sides: 7, steps: 6 }), one);
    for (const e of [1, -1]) put(blob(0.024, 0.0115, 0.012, 7, 5), one, [-0.084 + e * 0.016, 0.044, 0.026], [0, 0, e * 0.55]);
    eye(0.05, -0.014, 0.047, 0.012);
    put(lock([[0.018, 0.028, 0.024], [0.04, 0.052, 0.026], [0.016, 0.056, 0.026], [0.042, 0.098, 0.026]], (t) => 0.0105 * (1.1 - 0.5 * t), { sides: 5, steps: 12 }), STUFF.gold);
  }
}
