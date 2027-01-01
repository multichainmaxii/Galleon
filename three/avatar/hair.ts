/**
 * Hair: a shell of roots on the scalp, over it the whole fall of hair modelled in one piece (the mantle), and on
 * that a few loose locks. Hair is let go from its root and falls: it is combed, pulled down, and kept off the
 * skull, the ears and the shoulders. The fur shader (cloth.ts) draws the single hairs and lets them end one by
 * one, so edges and tips fray with nothing to sort.
 * Head space in metres, +Z forward, left is +X. Everything is grown once for each head, style and quality, then
 * stamped in any colour.
 */
import { Color, Matrix4, Quaternion, Vector3 } from "three";
import { HAIRS, rng, type Look } from "@/lib/look";
import { matIndex } from "../surface";
import { SHADES } from "./dye";
import { hatSeat } from "./extras";
import { hairline, HEAD, headShape, headSurface, type HeadShape } from "./head";
import { B, torsoAt, type Body } from "./rig";
import { bump, clamp, keep, lerp, smooth, type Clay, type Kit } from "./sculpt";

const FUR = matIndex("fur"), TAU = Math.PI * 2;

/** How one lock grows. Lengths are in millimetres of an average head. */
type Growth = {
  from: Vector3; /** The way it leaves the scalp. */ go: Vector3; long: number; /** How hard it is pulled down, a metre of fall. */ heavy: number;
  /** How far off the scalp it lies, at the root and at the tip. */ lift: [number, number];
  /** Where a comb draws it, by position and share of its length. */ comb?: (p: Vector3, t: number, out: Vector3) => void; /** Height at which scissors met it. */ cut?: number;
  /** Curl: turns, and how wide it is. */ curl?: [number, number, number]; /** Width of a ribbon. */ wide: number;
  rows: number; /** How deep in the hair it lies, 0 to 1. */ shade?: number; /** Seen from inside as well, from this share of its length down. */ inside?: number; /** How firmly it is drawn back to the skull each step. */ loose?: number; /** Where its wave begins, shared by neighbours. */ phase?: number; /** How far down the scalp it starts, 0 to 1: only the roots at the crown and the parting show dark. */ down: number; /** How much a ribbon turns to face the front. */ face?: number; /** How ragged the tip is. */ fray?: number; /** How far towards the worn colour its tip goes. */ pale?: number; /** A single short hair. */ fine?: boolean; /** A solid lock this many millimetres high, and not a ribbon. */ thick?: number; /** Keep the length it was given. */ exact?: boolean;
};

/** A fall of hair in one piece. a is the angle round the head; x below is the distance round it in millimetres. */
type Mantle = {
  from: number; to: number; /** Writes the way one strand goes, root to tip. */ path: (a: number, out: Vector3[]) => void;
  cols: readonly [number, number, number]; rows: readonly [number, number, number];
  /** Width of a clump, and how deep the valleys between them are at the root and the tip, in millimetres. */ clump: readonly [number, number, number];
  /** How ragged the root end and the tip are. */ fray: readonly [number, number]; /** Seen from inside as well, from this share of its length down. */ inside?: number; /** Curl: turns down the length, and how wide. */ wave?: readonly [number, number]; shade?: number; pale?: number; /** Loose single hairs along its two free sides, this far in. */ thin?: number;
};
/** Steady chance for a whole number, 0 to 1. */
const dice = (n: number) => { const s = Math.sin(n * 91.7 + 4.1) * 4375.5; return s - Math.floor(s); };
/** Hair hangs in clumps: 0 in the valley between two, 1 on the back of one. No two are as wide. */
const clumps = (x: number, wide: number) => { const u = x / wide + 0.32 * Math.sin((x / wide) * 2.1) + 0.2 * Math.sin((x / wide) * 5.3 + 1), n = Math.floor(u); return Math.pow(Math.sin((u - n) * Math.PI), 0.7) * (0.55 + 0.45 * dice(n)); };

class Scalp {
  readonly pos: number[] = []; readonly nor: number[] = []; readonly col: number[] = []; readonly mats: number[] = []; readonly fx: number[] = []; readonly si: number[] = []; readonly sw: number[] = []; readonly idx: number[] = [];
  readonly rnd: () => number; readonly mm: number;
  private readonly base: Vector3; private readonly seat: Matrix4 | null; private readonly line: Float32Array;
  private readonly path = new Float32Array(3 * 31); private readonly p = new Vector3(); private readonly d = new Vector3(); private readonly v = new Vector3(); private readonly w = new Vector3(); private readonly n = new Vector3(); private readonly t = new Vector3(); private readonly e = new Vector3(); private readonly l = new Vector3();
  private ears = 0;
  constructor(readonly s: HeadShape, readonly b: Body, readonly q: number, hatted: boolean, seed: number) {
    this.rnd = rng(seed); this.mm = s.size * 0.001; this.base = new Vector3().setFromMatrixPosition(HEAD.at); this.seat = hatted ? hatSeat(b).invert() : null;
    this.line = Float32Array.from({ length: 65 }, (_, i) => { const a = (i / 64) * Math.PI, y = hairline(s, (a * 180) / Math.PI) * this.mm; let lo = 0.1, hi = 2.9; for (let k = 0; k < 11; k++) { const m = (lo + hi) / 2; if (headSurface(s, this.aim(a, m, this.v), this.w).y > y) lo = m; else hi = m; } return (lo + hi) / 2; });
  }
  /** A direction: a is the angle from the front towards +X, down the angle from straight up. */
  aim(a: number, down: number, out: Vector3) { const s = Math.sin(down); return out.set(Math.sin(a) * s, Math.cos(down), Math.cos(a) * s); }
  /** Angle from straight up of the hairline. */
  edge(a: number) { const x = (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) / Math.PI) * 64, i = Math.min(63, Math.floor(x)); return lerp(this.line[i], this.line[i + 1], x - i); }
  skin(dir: Vector3, lift: number, out: Vector3) { headSurface(this.s, dir, out); const r = out.length(); return out.multiplyScalar(1 + (lift * this.mm) / r); }
  /** Hair that hangs over the ears lies on them. */
  overEars(mm: number) { this.ears = mm; }

  /** How far above the brim of the hat a point is, in millimetres; far below when there is no hat. */
  private under(x: number, y: number, z: number) { return this.seat ? this.w.set(x, y, z).applyMatrix4(this.seat).y / this.mm : -99; }
  /** Keeps a point at least `low` mm off the skin, out of the clothes, and inside a hat. */
  private settle(p: Vector3, low: number, cling = 0) {
    const { v, mm } = this, r = p.length(); headSurface(this.s, p, v); let s = v.length(); const ear = this.s.marks.earL;
    if (this.ears) { const x = Math.abs(v.x) - ear.x, y = v.y - ear.y - 2 * mm, z = v.z - ear.z + 2 * mm; s += this.ears * mm * Math.exp(-(x * x + y * y * 0.55 + z * z * 1.3) / (20 * mm) ** 2); }
    const lie = s + low * mm; let want = r < lie ? lie : r - (r - lie) * cling * smooth(-70, 0, p.y / mm);
    if (this.seat) { const h = this.under(p.x, p.y, p.z); if (h > -45) want = Math.min(want, s + lerp(2.5, 70, smooth(-6, -45, h) ** 1.6) * mm); }
    if (want !== r) p.multiplyScalar(want / r);
    const y = p.y + this.base.y - this.b.neckY;
    if (y < 0.06) { // collar, then shoulders
      const b = this.b, a = Math.atan2(p.x, p.z), g = torsoAt(b, a, Math.min(b.neckY, b.neckY + y), 0.034 + 0.018 * bump(y, 0, 0.07), v), out = lerp(Math.hypot(p.x, p.z), Math.hypot(g.x, g.z) + low * 0.7 * mm, smooth(0.06, 0.015, y)), now = Math.hypot(p.x, p.z);
      // Long hair lies over a collar, then parts round the shoulder: it slides forward or back, not out.
      if (now < out) { const x = p.x * (out / now), z = p.z * (out / now), slid = Math.sqrt(Math.max(0, out * out - p.x * p.x)) * (p.z > 0 ? 1 : -1), k = smooth(0, -0.13, y) * Number(Math.abs(p.x) < out * 0.85); p.x = lerp(x, p.x, k); p.z = lerp(z, slid, k); }
    }
    return p;
  }

  grow(o: Growth): void {
    const { path: P, p, d, v, w, n, t, e, l, mm, rnd } = this, long = o.long * (o.exact ? 1 : 0.86 + 0.28 * rnd()), N = Math.min(30, Math.max(4, Math.ceil(long / 9))), h = (long * mm) / N; let count = N;
    p.copy(o.from); d.copy(o.go).normalize(); P[0] = p.x; P[1] = p.y; P[2] = p.z;
    for (let i = 1; i <= N; i++) {
      const f = i / N; d.y -= o.heavy * h * 100; if (o.comb) { o.comb(p, f, w); d.addScaledVector(w, h * 100); } d.normalize(); v.copy(p); e.copy(p); p.addScaledVector(d, h);
      this.settle(p, lerp(o.lift[0], o.lift[1], smooth(0, 0.6, f)), o.loose ?? 0.3); d.copy(p).sub(e).normalize();
      if (o.cut !== undefined && p.y < o.cut * mm) { const k = clamp((e.y - o.cut * mm) / Math.max(1e-6, e.y - p.y)); p.lerpVectors(e, p, k); P.set([p.x, p.y, p.z], i * 3); count = i; break; }
      P[i * 3] = p.x; P[i * 3 + 1] = p.y; P[i * 3 + 2] = p.z;
    }
    for (let pass = 0; pass < 3; pass++) for (let i = 3, ax = P[0], ay = P[1], az = P[2]; i < count * 3; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2]; P[i] = (ax + x * 2 + P[i + 3]) / 4; P[i + 1] = (ay + y * 2 + P[i + 4]) / 4; P[i + 2] = (az + z * 2 + P[i + 5]) / 4; ax = x; ay = y; az = z; }
    // Whatever is well inside a hat is left out.
    let hid = 0; while (hid < count && this.under(P[hid * 3], P[hid * 3 + 1], P[hid * 3 + 2]) > 12) hid++; if (hid > count - 2) return;
    const curl = o.curl, wide = o.wide * (o.fine ? 1 : 0.62 + 0.76 * rnd()), turn = o.phase ?? rnd() * TAU, way = o.phase !== undefined || rnd() > 0.5 ? 1 : -1;
    const tone = rnd(), tilt = (rnd() - 0.5) * 0.34 * (o.pale ?? 1), aside = (rnd() - 0.5) * 0.06, face = (o.face ?? 0) * (0.4 + 1.2 * rnd()), born = lerp(0.34, 0.17, smooth(0.7, 1, o.down)), shift = rnd() * 90, many = wide / 1.8, end = 1 - Math.min(0.45, 13 / long), rows = Math.max(2, Math.ceil((o.rows * (count - hid)) / count)), first = this.pos.length / 3, shade = o.shade ?? 1;
    const across = o.thick ? (this.q === 2 ? [-1, -0.4, 0.4, 1] : [-1, 0, 1]) : [];
    for (let i = 0; i <= rows; i++) {
      const u = i / rows, x = hid + u * (count - hid), k = Math.min(count - 1, Math.floor(x)), f = x - k, A = k * 3, C = A + 3;
      p.set(lerp(P[A], P[C], f), lerp(P[A + 1], P[C + 1], f), lerp(P[A + 2], P[C + 2], f)); const k0 = Math.max(0, x < k + 0.5 ? k - 1 : k) * 3, k1 = Math.min(count, x < k + 0.5 ? k + 1 : k + 2) * 3; t.set(P[k1] - P[k0], P[k1 + 1] - P[k0 + 1], P[k1 + 2] - P[k0 + 2]).normalize();
      // The whole head of hair is lit as one soft form, each lock a little turned from it.
      n.set(p.x * 1.5, p.y > 0 ? p.y * 0.85 : p.y * 0.12, p.z * 1.12).normalize(); l.copy(n); const up = n.dot(t); n.addScaledVector(t, -up); if (up > 0.6) n.addScaledVector(l.set(p.x + aside, 0, p.z + 0.03 - aside), (up - 0.6) * 14).addScaledVector(t, -n.dot(t)); n.z += face; n.addScaledVector(t, -n.dot(t)).normalize(); l.set(p.x * 1.5, p.y > 0 ? p.y * 0.85 : p.y * 0.12, p.z * 1.12).normalize().lerp(n, curl ? 0.5 : 0.3); e.crossVectors(n, t).normalize();
      if (curl) { const [turns, wide, from] = curl, g = turn + way * u * turns * TAU, r = wide * mm * smooth(from, from + 0.35, u), c = Math.cos(g) * r, s = Math.sin(g) * r; p.addScaledVector(e, c).addScaledVector(n, s * 0.55 + r * 0.35); t.addScaledVector(e, ((-Math.sin(g) * way * turns * TAU * wide) / o.long) * 0.8).addScaledVector(n, ((Math.cos(g) * way * turns * TAU * wide) / o.long) * 0.5).normalize(); n.addScaledVector(t, -n.dot(t)).normalize(); e.crossVectors(n, t).normalize(); }
      if (curl) this.settle(p, lerp(o.lift[0], o.lift[1], u) * 0.5);
      if (o.thick) {
        // Arched like a roof tile: its edges tuck into the hair below and its back stands clear of it.
        const w = wide * mm * lerp(0.4, 1, smooth(0, 0.3, u)) * lerp(1, 0.05, smooth(0.45, 1, u) ** 1.25), high = o.thick * mm * smooth(-0.08, 0.22, u) * lerp(1, 0.2, smooth(0.5, 1, u)), cut = Math.max(0.8 * smooth(0.72, 1, u), 0.9 * smooth(0.14, 0, u));
        for (const a of across) { const h = high * (1.25 * (1 - a * a) - 0.35); this.point(p.x + e.x * a * w * 0.5 + n.x * h, p.y + e.y * a * w * 0.5 + n.y * h, p.z + e.z * a * w * 0.5 + n.z * h, n.x + e.x * a * 1.05, n.y + e.y * a * 1.05, n.z + e.z * a * 1.05, lerp(born, o.pale ?? 0.9, u), tone, shade * lerp(0.5, 1, smooth(1.1, 0.25, Math.abs(a))), t.x * (1 + cut), t.y * (1 + cut), t.z * (1 + cut), shift + ((a + 1) / 2) * many); }
        continue;
      }
      const w2 = wide * mm * (o.fine ? (1 - 0.6 * u) * lerp(0.35, 1, smooth(0, 0.4, u)) : lerp(0.2, 1, smooth(0, 0.24, u)) * lerp(1, 0.14, smooth(0.5, 1, u))), cut = o.fine ? 0 : Math.max((o.fray ?? 1) * smooth(end, 1, u), smooth(0.1, 0, u));
      // Two corners a row are enough: the light is bent across them, so a flat ribbon looks like a round lock.
      for (const a of [-1, 1]) {
        const bend = a * 0.26 + tilt * 0.6;
        this.point(p.x + e.x * a * w2 * 0.5, p.y + e.y * a * w2 * 0.5, p.z + e.z * a * w2 * 0.5, l.x + e.x * bend, l.y + e.y * bend, l.z + e.z * bend, lerp(born, o.pale ?? 1, u), tone, shade * lerp(0.9, 1, smooth(0, 0.3, u)), t.x * (1 + cut), t.y * (1 + cut), t.z * (1 + cut), shift + ((a + 1) / 2) * many);
      }
    }
    if (o.thick) { const c = across.length; for (let i = 0; i < rows; i++) { const a = first + i * c, d = a + c; for (let k = 0; k < c - 1; k++) this.idx.push(a + k, d + k, d + k + 1, a + k, d + k + 1, a + k + 1); this.idx.push(a, d + c - 1, d, a, a + c - 1, d + c - 1); } return; }
    this.sheet(first, rows, false);
    if (o.inside !== undefined) { const g = this.base, back = this.pos.length / 3, r0 = Math.floor(o.inside * rows); for (let i = first + r0 * 2; i < back; i++) { const I = i * 3, F = i * 4; this.point(this.pos[I] - g.x - this.nor[I] * mm, this.pos[I + 1] - g.y, this.pos[I + 2] - g.z - this.nor[I + 2] * mm, -this.nor[I], -this.nor[I + 1], -this.nor[I + 2], this.col[I], this.col[I + 1], this.col[I + 2] * 0.5, this.fx[F], this.fx[F + 1], this.fx[F + 2], this.fx[F + 3]); } this.sheet(back, rows - r0, true); }
  }
  private sheet(first: number, rows: number, flip: boolean) { for (let i = 0; i < rows; i++) { const a = first + i * 2, b = a + 1, d = a + 2, e = a + 3; if (flip) this.idx.push(a, e, d, a, b, e); else this.idx.push(a, d, e, a, e, b); } }
  /** Colour is three amounts: share of the length, luck, and how open to the light. */
  point(x: number, y: number, z: number, nx: number, ny: number, nz: number, along: number, tone: number, open: number, f0: number, f1: number, f2: number, f3: number) {
    const l = Math.hypot(nx, ny, nz) || 1, { base: o, b, mm } = this; this.pos.push(x + o.x, y + o.y, z + o.z); this.nor.push(nx / l, ny / l, nz / l); this.col.push(along, tone, open); this.mats.push(FUR); this.fx.push(f0, f1, f2, f3);
    // Most of it goes with the skull; what stands away from it sways, and what lies on the shoulders stays there.
    headSurface(this.s, this.v.set(x, y, z), this.v); const far = (Math.hypot(x, y, z) - this.v.length()) / mm, rest = 0.85 * smooth(b.neckY + 0.06, b.neckY - 0.09, y + o.y), sway = (this.seat ? 0.5 : 0.8) * smooth(8, 45, far) * (1 - rest);
    this.si.push(B.head, B.hair, B.chest, 0); this.sw.push(1 - rest - sway, sway, rest, 0);
  }

  /** The roots themselves: the thickness of hair lying on the scalp from `top` to the hairline, where it thins out to single hairs. */
  shell(top: (a: number, out: Vector3) => Vector3, thick: number, shade: number, rows = 8) {
    // Flat facets cut inside a round head, so the fewer there are the further out they sit.
    const cols = [22, 34, 52][this.q], n = Math.round(rows * [0.62, 0.85, 1][this.q]), lift = (this.seat ? 1.5 : thick) + [1.5, 0.7, 0][this.q], bare = [2.6, 1.8, 1][this.q], V = [...Array.from({ length: n }, (_, i) => (0.78 * i) / n), ...[[0.8, 1], [0.8, 0.9, 1], [0.8, 0.88, 0.94, 1]][this.q]], first = this.pos.length / 3, { v, p } = this, a0 = new Vector3(), a1 = new Vector3(), last = new Vector3(), q = new Quaternion(), one = new Quaternion();
    for (let i = 0; i <= cols; i++) {
      const a = (i / cols - 0.5) * TAU + 1e-4, rag = 0.022 * Math.sin(a * 17) + 0.016 * Math.sin(a * 41); top(a, a0); this.aim(a, this.edge(a) + rag - 0.03, a1); q.setFromUnitVectors(a0.normalize(), a1);
      this.skin(v.copy(a0), lift, last);
      for (const [j, k] of V.entries()) {
        v.copy(a0).applyQuaternion(one.identity().slerp(q, k)); this.skin(v, lerp(lift, bare - 0.5, smooth(0.8, 1, k)), p); const n = v.copy(p).multiplyScalar(1 / p.length()); let tx = p.x - last.x, ty = p.y - last.y, tz = p.z - last.z; if (j === 0) { tx = a1.x - a0.x; ty = a1.y - a0.y; tz = a1.z - a0.z; } const l = Math.hypot(tx, ty, tz) || 1, cut = k === 1 ? 1.1 : 0.8 * smooth(0.76, 0.96, k);
        last.copy(p); this.point(p.x, p.y, p.z, n.x, n.y, n.z, 0.3 + 0.1 * k, 0.5, shade, (tx / l) * (1 + cut), (ty / l) * (1 + cut), (tz / l) * (1 + cut), a * 78);
      }
    }
    const c = V.length; for (let i = 0; i < cols; i++) for (let j = 0; j < c - 1; j++) { const a = first + i * c + j, d = a + c, I = (a + 1) * 3; if (this.under(this.pos[I] - this.base.x, this.pos[I + 1] - this.base.y, this.pos[I + 2] - this.base.z) > 12) continue; this.idx.push(a, a + 1, d + 1, a, d + 1, d); }
  }
  private readonly way = Array.from({ length: 33 }, () => new Vector3());
  /** Hair from a parting over the skull to the side of the head, and from there straight down. side is where it leaves the skull, round from the front; turn is where it goes once it meets the collar. */
  fall(out: Vector3[], root: Vector3, side: number, o: { lift: number; cut: number; tuck?: number; turn?: number; /** Angle from straight up where it leaves the skull. */ down?: number }) {
    const { v, p, w, mm } = this, K = 12, N = out.length - 1, to = this.aim(side, o.down ?? 1.5, this.e), q = new Quaternion().setFromUnitVectors(v.copy(root).normalize(), to), one = new Quaternion(), turn = o.turn ?? side;
    for (let k = 0; k <= K; k++) { const f = k / K; this.skin(w.copy(root).applyQuaternion(one.identity().slerp(q, f)), lerp(1.6, o.lift, smooth(0, 0.42, f)), p); out[k].copy(this.settle(p, lerp(1.6, o.lift, smooth(0, 0.42, f)))); }
    const h = Math.max(0, p.y - o.cut * mm) / (N - K);
    for (let k = K + 1; k <= N; k++) {
      p.y -= h; const below = smooth(this.b.neckY + 0.075 - this.base.y, this.b.neckY - 0.03 - this.base.y, p.y), r = Math.hypot(p.x, p.z) * (1 - (o.tuck ?? 0.4) * h), a = Math.atan2(p.x, p.z), b = a + Math.atan2(Math.sin(turn - a), Math.cos(turn - a)) * below * 0.32;
      p.x = Math.sin(b) * r; p.z = Math.cos(b) * r; out[k].copy(this.settle(p, o.lift * 0.8, 0.12));
    }
  }
  /** Hair drawn flat over the skull from the hairline to one place. */
  drawn(out: Vector3[], a: number, to: Vector3, lift: number) {
    const { v, p, mm } = this, root = this.aim(a, this.edge(a) + 0.02 * Math.sin(a * 9), this.w).clone(), q = new Quaternion().setFromUnitVectors(root, v.copy(to).normalize()), one = new Quaternion(), N = out.length - 1, far = to.length() / mm - this.skin(v, 0, p).length() / mm, slack = [6, 1.6, 0][this.q];
    for (let k = 0; k <= N; k++) { const f = k / N; this.skin(v.copy(root).applyQuaternion(one.identity().slerp(q, f)), slack * smooth(0, 0.15, f) + lerp(lerp(0.9, lift, smooth(0, 0.3, f)), far, smooth(0.6, 1, f)), p); out[k].copy(this.seat ? this.settle(p, 0.5) : p); }
  }
  mantle(o: Mantle): void {
    const { q, mm, way, p, n, t, e, l, v } = this, cols = o.cols[q], rows = o.rows[q], c = rows + 1, P = new Float32Array((cols + 1) * c * 3), first = this.pos.length / 3, [wide, d0, d1] = o.clump, closed = o.to - o.from > TAU - 1e-3, shade = o.shade ?? 1, at = (i: number, j: number, out: Vector3) => out.fromArray(P, (clamp(i, 0, cols) * c + clamp(j, 0, rows)) * 3);
    for (let i = 0; i <= cols; i++) { o.path(lerp(o.from, o.to, i / cols), way); for (let j = 0; j <= rows; j++) { const x = (j / rows) * (way.length - 1), k = Math.min(way.length - 2, Math.floor(x)); p.lerpVectors(way[k], way[k + 1], x - k).toArray(P, (i * c + j) * 3); } }
    // Neighbours agree on where to go.
    for (let pass = 0; pass < 2; pass++) for (let j = 1; j <= rows; j++) { at(0, j, v); for (let i = 1; i < cols; i++) { at(i, j, p); at(i + 1, j, l); e.copy(p); p.multiplyScalar(2).add(v).add(l).multiplyScalar(0.25).toArray(P, (i * c + j) * 3); v.copy(e); } }
    const S = P.slice(), along = (i: number) => lerp(o.from, o.to, i / cols) * 78, lump = (x: number) => 0.68 * clumps(x, wide) + 0.32 * clumps(x + 40, wide * 0.43);
    for (let i = 0; i <= cols; i++) { const x = along(i), high = lump(x) - 0.6, ph = Math.sin(x / 31) * 2 + Math.sin(x / 13) * 0.8; for (let j = 0; j <= rows; j++) {
      const u = j / rows, k = (i * c + j) * 3; p.fromArray(S, k); n.set(p.x, Math.max(0, p.y) * 0.9, p.z).normalize(); e.set(n.z, 0, -n.x); let d = high * lerp(d0, d1, smooth(0.05, 0.8, u)), s = 0;
      if (o.wave) { const g = u * o.wave[0] * TAU + ph, w = o.wave[1] * smooth(0.08, 0.5, u); d += Math.sin(g) * w; s = Math.cos(g) * w; }
      p.addScaledVector(n, d * mm).addScaledVector(e, s * mm).toArray(P, k);
    } }
    let inward = 0;
    for (let i = 0; i <= cols; i++) { const x = along(i), high = lump(x), tone = 0.5 + 0.5 * (dice(Math.floor(x / 9)) - 0.5); for (let j = 0; j <= rows; j++) {
      const u = j / rows, wrap = (k: number) => (closed ? (k + cols) % cols : k); at(i, j + 1, t).sub(at(i, j - 1, v)).normalize(); at(wrap(i + 1), j, e).sub(at(wrap(i - 1), j, v)).normalize(); n.crossVectors(t, e); at(i, j, p); if (n.dot(l.set(p.x, Math.max(0, p.y), p.z)) < 0) { n.negate(); inward++; }
      // Lit as one soft form, with the clumps showing in it.
      l.set(p.x * 1.5, p.y > 0 ? p.y * 0.85 : p.y * 0.12, p.z * 1.12).normalize(); n.normalize().lerp(l, 0.35);
      const cut = Math.max(o.fray[0] * smooth(0.09, 0, u), o.fray[1] * smooth(0.74, 1, u), o.thin ? 1.5 * smooth(o.thin, 0, Math.min(i, cols - i) / cols) * smooth(0, 0.12, u) : 0);
      this.point(p.x, p.y, p.z, n.x, n.y, n.z, lerp(0.17, o.pale ?? 0.95, u), tone, shade * lerp(1, lerp(0.42, 1, smooth(0.1, 0.75, high)), smooth(0, 0.3, u)), t.x * (1 + cut), t.y * (1 + cut), t.z * (1 + cut), x / 1.15 + 300);
    } }
    const knit = (base: number, from: number, flip: boolean) => { for (let i = 0; i < cols; i++) for (let j = from; j < rows; j++) { const a = base + i * c + j, d = a + c, I = (a + 1) * 3; if (this.seat && this.under(this.pos[I] - this.base.x, this.pos[I + 1] - this.base.y, this.pos[I + 2] - this.base.z) > 12) continue; if (flip) this.idx.push(a, d, d + 1, a, d + 1, a + 1); else this.idx.push(a, a + 1, d + 1, a, d + 1, d); } };
    const turned = inward * 2 > (cols + 1) * c; knit(first, 0, turned);
    if (o.inside !== undefined) { const g = this.base, back = this.pos.length / 3; for (let i = first; i < back; i++) { const I = i * 3, F = i * 4; this.point(this.pos[I] - g.x - this.nor[I] * 2 * mm, this.pos[I + 1] - g.y, this.pos[I + 2] - g.z - this.nor[I + 2] * 2 * mm, -this.nor[I], -this.nor[I + 1], -this.nor[I + 2], this.col[I], this.col[I + 1], this.col[I + 2] * 0.62, this.fx[F], this.fx[F + 1], this.fx[F + 2], this.fx[F + 3]); } knit(back, Math.floor(o.inside * rows), !turned); }
  }
  /** A lock with body to it: root at angle a round the head, `at` of the way from the crown to the hairline. */
  lock(a: number, at: number, o: Omit<Growth, "from" | "down" | "rows"> & { thick: number }) {
    const down = this.edge(a) * at, from = this.skin(this.aim(a, down, this.l), 1, new Vector3()); if (this.seat && this.under(from.x, from.y, from.z) > 10 && this.rnd() > 0.35) return;
    this.grow({ ...o, from, down: at, rows: Math.round(clamp(o.long / 22, 4, 12) * [0.5, 0.65, 0.9][this.q]) });
  }
  /** Roots along the hairline itself, a little way in. */
  rim(n: number, back: number, each: (dir: Vector3, root: Vector3, a: number) => void) {
    const dir = new Vector3(), root = new Vector3();
    for (let i = 0; i < n; i++) { const a = ((i + this.rnd()) / n - 0.5) * TAU; each(this.aim(a, this.edge(a) + back * (0.4 + 1.2 * this.rnd()), dir), this.skin(dir, 0.3, root), a); }
  }
  /** Short new hairs in front of the rest, so no hair stops at a line. */
  wisps(way: (dir: Vector3, out: Vector3) => Vector3) {
    if (this.q) this.rim([0, 50, 120][this.q], 0.012, (dir, from) => this.grow({ from, down: 0.6, go: way(dir, X).normalize().addScaledVector(dir, 0.14).add(Y.set(this.rnd() - 0.5, this.rnd() - 0.5, 0)), long: 8 + 14 * this.rnd() ** 2, heavy: 0, lift: [0.3, 2], wide: [0, 1.3, 0.55][this.q], rows: 2, shade: 1, pale: 0.4, fine: true }));
  }
  /** Fine locks that rise from the hairline and lie back over the edge of parted hair, so it never ends in a line. x is where the parting is. */
  edging(x: number) {
    const { q, rnd } = this; if (!q) return;
    this.rim([0, 32, 120][q], 0.045, (dir, from, a) => { if (Math.abs(a) > 1.35) return; const e = dir.x > x ? 1 : -1, near = smooth(0.35, 0, Math.abs(dir.x - x));
      this.grow({ from, down: 0.9, go: X.copy(dir).multiplyScalar(0.25).add(Y.set(e * (0.9 - 0.5 * near), 0.55 * smooth(1.35, 0.4, Math.abs(a)), -0.5)), long: lerp(95, 60, smooth(0.2, 1.3, Math.abs(a))) * (0.6 + 0.7 * rnd()), heavy: 0.3, loose: 0.2, lift: [1, 9 + 6 * rnd()], wide: [0, 9, 5.4][q], rows: [0, 4, 6][q], shade: 0.95, fray: 1, pale: 0.6,
        comb: (_p, t, o) => o.set(e * 0.25, 0, -0.25 * (1 - t)) }); });
  }
  /** Roots spread evenly over the scalp, in no order that shows. */
  sow(n: number, each: (dir: Vector3, root: Vector3, a: number, /** 0 at the crown, 1 at the hairline. */ down: number, i: number) => void) {
    const dir = new Vector3(), root = new Vector3();
    for (let i = 0; i < n; i++) { const y = 1 - (1.75 * (i + 0.5)) / n, a = i * 2.399963 + this.rnd() * 0.5, th = Math.acos(y), e = this.edge(a); if (th > e - 0.02) continue;
      // A hat holds the top down, so fewer locks are needed to fill what shows below it.
      this.skin(this.aim(a, th, dir), 0.6, root); if (this.seat && i % 2 && this.under(root.x, root.y, root.z) > 10) continue; each(dir, root, Math.atan2(Math.sin(a), Math.cos(a)), th / e, i); }
  }
}

type Style = Exclude<(typeof HAIRS)[number], "none">;
const X = new Vector3(), Y = new Vector3();
const STYLES: Record<Style, (h: Scalp, hatted: boolean) => void> = {
  // Cut to the jaw and parted on the left, with a bend in it, turning under at the ends.
  bob(h) {
    const { rnd, mm, q } = h, part = 0.24, root = new Vector3(); h.overEars(16); h.shell((a, o) => parting(o, a, part), 2, 0.9);
    h.mantle({ from: 0.02, to: TAU - 0.02, cols: [20, 46, 84], rows: [5, 10, 14], clump: [17, 1, 5.5], fray: [0, 1], inside: 0.38, wave: [1.15, 1.6], thin: 0.06, path: (a, out) => { const b = a > Math.PI ? a - TAU : a, r = Math.abs(b) / Math.PI; h.fall(out, parting(root, b, part), Math.sign(b) * lerp(1.1, Math.PI, r), { lift: body(r), cut: -88 - 7 * clumps(a * 78, 17) + 12 * r, tuck: 2.6 }); } });
    h.sow([12, 56, 150][q], (dir, from, a, down) => {
      const e = (dir.x > part * 0.9 ? 1 : -1) * smooth(-1.05, -0.4, dir.z), layer = clamp(1 - down + rnd() * 0.5), fore = smooth(0.1, 0.6, Math.cos(a)) * smooth(0.5, 0.8, down);
      h.grow({ from, down, go: X.copy(dir).multiplyScalar(0.35).add(Y.set(e, 0, -0.3 * Math.cos(a) - 0.3 * (1 - Math.abs(e)))), long: 270, heavy: 0.7, lift: [6, 12 + 4 * layer], face: [0.2, 0.3, 0.4][q] * fore, cut: -84 - 16 * rnd() - 6 * Math.cos(a) + 6 * down, wide: [20, 11, 6.5][q] * (1 - 0.3 * fore), rows: [4, 6, 9][q], shade: 0.85 + 0.15 * layer, fray: 0.9, curl: [1.2 + 0.3 * rnd(), 2.4, 0.25], phase: a * 2.4,
        comb: (p, _t, o) => { const y = p.y / mm; o.set(e * (0.25 * smooth(40, 90, y) + 0.7 * smooth(62, 40, Math.abs(p.x / mm)) * smooth(20, 50, p.z / mm) * smooth(80, 50, y)) - Math.sign(p.x) * 0.3 * smooth(-50, -85, y), 0, -0.3 * smooth(20, 60, y) * smooth(40, 70, p.z / mm) + 0.08 * fore * smooth(50, 0, y) * smooth(-70, -20, y)); } });
    });
    falling(h, part, 24, (t) => ({ long: 250, cut: -66 - 16 * rnd() - 8 * t, wide: 36, thick: 11 + 3 * rnd(), lift: [9, 15], curl: [0.7, 3, 0.4] }), 0.45);
    // A fringe in uneven clumps, swept off the parting.
    for (const [a, long] of [[-0.02, 62], [-0.24, 74], [-0.48, 66], [-0.74, 84], [0.5, 58], [0.76, 80]] as const) h.lock(a, 0.8, { go: Y.set(a > part ? 0.9 : -0.75, 0.5, 0.75), long, heavy: 0.62, lift: [5, 9], wide: 25, thick: 8, exact: true, loose: 0.2 });
    h.edging(part); h.wisps((d, o) => o.set(d.x > part ? 1 : -1, 0.1, -0.5));
  },
  // Loose waves to the jaw, never twice the same, falling from the crown.
  curls(h) {
    const { rnd, mm, q } = h, crown = new Vector3(0.15, 0.93, -0.3).normalize(); h.overEars(9); h.shell((_a, o) => o.copy(crown), 3, 0.7);
    h.mantle({ from: -Math.PI, to: Math.PI, cols: [26, 46, 76], rows: [7, 10, 16], clump: [16, 2, 7], fray: [0, 1.1], inside: 0.5, wave: [2.3, 4.6], path: (a, out) => { const f = smooth(1.02, 0.7, Math.abs(a)); h.fall(out, crown, a, { lift: 12, down: lerp(1.5, h.edge(a) - 0.06, f), cut: lerp(-62, 74, f) - lerp(16, 12, f) * clumps(a * 78, 16) * (0.6 + 0.8 * dice(Math.floor((a * 78) / 16))), tuck: lerp(1.5, -1.5, f) }); } });
    h.sow([14, 74, 180][q], (dir, from, a, down) => {
      if (down < 0.1) return;
      const layer = clamp(0.8 - 0.8 * down + rnd() * 0.7), fore = smooth(0.2, 0.9, Math.cos(a)) * smooth(0.4, 0.8, down), long = lerp(150, 85, down) * (0.75 + 0.5 * rnd()) * (1 - 0.3 * fore), b = 0.6 * Math.sin(a * 3 + down * 4) + (rnd() - 0.5) * lerp(5, 0.7, smooth(0.1, 0.45, down));
      h.grow({ from, down, go: X.copy(dir).multiplyScalar(0.2 + (0.1 + 0.3 * layer) * smooth(0.05, 0.4, down)).add(Y.set(Math.sin(a + b), 0, Math.cos(a + b))), long, heavy: 0.35, lift: [9, 14 + 7 * layer], cut: -84 - 10 * rnd(), loose: 0.35, curl: [long / (54 + 22 * rnd()), q ? 4 + 3.4 * rnd() : 2, 0.02], phase: a * 2 + down * 9 + rnd() * 1.6, face: 0.5 * fore, wide: [20, 11, 7.5][q], rows: [6, 9, 14][q], shade: 0.8 + 0.2 * layer,
        comb: (p, _t, o) => o.set(Math.sign(from.x + 0.01) * 0.25 * fore - 0.2 * Math.sign(p.x) * smooth(-40, -70, p.y / mm), 0, 0) });
    });
    for (let i = 0, n = [9, 20, 26][q]; i < n; i++) {
      const a = i * 2.399963, at = 0.22 + 0.68 * ((i * 0.618) % 1), fore = smooth(0.3, 0.9, Math.cos(a)), b = a + (rnd() - 0.5) * 1.1;
      if (fore < 0.5 || at < 0.6) h.lock(a, at, { go: X.set(Math.sin(b), 0.55 - 0.5 * at, Math.cos(b)), long: lerp(120, 78, at) * (1 - 0.3 * fore), heavy: 0.42, cut: -78, lift: [9, 17 + 6 * rnd()], wide: 27, thick: 10 + 4 * rnd(), curl: [1 + 0.7 * rnd(), 6.5, 0.1], loose: 0.2 });
    }
    for (const [a, long, b] of [[-0.06, 52, -0.5], [0.2, 68, 0.3], [-0.34, 72, -0.9], [0.46, 56, 0.9], [-0.62, 60, -1], [0.72, 74, 1]] as const) h.lock(a, 0.84, { go: Y.set(b, 0.55, 0.9), long, heavy: 0.75, lift: [6, 11], wide: 23, thick: 9, curl: [1.1, 4.5, 0.15], exact: true, loose: 0.15 });
    h.wisps((d, o) => o.set(0.4 * d.x, 0.6, -0.5));
  },
  // Slept on, and the better for it: short, thick, and lying every way but flat.
  spikes(h) {
    const { rnd, q } = h, whorl = new Vector3(0.1, 0.9, -0.42).normalize(), root = new Vector3(); h.shell((_a, o) => o.copy(whorl), 2.5, 0.75);
    h.mantle({ from: -Math.PI, to: Math.PI, cols: [34, 60, 90], rows: [6, 9, 12], clump: [11, 1.5, 4], fray: [0, 1.3], path: (a, out) => { h.drawn(out, a, root.copy(whorl).multiplyScalar(h.skin(whorl, 7, X).length()), lerp(3.5, 7, smooth(1.3, 0.3, Math.abs(a)))); out.reverse(); } });
    h.sow([44, 280, 760][q], (dir, from, a, down) => {
      // Tufts: neighbours lean the same way, and the top is pushed forward.
      const top = smooth(0.25, 0.7, dir.y), tuft = Math.sin(a * 5 + 3 * Math.sin(down * 6)) * smooth(0.1, 0.4, down), b = 0.55 * tuft + (rnd() - 0.5) * 0.5, up = rnd();
      h.grow({ from, down, go: X.copy(dir).multiplyScalar(lerp(0.1, 0.35 + 0.45 * up, top)).add(Y.set(Math.sin(a + b) * 0.9, lerp(-0.9, 0.1 * up, top), Math.cos(a + b) * 0.9 + 0.45 * top)), long: lerp(20, 42, top) * (0.7 + 0.5 * rnd()), heavy: 0.3, loose: 0.3, lift: [lerp(6, 1.5, smooth(0.75, 1, down) * (1 - top)), lerp(6, 2, smooth(0.75, 1, down) * (1 - top)) + top * 7 * up], wide: [13, 6.5, 3.4][q], rows: [2, 3, 4][q], shade: lerp(0.8, 0.72 + 0.28 * up, top), pale: lerp(0.5, 1, top), face: 0.2 });
    });
    for (let i = 0, n = [18, 34, 44][q]; i < n; i++) {
      // Solid tufts: pushed forward and up over the brow, down at the sides and the back.
      const a = i * 2.399963 + 0.4, at = 0.1 + 0.78 * Math.sqrt((i * 0.618) % 1), top = smooth(0.85, 0.5, at) + smooth(0.55, 0.9, Math.cos(a)) * smooth(0.5, 0.85, at), b = a + 0.9 * Math.sin(i * 2.7);
      h.lock(a, at, { go: X.set(Math.sin(b) * 0.8, lerp(-0.7, 0.75, Math.min(1, top)), Math.cos(b) * 0.7 + 0.55 * top), long: lerp(40, 58, Math.min(1, top)) * (0.8 + 0.4 * rnd()), heavy: 0.3, lift: [4, lerp(8, 19, Math.min(1, top))], wide: 20, thick: 8 + 3 * rnd(), loose: 0.5 });
    }
    h.wisps((d, o) => o.set(0.5 * d.x, 1, -0.2));
  },
  bun(h, hatted) {
    const { rnd, mm, q } = h, at = hatted ? new Vector3(0, -0.28, -0.96) : new Vector3(0, 0.52, -0.855), c = h.skin(at, 17, new Vector3());
    h.mantle({ from: -Math.PI, to: Math.PI, cols: [36, 64, 100], rows: [6, 9, 13], clump: [13, 0.3, 2.2], fray: [1.05, 0], pale: 0.7, path: (a, out) => h.drawn(out, a, c, 3.6) });
    const back = (from: Vector3, down: number) => {
      const gap = from.distanceTo(c) / mm; if (gap < 30) return;
      h.grow({ from, down, go: X.copy(c).sub(from).normalize(), long: gap * 1.02, exact: true, heavy: 0, lift: [3.5, 5 + 2 * rnd()], wide: [12, 8, 5][q], rows: [4, 5, 6][q], shade: 0.9 + 0.1 * rnd(), fray: 0.8, comb: (p, _t, o) => o.copy(c).sub(p).normalize() });
    };
    h.sow([0, 40, 110][q], (_dir, from, _a, down) => back(from, down));
    combed(h, c, 30);
    h.wisps((d, o) => o.copy(c).normalize().sub(d));
    coil(h, c, at.normalize(), hatted ? 0.9 : 1.12);
  },
  long(h, hatted) {
    if (h.s.who === 4) return tied(h, hatted);
    const { rnd, mm, q } = h, part = -0.14, root = new Vector3(); h.overEars(19); h.shell((a, o) => parting(o, a, part), 2, 0.9);
    // One fall down the back, and one before each shoulder.
    const MEET = 0.95, path = (front: boolean) => (a: number, out: Vector3[]) => { const b = a > Math.PI ? a - TAU : a, r = Math.abs(b) / Math.PI, side = Math.sign(b) * lerp(1.1, Math.PI, r); h.fall(out, parting(root, b, part), side, { lift: body(r), cut: (front ? -176 : -196) - 16 * clumps(a * 78, 19), tuck: 0.5, turn: front ? Math.sign(b) * lerp(0.42, 0.8, r / 0.35) : Math.sign(b) * lerp(2.3, Math.PI, clamp((r - 0.28) / 0.72)) }); };
    for (const [from, to, front] of [[MEET - 0.12, TAU - MEET + 0.12, false], [0.02, MEET, true], [TAU - MEET, TAU - 0.02, true]] as const) h.mantle({ from, to, cols: front ? [5, 10, 16] : [18, 34, 60], rows: [6, 11, 18], clump: [19, 1, 5], fray: [0, 1], inside: 0.35, wave: [1.7, 2.6], thin: front ? 0.3 : 0.03, path: path(front) });
    h.sow([5, 27, 84][q], (dir, from, a, down) => {
      const e = (dir.x > part ? 1 : -1) * smooth(-1.05, -0.4, dir.z), layer = clamp(1 - down + rnd() * 0.5), fore = smooth(0.1, 0.6, Math.cos(a)) * smooth(0.5, 0.8, down), ahead = Math.cos(a) > 0.3 && down > 0.45, over = Math.sign(dir.x) * (ahead ? 50 + 18 * rnd() : 62 * rnd());
      h.grow({ from, down, go: X.copy(dir).multiplyScalar(0.35).add(Y.set(e, 0, -0.35 * Math.cos(a) - 0.3 * (1 - Math.abs(e)))), long: 420, heavy: 0.7, lift: [6, 12 + 4 * layer], face: [0.2, 0.3, 0.4][q] * fore, cut: -168 - 42 * rnd(), wide: [22, 12, 7.5][q] * (1 - 0.3 * fore), rows: [5, 8, 12][q], shade: 0.85 + 0.15 * layer, curl: [1.7 + 0.4 * rnd(), 4, 0.3], phase: a * 2.2,
        comb: (p, _t, o) => { const y = p.y / mm, low = smooth(-30, -100, y); o.set(e * (0.25 * smooth(40, 90, y) + 0.8 * smooth(70, 48, Math.abs(p.x / mm)) * smooth(20, 50, p.z / mm) * smooth(84, 54, y) * smooth(-60, -20, y)) + clamp((over - p.x / mm) / 30, -1.6, 1.6) * 0.6 * low, 0, -0.3 * smooth(20, 60, y) * smooth(40, 70, p.z / mm) + 0.06 * fore * smooth(50, 0, y) * smooth(-70, -20, y) + (ahead ? 0.45 : -0.6) * low); } });
    });
    falling(h, part, 24, () => ({ long: 430, cut: -165 - 55 * rnd(), wide: 33, thick: 10 + 3 * rnd(), lift: [9, 15], curl: [1.9 + 0.5 * rnd(), 6.5, 0.25] }), 0.8);
    h.edging(part); h.wisps((d, o) => o.set(d.x > part ? 1 : -1, 0.1, -0.5));
  },
  // Short at the sides, long on top, pushed up off the forehead and across.
  swoop(h) {
    const { rnd, q } = h, at = new Vector3(-0.3, 0.72, -0.62).normalize(), root = new Vector3();
    h.mantle({ from: -Math.PI, to: Math.PI, cols: [34, 60, 92], rows: [6, 10, 14], clump: [13, 1, 4], fray: [1.05, 0], pale: 0.7, path: (a, out) => h.drawn(out, a, root.copy(at).multiplyScalar(h.skin(at, 6, X).length()), lerp(3, 17, smooth(1.3, 0.4, Math.abs(a)))) });
    h.sow([44, 230, 540][q], (dir, from, a, down) => {
      const top = smooth(0.35, 0.65, dir.y), front = smooth(0.1, 0.8, Math.cos(a)) * top;
      h.grow({ from, down, go: X.copy(at).sub(dir).normalize().addScaledVector(dir, 0.2 + 0.7 * front).add(Y.set(-0.35 * top, 0, 0.1 * (rnd() - 0.5))), long: lerp(24, lerp(60, 110, front), top) * (0.75 + 0.4 * rnd()), heavy: 0.24 * top, lift: [lerp(3.5, 8 + 6 * front, top), lerp(4.5, 13 + 8 * rnd(), top)], wide: lerp([12, 6, 3.4][q], [14, 8, 4.5][q], top), rows: top > 0.5 ? [4, 5, 7][q] : [2, 3, 3][q], shade: 0.8 + 0.2 * rnd(), pale: lerp(0.5, 0.9, top) });
    });
    for (let i = 0, n = [14, 22, 28][q]; i < n; i++) {
      const a = lerp(-1.25, 1.25, (i * 0.618) % 1), at = 0.96 - 0.55 * (i / n), front = 1 - i / n;
      h.lock(a, at, { go: X.set(-0.45 - 0.3 * Math.sin(a), 0.75 + 0.35 * front, 0.35 * front - 0.5), long: lerp(85, 122, front) * (1 - 0.3 * Math.abs(a) / 1.25), heavy: 0.3, lift: [6, lerp(14, 32, front) * (1 - 0.45 * Math.abs(a) / 1.25)], wide: 27, thick: 11 + 3 * rnd(), loose: 0.25, comb: (_p, t, o) => o.set(-0.25, 0, -0.9 * t) });
    }
    h.wisps((d, o) => o.set(-0.6, 0.9, -0.2));
  },
};
/** Drawn back from the face into a tail at the nape, and left to hang there. */
function tied(h: Scalp, hatted: boolean) {
  const { rnd, mm, q } = h, at = new Vector3(0, -0.5, -0.86), c = h.skin(at, 13, new Vector3());
  h.mantle({ from: -Math.PI, to: Math.PI, cols: [36, 64, 100], rows: [6, 9, 13], clump: [13, 0.3, 2.4], fray: [1.05, 0], pale: 0.7, path: (a, out) => h.drawn(out, a, c, 4) });
  const back = (from: Vector3, down: number) => {
    const gap = from.distanceTo(c) / mm; if (gap < 16) return;
    h.grow({ from, down, go: X.copy(c).sub(from).normalize(), long: gap * 1.06, exact: true, heavy: 0, lift: [4, 5.5 + 2.5 * rnd()], wide: [12, 8, 5][q], rows: [4, 5, 6][q], shade: 0.9 + 0.1 * rnd(), comb: (p, _t, o) => o.copy(c).sub(p).normalize() });
  };
  h.sow([0, 40, 110][q], (_dir, from, _a, down) => back(from, down));
  const from = new Vector3();
  for (let i = 0, n = [9, 26, 60][q]; i < n; i++) { const a = i * 2.4, r = 9 * Math.sqrt((i + 0.5) / n) * mm; h.grow({ from: from.set(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r + 6 * mm, c.z - 4 * mm), down: 0.9, go: X.set(Math.cos(a) * 0.3, -0.5 + 0.4 * Math.sin(a), -1), long: 150, heavy: 0.9, lift: [6, 10 + 8 * rnd()], wide: [22, 13, 8][q], rows: [4, 7, 10][q], shade: 0.7 + 0.3 * rnd(), curl: [1.6, 3, 0.2], phase: 1, inside: i % 4 ? undefined : 0.2 }); }
  combed(h, c, 16);
  for (let i = 0; i < 5; i++) { const a = i * 1.26; h.grow({ from: from.set(c.x + Math.cos(a) * 9 * mm, c.y + Math.sin(a) * 6 * mm, c.z - 6 * mm), down: 0.9, go: X.set(Math.cos(a) * 0.5, -0.3, -1), long: 135 + 30 * rnd(), heavy: 0.9, lift: [8, 16], wide: 26, thick: 11, rows: [5, 7, 10][q], curl: [1.2, 4, 0.2] }); }
  h.wisps((d, o) => o.copy(c).normalize().sub(d));
}
/** Locks combed back from the face to where they are tied, and one that got away at each temple. */
function combed(h: Scalp, c: Vector3, gap: number) {
  const { rnd, mm, q } = h, n = [12, 18, 24][q];
  for (let i = 0; i < n; i++) {
    const a = (i / n - 0.5) * TAU + 0.13, at = 0.97 - 0.12 * (i % 3), from = h.skin(h.aim(a, h.edge(a) * at, X), 1, new Vector3()), far = from.distanceTo(c) / mm; if (far < gap + 20) continue;
    h.grow({ from, down: at, go: X.copy(c).sub(from).normalize().addScaledVector(Y.copy(from).normalize(), 0.5), long: (far - gap * 0.5) * 1.1, exact: true, heavy: 0, lift: [4, 7 + 5 * rnd()], wide: 27, thick: 8 + 3 * rnd(), rows: [4, 6, 8][q], comb: (p, _t, o) => o.copy(c).sub(p).normalize().multiplyScalar(0.8) });
  }
  if (h.s.who !== 4) for (const e of [1, -1]) h.lock(e * 1.12, 0.97, { go: Y.set(e * 0.8, 0.5, 0.9), long: e > 0 ? 84 : 66, heavy: 0.9, lift: [3, 7], wide: 11, thick: 5, curl: [1.6, 6, 0.1], exact: true, loose: 0.1 });
}
/** Locks let go on both sides of a parting, front to back, kept out of the face by `off`. The first few rise from the hairline itself, so the forehead never ends in a line. */
function falling(h: Scalp, part: number, n: number, each: (t: number) => Omit<Growth, "from" | "down" | "rows" | "go" | "heavy"> & { thick: number }, off: number) {
  for (const e of [1, -1]) for (const [i, d] of [0.05, 0.28, 0.52, 0.78].entries()) h.lock(part * 0.9 + e * d, 0.99 - 0.02 * (i % 2), { ...each(0), go: X.set(e * (0.75 + 0.2 * i), 0.85 - 0.12 * i, 0.25 - 0.2 * i), heavy: 0.55, lift: [2.5, 15 - 1.5 * i], wide: 24, comb: (p, t, o) => o.set(e * 0.9 * smooth(0.5, 0.1, t) + e * off * smooth(70, 52, Math.abs(p.x / h.mm)) * smooth(0, 30, p.z / h.mm), 0, -0.5 * smooth(0.4, 0, t)) });
  for (let i = 0, m = Math.round(n * [0.42, 0.8, 1.1][h.q]); i < m; i++) {
    const e = i % 2 ? 1 : -1, t = (i >> 1) / ((m >> 1) - 1), a = e * lerp(0.5, 3, t) + part * 0.5, fore = smooth(0.35, 0.05, t);
    h.lock(a, lerp(0.5, 0.3, t) + 0.16 * h.rnd(), { ...each(t), go: X.set(Math.sin(a) + e * 0.6 * fore, 0.1, Math.cos(a) * 0.7), heavy: 0.7, comb: (p, _t, o) => { const y = p.y / h.mm; o.set(e * off * smooth(66, 46, Math.abs(p.x / h.mm)) * smooth(0, 30, p.z / h.mm) * smooth(90, 50, y), 0, -0.25 * fore * smooth(30, 70, p.z / h.mm)); } });
  }
}
/** Thickness of loose hair: close at the edge of the face, full over the crown. */
const body = (r: number) => lerp(lerp(3, 14, smooth(0, 0.22, r)), 20, smooth(0.3, 0.8, r));
/** A parting over the top of the head, `x` off the middle, that gives out at the crown. */
function parting(o: Vector3, a: number, x: number) { const back = smooth(0.2, 2.6, Math.abs(a)), t = lerp(-0.95, 1.15, back); return o.set(x * smooth(1, 0.5, back), Math.cos(t), -Math.sin(t)); }

/** Hair wound round itself and pinned. */
function coil(h: Scalp, c: Vector3, up: Vector3, size: number) {
  const { mm, q, rnd } = h, R = 32 * mm * size, side = new Vector3(1, 0, 0), fwd = new Vector3().crossVectors(side, up).normalize(), p = new Vector3(), n = new Vector3(), t = new Vector3(), e = new Vector3(), last = new Vector3();
  const on = (a: number, f: number, r: number) => { const s = Math.sin(f); n.set(0, 0, 0).addScaledVector(side, Math.cos(a) * s).addScaledVector(fwd, Math.sin(a) * s).addScaledVector(up, Math.cos(f) * 0.78); return p.copy(c).addScaledVector(n, r); };
  const wraps = [7, 11, 18][q], rows = [5, 8, 12][q], cols = q === 0 ? 1 : 2;
  for (let i = 0; i < wraps; i++) {
    const f0 = lerp(1.75, 0.3, (i + 0.5) / wraps), a0 = i * 2.1, go = i % 5 === 4 ? -1 : 1, lift = 1 + 0.06 * (i % 3) + 0.03 * rnd(), w = R * lerp(0.62, 0.42, i / wraps), first = h.pos.length / 3, shift = rnd() * 90, tone = rnd();
    for (let j = 0; j <= rows; j++) {
      const u = j / rows, a = a0 + go * u * 3.6, f = f0 + 0.24 * Math.sin(u * Math.PI * 2 + i), r = R * lift * (1 - 0.1 * (1 - Math.sin(u * Math.PI))); last.copy(on(a - go * 0.05, f, r)); on(a, f, r); t.copy(p).sub(last).normalize(); n.normalize(); e.crossVectors(n, t).normalize();
      for (let k = 0; k <= cols; k++) { const x = (k / cols) * 2 - 1, cut = Math.max(x ? 0.55 : 0, smooth(0.8, 1, u) * 0.9, smooth(0.2, 0, u) * 0.9), y = p.clone().addScaledVector(e, x * w * 0.5).addScaledVector(n, x ? -w * 0.16 : 0); h.point(y.x, y.y, y.z, n.x + e.x * x * 0.7, n.y + e.y * x * 0.7, n.z + e.z * x * 0.7, 0.35 + 0.3 * tone, tone, x ? 0.6 : 1, t.x * (1 + cut), t.y * (1 + cut), t.z * (1 + cut), shift + ((x + 1) / 2) * (w / mm / 2.3)); }
    }
    for (let j = 0; j < rows; j++) for (let k = 0; k < cols; k++) { const a = first + j * (cols + 1) + k, b = a + 1, d = a + cols + 1, g = d + 1; h.idx.push(a, d, g, a, g, b); }
  }
}

const grown = new Map<string, Scalp>();

export function buildHair(k: Kit, b: Body, look: Look, hatted: boolean): void {
  const style = HAIRS[look.hair]; if (style === "none") return;
  const s = headShape(look), q = k.s(100) > 75 ? 2 : k.s(100) > 50 ? 1 : 0, key = `${style}${s.who}${s.build}${q}${hatted}`;
  const h = keep(grown, key, 12, () => { const fresh = new Scalp(s, b, q, hatted, 31 + look.hair * 7); STYLES[style](fresh, hatted); return fresh; });
  const [root, mid, tip] = SHADES[look.hairColor].map((c) => new Color(c)), c = new Color();
  k.matte.stamp(h as Clay, (o) => { const along = o.r, luck = (o.g - 0.5) * 2; c.copy(root).lerp(mid, smooth(0, 0.4, along + luck * 0.1)).lerp(tip, clamp(0.4 * smooth(0.35, 1, along) + 0.1 * luck)).multiplyScalar((1 + 0.1 * luck) * o.b); o.copy(c); });
}
