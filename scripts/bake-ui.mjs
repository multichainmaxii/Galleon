// Every texture in the interface, made here from numbers: node scripts/bake-ui.mjs [glass|edge|edgeSide|soot|pool|coin|embercoin|seal|plate|enamel|enamelBone|enamelDark|wear|dock|paper ...]
// Each material is a height field lit by one lantern above. Writes public/ui/*.webp and app/styles/wear.css. sharp comes with next, esbuild is a dev dependency.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import sharp from "sharp";
const root = fileURLToPath(new URL("..", import.meta.url)), out = path.join(root, "public/ui/"); fs.mkdirSync(out, { recursive: true });
const rand = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, lerp = (a, b, t) => a + (b - a) * t;
const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
/** Periodic gradient noise: repeats after px by py cells. */
function noise(seed, px, py) {
  const r = rand(seed), g = Array.from({ length: px * py }, () => { const a = r() * 6.2832; return [Math.cos(a), Math.sin(a)]; }), q = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  return (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, at = (a, b) => { const e = g[(((j + b) % py + py) % py) * px + (((i + a) % px + px) % px)]; return e[0] * (u - a) + e[1] * (v - b); };
    const s = q(u), t = q(v); return lerp(lerp(at(0, 0), at(1, 0), s), lerp(at(0, 1), at(1, 1), s), t) * 1.5; };
}
/** Octaves of the same over a w by h tile; px,py cells in the first octave. */
function fbm(seed, w, h, px, py, oct = 4, gain = 0.5) {
  const n = Array.from({ length: oct }, (_, i) => noise(seed + i * 97, px << i, py << i));
  return (x, y) => { let s = 0, a = 1, t = 0; for (let i = 0; i < oct; i++) { s += a * n[i](x / w * (px << i), y / h * (py << i)); t += a; a *= gain; } return s / t; };
}
const field = (w, h, f) => { const o = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) o[y * w + x] = f(x, y); return o; };
/** Three box passes, wrapping round the edges. */
function blur(src, w, h, r) {
  let a = src; r = Math.max(1, Math.round(r));
  for (let k = 0; k < 3; k++) for (const [n, m, dx, dy] of [[h, w, 1, w], [w, h, w, 1]]) { const o = new Float32Array(w * h);
    for (let j = 0; j < n; j++) { let s = 0; for (let i = -r; i <= r; i++) s += a[j * dy + ((i + m * 9) % m) * dx]; for (let i = 0; i < m; i++) { o[j * dy + i * dx] = s / (2 * r + 1); s += a[j * dy + ((i + r + 1) % m) * dx] - a[j * dy + ((i - r + m * 9) % m) * dx]; } } a = o; }
  return a;
}
const normals = (H, w, h, k) => (x, y) => { const i = (a, b) => H[((b + h) % h) * w + ((a + w) % w)]; return norm([(i(x - 1, y) - i(x + 1, y)) * k, (i(x, y - 1) - i(x, y + 1)) * k, 1]); };
const LAMP = norm([-0.22, -0.78, 0.62]), VIEW = [0, 0, 1], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], HALF = norm([LAMP[0], LAMP[1], LAMP[2] + 1]);
const spec = (n, p) => Math.pow(Math.max(0, dot(n, HALF)), p);
/** What old metal sees: one warm lantern above, a dim timber street, wet dark stone below. */
function room(n, rough) { const r = [2 * n[2] * n[0], 2 * n[2] * n[1], 2 * n[2] * n[2] - 1], a = Math.acos(cl(dot(r, LAMP), -1, 1)), up = -r[1];
  const lamp = 2.6 * Math.exp(-(a * a) / (0.05 + rough * 0.34)), haze = 0.3 * Math.exp(-(a * a) / (0.5 + rough)), wall = 0.05 + 0.13 * ss(-0.4, 0.8, up), low = 0.07 * ss(0.3, 0.9, -up);
  return [lamp + haze + wall + low * 0.6, lamp * 0.82 + haze * 0.8 + wall * 0.9 + low * 0.8, lamp * 0.52 + haze * 0.55 + wall * 0.78 + low]; }
const film = (x) => { x = Math.max(0, x); return cl((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)); }, srgb = (x) => 255 * Math.pow(cl(x), 1 / 2.2), lin = (hex) => [1, 3, 5].map((i) => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2));
async function save(name, w, h, f, { to = w, q = 82, alpha = true, aq = 90, clean = false } = {}) {
  const c = alpha ? 4 : 3, b = Buffer.alloc(w * h * c), r = rand(7);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = f(x, y), i = (y * w + x) * c, d = clean ? 0 : r() - 0.5; for (let k = 0; k < 3; k++) b[i + k] = cl(Math.round(p[k] + d), 0, 255); if (alpha) b[i + 3] = cl(Math.round(255 * p[3] + (p[3] > 0.004 && p[3] < 0.996 ? d : 0)), 0, 255); }
  let s = sharp(b, { raw: { width: w, height: h, channels: c } }); if (to !== w) s = s.resize(to, null, { kernel: "lanczos3" });
  const i = await s.webp(clean ? { lossless: true, effort: 6 } : { quality: q, alphaQuality: aq, effort: 6 }).toFile(out + name + ".webp"); console.log(name, i.width + "x" + i.height, (i.size / 1024).toFixed(1) + " KB");
}
const mask = async (w, h, body) => { const { data } = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%"/><g fill="#fff" stroke="#fff" stroke-width="0">${body}</g></svg>`)).greyscale().raw().toBuffer({ resolveWithObject: true }); return Float32Array.from(data, (v) => v / 255); };
/** A struck relief: steep at the outline, pillowed in the middle. */
const pillow = (m, w, h, r) => { const a = blur(m, w, h, r * 0.18), b = blur(m, w, h, r * 0.5), c = blur(m, w, h, r); return m.map((v, i) => a[i] * 0.35 + v * (b[i] * 0.35 + c[i] * 0.5)); };
/** Paints beads of water or bubbles in the glass: lit from above, so the bright crescent sits low inside and one spark sits high. */
function bead(P, w, h, cx, cy, r, k, wrapY) { const R = Math.ceil(r + 1); for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const dx = i - (cx % 1), dy = j - (cy % 1), d = Math.hypot(dx, dy * 0.93) / r; if (d > 1.15) continue; let y = Math.floor(cy) + j; if (wrapY) y = (y + h) % h; else if (y < 0 || y >= h) continue; const x = (Math.floor(cx) + i + w) % w, q = (y * w + x), cover = ss(1.12, 0.85, d), v = dy / r;
    const low = ss(0.15, 0.85, v) * ss(1.05, 0.7, d), rim = ss(0.6, 0.95, d) * ss(0.5, -0.6, v), sp = Math.exp(-((dx / r + 0.22) ** 2 + (v + 0.48) ** 2) * 26); P.add[q] += cover * k * (low * 46 + sp * 120); P.dark[q] += cover * k * (rim * 0.5 + 0.12); P.cover[q] = Math.max(P.cover[q], cover * k); } }

const GLASS = 0.945;   // how much of the live street the pane hides
/** The pane's own face as grey values, on a 384 tile that wraps. */
let kept; function pane() { if (kept) return kept;
  const N = 384, r = rand(11), ream = fbm(3, N, N, 3, 3, 2, 0.4), grime = fbm(41, N, N, 4, 4, 5, 0.62), fine = fbm(77, N, N, 64, 64, 2), P = { add: new Float32Array(N * N), dark: new Float32Array(N * N), cover: new Float32Array(N * N) }, at = normals(field(N, N, (x, y) => ream(x, y) * 9), N, N, 1.1);
  for (let i = 0; i < 46; i++) bead(P, N, N, r() * N, r() * N, 0.8 + r() ** 3 * 1.7, 0.16 + r() * 0.2, true);
  for (let i = 0; i < 520; i++) { const q = Math.floor(r() * N * N); P.add[q] += 3 + r() * 9; }
  for (let i = 0; i < 34; i++) { let x = r() * N, y = r() * N, a = r() * 6.28; const bend = (r() - 0.5) * 0.02, n = 14 + r() * 70, k = 1.6 + r() * 3.2; for (let j = 0; j < n; j++) { const e = Math.sin(Math.PI * j / n) * k, X = ((x % N) + N) % N, Y = ((y % N) + N) % N, x0 = Math.floor(X), y0 = Math.floor(Y), u = X - x0, v = Y - y0; for (const [i2, j2, wt] of [[0, 0, (1 - u) * (1 - v)], [1, 0, u * (1 - v)], [0, 1, (1 - u) * v], [1, 1, u * v]]) P.add[((y0 + j2) % N) * N + (x0 + i2) % N] += e * wt; x += Math.cos(a); y += Math.sin(a); a += bend; } }
  const F = field(N, N, (x, y) => { const n = at(x, y), g = grime(x, y); return Math.round(13.5 - (n[0] * 0.5 + n[1] * 0.85) * 16 + g * 3 + ss(0.1, 0.55, g) * 4 + fine(x, y) + P.add[y * N + x]); });
  return (kept = (x, y) => F[((Math.floor(y) % N) + N) % N * N + ((Math.floor(x) % N) + N) % N]); }
const jobs = {
  /** Smoked crown glass: slow reams, seed bubbles, wiping marks, hair scratches, dust. Shown at 256 CSS pixels. */
  async glass() { const v = pane(); await save("glass", 384, 384, (x, y) => { const c = v(x, y); return [c * 1.05, c, c * 0.95, GLASS]; }, { clean: true }); },
  /** Where the pane ends: soot, breath and beads of water thin out into clear glass. axis: 0 top edge, 1 left edge, 2 soot under the top bar.
      Two pixels to a CSS pixel, so it repeats with the pane, and its thick end carries the pane's own marks: no seam where one takes over from the other. */
  async edge(axis = 0, name = "edge", w = 512, h = 208) {
    const along = axis === 1 ? h : w, deep = axis === 1 ? w : h, r = rand(23 + axis), big = fbm(5 + axis, along, along, 3, 3, 5, 0.55), wisp = fbm(61 + axis, along, along, 12, 12, 4, 0.6), P = { add: new Float32Array(w * h), dark: new Float32Array(w * h), cover: new Float32Array(w * h) }, glass = pane();
    const dens = (s, d) => { const t = d / deep; return ss(axis === 2 ? 0.0 : 0.08, axis === 2 ? 0.7 : 0.86, t + (big(s, d) * 0.42 + wisp(s, d) * 0.12) * ss(0, 0.25, t) * ss(1, 0.6, t)); };
    if (axis !== 2) { const put = []; for (let k = 0; k < 9000 && put.length < (axis ? 460 : 330); k++) { const s = r() * along, d = r() * deep, t = dens(s, d), want = Math.exp(-((t - 0.42) ** 2) / 0.05) * ss(-0.25, 0.35, wisp(s * 0.5, d * 0.5) + big(d, s)); if (r() > want) continue; const rad = 0.9 + r() ** 4 * 4.6; if (put.some((p) => Math.hypot(p[0] - s, p[1] - d) < p[2] + rad + 1)) continue; put.push([s, d, rad]); bead(P, w, h, axis ? d : s, axis ? s : d, rad, 0.8 + r() * 0.5, axis === 1); } }
    await save(name, w, h, (x, y) => { const [s, d0] = axis === 1 ? [y, x] : [x, y], d = axis === 2 ? deep - 1 - d0 : d0, i = y * w + x, a = dens(s, d) * (axis === 2 ? 0.94 : GLASS), breath = Math.exp(-((a - 0.4) ** 2) / 0.04) * (0.5 + wisp(s, d)) * (axis === 2 ? 0 : 15), near = axis === 2 ? 0 : ss(0.55, 0.9, d / deep), own = near ? glass((axis === 1 ? d - deep : s) * 0.75, (axis === 1 ? s : d - deep) * 0.75) : 0, v = lerp(13.5, own, near) + breath + P.add[i], A = cl(a + P.dark[i] * 0.45 + P.cover[i] * 0.1); return [v * 1.05, v * 1.0, v * 0.95, A]; }, { q: 88, aq: 78 });
  },
  edgeSide: () => jobs.edge(1, "edge-side", 280, 512),
  soot: () => jobs.edge(2, "soot", 512, 176),
  /** The vitrine floor: black baize, each fibre laid one by one, under a single lamp. */
  async pool() {
    const w = 512, h = 260, r = rand(5), H = new Float32Array(w * h), nap = fbm(8, w, h, 16, 8, 3), big = fbm(9, w, h, 4, 2, 3);
    for (let i = 0; i < 42000; i++) { let x = r() * w, y = r() * h, a = r() * 6.28, n = 4 + r() * 9, c = (r() - 0.5) * 0.7, z = 0.35 + r() * 0.65; for (let j = 0; j < n; j++) { const X = Math.round(x + w) % w, Y = Math.round(y + h) % h, q = Y * w + X; H[q] = H[q] * 0.55 + z * 0.45; x += Math.cos(a); y += Math.sin(a) * 0.8; a += c; } }
    const S = field(w, h, (x, y) => { let s = 0; for (const [a, b, k] of [[0, 0, 4], [1, 0, 2], [-1, 0, 2], [0, 1, 2], [0, -1, 2], [1, 1, 1], [-1, 1, 1], [1, -1, 1], [-1, -1, 1]]) s += k * H[((y + b + h) % h) * w + ((x + a + w) % w)]; return s / 16; }), at = normals(field(w, h, (x, y) => S[y * w + x] * 0.8 + nap(x, y) * 0.5), w, h, 0.42), felt = lin("#6d5c4a");
    await save("pool", w, h, (x, y) => { const n = at(x, y), dx = (x - w / 2) / (w * 0.5), dy = (y - h * 0.47) / (h * (y < h * 0.47 ? 0.47 : 0.53)), d = Math.hypot(dx, dy), fall = Math.pow(cl(1 - d * d * (1 + 0.1 * big(x, y))), 1.7), lit = (0.12 + 0.95 * Math.max(0, dot(n, LAMP))) * 0.62 * (0.2 + fall); return [...felt.map((c, k) => srgb(film(c * lit * [1.08, 0.94, 0.76][k] * 1.15))), fall * 0.92]; }, { q: 78, aq: 78 });
  },
  /** A struck galleon: one gold coin, worn by thumbs. burn > 0 eats it with green fire. */
  async coin(burn = 0, name = "coin") {
    const N = 640, c = N / 2, R = N * 0.47, sc = N / 640, ship = await mask(N, N, `<g transform="translate(320 330) scale(1.24)"><path d="M-128 34C-96 44 -40 50 0 50C46 50 92 42 122 20L134 24C126 66 104 100 82 106L-78 106C-104 92 -122 62 -128 34Z"/><path d="M-6 -150H4V44H-6Z M-78 -112H-70V40H-78Z M66 -104H74V34H66Z"/><path d="M-50 -132C-20 -124 24 -124 48 -132C62 -100 62 -78 52 -56C24 -48 -26 -48 -56 -56C-44 -82 -44 -104 -50 -132Z M-58 -46C-26 -38 30 -38 58 -46C70 -20 68 6 58 26C28 34 -30 34 -64 26C-50 0 -50 -22 -58 -46Z"/><path d="M-108 -92C-94 -88 -72 -88 -62 -94C-56 -70 -60 -20 -70 14C-88 20 -108 18 -122 12C-104 -20 -102 -58 -108 -92Z M66 -88C80 -84 98 -84 106 -90C112 -66 108 -24 98 6C88 12 76 12 66 10C74 -20 74 -56 66 -88Z"/><path d="M4 -150C18 -160 30 -142 46 -152L44 -138C30 -130 18 -146 4 -136Z M122 20L168 -8L170 -2L128 30Z"/></g>`),
      cut = await mask(N, N, `<g transform="translate(320 330) scale(1.24)" fill="none" stroke="#fff"><path stroke-width="3.4" d="M-116 62C-70 74 60 76 116 50M-104 82C-60 92 56 94 100 74M-20 -126C-12 -104 -12 -76 -20 -52M22 -126C30 -104 30 -76 22 -52M-24 -40C-14 -16 -14 8 -24 28M26 -40C36 -16 36 8 26 28M-88 -90C-80 -60 -84 -10 -96 14"/></g>`),
      sea = await mask(N, N, `<g fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round"><path d="M112 480q26 -9 52 0t52 0 52 0 52 0 52 0 52 0 52 0 52 0M150 511q26 -9 52 0t52 0 52 0 52 0 52 0 52 0M206 541q26 -9 52 0t52 0 52 0 52 0"/></g>`);
    const A = pillow(ship, N, N, 24), B = blur(cut, N, N, 1.6), S = pillow(sea, N, N, 7), wob = fbm(31, N, N, 3, 3, 4), dings = fbm(35, N, N, 12, 12, 3), pit = fbm(37, N, N, 60, 60, 2), rr = rand(3), scr = new Float32Array(N * N);
    for (let i = 0; i < 130; i++) { let x = rr() * N, y = rr() * N, a = rr() * 6.28; const n = 8 + rr() * 60, k = rr() * 0.5; for (let j = 0; j < n; j++) { const q = (Math.round(y + N) % N) * N + Math.round(x + N) % N; scr[q] = k; x += Math.cos(a); y += Math.sin(a); } }
    const scs = blur(scr, N, N, 1), rad = (x, y) => { const t = Math.atan2(y - c, x - c); return Math.hypot(x - c, y - c) / (R * (1 + 0.008 * Math.sin(t * 3 + 1) + 0.006 * Math.sin(t * 7))); };
    const H0 = field(N, N, (x, y) => { const d = rad(x, y), t = Math.atan2(y - c, x - c), n = 76, u = ((t / 6.2832 * n) % 1 + 1) % 1 - 0.5, bx = u * 6.2832 / n * 0.875 * R, by = (d - 0.875) * R, bd = Math.sqrt(Math.max(0, 1 - (bx * bx + by * by) / 85)) * 6, i = y * N + x, rim = ss(0.905, 0.93, d) * 9; return (d > 1 ? 0 : 6 + rim + (d < 0.905 ? bd : 0) + (d < 0.84 ? A[i] * 15 - B[i] * 5 * ship[i] + S[i] * 5 * (1 - ship[i]) : 0)) * (1 - ss(0.965, 1.0, d) * 0.9) + dings(x, y) * 0.9 + wob(x, y) * 3 - scs[i] * 1.5; });
    const eat = (x, y) => (Math.hypot(x - N * 0.98, y - N * 0.1) / N - 0.49) + wob(x, y) * 0.13 + dings(x, y) * 0.06 + pit(x, y) * 0.012, H1 = burn ? H0.map((v, i) => { const e = eat(i % N, Math.floor(i / N)); return v - 14 * ss(0.05, 0, e) + dings(i % N * 2, Math.floor(i / N) * 2) * 5 * ss(0.16, 0.02, e); }) : H0;
    const H = blur(H1, N, N, 1.1), low = blur(H, N, N, 9), at = normals(H, N, N, 0.42), gold = lin("#dba25c"), dirt = lin("#24170c");
    await save(name, N, N, (x, y) => { const d = rad(x, y), i = y * N + x, n = at(x, y), cave = cl((low[i] - H[i]) * 0.16 + 0.12 + pit(x, y) * 0.1), high = cl((H[i] - low[i]) * 0.18), E = room(n, 0.35 + cave * 0.6 - high * 0.2), occ = 1 - cave * 0.75, e = burn ? eat(x, y) : 9, char = ss(0.2, 0.025, e + dings(x, y) * 0.07), dif = Math.max(0, dot(n, LAMP));
      let p = E.map((v, k) => { const m = lerp(lerp(gold[k], dirt[k], cl(cave * 1.5)), gold[k] * 1.12, high * 0.6); return (m * v * occ * 1.5 + dirt[k] * dif * cave * 0.6) * (1 - char * 0.93) + char * 0.012 * (0.4 + dif); });
      if (burn) { const hot = Math.exp(-Math.pow(cl(e, 0, 1) / 0.0105, 2)) * (0.45 + 0.9 * ss(-0.3, 0.45, dings(x * 1.6, y * 1.6))), vein = Math.exp(-Math.pow(pit(x * 0.42, y * 0.42) / 0.035, 2)) * ss(0.075, 0.0, e) * 0.35, warm = Math.exp(-e / 0.06) * 0.05; p = [p[0] + hot * 0.3 + vein * 0.03 + warm * 0.05, p[1] + hot * 1.5 + vein * 0.5 + warm * 0.55, p[2] + hot * 0.55 + vein * 0.17 + warm * 0.24]; }
      return [...p.map((v) => srgb(film(v))), ss(1.004, 0.992, d) * (burn ? ss(-0.003, 0.003, e) : 1)]; }, { to: burn ? 256 : 160, q: 84 });
  },
  embercoin: () => jobs.coin(1, "coin-burning"),
  /** Bottle-green sealing wax, pressed once with a flame. */
  async seal() {
    const N = 640, c = N / 2, flame = await mask(N, N, `<path d="M322 168C330 226 408 262 408 350C408 414 368 452 318 452C266 452 232 412 232 362C232 322 252 300 268 270C274 296 284 304 296 308C286 256 296 206 322 168Z"/>`), core = await mask(N, N, `<path d="M324 318C330 350 360 366 360 398C360 426 342 442 319 442C296 442 280 424 280 402C280 378 300 366 324 318Z"/>`);
    const F = pillow(flame, N, N, 20), C = pillow(core, N, N, 12), soft = fbm(51, N, N, 4, 4, 3), skin = fbm(53, N, N, 22, 22, 3), pit = fbm(57, N, N, 90, 90, 1), an = (t) => 1 + 0.045 * Math.sin(2 * t + 0.6) + 0.035 * Math.sin(3 * t + 2) + 0.022 * Math.sin(5 * t + 1) + 0.013 * Math.sin(9 * t) + 0.05 * Math.exp(-((t - 1.95) ** 2) * 14), R = N * 0.425;
    const H = blur(field(N, N, (x, y) => { const t = Math.atan2(y - c, x - c), D = Math.hypot(x - c, y - c), o = D / (R * an(t)), p = Math.hypot(x - c - 3, y - c - 4) / (N * 0.29), i = y * N + x; if (o > 1) return 0; const body = Math.sqrt(1 - Math.pow(o, 5)) * 40, press = ss(1.03, 0.97, p), lip = Math.exp(-((p - 1.09) ** 2) / 0.0045) * (8 + soft(x, y) * 9), ring = Math.exp(-((p - 0.88) ** 2) / 0.0006) * 4; return body + lip - press * 17 + ring + F[i] * 15 * press - C[i] * 9 * press + soft(x, y) * 7 + skin(x, y) * 1.5; }), N, N, 2), low = blur(H, N, N, 12), deep = blur(H, N, N, 26), at = normals(H, N, N, 0.26), wax = lin("#124b33"), thin = lin("#2c9c69");
    await save("seal", N, N, (x, y) => { const t = Math.atan2(y - c, x - c), o = Math.hypot(x - c, y - c) / (R * an(t)), i = y * N + x, n = at(x, y), l = dot(n, LAMP), wrap = cl((l + 0.35) / 1.35), occ = cl(1 - (low[i] - H[i]) * 0.085, 0.2, 1.15), sss = cl((H[i] - deep[i]) * 0.018, 0, 0.35) + ss(0.86, 1, o) * 0.12, rough = 0.5 + 0.5 * skin(x, y), s = spec(n, 150) * 0.75 * (0.5 + rough * 0.8) + spec(n, 22) * 0.07, dust = ss(0.42, 0.7, pit(x, y)) * 0.008;
      return [...wax.map((w, k) => srgb(film((w * (0.05 + wrap ** 3 * 1.0) + thin[k] * sss * wrap * 0.4) * occ * 0.95 + s * [1, 0.86, 0.62][k] + dust))), ss(1.0, 0.985, o)]; }, { to: 256, q: 86 });
  },
  /** The door plate: rolled brass, tarnished from the edges in, polished by hands in the middle. */
  async plate() {
    const w = 1200, h = 224, r = rand(17), tar = fbm(71, w, h, 6, 1, 6, 0.6), dent = fbm(73, w, h, 10, 2, 3), pit = fbm(79, w, h, 220, 41, 2, 0.7), scr = new Float32Array(w * h);
    for (let i = 0; i < 620; i++) { let x = r() * w, y = r() * h, a = (r() - 0.5) * 6.28; const n = 10 + r() ** 2 * 150, k = 0.15 + r() * 0.6, b = (r() - 0.5) * 0.008; for (let j = 0; j < n; j++) { if (x < 0 || y < 0 || x >= w || y >= h) break; scr[Math.floor(y) * w + Math.floor(x)] = Math.max(k * Math.sin(Math.PI * j / n), scr[Math.floor(y) * w + Math.floor(x)]); x += Math.cos(a); y += Math.sin(a); a += b; } }
    const S = blur(scr, w, h, 1), pin = [[46, h / 2], [w - 46, h / 2]], box = (x, y) => { const q = 16, dx = Math.abs(x - w / 2) - (w / 2 - 6 - q), dy = Math.abs(y - h / 2) - (h / 2 - 6 - q); return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - q + dent(x, y) * 1.6; };
    const H = blur(field(w, h, (x, y) => { let z = 10 * ss(0, -13, box(x, y)) + dent(x, y) * 0.9 + tar(x, y) * 0.25 - ss(0.42, 0.75, pit(x, y)) * 0.5; for (const [a, b] of pin) { const d = Math.hypot(x - a, y - b); if (d < 17) z += Math.sqrt(1 - (d / 17) ** 2) * 9; else z -= 2.4 * Math.exp(-((d - 19) ** 2) / 7); } return z; }), w, h, 1), low = blur(H, w, h, 8), at = normals(H, w, h, 0.34), brass = lin("#bd9c70"), brown = lin("#3d2a17");
    await save("plate", w, h, (x, y) => { const i = y * w + x, b = box(x, y), n = at(x, y), edge = Math.exp(b / 26), near = Math.min(...pin.map(([a, c]) => Math.hypot(x - a, y - c))), t = cl(0.16 + tar(x, y) * 0.5 + edge * 0.5 + Math.exp(-((near - 22) ** 2) / 60) * 0.5 + pit(x, y) * 0.12), worn = Math.exp(-((b + 5) ** 2) / 14) * 0.5, E = room(n, 0.9), l = Math.max(0, dot(n, LAMP)), occ = cl(1 - (low[i] - H[i]) * 0.14, 0.3, 1.15);
      return [...brass.map((c, k) => { const m = lerp(c, brown[k], cl(t - worn)); return srgb(film(m * (E[k] * 1.0 + l * 0.34) * occ * 1.0 + (S[i] * 0.34 - (S[i - w - 1] || 0) * 0.27) * c)); }), ss(0.8, -0.8, b)]; }, { to: 600, q: 86 });
  },
  /** Vitreous enamel on iron, as on old shop plates: one flat colour, faint orange peel, lost along the edges where it was knocked. */
  async enamel(hex = "#55c78d", name = "enamel-green", seed = 5, bare = "#33261d") {
    const w = 700, h = 104, peel = fbm(seed, w, h, 70, 10, 2), slow = fbm(seed + 1, w, h, 7, 1, 3), knock = fbm(seed + 2, w, h, 40, 6, 4, 0.6), where = fbm(seed + 3, w, h, 16, 3, 2), box = (x, y) => { const q = 5, dx = Math.abs(x + 0.5 - w / 2) - (w / 2 - 1 - q), dy = Math.abs(y + 0.5 - h / 2) - (h / 2 - 1 - q); return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - q; };
    const lost = (x, y) => ss(-0.4, 0.4, box(x, y) + 0.9 + knock(x, y) * 1.1 + ss(0.38, 0.66, where(x, y)) * (3.2 + knock(x, y) * 7)), H = field(w, h, (x, y) => 1.6 * ss(0, -5, box(x, y)) - lost(x, y) * 2.2 + peel(x, y) * 0.35 + slow(x, y) * 1.2), at = normals(H, w, h, 0.4), c = lin(hex), iron = lin(bare);
    await save(name, w, h, (x, y) => { const n = at(x, y), l = dot(n, LAMP) / LAMP[2], k = lost(x, y), t = 0.93 + (l - 1) * 0.5 + slow(x, y) * 0.1 - 0.07 * Math.exp(box(x, y) / 9), m = 0.7 + knock(x * 2, y * 2) * 0.9; return [...c.map((v, i) => srgb(lerp(v * cl(t, 0.3, 1.25), iron[i] * cl(l) * m, k))), ss(0.6, -0.6, box(x, y))]; }, { q: 88 });
  },
  enamelBone: () => jobs.enamel("#e6dabe", "enamel-bone", 45),
  enamelDark: () => jobs.enamel("#171411", "enamel-dark", 45, "#6a5a47"),
  /** Gilt sign-writing rubs off glass in flecks; used as a mask on the two display sizes only. */
  async wear() {
    const N = 384, a = fbm(91, N, N, 32, 32, 3, 0.6), b = fbm(92, N, N, 4, 4, 3);
    await save("wear", N, N, (x, y) => { const t = 0.5 - 0.2 * ss(0.0, 0.5, b(x, y)); return [0, 0, 0, Math.round((1 - 0.75 * ss(t, t + 0.1, a(x, y))) * 12) / 12]; }, { q: 20, a: 100 });
  },
  /** The dock's six pictures, cut in the manner of a copper plate: swelling bone lines that wrap the form, from the house's own drawings. One strip, 40 CSS pixels a cell. */
  async dock() {
    const { Ink, move, wandArt, petArt, hangingArt } = await drawings(), ramp = (id, a, b, x = 1, y = 0) => `<linearGradient id="${id}" x2="${x}" y2="${y}"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
    const inked = (f) => { const k = new Ink("d"); return k.wrap(f(k)); }, cells = [
      [inked((k) => `<g transform="translate(50 50) rotate(40) scale(.5) translate(0 60)">${wandArt(k, "wand-firstlight")}</g>`), { angle: 40 }],
      [inked((k) => move(50, 95, petArt(k, "pet-cat"), 0.67))],
      [inked((k) => move(50, 94, hangingArt(k, "robe-plum"), 0.25)), { angle: 78 }],
      [inked((k) => move(50, 94, petArt(k, "pet-owl"), 0.65))],
      [`<defs>${ramp("n", "#555", "#fff")}${ramp("m", "#222", "#999", 0, 1)}</defs><g transform="rotate(-7 50 50)"><path d="M20 12H74V88H26Q20 88 20 82Z" fill="url(#n)"/><path d="M74 24H86V80Q86 88 79 88Q74 88 74 82Z" fill="url(#m)"/><path fill="#050505" d="M27 19H67V29H27ZM27 34H67V36.500H27ZM27 42H45V62H27ZM50 43H67V45.500H50ZM50 49H67V51.500H50ZM50 55H67V57.500H50ZM50 61H62V63.500H50ZM27 69H67V71.500H27ZM27 75H67V77.500H27ZM27 81H55V83H27Z"/></g>`, { angle: 83, pitch: 2 }],
      [`<defs>${ramp("v", "#444", "#fff", 1, -0.6)}${ramp("w", "#fff", "#333", 1, -0.6)}</defs><circle cx="50" cy="50" r="41" fill="url(#v)"/><circle cx="50" cy="50" r="33" fill="#060606"/><circle cx="50" cy="50" r="30" fill="url(#w)"/>${Array.from({ length: 8 }, (_, i) => `<g transform="rotate(${i * 45} 50 50)"><circle cx="50" cy="13" r="2.300" fill="#050505"/><path d="M47.500 48V24H52.500V48Z" fill="#fafafa" stroke="#050505" stroke-width="2"/><circle cx="50" cy="23" r="4.200" fill="#fff" stroke="#050505" stroke-width="2"/></g>`).join("")}<circle cx="50" cy="50" r="9" fill="url(#v)" stroke="#050505" stroke-width="2.500"/>`],
    ];
    const strip = await Promise.all(cells.map(async ([body, o], i) => ({ input: await engrave(body, 40, o), left: i * 120, top: 0 })));
    const i = await sharp({ create: { width: 720, height: 120, channels: 4, background: { r: 222, g: 208, b: 176, alpha: 0 } } }).composite(strip).webp({ quality: 10, alphaQuality: 70, effort: 6 }).toFile(out + "dock.webp"); console.log("dock 720x120", (i.size / 1024).toFixed(1) + " KB");
  },
  /** Laid paper: fine wire lines from the mould, a little cloud in the pulp, a few hairs. Three pixels to a CSS pixel, and nearly flat, so it reads as paper and not as plaster.
      `paper` is the newspaper's stock and tiles at 256. `sheet` is a whole torn leaf for border-image: 40 deep corners round a middle of 256, one height field all through, so nothing meets at a seam. */
  async paper() {
    const M = 768, r = rand(11), cloud = fbm(100, M, M, 5, 5, 4, 0.55), tooth = fbm(200, M, M, 96, 96, 3, 0.7), slub = fbm(300, M, M, 9, 64, 2), hair = new Float32Array(M * M);
    const thread = (F, w, h, { len, wide, lift, curl, x = r() * w, y = r() * h, turn = r() * 6.2832 }) => { let bend = (r() - 0.5) * curl; const n = Math.ceil(len / 0.7);
      for (let k = 0; k < n; k++) { const b = Math.sqrt(Math.sin(k / n * Math.PI)), rad = wide * (0.5 + 0.5 * b), R = Math.ceil(rad + 0.6); bend += (r() - 0.5) * curl * 0.35; turn += bend; x += Math.cos(turn) * 0.7; y += Math.sin(turn) * 0.7;
        for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const px = Math.floor(x) + i, py = Math.floor(y) + j, d = Math.hypot(px - x, py - y) / (rad + 0.35); if (d < 1) { const q = (((py % h) + h) % h) * w + (((px % w) + w) % w); F[q] = Math.max(F[q], lift * b * Math.sqrt(1 - d * d)); } } } };
    for (let i = 0; i < 150; i++) thread(hair, M, M, { len: 10 + r() * 40, wide: 0.5 + r() * 0.5, lift: 0.2 + r() ** 3 * 0.8, curl: 0.05 });
    // Wires lie across at 3.2 CSS pixels and the chains that hold them down stand 64 apart.
    const wire = (x, y) => Math.cos(y / M * 80 * 6.2832 + slub(x, y) * 1.6) * (0.65 + cloud(x, y) * 0.5) + 1.3 * Math.exp(-((((x + 96) % 192) - 96 + cloud(y, x) * 5) ** 2) / 9), H = field(M, M, (x, y) => wire(x, y) * 0.5 + tooth(x, y) * 0.7), at = normals(H, M, M, 0.075);
    const C = field(M, M, cloud), base = [179, 156, 122], warm = [160, 135, 100], old = [92, 72, 50];
    const tone = (x, y, flat = 1) => { const i = (((y % M) + M) % M) * M + (((x % M) + M) % M), X = i % M, Y = (i - X) / M, t = cl(0.36 + C[i] * 0.55), g = 1 + (dot(at(X, Y), LAMP) / LAMP[2] - 1) * 0.55 * flat; return base.map((b, k) => lerp(lerp(b, warm[k], t) * g, old[k], hair[i] * 0.3)); };
    await save("paper", M, M, (x, y) => tone(x, y, 0.8).map((v, k) => v * [0.955, 0.96, 0.985][k]), { alpha: false, q: 64 });
    const K = 120, W = M + 2 * K, hairs = new Float32Array(W * W), lines = [[41, 20, 30], [43, 20, 30], [47, 14, 11], [53, 14, 11]].map(([seed, rest, swing]) => { const f = fbm(seed, M, M, 6, 1, 6, 0.6); return (s) => rest + f((((s - K) % M) + M) % M, 0) * swing; }), rag = fbm(61, M, M, 60, 60, 3, 0.7);
    const edge = (x, y) => { const d = [y - lines[0](x), W - 1 - y - lines[1](x), x - lines[2](y), W - 1 - x - lines[3](y)].sort((a, b) => a - b), t = cl((d[1] - d[0]) / 16); return d[0] - 4 * (1 - t) * (1 - t); };
    // A few short hairs stand out of the tear, above and below only: the sides were torn against a rule.
    for (let i = 0; i < 26; i++) { const x = K / 2 + r() * (W - K), low = r() < 0.5, y = low ? W - 1 - lines[1](x) - 2 : lines[0](x) + 2; thread(hairs, W, W, { len: 6 + r() ** 2 * 10, wide: 0.45, lift: 0.3 + r() * 0.4, curl: 0.12, x, y, turn: (low ? 1 : -1) * (0.3 + r() * 2.5) }); }
    await save("sheet", W, W, (x, y) => { const q = (((x - K) % M) + M) % M, p = (((y - K) % M) + M) % M, d = edge(x, y) + rag(q, p) * 3.4, lip = 30 * Math.exp(-(((d - 3) / 3.4) ** 2)), worn = 1 - 0.2 * Math.exp(-Math.max(0, d - 4) / 30) * (1 + C[p * M + q]), h = hairs[y * W + x]; return [...tone(x - K, y - K).map((v) => v * worn + lip + h * 12), Math.max(ss(-1.8, 2.2, d), h * 0.8)]; }, { q: 64, aq: 66 });
  },
};
/** The card pictures are TypeScript, so esbuild makes them readable first. */
async function drawings() {
  const { build } = await import("esbuild"), { outputFiles } = await build({ stdin: { contents: 'export { Ink, move } from "@/components/card/ink"; export { wandArt, petArt } from "@/components/card/gear"; export { hangingArt } from "@/components/card/wizard";', resolveDir: root }, bundle: true, write: false, format: "esm", platform: "neutral", alias: { "@": root.replace(/\/$/, "") } });
  return import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString("base64")}`);
}
/** Turns a drawing into bone lines on nothing. `angle` is the way the lines run, `pitch` the gap between them in CSS pixels. */
async function engrave(body, size, { angle = 24, pitch = 1.75, wrap = 0.9 } = {}) {
  const s = 6, W = size * s, n = W * W, data = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}" viewBox="0 0 100 100">${body}</svg>`)).ensureAlpha().raw().toBuffer(), A = new Float32Array(n), Lm = new Float32Array(n);
  for (let i = 0; i < n; i++) { A[i] = data[i * 4 + 3] / 255; Lm[i] = (0.3 * data[i * 4] + 0.59 * data[i * 4 + 1] + 0.11 * data[i * 4 + 2]) / 255; }
  const mask = A.map((a) => ss(0.5, 0.8, a)), on = Array.from(Lm.filter((_, i) => mask[i] > 0.9)).sort((a, b) => a - b), lo = on[Math.floor(on.length * 0.04)], hi = on[Math.floor(on.length * 0.965)], tone = Lm.map((l) => cl((l - lo) / (hi - lo)) ** 0.62);
  // How round the form is at each point: the mask, blurred and masked again, is high in the middle and low at the rim.
  const near = blur(mask, W, W, 1.6 * s), wide = blur(mask, W, W, 4.5 * s), base = blur(tone.map((t, i) => t * mask[i]), W, W, 0.75 * s), under = blur(mask, W, W, 0.75 * s), fine = blur(tone, W, W, 0.22 * s), rad = (d) => d * Math.PI / 180, P = pitch * s, aa = 2.2 / P, px = Buffer.alloc(n * 4);
  const line = (u, k) => Math.abs((((u / P + k) % 1) + 1) % 1 - 0.5) * 2, solid = (x, y) => (A[cl(y, 0, W - 1) * W + cl(x, 0, W - 1)] > 0.65 ? 1 : 0), o = Math.round(0.42 * s);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, b = under[i] > 0.02 ? base[i] / under[i] : 1, bulge = (near[i] * 0.45 + wide[i] * 0.55) * wrap * 2.1 * s, t = 1 - cl(b * 0.8 + fine[i] * 0.2) * 0.85, along = (a) => y * Math.cos(rad(a)) - x * Math.sin(rad(a));
    const fat = cl(1 - t * 1.08), deep = cl((0.36 - t) * 1.9), edge = b - tone[i];
    let ink = ss(1 - fat - aa, 1 - fat + aa, line(along(angle) - bulge * 1.5, 0)) * ss(0.02, 0.1, fat);
    ink = Math.max(ink, ss(1 - deep - aa, 1 - deep + aa, line(along(angle + 58) + bulge, 0.3)) * ss(0.02, 0.12, deep), ss(0.12, 0.27, -edge)) * (1 - ss(0.16, 0.34, edge) * 0.95); // crisp lights are cut, crisp darks left bare
    ink = Math.max(ink, 1 - Math.min(solid(x - o * 2, y), solid(x, y + o * 2), solid(x + o, y), solid(x, y - o))) * mask[i]; // the outline, heavier away from the lantern
    px.set([222, 208, 176, Math.round(cl(ink) * 255)], i * 4);
  }
  return sharp(px, { raw: { width: W, height: W, channels: 4 } }).resize(size * 3, null, { kernel: "lanczos3" }).png().toBuffer();
}
for (const j of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(jobs)) await jobs[j]();
// The mask travels inside the stylesheet: a mask still on its way would hide the title.
if (fs.existsSync(out + "wear.webp")) { fs.writeFileSync(path.join(root, "app/styles/wear.css"), `/* Baked by scripts/bake-ui.mjs. */\n:root { --wear: url(data:image/webp;base64,${fs.readFileSync(out + "wear.webp").toString("base64")}); }\n`); fs.rmSync(out + "wear.webp"); }
