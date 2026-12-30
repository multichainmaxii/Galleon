/** Robes, sleeves, hands and boots. */
import { BufferGeometry, Color, Vector3 } from "three";
import { GUILD_COLORS } from "@/lib/items";
import { ROBE_COLORS, SKINS, type Look, type Outfit } from "@/lib/look";
import { B, robeAt, robeBind, robeFrame, type Body } from "./rig";
import { blob, bump, clamp, grid, hot, lerp, lock, mat, mix, pad, ring, smooth, type Batch, type Bind, type Kit, type P3, type Paint, type PaintFn } from "./sculpt";

export type RobeId = "starter" | "plum" | "tide" | "aurum";
export const robeId = (o: Outfit): RobeId => (o.robe === "robe-plum" ? "plum" : o.robe === "robe-tidesilk" ? "tide" : o.robe === "robe-aurum" ? "aurum" : "starter");
const TRIMS = ["#ffc53d", "#ffd98a", "#ffe9c4", "#5a2f8e", "#ffc27a", "#ffe27a"];
type Colours = { main: string; trim: string; trim2: string; lining: string };

export function robeColours(look: Look, o: Outfit): Colours {
  const id = robeId(o), g = o.guild ? GUILD_COLORS[o.guild] : undefined;
  const c: Colours = id === "plum" ? { main: "#7d2f93", trim: "#fff0d2", trim2: "#e8b45c", lining: "#3b1450" }
    : id === "tide" ? { main: "#ffffff", trim: "#d8fff2", trim2: "#ff9d8c", lining: "#06303f" }
    : id === "aurum" ? { main: "#ffffff", trim: "#fff0b8", trim2: "#d9402f", lining: "#5a1c06" }
    : { main: ROBE_COLORS[look.robe], trim: TRIMS[look.robe], trim2: "#c46a3a", lining: `#${mix(ROBE_COLORS[look.robe], "#2a1746", 0.7).getHexString()}` };
  return g ? { ...c, trim: g[0], trim2: g[1] } : c;
}

export function buildRobe(k: Kit, b: Body, look: Look, o: Outfit, hands: boolean): void {
  const { matte, gloss, s } = k, id = robeId(o), col = robeColours(look, o), main = new Color(col.main), v3 = new Vector3();
  const magic = id === "tide" || id === "aurum", skin: Batch = magic ? k.cloth : matte, bind = robeBind(b);
  const low = mix(main, id === "plum" ? "#2f0f4a" : "#2a1746", magic ? 0 : 0.42), high = magic ? main : mix(main, "#ffe6c0", 0.16);
  const paint: PaintFn = (c, p) => { const h = (b.neckY - p.y) / (b.neckY - b.hemY); c.copy(high).lerp(main, smooth(0, 0.4, h)).lerp(low, smooth(0.45, 1.05, h) * 0.75); };
  const on = (a: number, h: number, lift: number): P3 => { robeAt(b, a, h, lift, v3); return [v3.x, v3.y, v3.z]; };
  const sheet = (into: Batch, c: Paint, h0: number, h1: (a: number) => number, lift: (v: number, a: number) => number, nv: number, nu = 40) =>
    into.add(grid(s(nu), nv, (u, v, out) => { const a = u * Math.PI * 2; robeAt(b, a, lerp(h0, h1(a), v), lift(v, a), out); }, true), c, bind);

  sheet(skin, paint, 0, () => 1, () => 0, s(18));
  // Dark lining so the bell never looks hollow.
  matte.add(grid(s(24), 3, (u, v, out) => { const a = u * Math.PI * 2; robeAt(b, a, 1, -0.012, out); const t = 1 - v * 0.75; out.set(out.x * t, out.y + v * 0.05, out.z * t); }, true), col.lining, bind);
  // Hem: a fat rolled edge that follows the droop.
  const hemC = id === "aurum" ? hot("#ffc53d", 1.15) : new Color(col.trim);
  if (id !== "aurum") sheet(matte, (c, _p, _u, v) => c.copy(hemC).lerp(low, 0.35 * smooth(0.6, 1, v)), 0.895, () => 1.005, (v) => 0.004 + 0.022 * Math.sqrt(Math.max(0, Math.sin(v * Math.PI))), 5);
  // Front edge, never quite straight.
  const seam: P3[] = [0.12, 0.3, 0.5, 0.7, 0.88, 0.99].map((h) => on(0.1 + 0.16 * h + 0.03 * Math.sin(h * 9), h, 0.006));
  matte.add(lock(seam, () => (id === "plum" ? 0.036 : 0.021), { sides: s(7, 5), steps: s(14, 8), flat: 0.7 }), hemC, bind);

  const collar = (edge: (a: number) => number, thick: number, c: Paint, into: Batch = matte, lift = 0.022) =>
    sheet(into, c, -0.01, edge, (v) => lift + thick * Math.sqrt(Math.max(0, 1 - (2 * clamp(v, 0, 1) - 1) ** 4)) * (0.6 + 0.4 * v) - (v > 0.98 ? 0.02 : 0), s(7, 5));

  if (id === "starter") {
    // Shoulder cape with a swallow-notch, a rope belt and one proud patch.
    const cape = (a: number) => 0.27 + 0.07 * Math.cos(a * 5 + 0.4) - 0.1 * bump(a > Math.PI ? a - Math.PI * 2 : a, 0.12, 0.2);
    const capeC = mix(main, "#ffe9c8", 0.1);
    collar((a) => cape(a) + 0.028, 0.012, hemC, matte, 0.02);
    collar(cape, 0.02, (c, _p, _u, v) => c.copy(capeC).lerp(low, 0.4 * (1 - v)), matte, 0.026);
    gloss.add(blob(0.042, 0.042, 0.024, s(12), s(8)), hot(col.trim, 1.05), bind, { at: robeFrame(b, 0.13, 0.15, 0.05) });
    if (!o.guild) {
      const belt = 0.52;
      matte.add(grid(s(36), 6, (u, v, out) => { const a = u * Math.PI * 2, t = v * Math.PI * 2; robeAt(b, a, belt + 0.02 * Math.sin(a + 1) - Math.cos(t) * 0.032, 0.012 + Math.sin(t) * 0.02, out); }, true), "#8a4a2b", bind);
      const f = robeFrame(b, -0.12, belt - 0.005, 0.034);
      gloss.add(ring(0.05, 0.0145, s(16), 6), hot("#ffc53d", 1.1), bind, { at: f.clone().multiply(mat([0, 0, 0], [Math.PI / 2, 0, 0], [1.15, 1, 0.95])) });
      // Pouch with a flap, always half full of something.
      const pouch = robeFrame(b, -0.95, belt + 0.12, 0.045);
      matte.add(blob(0.07, 0.075, 0.05, s(12), s(9), (p) => { p.x *= 1 - 0.25 * p.y; }), "#a8643a", bind, { at: pouch });
      matte.add(blob(0.066, 0.036, 0.054, s(12), 6), "#8a4a2b", bind, { at: pouch.clone().multiply(mat([0, 0.042, 0.006])) });
      gloss.add(blob(0.015, 0.015, 0.012, 7, 5), "#ffc53d", bind, { at: pouch.clone().multiply(mat([0, 0.012, 0.055])) });
    }
    const patch = robeFrame(b, 0.75, 0.77, 0.004).multiply(mat([0, 0, 0], [0, 0, 0.3]));
    matte.add(pad(0.058, 0.055, 0.014), mix(col.trim, main, 0.28), bind, { at: patch });
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; matte.add(lock([[-0.017, 0, 0], [0.017, 0, 0]], () => 0.0055, { sides: 5, steps: 3 }), col.trim2, bind, { at: patch.clone().multiply(mat([Math.cos(a) * 0.054, Math.sin(a) * 0.05, 0.012], [0, 0, a + 0.2])) }); }
  } else if (id === "plum") {
    // Fleece: many soft lumps along the hem edge and a hood slumped behind.
    const n = s(26, 16);
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; matte.add(blob(0.046, 0.05, 0.036, 7, 5), mix(col.trim, "#d8b0c8", i % 3 === 0 ? 0.2 : 0), bind, { at: robeFrame(b, a, 0.95 + 0.012 * (i % 2), 0.012) }); }
    const shR = b.radii[2];
    matte.add(ring(shR * 0.78, 0.082, s(26), s(9), (a) => ({ y: 0.015 * Math.sin(a * 3) + 0.03 * Math.cos(a), k: 1 - 0.32 * Math.max(0, Math.cos(a)) ** 3 }), 0.9, b.depth), paint, B.chest, { at: mat([0, (b.neckY - b.hemY) * 0.3 - 0.045, 0]) });
    matte.add(ring(shR * 0.66, 0.05, s(26), s(7), (a) => ({ y: 0.02 * Math.cos(a), k: 1 + 0.12 * Math.sin(a * 11) }), 0.9, b.depth), col.trim, B.chest, { at: mat([0, (b.neckY - b.hemY) * 0.3 + 0.0, 0]) });
    matte.add(blob(shR * 0.68, 0.18, 0.13, s(16), s(11), (p) => { p.x *= 1 + 0.35 * p.y; p.z += 0.2 * p.y * p.y; }), (c, p) => c.copy(high).lerp(low, smooth(0.05, -0.2, p.y)), B.chest, { at: mat([0, (b.neckY - b.hemY) * 0.3 - 0.17, -b.radii[2] * b.depth * 0.98], [-0.16, 0, 0]) });
    // Three carved toggles the size of biscuits, on rope loops.
    for (const h of [0.27, 0.46, 0.65]) {
      const f = robeFrame(b, 0.1 + 0.16 * h, h, 0.05).multiply(mat([0, 0, 0], [0, 0, 0.14]));
      matte.add(lock([[-0.12, 0, -0.022], [-0.05, 0.02, 0.006], [0.05, 0.02, 0.006], [0.12, 0, -0.022], [0.05, -0.02, 0.006], [-0.05, -0.02, 0.006], [-0.12, 0, -0.022]], () => 0.0095, { sides: 5, steps: s(14, 9) }), "#fff0d2", bind, { at: f });
      gloss.add(lock([[0.004, 0.066, 0.024], [0, 0, 0.034], [-0.006, -0.066, 0.024]], (t) => 0.03 * (0.72 + 0.5 * Math.sin(t * Math.PI)), { sides: s(9, 6), steps: s(8, 6) }), (c, p) => c.set("#f0b45a").lerp(new Color("#a8562a"), 0.8 * smooth(0.02, 0.066, Math.abs(p.y))), bind, { at: f });
    }
    // Pockets deep enough for lunch.
    for (const e of [1, -1]) {
      const f = robeFrame(b, e * 0.86, 0.68, 0.012).multiply(mat([0, 0, 0], [0, 0, e * 0.1]));
      matte.add(pad(0.085, 0.085, 0.034, s(18, 12), s(7, 5)), mix(main, "#ffb0f0", 0.12), bind, { at: f });
      matte.add(lock([[-0.088, 0.065, 0.02], [0, 0.056, 0.04], [0.088, 0.065, 0.02]], () => 0.026, { sides: 7, steps: 7 }), col.trim, bind, { at: f });
    }
  } else if (id === "tide") {
    // Tiers of silk that break like small waves, a curling collar and a pearl clasp.
    sheet(skin, "#ffffff", 0.5, (a) => 0.76 + 0.03 * Math.sin(a * 8), (v) => 0.012 + 0.055 * v * v, s(7, 4), 48);
    sheet(matte, (c, _p, _u, v) => c.set(col.trim).lerp(new Color("#5fd8cf"), v * 0.5), 0.735, (a) => 0.785 + 0.032 * Math.sin(a * 8), (v) => 0.056 + 0.02 * Math.sin(v * Math.PI), 4, 48);
    collar((a) => 0.25 + 0.035 * Math.cos(a * 7), 0.03, "#ffffff", skin, 0.02);
    collar((a) => 0.285 + 0.04 * Math.cos(a * 7), 0.014, col.trim, matte, 0.014);
    for (const e of [1, -1]) matte.add(lock([on(e * 0.4, 0.1, 0.05), on(e * 0.52, 0.02, 0.1), [e * (b.radii[1] + 0.1), b.neckY + 0.075, 0.11], [e * (b.radii[1] + 0.175), b.neckY + 0.05, 0.12], [e * (b.radii[1] + 0.16), b.neckY + 0.005, 0.13]], (t) => 0.058 * (1 - 0.55 * t), { sides: s(8, 6), steps: s(12, 7), flat: 0.6 }), (c, _p, _u, v) => c.set("#1a8f9c").lerp(new Color("#e4fff6"), smooth(0.35, 0.8, v)), B.chest, { at: k.unchest });
    const clasp = robeFrame(b, 0.12, 0.2, 0.05);
    for (let i = 0; i < 5; i++) matte.add(blob(0.022, 0.058, 0.015, 8, 6), mix(col.trim2, "#fff0d2", 0.12 + 0.15 * (i % 2)), bind, { at: clasp.clone().multiply(mat([Math.sin((i - 2) * 0.52) * 0.036, Math.cos((i - 2) * 0.52) * 0.036, 0], [0, 0, -(i - 2) * 0.52])) });
    gloss.add(blob(0.034, 0.034, 0.034, s(12), s(9)), hot("#fff4ea", 1.25), bind, { at: clasp.clone().multiply(mat([0, -0.012, 0.024])) });
    for (let i = 0; i < 3; i++) gloss.add(blob(0.019 - i * 0.003, 0.019 - i * 0.003, 0.019 - i * 0.003, 8, 6), hot("#fff4ea", 1.2), bind, { at: robeFrame(b, 0.14 + i * 0.02, 0.33 + i * 0.075, 0.03) });
  } else {
    // Poured gold: a hem that has not finished falling, heavy drips from the cape, a ruby seal.
    const pour = (a0: number, h0: number, len: number, r: number, lift: number) =>
      k.cloth.add(lock([on(a0, h0 - 0.05, lift - 0.015), on(a0, h0 + len * 0.5, lift), on(a0, h0 + len, lift + 0.004)], (t) => r * (0.62 + 0.75 * smooth(0.55, 0.95, t)), { sides: s(8, 6), steps: s(9, 6) }), hot("#ffffff", 1.1), bind);
    const n = s(18, 12);
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + 0.12 * Math.sin(i * 5); pour(a, 0.93, 0.07 + 0.06 * Math.abs(Math.sin(i * 2.1)), 0.03 + 0.012 * Math.sin(i * 3.7), 0.012); }
    const lip = (a: number) => 0.24 + 0.03 * Math.sin(a * 4);
    collar(lip, 0.04, hot("#ffffff", 1.12), k.cloth, 0.026);
    for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2 + 0.28; pour(a, lip(a), 0.07 + 0.1 * Math.abs(Math.sin(i * 1.9)), 0.031, 0.05); }
    // A splash caught standing up: tall behind the head, open at the throat, a droplet on every peak.
    const crest = (a: number) => (0.07 + 0.13 * smooth(0.6, -0.9, Math.cos(a))) * (0.72 + 0.42 * Math.abs(Math.sin(a * 3.5))) * smooth(0.98, 0.72, Math.cos(a));
    const wall = (a: number, t: number, side: number, out: Vector3) => {
      const r = b.radii[1] + 0.035 + 0.17 * t * t + 0.03 * t + side * 0.016 * (1 - 0.6 * t);
      out.set(Math.sin(a) * r, b.neckY - 0.07 + t * (crest(a) + 0.07), Math.cos(a) * r * b.depth);
    };
    k.cloth.add(grid(s(56, 28), 10, (u, v, out) => { const t = v < 0.5 ? v * 2 : 2 - v * 2; wall(u * Math.PI * 2, t, v < 0.5 ? -1 : 1, out); }, true), hot("#ffffff", 1.15), B.chest, { at: k.unchest });
    for (let i = 0; i < 7; i++) { if (crest(((i + 0.5) * Math.PI) / 3.5) < 0.05) continue; const peak = ((i + 0.5) * Math.PI) / 3.5; wall(peak, 1, 0, v3); k.cloth.add(blob(0.028, 0.034, 0.028, s(9, 6), 6), hot("#ffffff", 1.25), B.chest, { at: k.unchest.clone().multiply(mat([v3.x, v3.y + 0.012, v3.z])) }); }
    const seal = robeFrame(b, 0.12, 0.3, 0.066);
    gloss.add(blob(0.066, 0.066, 0.03, s(16), 8, (p) => p.multiplyScalar(1 + 0.05 * Math.sin(Math.atan2(p.y, p.x) * 6))), hot("#ffc53d", 1.3), bind, { at: seal });
    gloss.add(blob(0.04, 0.046, 0.03, 8, 6), hot(col.trim2, 1.5), bind, { at: seal.clone().multiply(mat([0, 0, 0.02])) });
    gloss.add(blob(0.011, 0.014, 0.008, 6, 4), hot("#ffffff", 2.5), bind, { at: seal.clone().multiply(mat([-0.014, 0.018, 0.046])) });
  }
  if (o.guild && GUILD_COLORS[o.guild]) guild(k, b, o.guild, on, bind);
  sleeves(k, b, look, id, col, paint, hands);
  if (hands) boots(k, b, look, id, col);
}

function sleeves({ matte, gloss, cloth, s }: Kit, b: Body, look: Look, id: RobeId, col: Colours, paint: PaintFn, hands: boolean) {
  const L = b.arm, w = b.sleeve, skinC = new Color(SKINS[look.skin]), into = id === "tide" || id === "aurum" ? cloth : matte;
  const flare = id === "plum" ? 0.13 : id === "tide" ? 0.178 : 0.16;
  for (const e of [1, -1]) {
    const arm = e > 0 ? B.armL : B.armR, fore = e > 0 ? B.foreL : B.foreR, hand = e > 0 ? B.handL : B.handR, top = b.neckY - 0.13, x = e * b.armX;
    const bend: Bind = (p, _u, _v, set) => {
      const t = (top - p.y) / L, f = smooth(0.28, 0.72, t), sh = 0.7 * smooth(0.22, -0.16, t);
      set(B.chest, sh); set(arm, (1 - f) * (1 - sh)); set(fore, f);
    };
    const len = L * 0.98;
    const wide = (t: number) => (lerp(0.112, 0.088, smooth(0, 0.42, t)) + (flare - 0.088) * smooth(0.35, 1, t)) * w;
    const sleeve = (h: number, a: number, lift: number, out: Vector3) => {
      const r = (h < 0.24 ? Math.sqrt(Math.max(0, 1 - (1 - h / 0.24) ** 2)) : 1) * (wide(h) + lift), sag = 0.06 * smooth(0.6, 1, h) * Math.max(0, -Math.cos(a));
      out.set(x + Math.sin(a) * r * 0.92, top + 0.05 * w - h * (len + 0.05 * w) - sag, Math.cos(a) * r);
    };
    into.add(grid(s(18), s(12), (u, v, out) => sleeve(Math.pow(v, 1.5), u * Math.PI * 2, 0, out), true), into === cloth ? "#ffffff" : (c, p, u, v) => { paint(c, p.clone().setY(top + 0.1 - (top + 0.1 - p.y) * 0.8), u, v); c.multiplyScalar(1.04); }, bend);
    matte.add(grid(s(14), 2, (u, v, out) => { sleeve(1, u * Math.PI * 2, -0.01, out); const t = 1 - v * 0.6; out.set(x + (out.x - x) * t, out.y + v * 0.06, out.z * t); }, true), col.lining, bend);
    // Turned-back cuff, or a run of fleece, or a drip.
    const cuffC = id === "aurum" ? hot("#ffc53d", 1.15) : new Color(col.trim);
    (id === "aurum" ? cloth : matte).add(grid(s(18), 7, (u, v, out) => { const t = v * Math.PI * 2, thick = id === "plum" ? 0.034 : 0.017; sleeve(0.915 - Math.cos(t) * (id === "plum" ? 0.075 : 0.085), u * Math.PI * 2, 0.008 + Math.sin(t) * thick, out); }, true), id === "aurum" ? hot("#ffffff", 1.15) : cuffC, bend);
    if (id === "starter") gloss.add(blob(0.021, 0.021, 0.014, 8, 6), hot("#ffc53d", 1.05), fore, { at: mat([e * wide(0.9) * 0.97, -L * 0.38, 0.03], [0, e * 1.35, 0]) });
    if (!hands) continue;
    const h = b.hand, warm = mix(skinC, "#ff5a62", 0.28);
    const skinny: Paint = (c, p) => c.copy(skinC).lerp(warm, 0.8 * smooth(-0.04, -0.17, p.y));
    // Mitten: one big paw with a soft crease, and a thumb that means it.
    matte.add(blob(0.066 * h, 0.108 * h, 0.092 * h, s(15), s(11), (p) => { p.z *= 1 + 0.16 * smooth(0.2, -0.7, p.y); p.x *= 1 - 0.1 * smooth(0, -1, p.y) - 0.13 * Math.exp(-((p.z / 0.13) ** 2)) * smooth(-0.1, -0.8, p.y); }), skinny, hand, { at: mat([0, -0.07 * h, 0]) });
    matte.add(lock([[0, -0.015 * h, 0.03 * h], [-e * 0.008, -0.045 * h, 0.1 * h], [-e * 0.014, -0.09 * h, 0.128 * h]], (t) => (0.043 - 0.006 * t) * h, { sides: s(9, 6), steps: s(7, 5) }), skinny, hand);
  }
}

function boots({ matte, gloss, s }: Kit, b: Body, look: Look, id: RobeId, col: Colours) {
  const leather = new Color(id === "aurum" ? "#8f2f3f" : id === "tide" ? "#1d5a8a" : id === "plum" ? "#c46a3a" : ["#8a4a2b", "#c4553f", "#4a5fb0", "#6b3f7a", "#a8443f", "#8a5a2c"][look.robe]);
  const dark = mix(leather, "#2a1746", 0.6), k = b.boot, sock = [new Color(col.trim2), new Color("#fff0d2")];
  for (const e of [1, -1]) {
    const foot = e > 0 ? B.footL : B.footR, turn = mat([0, 0, 0], [0, e * 0.2, 0], k);
    const add = (into: Batch, g: BufferGeometry, c: Paint, at = mat(), crisp = false) => into.add(g, c, foot, { at: turn.clone().multiply(at), crisp });
    add(matte, blob(0.105, 0.03, 0.165, s(16), 6), "#3a2038", mat([0, 0.028, 0.05]));
    // Bulbous toe that turns up at the end.
    add(matte, blob(0.102, 0.088, 0.142, s(16), s(11), (p) => { p.y += 0.28 * smooth(0.3, 1, p.z) * (p.y > -0.2 ? 1 : 0.4); if (p.y < -0.5) p.y = -0.5; }), (c, p) => c.copy(leather).lerp(dark, 0.7 * smooth(0.02, -0.06, p.y)), mat([0, 0.078, 0.082]));
    add(matte, lock([[0, 0.215, -0.034], [0, 0.13, -0.036], [0, 0.045, -0.02]], (t) => 0.084 + 0.012 * t, { sides: s(12, 7), steps: s(7, 5), start: false }), leather);
    add(matte, ring(0.088, 0.026, s(16), 7, (a) => ({ y: 0.012 * Math.cos(a + 0.5) })), mix(leather, "#ffe2b0", 0.45), mat([0, 0.208, -0.034]));
    add(gloss, blob(0.026, 0.021, 0.014, 8, 6), hot("#ffc53d", 1.1), mat([e * 0.082, 0.12, 0.012], [0, e * 1.2, 0]));
    const topY = (b.hemY + 0.16) / k;
    add(matte, lock([[0, topY, -0.03], [0, 0.18, -0.034]], () => 0.058, { sides: s(9, 6), steps: Math.max(5, Math.round((topY - 0.18) / 0.035)), start: false, end: false, crisp: true }), (c, p) => c.copy(sock[Math.floor(p.y / 0.045) & 1]), mat(), true);
  }
}

/** Sash over the left shoulder and a medal with the guild's animal in relief. */
function guild({ matte, gloss, s }: Kit, b: Body, id: string, on: (a: number, h: number, lift: number) => P3, bind: Bind) {
  const [one, two] = GUILD_COLORS[id];
  const run = (a: number) => 0.33 - 0.25 * Math.sin(a) + 0.02 * Math.sin(a * 2);
  const band = (w: number, lift: number, c: string) => matte.add(grid(s(40), 5, (u, v, o) => {
    const a = u * Math.PI * 2, t = v * 2 - 1; robeAt(b, a, run(a) + t * w, lift + 0.012 * Math.sqrt(1 - t * t * 0.98), o);
  }, true), c, bind);
  band(0.098, 0.03, one); band(0.066, 0.037, two);
  // Knot and two tails at the hip.
  const hip = -1.25;
  for (const [da, len] of [[-0.1, 0.2], [0.14, 0.27]]) matte.add(lock([on(hip, run(hip) + 0.03, 0.05), on(hip + da * 0.7, run(hip) + len * 0.55, 0.06), on(hip + da, run(hip) + len, 0.05)], (t) => 0.03 + 0.03 * t, { sides: s(8, 6), steps: s(8, 5), flat: 0.35, face: [Math.sin(hip), 0, Math.cos(hip)], end: false }), (c, _p, _u, v) => c.set(v > 0.8 ? one : two), bind, { crisp: true });
  matte.add(blob(0.058, 0.05, 0.036, s(10), 7), one, bind, { at: robeFrame(b, hip, run(hip) + 0.02, 0.05) });
  badge({ matte, gloss, s }, id, robeFrame(b, -0.2, run(-0.2) - 0.02, 0.058), bind, 1);
}

export function badge({ matte, gloss, s }: Pick<Kit, "matte" | "gloss" | "s">, id: string, at: ReturnType<typeof mat>, bind: Bind, size: number) {
  const [one, two] = GUILD_COLORS[id], put = (g: BufferGeometry, c: Paint, p: P3 = [0, 0, 0], r: P3 = [0, 0, 0], shiny = false) => (shiny ? gloss : matte).add(g, c, bind, { at: at.clone().multiply(mat([0, 0, 0], [0, 0, 0], size)).multiply(mat(p, r)) });
  const R = 0.108, eye = (x: number, y: number, z: number, r = 0.011) => put(blob(r, r * 1.2, r * 0.7, 7, 5), "#1d0d2e", [x, y, z], [0, 0, 0], true);
  put(ring(R, 0.017, s(26), 7, (a) => ({ r: 1 + 0.025 * Math.cos(a * 8) })), hot("#ffc53d", 1.15), [0, 0, 0.004], [Math.PI / 2, 0, 0], true);
  if (id === "guild-cinderfox") {
    put(blob(R, R, 0.02, s(20), 6), two);
    // Wide-cheeked fox with ears like two candle flames.
    put(blob(0.068, 0.05, 0.034, s(14), 9, (p) => { p.x *= 1 + 0.25 * smooth(-0.4, 0.3, p.y) - 0.45 * smooth(-0.1, -1, p.y); }), one, [0, -0.012, 0.022]);
    for (const e of [1, -1]) {
      put(lock([[e * 0.036, 0.012, 0.026], [e * 0.06, 0.05, 0.026], [e * 0.052, 0.084, 0.026], [e * 0.066, 0.104, 0.026]], (t) => 0.027 * (1 - 0.8 * t), { sides: 7, steps: 7 }), (c, _p, _u, v) => c.set(one).lerp(new Color("#ffe07a"), smooth(0.45, 0.9, v)));
      put(blob(0.034, 0.02, 0.016, 8, 6), "#fff3dc", [e * 0.036, -0.026, 0.043], [0, 0, e * 0.4]);
      eye(e * 0.03, 0.004, 0.056);
    }
    put(blob(0.012, 0.01, 0.01, 7, 5), "#1d0d2e", [0, -0.044, 0.055], [0, 0, 0], true);
  } else if (id === "guild-mossbear") {
    put(blob(R, R, 0.02, s(20), 6), two);
    for (const e of [1, -1]) { put(blob(0.028, 0.028, 0.018, 9, 7), one, [e * 0.056, 0.05, 0.02]); put(blob(0.014, 0.014, 0.01, 7, 5), "#5a8f2a", [e * 0.056, 0.05, 0.034]); eye(e * 0.029, 0.012, 0.056); }
    put(blob(0.076, 0.066, 0.036, s(14), 9), one, [0, -0.004, 0.02]);
    put(blob(0.034, 0.026, 0.018, 9, 7), "#f3ffd0", [0, -0.024, 0.05]);
    put(blob(0.015, 0.011, 0.01, 7, 5), "#1d0d2e", [0, -0.013, 0.067], [0, 0, 0], true);
    // Moss tuft and a sprout on top.
    for (let i = -1; i < 2; i++) put(blob(0.021, 0.021, 0.016, 7, 5), "#6fb52e", [i * 0.024, 0.058 - Math.abs(i) * 0.006, 0.034]);
    put(lock([[0, 0.06, 0.04], [0.004, 0.086, 0.042], [0.03, 0.104, 0.042]], (t) => 0.007 + 0.016 * Math.sin(t * Math.PI) * t, { sides: 6, steps: 6 }), "#d8ff7a");
  } else if (id === "guild-moonhare") {
    put(blob(R, R, 0.02, s(20), 6), mix(one, "#5a3fa8", 0.55));
    // The hare is curled inside its own crescent.
    put(lock([-2.5, -1.7, -0.9, -0.1, 0.7].map((a): P3 => [Math.cos(a) * 0.076, Math.sin(a) * 0.076 + 0.004, 0.018]), (t) => 0.004 + 0.022 * Math.sin(t * Math.PI), { sides: 7, steps: 12 }), hot("#ffe07a", 1.1), [0, 0, 0], [0, 0, 0], true);
    put(blob(0.05, 0.045, 0.032, s(12), 8), two, [0, -0.014, 0.024]);
    put(lock([[0.018, 0.016, 0.026], [0.028, 0.06, 0.026], [0.026, 0.108, 0.026]], (t) => 0.013 + 0.012 * Math.sin(t * Math.PI), { sides: 7, steps: 7 }), two);
    put(lock([[-0.018, 0.016, 0.026], [-0.032, 0.06, 0.028], [-0.06, 0.078, 0.032], [-0.082, 0.062, 0.034]], (t) => 0.013 + 0.012 * Math.sin(t * Math.PI), { sides: 7, steps: 8 }), two);
    for (const e of [1, -1]) { eye(e * 0.021, -0.008, 0.053); put(blob(0.011, 0.007, 0.006, 6, 4), "#ff9db8", [e * 0.034, -0.026, 0.047]); }
    put(blob(0.008, 0.006, 0.006, 6, 4), "#ff7f9c", [0, -0.022, 0.056]);
  } else {
    put(blob(R, R, 0.02, s(20), 6), mix(two, "#ffd08a", 0.12));
    // Fat whale, tail up, blowing a bolt.
    put(blob(0.074, 0.05, 0.034, s(14), 9, (p) => { p.y *= 1 + 0.22 * p.x; }), one, [0.008, -0.024, 0.02]);
    put(blob(0.055, 0.024, 0.024, 10, 6), "#eafff8", [0.018, -0.046, 0.031]);
    put(lock([[-0.05, -0.024, 0.022], [-0.082, 0.0, 0.022], [-0.084, 0.034, 0.024]], (t) => 0.027 * (1 - 0.6 * t), { sides: 7, steps: 6 }), one);
    for (const e of [1, -1]) put(blob(0.024, 0.0115, 0.012, 7, 5), one, [-0.084 + e * 0.016, 0.044, 0.026], [0, 0, e * 0.55]);
    eye(0.05, -0.014, 0.047, 0.012);
    put(lock([[0.018, 0.028, 0.024], [0.04, 0.052, 0.026], [0.016, 0.056, 0.026], [0.042, 0.098, 0.026]], (t) => 0.0105 * (1.1 - 0.5 * t), { sides: 5, steps: 12 }), hot("#fff27a", 1.4), [0, 0, 0], [0, 0, 0], true);
  }
}
