/** Robes and scarves as drawings. scripts/bake-ui.mjs engraves the dock icons from them. */
import { GUILD_COLORS } from "@/lib/items";
import { BODIES, ROBE_COLORS, rng, type Look, type Outfit } from "@/lib/look";
import { badgeArt, heraldic } from "./gear";
import { BRASS, DUSK, GILT, Ink, LAMP, d, dot, dye, leaf, limb, lineOf, mix, move, patch, wire } from "./ink";

type Body = { h: number; sh: number; waist: number; hem: number; head: number };
const SHAPES: Record<(typeof BODIES)[number], Body> = {
  round: { h: 376, sh: 62, waist: 66, hem: 96, head: 1.06 }, tall: { h: 432, sh: 52, waist: 41, hem: 80, head: 1 },
  tiny: { h: 322, sh: 47, waist: 42, hem: 72, head: 1.08 }, sturdy: { h: 396, sh: 73, waist: 62, hem: 95, head: 1.02 },
};
const each = (n: number, draw: (i: number, t: number) => string) => Array.from({ length: n }, (_, i) => draw(i, n > 1 ? i / (n - 1) : 0)).join("");
const LEATHER = "#4b3122";
type Kind = "starter" | "plum" | "tide" | "aurum";
const CLOTH: Record<Exclude<Kind, "starter">, [main: string, trim: string, boot: string]> = { plum: ["#46303f", "#a08a68", "#4b3122"], tide: ["#2c4c52", "#a9b0a0", "#26292d"], aurum: ["#8c6630", "#d3a55c", "#3d211e"] };
const TRIMS = ["#a87b3c", "#9a8a68", "#a08a68", "#4e3a2a", "#a87b3c", "#8a7448"];

const place = (look: Look) => {
  const b = SHAPES[BODIES[look.body]], headY = -(b.h - 47 * b.head), shY = headY + 46 * b.head + 15, waistY = shY - shY * 0.37;
  return { b, headY, shY, waistY, hemY: -13 };
};
const kindOf = (o: Outfit): Kind => (o.robe === "robe-plum" ? "plum" : o.robe === "robe-tidesilk" ? "tide" : o.robe === "robe-aurum" ? "aurum" : "starter");

type Garment = { back: string; body: string; /** Goes over the sleeves. */ mantle: string; arm: (e: number, elbow: readonly [number, number], wrist: readonly [number, number]) => string; main: string; trim: string };
function garment(k: Ink, look: Look, outfit: Outfit): Garment {
  const { b, shY, waistY, hemY } = place(look), { sh, waist, hem } = b, kind = kindOf(outfit), r = rng(`folds${look.body}${kind}`);
  const [main, trim, boot] = kind === "starter" ? [dye(ROBE_COLORS[look.robe], "wool"), TRIMS[look.robe], LEATHER] : CLOTH[kind];
  const guild = outfit.guild ? GUILD_COLORS[outfit.guild] as [string, string] | undefined : undefined, silk = kind === "tide" || kind === "aurum";
  const hemLine = (t: number) => hemY + Math.sin(t * 19) * 3.500 - (1 - Math.abs(t * 2 - 1)) * -6;
  const bell = d`M-15 ${shY - 12}Q${-sh * 0.72} ${shY - 6} ${-sh} ${shY + 14}C${-sh * 1.06} ${shY + 50} ${-waist * 1.04} ${waistY - 34} ${-waist} ${waistY}C${-waist * 1.2} ${waistY + 74} ${-hem * 0.95} ${hemY - 76} ${-hem} ${hemLine(0)}` + Array.from({ length: 24 }, (_, i) => d`L${-hem + (hem * 2 * (i + 1)) / 24} ${hemLine((i + 1) / 24)}`).join("") + d`C${hem * 0.95} ${hemY - 76} ${waist * 1.2} ${waistY + 74} ${waist} ${waistY}C${waist * 1.04} ${waistY - 34} ${sh * 1.06} ${shY + 50} ${sh} ${shY + 14}Q${sh * 0.72} ${shY - 6} 15 ${shY - 12}Z`;
  /* boots under the hem */
  const boots = [-1, 1].map((e) => k.path(d`M${e * hem * 0.34 - 14} ${hemY - 8}H${e * hem * 0.34 + 14}L${e * hem * 0.34 + 15 + e * 7} -5Q${e * hem * 0.34 + 17 + e * 9} 1 ${e * hem * 0.34 + 10 + e * 7} 1H${e * hem * 0.34 - 11 + e * 7}Q${e * hem * 0.34 - 17 + e * 9} 1 ${e * hem * 0.34 - 15 + e * 7} -5Z`, boot, 1) + wire(d`M${e * hem * 0.34 - 14 + e * 7} -2H${e * hem * 0.34 + 15 + e * 7}`, "#0d0b0a", 1.600)).join("");
  let s = k.path(bell, main, 1.300, k.along([[0, mix(main, DUSK, 0.8)], [0.3, mix(main, DUSK, 0.5)], [0.6, main], [0.84, mix(main, LAMP, silk ? 0.4 : 0.24)], [1, mix(main, DUSK, 0.35)]], -hem, 0, hem, -30));
  /* folds: gathered at the belt, opening to the hem */
  let deep = "", lit = "", hot = "";
  for (let i = 0; i < 13; i++) {
    const t = i / 12, u = t * 2 - 1 + (r() - 0.5) * 0.08, x0 = u * waist * 0.9, x1 = u * hem * 0.96, y0 = waistY + 4 + r() * 22, w = 4 + r() * 4.500, y1 = hemLine(t) - 2;
    deep += leaf(x0, y0, x1, y1, w, (r() - 0.5) * 5); (u > 0 ? (hot += leaf(x0 + 4, y0 + 10, x1 + 6, y1 - 4, w * 0.4)) : (lit += leaf(x0 + 4, y0 + 10, x1 + 6, y1 - 4, w * 0.4)));
  }
  for (let i = 0; i < 7; i++) { const u = (i / 6) * 2 - 1; deep += leaf(u * sh * 0.74, shY + 26 + Math.abs(u) * 12 + r() * 12, u * waist * 0.72, waistY - 3, 3 + r() * 2.500, u * 5); }
  for (const e of [-1, 1]) deep += leaf(e * sh * 0.86, shY + 34, e * waist * 0.62, shY + 56 + r() * 10, 4, e * 4);
  s += patch(deep, mix(main, "#050609", 0.82), 0.62) + patch(lit, mix(main, LAMP, 0.22), 0.4) + patch(hot, mix(main, LAMP, silk ? 0.78 : 0.5), silk ? 0.62 : 0.42);
  if (silk) { let q = ""; for (let i = 0; i < 16; i++) { const y = waistY + 30 + r() * (hemY - waistY - 90), x = (r() * 1.3 - 0.65) * (waist + ((hem - waist) * (y - waistY)) / (hemY - waistY)); q += leaf(x, y, x * 1.06 + 3, y + 26 + r() * 22, 1.500, 5); } s += patch(q, kind === "tide" ? "#a9c4bf" : "#ffe3a6", 0.42); }
  /* woven borders */
  const hemBand = (dy: number, w: number, c: string, o = 1) => wire(`M${Array.from({ length: 25 }, (_, i) => d`${(-1 + i / 12) * (hem - 2.500 + dy * 0.12)} ${hemLine(i / 24) + dy}`).join("L")}`, c, w, o);
  s += hemBand(-7, 10, mix(trim, DUSK, 0.52)) + hemBand(-11, 1.200, mix(trim, LAMP, 0.3), 0.8) + hemBand(-3, 1.200, mix(trim, LAMP, 0.3), 0.7) + each(24, (i, t) => { const x = (t * 2 - 1) * hem * 0.95, y = hemLine(t) - 7; return kind === "starter" ? wire(d`M${x - 2.500} ${y + 2}l2.500 -4l2.500 4`, mix(trim, LAMP, 0.35), 0.900, 0.8) : dot(x, y, 1.500, mix(trim, LAMP, 0.45), 0.8); });
  const front = (x: number, w: number, c: string, o = 1) => wire(d`M${4 + x} ${shY + 8}Q${7 + x} ${waistY} ${4 + x * 1.300} ${waistY + 40}T${10 + x * 1.800} ${hemY - 6}`, c, w, o);
  s += front(-3, 5, "#07070a", 0.7) + front(0, 8, mix(trim, DUSK, 0.46)) + front(-3, 1, mix(trim, LAMP, 0.35), 0.7) + front(3, 1, mix(trim, LAMP, 0.45), 0.9);
  if (kind === "plum") s += [0.12, 0.34, 0.56, 0.78].map((t) => { const y = shY + 22 + (waistY + 60 - shY) * t; return wire(d`M-13 ${y}Q-2 ${y - 5} 5 ${y}Q14 ${y + 4} 23 ${y - 1}`, lineOf("#8a7452"), 4) + wire(d`M-13 ${y}Q-2 ${y - 5} 5 ${y}Q14 ${y + 4} 23 ${y - 1}`, "#a89068", 2.400) + k.path(limb([[-1, y - 7, 2.600], [5, y, 3.400], [10, y + 7, 2.400]]), "#6a4a2c", 0.8); }).join("");
  else s += [0.1, 0.42, 0.74].map((t) => { const y = shY + 26 + (waistY - 20 - shY) * t; return k.path(d`M-6 ${y - 4}H15L18 ${y}L15 ${y + 4}H-6L-9 ${y}Z`, BRASS, 0.800, k.metal(kind === "aurum" ? GILT : BRASS)) + dot(4.500, y, 1.700, "#3a2813"); }).join("");
  /* belt, buckle, pouch and keys */
  const belt = (o: number) => d`M${-waist * 1.0} ${waistY - 5 + o}Q0 ${waistY + 9 + o} ${waist * 1.0} ${waistY - 5 + o}`;
  s += wire(belt(3), "#050506", 11, 0.5) + wire(belt(0), lineOf(LEATHER), 10.500) + wire(belt(0), LEATHER, 8.500) + wire(belt(-3), "#8a6038", 0.900, 0.8) + wire(belt(3), "#8a6038", 0.700, 0.6);
  s += d`<rect x="-10" y="${waistY - 6}" width="17" height="15" rx="2" fill="none" stroke="${lineOf(BRASS)}" stroke-width="4.600"/><rect x="-10" y="${waistY - 6}" width="17" height="15" rx="2" fill="none" stroke="${k.metal(GILT)}" stroke-width="3"/>` + wire(d`M-2 ${waistY + 1.500}H8`, GILT, 1.800);
  s += k.path(d`M${-waist * 0.74} ${waistY + 3}H${-waist * 0.74 + 24}L${-waist * 0.74 + 26} ${waistY + 30}Q${-waist * 0.74 + 12} ${waistY + 37} ${-waist * 0.74 - 2} ${waistY + 30}Z`, "#5a3a26", 1) + k.path(d`M${-waist * 0.74 - 1} ${waistY + 3}H${-waist * 0.74 + 25}Q${-waist * 0.74 + 24} ${waistY + 19} ${-waist * 0.74 + 12} ${waistY + 20}Q${-waist * 0.74} ${waistY + 19} ${-waist * 0.74 - 1} ${waistY + 3}Z`, LEATHER, 0.900) + dot(-waist * 0.74 + 12, waistY + 17, 2, GILT);
  s += [0, 1, 2].map((i) => move(waist * 0.56 + i * 3, waistY + 4, wire("M0 0V17M0 17h3.500M0 13h2.500", "#6a6458", 1.500) + d`<circle cx="0" cy="-1" r="2.600" fill="none" stroke="#8a8272" stroke-width="1.200"/>`, 1, -10 + i * 11)).join("");
  /* mantle over the shoulders */
  const cape = d`M-17 ${shY - 13}Q${-sh * 0.78} ${shY - 10} ${-sh * 1.09} ${shY + 16}Q${-sh * 1.12} ${shY + 34} ${-sh * 0.95} ${shY + 45}Q${-sh * 0.4} ${shY + 50} 2 ${shY + 40}Q${sh * 0.42} ${shY + 50} ${sh * 0.96} ${shY + 45}Q${sh * 1.12} ${shY + 34} ${sh * 1.09} ${shY + 16}Q${sh * 0.78} ${shY - 10} 17 ${shY - 13}Z`, wrap = mix(main, silk ? LAMP : DUSK, 0.18);
  const under = s; s = patch(cape, "#040507", 0.42).replace("<path", '<path transform="translate(-2 6)"') + k.path(cape, wrap, 1.200) + patch(each(8, (i, t) => leaf((t * 2 - 1) * 24, shY - 8, (t * 2 - 1) * sh * 0.98, shY + 42, 3.200, (t * 2 - 1) * -5)), "#050609", 0.42) + patch(each(4, (i, t) => leaf(12 + t * 14, shY - 6, sh * (0.34 + t * 0.62), shY + 38, 1.600, -5)), mix(wrap, LAMP, 0.6), 0.42);
  s += wire(d`M${-sh * 0.95} ${shY + 41}Q${-sh * 0.4} ${shY + 46} 2 ${shY + 36}Q${sh * 0.42} ${shY + 46} ${sh * 0.96} ${shY + 41}`, mix(trim, DUSK, 0.35), 5) + wire(d`M${-sh * 0.95} ${shY + 39}Q${-sh * 0.4} ${shY + 44} 2 ${shY + 34}Q${sh * 0.42} ${shY + 44} ${sh * 0.96} ${shY + 39}`, mix(trim, LAMP, 0.42), 1, 0.8);
  if (guild) {
    const [one, two] = heraldic(...guild), sash = d`M${sh * 0.72} ${shY + 2}Q${sh * 0.2} ${shY + 52} ${-waist * 0.94} ${waistY - 12}`;
    s += wire(sash, "#050506", 20, 0.4) + wire(sash, lineOf(two), 18) + wire(sash, two, 16) + wire(sash, mix(one, DUSK, 0.12), 5.500) + wire(sash, "#0a0908", 16, 0.2) + move(-sh * 0.1, shY + 52, badgeArt(k, outfit.guild as string, guild), 0.56);
  }
  /* high collar and clasp */
  s += k.path(d`M-19 ${shY - 16}Q-26 ${shY - 2} -20 ${shY + 8}Q-6 ${shY + 18} 2 ${shY + 12}Q8 ${shY + 18} 21 ${shY + 8}Q26 ${shY - 2} 19 ${shY - 16}Q10 ${shY + 2} 0 ${shY + 3}Q-10 ${shY + 2} -19 ${shY - 16}Z`, mix(main, trim, 0.22), 1.100) + wire(d`M-19 ${shY - 14}Q-10 ${shY + 5} 0 ${shY + 6}Q10 ${shY + 5} 19 ${shY - 14}`, mix(trim, LAMP, 0.3), 1.100, 0.8) + k.egg(2, shY + 13, 5.500, 5.500, kind === "aurum" ? GILT : BRASS, 0.900) + dot(2, shY + 13, 2.800, kind === "aurum" ? "#6d241e" : "#2c2017") + dot(3, shY + 12, 0.900, "#ffe9bf");

  const arm: Garment["arm"] = (e, [ex, ey], [wx, wy]) => {
    const sx = e * sh * 0.84, sy = shY + 24, pts = [[sx, sy, 17], [(sx + ex) / 2, (sy + ey) / 2, 17.500], [ex, ey, 17], [(ex + wx) / 2, (ey + wy) / 2, 17.500], [wx, wy, 21]] as const;
    const l = Math.hypot(wx - ex, wy - ey) || 1, ux = (wx - ex) / l, uy = (wy - ey) / l, nx = -uy, ny = ux, sleeve = limb(pts, false), t = r();
    const cuff = (back: number, half: number) => d`M${wx - ux * back + nx * half} ${wy - uy * back + ny * half}Q${wx - ux * (back - 5)} ${wy - uy * (back - 5)} ${wx - ux * back - nx * half} ${wy - uy * back - ny * half}`;
    return k.path(sleeve, main, 1.200, k.along([[0, mix(main, DUSK, e < 0 ? 0.74 : 0.4)], [0.55, mix(main, DUSK, e < 0 ? 0.36 : 0)], [0.86, mix(main, LAMP, e < 0 ? 0.12 : 0.36)], [1, mix(main, DUSK, 0.3)]], ex - 20, ey, ex + 20, ey - 6))
      + patch(leaf(sx + 6 * e, sy + 14, ex - nx * 4, ey - 3, 3, 5) + leaf(sx - 6 * e, sy + 18, ex + nx * 8, ey + 4, 3.400, -4) + leaf(ex - nx * 13, ey - 8, ex + nx * (6 + t * 5), ey + 2, 2.600, 4) + leaf(ex + nx * 8, ey + 4, wx + nx * 11 - ux * 9, wy + ny * 11 - uy * 9, 3, 3) + leaf(ex - nx * 3, ey + 6, wx - nx * 6 - ux * 9, wy - ny * 6 - uy * 9, 2.600, -3), "#050609", 0.5)
      + patch(leaf(sx + 9, sy + 10, ex + 9, ey - 6, 1.800, 3) + leaf(ex + 7, ey + 8, wx + 10 - ux * 12, wy - uy * 12, 1.600, 3), mix(main, LAMP, 0.6), e < 0 ? 0.2 : 0.42)
      + d`<ellipse cx="${wx}" cy="${wy}" rx="21" ry="6.500" fill="#08080a" transform="rotate(${(Math.atan2(ny, nx) * 180) / Math.PI} ${wx} ${wy})"/>` + wire(cuff(4, 20), mix(trim, DUSK, 0.4), 7) + wire(cuff(7.500, 19.500), mix(trim, LAMP, 0.35), 1, 0.8) + wire(cuff(1, 20), mix(trim, LAMP, 0.35), 1, 0.7);
  };
  return { back: boots, body: under, mantle: s, arm, main, trim };
}

function scarfArt(k: Ink, id: string, sh: number, y: number): string {
  const aurora = id === "scarf-aurora", base = aurora ? "#33383f" : "#a89878", tx = sh * 0.34;
  const loop = [[-sh * 0.6, y - 4, 9], [-sh * 0.42, y + 9, 12], [0, y + 18, 13], [sh * 0.42, y + 9, 12], [sh * 0.6, y - 4, 9]] as const, back = [[-sh * 0.56, y - 8, 8], [0, y - 18, 9], [sh * 0.56, y - 8, 8]] as const;
  const tail = [[tx - 6, y + 14, 9], [tx + 4, y + 44, 11], [tx - 3, y + 82, 11.500], [tx + 3, y + 122, 12]] as const, tail2 = [[tx - 16, y + 16, 8], [tx - 20, y + 44, 10], [tx - 13, y + 72, 10.500], [tx - 17, y + 96, 11]] as const;
  const bars = (p: readonly (readonly [number, number, number])[], n: number, across: boolean) => each(n, (i) => {
    const t = ((i + 0.5) / n) * (p.length - 1), j = Math.min(p.length - 2, Math.floor(t)), u = t - j, x = p[j][0] + (p[j + 1][0] - p[j][0]) * u, yy = p[j][1] + (p[j + 1][1] - p[j][1]) * u, w = p[j][2] - 0.8, c = aurora ? ["#5f8a74", "#4f6f7a", "#7d8a70", "#3f5f5a"][i % 4] : "#5a2a26", lean = across ? 1 : -4;
    return across ? wire(d`M${x - w} ${yy - 1}Q${x} ${yy + 3} ${x + w} ${yy - 1}`, c, aurora ? 4 : 7.500, aurora ? 0.85 : 1) : wire(d`M${x + lean} ${yy - w}Q${x + 2} ${yy} ${x - lean} ${yy + w}`, c, aurora ? 4 : 7.500, aurora ? 0.85 : 1);
  });
  /* knit: rows of tiny v's */
  const knit = (x0: number, y0: number, x1: number, y1: number, w: number) => { let a = "", b = ""; const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 4); for (let i = 0; i < n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, q = y0 + (y1 - y0) * t; for (let c = -w; c <= w; c += 4) { const p = d`M${x + c - 1.500} ${q}l1.500 2l1.500 -2`; if (c > 1) b += p; else a += p; } } return wire(a, "#0d0d10", 0.700, 0.45) + wire(b, "#ffe0ae", 0.600, 0.32); };
  const piece = (p: readonly (readonly [number, number, number])[], n: number, across: boolean) => k.path(limb(p, false), base, 1.100) + bars(p, n, across) + patch(limb(p.map(([x, q, w]) => across ? [x - w * 0.62, q, w * 0.36] as const : [x, q + w * 0.6, w * 0.38] as const), false), "#050609", 0.45);
  const fringe = (x: number, q: number) => each(7, (i) => wire(d`M${x - 9 + i * 3} ${q}l${(i % 3) - 1} 10`, i % 2 ? mix(base, DUSK, 0.3) : aurora ? "#5f8a74" : "#5a2a26", 1.800));
  return k.path(limb(back, false), mix(base, DUSK, 0.55), 1) + fringe(tx - 17, y + 96) + piece(tail2, 5, true) + fringe(tx + 3, y + 122) + piece(tail, 7, true) + knit(tx, y + 26, tx + 1, y + 118, 7) + piece(loop, 8, false) + knit(-sh * 0.36, y + 8, sh * 0.36, y + 10, 5) + k.path(d`M${tx - 14} ${y + 2}Q${tx} ${y - 4} ${tx + 8} ${y + 8}Q${tx + 6} ${y + 26} ${tx - 8} ${y + 27}Q${tx - 20} ${y + 20} ${tx - 14} ${y + 2}Z`, base, 1.100) + wire(d`M${tx - 11} ${y + 6}Q${tx - 6} ${y + 16} ${tx - 8} ${y + 24}M${tx + 1} ${y + 3}Q${tx + 4} ${y + 14} ${tx - 1} ${y + 25}`, aurora ? "#5f8a74" : "#5a2a26", 4.500);
}

/** A robe or a scarf on its own, on an oak stand, for the shop shelves. Fits a box 220 wide and 330 tall, hem at the origin. */
export function hangingArt(k: Ink, id: string): string {
  const look: Look = { body: 1, skin: 0, hair: 0, hairColor: 0, face: 0, robe: 0 }, { shY } = place(look), oak = "#5a3f2a";
  const stand = k.path(limb([[0, shY - 34, 4], [0, 4, 5]]), oak, 1) + k.egg(0, shY - 38, 8, 9, oak, 1) + k.path(limb([[-44, shY + 6, 3], [0, shY - 8, 5], [44, shY + 6, 3]]), oak, 1) + k.path("M-34 8Q0 -6 34 8L30 12H-30Z", oak, 1);
  if (id.startsWith("scarf")) return stand + scarfArt(k, id, 62, shY + 2);
  const g = garment(k, look, { robe: id }), y = shY + 146;
  return stand + g.body + g.arm(-1, [-68, shY + 80], [-60, y]) + g.arm(1, [68, shY + 80], [60, y]) + g.mantle;
}
