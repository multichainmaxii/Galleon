/** Roman capitals cut with a broad pen held at a slant, as SVG paths: the lettering on the gate, the cards and the first screen. No font file needed. */
const f = (n: number) => String(Math.round(n * 10) / 10);

/** Width, then pen strokes in a box one unit tall, y up. "~" marks a curve, "@" part of an oval, "-" a stroke without feet, "^" and "_" an arm with a beak at its end. */
const GLYPHS: Record<string, [number, ...string[]]> = {
  A: [0.78, "0 0 .4 1", ".38 1 .78 0", "-.14 .34 .64 .34"], B: [0.6, "0.04 0 .04 1", "-.04 .985 .28 .985", "@.28 .76 .225 .225 90 -90", "-.04 .53 .3 .53", "@.3 .27 .29 .255 90 -90", "-.04 .015 .3 .015"], C: [0.74, "@.45 .5 .4 .51 46 314"], D: [0.78, "0.04 0 .04 1", "-.04 .985 .32 .985", "@.32 .5 .45 .485 90 -90", "-.04 .015 .32 .015"],
  E: [0.54, "0.04 0 .04 1", "^.04 1 .5 1", "-.04 .52 .4 .52", "_.04 0 .54 0"], F: [0.5, "0.04 0 .04 1", "^.04 1 .5 1", "-.04 .5 .38 .5"], G: [0.78, "@.45 .5 .4 .51 48 300", ".72 .06 .72 .44"], H: [0.76, "0.04 0 .04 1", ".72 0 .72 1", "-.04 .52 .72 .52"],
  I: [0.08, ".04 0 .04 1"], J: [0.34, "~.3 1 .3 .24 .2 -.08 0 -.14"], K: [0.68, "0.04 0 .04 1", ".6 1 .06 .46", ".22 .58 .68 0"], L: [0.52, "0.04 1 .04 0", "_.04 0 .52 0"], M: [0.92, "0 0 .1 1", "-.1 1 .46 .08", "-.46 .08 .82 1", ".82 1 .92 0"], N: [0.78, "0.04 0 .04 1", "-.04 1 .74 0", ".74 0 .74 1"],
  O: [0.86, "@.43 .5 .39 .51 0 360"], P: [0.56, "0.04 0 .04 1", "-.04 .985 .28 .985", "@.28 .735 .27 .25 90 -90", "-.04 .485 .28 .485"], Q: [0.86, "@.43 .5 .39 .51 0 360", "~.46 .02 .74 -.16 1.02 -.2"], R: [0.7, "0.04 0 .04 1", "-.04 .985 .28 .985", "@.28 .75 .255 .235 90 -90", "-.04 .515 .28 .515", "-.28 .515 .7 0"],
  S: [0.54, "~.49 .84 .28 1.01 .05 .8 .27 .53 .52 .25 .28 -.01 .02 .17"], T: [0.7, "^0 1 .7 1", "^.7 1 0 1", ".35 1 .35 0"], U: [0.76, ".04 1 .04 .34", "@.38 .34 .34 .35 180 360", ".72 1 .72 .34"], V: [0.78, "0 1 .4 0", "-.4 0 .78 1"], W: [1.1, "0 1 .3 0", "-.3 0 .56 .9", "-.55 .94 .82 0", "-.82 0 1.1 1"], X: [0.72, "0.02 0 .68 1", ".02 1 .72 0"],
  Y: [0.72, "0 1 .36 .48", "-.36 .48 .72 1", ".36 .5 .36 0"], Z: [0.62, "^.62 1 .02 1", "-.6 1 0 0", "_0 0 .62 0"], "&": [0.78, "~.78 0 .22 .72 .28 .98 .5 .92 .46 .66 .06 .34 .12 .04 .42 .01 .74 .42"], "'": [0.08, "-.06 1.02 .02 .78"], "-": [0.3, "-0 .42 .3 .42"], ".": [0.06, "-.03 .05 .03 .05", "-.03 .09 .03 0"], ",": [0.08, "~.05 .08 .07 .02 0 -.14"],
  "0": [0.6, "@.3 .5 .25 .51 0 360"], "1": [0.3, ".18 0 .18 1", "-.18 1 .02 .86"], "2": [0.56, "@.26 .75 .22 .26 165 -25", "~.46 .64 .3 .35 .02 .015", "_.02 .015 .56 .015"], "3": [0.52, "@.21 .77 .22 .24 150 -90", "@.2 .27 .28 .28 95 -145"], "4": [0.62, "-.44 1 0 .3", "-0 .3 .62 .3", ".44 1 .44 0"], "5": [0.52, "-.12 1 .07 .54", "^.12 .98 .5 .98", "@.2 .29 .29 .3 116 -140"],
  "6": [0.58, "@.3 .3 .25 .31 0 360", "~.5 1 .2 .78 .05 .3"], "7": [0.54, "^.54 .98 .02 .98", "-.52 .98 .16 0"], "8": [0.56, "@.28 .77 .2 .24 0 360", "@.28 .27 .25 .28 0 360"], "9": [0.58, "@.28 .7 .25 .31 0 360", "~.08 0 .38 .22 .53 .7"],
  $: [0.54, "~.49 .84 .28 1.01 .05 .8 .27 .53 .52 .25 .28 -.01 .02 .17", "-.28 1.14 .28 -.14"], " ": [0.3],
};
type Pt = readonly [number, number];
function curve(p: Pt[]): Pt[] {
  const out: Pt[] = [], n = p.length, at = (i: number) => p[Math.max(0, Math.min(n - 1, i))], steps = 9;
  for (let i = 0; i < n - 1; i++) for (let s = 0; s < steps; s++) {
    const t = s / steps, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const q = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
    out.push([q(0), q(1)]);
  }
  return [...out, p[n - 1]];
}
/** Part of an oval: middle, radii, then where it starts and stops in degrees. */
function sweep([cx, cy, rx, ry, from, to]: number[], closed: boolean): Pt[] {
  const n = Math.ceil(Math.abs(to - from) / 10);
  return Array.from({ length: closed ? n : n + 1 }, (_, i) => { const a = ((from + ((to - from) * i) / n) * Math.PI) / 180; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
}
export type Lettering = { path: string; width: number };
/** Letters on a baseline at the origin, `size` tall, starting at x = 0 or centred on it. Letters it does not know are left as gaps. */
export function capitals(text: string, size: number, { gap = 0.27, fat = 0.082, middle = false }: { gap?: number; fat?: number; middle?: boolean } = {}): Lettering {
  const glyphs = [...text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replaceAll("\u2019", "'").toUpperCase()].map((c) => GLYPHS[c] ?? GLYPHS[" "]);
  const thin = fat * 0.3, width = glyphs.reduce((s, g) => s + g[0] + gap, -gap) * size, nib = 0.36, nx = Math.cos(nib), ny = Math.sin(nib);
  let x = middle ? -width / size / 2 : 0, path = "";
  const poly = (list: Pt[], hole = false) => {
    // Everything winds one way, so strokes that cross add up, and only the middle of an O is cut out.
    const turn = list.reduce((n, [a, b], i) => { const [c, e] = list[(i + 1) % list.length]; return n + a * e - c * b; }, 0), pts = turn > 0 === hole ? [...list].reverse() : list; path += `M${pts.map(([a, b]) => `${f((x + a) * size)} ${f(-b * size)}`).join("L")}Z`; };
  for (const [w, ...strokes] of glyphs) {
    for (const s of strokes) {
      const kind = /^[~@^_-]/.test(s) ? s[0] : "", v = (kind ? s.slice(1) : s).trim().split(/\s+/).map(Number), raw: Pt[] = [];
      for (let i = 0; i < v.length; i += 2) raw.push([v[i], v[i + 1]]);
      const arc = kind === "@", closed = arc && v[5] - v[4] === 360, p = arc ? sweep(v, closed) : kind === "~" ? curve(raw) : raw, n = p.length, left: Pt[] = [], right: Pt[] = [];
      for (let i = 0; i < n; i++) {
        const a = closed ? p[(i - 1 + n) % n] : p[Math.max(0, i - 1)], b = closed ? p[(i + 1) % n] : p[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
        const h = thin + (fat - thin) * Math.min(1, Math.abs(dx * ny + dy * nx) / l) ** 1.2, ox = (-dy / l) * h, oy = (dx / l) * h;
        left.push([p[i][0] + ox, p[i][1] + oy]); right.push([p[i][0] - ox, p[i][1] - oy]);
      }
      // A closed letter is two rings wound opposite ways, so the middle stays open.
      if (closed) { const big = (q: Pt[]) => Math.max(...q.map((v) => v[1])), inner = big(left) < big(right) ? left : right; poly(inner === left ? right : left); poly(inner, true); } else poly([...left, ...right.reverse()]);
      const foot = fat * 1.75, lip = fat * 0.24;
      if (!kind) for (const [ex, ey] of raw) if (ey === 0 || ey === 1) { const q = ey ? -1 : 1; poly([[ex - foot, ey], [ex + foot, ey], [ex + foot, ey + q * lip], [ex + fat * 0.95, ey + q * lip * 2.4], [ex - fat * 0.95, ey + q * lip * 2.4], [ex - foot, ey + q * lip]]); }
      if (kind === "^" || kind === "_") { const [ex, ey] = raw[raw.length - 1], q = kind === "^" ? -1 : 1, to = Math.sign(ex - raw[0][0]); poly([[ex, ey - q * thin], [ex + to * 0.015, ey + q * 0.17], [ex - to * 0.03, ey + q * 0.15], [ex - to * 0.11, ey + q * thin]]); }
    }
    x += w + gap;
  }
  return { path, width };
}
