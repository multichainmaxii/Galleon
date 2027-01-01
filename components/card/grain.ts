/** Server side. Soot, mist and paper tooth as tiny pictures worked out in code. Far quicker to draw than SVG filters, which take seconds. */
import { crc32, deflateSync } from "node:zlib";
import { rng } from "@/lib/look";

type Paint = (x: number, y: number) => readonly [r: number, g: number, b: number, alpha: number];
function png(w: number, h: number, paint: Paint): string {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) paint(x, y).forEach((v, i) => { raw[y * (w * 4 + 1) + 1 + x * 4 + i] = Math.max(0, Math.min(255, v)); });
  const chunk = (type: string, data: Buffer) => { const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8); out.writeUInt32BE(data.length); body.copy(out, 4); out.writeUInt32BE(crc32(body), body.length + 4); return out; };
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head.set([8, 6, 0, 0, 0], 8);
  return `data:image/png;base64,${Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]).toString("base64")}`;
}
/** Smooth noise that repeats, in layers. */
function clouds(seed: string, nx: number, ny: number, layers: number) {
  const r = rng(seed), grids = Array.from({ length: layers }, (_, l) => Array.from({ length: (nx << l) * (ny << l) }, r));
  return (u: number, v: number) => {
    let sum = 0, amp = 0.5;
    grids.forEach((g, l) => {
      const w = nx << l, h = ny << l, x = u * w, y = v * h, i = Math.floor(x), j = Math.floor(y), s = (t: number) => t * t * (3 - 2 * t), a = s(x - i), b = s(y - j), at = (p: number, q: number) => g[(p % w) + (q % h) * w];
      sum += amp * ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b); amp *= 0.5;
    });
    return sum / (1 - 0.5 ** layers);
  };
}
let kept: { tooth: string; stain: string } | null = null;
const tiles = () => {
  if (kept) return kept;
  const r = rng("tooth"), soot = clouds("stain", 9, 6, 4);
  return kept = {
    tooth: png(150, 150, () => { const n = r() + r() - 1; return n > 0 ? [255, 236, 200, n * 16] : [3, 3, 5, -n * 40]; }),
    stain: png(240, 150, (x, y) => { const n = soot(x / 240, y / 150); return [6, 6, 9, (n - 0.48) * 210]; }),
  };
};
/** The last pass over a picture, laid on top as plain images from the bottom up: soot, mist along the eye line, darkened corners, then the tooth of the paper. */
export function finish(w: number, h: number, x: number, y: number, dark = 0.8, mist = 0.5): { stain: string; air: string; edge: string; tooth: string } {
  const fog = clouds("mist", 3, 7, 4), eye = y / h;
  return {
    ...tiles(),
    air: png(200, 120, (i, j) => { const v = j / 120, near = Math.exp(-(((v - eye - 0.03) / 0.15) ** 2)); return [132, 118, 106, Math.max(0, fog(i / 200, v) - 0.36) * 560 * near * mist]; }),
    edge: png(120, 76, (i, j) => { const a = i / 119, b = j / 75, dx = (a - x / w) * (a < x / w ? 0.5 / (x / w) : 0.5 / (1 - x / w)) * 2, dy = b < eye ? (eye - b) / eye : ((b - eye) / (1 - eye)) * 0.9; return [4, 5, 8, Math.max(0, Math.hypot(dx * 0.95, dy * 0.8) - 0.34) * 300 * dark]; }),
  };
}
/** The same pass inside one SVG, for a browser to draw. */
export function finishSvg(w: number, h: number, x: number, y: number, dark?: number, mist?: number): string {
  const f = finish(w, h, x, y, dark, mist), full = (href: string) => `<image href="${href}" width="${w}" height="${h}" preserveAspectRatio="none"/>`;
  return full(f.stain) + full(f.air) + full(f.edge) + `<defs><pattern id="tooth" width="300" height="300" patternUnits="userSpaceOnUse"><image href="${f.tooth}" width="300" height="300"/></pattern></defs><rect width="${w}" height="${h}" fill="url(#tooth)"/>`;
}
