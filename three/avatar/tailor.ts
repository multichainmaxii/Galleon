/** The cutting room: a coat, its sleeves, collar, belt and trimmings, each fitted to a body and hung from where real cloth hangs. robes.ts chooses which. */
import { Matrix4, Vector3, type BufferGeometry, type Vector4 } from "three";
import { armAt } from "./body";
import { armTop, B, ELBOW, SHOULDER_Z, torsoAt, track, trunk, waistY, type Body } from "./rig";
import { Batch, bump, clamp, fired, grid, lerp, mat, smooth, type AddOptions, type Bind, type Clay, type P3, type PaintFn, type Seg } from "./sculpt";

/** What a garment is sewn from. Colours come later: the clay holds only how dark, how worn and how muddy each corner is. */
export const PARTS = ["main", "trim", "lining", "vest", "linen", "hide", "brass", "gold", "silver", "horn", "fleece", "patch", "stone", "pearl", "throat", "under"] as const;
export type Part = (typeof PARTS)[number];
export type Sewn = Partial<Record<Part, Clay>>;
/** Weaves the shader knows, by the whole number in aFx.w. Each has a twin one higher, for sleeves. See cloth.ts. */
export const WEAVE = { plain: 0, tweed: 3, felt: 5, goldwork: 7, silverwork: 8, brocade: 9, fleece: 10 } as const;
export const dust = (shadow = 0, worn = 0, mud = 0): PaintFn => (c) => c.setRGB(shadow, worn, mud);

export type Cut = {
  weave: number;
  /** Hem above the ground as a share of height, and how much lower it hangs behind, in metres. */ hem: number; train: number;
  /** Width of the hem against the hips, and depth of the folds in metres. */ flare: number; folds: number;
  /** Room over the chest and over the waist, in metres. */ ease: number; waist: number;
  /** Where the front closes, up the trunk, and half the width of the opening at the neck. */ close: number; throat: number; /** How far each edge passes the middle. */ over: number;
  /** Where the skirts part, as a share of height, and half the gap at the hem. */ part: number; gap: number;
  sleeve: { ease: number; end: number; /** Cloth added at the wrist, in metres, from a share of the arm down. */ bell: number; from: number; /** How far a wide sleeve hangs at the back. */ drop: number };
};

/** Skirt folds fall as cones from the places that hold them: the two back buttons, the side seams, the belt at the hips. */
const CONES: readonly [at: number, wide: number, deep: number, from: number][] = [
  [0.34, 0.09, 0.55, 0.22], [0.7, 0.13, 0.95, 0.12], [1.02, 0.1, 0.8, 0.16], [1.5, 0.16, 0.75, 0.3], [1.8, 0.11, 1.15, 0.02], [2.16, 0.1, 0.95, 0.2], [2.5, 0.11, 1.25, 0.0], [2.86, 0.11, 1.35, 0.04],
  [3.42, 0.11, 1.35, 0.0], [3.8, 0.1, 1.1, 0.12], [4.14, 0.1, 0.9, 0.24], [4.46, 0.12, 1.15, 0.04], [5.12, 0.2, 1, 0.12], [5.42, 0.1, 0.8, 0.2], [5.7, 0.12, 0.85, 0.1], [5.98, 0.08, 0.5, 0.3],
];
/** How far up the skirt the pleat in the middle of the back is open, and how deep it is, in metres. */
const PLEAT = { up: 0.5, deep: 0.042 };
/** How much of a sleeve, from the seam down, rounds the shoulder. */
const CAP = 0.2;
const turn = (a: number) => a - Math.PI * 2 * Math.floor(a / (Math.PI * 2));

/** A coat cut for one body. Angles run from the front towards +X, heights are in metres. */
export class Coat {
  readonly hipY: number; readonly hemY: number; readonly waist: number; readonly closeY: number; readonly partY: number; readonly top: number;
  readonly bind: Exclude<Bind, number>;
  private readonly hem: { w: number; f: number; k: number };
  /** Counts for cloth: small machines get simpler cutting, and the smallest loses what it could not show. */
  readonly s: Seg; readonly low: boolean;
  constructor(readonly b: Body, readonly cut: Cut, seg: Seg) {
    const size = seg(100), k = size > 70 ? 0.8 : size > 50 ? 0.68 : 0.62; this.low = size < 50; this.s = (n, min = 4) => Math.max(Math.round(min * (this.low ? 0.62 : 1)), seg(Math.round(n * k), 1));
    const L = b.neckY - b.forkY, t = b.torso;
    this.hipY = b.forkY + 0.1 * L; this.hemY = cut.hem * b.height; this.waist = b.forkY + 0.37 * L; this.closeY = b.forkY + cut.close * L; this.partY = cut.part * b.height; this.top = b.neckY - 0.004;
    const w = (t.w(0.1) + cut.ease) * cut.flare; this.hem = { w, f: Math.max(w * 0.8, t.f(0.1) + cut.ease), k: w * 0.92 };
    this.bind = hang(b);
  }
  /** How far down the skirt, 0 at the hips to 1 at the hem. */
  private down(y: number) { const s = clamp((this.hipY + 0.05 - y) / (this.hipY + 0.05 - this.hemY), 0, 1.15); return (s * s * 1.14) / (s + 0.14); }
  private room(y: number, a: number) {
    const t = trunk(this.b, y), { ease, waist } = this.cut;
    // Close at the waist, easy over the ribs, and the hollow of the back bridged as a lined coat bridges it.
    return lerp(ease, waist, bump(t, 0.36, 0.13)) + 0.005 * bump(t, 0.38, 0.13) * Math.max(0, -Math.cos(a)) - 0.004 * smooth(0.9, 1, t) - 0.013 * bump(t, 0.855, 0.05) * Math.pow(Math.abs(Math.sin(a)), 3);
  }
  /** Ridge above 0, valley below, in metres. */
  fold(a: number, y: number): number {
    const s = clamp((this.waist - y) / (this.waist - this.hemY)); if (s <= 0) return 0;
    const q = turn(a); let d = 0;
    for (const [at, wide, deep, from] of CONES) {
      const off = q - at; if (off > 0.45 || off < -0.45 || s <= from) continue;
      const x = (off - 0.05 * Math.sin(at * 9) * s) / (wide * (0.5 + 0.55 * s)); d += deep * smooth(from, 1, s) * Math.exp(-x * x);
    }
    const back = smooth(0.032, 0.006, Math.abs(q - Math.PI)) * smooth(1 - PLEAT.up, 1 - PLEAT.up + 0.1, s);
    return this.cut.folds * (d - 0.42 * smooth(0.05, 1, s)) - PLEAT.deep * back;
  }
  /** Small pulls in the body of the coat: towards the button that holds it, out of the armpits, and down from the shoulder blades. */
  private pull(a: number, y: number): number {
    const b = this.b, t = trunk(b, y), q = Math.atan2(Math.sin(a), Math.cos(a)), x = q * b.torso.w(t), dy = y - this.closeY, r = Math.hypot(x, dy);
    return 0.0085 * Math.sin(Math.atan2(dy, Math.abs(x)) * 7 + 0.6) * Math.exp(-(((r - 0.1) / 0.075) ** 2)) * smooth(0.02, 0.06, r)
      + 0.0095 * Math.sin((Math.abs(q) * 1.5 - t * 9) * 3.2) * bump(Math.abs(q), 1.15, 0.38) * bump(t, 0.66, 0.1)
      + 0.0095 * Math.sin(q * 6.5) * bump(t, 0.5, 0.15) * smooth(1.9, 2.4, Math.abs(q));
  }
  /** Half width at a height, before folds. */
  wide(y: number) { const t = this.b.torso, k = this.down(y), on = t.w(trunk(this.b, Math.max(y, this.hipY))) + this.room(Math.max(y, this.hipY), 1.57); return lerp(on, this.hem.w, k); }
  at(a: number, y: number, lift: number, out: Vector3): Vector3 {
    const k = this.down(y), yTop = Math.max(y, this.hipY), room = this.room(yTop, a) + (y > this.hipY ? this.pull(a, y) * (this.low ? 0.35 : 1) : 0);
    torsoAt(this.b, a, yTop, room + lift, out);
    if (k > 0) { const { w, f, k: back } = this.hem, c = Math.cos(a), D = (f + back) / 2; out.x = lerp(out.x, Math.sin(a) * (w + lift), k); out.z = lerp(out.z, c * (D + lift) + (f - back) / 2, k); }
    const d = y < this.waist ? this.fold(a, y) : 0, r = Math.hypot(out.x, out.z) || 1, sn = Math.sin(a);
    // Canvas and wadding carry the shoulder line out to the sleeve.
    return out.set(out.x * (1 + d / r), y + 0.006 * sn * sn * bump(trunk(this.b, y), 0.89, 0.045), out.z * (1 + d / r));
  }
  /** The angle of a point x metres from the middle of the front. */
  turnOf(x: number, y: number) { return Math.sign(x) * Math.asin(Math.pow(clamp(Math.abs(x) / this.wide(y), 0, 0.985), y > this.hipY ? 1.2 : 1)); }
  /** Where the front edges lie. Both pass the middle where the coat is shut. */
  edge(y: number): number {
    const { over, throat, gap } = this.cut;
    const x = y > this.closeY ? lerp(-over, throat, Math.pow(clamp((y - this.closeY) / (this.b.neckY - this.closeY)), 0.85)) : y < this.partY ? lerp(-over, gap, Math.pow((this.partY - y) / (this.partY - this.hemY), 1.25)) : -over;
    return this.turnOf(x, y);
  }
  /** The left front lies over the right. */
  lap(a: number, y: number) { return 0.007 * smooth(0.5, 0.1, a) * smooth(this.b.neckY, this.closeY, y); }
  hemAt(a: number) { const back = (1 - Math.cos(a)) / 2; return this.hemY - this.cut.train * back * back - 0.5 * this.fold(a, this.hemY) + 0.006 * Math.sin(a * 2 + 0.5); }
  /** A frame on the cloth: Z looks out of it, Y runs up it. */
  frame(a: number, y: number, lift: number, tilt = 0): Matrix4 {
    const p = this.at(a, y, lift, new Vector3()), up = this.at(a, y + 0.02, lift, new Vector3()).sub(p).normalize(), side = this.at(a + 0.05, y, lift, new Vector3()).sub(p).normalize(), z = new Vector3().crossVectors(side, up).normalize();
    side.crossVectors(up, z).normalize();
    return new Matrix4().makeBasis(side, up, z).setPosition(p).multiply(mat([0, 0, 0], [0, 0, tilt]));
  }
}
/** The chest carries a coat to the waist. Below, six panels share it, two by two round the body and two by two down it. */
function hang(b: Body): Exclude<Bind, number> {
  const wy = waistY(b);
  return (p, _u, _v, set) => {
    const t = trunk(b, p.y), skirt = smooth(wy + 0.01, wy - 0.15, p.y);
    if (skirt > 0) {
      const a = Math.atan2(p.x, p.z), q = Math.abs(a), left = a > 0, low = smooth(b.kneeY + 0.26, b.kneeY - 0.1, p.y), front = smooth(1.35, 0.55, q), back = smooth(1.8, 2.6, q);
      const other = front * 0.5 * smooth(0.18, 0, q) * smooth(b.kneeY - 0.04, b.kneeY + 0.1, p.y) + back * 0.5 * smooth(Math.PI - 0.5, Math.PI, q), share = (up: number, lo: number, w: number) => { set(up, skirt * w * (1 - low)); set(lo, skirt * w * low); };
      share(left ? B.skL : B.skR, left ? B.loL : B.loR, 1 - front - back);
      if (front > 0) { share(left ? B.skFL : B.skFR, left ? B.loFL : B.loFR, front - other); share(left ? B.skFR : B.skFL, left ? B.loFR : B.loFL, other); }
      else if (back > 0) { share(left ? B.skBL : B.skBR, left ? B.loBL : B.loBR, back - other); share(left ? B.skBR : B.skBL, left ? B.loBR : B.loBL, other); }
    }
    const rest = 1 - skirt, hips = smooth(0.46, 0.3, t), chest = smooth(0.42, 0.66, t) * (1 - hips), x = Math.abs(p.x), clav = 0.75 * smooth(b.armX * 0.35, b.armX * 0.95, x) * smooth(0.6, 0.86, t), neck = 0.3 * smooth(0.97, 1.03, t) * smooth(b.armX * 0.7, b.armX * 0.4, x);
    set(B.chest, rest * chest * (1 - clav) * (1 - neck)); set(B.hips, rest * hips); set(B.spine, rest * (1 - chest - hips)); set(p.x > 0 ? B.clavL : B.clavR, rest * chest * clav); set(B.neck, rest * chest * neck);
  };
}

/** Sleeves turn with the arm and stop short of the hand. At the seam the cloth is the coat's, and the arm takes it over a hand's breadth further on, by way of the cap, which turns half as far and keeps the shoulder round. */
const sleeved = ({ b, cut: { sleeve: c } }: Coat, e: number, coat?: Exclude<Bind, number>): Bind => {
  const loose = Math.min(1, 0.06 + c.bell * 13), swing = e > 0 ? B.sleeveL : B.sleeveR, cap = e > 0 ? B.capL : B.capR, arm = e > 0 ? B.armL : B.armR, fore = e > 0 ? B.foreL : B.foreR;
  return (p, u, v, set) => {
    const t = (armTop(b) - p.y) / b.arm, x = coat ? smooth(0, 1.6 * CAP, v) * 2 : 2, own = clamp(x - 1), f = smooth(ELBOW - 0.085, ELBOW + 0.085, t); const free = loose * smooth(ELBOW + 0.1, 0.95, t); set(arm, own * (1 - f)); set(fore, own * f * (1 - free)); set(swing, own * f * free);
    if (coat && x < 2) { set(cap, 1 - Math.abs(x - 1)); if (x < 1) coat(p, u, v, (bone, w) => set(bone, w * (1 - x))); }
  };
};

/** Pieces on the table, sorted by what they are made of. Everything is placed in body space, so no skeleton is needed. */
export class Bench {
  private readonly parts: Partial<Record<Part, Batch>> = {};
  private readonly v = new Vector3();
  private readonly ring = new Vector3();
  constructor(readonly coat: Coat) {}
  add(part: Part, g: BufferGeometry, paint: PaintFn, bind: Bind, o: AddOptions = { mat: "cloth" }) { (this.parts[part] ??= new Batch([])).add(g, paint, bind, o); }
  sewn(): Sewn { return Object.fromEntries(Object.entries(this.parts).map(([k, v]) => [k, fired(v.clay())])); }

  /** The body of the coat in one piece: edges turned in, seams where a tailor puts them. */
  body(): void {
    const { coat } = this, { b, cut, s } = coat, nu = s(92, 28), nv = s(33, 12), FRONT = 1.2, SEAMS = [1.5, 2.35, Math.PI, Math.PI * 2 - 2.35, Math.PI * 2 - 1.5], PI2 = Math.PI * 2, last = nv - 1;
    const cols = Array.from({ length: nu + 1 }, (_, i) => clamp((i - 2) / (nu - 4)) * PI2), seam = new Set<number>();
    for (const at of SEAMS) { let n = 2; cols.forEach((a, i) => { if (Math.abs(a - at) < Math.abs(cols[n] - at)) n = i; }); cols[n] = at; seam.add(n); if (at === Math.PI) { cols[n - 1] = at - 0.034; cols[n + 1] = at + 0.034; } }
    const L = b.neckY - b.forkY, rows = track([0, 0.2, 0.36, 0.56, 0.66, 1], [coat.top, b.forkY + 0.86 * L, b.forkY + 0.62 * L, coat.waist - 0.02, coat.hipY, 0]);
    const where = (i: number, y: number) => {
      const e = coat.edge(y), q = cols[i];
      return q < FRONT ? lerp(e, FRONT, q / FRONT) : q > PI2 - FRONT ? lerp(PI2 - e, PI2 - FRONT, (PI2 - q) / FRONT) : q;
    };
    const height = (j: number, a: number) => { const y = rows(j / last), h = coat.hemAt(a); return j >= last ? h : Math.max(h, y > coat.hipY ? y : lerp(h, coat.hipY, y / coat.hipY)); };
    const gather = (y: number, a: number) => 0.12 + 0.75 * bump(y, coat.waist, 0.055) + 0.4 * bump(trunk(b, y), 0.68, 0.1) * bump(Math.abs(Math.atan2(Math.sin(a), Math.cos(a))), 1.3, 0.4) + 0.25 * smooth(coat.hemY + 0.12, coat.hemY, y);
    this.add("main", grid(nu, nv, (u, v, o) => {
      const i = Math.round(u * nu), j = Math.round(v * nv), rough = rows(Math.min(j, last) / last), inner = i === 0 || i === nu, rim = i === 1 || i === nu - 1, y0 = rough > coat.hipY ? rough : lerp(coat.hemY, coat.hipY, rough / coat.hipY);
      let a = where(i, y0); if (inner) a += (i ? -1 : 1) * 0.06; const y = height(j, a);
      coat.at(a, y, (inner ? -0.011 : rim ? -0.0045 : 0) + (i < nu / 2 ? coat.lap(a, y) : 0) - (j > last ? 0.011 : j === last ? 0.003 : 0), o);
    }), (c, p) => {
      const a = Math.atan2(p.x, p.z), d = coat.fold(a, p.y) / (cut.folds || 1), t = trunk(b, p.y), h = p.y - coat.hemAt(a);
      c.setRGB(clamp(0.9 * smooth(0.05, -0.4, d) + 0.5 * bump(p.y, coat.waist - 0.03, 0.02) + 0.55 * bump(t, 0.7, 0.07) * bump(Math.abs(a), 1.57, 0.3)), 0.55 * smooth(0.1, 0.7, d) + 0.5 * bump(t, 0.9, 0.05), 0.85 * smooth(0.16, 0, h + 0.03 * Math.sin(a * 11) * Math.sin(a * 4)));
    }, coat.bind, { mat: "cloth", fx: (o, p, u) => {
      const i = Math.round(u * nu), a = Math.atan2(p.x, p.z), near = i <= 2 || i >= nu - 2;
      // A line of stitches inside each front edge; plain seams down the sides and back.
      o.x = i < 6 || i > nu - 6 ? p.y : 0; o.y = near ? -0.012 : i === 3 || i === nu - 3 ? 0.03 : seam.has(i) ? 0 : 0.05; o.w = cut.weave + 0.9 * clamp(gather(p.y, a));
    } });
    // Lining, seen where the skirts part.
    const top = Math.max(coat.partY + 0.08, b.kneeY + 0.1);
    this.add("lining", grid(s(46, 14), s(6, 3), (u, v, o) => { const y = lerp(top, coat.hemY + 0.004, v), e = coat.edge(y), a = lerp(PI2 - e - 0.01, e + 0.01, u); coat.at(a, lerp(top, coat.hemAt(a) + 0.006, v), -0.0115, o); }), (c, _p, _u, v) => c.setRGB(0.75 - 0.5 * v, 0, 0.4 * smooth(0.8, 1, v)), coat.bind);
  }

  /** The seam where a sleeve is sewn in: an oval drawn on the coat itself, from the point of the shoulder round under the arm, so no gap can open. */
  private seam(a: number, lift: number, out: Vector3): Vector3 {
    const { b } = this.coat, up = Math.sin(a), k = b.height / 1.86, y = armTop(b) + (up > 0 ? 0.046 : 0.088) * k * up, z = SHOULDER_Z + 0.062 * k * b.girth * Math.cos(a);
    let front = 0.02, back = Math.PI - 0.02;
    for (let i = 0; i < 11; i++) { const m = (front + back) / 2; if (this.coat.at(m, y, 0, out).z > z) front = m; else back = m; }
    return this.coat.at(front, y, lift - 0.004, out);
  }
  /** A set-in sleeve. v runs from the seam over the shoulder and down to the cuff. Above CAP the cloth leaves the coat along the slope of the shoulder and turns down onto the arm. */
  sleeveAt(e: number, v: number, a: number, lift: number, out: Vector3): Vector3 {
    const { b, cut: { sleeve: c } } = this.coat, PIT = 0.17, t = v < CAP ? PIT : lerp(PIT, c.end, (v - CAP) / (1 - CAP)), front = Math.cos(a), open = smooth(c.from, c.end, t);
    const fold = 0.0125 * Math.sin(t * 46 + front * 2.2 + Math.sin(a) * e) * bump(t, 0.53, 0.085) * (0.62 + 0.38 * front) - 0.011 * (bump(t, 0.475, 0.012) + bump(t, 0.515, 0.013) + bump(t, 0.56, 0.013) + 0.7 * bump(t, 0.6, 0.012)) * smooth(0.1, 0.8, front) + 0.0065 * Math.sin(t * 21 - a * e * 2.4 + 1) * bump(t, 0.3, 0.1) + 0.0075 * Math.sin(t * 44 + Math.sin(a + 1) * 1.8) * bump(t, 0.79, 0.08) * (1 - open) + 0.007 * bump(t, 0.5, 0.06) * Math.max(0, -front)
      + open * c.bell * (1 + 0.16 * Math.sin(a * 3 + 1) + 0.1 * Math.sin(a * 5));
    armAt(b, e, t, a, c.ease - 0.005 * smooth(0.36, 0.1, t) + 0.0055 * bump(t, 0.47, 0.16) + fold + lift, out);
    out.y -= open * open * c.drop * Math.max(0, 0.25 - front) * 0.8;
    // The inside of the sleeve lies against the ribs, not within them, so there is cloth to lift when the arm goes up.
    const ribs = (this.coat.wide(out.y) - 0.004) * Math.sqrt(1 - Math.min(0.9, ((out.z - SHOULDER_Z) / 0.15) ** 2)) * smooth(0.62, 0.34, v); if (Math.sin(a) < 0 && out.x * e < ribs) out.x = e * ribs;
    if (v < CAP) {
      const q = v / CAP, r = this.ring.copy(out), f = this.seam(a, lift, out), far = Math.hypot(r.x * e - f.x, r.y - f.y, r.z - f.z), q2 = q * q, q3 = q2 * q, h = q3 - 2 * q2 + q, on = 3 * q2 - 2 * q3, go = 1.25 * far * h, land = 1.15 * far * (q3 - q2);
      out.set(e * (lerp(f.x, r.x * e, on) + 0.94 * go), lerp(f.y, r.y, on) - 0.34 * go - land, lerp(f.z, r.z, on));
    }
    return out;
  }
  sleeves(part: Part = "main"): void {
    // Rows crowd together at the elbow, where the cloth has most to do.
    const { coat } = this, { b, cut, s } = coat, row = (v: number) => { if (v < CAP) return v; const q = (v - CAP) / (1 - CAP); return CAP + (1 - CAP) * (q + 0.085 * Math.sin(q * Math.PI * 2)); };
    for (const e of [1, -1]) {
      const top = armTop(b);
      this.add(part, grid(s(24, 8), s(26, 9), (u, v, o) => { this.sleeveAt(e, row(v), e * u * Math.PI * 2, 0, o); }, true), (c, p, u, v) => {
        const t = (top - p.y) / b.arm, a = u * Math.PI * 2; c.setRGB(0.75 * (bump(t, 0.475, 0.011) + bump(t, 0.515, 0.012) + bump(t, 0.56, 0.012) + 0.7 * bump(t, 0.6, 0.011)) * smooth(0.1, 0.8, Math.cos(a)) + 0.6 * bump(v, 0.012, 0.03) + 0.55 * bump(t, 0.53, 0.07) * (0.5 - 0.5 * Math.sin(t * 46 + Math.cos(a) * 2.2)) + 0.5 * smooth(0.3, -0.6, e * Math.sin(a)) * smooth(0.55, 0.05, v), 0.35 * bump(t, 0.5, 0.06) * smooth(0, -1, Math.cos(a)) + 0.4 * bump(v, 0.14, 0.08), 0);
      }, sleeved(coat, e, coat.bind), { mat: "cloth", fx: (o, p, u, v) => { const t = (top - p.y) / b.arm; o.x = 0; o.y = v < 0.25 ? 0.14 * (v - 0.035) : Math.abs(Math.abs(u - 0.5) - 0.25) * 0.3 + 0.004; o.w = cut.weave + 1 + 0.9 * clamp(0.16 + 0.7 * bump(t, 0.53, 0.1) + 0.35 * bump(t, 0.8, 0.08)); } });
    }
  }
  /** Turned-back cuff with its lining: over the top edge, down the outside, round the bottom and up the inside. */
  cuff(part: Part, deep: number, thick: number, fx: (o: Vector4, x: number, y: number) => void, opt: AddOptions = { mat: "cloth" }, tuft = 0): void {
    const { b, s } = this.coat, d = deep / b.arm, rings: [v: number, lift: number][] = [[1 - d * 0.97, -0.002], [1 - d, thick * 0.5], [1 - d * 0.94, thick * 1.1], [1 - d * 0.5, thick * 1.12], [1 - d * 0.08, thick], [1.006, thick * 0.4], [1, -0.009]]; if (this.coat.low) { rings.splice(3, 1); rings.splice(0, 1); } const n = rings.length - 1;
    for (const e of [1, -1]) {
      const bind = sleeved(this.coat, e);
      this.add(part, grid(s(28, 10), n, (u, v, o) => { const [q, l] = rings[Math.round(v * n)]; this.sleeveAt(e, q, e * u * Math.PI * 2, l + (l > 0 ? tuft * Math.sin(u * 200 + v * 9) : 0), o); }, true), (c, _p, _u, v) => c.setRGB(0.5 * smooth(0.8, 1, v) + 0.35 * smooth(0.15, 0, v), 0.5 * bump(v, 0.75, 0.12), 0), bind, { ...opt, fx: (o, _p, u, v) => fx(o, u * 0.36, (1 - rings[Math.round(v * n)][0]) * b.arm) });
      this.add("lining", grid(s(20, 9), 1, (u, v, o) => this.sleeveAt(e, 1 - v * d * 1.5, e * u * Math.PI * 2, -0.009 - 0.004 * v, o), true), (c, _p, _u, v) => c.setRGB(0.3 + 0.7 * v, 0, 0), bind);
    }
  }

  /** Collar and lapels in one strip along the front edge and round the neck. at: how far it stands and how wide it falls at k, 0 at the button to 1 behind the neck. */
  collar(part: Part, shape: { stand: number; fall: (k: number) => number; thick: number; lean?: number; tuft?: number; /** Plump all the way across, like fleece. */ round?: boolean; /** Ends where the edges are this far from the middle, and not at the button. */ meet?: number; /** Where along the roll line it stops lying sideways like a lapel and starts to lie down like a collar. */ bend?: [number, number] }, opt: AddOptions = { mat: "cloth" }): void {
    const { coat } = this, { b, s } = coat, nu = s(66, 22), e0 = coat.edge(coat.top), FRONTS = 0.52, rim = shape.round === true;
    const { over, throat } = coat.cut, foot = shape.meet === undefined ? coat.closeY : lerp(coat.closeY, b.neckY, Math.pow((over + shape.meet) / (over + throat), 1 / 0.85));
    /** Roll line: up the edge, then round the neck. */
    const line = (k: number): [a: number, y: number] => k < FRONTS ? [coat.edge(lerp(foot, coat.top, k / FRONTS)), lerp(foot, coat.top, k / FRONTS)] : [lerp(e0, Math.PI, (k - FRONTS) / (1 - FRONTS)), coat.top + 0.01 * smooth(FRONTS, 1, k)];
    const prof = coat.low ? [-1, 0, 0.3, 0.75, 1, 1.07] : rim ? [-1, -0.4, 0, 0.18, 0.42, 0.68, 0.9, 1, 1.08] : [-1, -0.4, 0, 0.12, 0.45, 0.8, 1, 1.06], n = prof.length - 1, lean = shape.lean ?? 0.012, bend = shape.bend ?? [FRONTS - 0.1, FRONTS + 0.1];
    this.add(part, grid(nu, n, (u, v, o) => {
      // Seen from outside, u runs from the left button over the neck to the right one, so the strip's outer edge is down.
      const x = 1 - Math.abs(u * 2 - 1), m = x + 0.1 * Math.sin(x * Math.PI * 2), side = u < 0.5 ? 1 : -1, [a, y] = line(m), q = prof[Math.round(v * n)], neck = smooth(bend[0], bend[1], m), stand = shape.stand * neck, wide = shape.fall(m), f = Math.max(0, q), W = Math.max(0.08, coat.wide(y));
      const bulk = shape.thick * (rim ? smooth(-0.02, 0.07, m) : 1) * (q > 1 ? 0.25 : q < 0 ? 0 : rim ? 0.25 + 0.75 * Math.sqrt(Math.max(0, 1 - (f * 2 - 1) ** 2)) : 0.55 + 0.45 * Math.sin(Math.min(1, f) * Math.PI)) + (shape.tuft ?? 0) * Math.sin(u * 310 + v * 40) * (f > 0 && f <= 1 ? 1 : 0);
      if (q < 0) coat.at(side * a, y + stand * (1 + q) * 0.9 - 0.004, 0.002 + neck * 0.004 * (1 + q), o);
      else {
        const g = Math.min(1, f), up = stand * (1 - smooth(0, 0.75, g) * 0.9) * (q === 0 ? 1 : 1.02) - neck * wide * g * 0.82 + (1 - neck) * wide * g * 0.22;
        coat.at(side * (a + ((1 - neck) * wide * g) / W), y + up, 0.0035 + bulk + neck * lean * Math.sin(g * Math.PI * 0.75) + (side > 0 ? coat.lap(a, y) : -0.01 * smooth(0.22, 0.04, m)), o);
      }
    }), (c, _p, _u, v) => { const q = prof[Math.round(v * n)]; c.setRGB(q < 0 ? 0.6 : 0.3 * smooth(1, 1.05, q), 0.55 * bump(q, 0.05, 0.12) + 0.3 * bump(q, 0.97, 0.06), 0); }, coat.bind,
    { ...opt, fx: opt.fx ?? ((o, _p, u, v) => { o.x = u * 1.2; o.y = (1 - prof[Math.round(v * n)]) * 0.07 - 0.008; o.w = coat.cut.weave; }) });
  }

  /** Something worn under the coat and seen in its opening: a front only, from one height to another. */
  front(part: Part, from: number, to: number, lift: number, v: (k: number) => number, fx?: AddOptions["fx"], reach = 1.05, rows = 14): void {
    const { coat } = this, { s } = coat, nu = s(18, 7);
    this.add(part, grid(nu, s(rows, 5), (u, k, o) => {
      // The neckline is a V: v gives how far below its ends the middle hangs.
      const a = lerp(-reach, reach, u), y = lerp(from, to, k) - v(Math.abs(u * 2 - 1)) * (1 - k); coat.at(a, y, lift - 0.012 * smooth(0.97, 1, Math.abs(u * 2 - 1)), o);
    }), (c, p, _u, k) => c.setRGB(0.25 * smooth(0.3, 1, Math.abs(Math.atan2(p.x, p.z))) + 0.3 * smooth(0.06, 0, k), 0.3 * bump(k, 0.35, 0.2), 0), coat.bind, { mat: "cloth", fx });
  }

  /** A band round the body: a belt, a sash, or a border along the hem. line gives its height at each angle; an open one stops at the front edges. */
  band(part: Part, line: (a: number) => number, wide: number, lift: number, thick: number, paint: PaintFn, opt: AddOptions & { around?: number; rows?: number; open?: boolean; /** Ripples in the cloth, in metres, round it and across it. */ ripple?: (u: number, q: number) => number } = {}): void {
    const { coat } = this, { s } = coat, { around = 56, rows = 4, open = false, ripple = () => 0, ...rest } = opt, n = Math.max(2, s(rows, 2)), all = n + 2;
    this.add(part, grid(s(around, 18), all, (u, v, o) => {
      const e = open ? coat.edge(line(0)) - 0.01 : 0, a = lerp(e, Math.PI * 2 - e, u), j = Math.round(v * all), q = j === 0 ? 0 : j === all ? 1 : (j - 1) / n;
      coat.at(a, line(a) + (0.5 - q) * wide, lift + (j === 0 || j === all ? -0.006 : thick * (0.5 + 0.5 * Math.sqrt(Math.sin(clamp(q, 0.02, 0.98) * Math.PI))) + ripple(u, q)) + (open && u < 0.5 ? coat.lap(a, line(a)) : 0), o);
    }, !open), paint, coat.bind, { mat: "cloth", ...rest });
  }
  /** A border sewn down both front edges, from one height to another. */
  facing(part: Part, from: number, to: number, wide: number, lift: number, opt: AddOptions = {}): void {
    const { coat } = this, { s } = coat, { over, gap } = coat.cut, shown = coat.partY - Math.pow(over / (over + gap), 0.8) * (coat.partY - coat.hemY);
    for (const e of [1, -1]) this.add(part, grid(4, s(24, 8), (u, v, o) => {
      // The right front is covered by the left until the skirts part.
      const y = lerp(e > 0 || over < 0.01 ? from : shown, to, v), q = Math.round((e > 0 ? u : 1 - u) * 4), x = [0.001, 0.001, 0.5, 0.999, 1][q] * wide, a = coat.edge(y) + x / Math.max(0.08, coat.wide(y));
      coat.at(e * a, Math.max(y, coat.hemAt(a) + 0.002), (q === 0 || q === 4 ? -0.002 : coat.low ? lift + 0.003 : lift) + (e > 0 ? coat.lap(a, y) : 0), o);
    }), (c, p) => { const d = coat.fold(Math.atan2(p.x, p.z), p.y) / (coat.cut.folds || 1); c.setRGB(0.6 * smooth(0.05, -0.4, d), 0.25, 0.7 * smooth(0.1, 0, p.y - coat.hemY)); }, coat.bind, { mat: "cloth", ...opt, fx: opt.fx ?? ((o, p, u) => { o.x = p.y; o.y = (Math.abs(u - 0.5) - 0.38) * wide; o.w = coat.cut.weave; }) });
  }
  /** A short cape over the shoulders and the tops of the arms. to gives its lower edge at each angle; gap is half the opening in front, in radians. */
  cape(part: Part, to: (a: number) => number, lift: number, gap: number, opt: AddOptions = {}, edge?: { part: Part; wide: number; weave: number; opt?: AddOptions }): void {
    const { coat } = this, { b, s } = coat, at = (t: number) => lerp(b.forkY, b.neckY, t), T = b.torso, out = b.armX + 0.057 * b.girth + coat.cut.sleeve.ease, ts = [0.45, 0.6, 0.7, 0.78, 0.84, 0.88, 0.91, 0.945, 1];
    const w = track(ts, [out + 0.034, out + 0.03, out + 0.024, out + 0.012, out - 0.014, T.w(0.88) + 0.04, T.w(0.91) + 0.026, T.w(0.945) + 0.016, T.w(1) + 0.012]);
    const f = track(ts, [0.045, 0.036, 0.03, 0.027, 0.03, 0.031, 0.027, 0.018, 0.012].map((v, i) => T.f(ts[i]) + v)), k = track(ts, [0.05, 0.036, 0.028, 0.024, 0.022, 0.022, 0.02, 0.016, 0.012].map((v, i) => T.k(ts[i]) + v));
    const line = (a: number, y: number, up: number, o: Vector3) => {
      const t = trunk(b, y), c = Math.cos(a), sn = Math.sin(a), F = f(t) + up, K = k(t) + up, flow = 0.012 * smooth(0.82, 0.55, t) * (Math.sin(a * 6.5 + 0.8 * Math.sin(a * 2)) + 0.5 * Math.sin(a * 11 + 1)), p = 0.86;
      o.set(Math.sign(sn) * Math.pow(Math.abs(sn), p) * (w(t) + up + flow), y, Math.sign(c) * Math.pow(Math.abs(c), p) * ((F + K) / 2 + flow) + (F - K) / 2);
    };
    const bind: Bind = (p, _u, _v, set) => { const q = smooth(b.armX * 0.55, b.armX * 1.1, Math.abs(p.x)) * smooth(0.97, 0.85, trunk(b, p.y)), down = smooth(armTop(b) + 0.05, armTop(b) - 0.06, p.y); set(B.chest, 1 - q); set(p.x > 0 ? B.clavL : B.clavR, q * (1 - 0.18 * down)); set(p.x > 0 ? B.armL : B.armR, q * 0.18 * down); };
    // Rows crowd over the turn of the shoulder; below it they share what is left.
    const over = track([0, 0.18, 0.36, 0.5, 0.64], [b.neckY + 0.004, at(0.942), at(0.9), at(0.862), at(0.8)]), down = (q: number, end: number) => q < 0.64 && over(q) > end ? over(q) : lerp(Math.min(at(0.8), end + 0.02), end, clamp((q - 0.64) / 0.36));
    const lay = (into: Part, v0: number, above: number, rows: number, more: AddOptions) => this.add(into, grid(s(62, 24), rows + 2, (u, v, o) => {
      const a = lerp(gap, Math.PI * 2 - gap, u), j = Math.min(rows, Math.round(v * (rows + 2))), q = lerp(v0, 1, j / rows), y = down(q, to(a)), last = Math.round(v * (rows + 2)) - rows;
      line(a, y, lift + above - (last === 1 ? 0.004 : last === 2 ? 0.016 : 0) - (v0 > 0 && v === 0 ? above : 0), o); if (last === 2) o.y += 0.012;
    }), (c, p, _u, v) => { const t = trunk(b, p.y), a = Math.atan2(p.x, p.z); c.setRGB(0.45 * smooth(0.82, 0.55, t) * (0.5 - 0.5 * Math.sin(a * 6.5 + 0.8 * Math.sin(a * 2))) + 0.5 * smooth(0.95, 1, v), 0.45 * bump(t, 0.89, 0.05), 0); }, bind, { mat: "cloth", ...more });
    lay(part, 0, 0, s(15, 6), opt); if (!edge) return;
    this.add("lining", grid(s(40, 14), s(5, 3), (u, v, o) => { const a = lerp(Math.PI * 2 - gap, gap, u), y = lerp(at(0.86), to(a) + 0.004, v); line(a, y, lift - 0.007, o); }), dust(0.4), bind);
    lay(edge.part, edge.wide, 0.0025, 2, edge.opt ?? {});
    for (const e of [1, -1]) this.add(edge.part, grid(3, s(15, 6), (u, v, o) => { const q = e > 0 ? u : 1 - u, a = gap - 0.012 + 0.03 / w(trunk(b, down(v, to(gap)))) * q; line(e * a, down(v, to(gap)), lift + (q === 0 ? -0.008 : 0.0035), o); }), dust(0, 0.2), bind, { mat: "cloth", ...edge.opt, fx: (o, p, u) => { o.x = p.y; o.y = (u - 0.5) * 0.03 + 0.012; o.w = edge.weave; } });
  }
  /** A flat piece laid on the cloth, w by h metres, its edges turned under. cut narrows or shapes it. */
  patch(part: Part, a: number, y: number, w: number, h: number, lift: number, opt: AddOptions & { paint?: PaintFn; tilt?: number; cut?: (x: number, y: number) => [number, number]; nu?: number; nv?: number } = {}): void {
    const { coat } = this, { s } = coat, { paint = dust(0, 0.15), tilt = 0, cut, nu = 10, nv = 7, ...rest } = opt, W = Math.hypot(...(({ x, z }) => [x, z] as const)(coat.at(a, y, 0, this.v)));
    this.add(part, grid(s(nu, 5), s(nv, 4), (u, v, o) => {
      let x = (u - 0.5) * 2, q = (0.5 - v) * 2; const edge = Math.max(Math.abs(x), Math.abs(q)); if (cut) [x, q] = cut(x, q);
      const px = (x * w) / 2, py = (q * h) / 2; coat.at(a + (px * Math.cos(tilt) - py * Math.sin(tilt)) / W, y + px * Math.sin(tilt) + py * Math.cos(tilt), edge > 0.99 ? lift * 0.15 : lift, o);
    }), paint, coat.bind, { mat: "cloth", ...rest });
  }
  /** A domed button with a raised rim, its shank in the cloth. */
  button(part: Part, a: number, y: number, r: number, lift: number, opt: AddOptions = { mat: "brass" }): void {
    const rings: [number, number][] = [[0, 0.3], [0.55, 0.26], [0.74, 0.16], [0.88, 0.4], [1, 0.2], [0.96, -0.2]]; if (this.coat.low) rings.splice(1, 2); const n = rings.length - 1;
    this.add(part, grid(this.coat.s(12, 6), n, (u, v, o) => { const [k, z] = rings[Math.round(v * n)], t = -u * Math.PI * 2; o.set(Math.sin(t) * k * r, Math.cos(t) * k * r, z * r); }, true), (c, _p, _u, v) => c.setRGB(0.5 * bump(v, 0.4, 0.12), 0, 0), this.coat.bind, { ...opt, at: this.coat.frame(a, y, lift) });
  }
  /** A point on the cloth, for cords and chains. */
  on(a: number, y: number, lift: number): P3 { const { x, y: h, z } = this.coat.at(a, y, lift, this.v); return [x, h, z]; }
}
