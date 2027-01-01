/** A small painter's box. Everything is lit by one lantern, high on the right, and falls away into cold dusk on the left. */
const f = (n: number) => String(Math.round(n * 10) / 10);
/** Template tag that rounds numbers, so paths stay short. */
export const d = (s: TemplateStringsArray, ...v: (number | string)[]) =>
  s.reduce((out, part, i) => out + part + (i < v.length ? (typeof v[i] === "number" ? f(v[i] as number) : v[i]) : ""), "");

/** Lantern light, dusk shade and the darkest line. */
export const LAMP = "#ffc27a", DUSK = "#0c0e15", LINE = "#0a0908";
export const BRASS = "#a87b3c", GILT = "#d3a55c", IRON = "#2b2d30", OAK = "#4a3324", PARCHMENT = "#cdbb95", EMBER = "#3fe08a";

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const mix = (a: string, b: string, t: number) => {
  const y = rgb(b);
  return `#${rgb(a).map((n, i) => Math.round(n + (y[i] - n) * t).toString(16).padStart(2, "0")).join("")}`;
};
export const lineOf = (color: string) => mix(color, LINE, 0.84);

export type Dye = "wool" | "hair" | "skin" | "herald";
/** The bright paint-box colours in lib/look.ts and lib/items.ts, in the strength a natural pigment reaches. A flatter cousin of the 3D wardrobe's recipe in three/avatar/dye.ts. */
export function dye(hex: string, kind: Dye): string {
  const [r, g, b] = rgb(hex).map((n) => n / 255), hi = Math.max(r, g, b), lo = Math.min(r, g, b), c = hi - lo, l = (hi + lo) / 2;
  const h = c === 0 ? 0 : (hi === r ? ((g - b) / c + 6) % 6 : hi === g ? (b - r) / c + 2 : (r - g) / c + 4) / 6, s = c === 0 ? 0 : c / (1 - Math.abs(2 * l - 1));
  const [S, L] = kind === "wool" ? [0.08 + 0.21 * s, 0.11 + 0.28 * l]
    : kind === "hair" ? l > 0.85 ? [0.05, 0.56] : [Math.min(0.36, s * 0.42), 0.05 + 0.5 * l]
    : kind === "skin" ? (h > 0.2 && h < 0.6 ? [s * 0.24, l * 0.62] : [0.28 + 0.1 * s, l * 0.78])
    : [0.12 + 0.22 * s, l > 0.85 ? l * 0.72 : 0.06 + 0.44 * l];
  const q = S * Math.min(L, 1 - L);
  return `#${[0, 8, 4].map((n) => { const k = (n + h * 12) % 12; return Math.round(255 * (L - q * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0"); }).join("")}`;
}

export type Stop = [at: number, color: string, opacity?: number];
const stops = (list: Stop[]) => list.map(([at, c, o]) => `<stop offset="${at}" stop-color="${c}"${o === undefined ? "" : ` stop-opacity="${o}"`}/>`).join("");
export const move = (x: number, y: number, body: string, scale = 1, turn = 0) =>
  d`<g transform="translate(${x} ${y})${turn ? d` rotate(${turn})` : ""}${scale === 1 ? "" : ` scale(${Math.round(scale * 1000) / 1000})`}">${body}</g>`;
export const flip = (body: string) => `<g transform="scale(-1 1)">${body}</g>`;
/** A line of paint. */
export const wire = (p: string, c: string, w: number, o = 1) => `<path d="${p}" fill="none" stroke="${c}" stroke-width="${f(w)}" stroke-linecap="round" stroke-linejoin="round"${o === 1 ? "" : ` stroke-opacity="${o}"`}/>`;
/** A flat patch, for shade and glaze. */
export const patch = (p: string, c: string, o = 1) => `<path d="${p}" fill="${c}"${o === 1 ? "" : ` fill-opacity="${o}"`}/>`;
export const dot = (x: number, y: number, r: number, c: string, o = 1) => d`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"${o === 1 ? "" : ` fill-opacity="${String(o)}"`}/>`;
/** One tapered brush mark: folds, feathers, hair and fur are all made of these. `bend` pushes the middle sideways. */
export function leaf(x0: number, y0: number, x1: number, y1: number, w: number, bend = 0): string {
  const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, mx = x0 + dx * 0.55 + nx * bend, my = y0 + dy * 0.55 + ny * bend;
  return d`M${x0} ${y0}Q${mx + nx * w} ${my + ny * w} ${x1} ${y1}Q${mx - nx * w} ${my - ny * w} ${x0} ${y0}Z`;
}

/** Collects gradients and clips for one SVG. Share one Ink between everything drawn into the same picture, and name it apart from any other picture on the page. */
// Opacity goes on the fill or the stroke, never on the element: ImageResponse gives every see-through element and every clip a whole canvas of its own, and that takes seconds.
export class Ink {
  constructor(private name = "k") {}
  private defs = new Map<string, [id: string, body: string]>();
  private def(key: string, body: (id: string) => string): string {
    let hit = this.defs.get(key);
    if (!hit) {
      const id = `${this.name}${this.defs.size}`;
      hit = [id, body(id)];
      this.defs.set(key, hit);
    }
    return `url(#${hit[0]})`;
  }
  vol(color: string) {
    return this.def(`v${color}`, (id) => `<radialGradient id="${id}" cx=".74" cy=".16" r="1.05">${stops([[0, mix(color, LAMP, 0.42)], [0.3, color], [0.68, mix(color, DUSK, 0.45)], [1, mix(color, DUSK, 0.78)]])}</radialGradient>`);
  }
  /** Polished metal: a hot edge, a dark band and a cold bounce. */
  metal(color: string, turn = false) {
    const list: Stop[] = [[0, mix(color, DUSK, 0.6)], [0.18, mix(color, DUSK, 0.1)], [0.34, mix(color, "#fff0cc", 0.62)], [0.46, color], [0.72, mix(color, DUSK, 0.62)], [0.9, mix(color, DUSK, 0.25)], [1, mix(color, DUSK, 0.7)]];
    return turn ? this.lin(list, 0, 1) : this.lin(list, 1, 0.25);
  }
  /** Skin keeps its own hue in the shade. */
  face(color: string) {
    return this.def(`f${color}`, (id) => `<radialGradient id="${id}" cx=".68" cy=".34" r=".86">${stops([[0, mix(color, "#ffd9a0", 0.34)], [0.4, color], [0.75, mix(color, "#3a1a16", 0.42)], [1, mix(color, "#170c10", 0.74)]])}</radialGradient>`);
  }
  lin(list: Stop[], x2 = 0, y2 = 1, x1 = 0, y1 = 0) {
    return this.def(`l${x1},${y1},${x2},${y2}${JSON.stringify(list)}`, (id) => `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops(list)}</linearGradient>`);
  }
  /** Gradient along real coordinates, for strokes and long bands. */
  along(list: Stop[], x1: number, y1: number, x2: number, y2: number, repeat = false) {
    return this.def(d`a${x1},${y1},${x2},${y2}` + JSON.stringify(list), (id) =>
      d`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"${repeat ? ' spreadMethod="reflect"' : ""}>${stops(list)}</linearGradient>`);
  }
  halo(color: string, strength = 0.9) {
    return this.def(`h${color}${strength}`, (id) => `<radialGradient id="${id}">${stops([[0, mix(color, "#ffffff", 0.3), strength], [0.16, color, strength * 0.6], [0.45, color, strength * 0.2], [0.75, color, strength * 0.05], [1, color, 0]])}</radialGradient>`);
  }
  clip(shape: string, body: string) {
    const url = this.def(`c${shape}`, (id) => `<clipPath id="${id}">${shape}</clipPath>`);
    return `<g clip-path="${url}">${body}</g>`;
  }
  inside(path: string, body: string) { return this.clip(`<path d="${path}"/>`, body); }
  /** A lit room seen through glass: bright low on one side, brown in the corners. */
  room(warm: string) {
    return this.def(`r${warm}`, (id) => `<radialGradient id="${id}" cx=".58" cy=".56" r=".74">${stops([[0, mix(warm, "#fff0cc", 0.3)], [0.28, mix(warm, "#a85a20", 0.32)], [0.7, mix(warm, "#5a2c10", 0.68)], [1, mix(warm, "#2a1508", 0.86)]])}</radialGradient>`);
  }
  glow(x: number, y: number, r: number, color: string, strength = 0.9, squash = 1) {
    return d`<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * squash}" fill="${this.halo(color, strength)}"/>`;
  }
  path(shape: string, color: string, w = 1.4, fill = this.vol(color), line = lineOf(color)) {
    // The renderer behind ImageResponse drops gradients on some thin curved shapes, so plain colour goes underneath.
    const base = fill.startsWith("url(") ? `<path d="${shape}" fill="${mix(color, DUSK, 0.3)}"/>` : "";
    return `${base}<path d="${shape}" fill="${fill}"${w ? ` stroke="${line}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"` : ""}/>`;
  }
  egg(x: number, y: number, rx: number, ry: number, color: string, w = 1.4, turn = 0) {
    return d`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${this.vol(color)}"${w ? d` stroke="${lineOf(color)}" stroke-width="${w}"` : ""}${turn ? d` transform="rotate(${turn} ${x} ${y})"` : ""}/>`;
  }
  /** A round bar along a path: dark under, colour, then a thread of light on the lantern side. */
  tube(shape: string, color: string, w: number, line = 1.2, paint = color) {
    const s = (c: string, width: number, more = "") => `<path d="${shape}" fill="none" stroke="${c}" stroke-width="${f(width)}" stroke-linecap="round" stroke-linejoin="round"${more}/>`;
    return s(lineOf(color), w + line * 2) + s(mix(color, DUSK, 0.5), w) + s(paint, w * 0.7, d` transform="translate(${w * 0.12} ${-w * 0.1})"`) + s(mix(color, LAMP, 0.6), w * 0.2, d` stroke-opacity=".85" transform="translate(${w * 0.24} ${-w * 0.2})"`);
  }
  shine(x: number, y: number, rx: number, ry: number, turn = 0, o = 0.55) {
    return d`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#fff1d2" fill-opacity="${String(o)}" transform="rotate(${turn} ${x} ${y})"/>`;
  }
  /** Fine even lines clipped to a shape, the way an engraver lays in shade. */
  hatch(path: string, box: readonly [x: number, y: number, w: number, h: number], gap: number, color: string, w = 0.7, o = 0.4, lean = 0.6) {
    const [x, y, bw, bh] = box; let p = "";
    for (let i = -bh * lean; i < bw; i += gap) p += d`M${x + i} ${y + bh}L${x + i + bh * lean} ${y}`;
    return this.inside(path, wire(p, color, w, o));
  }
  svg(w: number, h: number, body: string, box = `0 0 ${w} ${h}`) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${box}">${this.wrap(body)}</svg>`;
  }
  /** The drawing with its gradients, to go inside an svg element. */
  wrap(body: string) { return `<defs>${[...this.defs.values()].map((v) => v[1]).join("")}</defs>${body}`; }
}
export const dataUri = (svg: string) => `data:image/svg+xml;base64,${btoa(svg)}`;

/** A small four-pointed glint. */
export const twinkle = (x: number, y: number, r: number, color = "#ffe9bf", o = 1) =>
  d`<path d="M${x} ${y - r}Q${x + r * 0.08} ${y - r * 0.08} ${x + r} ${y}Q${x + r * 0.08} ${y + r * 0.08} ${x} ${y + r}Q${x - r * 0.08} ${y + r * 0.08} ${x - r} ${y}Q${x - r * 0.08} ${y - r * 0.08} ${x} ${y - r}Z" fill="${color}" fill-opacity="${String(o)}"/>`;
/** A smooth limb that thickens and thins along its way: branches, tails, horns, sleeves. Each point is [x, y, half width]. */
export function limb(points: readonly (readonly [x: number, y: number, half: number])[], round = true): string {
  const n = points.length, at = (i: number) => points[Math.max(0, Math.min(n - 1, i))], a: string[] = [], b: string[] = [], steps = 5;
  for (let i = 0; i < n - 1; i++) for (let s = 0; s <= (i === n - 2 ? steps : steps - 1); s++) {
    const t = s / steps, p = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const v = (k: 0 | 1 | 2) => 0.5 * (2 * p[1][k] + (p[2][k] - p[0][k]) * t + (2 * p[0][k] - 5 * p[1][k] + 4 * p[2][k] - p[3][k]) * t * t + (3 * p[1][k] - p[0][k] - 3 * p[2][k] + p[3][k]) * t ** 3);
    const g = (k: 0 | 1) => 0.5 * (p[2][k] - p[0][k] + 2 * (2 * p[0][k] - 5 * p[1][k] + 4 * p[2][k] - p[3][k]) * t + 3 * (3 * p[1][k] - p[0][k] - 3 * p[2][k] + p[3][k]) * t * t);
    const dx = g(0), dy = g(1), l = Math.hypot(dx, dy) || 1, w = Math.max(0.05, v(2)), x = v(0), y = v(1);
    a.push(d`${x - (dy / l) * w} ${y + (dx / l) * w}`); b.push(d`${x + (dy / l) * w} ${y - (dx / l) * w}`);
  }
  const end = points[n - 1][2], start = points[0][2], cap = (r: number) => (round && r > 0.6 ? d`A${r} ${r} 0 0 0 ` : "L");
  return `M${a.join("L")}${cap(end)}${b.reverse().join("L")}${cap(start)}${a[0]}Z`;
}
