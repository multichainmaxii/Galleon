/** Head and face, modelled in head space: origin at the middle of the head, looking along +Z. */
import { BufferGeometry, Color, Matrix4, Vector3 } from "three";
import { FACES, HAIR_COLORS, SKINS, type Look } from "@/lib/look";
import { dye, STUFF, type Folk } from "./dye";
import { B, brow3, FACE, MOUTH_Y, NOSE_Y, faceZ, headDepth, headWidth, headY, relief, restPose, type Body, type Face } from "./rig";
import { blob, clamp, grid, lerp, lit, lock, mat, mix, ring, smooth, type AddOptions, type Bind, type Kit, type P3, type Paint, type PaintFn } from "./sculpt";

type FaceName = (typeof FACES)[number];
const SKIN: AddOptions = { mat: "skin" };
const goblin = (look: Look & Folk) => look.folk === "goblin";
export const skinOf = (look: Look) => (goblin(look) ? dye("#9a9468", "skin") : dye(SKINS[look.skin], "skin"));
/** A goblin has the same bones as anybody, a much longer nose and very little patience in the brow. */
export const faceOf = (look: Look): Face => { const f = FACE[FACES[look.face]]; return goblin(look) ? { ...f, eye: f.eye * 0.9, nose: [0.066, 0.95, -0.5], color: "#c99a2f", brow: { ...f.brow, thick: f.brow.thick * 1.5, tilt: [-0.3, -0.24] } } : f; };
export const flushOf = (look: Look, skin = skinOf(look)) => mix(skin, look.skin === 5 ? "#8f6a52" : "#8c3426", look.skin > 2 && look.skin !== 5 ? 0.13 : 0.16);

function mouth(k: Kit, b: Body, f: Face, face: FaceName, skin: Color) {
  const { matte, s } = k, H = b.head, my = -H.h * MOUTH_Y, U = (H.w / 0.2) * 1.2, lip = mix(skin, "#6e2320", 0.8), wet = mix(skin, "#521816", 0.82);
  const at = mat([0, -my, -faceZ(b, f, 0, my)]), z = (x: number, y: number) => faceZ(b, f, x, y);
  /** Lips are two soft ropes between the corners; gap opens the lower one. */
  const lips = (w: number, up: (x: number) => number, gap: number, full: number, cx = 0) => {
    const row = (y: (x: number) => number, r: (x: number) => number, sink: number, c: Color, flat: number) => {
      const pts: P3[] = []; for (let i = -4; i <= 4; i++) { const x = i / 4, X = cx + x * w * U, Y = my + y(x) * U; pts.push([X, Y, z(X, Y) - sink * U]); }
      matte.add(lock(pts, (t) => r(t * 2 - 1) * U, { sides: s(9, 6), steps: s(18, 10), flat, face: [0, 0.25, 1] }), (out, _p, u) => out.copy(c).lerp(skin, 0.75 * smooth(0.12, 0.42, Math.abs(u - 0.5) < 0.25 ? 0 : 0.5 - Math.abs(Math.abs(u - 0.5) - 0.25) * 2) * 0.5), B.mouth, { at, ...SKIN });
    };
    const open = (x: number) => gap * Math.pow(Math.max(0, 1 - x * x), 0.6);
    row((x) => up(x) + 0.0055 - 0.0022 * Math.exp(-((x / 0.16) ** 2)) - 0.004 * x * x, (x) => lerp(0.0082, 0.003, x * x) * (0.7 + 0.3 * full), 0.0012, wet, 0.8);
    row((x) => up(x) - open(x) - 0.0058 + 0.0045 * x * x, (x) => lerp(0.0102, 0.003, x * x) * full, 0.0014, lip, 0.85);
    if (!gap) { // the line where they meet, drawn once and cleanly, with a small tuck at each corner
      const pts: P3[] = []; for (let i = -5; i <= 5; i++) { const x = (i / 5) * 1.07, X = cx + x * w * U, Y = my + (up(x) - 0.0006) * U; pts.push([X, Y, z(X, Y) + 0.0042 * U * (1 - 0.75 * x * x)]); }
      matte.add(lock(pts, (t) => (0.0021 - 0.0009 * Math.abs(t * 2 - 1)) * U, { sides: 5, steps: s(18, 10), flat: 0.7, face: [0, 0, 1] }), mix(skin, "#2a0f0c", 0.72), B.mouth, { at, ...SKIN });
    }
    if (gap > 0) {
      const sheet = (wide: number, top: (x: number) => number, low: (x: number) => number, lift: number, nu: number, nv: number) => grid(nu, nv, (u, v, o) => { const x = Math.sin((u - 0.5) * Math.PI) * wide, X = cx + x * w * U, Y = my + lerp(top(x), low(x), v) * U; o.set(X, Y, z(X, Y) + lift * U); });
      matte.add(sheet(0.97, (x) => up(x) + 0.004, (x) => up(x) - open(x) - 0.004, 0.0004, s(18, 10), 4), "#1c0807", B.mouth, { at, mat: "glaze" });
      matte.add(sheet(0.6, (x) => up(x) - open(x) * (0.62 + 0.25 * x * x), (x) => up(x) - open(x) - 0.004, 0.0009, 10, 4), "#5d2522", B.mouth, { at, mat: "glaze" });
      if (face !== "gobsmacked") matte.add(sheet(0.86, (x) => up(x) + 0.003, (x) => up(x) - open(x) * 0.44, 0.0014, s(34, 18), 4), (c, _p, u) => c.set("#d8cdb6").multiplyScalar((0.62 + 0.38 * Math.pow(Math.abs(Math.sin(u * Math.PI * 8)), 0.35)) * (1 - 0.45 * Math.pow(Math.abs(u * 2 - 1), 2.5))), B.mouth, { at, mat: "glaze", fx: lit(0.05) });
    }
  };
  if (face === "beaming") lips(0.052, (x) => 0.019 * x * x - 0.004, 0.021, 0.95);
  else if (face === "gobsmacked") lips(0.026, (x) => 0.011 * (1 - x * x), 0.034, 0.95);
  else if (face === "sly") lips(0.046, (x) => 0.007 * x + 0.007 * Math.max(0, x) ** 2, 0, 0.85, 0.006);
  else if (face === "dreamy") lips(0.035, (x) => 0.0085 * x * x, 0, 1.15);
  else if (face === "bearded") lips(0.042, (x) => 0.005 * x * x, 0.008, 0.95);
  else lips(0.044, (x) => 0.013 * x * x, 0, 1);
}

/** The opening between the lids, in eye units: where the rim lies at angle a. */
function almond(f: Face, a: number, out: Vector3) {
  const W = 0.93, c = Math.cos(a), n = Math.sin(a), top = clamp(Math.sin(-f.lid) + 0.13, 0.3, 0.86);
  return out.set(c * W, n > 0 ? top * Math.pow(n, 0.85) : -f.lower * Math.pow(-n, 0.8) - 0.02 * n, 0);
}
/** Skin round the eye: from the wet edge of the lids, over the crease, out into the face. */
function socket(k: Kit, b: Body, f: Face, e: 1 | -1, at: Matrix4, skin: Color, shade: Color, face: PaintFn) {
  const { matte, s } = k, inv = at.clone().invert(), p = new Vector3(), q = new Vector3(), R = 1.09, lash = new Color("#17100d"), rim = mix(skin, "#7a322a", 0.45);
  const g = grid(s(36, 20), s(9, 6), (u, v, o) => {
    // Mirrored so the inner corner is always the narrow, lower one.
    const a = u * Math.PI * 2, up = Math.max(0, Math.sin(a)), t = v * v * 0.35 + v * 0.65;
    almond(f, a, p); if (p.x * e < 0) p.y -= 0.07 * (1 - Math.abs(p.y));
    const grow = lerp(1, 1.95, t), x = p.x * grow, y = p.y * lerp(1, 1.9, t) + (p.y > 0 ? 0.3 : -0.28) * t, r2 = x * x + y * y;
    const ball = Math.sqrt(Math.max(0.03, R * R - r2)) - 0.03 * smooth(0.12, 0, v);
    o.set(x, y, ball).applyMatrix4(at);
    const face = faceZ(b, f, o.x, o.y);
    const crease = -0.0035 * up * Math.exp(-(((t - 0.36) / 0.09) ** 2)) + 0.0022 * up * Math.exp(-(((t - 0.6) / 0.16) ** 2)) + 0.0016 * (1 - up) * Math.exp(-(((t - 0.3) / 0.14) ** 2));
    o.z = lerp(o.z, face, smooth(0.08, 0.92, t)) + crease * (b.head.w / 0.2) + 0.0006 * smooth(1, 0.8, v) - 0.0003;
  }, true);
  // Beyond the crease the light must fall on it exactly as it does on the face.
  const P = g.attributes.position, N = g.attributes.normal, V = g.attributes.uv;
  for (let i = 0; i < P.count; i++) { const w = smooth(0.5, 0.92, V.getY(i)); if (!w) continue; const x = P.getX(i), y = P.getY(i), d = 0.004; q.set(-(faceZ(b, f, x + d, y) - faceZ(b, f, x - d, y)) / (2 * d), -(faceZ(b, f, x, y + d) - faceZ(b, f, x, y - d)) / (2 * d), 1).normalize(); p.fromBufferAttribute(N, i).lerp(q, w).normalize(); N.setXYZ(i, p.x, p.y, p.z); }
  matte.add(g, (c, pt, u, v) => {
    q.copy(pt).applyMatrix4(inv); const up = Math.max(0, Math.sin(u * Math.PI * 2));
    face(c, pt, u, v); c.lerp(shade, 0.4 * smooth(0.9, 0.15, v) + 0.35 * up * Math.exp(-(((v - 0.42) / 0.12) ** 2))).lerp(rim, 0.65 * smooth(0.2, 0.02, v)).lerp(lash, up * 0.75 * smooth(0.13, 0.0, v));
  }, B.head, SKIN);
}

export function buildHead(k: Kit, b: Body, look: Look): void {
  const { matte, s } = k, H = b.head, U = H.w / 0.2, skin = skinOf(look), face = FACES[look.face], f = faceOf(look), rest = restPose(b, f);
  const flush = flushOf(look, skin), shade = mix(skin, look.skin === 5 ? "#2c3326" : "#3a1a14", 0.42), hair = dye(HAIR_COLORS[look.hairColor], "hair");
  const bald = look.hair === 0, fuzz = mix(skin, hair, 0.3), stubble = face === "bearded" || face === "sly" ? mix(skin, hair, face === "sly" ? 0.16 : 0.4) : null;
  const skinPaint: PaintFn = (c, p) => {
    const X = Math.abs(p.x) / H.w, Y = p.y / H.h, g = (at: number, w: number, v: number) => Math.exp(-(((v - at) / w) ** 2));
    c.copy(skin);
    if (p.z > 0) {
      c.lerp(flush, 0.7 * g(0.55, 0.24, X) * g(-0.2, 0.16, Y) + 0.6 * g(0, 0.16, X) * g(NOSE_Y - 0.02, 0.09, Y) + 0.25 * g(0, 0.3, X) * g(-0.88, 0.1, Y));
      c.lerp(shade, clamp(0.24 * g(f.gap, 0.22, X) * g(f.y, 0.15, Y) + 0.16 * g(0, 0.13, X) * g(-0.41, 0.03, Y) + 0.05 * g(0.44, 0.05, X) * g(-0.46, 0.12, Y) + 0.12 * g(0, 0.22, X) * g(-0.71, 0.04, Y)));
      if (stubble) c.lerp(stubble, smooth(-0.3, -0.5, Y) * smooth(1.05, 0.7, X * 0.8) * 0.8);
    }
    // Nobody is one colour: veins, sun and old weather, all very faint.
    c.multiplyScalar(1 + 0.022 * Math.sin(p.x * 61 + Math.sin(p.y * 47) * 2) * Math.sin(p.y * 53 + p.z * 31) - 0.02 * Math.sin(p.x * 23 + 1) * Math.sin(p.y * 19 + 2));
    if (bald) c.lerp(fuzz, smooth(0.42, 0.62, Y + (p.z < 0 ? 0.5 : 0)) * 0.75);
    c.lerp(shade, 0.7 * smooth(-0.72, -1, Y) + (p.z < 0 ? 0.3 * smooth(-0.2, -0.7, Y) : 0));
  };
  // More of the clay goes to the face than to the back of the skull.
  const skew = -0.16 * Math.sin(1.2 * Math.PI), row = (v: number) => Math.PI * v - 0.16 * Math.sin((v - 0.6) * Math.PI * 2) + skew;
  matte.add(grid(s(78, 40), s(56, 30), (u, v, o) => {
    const a = u * Math.PI * 2 - 0.62 * Math.sin(u * Math.PI * 2), yn = clamp(Math.cos(row(v)), -0.9999, 0.9999), l = headWidth(b, yn), c = Math.cos(a), x = Math.sin(a) * l * H.w, y = yn * H.h;
    o.set(x, y, (c > 0 ? brow3(Math.sin(a)) : c) * l * headDepth(b, yn, c > 0) + (c > 0 ? relief(b, f, x, y) * smooth(0.05, 0.4, c) : 0));
  }, true), skinPaint, B.head, SKIN);
  // Neck, running down inside the collar.
  const hy = headY(b), top = -H.h * 0.72, low = b.neckY - 0.09 - hy, nr = Math.min(b.radii[0] * 0.94, H.w * 0.6);
  matte.add(grid(s(18, 10), 5, (u, v, o) => { const a = u * Math.PI * 2, r = nr * (1 + 0.22 * smooth(0.55, 1, v) + 0.05 * Math.cos(a * 2)); o.set(Math.sin(a) * r, lerp(top, low, v) + hy, Math.cos(a) * r * 0.95 - 0.012); }, true),
    (c, p) => c.copy(skin).lerp(shade, 0.35 + 0.5 * smooth(b.neckY + 0.06, b.neckY - 0.03, p.y)), (_p, _u, v, set) => { const t = smooth(0.1, 0.8, v); set(B.head, 1 - t); set(B.chest, t); }, SKIN);
  // Ears: a folded rim round a shaded bowl.
  for (const e of [1, -1]) {
    const at = mat([e * H.w * 0.985, H.h * (e > 0 ? -0.02 : -0.045), -0.012 * U], [0.08, e * 0.95, e * -0.14], U), put = (g: BufferGeometry, c: Paint) => matte.add(g, c, B.head, { at, ...SKIN });
    put(blob(0.0265, 0.043, 0.0085, s(14, 8), s(9, 6), (p) => { p.x *= 1 + 0.18 * p.y; if (p.y < -0.45) p.x *= 0.82; }), (c, p) => c.copy(skin).lerp(shade, 0.75 * Math.exp(-((p.x / 0.013) ** 2) - (((p.y - 0.004) / 0.02) ** 2))));
    put(lock([[-e * 0.013, 0.006, 0.006], [-e * 0.012, 0.031, 0.007], [e * 0.008, 0.043, 0.006], [e * 0.026, 0.027, 0.005], [e * 0.026, -0.002, 0.005], [e * 0.013, -0.028, 0.006], [-e * 0.002, -0.036, 0.006]], (t) => 0.0062 - 0.002 * Math.abs(t - 0.4), { sides: s(7, 5), steps: s(18, 10) }), (c, _p, _u, v) => c.copy(skin).lerp(flush, 0.7 - 0.4 * v));
    put(lock([[-e * 0.004, 0.016, 0.0075], [e * 0.01, 0.01, 0.0085], [e * 0.008, -0.012, 0.0085], [-e * 0.007, -0.02, 0.009]], () => 0.0042, { sides: 6, steps: s(9, 6) }), mix(skin, flush, 0.3));
  }
  if (goblin(look)) for (const e of [1, -1]) // ears like folded leaves, notched by a long career
    matte.add(lock([[e * H.w * 0.86, -0.012, -0.004], [e * H.w * 1.22, 0.012, -0.018], [e * H.w * 1.72, 0.052, -0.042], [e * H.w * 2.12, 0.104, -0.07]], (t) => 0.036 * (1 - t) ** 0.75 * (0.75 + 0.6 * t) + 0.002, { sides: s(12, 8), steps: s(18, 10), flat: 0.3, face: [0, 0.1, 1], groove: [1, 0.35] }), (c, _p, _u, v) => c.copy(skin).lerp(flush, 0.25 + 0.5 * v), B.head, SKIN);
  // Nostrils.
  const wide = f.nose[1], ny = H.h * (NOSE_Y + f.nose[2] * 0.12 - 0.068);
  for (const e of [1, -1]) { const x = e * 0.082 * wide * H.w; matte.add(blob(0.0058 * U * wide, 0.0032 * U, 0.005 * U, 8, 6), mix(shade, "#120605", 0.72), B.head, { at: mat([x, ny + 0.001, faceZ(b, f, x, ny) - 0.0022], [0.5, 0, e * 0.35]), ...SKIN }); }
  // Eyes.
  for (const e of [1, -1] as const) {
    const [eyeN, iris, lid, brow] = e > 0 ? (["eyeL", B.irisL, B.lidL, B.browL] as const) : (["eyeR", B.irisR, B.lidR, B.browR] as const), j = rest[eyeN], at = mat(j.p, j.r, j.s);
    const tag = -(Math.round(f.iris * f.pupil * 100) + f.iris / 2);
    matte.add(blob(1, 1, 1, s(20, 12), s(14, 9)), dye(f.color, "eye"), iris, { mat: "glaze", fx: (o, p) => { o.set(p.x, p.y, p.z, tag); } });
    // Tear duct and the bright line of wet along the lower lid.
    const duct = new Vector3(); almond(f, e > 0 ? Math.PI : 0, duct);
    matte.add(blob(0.1, 0.075, 0.06, 7, 5), "#7c3f36", e > 0 ? B.eyeL : B.eyeR, { at: mat([duct.x * 0.93, duct.y - 0.07, 0.52]), mat: "glaze" });
    socket(k, b, f, e, at, skin, shade, skinPaint);
    const lidSkin = mix(skin, shade, 0.34);
    matte.add(grid(s(20, 12), s(7, 5), (u, v, o) => { const a = u * Math.PI * 2, t = v * Math.PI * 0.5; o.set(Math.sin(a) * Math.sin(t), Math.cos(t), Math.cos(a) * Math.sin(t)).multiplyScalar(1.055); }, true), (c, _p, _u, v) => c.copy(lidSkin).lerp(shade, 0.4 * smooth(0.7, 1, v)), lid, SKIN);
    matte.add(ring(1.045, 0.034, s(24, 14), 5), "#1a100d", lid, SKIN);
    // Lashes: short, fine, swept outward.
    const n = face === "dreamy" || face === "gobsmacked" ? s(9, 5) : s(6, 3), long = face === "dreamy" ? 0.36 : face === "gobsmacked" ? 0.3 : 0.17;
    for (let i = 0; i < n; i++) { const a = e * lerp(-0.45, 1.05, i / (n - 1)), l = long * (0.6 + 0.4 * (i / (n - 1))), x = Math.sin(a), z = Math.cos(a), sw = e * 0.5 * l * (0.2 + i / n); matte.add(lock([[x * 1.05, 0, z * 1.05], [x * (1.05 + l * 0.6) + sw * 0.4, l * 0.16, z * (1.05 + l * 0.7)], [x * (1.05 + l * 0.9) + sw, l * 0.62, z * (1.05 + l * 0.85)]], (t) => 0.024 * (1 - t * 0.85), { sides: 4, steps: 4 }), "#140d0b", lid); }
    // Brow: one soft brush, combed outward, with a few hairs that will not lie down.
    const L = f.brow.long * U * 1.05, th = f.brow.thick * U * 0.74, browC = mix(mix(hair, skin, 0.16), "#17100c", 0.2), arc = (x: number, up = 0): P3 => [e * x * L, 0.24 * (1 - (x - 0.3) ** 2) * L - 0.12 * L + up, -0.22 * L * x * x + 0.0012];
    matte.add(lock([arc(-1), arc(-0.6), arc(-0.1), arc(0.4), arc(1)], (t) => th * (0.55 + 0.62 * Math.sin(Math.PI * Math.pow(clamp(t * 0.9 + 0.06), 0.75))) * (1 - 0.6 * t * t), { sides: s(10, 6), steps: s(14, 8), flat: 0.34, face: [0, 0.15, 1], groove: [5, 0.12] }), browC, brow, { mat: "fur", strands: 10 });
    for (let i = 0; i < s(9, 4); i++) { const x = -0.98 + i * 0.2, t = (x + 1) / 2, up = th * lerp(1.15, 0.35, t); matte.add(lock([arc(x, -th * 0.35), arc(x + 0.13, up * 0.4), arc(x + 0.32, up * 0.75)], (q) => th * 0.26 * (1 - 0.85 * q), { sides: 4, steps: 4, flat: 0.6 }), browC, brow, { mat: "fur", strands: 3 }); }
  }
  mouth(k, b, f, face, skin);
  if (face === "dreamy" || face === "sly") for (const [x, y, r] of [[0.52, -0.1, 1], [0.62, -0.17, 0.8], [0.43, -0.19, 0.9], [0.7, -0.08, 0.75], [0.34, -0.12, 0.7]]) for (const e of [1, -1]) { const X = (e * x + 0.02 * r) * H.w, Y = (y + 0.02 * e) * H.h; matte.add(blob(0.0023 * U * r, 0.0021 * U * r, 0.0006, 6, 4), mix(skin, "#4f2415", 0.45), B.head, { at: mat([X, Y, faceZ(b, f, X, Y)], [0, X / H.w, 0]), ...SKIN }); }
  if (face === "spectacled") spectacles(k, b);
  if (face === "bearded") beard(k, b, f, hair);
}

function spectacles({ matte, s }: Kit, b: Body) {
  const f = FACE.spectacled, U = b.head.w / 0.2, y = b.head.h * f.y - 0.004, metal: AddOptions = { mat: "brass" }, wire = STUFF.brass;
  const place = (e: number) => { const x = e * b.head.w * f.gap; return { x, z: faceZ(b, f, x, y) + 0.034 * U }; };
  for (const e of [1, -1]) {
    const { x, z } = place(e), r = (e > 0 ? 0.0655 : 0.0615) * U, at = mat([x, y, z], [Math.PI / 2 - 0.05, 0, -e * 0.2]);
    matte.add(ring(r, 0.0032 * U, s(34, 27), 6), wire, B.head, { at, ...metal });
    matte.add(ring(r * 0.965, 0.0016 * U, s(30, 27), 4), "#2b2118", B.head, { at, ...metal });
    // Hinge, arm, and its hook over the ear.
    matte.add(blob(0.005 * U, 0.004 * U, 0.004 * U, 6, 4), wire, B.head, { at: mat([x + e * r, y + 0.01 * U, z - 0.013 * U]), ...metal });
    matte.add(lock([[x + e * r * 0.99, y + 0.01 * U, z - 0.013 * U], [e * b.head.w * 1.0, y + 0.012 * U, z - 0.075 * U], [e * b.head.w * 1.05, y + 0.014 * U, -0.004], [e * b.head.w * 1.04, y - 0.02 * U, -0.026 * U]], () => 0.0026 * U, { sides: 5, steps: s(9, 6) }), wire, B.head, metal);
  }
  const l = place(1), r = place(-1);
  matte.add(lock([[r.x + 0.06 * U, y + 0.004, r.z + 0.013 * U], [0, y + 0.017 * U, l.z + 0.022 * U], [l.x - 0.064 * U, y + 0.004, l.z + 0.013 * U]], () => 0.0033 * U, { sides: 6, steps: s(9, 6) }), wire, B.head, metal);
}

/** Body-space placement of the head, for weight-painted pieces. Set by the builder before each head. */
export const HEAD = { at: new Matrix4() };

function beard({ matte, s }: Kit, b: Body, f: Face, hair: Color) {
  const H = b.head, U = H.w / 0.2, deep = mix(hair, "#120d0a", 0.45), tip = mix(hair, "#b3a58c", 0.28);
  const bind: Bind = (_p, _u, v, set) => { const w = 0.65 * smooth(0.25, 1, v); set(B.head, 1 - w); set(B.hair, w); };
  const add = (pts: P3[], r: (t: number) => number, dark: number) => matte.add(lock(pts, r, { sides: s(8, 5), steps: s(10, 6), flat: 0.6, groove: [3, 0.13] }), (c, _p, _u, v) => c.copy(deep).lerp(hair, clamp(smooth(0, 0.4, v) - dark)).lerp(tip, 0.6 * smooth(0.55, 1, v)), bind, { at: HEAD.at, mat: "fur", strands: 9 });
  const line = (q: number) => H.h * lerp(-0.62, 0.02, Math.pow(Math.abs(q), 2.6));
  // Under-layer to over-layer, longest at the chin, each clump leaning its own way.
  for (let row = 0; row < 3; row++) {
    const n = s(17 - row * 2, 9 - row);
    for (let i = 0; i < n; i++) {
      const q = lerp(-1, 1, (i + 0.5 * (row % 2)) / (n - 0.5)), wob = Math.sin(i * 12.9 + row * 4.1), a = q * 1.42, y = line(q) - H.h * 0.16 * (1 - row * 0.55) * (1 - q * q), yn = clamp(y / H.h, -0.9, 0.9), l = headWidth(b, yn);
      const x = Math.sin(a) * l * H.w, z = Math.max(Math.cos(a) * l * H.d, Math.abs(x) < H.w * 0.8 ? faceZ(b, f, x, y) : 0) - 0.006, len = U * lerp(0.05, 0.17, Math.pow(1 - Math.abs(q), 0.8)) * (1 + 0.16 * wob) * (1 - row * 0.12), out = 0.024 * U * (1 - row * 0.12), side = wob * 0.012 * U;
      add([[x, y + 0.01, z], [x * 1.02 + side * 0.4, y - len * 0.28, z + out], [x * 0.82 + side, y - len * 0.68, z + out * 0.9], [x * 0.6 - side * 0.8, y - len, z + out * 0.35]], (t) => 0.0235 * U * (0.72 + 0.5 * t * (1 - t) * 2) * (1 - 0.82 * t * t), 0.35 - row * 0.17);
    }
  }
  const my = -H.h * MOUTH_Y;
  for (const e of [1, -1]) for (let i = 0; i < 5; i++) {
    const y0 = my + (0.03 - i * 0.0035) * U, x = (q: number) => e * q * U, z = (q: number, y: number) => faceZ(b, f, x(q), y) + 0.006 * U, r = 0.0105 - i * 0.0008, drop = (0.008 + i * 0.008) * U;
    add([[x(0.003 + i * 0.004), y0, z(0.003, y0)], [x(0.024 + i * 0.003), y0 - 0.004 * U, z(0.024, y0) + 0.007 * U], [x(0.05 + i * 0.002), y0 - 0.006 * U - drop, z(0.05, y0 - drop) + 0.007 * U], [x(0.076 - i * 0.005), y0 + (0.004 * U - drop * 1.7), z(0.07, y0 - drop) + 0.009 * U]], (t) => r * U * (1 - 0.75 * t * t), 0.1);
  }
}
