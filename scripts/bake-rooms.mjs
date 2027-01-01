// Pictures for the bank, the owlery and the news, made here from our own scene and tiles: node scripts/bake-rooms.mjs [seals|fire|view <screenshot of the gate>]
// Run bake-ui.mjs first: the seals and the fire start from its seal and its burning coin. Writes public/ui/*.webp.
import path from "node:path"; import { fileURLToPath } from "node:url"; import sharp from "sharp";
const out = path.join(fileURLToPath(new URL("..", import.meta.url)), "public/ui/");
const rand = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, lerp = (a, b, t) => a + (b - a) * t, hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
/** Periodic gradient noise: repeats after px by py cells. */
function noise(seed, px, py) {
  const r = rand(seed), g = Array.from({ length: px * py }, () => { const a = r() * 6.2832; return [Math.cos(a), Math.sin(a)]; }), q = (t) => t * t * t * (t * (t * 6 - 15) + 10), m = (a, n) => ((a % n) + n) % n;
  return (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, at = (a, b) => { const e = g[m(j + b, py) * px + m(i + a, px)]; return e[0] * (u - a) + e[1] * (v - b); }, s = q(u), t = q(v); return lerp(lerp(at(0, 0), at(1, 0), s), lerp(at(0, 1), at(1, 1), s), t) * 1.5; };
}
function blur(F, w, h, r) {
  let a = F; const n = Math.ceil(r * 2.4), k = Array.from({ length: 2 * n + 1 }, (_, i) => Math.exp(-((i - n) ** 2) / (2 * r * r))), s = k.reduce((p, c) => p + c);
  for (const [dx, dy] of [[1, 0], [0, 1]]) { const o = new Float32Array(a.length); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let i = -n; i <= n; i++) v += k[i + n] * a[cl(y + dy * i, 0, h - 1) * w + cl(x + dx * i, 0, w - 1)]; o[y * w + x] = v / s; } a = o; }
  return a;
}
const said = (name, i) => console.log(name, `${i.width}x${i.height}`, (i.size / 1024).toFixed(1) + " KB");

const jobs = {
  /** The seal of bake-ui.mjs in six waxes, side by side: five for the street, and the bank's own last. */
  async seals() {
    const S = 112, src = await sharp(out + "seal.webp").resize(S, S).ensureAlpha().raw().toBuffer(), wax = ["#86281f", "#54404f", "#3a3531", "#96581f", "#3b4f5c", "#a8864c"].map(hex);
    const px = Buffer.alloc(S * S * 6 * 4);
    wax.forEach((c, n) => { for (let i = 0; i < S * S; i++) { const [r, g, , a] = src.subarray(i * 4, i * 4 + 4), body = Math.max(0, g - r) / 62, shine = Math.max(0, r - 12) * 0.95, o = (Math.floor(i / S) * S * 6 + n * S + i % S) * 4; c.forEach((v, k) => { px[o + k] = cl(v * body * 0.92 + shine * [1, 0.93, 0.84][k], 0, 255); }); px[o + 3] = a; } });
    said("seals", await sharp(px, { raw: { width: S * 6, height: S, channels: 4 } }).webp({ quality: 80, alphaQuality: 80, effort: 6 }).toFile(out + "seals.webp"));
  },
  /** Green fire along the bite in the coin: twelve frames side by side that loop. Each frame covers x 0.36 to 1.04 and y -0.2 to 0.7 of the coin's square. */
  async fire() {
    const N = 256, coin = await sharp(out + "coin-burning.webp").resize(N, N).ensureAlpha().raw().toBuffer(), x0 = Math.round(N * 0.36), y0 = Math.round(-N * 0.2), w = Math.round(N * 0.68), h = Math.round(N * 0.9), F = 12, solid = (x, y) => x >= 0 && y >= 0 && x < N && y < N && coin[(y * N + x) * 4 + 3] > 128;
    // Where the metal ends inside the coin's round outline is where it burns.
    const pad = 80, H = h + pad, lip = new Float32Array(w * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) { const X = x + x0, Y = y + y0, on = solid(X, Y); if (on && Math.hypot(X - N / 2, Y - N / 2) < N * 0.462 && (!solid(X + 2, Y - 1) || !solid(X + 1, Y - 2))) lip[y * w + x] = 1; }
    const fuel = blur(lip, w, H, 1.7), P = 96, sway = noise(3, 5, 3), tear = noise(7, 18, 4), fine = noise(11, 36, 9), big = noise(17, 6, 2), strip = Buffer.alloc(w * F * h * 4), tall = 78;
    for (let f = 0; f < F; f++) { const lift = f / F * P;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let heat = 0; const Y = y + lift;
        for (let d = 0; d < tall; d++) { const sx = x + sway(x / 34, (Y + d * 0.4) / P * 3) * d * 0.42 - d * 0.06, sy = y + d, i = Math.round(sx); if (i < 0 || i >= w) continue; const q = fuel[sy * w + i]; if (q > 0.02) heat = Math.max(heat, cl(q * 2.6) * (1 - d / (tall * cl(0.6 + 1.1 * big(sx / 26, Y / P * 2), 0.18, 1)))); }
        const torn = heat < 0.04 ? 0 : heat - (1 - heat) * (0.3 + tear(x / 10, Y / P * 4) * 1.0 + fine(x / 5, Y / P * 9) * 0.3), t = cl(torn * 1.1), o = (y * w * F + f * w + x) * 4, hot = ss(0.72, 1.06, t);
        const c = [lerp(lerp(14, 60, ss(0, 0.5, t)), 214, hot), lerp(lerp(96, 214, ss(0, 0.45, t)), 255, hot), lerp(lerp(62, 134, ss(0, 0.5, t)), 226, hot)];
        for (let k = 0; k < 3; k++) strip[o + k] = c[k]; strip[o + 3] = 255 * ss(0.02, 0.42, t) * 0.96;
      }
      // A tongue that has torn loose goes out: only what still touches the metal is kept, and a few sparks.
      const at = (i) => (Math.floor(i / w) * w * F + f * w + i % w) * 4 + 3, lit = (i) => strip[at(i)] > 24, home = new Uint8Array(w * h);
      for (let from = 0; from < w * h; from++) { if (home[from] || !lit(from)) continue; const part = [from]; let held = false; home[from] = 1;
        for (let n = 0; n < part.length; n++) { const i = part[n], x = i % w; held ||= fuel[i] > 0.05; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !home[j] && lit(j)) { home[j] = 1; part.push(j); } }
        if (!held && part.length > 26) for (const i of part) strip[at(i)] = 0; }
    }
    said("fire", await sharp(strip, { raw: { width: w * F, height: h, channels: 4 } }).webp({ quality: 60, alphaQuality: 62, effort: 6 }).toFile(out + "fire.webp"));
  },
  /** The newspaper's picture: a frame of our own street cut like a copper plate. Swelling lines lie along the form and cross in the shadows; the ink is all there is, so the paper shows through. */
  async view(from) {
    if (!from) return console.log("view: give it a screenshot of the gate, 16:9 or wider");
    const w = 2240, h = 1260, n = w * h, m = await sharp(from).metadata(), cw = Math.round(m.width * 0.86), crop = { left: Math.round(m.width * 0.09), top: Math.round(m.height * 0.05), width: cw, height: Math.round(cw * h / w) }, data = await sharp(from).extract(crop).resize(w, h).removeAlpha().raw().toBuffer(), L = new Float32Array(n);
    for (let i = 0; i < n; i++) L[i] = ((0.34 * data[i * 3] + 0.54 * data[i * 3 + 1] + 0.12 * data[i * 3 + 2]) / 255) ** 0.5;
    // Night is lifted to a tone a printer could cut: each part is judged against what lies round it.
    const around = blur(L, w, h, 110), wide = blur(L, w, h, 240), near = blur(L, w, h, 2.6), form = blur(L, w, h, 11), P = 12, line = (u, p = P) => Math.abs((((u / p) % 1) + 1) % 1 - 0.5) * 2, px = Buffer.alloc(n * 4), slow = noise(5, 6, 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, t = cl(0.51 + (near[i] - around[i]) * 2.5 + (around[i] - wide[i]) * 2.2 + (wide[i] - 0.36) * 0.4), bend = (form[i] - around[i]) * 46 + slow(x / w * 6, y / h * 4) * 16, aa = 0.17;
      const fat = cl(0.93 - t) * 0.92, deep = cl((0.5 - t) * 1.7), black = cl((0.24 - t) * 2.6), cut = (f, u, p) => ss(1 - f - aa, 1 - f + aa, line(u, p)) * ss(0.03, 0.12, f);
      let ink = Math.max(cut(fat, y + x * 0.05 + bend), cut(deep, x * 0.8 + y * 0.6 - bend), cut(black, x * 0.66 - y * 0.75 + bend, P * 0.9));
      const edge = near[i] - L[i]; ink = Math.max(ink, ss(0.018, 0.05, edge)); ink *= 1 - ss(0.022, 0.06, -edge) * 0.95; ink *= 1 - ss(0.8, 0.97, t);
      px.set([26, 17, 10, 255 * cl(ink)], i * 4);
    }
    said("view", await sharp(px, { raw: { width: w, height: h, channels: 4 } }).resize(1000, 562, { kernel: "lanczos3" }).webp({ quality: 1, alphaQuality: 12, effort: 6 }).toFile(out + "view.webp"));
  },
};
const [job, ...rest] = process.argv.slice(2);
for (const j of job ? [job] : ["seals", "fire"]) await jobs[j](...rest);
