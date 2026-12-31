/**
 * The lane underfoot: worn granite setts in courses, sunk where cartwheels have run, falling to a
 * wet channel down the middle. One height field shapes all of it, and one still sheet of water
 * lies just below, so puddles stand wherever the stone has sunk and nowhere else.
 */
import { BufferAttribute, BufferGeometry, Color, Group, Mesh, ShaderMaterial, Vector3, type MeshStandardMaterial } from "three";
import { rng } from "@/lib/look";
import type { Actor, Quality } from "../contracts";
import { beside, streetAt } from "../path";
import { LAMP_COUNT, lampAt, lampTint, airTint } from "../surface";
import { toy, toyOwn } from "../toy";
import { Mason } from "./houses";
import { M, NOISE, OUT, sweep, time } from "./kit";

export const START = -30, END = 91;
/** The channel wanders a little down the middle of the lane. */
export const runnel = (s: number) => -0.3 + 0.28 * Math.sin(s * 0.13) + 0.1 * Math.sin(s * 0.41);
const WATER = 0.05, EDGE = 4.42;

const hash = (x: number, y: number) => { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); };
const vnoise = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, f = u * u * (3 - 2 * u), g = v * v * (3 - 2 * v); return (hash(i, j) * (1 - f) + hash(i + 1, j) * f) * (1 - g) + (hash(i, j + 1) * (1 - f) + hash(i + 1, j + 1) * f) * g; };
const bell = (d: number, w: number) => Math.exp(-(d * d) / (w * w));
/** Top of the paving at a point of the lane. */
export function paving(s: number, off: number): number {
  const c = runnel(s), out = Math.abs(off) > EDGE ? 0.02 : 0;
  let h = 0.092 + 0.012 * Math.min(1, Math.abs(off - c) / 4) + (vnoise(s * 0.9, off * 0.9) - 0.5) * 0.022;
  for (const w of [-1.55, 1.55]) h -= bell(off - c - w - 0.12 * Math.sin(s * 0.5), 0.24) * (0.02 + 0.05 * vnoise(s * 0.33 + w * 9, 3.7));
  // hollows, broken up by a finer unevenness so water stands in several small pools and not in one sheet
  h -= 0.3 * Math.max(0, vnoise(s * 0.27 + 5, off * 0.42 + 31) - 0.655 - 0.5 * Math.max(0, vnoise(s * 1.15 + 9, off * 1.5 + 3) - 0.3));
  h -= bell(off - c, 0.27) * 0.085;
  return h - out;
}

const STONE = ["#5a5955", "#68655e", "#4c4e53", "#5e5b55", "#6f6859", "#44474b", "#544e47"], MOSS = "#3f4630";

/** Setts for one stretch, each its own size, tilt and wear. `light` lays the very same stones with fewer corners, for further off. */
function setts(q: Quality, from: number, to: number, light = false): BufferGeometry {
  const r = rng(`setts${from}`), dz = [0.4, 0.2, 0.19][q], dx = [0.6, 0.32, 0.3][q], n = light ? 6 : [4, 6, 8][q], rings = q === 2 && !light ? 3 : 2, max = Math.ceil(((to - from) / (dz * 0.8) + 2) * ((EDGE * 2) / (dx * 0.6) + 2)), vn = n * rings;
  const pos = new Float32Array(max * vn * 3), nor = new Int8Array(max * vn * 4), col = new Uint16Array(max * vn * 4), mat = new Uint8Array(max * vn * 4), idx = new Uint32Array(max * (n * 2 * (rings - 1) + n - 2) * 3), c = new Color(), moss = new Color(MOSS), nv = new Vector3();
  let v = 0, t = 0;
  // courses of uneven depth; the last one closes the stretch exactly
  for (let s0 = from, row = Math.round(from / dz), deep = 0; s0 < to - 0.02; s0 += deep, row++) {
    deep = dz * (0.8 + r() * 0.42); if (to - s0 - deep < dz * 0.7) deep = to - s0; const s = s0 + deep / 2, p = streetAt(s); let off = -EDGE + 0.02 + (row % 2 ? dx * 0.5 : 0) * r();
    while (off < EDGE - 0.05) {
      const w = Math.min(dx * (0.6 + r() * r() * 1.0), EDGE - off), l = deep * (0.88 + r() * 0.12), o = off + w / 2; off += w;
      if (w < 0.08) continue;
      const wavy = s + (vnoise(o * 0.8 + 40, s * 0.35) - 0.5) * 0.34 * Math.min(1, (s - from) / 0.8, (to - s) / 0.8), up = paving(wavy, o) + (r() - 0.5) * 0.02, under = up < WATER + 0.014, h = under ? Math.min(up, WATER - 0.02) : up, tip = under ? 0.03 : 0.13 * Math.min(1, 0.1 + (up - WATER - 0.014) / 0.035), /* near the waterline they lie flat, or a corner would break the surface */ tx = (r() - 0.5) * tip, tz = (r() - 0.5) * tip, edge = Math.min(1, (EDGE - Math.abs(o)) / 0.9), near = Math.abs(o - runnel(s)) < 0.3 ? 0.62 : 1;
      if (r() < 0.004) continue;
      c.set(STONE[Math.floor(r() * STONE.length)]).multiplyScalar((0.72 + r() * 0.42) * near * (0.72 + 0.28 * edge)); if (r() > edge + 0.25) c.lerp(moss, 0.55);
      const base = v, hw = w / 2 - 0.007, hl = l / 2 - 0.004, small = Math.min(hw, hl), cut = small * 0.3, wet = r(), broken = r(), where = r(), chip = broken < 0.4 ? Math.floor(where * n) : -1;
      const c1 = small * (0.12 + r() * 0.6), c2 = small * (0.12 + r() * 0.6), c3 = small * (0.1 + r() * 0.5), c4 = small * (0.1 + r() * 0.5), skew = (r() - 0.5) * small * 0.36;
      const rim: [number, number][] = n === 8 ? [[hw - c1, hl], [hw, hl - c1 * 0.8], [hw - skew * 0.3, c2 - hl], [hw - c2, -hl], [c3 - hw, -hl], [-hw, c3 * 0.8 - hl], [-hw + skew * 0.3, hl - c4], [c4 - hw, hl]] : n === 6 ? (wet < 0.5 ? [[hw - c1, hl], [hw, hl - c1], [hw - cut * 0.2, -hl], [c2 - hw, -hl], [-hw, c2 - hl], [cut * 0.2 - hw, hl]] : [[hw, hl], [hw, c1 - hl], [hw - c1, -hl], [-hw, -hl], [-hw, hl - c2], [c2 - hw, hl]]) : [[hw, hl], [hw, -hl], [-hw, -hl], [-hw, hl]];
      for (let k = 0; k < rings; k++) for (let i = 0; i < n; i++) {
        // skirt, worn shoulder, crown
        const last = k === rings - 1, broke = k > 0 && i === chip, inset = (k === 0 ? 1.01 : last ? (rings === 2 ? 0.885 : 0.8) : 0.955) * (broke ? 0.8 : 1), jit = 0.93 + hash(i + row * 3.1, o * 7) * 0.09, a = rim[i][0] * inset * jit, b = rim[i][1] * inset * jit, y = h + (k === 0 ? -0.05 : last ? 0.004 : -0.008) - (broke ? 0.012 : 0) + a * tx + b * tz;
        const at = beside(wavy + b, o + a); pos[v * 3] = at.x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = at.z;
        const lean = k === 0 ? 1.6 : last ? (rings === 2 ? 0.24 : 0.1) : 0.7, m = Math.hypot(rim[i][0], rim[i][1]); const ox = (rim[i][0] / m) * lean - tx, ob = (rim[i][1] / m) * lean - tz;
        nv.set(-p.tz * ox + p.tx * ob, 1, p.tx * ox + p.tz * ob).normalize(); nor[v * 4] = nv.x * 127; nor[v * 4 + 1] = nv.y * 127; nor[v * 4 + 2] = nv.z * 127;
        const dim = k === 0 ? 0.12 : last ? 1 : 0.74; col[v * 4] = Math.min(1, c.r * dim) * 65535; col[v * 4 + 1] = Math.min(1, c.g * dim) * 65535; col[v * 4 + 2] = Math.min(1, c.b * dim) * 65535; col[v * 4 + 3] = wet * 65535; mat[v * 4] = 2; v++;
      }
      for (let k = 0; k < rings - 1; k++) for (let i = 0; i < n; i++) { const a = base + k * n + i, b = base + k * n + ((i + 1) % n), d = a + n, e = b + n; idx[t++] = a; idx[t++] = d; idx[t++] = b; idx[t++] = b; idx[t++] = d; idx[t++] = e; }
      const top = base + (rings - 1) * n; for (let i = 1; i < n - 1; i++) { idx[t++] = top; idx[t++] = top + i + 1; idx[t++] = top + i; }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(pos.slice(0, v * 3), 3)); g.setAttribute("normal", new BufferAttribute(nor.slice(0, v * 4), 4, true)); g.setAttribute("color", new BufferAttribute(col.slice(0, v * 4), 4, true)); g.setAttribute("aMat", new BufferAttribute(mat.slice(0, v * 4), 4)); g.setIndex(new BufferAttribute(idx.slice(0, t), 1)); g.computeBoundingSphere();
  return g;
}

/** Grid over the height field. `kind` 0 is the bed between the stones, 1 is the far copy that wears the stones as a pattern. */
function bed(q: Quality, from: number, to: number, kind: 0 | 1): BufferGeometry {
  const step = [1.2, 0.6, 0.4][q], offs: number[] = [], pos: number[] = [], lane: number[] = [], col: number[] = [], mat: number[] = [], idx: number[] = [], c = new Color(), moss = new Color(MOSS), silt = new Color("#4a4234");
  for (const o of [-40, -14, -8, -5.8]) offs.push(o); const n0 = [16, 26, 38][q]; for (let i = 0; i <= n0; i++) offs.push(-EDGE - 0.1 + ((EDGE + 0.1) * 2 * i) / n0); for (const o of [5.8, 8, 14, 40]) offs.push(o);
  const n = Math.ceil((to - from) / step), w = offs.length;
  for (let i = 0; i <= n; i++) {
    const s = from + ((to - from) * i) / n;
    offs.forEach((o, j) => {
      const p = beside(s, o), wide = Math.abs(o) > 5; pos.push(p.x, wide ? 0 : paving(s, o) - (kind ? 0.004 : 0.034), p.z); lane.push(o, s / 1.9);
      const edge = Math.min(1, Math.max(0, (EDGE + 0.2 - Math.abs(o)) / 1.1)); c.set(wide ? "#2c2b27" : kind ? "#55544f" : "#1c1a17").multiplyScalar((kind ? 0.72 : 1) * (0.6 + 0.4 * edge) * (Math.abs(o - runnel(s)) < 0.3 ? 0.6 : 1)); if (!wide && !kind) { const m = vnoise(s * 1.3, o * 1.7 + 60); c.lerp(silt, vnoise(s * 2.7 + 20, o * 2.3) * 0.7); if (m > 0.52) c.lerp(moss, Math.min(0.8, (m - 0.52) * 4)); }
      if (!wide && edge < 0.7) c.lerp(moss, (1 - edge) * 0.4);
      col.push(c.r, c.g, c.b); mat.push(kind && !wide ? 11 : 0);
      if (i < n && j < w - 1) { const a = i * w + j; idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
    });
  }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("color", new BufferAttribute(new Float32Array(col), 3)); g.setAttribute("aMat", new BufferAttribute(new Float32Array(mat), 1)); if (kind) g.setAttribute("aLane", new BufferAttribute(new Float32Array(lane), 2)); g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
  return g;
}

/** Kerbs, flags against the houses, gratings, channel stones, and what the wind leaves in corners. */
function edges(q: Quality, from: number, to: number) {
  const r = rng(`edge${from}`), b = new Mason(q, r), pick = (a: string[]) => a[Math.floor(r() * a.length)];
  const frame = (s: number, off: number, y: number) => { const p = beside(s, off), t = streetAt(s); return M(p.x, y, p.z, 0, Math.atan2(-t.tx, -t.tz)); };
  for (const side of [-1, 1]) {
    for (let s = from; s < to - 0.2; ) { const l = Math.min(to - s, 0.7 + r() * 0.55); b.at = frame(s + l / 2, side * (EDGE + 0.1), 0); b.bar(M((r() - 0.5) * 0.03, 0.075 + r() * 0.012, 0, (r() - 0.5) * 0.02, (r() - 0.5) * 0.025, (r() - 0.5) * 0.06), [0.2, 0.22, l - 0.014], pick(["#6f6a60", "#7a7466", "#5f5d58"]), "rock", { bev: 0.03 }); s += l; }
    if (from >= 0) for (let s = from; s < to - 0.2; ) { const l = Math.min(to - s, 0.6 + r() * 0.5); b.at = frame(s + l / 2, side * (EDGE + 0.72), 0); for (const [x, w] of [[-0.24, 0.5], [0.3, 0.55]]) b.bar(M(x * side, 0.115 + r() * 0.012, 0, (r() - 0.5) * 0.02, 0, (r() - 0.5) * 0.025), [w - 0.014, 0.11, l - 0.014], pick(["#5d5a53", "#67635a", "#524f4a"]), "rock", { bev: 0.016, k: x > 0 ? 0.62 : 0.88 }); s += l; }
  }
  // long stones line the channel
  for (let s = from; s < to - 0.1; ) { const l = Math.min(to - s, 0.5 + r() * 0.35); for (const side of [-1, 1]) { b.at = frame(s + l / 2, runnel(s + l / 2) + side * 0.31, 0); b.bar(M(0, 0.03 + r() * 0.01, 0, 0, (r() - 0.5) * 0.05, side * -0.08), [0.17, 0.13, l - 0.012], pick(["#625f58", "#565650", "#6b665b"]), "rock", { bev: 0.022, k: 0.85 }); } s += l; }
  for (let s = Math.ceil(from / 9) * 9 + 3; s < to; s += 9) for (const side of [-1, 1]) { // gratings by the kerb
    b.at = frame(s, side * (EDGE - 0.25), 0.115); b.bar([0, -0.035, 0], [0.42, 0.02, 0.62], "#060606", "plain"); for (const x of [-0.2, 0.2]) b.bar([x, -0.012, 0], [0.05, 0.04, 0.66], "#2c2f32", "iron", { bev: 0.008 }); for (const z of [-0.31, 0.31]) b.bar([0, -0.012, z], [0.45, 0.04, 0.05], "#2c2f32", "iron", { bev: 0.008 }); for (let i = 0; i < 5; i++) b.bar([-0.13 + i * 0.065, -0.012, 0], [0.026, 0.035, 0.6], "#2c2f32", "iron");
  }
  b.mode = 1; const heaps = Math.round((to - from) * [0.4, 0.8, 1.3][q]);
  for (let h = 0; h < heaps; h++) {
    const s = from + r() * (to - from), side = r() < 0.5 ? -1 : 1, home = r() < 0.75 ? EDGE - 0.1 : 1.2 + r() * 3, straw = r() < 0.3;
    for (let i = 0; i < [5, 9, 15][q]; i++) {
      const ds = (r() + r() - 1) * 0.8, off = side * (home - Math.abs(r() + r() - 1) * 0.5), y = paving(s + ds, off) + 0.012 + r() * 0.012; if (s + ds < from || s + ds > to) continue;
      b.at = frame(s + ds, off, y).multiply(M(0, 0, 0, (r() - 0.5) * 0.4, r() * 6.3, (r() - 0.5) * 0.4));
      if (straw) { const l = 0.07 + r() * 0.1; b.poly([[-0.0035, 0, -l], [0.0035, 0, -l], [0.0035, 0.004, l], [-0.0035, 0.004, l]], pick(["#8a7648", "#76643c", "#9a8654"]), "plain", [0, -1, 0]); }
      else { const l = 0.035 + r() * 0.03; b.poly([[0, 0, -l], [l * 0.62, 0.008, -l * 0.1], [0, 0.004, l], [-l * 0.62, 0.01, -l * 0.1]], pick(["#4a3620", "#5c4224", "#3a3420", "#54301e", "#6a4e28"]), "plain", [0, -1, 0]); }
    }
  }
  return b.out;
}

/** The sheet of water. It works out for itself what a puddle would show: sky, house fronts, lit windows and the nearest lanterns. */
function water(q: Quality) {
  // cells are kept only where the paving dips near the waterline, and every corner knows how deep it stands
  const pos: number[] = [], lane: number[] = [], dir: number[] = [], deep: number[] = [], idx: number[] = [], n = Math.ceil((END - START) / [0.9, 0.4, 0.3][q]), w = [14, 32, 40][q];
  for (let i = 0; i <= n; i++) {
    const s = START + ((END - START) * i) / n, t = streetAt(s);
    for (let j = 0; j <= w; j++) { const o = -EDGE + (EDGE * 2 * j) / w, p = beside(s, o); pos.push(p.x, WATER, p.z); lane.push(o, s); dir.push(t.tx, t.tz); deep.push(WATER - paving(s, o)); }
    if (i) for (let j = 0; j < w; j++) { const a = (i - 1) * (w + 1) + j, b = a + w + 1; if (Math.max(deep[a], deep[a + 1], deep[b], deep[b + 1]) > -0.03) idx.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("aLane", new BufferAttribute(new Float32Array(lane), 2)); g.setAttribute("aDir", new BufferAttribute(new Float32Array(dir), 2)); g.setAttribute("aDeep", new BufferAttribute(new Float32Array(deep), 1)); g.setIndex(idx);
  const m = new ShaderMaterial({
    uniforms: { uTime: time, uLamp: lampAt, uLampC: lampTint, uAir: airTint }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec2 aLane, aDir; attribute float aDeep; varying float vDeep; varying vec2 vL, vD; varying vec3 vW; void main(){ vDeep = aDeep; vL = aLane; vD = aDir; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying float vDeep; varying vec2 vL, vD; varying vec3 vW; uniform float uTime; uniform vec3 uLamp[9]; uniform vec3 uLampC[9]; uniform vec3 uAir[9]; ${NOISE}
float run(float s){ return -.3 + .28 * sin(s * .13) + .1 * sin(s * .41); }
void main(){ vec3 v = normalize(vW - cameraPosition); vec2 dir = normalize(vD); float far = length(vW - cameraPosition), ch = smoothstep(.34, .16, abs(vL.x - run(vL.y)));
  vec2 q = vL * vec2(9., 5.) + vec2(0., -uTime * .9 * ch); vec2 rp = vec2(vnoise(q + uTime * .25) - .5, vnoise(q * 1.3 + 17. - uTime * .2) - .5) * mix(.011, .024, ch) * smoothstep(40., 4., far);
  // a drip now and then
  vec2 id = floor(vL * .7), c = fract(vL * .7) - .5; float ph = fract(uTime * .22 + h21(id)), rr = length(c) * 1.4 - ph * .7; rp += normalize(c + 1e-4) * sin(rr * 60.) * exp(-abs(rr) * 26.) * (1. - ph) * .03 * step(.5, h21(id + 3.));
  vec3 nn = normalize(vec3(rp.x, 1., rp.y)), r = reflect(v, nn); r.y = max(r.y, .02);
  float cross_ = -dir.y * r.x + dir.x * r.z, along = dir.x * r.x + dir.y * r.z;
  vec3 sky = mix(vec3(.085, .105, .150), vec3(.040, .058, .105), smoothstep(.3, .9, r.y)); float ridge = .20 + .10 * h21(vec2(floor(cross_ * 3.), 3.)); sky = mix(vec3(.030, .029, .033), sky, smoothstep(ridge - .06, ridge + .06, r.y + rp.y)) * .75;
  // where the bounced ray meets the house fronts
  float wall = (sign(cross_) * 5.4 - vL.x) / (abs(cross_) < .02 ? sign(cross_ + 1e-5) * .02 : cross_); float hy = r.y * wall, hs = vL.y + along * wall; vec3 col = sky;
  // Rough water keeps only the broad masses of the fronts and a breath of warmth from their windows: anything sharper reads as planks.
  float roof = 9.5 + 1.2 * sin(hs * .9 + sign(cross_)); if (wall > 0.) { float soft = smoothstep(2., 16., wall); vec2 w = vec2(hs / 1.9, hy / 2.7), wi = floor(w), wf = fract(w) - .5; float on = step(.60, h21(wi + sign(cross_) * 7.)); float pane = exp(-dot(wf, wf) * 11.) * smoothstep(.5, .3, max(abs(wf.x), abs(wf.y))) * on; vec3 front = vec3(.046, .045, .046) * mix(.6, 1.1, smoothstep(0., 7., hy)) + vec3(1., .46, .15) * pane * mix(.05, .012, soft); front = mix(front, vec3(.035, .043, .056), smoothstep(8., 50., wall)); col = mix(col, front, smoothstep(roof + 1.6, roof - 1.6, hy)); }
  for (int i = 0; i < ${LAMP_COUNT[q]}; i++) { vec3 l = uLamp[i] - vW; float dl = length(l); l /= dl; vec2 e = vec2(dot(l, normalize(vec3(r.z, 0., -r.x))), l.y - r.y); float a = exp(-e.x * e.x * 900. - e.y * e.y * 22.) * 1.25 + exp(-e.x * e.x * 110. - e.y * e.y * 6.) * .17; vec3 add = uLampC[i] * step(1e-5, uAir[i].r + uAir[i].g) * a * smoothstep(0., .3, dot(l.xz, r.xz)) * .085; add.g = min(add.g, max(add.r, add.b) * 1.05 + .03); add *= mix(1., .06, smoothstep(0., .5, (add.g - add.r) / (add.g + 1e-3))); col += add / (1. + max(add.r, max(add.g, add.b)) * 2.6); }
  float fr = .06 + .94 * pow(1. - max(0., dot(-v, nn)), 4.); col = col * min(1., fr * 1.25 + .12) * mix(1., .55, ch) + vec3(.006, .007, .007);
  // embers carried down from the furnace, only near the top of the lane
  float em = smoothstep(68., 88., vL.y) * ch; float fleck = smoothstep(.80, .95, vnoise(vec2(vL.x * 16., vL.y * 4. - uTime * 1.1)) * .6 + vnoise(vec2(vL.x * 34., vL.y * 9. - uTime * 1.7)) * .5); col += vec3(.03, .34, .13) * em * ch * (.04 + fleck * .26);
  float wet = smoothstep(-.018, .058, vDeep + (vnoise(vL * 6.) - .5) * .010); gl_FragColor = vec4(col, .93 * wet); ${OUT} }`,
  });
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 1; return mesh;
}

/** The modelled setts dissolve into the patterned copy over several metres, grain by grain and differently every frame, so there is no line where they stop. */
function dissolving(m: MeshStandardMaterial, near: boolean, a: number, b: number, key: string) {
  const dress = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    dress.call(m, s, r); s.uniforms.uTick = time;
    // the pattern is laid along the lane, course for course, and bends with it
    if (!near) s.vertexShader = s.vertexShader.replace("attribute float aMat;", "attribute float aMat; attribute vec2 aLane;").replace("vSp = position;", "vSp = vec3(aLane.x, position.y, aLane.y);");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uTick;").replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
{ float go = smoothstep(${a.toFixed(1)}, ${b.toFixed(1)}, length(vViewPosition)), grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * mod(floor(uTick * 60.), 64.), vec2(.06711056, .00583715)))); if (${near ? "go > grain" : "go <= grain"}) discard; }`)
      // every stone holds the wet its own way
      .replace("#include <lights_physical_fragment>", near ? "roughnessFactor = clamp(roughnessFactor + (.55 - vColor.a) * .42, .14, 1.);\n#include <lights_physical_fragment>" : "#include <lights_physical_fragment>");
    // Courses finer than a pixel turn to corduroy, so the pattern flattens out with distance and leaves patches of tone and a wet sheen.
    if (!near) s.fragmentShader = s.fragmentShader.replace("sfRead();\ndiffuseColor", `sfRead();
{ float flat_ = vMat > 10.5 ? smoothstep(9., 24., length(vViewPosition)) : 0.; sfN *= 1. - flat_; float patch_ = texture(uAtlas, vec3(vSp.xz * vec2(.33, .2), 0.)).z + texture(uAtlas, vec3(vSp.xz * vec2(1.1, .7), 2.)).z; sfT.z = mix(sfT.z, .12 + .38 * patch_, flat_); sfT.w = mix(sfT.w, .84, flat_); }
diffuseColor`);
  };
  m.customProgramCacheKey = () => `ground-${key}-${a}-${b}`;
  return m;
}

export function makeGround(q: Quality): Actor & { near(z: number): void } {
  const object = new Group(), stone = toy("#ffffff", { vertex: true, rim: 0.1, relief: 1 }), fadeA = [4, 5, 6][q], fadeB = [7.8, 14, 14.5][q], sett = dissolving(toyOwn("#ffffff", { vertex: true, rim: 0.1, relief: 1 }), true, fadeA, fadeB, "sett"), far = dissolving(toyOwn("#ffffff", { vertex: true, rim: 0.1, relief: 1.15 }), false, fadeA, fadeB, "far");
  const close: { m: Mesh[]; far: Mesh | null; from: number; to: number }[] = [], beds: { deep: Mesh; flat: Mesh; from: number; to: number }[] = [], laid: { mesh: Mesh; full: BufferGeometry; light: BufferGeometry | null; from: number; to: number }[] = [];
  const add = (g: BufferGeometry, k: MeshStandardMaterial) => { const m = new Mesh(g, k); m.receiveShadow = true; m.renderOrder = k === sett ? 0 : k === stone ? 1 : 2; object.add(m); return m; };
  const span = q === 1 ? 8 : 11, piece = [11, 4, 5.5][q];
  for (let a = START; a < END; a += span) {
    const to = Math.min(END, a + span), m: Mesh[] = [], trim = edges(q, a, to); for (const s of [trim.y, trim.z, trim.x]) { const g = s.geometry(); if (g) m.push(add(g, stone)); }
    for (let b = a; b < to; b += piece) { const e = Math.min(to, b + piece), full = setts(q, b, e); laid.push({ mesh: add(full, sett), full, light: q === 2 ? setts(q, b, e, true) : null, from: b, to: e }); }
    const plain = trim.far.geometry(); close.push({ m, far: plain && add(plain, stone), from: a, to });
    beds.push({ deep: add(bed(q, a, to, 0), stone), flat: add(bed(q, a, to, 1), far), from: a, to });
  }
  add(bed(0, END, 124, 1), far);
  const pool = water(q); object.add(pool); const reach = fadeB, back = 7;
  return {
    object, update() {},
    near(z) {
      const s = -z;
      for (const c of laid) { c.mesh.visible = c.from - s < reach && c.to > s - back; if (c.light) c.mesh.geometry = c.from - s < 1.5 ? c.full : c.light; }
      close.forEach((c, i) => { const seen = c.to > s - 8 && c.from - s < [4, 8, 10][q]; for (const m of c.m) m.visible = seen; if (c.far) c.far.visible = !seen && c.to > s - 8; beds[i].deep.visible = c.from - s < reach && c.to > s - back; beds[i].flat.visible = c.to > s - back; });
    },
    dispose() { for (const c of laid) { c.mesh.geometry = c.full; c.light?.dispose(); } sweep(object, [pool.material as ShaderMaterial, sett, far]); },
  };
}
