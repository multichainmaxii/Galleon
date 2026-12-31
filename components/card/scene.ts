/** The setting for a card: the dark gilded frame, the gems and the bank's coin. */
import { RARITY, type Rarity } from "@/lib/items";
import { capitals } from "./capitals";
import { DUSK, EMBER, GILT, Ink, LAMP, d, dot, leaf, lineOf, mix, move, patch, twinkle, wire } from "./ink";

/** Each rarity is a metal before it is a colour: iron, silver, gold. */
export const FOIL: Record<Rarity, { label: string; metal: string; line: string; gem: string; text: string }> = {
  common: { label: RARITY.common.label, metal: "#7a6a52", line: "#a8946c", gem: "#8a5a34", text: "#c9ad7c" },
  rare: { label: RARITY.rare.label, metal: "#8a9096", line: "#c3cbd0", gem: "#4f6f86", text: "#b9cbd6" },
  legendary: { label: RARITY.legendary.label, metal: "#b98a42", line: "#f0cf8c", gem: "#2f9a62", text: "#f0cf8c" },
};
/** Cabochon, hexagon or eight-point cut: rarity reads from the shape as well as the colour. */
export function gem(k: Ink, rarity: Rarity, r: number): string {
  const c = FOIL[rarity].gem, metal = FOIL[rarity].metal, seat = dot(0, 0, r, lineOf(metal)) + d`<circle r="${r * 0.94}" fill="${k.metal(metal)}"/>` + dot(0, 0, r * 0.76, "#0a0807");
  if (rarity === "common") return seat + k.egg(0, 0, r * 0.68, r * 0.68, c, 0) + k.shine(r * 0.2, -r * 0.3, r * 0.22, r * 0.13, 30, 0.8) + d`<path d="M${-r * 0.44} ${r * 0.24}A${r * 0.5} ${r * 0.5} 0 0 0 ${r * 0.44} ${r * 0.24}" fill="none" stroke="${mix(c, LAMP, 0.5)}" stroke-width="${r * 0.07}" stroke-opacity=".6"/>`;
  const n = rarity === "rare" ? 6 : 8, q = r * 0.72;
  const pt = (i: number, z: number) => { const a = (i * 2 * Math.PI) / n - Math.PI / 2 + (n === 8 ? Math.PI / 8 : 0); return [Math.cos(a) * q * z, Math.sin(a) * q * z]; };
  const tone = [0.5, 0.2, -0.35, -0.6, -0.7, -0.5, -0.2, 0.2];
  const facets = Array.from({ length: n }, (_, i) => { const [a, b] = pt(i, 1), [e, f] = pt(i + 1, 1), [m, p] = pt(i + 1, 0.55), [u, s] = pt(i, 0.55), t = tone[Math.round((i / n) * 8) % 8]; return patch(d`M${a} ${b}L${e} ${f}L${m} ${p}L${u} ${s}Z`, t > 0 ? mix(c, "#fff0cf", t) : mix(c, DUSK, -t)); }).join("");
  return seat + facets + patch(`M${Array.from({ length: n }, (_, i) => { const [a, b] = pt(i, 0.55); return d`${a} ${b}`; }).join("L")}Z`, mix(c, LAMP, 0.28)) + patch(d`M${pt(0, 0.55)[0]} ${pt(0, 0.55)[1]}L${pt(2, 0.55)[0]} ${pt(2, 0.55)[1]}L${-q * 0.1} ${q * 0.1}Z`, "#fff4d8", 0.4) + twinkle(r * 0.22, -r * 0.28, r * 0.3, "#fff4dc", 0.95);
}

/** The bank's mark: a struck gold coin with a flame in it. Fits a 200 circle centred at (0, 10). */
export function coin(k: Ink): string {
  const reeds = Array.from({ length: 60 }, (_, i) => { const a = (i / 60) * Math.PI * 2; return d`M${Math.cos(a) * 88} ${10 + Math.sin(a) * 88}L${Math.cos(a) * 93} ${10 + Math.sin(a) * 93}`; }).join("");
  const beads = Array.from({ length: 36 }, (_, i) => { const a = (i / 36) * Math.PI * 2; return dot(Math.cos(a) * 78, 10 + Math.sin(a) * 78, 3, "#4a3114") + dot(Math.cos(a) * 78 + 0.800, 10 + Math.sin(a) * 78 - 0.800, 2, "#f0cf8c"); }).join("");
  const flame = "M4 -62C12 -38 42 -26 42 12C42 42 24 60 0 60C-24 60 -42 42 -42 14C-42 -6 -30 -16 -27 -34C-18 -30 -12 -22 -11 -12C2 -26 6 -44 4 -62Z";
  return dot(0, 10, 94, "#1a1008") + wire(reeds, "#c79a52", 3) + d`<circle cy="10" r="87" fill="${k.metal(GILT)}"/><circle cy="10" r="70" fill="${k.vol("#3a2a18")}" stroke="#2a1b0c" stroke-width="4"/>` + beads + k.glow(0, 12, 66, EMBER, 0.55)
    + `<path d="${flame}" fill="${k.lin([[0, "#eaffde"], [0.4, "#4fe898"], [1, "#0f5f38"]])}" stroke="#0b0f0a" stroke-width="5" stroke-linejoin="round"/>` + patch("M2 -10C12 6 22 14 20 32C18 46 -14 48 -18 32C-20 18 -4 10 2 -10Z", "#f2ffe4", 0.92) + wire("M4 -56C10 -34 36 -22 37 12", "#c9ffd9", 2.400, 0.7);
}

/** Carved oak, a metal rule, engraved vines in the corners and a gem at the crest. */
export function frame(k: Ink, rarity: Rarity, w: number, h: number): string {
  const f = FOIL[rarity], rich = rarity === "legendary", plain = rarity === "common", m = 30;
  const box = (q: number, c: number) => d`M${q + c} ${q}H${w - q - c}L${w - q} ${q + c}V${h - q - c}L${w - q - c} ${h - q}H${q + c}L${q} ${h - q - c}V${q + c}Z`;
  const ring = (a: number, b: number, c1 = 0, c2 = 26) => `${box(a, c1)}${box(b, c2)}`;
  const foil = k.along([[0, mix(f.metal, DUSK, 0.55)], [0.2, f.metal], [0.32, mix(f.metal, "#fff2d0", 0.72)], [0.42, f.metal], [0.62, mix(f.metal, DUSK, 0.6)], [0.8, mix(f.metal, "#fff2d0", 0.25)], [1, mix(f.metal, DUSK, 0.5)]], 0, 0, 300, 190, true);
  let wood = ""; for (let i = 0; i < 9; i++) wood += d`M0 ${2 + i * 3.400}Q${w * 0.3} ${5 + i * 3.200 + (i % 3) * 2} ${w} ${1 + i * 3.500}M0 ${h - 2 - i * 3.400}Q${w * 0.6} ${h - 5 - i * 3.200} ${w} ${h - 1 - i * 3.500}M${2 + i * 3.400} 0Q${5 + i * 3.200} ${h * 0.4} ${1 + i * 3.500} ${h}M${w - 2 - i * 3.400} 0Q${w - 6 - i * 3.200} ${h * 0.6} ${w - 1 - i * 3.500} ${h}`;
  /* one corner: a vine that unrolls along both edges, engraved */
  const vine = (reach: number) => { let s = wire(d`M4 4Q26 10 34 34Q38 52 24 54Q12 52 18 42M10 14Q60 6 ${reach} 9M14 10Q6 60 9 ${reach}`, lineOf(f.metal), 4.500) + wire(d`M4 4Q26 10 34 34Q38 52 24 54Q12 52 18 42M10 14Q60 6 ${reach} 9M14 10Q6 60 9 ${reach}`, f.line, 2); for (let i = 0; i < (reach - 40) / 16; i++) { const t = 44 + i * 16, z = 11 - i * 0.500, up = i % 2 ? -1 : 1; for (const p of [leaf(t, 9, t + z, 9 + up * z * 0.62 - 1, 3.200, up * 2), leaf(9, t, 9 + up * z * 0.62 - 1, t + z, 3.200, -up * 2)]) s += `<path d="${p}" fill="${f.line}" stroke="${lineOf(f.metal)}" stroke-width=".9"/>`; } return s; };
  const reach = plain ? 92 : rich ? 230 : 150, corner = (x: number, y: number, sx: number, sy: number) => `<g transform="translate(${x} ${y}) scale(${sx} ${sy})">${vine(reach)}</g>` + move(x + sx * 17, y + sy * 17, gem(k, rarity, rich ? 12 : 9.500));
  const wing = Array.from({ length: rich ? 6 : plain ? 3 : 4 }, (_, i) => { const a = 26 + i * 15, p = leaf(a - 8, 2, a + 13, -5 - (i % 2) * 5 + i * 0.800, 5, -3); return `<path d="${p}" fill="${foil}" stroke="${lineOf(f.metal)}" stroke-width="1"/>`; }).join("");
  return `<path d="${ring(0, m)}" fill="#1c1410" fill-rule="evenodd"/>` + wire(wood, "#3d2a1c", 1.100, 0.55) + `<path d="${ring(3, 9, 0, 0)}" fill="${foil}" fill-rule="evenodd"/><path d="${ring(m - 7, m, 24, 26)}" fill="${foil}" fill-rule="evenodd"/><path d="${box(m + 1, 26)}" fill="none" stroke="#050404" stroke-width="3"/><path d="${box(m + 6, 25)}" fill="none" stroke="${f.line}" stroke-width=".9" stroke-opacity=".5"/><path d="${box(12.500, 4)}" fill="none" stroke="${f.line}" stroke-width=".8" stroke-opacity=".45"/>`
    + corner(10, 10, 1, 1) + corner(w - 10, 10, -1, 1) + corner(w - 10, h - 10, -1, -1) + corner(10, h - 10, 1, -1)
    + move(w / 2, 22, (rich ? k.glow(0, 0, 90, EMBER, 0.4) : "") + wing + `<g transform="scale(-1 1)">${wing}</g>` + gem(k, rarity, rich ? 21 : 17)) + move(w / 2, h - 20, wire("M-120 0H-26M26 0H120", lineOf(f.metal), 4) + wire("M-120 0H-26M26 0H120", f.line, 1.600) + move(0, -2, coin(k), 0.2));
}
/** Only on the rarest: a breath of foil across the picture, and green sparks rising from the lane. */
export function embers(k: Ink, w: number, h: number, r: () => number): string {
  const bar = (x: number, u: number, o: number) => d`<path d="M${x} 0L${x + u} 0L${x + u - h * 0.5} ${h}L${x - h * 0.5} ${h}Z" fill="${k.along([[0, "#ffe2a4", 0], [0.3, "#ffe2a4", o], [0.55, "#bfe8cc", o * 0.8], [1, "#ffe2a4", 0]], x - h * 0.25, 0, x + u - h * 0.25, h * 0.14)}"/>`;
  return bar(w * 0.24, 120, 0.2) + bar(w * 0.38, 40, 0.24) + bar(w * 0.72, 190, 0.13) + Array.from({ length: 44 }, () => { const x = 60 + r() * (w * 0.5), y = 70 + r() * (h - 150), q = 0.8 + r() * 1.700; return (r() > 0.72 ? k.glow(x, y, q * 7, EMBER, 0.6) : "") + dot(x, y, q, r() > 0.3 ? "#9dffc6" : "#ffd592", 0.4 + r() * 0.5); }).join("");
}
/** A line of the house capitals, gilded, with a cut shadow. The origin is the baseline. */
export function gilded(k: Ink, text: string, size: number, { from = "#f7e2b0", to = "#b07a36", middle = false, gap }: { from?: string; to?: string; middle?: boolean; gap?: number } = {}): string {
  const { path } = capitals(text, size, { middle, gap });
  return `<path d="${path}" fill="#050404" fill-opacity=".85" transform="translate(${size * 0.02} ${size * 0.05})"/><path d="${path}" fill="${k.along([[0, from], [0.55, mix(from, to, 0.45)], [0.62, to], [1, mix(to, from, 0.4)]], 0, -size, 0, 0)}"/>`;
}
