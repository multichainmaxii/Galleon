/** The painted wizard: same bodies, hair, faces and wardrobe as the 3D avatar, as one SVG group under one lantern. */
import { GUILD_COLORS } from "@/lib/items";
import { BODIES, FACES, HAIRS, HAIR_COLORS, ROBE_COLORS, SKINS, rng, type Look, type Outfit } from "@/lib/look";
import { badgeArt, hatArt, heraldic, petArt, wandArt } from "./gear";
import { BRASS, DUSK, GILT, Ink, LAMP, d, dot, dye, flip, leaf, limb, lineOf, mix, move, patch, wire } from "./ink";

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

/** A closed or half-open hand hanging from a cuff, or gripping something upright at the origin. */
const fingers = (skin: string, grip: boolean) => grip
  ? each(4, (i) => { const y = -9.500 + i * 6; return dot(-6.500, y + 0.500, 3.600, lineOf(skin)) + wire(d`M-6 ${y + 0.600}H5.500`, lineOf(skin), 7) + wire(d`M-6 ${y}H5`, mix(skin, DUSK, 0.18), 5.400) + wire(d`M-2 ${y - 1.200}H5`, mix(skin, LAMP, 0.35), 1.600, 0.8); }) + wire("M7 10Q12 0 3 -12", lineOf(skin), 7.500) + wire("M7 10Q11.500 0 3 -12", skin, 5.800) + wire("M9.500 4Q10.500 -2 5 -9", mix(skin, LAMP, 0.45), 1.500, 0.8)
  : each(4, (i) => { const x = -6 + i * 4, l = [15, 18, 17, 13][i]; return wire(d`M${x} 6Q${x - 1} ${l * 0.7} ${x + 1} ${l + 5}`, lineOf(skin), 5.600) + wire(d`M${x} 6Q${x - 1} ${l * 0.7} ${x + 1} ${l + 4.500}`, mix(skin, DUSK, 0.32 - i * 0.09), 4.200) + wire(d`M${x + 1} 8Q${x} ${l * 0.7} ${x + 1.800} ${l + 1}`, mix(skin, LAMP, 0.3), 1, 0.6); }) + wire("M8 4Q13 10 9 17", lineOf(skin), 6) + wire("M8 4Q12.500 10 9 16", skin, 4.600);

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

/** Feet at the origin. Roughly 420 tall and 420 wide with everything on. */
export function wizardArt(k: Ink, look: Look, outfit: Outfit): string {
  const { b, headY, shY, waistY } = place(look), { sh, hem, waist } = b, g = garment(k, look, outfit), skin = dye(SKINS[look.skin], "skin");
  const perch = outfit.pet === "pet-owl", reach = Math.max(sh * 1.05, waist);
  /* wand hand, and the other */
  const wx = -reach - 44, wy = shY + 74;
  const right = outfit.wand
    ? g.arm(-1, [-reach - 24, shY + 98], [wx + 11, wy + 9]) + move(wx, wy, k.egg(1, 1, 9, 12, skin, 1) + move(0, 0, outfit.wand === "wand-tidebell" || outfit.wand === "wand-bramble" ? flip(wandArt(k, outfit.wand)) : wandArt(k, outfit.wand), 0.86, -9) + fingers(skin, true))
    : move(-reach - 11, waistY + 52, fingers(skin, false)) + g.arm(-1, [-reach - 13, shY + 74], [-reach - 11, waistY + 50]);
  const px = reach + 56, left = perch
    ? move(px - 8, shY + 74, k.egg(2, 2, 12, 9, skin, 1)) + g.arm(1, [reach + 18, shY + 92], [px - 14, shY + 78]) + move(px - 2, shY + 72, k.path(limb([[-20, 4, 9], [0, 3, 10], [14, 4, 8]]), LEATHER, 1) + petArt(k, "pet-owl"), 0.84)
    : move(reach + 11, waistY + 52, flip(fingers(skin, false))) + g.arm(1, [reach + 13, shY + 74], [reach + 11, waistY + 50]);
  const pet = !outfit.pet || perch ? "" : outfit.pet === "pet-moonmoth" ? move(reach + 76, headY + 18, petArt(k, outfit.pet), 0.72, 10) : move(hem + 46, 6, petArt(k, outfit.pet), 0.94);
  const shade = d`<ellipse cx="-14" cy="0" rx="${hem * 1.3}" ry="13" fill="${k.halo("#020203", 0.95)}"/><ellipse cx="-6" cy="0" rx="${hem * 0.96}" ry="8" fill="#020203" fill-opacity=".6"/>` + (pet && outfit.pet !== "pet-moonmoth" ? d`<ellipse cx="${hem + 42}" cy="6" rx="56" ry="9" fill="${k.halo("#020203", 0.95)}"/>` : "");
  const neck = k.path(d`M-14 ${headY + 24}V${shY + 2}Q0 ${shY + 14} 14 ${shY + 2}V${headY + 24}Z`, mix(skin, "#1a0e10", 0.5), 0.8);
  const { back, front } = head(k, look, outfit, skin);
  return `${shade}${move(0, headY, back, b.head)}${g.back}${neck}${g.body}${left}${right}${g.mantle}${outfit.scarf ? scarfArt(k, outfit.scarf, sh, shY) : ""}${move(0, headY, front, b.head)}${pet}`;
}

type Mark = readonly [x0: number, y0: number, x1: number, y1: number, w: number, bend: number];
/** Hair laid lock over lock: dark first, then its own colour, then where the lantern catches it. */
const locks = (seed: string, c: string, n: number, one: (t: number, r: () => number) => Mark) => { const r = rng(seed); let a = "", b = "", e = ""; for (let i = 0; i < n; i++) { const t = (i + r() * 0.8) / n, m = one(t, r), p = leaf(...m), q = r() + (m[2] > 4 ? 0.2 : -0.12); if (q < 0.42) a += p; else if (q < 0.8) b += p; else e += p; } return patch(a, mix(c, DUSK, 0.68), 0.75) + patch(b, mix(c, LAMP, 0.14), 0.7) + patch(e, mix(c, LAMP, 0.55), 0.7); };

/** Head in its own space: the eyes sit just above the origin, chin 46 below it. */
function head(k: Ink, look: Look, outfit: Outfit, skin: string): { back: string; front: string } {
  const hair = dye(HAIR_COLORS[look.hairColor], "hair"), style = HAIRS[look.hair], face = FACES[look.face], hatted = !!outfit.hat && outfit.hat !== "hat-comet";
  const cap = (line: string, up = 0) => k.path(d`M-36 4C-43 -34 -26 ${-57 - up} 2 ${-57 - up}C29 ${-57 - up} 43 -34 36 4${line}Z`, hair, 1.100);
  const comb = (seed: string, drop: (t: number) => readonly [number, number], n = 46, up = 0) => locks(seed, hair, n, (t, r) => { const [x, y] = drop(t); return [3 + (t - 0.5) * 16, -56 - up + Math.abs(t - 0.5) * 7, x, y, 1.500 + r() * 1.700, (t < 0.5 ? 1 : -1) * (7 + Math.abs(t - 0.5) * 13)]; });
  let back = "", front = "";
  if (style === "none") front = hatted ? "" : patch("M-33 -16C-34 -44 -18 -50 0 -50C18 -50 34 -44 33 -16C28 -34 16 -41 0 -41C-16 -41 -28 -34 -33 -16Z", mix(hair, DUSK, 0.4), 0.3) + k.shine(13, -38, 9, 4.500, 24, 0.24);
  if (style === "bob") {
    back = k.path("M0 -58C-34 -58 -46 -30 -46 0C-46 22 -45 34 -40 42Q-24 47 -14 40H14Q26 47 41 42C45 32 46 20 46 0C46 -30 34 -58 0 -58Z", mix(hair, DUSK, 0.4), 1.100);
    front = cap("L38 40Q32 43 27 38C31 20 32 2 29 -14Q16 -21 0 -20Q-16 -20 -29 -14C-32 2 -31 20 -27 38Q-32 43 -39 40L-36 4") + comb("bob", (t) => { const u = t * 2 - 1; return Math.abs(u) > 0.62 ? [Math.sign(u) * (28 + (Math.abs(u) - 0.62) * 27), 38 + (Math.abs(u) * 7) % 3] : [u * 47, -14 - (1 - u * u) * 6]; }, 60);
  }
  if (style === "curls") {
    const r = rng("curls"), curl = (x: number, y: number, q: number) => k.egg(x, y, q, q * 0.92, hair, 0.900) + wire(d`M${x - q * 0.6} ${y + q * 0.2}A${q * 0.62} ${q * 0.62} 0 1 1 ${x + q * 0.4} ${y + q * 0.42}A${q * 0.36} ${q * 0.36} 0 1 1 ${x - q * 0.1} ${y - q * 0.1}`, mix(hair, DUSK, 0.72), 1.200, 0.8) + wire(d`M${x - q * 0.1} ${y - q * 0.72}A${q * 0.76} ${q * 0.76} 0 0 1 ${x + q * 0.7} ${y - q * 0.1}`, mix(hair, LAMP, 0.6), 1, 0.7);
    back = k.path("M0 -58C-36 -60 -50 -30 -47 0C-46 20 -42 30 -34 34H34C44 28 47 18 47 0C50 -30 36 -60 0 -58Z", mix(hair, DUSK, 0.6), 1) + each(14, (i) => { const e = i % 2 ? 1 : -1, y = -34 + Math.floor(i / 2) * 11; return curl(e * (42 + r() * 6), y, 9 + r() * 2.500); });
    front = each(hatted ? 9 : 26, (i, t) => { const row = hatted ? 0 : i < 9 ? 0 : i < 18 ? 1 : 2, n = row === 2 ? 8 : 9, u = hatted ? t * 2 - 1 : ((i - [0, 9, 18][row]) / (n - 1)) * 2 - 1; return curl(u * [36, 33, 25][row], [-26, -41, -55][row] + u * u * [15, 16, 12][row], 8.500 + r() * 2.200); });
  }
  if (style === "spikes") {
    const spike = (a: number, l: number, w: number) => { const x = Math.sin(a), y = -Math.cos(a); return k.path(leaf(x * 24, -14 + y * 30, x * l * 0.94 + 4, -12 + y * l, w, -4), hair, 0.900) + patch(leaf(x * 27 + 2, -14 + y * 33, x * l * 0.9 + 4, -12 + y * l * 0.94, w * 0.26, -4), mix(hair, LAMP, 0.6), 0.6); };
    back = [-1.9, 1.9, -1.55, 1.5, -1.2, 1.15].map((a, i) => spike(a, 60 + (i % 3) * 5, 13)).join("");
    front = (hatted ? "" : [-0.95, 0.95, -0.62, 0.6, -0.3, 0.28, 0].map((a, i) => spike(a, 64 + (i % 3) * 7, 15)).join("")) + cap("Q34 -14 29 -20L24 -10L19 -27L11 -15L4 -31L-4 -17L-12 -29L-18 -13L-25 -24L-30 -8L-36 4", hatted ? -4 : 0) + comb("spikes", (t) => [(t * 2 - 1) * 32, -20 + Math.sin(t * 24) * 7], 44);
  }
  if (style === "bun") {
    if (!hatted) back = k.path(limb([[-22, -58, 1.600], [30, -86, 1.300]]), "#7d6446", 0.8) + k.egg(4, -69, 18, 15, hair, 1.100) + locks("bun", hair, 18, (t, r) => [4 + Math.cos(t * 6.300) * 15, -69 + Math.sin(t * 6.300) * 12, 4 + Math.cos(t * 6.300 + 2.200) * 8, -69 + Math.sin(t * 6.300 + 2.200) * 7, 1.800 + r(), 5]);
    front = cap("Q36 14 32 20Q31 0 27 -18Q14 -33 2 -33Q-14 -33 -27 -18Q-31 0 -32 20Q-36 14 -36 4") + comb("bunfront", (t) => { const u = t * 2 - 1; return [u * 33, -31 + u * u * 38]; }, 50);
  }
  if (style === "long") {
    back = k.path("M0 -58C-36 -58 -46 -30 -46 0C-46 40 -56 74 -50 116Q-38 126 -26 112L-18 50H18L26 112Q38 126 50 116C56 74 46 40 46 0C46 -30 36 -58 0 -58Z", mix(hair, DUSK, 0.36), 1.100) + locks("longback", hair, 46, (t, r) => { const e = t < 0.5 ? -1 : 1, u = (t % 0.5) * 2; return [e * (30 + u * 14), -20 + r() * 20, e * (26 + u * 26), 84 + r() * 32, 2.200 + r() * 1.500, e * -7]; });
    front = cap("Q40 22 38 40Q33 14 30 -6Q22 -26 7 -35Q-12 -28 -27 -14Q-33 8 -38 40Q-40 22 -36 4") + comb("long", (t) => { const u = t * 2 - 1; return Math.abs(u) > 0.7 ? [Math.sign(u) * (34 + (Math.abs(u) - 0.7) * 12), 34] : [u * 40 + 4, -32 + u * u * 34]; }, 54);
  }
  if (style === "swoop") {
    back = k.path("M-30 -30C-46 -14 -42 14 -34 26L-26 10H26L34 26C42 14 46 -14 30 -30Z", mix(hair, DUSK, 0.45), 1);
    front = cap("Q35 -10 30 -18Q20 -24 8 -24Q-14 -26 -26 -12Q-31 -8 -32 8L-36 4", hatted ? -2 : 0) + (hatted ? "" : k.path("M-37 -16C-50 -50 -20 -78 14 -72C34 -69 42 -56 58 -62C54 -44 36 -34 20 -36C-2 -38 -22 -32 -37 -16Z", hair, 1.100) + locks("swoop", hair, 34, (t, r) => [-36 + t * 12, -20 - t * 34, 22 + t * 34, -38 - t * 22, 1.800 + r() * 1.500, -13 - t * 4])) + comb("swoopfront", (t) => [(t * 2 - 1) * 32, -19 + (t * 2 - 1) ** 2 * 18], 30);
  }

  const skull = "M0 -48C22 -48 35 -33 35 -8C35 12 29 29 15 41Q7 47 0 47Q-7 47 -15 41C-29 29 -35 12 -35 -8C-35 -33 -22 -48 0 -48Z", dark = mix(skin, "#1a0d10", 0.7), ruddy = mix(skin, "#8a2f22", 0.5), warm = mix(skin, "#ffdca4", 0.55);
  let s = [-1, 1].map((e) => k.path(d`M${e * 33} -10Q${e * 43} -14 ${e * 42} -1Q${e * 41} 10 ${e * 33} 12Z`, mix(skin, ruddy, 0.35), 0.900) + wire(d`M${e * 36} -6Q${e * 40} -5 ${e * 37} 5`, dark, 1.200, 0.6)).join("") + k.path(skull, skin, 1.100, k.face(skin));
  /* planes of the face, lamp on the right */
  s += patch("M-35 -10C-35 12 -29 29 -15 41Q-7 47 0 47C-10 38 -16 26 -17 12C-20 4 -20 -14 -26 -30C-32 -24 -35 -18 -35 -10Z", "#120a10", 0.36) + patch("M-27 10Q-20 14 -14 28Q-20 30 -24 26Z", "#120a10", 0.2) + patch("M29 12Q22 16 17 28Q24 26 29 12Z", dark, 0.28)
    + [-1, 1].map((e) => d`<ellipse cx="${e * 14}" cy="-7" rx="11.500" ry="8.500" fill="${k.halo(dark, 0.95)}"/>`).join("") + k.glow(-20, 13, 13, ruddy, 0.5) + k.glow(21, 12, 13, ruddy, 0.6) + d`<ellipse cx="22" cy="5" rx="7" ry="4" fill="${k.halo(warm, 0.8)}" transform="rotate(-20 22 5)"/><ellipse cx="9" cy="-33" rx="16" ry="8" fill="${k.halo(warm, 0.55)}"/>`;
  s += features(k, face, skin, hair, { dark, ruddy, warm });
  front = s + front + (outfit.hat ? patch("M-35 -24Q0 -8 35 -24L34 -10Q0 -2 -34 -10Z", "#08060a", 0.4) + move(0, outfit.hat === "hat-comet" ? -27 : -25, hatArt(k, outfit.hat, 38), 1, outfit.hat === "hat-comet" ? 0 : -3) : "");
  return { back, front };
}

const IRIS: Record<(typeof FACES)[number], string> = { beaming: "#5f7f6a", sly: "#a8762c", dreamy: "#6a7486", gobsmacked: "#5a7688", bearded: "#5f7484", spectacled: "#7a5230" };
function features(k: Ink, face: (typeof FACES)[number], skin: string, hair: string, { dark, ruddy, warm }: { dark: string; ruddy: string; warm: string }): string {
  const open = { beaming: 0.82, sly: 0.62, dreamy: 0.56, gobsmacked: 1.32, bearded: 0.86, spectacled: 0.95 }[face], brow = mix(hair, DUSK, 0.3), my = 27;
  const eyes = [-1, 1].map((e) => {
    const x = e * 14, y = -6, w = 7.800, up = 6.200 * open, lo = 4 * Math.min(1.100, open + 0.12), look = face === "sly" ? 1.800 : 0.500;
    const shape = d`M${x - w} ${y + 0.800}Q${x - w * 0.2} ${y - up * 1.500} ${x + w} ${y - 0.400}Q${x + w * 0.2} ${y + lo * 1.500} ${x - w} ${y + 0.800}Z`, iris = IRIS[face], q = 4.300;
    // The iris is cut to the lids by hand: a clip here would cost a whole canvas for every eye.
    const top = Math.max(-q, -up * 0.92), low = Math.min(q, lo * 0.95), cut = (R: number) => { const a = Math.max(-R * 0.98, top), c = Math.min(R * 0.98, low), xa = Math.sqrt(R * R - a * a), xc = Math.sqrt(R * R - c * c); return d`M${x + look - xa} ${y + a}A${R} ${R} 0 0 0 ${x + look - xc} ${y + c}L${x + look + xc} ${y + c}A${R} ${R} 0 0 0 ${x + look + xa} ${y + a}Z`; };
    return patch(shape, mix("#cfc0a4", skin, 0.12)) + patch(cut(q), mix(iris, DUSK, 0.55)) + patch(cut(q * 0.78), iris) + d`<ellipse cx="${x + look + 0.400}" cy="${y + 1.500}" rx="2.200" ry="1.300" fill="${mix(iris, "#ffe6b0", 0.6)}" fill-opacity=".7"/>` + dot(x + look, y - 0.200, 1.900, "#050405") + dot(x + look + 1.500, y - 1.700, 0.950, "#fff6e0")
      + wire(d`M${x - w - 0.500} ${y + 1}Q${x - w * 0.2} ${y - up * 1.550} ${x + w + 0.800} ${y - 0.800}`, "#120a0a", 2) + wire(d`M${x - w * 0.8} ${y + 2.400}Q${x} ${y + lo * 1.500} ${x + w * 0.9} ${y + 1}`, dark, 0.900, 0.8) + wire(d`M${x - w} ${y - up * 0.9 - 1.500}Q${x} ${y - up * 1.150 - 5} ${x + w} ${y - up * 0.7 - 2}`, dark, 1.100, 0.6)
      + (face === "beaming" || face === "bearded" ? wire(d`M${x + e * 9} ${y + 2}l${e * 5} 2.500M${x + e * 9} ${y - 1}l${e * 5.500} -0.500`, dark, 0.700, 0.55) : "") + (face === "dreamy" || face === "gobsmacked" ? wire(d`M${x + e * 7} ${y - 1.500}l${e * 3.500} -2.500M${x + e * 5} ${y - 3}l${e * 2.500} -3`, "#120a0a", 1.100) : "") + wire(d`M${x - w * 0.6} ${y + 7}Q${x} ${y + 9.500} ${x + w * 0.8} ${y + 6}`, dark, 0.800, 0.35);
  }).join("");
  const lift = { beaming: [0, 0], sly: [2.500, -4.500], dreamy: [-2, -2], gobsmacked: [-6, -6], bearded: [0.500, 0.500], spectacled: [-1.500, -1.500] }[face], bushy = face === "bearded" ? 1.500 : 1;
  const brows = [-1, 1].map((e, i) => { const y = -17 + lift[i], inner = face === "sly" ? 3 : face === "dreamy" || face === "gobsmacked" ? -1.500 : 0.500; return patch(d`M${e * 4.500} ${y + inner}Q${e * 13} ${y - 5.500 * bushy} ${e * 24} ${y + 2.500}Q${e * 13} ${y - 0.500} ${e * 4.500} ${y + inner + 3.200 * bushy}Z`, brow) + each(8, (j, t) => patch(leaf(e * (5 + t * 16), y + inner * (1 - t) + 1.500 - Math.sin(t * 3) * 2.400, e * (9 + t * 16), y - 3 - Math.sin(t * 3) * 1.500 * bushy, 0.700), t > 0.5 && e > 0 ? mix(brow, LAMP, 0.4) : mix(brow, DUSK, 0.4), 0.8)); }).join("");
  const nose = patch("M-4 -10C-5 0 -8 8 -9.500 13Q-8 18 -3 17Q-5 13 -3 8C-2 2 -2 -6 -1 -12Z", "#150b0f", 0.36) + patch("M1.500 -9C1.500 0 2 7 3.500 11Q3 14 0.500 13.500C-0.500 8 -0.500 0 1.500 -9Z", warm, 0.5) + d`<ellipse cx="3" cy="12" rx="4.500" ry="3.800" fill="${k.halo(mix(ruddy, warm, 0.45), 0.8)}"/>` + wire("M-9 13Q-10 17 -6 17.500Q-3 17 -2 18.500Q0 19.500 2.500 18.300Q4 17 6.500 17.300Q10 16.500 8.500 12.500", dark, 1.200, 0.85) + patch("M-6.500 17.200Q-4 15.200 -2 17.800ZM3 17.800Q5 15.200 7 17Z", "#0c0506", 0.8) + dot(4, 10.500, 1.100, "#fff0d0", 0.7);
  const line = "#1c0c0c", lips = mix(ruddy, "#5a201c", 0.3);
  const smile = (w: number, up: number, o = 1) => patch(d`M${-w} ${my - up}Q0 ${my + 3} ${w} ${my - up - 1}Q0 ${my - 3} ${-w} ${my - up}Z`, lips, 0.8) + patch(d`M${-w * 0.62} ${my + 0.500}Q0 ${my + 8} ${w * 0.66} ${my - 0.500}Q0 ${my + 2.500} ${-w * 0.62} ${my + 0.500}Z`, mix(lips, warm, 0.3), 0.85 * o) + wire(d`M${-w} ${my - up}Q0 ${my + 4} ${w} ${my - up - 1}`, line, 1.600) + wire(d`M${-w * 0.5} ${my + 8}Q0 ${my + 10.500} ${w * 0.5} ${my + 7.500}`, dark, 1, 0.4);
  const cheeks = (o: number) => wire("M-12 14Q-18 19 -17 26M12 14Q18.500 19 17.500 25", dark, 1.200, o);
  const mouth = face === "beaming" ? cheeks(0.6) + patch(d`M-14 ${my - 4}Q0 ${my + 1} 14.500 ${my - 5}Q11 ${my + 8} 0 ${my + 8.500}Q-11 ${my + 8} -14 ${my - 4}Z`, "#2a0d0e") + patch(d`M-12 ${my - 3}Q0 ${my + 1.500} 12.500 ${my - 4}Q10 ${my + 2} 0 ${my + 3}Q-9 ${my + 2.500} -12 ${my - 3}Z`, "#d9cba8") + wire(d`M-7 ${my - 1}v3M-2.500 ${my}v3M2.500 ${my}v3M7 ${my - 1.500}v3`, "#7a6a4e", 0.500, 0.7) + wire(d`M-14.500 ${my - 4.500}Q0 ${my + 0.500} 15 ${my - 5.500}`, line, 1.600) + wire(d`M-10 ${my + 6}Q0 ${my + 11.500} 10.500 ${my + 5}`, mix(lips, warm, 0.2), 2.200)
    : face === "gobsmacked" ? patch(d`M0 ${my - 5}Q7.500 ${my - 4} 6.500 ${my + 4}Q5 ${my + 10} 0 ${my + 10}Q-5 ${my + 10} -6.500 ${my + 4}Q-7.500 ${my - 4} 0 ${my - 5}Z`, "#230a0b") + patch(d`M-4.500 ${my - 3}Q0 ${my - 4.500} 4.500 ${my - 3}Q0 ${my - 0.500} -4.500 ${my - 3}Z`, "#d9cba8") + wire(d`M0 ${my - 6}Q8.500 ${my - 5} 7.500 ${my + 4}Q6 ${my + 11} 0 ${my + 11}Q-6 ${my + 11} -7.500 ${my + 4}Q-8.500 ${my - 5} 0 ${my - 6}Z`, lips, 2)
    : face === "sly" ? cheeks(0.4) + move(2, 0, patch(d`M-11 ${my + 2}Q2 ${my + 2.500} 14 ${my - 5}Q2 ${my - 2.500} -11 ${my + 2}Z`, lips, 0.8) + wire(d`M-12 ${my + 1.500}Q3 ${my + 4} 14.500 ${my - 5.500}l1.500 -2`, line, 1.600) + patch(d`M-6 ${my + 4}Q3 ${my + 8} 9 ${my + 1}Q2 ${my + 4} -6 ${my + 4}Z`, mix(lips, warm, 0.3), 0.8))
    : face === "bearded" ? "" : smile(face === "dreamy" ? 9 : 11, face === "dreamy" ? 1.500 : 0.500);
  const beard = face !== "bearded" ? "" : k.path("M-35 2C-33 16 -26 20 -14 20Q0 15 14 20C26 20 33 16 35 2C41 34 32 62 16 82Q8 100 2 104Q-6 98 -14 82C-32 62 -41 34 -35 2Z", hair, 1.100)
    + locks("beard", hair, 96, (t, r) => { const u = t * 2 - 1, y = 12 + r() * 40; return [u * 33, Math.abs(u) > 0.7 ? 4 + r() * 20 : y, u * 17 + (r() - 0.5) * 8, Math.min(102 - Math.abs(u) * 40, y + 34 + r() * 18), 1.600 + r() * 1.500, u * -6]; }) + patch(d`M-8 ${my}Q0 ${my + 5} 9 ${my - 1}Q0 ${my + 1} -8 ${my}Z`, "#230a0b") + wire(d`M-6 ${my + 4}Q0 ${my + 7} 7 ${my + 3}`, lips, 2.200, 0.8)
    + [-1, 1].map((e) => k.path(d`M${e * 0.500} 20Q${e * 12} 17 ${e * 19} 26Q${e * 25} 35 ${e * 31} 32Q${e * 26} 44 ${e * 14} 36Q${e * 5} 31 ${e * 0.500} 26Z`, mix(hair, LAMP, e > 0 ? 0.16 : 0), 0.900) + each(8, (j, t) => patch(leaf(e * (2 + t * 6), 21 + t * 2, e * (14 + t * 13), 29 + t * 6, 1, e * 2.500), j % 2 ? mix(hair, DUSK, 0.6) : mix(hair, LAMP, 0.5), 0.7))).join("");
  const freckles = face === "sly" || face === "gobsmacked" ? [[-20, 8], [-16, 11], [-22, 12], [-12, 9], [17, 9], [21, 11], [24, 8], [14, 11]].map(([x, y]) => dot(x, y, 0.700, ruddy, 0.8)).join("") : "";
  const lens = (x: number) => d`<circle cx="${x}" cy="-5" r="12" fill="#c9d6d4" fill-opacity=".1" stroke="#17110a" stroke-width="3.200"/><circle cx="${x}" cy="-5" r="12" fill="none" stroke="${k.metal(GILT)}" stroke-width="2"/>` + wire(d`M${x + 2} -14Q${x + 8} -12 ${x + 9} -6`, "#fff0cc", 1.500, 0.6) + patch(d`M${x - 8} -2L${x + 1} -14L${x + 5} -14L${x - 6} 2Z`, "#fff0cc", 0.12);
  const glasses = face === "spectacled" ? wire("M-26 -7L-36 -9M26 -7L36 -9M-3 -6Q0 -10 3 -6", "#17110a", 3) + wire("M-26 -7L-36 -9M26 -7L36 -9M-3 -6Q0 -10 3 -6", GILT, 1.700) + lens(-14.500) + lens(14.500) : "";
  return eyes + brows + nose + freckles + mouth + beard + glasses;
}

/** A robe or a scarf on its own, on an oak stand, for the shop shelves. Fits a box 220 wide and 330 tall, hem at the origin. */
export function hangingArt(k: Ink, id: string): string {
  const look: Look = { body: 1, skin: 0, hair: 0, hairColor: 0, face: 0, robe: 0 }, { shY } = place(look), oak = "#5a3f2a";
  const stand = k.path(limb([[0, shY - 34, 4], [0, 4, 5]]), oak, 1) + k.egg(0, shY - 38, 8, 9, oak, 1) + k.path(limb([[-44, shY + 6, 3], [0, shY - 8, 5], [44, shY + 6, 3]]), oak, 1) + k.path("M-34 8Q0 -6 34 8L30 12H-30Z", oak, 1);
  if (id.startsWith("scarf")) return stand + scarfArt(k, id, 62, shY + 2);
  const g = garment(k, look, { robe: id }), y = shY + 146;
  return stand + g.body + g.arm(-1, [-68, shY + 80], [-60, y]) + g.arm(1, [68, shY + 80], [60, y]) + g.mantle;
}

/** Head and shoulders for buttons and pickers, with the square to look at. Far less to draw than the whole figure. */
export function bustArt(k: Ink, look: Look, outfit: Outfit): { art: string; box: string } {
  const { b, headY, shY } = place(look), skin = dye(SKINS[look.skin], "skin"), g = garment(k, look, outfit), { back, front } = head(k, look, outfit, skin), tall = outfit.hat && outfit.hat !== "hat-comet" ? 206 : 164;
  const neck = k.path(d`M-14 ${headY + 24}V${shY + 2}Q0 ${shY + 14} 14 ${shY + 2}V${headY + 24}Z`, mix(skin, "#1a0e10", 0.5), 0.8), chest = patch(d`M${-b.sh} ${shY + 20}H${b.sh}V${shY + 90}H${-b.sh}Z`, mix(g.main, DUSK, 0.5));
  return { art: move(0, headY, back, b.head) + neck + chest + g.mantle + (outfit.scarf ? scarfArt(k, outfit.scarf, b.sh, shY) : "") + move(0, headY, front, b.head), box: d`${-tall / 2} ${shY + 42 - tall} ${tall} ${tall}` };
}

/** How far the drawing reaches from the feet, for fitting it into a picture. */
export function wizardBox(look: Look, outfit: Outfit): { left: number; right: number; up: number } {
  const { b, shY } = place(look), reach = Math.max(b.sh * 1.05, b.waist), style = HAIRS[look.hair], hat = outfit.hat;
  const top = hat === "hat-comet" ? 36 : hat ? 86 : style === "bun" ? 36 : style === "spikes" ? 34 : style === "swoop" ? 28 : 12;
  const right = outfit.pet === "pet-moonmoth" ? reach + 144 : outfit.pet === "pet-owl" ? reach + 92 : outfit.pet ? b.hem + 104 : Math.max(b.hem, reach + 28) + 8;
  return { left: Math.max(b.hem + 6, outfit.wand ? reach + (outfit.wand === "wand-firstlight" ? 100 : 88) : reach + 32), right, up: Math.max(b.h + top, outfit.wand ? -shY + (outfit.wand === "wand-firstlight" ? 100 : 86) : 0) };
}
