/** A tiny vector paintbox: every shape gets a warm-lit gradient, a violet shadow side and a dark painted line. */
const f = (n: number) => String(Math.round(n * 10) / 10);
/** Template tag that rounds numbers, so paths stay short. */
export const d = (s: TemplateStringsArray, ...v: (number | string)[]) =>
  s.reduce((out, part, i) => out + part + (i < v.length ? (typeof v[i] === "number" ? f(v[i] as number) : v[i]) : ""), "");

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const mix = (a: string, b: string, t: number) => {
  const y = rgb(b);
  return `#${rgb(a).map((n, i) => Math.round(n + (y[i] - n) * t).toString(16).padStart(2, "0")).join("")}`;
};
export const lineOf = (color: string) => mix(color, "#210b45", 0.74);

export type Stop = [at: number, color: string, opacity?: number];
const stops = (list: Stop[]) => list.map(([at, c, o]) => `<stop offset="${at}" stop-color="${c}"${o === undefined ? "" : ` stop-opacity="${o}"`}/>`).join("");
export const move = (x: number, y: number, body: string, scale = 1, turn = 0) =>
  d`<g transform="translate(${x} ${y})${turn ? d` rotate(${turn})` : ""}${scale === 1 ? "" : ` scale(${scale})`}">${body}</g>`;

/** Collects gradients and clips for one SVG. Share one Ink between everything drawn into the same picture. */
export class Ink {
  private defs = new Map<string, [id: string, body: string]>();
  private def(key: string, body: (id: string) => string): string {
    let hit = this.defs.get(key);
    if (!hit) {
      const id = `k${this.defs.size}`;
      hit = [id, body(id)];
      this.defs.set(key, hit);
    }
    return `url(#${hit[0]})`;
  }
  vol(color: string) {
    return this.def(`v${color}`, (id) => `<radialGradient id="${id}" cx=".64" cy=".2" r=".95">${stops([[0, mix(color, "#ffe9bf", 0.5)], [0.38, color], [1, mix(color, "#3d1a86", 0.55)]])}</radialGradient>`);
  }
  /** Skin keeps its own hue in the shade. */
  face(color: string) {
    return this.def(`f${color}`, (id) => `<radialGradient id="${id}" cx=".6" cy=".3" r=".85">${stops([[0, mix(color, "#fff0d0", 0.35)], [0.45, color], [1, mix(color, "#8a2a6a", 0.38)]])}</radialGradient>`);
  }
  lin(list: Stop[], x2 = 0, y2 = 1, x1 = 0, y1 = 0) {
    return this.def(`l${x1},${y1},${x2},${y2}${JSON.stringify(list)}`, (id) => `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops(list)}</linearGradient>`);
  }
  /** Gradient along real coordinates, for strokes and long bands. */
  along(list: Stop[], x1: number, y1: number, x2: number, y2: number, repeat = false) {
    return this.def(`a${x1},${y1},${x2},${y2}${JSON.stringify(list)}`, (id) =>
      `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"${repeat ? ' spreadMethod="reflect"' : ""}>${stops(list)}</linearGradient>`);
  }
  halo(color: string, strength = 0.9) {
    return this.def(`h${color}${strength}`, (id) => `<radialGradient id="${id}">${stops([[0, mix(color, "#ffffff", 0.35), strength], [0.35, color, strength * 0.55], [0.7, color, strength * 0.14], [1, color, 0]])}</radialGradient>`);
  }
  clip(shape: string, body: string) {
    const url = this.def(`c${shape}`, (id) => `<clipPath id="${id}">${shape}</clipPath>`);
    return `<g clip-path="${url}">${body}</g>`;
  }
  glow(x: number, y: number, r: number, color: string, strength = 0.9) {
    return d`<circle cx="${x}" cy="${y}" r="${r}" fill="${this.halo(color, strength)}"/>`;
  }
  path(shape: string, color: string, w = 4, fill = this.vol(color), line = lineOf(color)) {
    // The renderer behind ImageResponse drops gradients on some thin curved shapes, so plain colour goes underneath.
    const base = fill.startsWith("url(") ? `<path d="${shape}" fill="${mix(color, "#3d1a86", 0.12)}"/>` : "";
    return `${base}<path d="${shape}" fill="${fill}"${w ? ` stroke="${line}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"` : ""}/>`;
  }
  egg(x: number, y: number, rx: number, ry: number, color: string, w = 4, turn = 0) {
    return d`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${this.vol(color)}"${w ? d` stroke="${lineOf(color)}" stroke-width="${w}"` : ""}${turn ? d` transform="rotate(${turn} ${x} ${y})"` : ""}/>`;
  }
  /** A fat rounded tube along a path, with a lit top edge. */
  tube(shape: string, color: string, w: number, line = 4, paint = color) {
    const s = (c: string, width: number, more = "") => `<path d="${shape}" fill="none" stroke="${c}" stroke-width="${f(width)}" stroke-linecap="round" stroke-linejoin="round"${more}/>`;
    return s(lineOf(color), w + line * 2) + s(paint, w) + s(mix(color, "#fff3d6", 0.55), w * 0.24, d` opacity=".6" transform="translate(${w * 0.1} ${-w * 0.2})"`);
  }
  shine(x: number, y: number, rx: number, ry: number, turn = 0, o = 0.55) {
    return d`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#fffaf0" opacity="${String(o)}" transform="rotate(${turn} ${x} ${y})"/>`;
  }
  svg(w: number, h: number, body: string, box = `0 0 ${w} ${h}`) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${box}"><defs>${[...this.defs.values()].map((v) => v[1]).join("")}</defs>${body}</svg>`;
  }
}
export const dataUri = (svg: string) => `data:image/svg+xml;base64,${btoa(svg)}`;

/** Four long points and a soft waist: the Row's own twinkle. */
export const twinkle = (x: number, y: number, r: number, color = "#fff6dc", o = 1) =>
  d`<path d="M${x} ${y - r}Q${x + r * 0.12} ${y - r * 0.12} ${x + r} ${y}Q${x + r * 0.12} ${y + r * 0.12} ${x} ${y + r}Q${x - r * 0.12} ${y + r * 0.12} ${x - r} ${y}Q${x - r * 0.12} ${y - r * 0.12} ${x} ${y - r}Z" fill="${color}" opacity="${String(o)}"/>`;
export const star = (x: number, y: number, r: number, turn = 0) => {
  const p = Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5 - Math.PI / 2 + turn, q = i % 2 ? r * 0.5 : r;
    return d`${x + Math.cos(a) * q} ${y + Math.sin(a) * q}`;
  });
  return `M${p.join("L")}Z`;
};
