/** The Row at dusk, the foil frame, the gems and the bank's lantern coin. */
import type { Rarity } from "@/lib/items";
import { rng } from "@/lib/look";
import { Ink, d, mix, move, twinkle } from "./ink";

const INK = "#210b45", GOLD = "#ffc53d";
const wire = (p: string, c: string, w: number, more = "") => `<path d="${p}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;

const WALLS = ["#c85a9c", "#4f7fd6", "#e08a5a", "#7a52cc", "#2f9aa0", "#d9688a"], ROOFS = ["#4a34b4", "#a8327c", "#1f7f8f", "#5a2a9a", "#b8443f", "#2f4fb8"];
/** A house that has been leaning on its neighbour for two hundred years. Doorstep at the origin. */
function house(k: Ink, w: number, h: number, n: number, lean: number): string {
  const wall = WALLS[n % WALLS.length], roof = ROOFS[(n * 2 + 1) % ROOFS.length], t = lean * w * 0.18, hw = w / 2;
  const pane = (x: number, y: number, r: number) => k.glow(x, y, r * 2.7, "#ffa53a", 0.6) + d`<path d="M${x - r * 0.72} ${y + r}L${x - r * 0.72} ${y - r * 0.3}Q${x} ${y - r * 1.5} ${x + r * 0.72} ${y - r * 0.3}L${x + r * 0.72} ${y + r}Z" fill="${k.lin([[0, "#fff3a8"], [1, "#ff9a3a"]])}" stroke="#4a2350" stroke-width="${r * 0.24}"/>` + wire(d`M${x} ${y - r * 0.9}L${x} ${y + r}M${x - r * 0.7} ${y + r * 0.1}L${x + r * 0.7} ${y + r * 0.1}`, "#6b3560", r * 0.13) + d`<rect x="${x - r}" y="${y + r * 0.92}" width="${r * 2}" height="${r * 0.32}" rx="${r * 0.15}" fill="#5a2f58"/>`;
  const rh = h * 0.52;
  return k.path(d`M${-hw * 0.86} 6Q${-hw * 0.9} ${-h * 0.5} ${-hw * 1.05 + t} ${-h}L${hw * 1.05 + t} ${-h}Q${hw * 0.86} ${-h * 0.5} ${hw * 0.92} 6Z`, wall, 5, k.lin([[0, mix(wall, "#3b1f6e", 0.3)], [0.7, wall], [1, mix(wall, "#ffb35a", 0.45)]]))
    + wire(d`M${-hw * 0.88} ${-h * 0.48}Q0 ${-h * 0.44} ${hw * 0.88} ${-h * 0.5}`, "#5a2f58", 8) + k.tube(d`M${hw * 0.5 + t} ${-h - rh * 0.3}L${hw * 0.52 + t} ${-h - rh * 0.72}`, mix(wall, "#5a2f58", 0.5), 15, 4)
    + k.path(d`M${-hw * 1.32 + t} ${-h + 12}C${-hw * 0.9 + t} ${-h - rh * 0.2} ${-hw * 0.5 + t} ${-h - rh * 0.5} ${-hw * 0.16 + t * 1.6} ${-h - rh}C${hw * 0.02 + t * 1.9} ${-h - rh * 1.24} ${hw * 0.3 + t * 2} ${-h - rh * 1.16} ${hw * 0.24 + t * 1.9} ${-h - rh * 0.98}C${hw * 0.4 + t} ${-h - rh * 0.5} ${hw * 0.9 + t} ${-h - rh * 0.2} ${hw * 1.32 + t} ${-h + 6}Q${t} ${-h + 34} ${-hw * 1.32 + t} ${-h + 12}Z`, roof, 5)
    + wire(d`M${-hw * 0.86 + t} ${-h - rh * 0.16}Q${t} ${-h - rh * 0.02} ${hw * 0.86 + t} ${-h - rh * 0.2}M${-hw * 0.52 + t} ${-h - rh * 0.46}Q${t} ${-h - rh * 0.34} ${hw * 0.5 + t} ${-h - rh * 0.48}`, mix(roof, "#ffd0f0", 0.4), 4, 'opacity=".5"')
    + pane(t * 1.1, -h - rh * 0.33 - 4, w * 0.1) + pane(-hw * 0.42 + t * 0.7, -h * 0.72, w * 0.13) + pane(hw * 0.42 + t * 0.7, -h * 0.74, w * 0.13) + pane(-hw * 0.4, -h * 0.24, w * 0.15)
    + k.path(d`M${hw * 0.12} 6L${hw * 0.12} ${-h * 0.24}Q${hw * 0.4} ${-h * 0.42} ${hw * 0.68} ${-h * 0.24}L${hw * 0.68} 6Z`, "#6b3560", 4) + d`<circle cx="${hw * 0.56}" cy="${-h * 0.13}" r="4" fill="${GOLD}"/>`;
}

/** The cloud-whale, strung with lights. About 260 long, centred. */
export function whale(k: Ink): string {
  const p = "M-122 6C-118 -44 -50 -58 10 -50C58 -44 82 -22 104 -26C112 -40 108 -60 126 -66C130 -52 134 -46 150 -44C146 -28 128 -20 118 -8C96 26 30 44 -36 40C-86 38 -120 30 -122 6Z";
  const cable = "M-104 -30Q-60 6 -14 -46M-14 -48Q30 4 72 -34";
  return k.path(p, "#6a63d8", 5) + k.clip(`<path d="${p}"/>`, `<path d="M-130 14Q-40 40 100 6L100 60L-130 60Z" fill="#d8ccff" opacity=".85"/>` + wire("M-100 26Q-40 44 40 28M-90 34Q-40 50 20 38", "#8f83e0", 3))
    + [[-62, -50, 24], [-28, -60, 28], [10, -56, 26], [42, -44, 19]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${k.lin([[0, "#fff0fa"], [1, "#c5a8f0"]])}"/>`).join("") + k.path("M-26 28C-20 54 0 62 16 58C12 44 4 34 2 26Z", "#5a50c8", 4)
    + `<circle cx="-84" cy="0" r="8" fill="#1d0d3a"/><circle cx="-86" cy="-3" r="3" fill="#fff"/>` + wire("M-116 16Q-100 26 -84 20", INK, 4) + wire(cable, "#4a2a78", 3)
    + [[-88, -19, "#ffd95a"], [-62, -13, "#ff8fc0"], [-36, -23, "#7ff0d0"], [6, -30, "#ffd95a"], [32, -21, "#8fd8ff"], [58, -26, "#ff9a5a"]].map(([x, y, c]) => k.glow(x as number, (y as number) + 6, 17, c as string, 0.9) + `<circle cx="${x}" cy="${(y as number) + 6}" r="5.5" fill="${mix(c as string, "#ffffff", 0.4)}"/>`).join("");
}

export type SceneOptions = { w: number; h: number; ground: number; /** where the light gathers */ focus: number; houses: readonly (readonly [x: number, w: number, h: number, look: number, lean: number])[]; whaleAt: readonly [number, number, number]; moonAt: readonly [number, number, number] };
export function scene(k: Ink, o: SceneOptions): string {
  const { w, h, ground: g } = o, r = rng("row");
  const [mx, my, mr] = o.moonAt;
  const cloud = (x: number, y: number, s: number, c: string, a: number) => move(x, y, `<path d="M-150 10C-120 -10 -90 -8 -70 -18C-50 -44 0 -46 20 -22C50 -36 90 -22 96 -4C130 -8 160 4 176 14C100 24 -80 26 -150 10Z" fill="${c}" opacity="${a}"/>`, s);
  const stars = Array.from({ length: Math.round(w / 22) }, () => { const x = r() * w, y = r() * g * 0.6, s = 2 + r() * r() * 9; return s > 5 ? twinkle(x, y, s, "#fff3d8", 0.9) : d`<circle cx="${x}" cy="${y}" r="${s * 0.55}" fill="#ffe9ff" opacity=".8"/>`; }).join("");
  const far = Array.from({ length: Math.ceil(w / 62) }, (_, i) => { const x = i * 62 + r() * 24, u = 28 + r() * 22, t = 110 + r() * 110; return d`<path d="M${x - u} ${g}L${x - u * 0.8} ${g - t}L${x - u * 1.2} ${g - t}Q${x - 4} ${g - t - 40} ${x + 6} ${g - t - 90}Q${x + 10} ${g - t - 36} ${x + u * 1.2} ${g - t}L${x + u * 0.8} ${g - t}L${x + u} ${g}Z" fill="${i % 2 ? "#7a42b8" : "#8a4cc0"}"/><rect x="${x - 5}" y="${g - t + 18}" width="10" height="14" rx="5" fill="#ffd07a"/>`; }).join("");
  const stones: string[] = [];
  for (let y = g + 12, row = 0; y < h + 20; row++) {
    const s = 24 + (y - g) * 0.34;
    for (let x = (row % 2) * -s; x < w + s; x += s * 2.05) stones.push(d`<rect x="${x - s * 0.95 + r() * 4}" y="${y - s * 0.3}" width="${s * 1.9}" height="${s * 0.62}" rx="${s * 0.28}" fill="${["#7a55c4", "#8a62d0", "#6a48b4", "#9a6ad0"][Math.floor(r() * 4)]}"/>`);
    y += s * 0.68;
  }
  const f = o.focus;
  const stream = d`M${f + 150} ${g + 2}C${f + 60} ${g + 26} ${f + 230} ${g + 40} ${f + 120} ${h + 20}L${f + 250} ${h + 20}C${f + 310} ${g + 46} ${f + 120} ${g + 26} ${f + 172} ${g + 2}Z`;
  const bunting = (y: number, sag: number, off: number) => { const n = Math.round(w / 74); return wire(d`M-10 ${y}Q${w / 2} ${y + sag * 2} ${w + 10} ${y - 12}`, "#3b1b66", 4) + Array.from({ length: n }, (_, i) => { const t = (i + 0.5) / n, x = -10 + t * (w + 20), yy = (1 - t) * (1 - t) * y + 2 * t * (1 - t) * (y + sag * 2) + t * t * (y - 12), c = ["#ff7f9c", "#ffc53d", "#5fd4e6", "#8ff0a4", "#c77dff"][(i + off) % 5];
    return i % 3 === 1 ? k.glow(x, yy + 18, 44, c === "#ffc53d" ? "#ffb347" : c, 0.85) + d`<circle cx="${x}" cy="${yy + 17}" r="14" fill="${mix(c, "#fffbe8", 0.62)}"/><rect x="${x - 6}" y="${yy}" width="12" height="7" rx="3" fill="#4a2a5a"/>` : d`<path d="M${x - 15} ${yy - 1}L${x + 15} ${yy + 1}L${x + 1} ${yy + 31}Z" fill="${c}" stroke="#3b1b66" stroke-width="2.5" stroke-linejoin="round"/>`; }).join(""); };
  return `<rect width="${w}" height="${h}" fill="${k.along([[0, "#2c1773"], [0.3, "#5a2fb0"], [0.58, "#b04fc0"], [0.8, "#ff8f9a"], [1, "#ffc27a"]], 0, 0, 0, g)}"/>`
    + k.glow(mx, my, mr * 2.6, "#ffd9f0", 0.5) + d`<path d="M${mx + mr * 0.5} ${my - mr * 0.86}A${mr} ${mr} 0 1 0 ${mx + mr * 0.86} ${my + mr * 0.5}A${mr * 0.92} ${mr * 0.92} 0 0 1 ${mx + mr * 0.5} ${my - mr * 0.86}Z" fill="${k.lin([[0, "#fffbe8"], [1, "#ffd0a8"]])}"/>`
    + stars + cloud(w * 0.2, g * 0.34, 1.5, "#e86fd0", 0.4) + cloud(w * 0.55, g * 0.2, 1.7, "#8a4fd8", 0.6) + cloud(w * 0.86, g * 0.42, 1.8, "#ff8fc0", 0.4) + cloud(w * 0.42, g * 0.56, 1.6, "#ffb0b0", 0.45)
    + move(o.whaleAt[0], o.whaleAt[1], whale(k), o.whaleAt[2], -5) + far + k.glow(f, g - 40, 330, "#ffcf7a", 0.7)
    + `<rect y="${g - 6}" width="${w}" height="${h - g + 6}" fill="#43258c"/>` + stones.join("") + d`<rect y="${g - 6}" width="${w}" height="${h - g + 6}" fill="${k.along([[0, "#ffb46a", 0.4], [0.4, "#ff7fb0", 0.08], [1, "#2a1060", 0.5]], 0, g, 0, h)}"/>`
    + o.houses.map(([x, hw, hh, n, lean]) => move(x, g + 8, house(k, hw, hh, n, lean))).join("")
    + `<path d="${stream}" fill="#ff8a2e" stroke="#7a2f58" stroke-width="12" stroke-linejoin="round"/><path d="${stream}" fill="${k.along([[0, "#fff0a0"], [0.5, "#ffc23a"], [1, "#ff7a2e"]], 0, g, 0, h)}"/>` + wire(d`M${f + 158} ${g + 12}C${f + 100} ${g + 30} ${f + 250} ${g + 44} ${f + 180} ${h}`, "#fffbd8", 9, 'opacity=".8"')
    + bunting(34, 46, 0)
    + [[0.3, 0.7], [0.8, 0.62], [0.55, 0.8], [0.12, 0.86], [0.68, 0.9]].map(([x, y]) => k.glow(w * x, h * y, 12, "#ffd95a", 1)).join("");
}

export const FOIL: Record<Rarity, { stops: string[]; deep: string; line: string; gem: string; panel: string }> = {
  common: { stops: ["#17685c", "#54c9a4", "#dcfff0", "#3fae90", "#1c7a6a", "#8ff0c4", "#2a8f7c"], deep: "#0c3b40", line: "#f0a45c", gem: "#4fe0a8", panel: "#1b1550" },
  rare: { stops: ["#2a4cc0", "#7cc4ff", "#f2fbff", "#8a8cff", "#3358d0", "#a8e4ff", "#5a5ae0"], deep: "#141a5c", line: "#e6f4ff", gem: "#4fa8ff", panel: "#191558" },
  legendary: { stops: ["#b5651a", "#ffc53d", "#fffbd0", "#ffb02e", "#e07a2a", "#ffe27a", "#c8741e"], deep: "#4a1c2e", line: "#fff3b8", gem: "#ffc53d", panel: "#251250" },
};
/** Cabochon, hexagon or burst: rarity reads from the shape as well as the colour. */
export function gem(k: Ink, rarity: Rarity, r: number): string {
  const c = FOIL[rarity].gem, w = r * 0.13;
  if (rarity === "common") return k.egg(0, 0, r * 0.84, r * 0.84, c, w) + d`<circle r="${r * 0.52}" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="${w}"/>` + k.shine(r * 0.24, -r * 0.34, r * 0.22, r * 0.14, 30, 0.95);
  const n = rarity === "rare" ? 6 : 8;
  const pt = (i: number, q: number) => { const a = (i * 2 * Math.PI) / n - Math.PI / 2, l = rarity === "legendary" && i % 2 ? q * 0.72 : q; return [Math.cos(a) * r * l, Math.sin(a) * r * l]; };
  const tone = [0.65, 0.1, -0.3, -0.45, -0.3, 0.05, 0.4, 0.75];
  const facets = Array.from({ length: n }, (_, i) => { const [a, b] = pt(i, 1), [e, f] = pt(i + 1, 1), [m, p] = pt(i + 1, 0.5), [q, s] = pt(i, 0.5), t = tone[i]; return d`<path d="M${a} ${b}L${e} ${f}L${m} ${p}L${q} ${s}Z" fill="${t > 0 ? mix(c, "#ffffff", t) : mix(c, rarity === "legendary" ? "#c0301a" : "#1a1a90", -t)}"/>`; }).join("");
  const ring = (q: number) => `M${Array.from({ length: n }, (_, i) => d`${pt(i, q)[0]} ${pt(i, q)[1]}`).join("L")}Z`;
  return `<path d="${ring(1)}" fill="${c}" stroke="${mix(c, INK, 0.78)}" stroke-width="${w * 2}" stroke-linejoin="round"/>${facets}<path d="${ring(0.5)}" fill="${mix(c, "#ffffff", 0.45)}"/>` + twinkle(r * 0.34, -r * 0.4, r * 0.42, "#fff");
}

/** The bank's mark: a coin whose lantern has got rather carried away. Fits a 200 circle, flame included. */
export function coin(k: Ink): string {
  const teeth = Array.from({ length: 26 }, (_, i) => { const a = (i / 26) * Math.PI * 2; return d`<circle cx="${Math.cos(a) * 80}" cy="${10 + Math.sin(a) * 80}" r="9.5" fill="#ffb52e"/>`; }).join("");
  const flame = "M2 -98C10 -76 36 -64 38 -34C40 -10 24 8 2 8C-22 8 -38 -8 -36 -32C-34 -48 -22 -52 -20 -70C-10 -66 -4 -58 -3 -50C6 -62 6 -80 2 -98Z";
  return d`<circle cy="14" r="90" fill="${INK}"/>` + teeth + `<circle cy="10" r="80" fill="${k.lin([[0, "#fff2a8"], [0.35, GOLD], [1, "#d9702a"]], 0.5)}"/><circle cy="10" r="66" fill="${k.lin([[0, "#3a1c94"], [1, "#7a3fd0"]])}" stroke="#a84a1e" stroke-width="5"/>`
    + k.glow(0, -14, 84, "#35ff98", 0.75)
    + k.tube("M-38 -2C-66 -58 -34 -78 0 -78C34 -78 66 -58 38 -2", "#ffb52e", 7, 5) + `<path d="${flame}" fill="${k.lin([[0, "#c8ffd8"], [0.45, "#3dff9a"], [1, "#0fa56a"]])}" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><path d="M4 -52C10 -36 22 -30 20 -14C18 0 -14 2 -16 -14C-17 -26 -2 -34 4 -52Z" fill="#f4ffd8"/>`
    + k.path("M-32 0C-54 16 -52 42 -34 54L34 54C52 42 54 16 32 0Z", GOLD, 7, k.lin([[0, "#fffbd0"], [0.5, "#ffd04a"], [1, "#ff8f2e"]]), INK) + k.path("M-12 4Q-22 28 -13 52M12 4Q22 28 13 52", INK, 6, "none", INK) + k.tube("M-36 0Q0 9 36 0", "#e8862e", 11, 6) + k.tube("M-38 57Q0 70 38 57", "#e8862e", 13, 6);
}

/** Foil border with a scooped inner edge, flame curls in the corners and a gem on the crest. */
export function frame(k: Ink, rarity: Rarity, w: number, h: number): string {
  const f = FOIL[rarity], m = 34, c = 58, id = rarity === "legendary";
  const inner = d`M${m + c} ${m}L${w / 2 - 92} ${m}Q${w / 2 - 66} ${m} ${w / 2 - 54} ${m + 16}Q${w / 2} ${m + 46} ${w / 2 + 54} ${m + 16}Q${w / 2 + 66} ${m} ${w / 2 + 92} ${m}L${w - m - c} ${m}Q${w - m - c + 6} ${m + c - 6} ${w - m} ${m + c}L${w - m} ${h - m - c}Q${w - m - c + 6} ${h - m - c + 6} ${w - m - c} ${h - m}L${m + c} ${h - m}Q${m + c - 6} ${h - m - c + 6} ${m} ${h - m - c}L${m} ${m + c}Q${m + c - 6} ${m + c - 6} ${m + c} ${m}Z`;
  const outer = d`M44 6L${w - 44} 6Q${w - 6} 6 ${w - 6} 44L${w - 6} ${h - 44}Q${w - 6} ${h - 6} ${w - 44} ${h - 6}L44 ${h - 6}Q6 ${h - 6} 6 ${h - 44}L6 44Q6 6 44 6Z`;
  const foil = k.along(f.stops.map((s, i) => [i / (f.stops.length - 1), s] as [number, string]), 0, 0, 330, 210, true);
  const ringPath = `${outer}${inner}`, r = rng(rarity);
  const shards = Array.from({ length: id ? 34 : rarity === "rare" ? 26 : 12 }, (_, i) => { const x = r() * (w + 200) - 100, u = 12 + r() * 38; return d`<path d="M${x} 0L${x + u} 0L${x + u - 260} ${h}L${x - 260} ${h}Z" fill="${["#ff7bd0", "#7bf0ff", "#fff6a0", "#a88bff", "#8dffb8"][i % 5]}" opacity="${String(id ? 0.36 : 0.26)}"/>`; }).join("");
  const step = 46, studs: string[] = [];
  const stud = (x: number, y: number, a: number) => studs.push(move(x, y, `<path d="M0 -11Q7 -2 5 4Q0 11 -5 4Q-7 -2 0 -11Z" fill="${f.deep}" opacity=".55" transform="translate(1.5 2)"/><path d="M0 -11Q7 -2 5 4Q0 11 -5 4Q-7 -2 0 -11Z" fill="${f.line}"/>`, 0.82, a));
  for (let x = 124; x <= w - 124; x += step) { if (Math.abs(x - w / 2) > 96) stud(x, 20, 90); stud(x, h - 20, 270); }
  for (let y = 124; y <= h - 124; y += step) { stud(20, y, 0); stud(w - 20, y, 180); }
  const curl = k.glow(0, 0, 62, f.gem, 0.5) + k.path("M-4 46C-34 38 -44 6 -26 -18C-20 -4 -10 0 -4 -4C-10 -22 0 -40 20 -46C14 -30 22 -22 32 -16C48 -4 46 22 30 36C36 20 28 12 20 14C20 30 10 44 -4 46Z", f.stops[1], 5, k.lin(f.stops.slice(1, 6).map((s, i) => [i / 4, s] as [number, string]), 1), f.deep) + move(4, 12, gem(k, rarity, 14));
  const wing = `<path d="M22 4C44 -18 70 -14 92 -2C80 0 76 6 78 14C62 6 50 10 46 20C38 14 30 14 22 18Z" fill="${foil}" stroke="${f.deep}" stroke-width="4.5" stroke-linejoin="round"/>`;
  return `<path d="${ringPath}" fill="${f.deep}" fill-rule="evenodd" stroke="${INK}" stroke-width="12"/><path d="${ringPath}" fill="${foil}" fill-rule="evenodd"/>`
    + `<g clip-path="${ringClip(k, ringPath)}">${shards}</g><path d="${outer}" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="3"/><path d="${inner}" fill="none" stroke="${f.deep}" stroke-width="9"/><path d="${inner}" fill="none" stroke="${f.line}" stroke-width="3.5"/>`
    + studs.join("") + move(46, 46, curl, 0.92, -45) + move(w - 46, 46, curl, 0.92, 45) + move(w - 46, h - 46, curl, 0.92, 135) + move(46, h - 46, curl, 0.92, 225)
    + move(w / 2, 30, wing + `<g transform="scale(-1 1)">${wing}</g>` + k.glow(0, 0, 60, f.gem, 0.7) + d`<circle r="31" fill="${foil}" stroke="${f.deep}" stroke-width="5"/>` + gem(k, rarity, 23)) + move(w / 2, h - 27, coin(k), 0.3);
}
function ringClip(k: Ink, path: string) {
  const url = /url\(#\w+\)/.exec(k.clip(`<path d="${path}" clip-rule="evenodd"/>`, ""));
  return url ? url[0] : "none";
}
/** Faint rainbow bars across the whole picture, only for the rarest cards. */
export function sheen(k: Ink, w: number, h: number): string {
  const bar = (x: number, u: number, o: number) => d`<path d="M${x} 0L${x + u} 0L${x + u - h * 0.6} ${h}L${x - h * 0.6} ${h}Z" fill="${k.along([[0, "#ff8ad8", 0], [0.25, "#ffd0f0"], [0.5, "#fffbd0"], [0.75, "#a8fff0"], [1, "#a0a8ff", 0]], x - h * 0.3, 0, x + u - h * 0.3, h * 0.18)}" opacity="${String(o)}"/>`;
  return bar(250, 90, 0.2) + bar(380, 34, 0.26) + bar(660, 150, 0.14) + [[96, 210, 13], [560, 150, 15], [500, 90, 9], [82, 420, 9]].map(([x, y, s]) => twinkle(x, y, s, "#fff8e0", 0.95)).join("");
}
