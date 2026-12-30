/** Head, face and hair. Everything is modelled in head space: origin at the middle of the head, looking along +Z. */
import { BufferGeometry, Color, Euler, Matrix4, Vector3 } from "three";
import { FACES, HAIRS, HAIR_COLORS, SKINS, type Look } from "@/lib/look";
import { B, FACE, HAT, faceZ, hatRadius, headWidth, type Body } from "./rig";
import { blob, bump, clamp, grid, hot, lerp, lock, mat, mix, ring, smooth, type Bind, type Kit, type P3, type Paint } from "./sculpt";

type FaceName = (typeof FACES)[number];
/** Painted sheet lying on the face between two curves. */
function patch(b: Body, cx: number, cy: number, w: number, top: (x: number) => number, bottom: (x: number) => number, lift: number, nu = 14, nv = 5) {
  return grid(nu, nv, (u, v, o) => {
    const k = Math.sin((u - 0.5) * Math.PI), x = cx + k * w, y = cy + lerp(top(k), bottom(k), v);
    o.set(x, y, faceZ(b, x, y) + lift);
  });
}
/** Mouth pieces hang from the mouth bone so they can stretch about its middle. */
const inMouth = (b: Body) => mat([0, b.head.h * 0.46, -faceZ(b, 0, -b.head.h * 0.46)]);

function mouth(k: Kit, b: Body, face: FaceName, skin: Color) {
  const { matte, gloss, s } = k, at = inMouth(b), my = -b.head.h * 0.46, line = mix(skin, "#6b1f3a", 0.62), dark = "#4a1030";
  const put = (g: BufferGeometry, c: Paint) => matte.add(g, c, B.mouth, { at });
  const open = (cx: number, cy: number, w: number, top: (x: number) => number, bottom: (x: number) => number, teeth: number) => {
    put(patch(b, cx, cy, w * 1.1, (x) => top(x) + 0.012, (x) => bottom(x) - 0.014, 0.003, s(16), s(5)), line);
    put(patch(b, cx, cy, w, top, bottom, 0.008, s(16), s(5)), dark);
    put(patch(b, cx, cy, w * 0.62, (x) => lerp(top(x), bottom(x), 0.62 + 0.3 * x * x), (x) => bottom(x) + 0.006, 0.013, s(10), 3), "#ff6f86");
    if (teeth) gloss.add(patch(b, cx, cy, w * 0.86, (x) => top(x) - 0.001, (x) => lerp(top(x), bottom(x), teeth), 0.017, s(12), 3), "#fff8e6", B.mouth, { at });
  };
  const smile = (pts: [number, number][], r: number) =>
    put(lock(pts.map(([x, y]): P3 => [x, my + y, faceZ(b, x, my + y) + 0.002]), () => r, { sides: s(7, 5), steps: s(12, 7) }), line);
  if (face === "beaming") open(0, my + 0.03, 0.15, (x) => 0.035 * x * x, (x) => 0.035 * x * x - 0.125 * Math.pow(Math.max(0, 1 - x * x), 0.55), 0.34);
  else if (face === "gobsmacked") open(0, my - 0.01, 0.062, (x) => 0.07 * Math.sqrt(Math.max(0, 1 - x * x)), (x) => -0.082 * Math.sqrt(Math.max(0, 1 - x * x)), 0);
  else if (face === "sly") {
    smile([[-0.075, -0.012], [-0.02, -0.022], [0.06, -0.002], [0.118, 0.042], [0.128, 0.058]], 0.0115);
    gloss.add(patch(b, 0.075, my - 0.002, 0.017, () => 0.004, (x) => -0.034 * (1 - Math.abs(x)) - 0.002, 0.011, 6, 3), "#fff8e6", B.mouth, { at });
  } else if (face === "dreamy") smile([[-0.058, 0.014], [-0.03, -0.012], [0, -0.019], [0.03, -0.012], [0.058, 0.014]], 0.0115);
  else if (face === "bearded") open(0, my + 0.018, 0.075, (x) => 0.012 * x * x, (x) => 0.012 * x * x - 0.06 * Math.pow(Math.max(0, 1 - x * x), 0.5), 0.36);
  else {
    smile([[-0.105, 0.03], [-0.06, -0.008], [0, -0.022], [0.06, -0.008], [0.105, 0.03]], 0.0125);
    for (const x of [-0.021, 0.021]) gloss.add(blob(0.0205, 0.028, 0.013, 8, 6), "#fff8e6", B.mouth, { at: at.clone().multiply(mat([x, my - 0.036, faceZ(b, x, my - 0.036) + 0.004])) });
  }
}

export function buildHead(k: Kit, b: Body, look: Look): void {
  const { matte, gloss, s } = k, H = b.head, skin = new Color(SKINS[look.skin]), face = FACES[look.face], f = FACE[face];
  const green = look.skin === 5, flush = mix(skin, green ? "#ff9d8f" : "#ff5a62", look.skin > 2 && !green ? 0.42 : 0.5), shade = mix(skin, "#7a2f5a", 0.24), hair = new Color(HAIR_COLORS[look.hairColor]);
  const cheekX = H.w * 0.6, cheekY = -H.h * 0.24;
  const skinPaint: Paint = (c, p) => {
    c.copy(skin);
    if (p.z > 0) c.lerp(flush, 0.85 * Math.exp(-(((Math.abs(p.x) - cheekX) / 0.085) ** 2) - ((p.y - cheekY) / 0.062) ** 2));
    c.lerp(shade, 0.7 * smooth(-0.55, -1, p.y / H.h));
  };
  matte.add(grid(s(36), s(26), (u, v, o) => {
    const a = u * Math.PI * 2, yn = Math.cos(v * Math.PI), l = headWidth(b, clamp(yn, -0.9999, 0.9999));
    o.set(Math.sin(a) * l * H.w, yn * H.h, Math.cos(a) * l * H.d);
  }, true), skinPaint, B.head);
  // Ears, one a touch higher than the other.
  for (const e of [1, -1]) {
    const at = mat([e * H.w * 1.03, H.h * (e > 0 ? 0.0 : -0.05), -0.01], [0, e * 0.5, e * -0.18]);
    matte.add(blob(0.052, 0.088, 0.036, s(10), s(8)), skin, B.head, { at });
    matte.add(blob(0.03, 0.055, 0.018, s(8), s(6)), mix(skin, flush, 0.8), B.head, { at: at.clone().multiply(mat([0, -0.004, 0.026])) });
  }
  // Nose: every face has its own.
  const nose: Record<FaceName, [number, number, number, number]> = { beaming: [0.052, 0.045, 0.05, 0], sly: [0.043, 0.062, 0.085, -0.35], dreamy: [0.036, 0.032, 0.036, 0.2], gobsmacked: [0.047, 0.052, 0.055, 0.1], bearded: [0.078, 0.066, 0.075, 0], spectacled: [0.055, 0.075, 0.072, 0.12] };
  const [nx, ny, nz, nr] = nose[face], noseY = -H.h * 0.13;
  matte.add(blob(nx, ny, nz, s(14), s(10), (p) => { p.x *= 1 - 0.28 * smooth(-0.2, 1, p.y); }), (c, p) => c.copy(skin).lerp(flush, 0.35 + 0.5 * smooth(-0.01, nz, p.z)), B.head, { at: mat([0, noseY, faceZ(b, 0, noseY) + nz * 0.4], [nr, 0, 0]) });
  // Eyes.
  for (const e of [1, -1]) {
    const eye = e > 0 ? B.eyeL : B.eyeR, iris = e > 0 ? B.irisL : B.irisR, lid = e > 0 ? B.lidL : B.lidR;
    gloss.add(blob(1, 1, 1, s(18), s(12)), (c, p) => c.set("#fffaf2").lerp(new Color("#b9a6dd"), 0.5 * smooth(0.35, 1, p.y)), eye);
    const disc = (r: number, spread: number, x: number, y: number, paint: Paint, n = 18) =>
      gloss.add(grid(s(n, 8), 2, (u, v, o) => { const a = u * Math.PI * 2, t = (1 - v) * spread; o.set(0, 0, 0); o.set(Math.sin(t) * Math.sin(a), Math.sin(t) * Math.cos(a), Math.cos(t)).applyEuler(new Euler(-y, x, 0)).multiplyScalar(r); }, true), paint, iris);
    const ic = new Color(f.color);
    disc(1.02, f.iris, 0, 0, mix(ic, "#1a0b30", 0.72));
    disc(1.034, f.iris * 0.86, 0, 0, (c, p) => c.copy(ic).multiplyScalar(lerp(1.75, 0.6, smooth(-0.5, 0.45, p.y))));
    disc(1.05, f.pupil, 0, 0, "#150822", 14);
    disc(1.075, 0.19, -0.27, 0.32, hot("#ffffff", 3.2), 10);
    disc(1.075, 0.09, 0.25, -0.3, hot("#ffe9c8", 2.2), 8);
    if (face === "dreamy") disc(1.075, 0.075, 0.3, 0.2, hot("#ffffff", 2.6), 8);
    const lidSkin = mix(skin, flush, 0.2);
    const half = (dir: number) => grid(s(18), s(6), (u, v, o) => { const a = u * Math.PI * 2, t = v * Math.PI * 0.5; o.set(Math.sin(a) * Math.sin(t), Math.cos(t), Math.cos(a) * Math.sin(t)).multiplyScalar(dir > 0 ? 1.1 : 1.055); if (dir < 0) { o.y = -o.y; o.x = -o.x; } }, true);
    matte.add(half(1), lidSkin, lid);
    matte.add(ring(1.1, 0.062, s(20), 5), "#3a1636", lid);
    if (f.lower > -0.2) matte.add(half(-1), mix(skin, flush, 0.14), eye, { at: mat([0, 0, 0], [0.78 - f.lower, 0, 0]) });
    // Two flicked lashes at the outer corner for the wide-eyed faces.
    if (face === "dreamy" || face === "gobsmacked") for (const i of [0, 1]) {
      const a = e * (0.95 + i * 0.3);
      matte.add(lock([[Math.sin(a) * 1.08, 0, Math.cos(a) * 1.08], [Math.sin(a) * 1.3, 0.1, Math.cos(a) * 1.3], [Math.sin(a) * 1.48, 0.32, Math.cos(a) * 1.4]], (t) => 0.075 * (1 - t * 0.7), { sides: 5, steps: 4 }), "#3a1636", lid);
    }
    // Brow.
    const w = f.brow.long, th = f.brow.thick;
    const browC = mix(hair, "#2a1746", 0.28);
    matte.add(lock([[-e * w, -0.012, 0.006], [0, 0.014, 0.012], [e * w, -0.012, -0.012]], (t) => th * (0.65 + 0.5 * Math.sin(Math.PI * clamp(e > 0 ? 1 - t * 0.8 : 0.2 + t * 0.8))) , { sides: s(8, 5), steps: s(8, 5), flat: 0.8 }), browC, e > 0 ? B.browL : B.browR);
  }
  mouth(k, b, face, skin);
  const bump3 = (x: number, y: number, r: number, c: Paint) => matte.add(blob(r, r, r * 0.4, 7, 5), c, B.head, { at: mat([x, y, faceZ(b, x, y)], [0, x / H.w, 0]) });
  if (face === "dreamy" || face === "sly") for (const [x, y, r] of [[0.6, -0.12, 0.0085], [0.7, -0.2, 0.007], [0.52, -0.23, 0.0075]]) for (const e of [1, -1]) bump3(e * x * H.w, y * H.h, r, mix(skin, "#a03a3a", 0.5));
  if (face === "spectacled") spectacles(k, b);
  if (face === "bearded") beard(k, b, hair);
}

function spectacles({ gloss, s }: Kit, b: Body) {
  const f = FACE.spectacled, y = b.head.h * f.y;
  const place = (e: number) => { const x = e * b.head.w * f.gap; return { x, z: faceZ(b, x, y) + 0.066 }; };
  for (const e of [1, -1]) {
    const { x, z } = place(e), r = e > 0 ? 0.142 : 0.128, at = mat([x, y, z], [Math.PI / 2 - 0.03, 0, -e * 0.24]);
    gloss.add(ring(r, 0.0165, s(26), s(7, 5)), (c, p) => c.set("#e8a236").multiplyScalar(1.05 + 0.6 * smooth(0, -r, p.z)), B.head, { at });
    // A sweep of lantern light on the glass.
    gloss.add(grid(8, 1, (u, v, o) => { const a = lerp(0.35, 1.05, u), R = r * lerp(0.86, 0.74 + 0.08 * Math.abs(u - 0.5), v); o.set(-Math.sin(a) * R, Math.cos(a) * R, 0.012); }), hot("#fff3da", 1.5), B.head, { at: mat([x, y, z], [-0.03, e * 0.24, 0]) });
    gloss.add(lock([[x + e * r * 0.97, y + 0.02, z - 0.03], [e * b.head.w * 0.95, y + 0.03, z - 0.13], [e * b.head.w * 1.06, y + 0.045, -0.02]], () => 0.012, { sides: 5, steps: 6 }), "#d9943a", B.head);
  }
  const l = place(1), r = place(-1);
  gloss.add(lock([[r.x + 0.125, y + 0.02, r.z + 0.02], [0, y + 0.052, l.z + 0.035], [l.x - 0.135, y + 0.02, l.z + 0.02]], () => 0.0135, { sides: 6, steps: 7 }), "#f0ad3c", B.head);
}

function beard({ matte, s }: Kit, b: Body, hair: Color) {
  const H = b.head, tip = mix(hair, "#fff0d2", 0.35), my = -H.h * 0.46;
  const paint: Paint = (c, _p, _u, v) => c.copy(hair).lerp(tip, 0.75 * smooth(0.3, 1, v));
  const bind: Bind = (p, _u, v, set) => { void p; set(B.head, 1 - 0.7 * smooth(0.2, 1, v)); set(B.hair, 0.7 * smooth(0.2, 1, v)); };
  const add = (pts: P3[], r: (t: number) => number, at: Matrix4) => matte.add(lock(pts, r, { sides: s(9, 6), steps: s(10, 6), flat: 0.8 }), paint, bind, { at });
  const world = HEAD.at;
  // A mane of fat curls, longest in the middle, with one that goes its own way.
  const xs = [-0.95, -0.72, -0.46, -0.16, 0.16, 0.46, 0.72, 0.95];
  xs.forEach((q, i) => {
    const x = q * H.w, len = lerp(0.17, 0.33, 1 - Math.abs(q)) * (1 + 0.14 * Math.sin(i * 2.3)), y = lerp(my - 0.05, my + 0.12, Math.abs(q) ** 1.6), z = Math.abs(q) > 0.9 ? 0.06 : faceZ(b, x, y) - 0.02, curl = (i % 2 ? 1 : -1) * 0.035;
    add([[x * 1.0, y + 0.03, z - 0.02], [x * 0.98, y - len * 0.35, z + 0.055], [x * 0.8 + curl, y - len * 0.75, z + 0.06], [x * 0.66 + curl * 2.2, y - len, z + 0.045]], (t) => 0.085 * (1 - 0.62 * t * t), world);
  });
  for (const e of [1, -1]) add([[e * 0.008, my + 0.058, faceZ(b, 0, my) + 0.05], [e * 0.085, my + 0.05, faceZ(b, 0.08, my) + 0.052], [e * 0.16, my + 0.035, faceZ(b, 0.16, my) + 0.05], [e * 0.205, my + 0.085 + e * 0.012, faceZ(b, 0.2, my) + 0.045]], (t) => 0.043 * (1 - 0.55 * t), world);
}

/** Set by the builder before each head: body-space placement of the head, for weight-painted pieces. */
export const HEAD = { at: new Matrix4() };

export function buildHair(k: Kit, b: Body, look: Look, hatted: boolean): void {
  const { matte, s } = k, H = b.head, style = HAIRS[look.hair], base = new Color(HAIR_COLORS[look.hairColor]);
  const deep = mix(base, "#2a1746", 0.38), light = mix(base, "#ffe2b0", 0.34);
  const hat = mat([0, H.h * HAT.y, -0.02], HAT.tilt), unhat = hat.clone().invert(), room = hatRadius(b) * 0.93;
  /** Under a hat, anything above the brim is tucked neatly inside it. */
  const tuck = (g: BufferGeometry) => {
    if (!hatted) return g;
    const P = g.attributes.position, p = new Vector3();
    for (let i = 0; i < P.count; i++) {
      p.fromBufferAttribute(P, i).applyMatrix4(unhat);
      const r = Math.hypot(p.x, p.z), max = lerp(room * 1.5, room, smooth(-0.14, -0.01, p.y));
      if (r > max && p.y > -0.14) { p.x *= max / r; p.z *= max / r; }
      if (p.y > -0.01) p.y = -0.01 + (p.y + 0.01) * 0.12;
      p.applyMatrix4(hat); P.setXYZ(i, p.x, p.y, p.z);
    }
    g.computeVertexNormals();
    return g;
  };
  const bind: Bind = (p, _u, _v, set) => {
    const y = p.y - HEAD.at.elements[13], x = p.x, z = p.z - HEAD.at.elements[14], d = Math.hypot(x / H.w, y / H.h, z / H.d), w = hatted ? 0.6 * smooth(0, -0.4, y) : smooth(1.15, 1.75, d);
    set(B.head, 1 - w); set(B.hair, w);
  };
  const add = (g: BufferGeometry, paint: Paint) => matte.add(tuck(g), paint, bind, { at: HEAD.at });
  const strand = (pts: P3[], r: number, taper = 0.7, flat = 0.7, face: P3 = [0, 0.2, 1]) =>
    add(lock(pts, (t) => r * (0.75 + 0.6 * t * (1 - t) * 1.6) * (1 - taper * t * t), { sides: s(9, 6), steps: s(10, 6), flat, face }), (c, _p, u, v) => c.copy(deep).lerp(base, smooth(0, 0.35, v)).lerp(light, 0.65 * smooth(0.45, 1, v) + 0.18 * Math.max(0, Math.cos(u * 6.283))));
  /** Close-fitting shell. The hairline height varies by angle; below it the shell dives under the skin. */
  const cap = (front: number, side: number, back: number, puff = 0.045, part = 0) => add(grid(s(34), s(16), (u, v, o) => {
    const a = u * Math.PI * 2, c = Math.cos(a), yn = Math.cos(v * Math.PI * 0.97), line = c > 0 ? lerp(side, front, smooth(0.1, 0.85, c)) : lerp(side, back, smooth(0, 0.8, -c));
    const out = smooth(line - 0.1, line + 0.16, yn), l = headWidth(b, clamp(yn, -0.9999, 0.9999));
    const groove = part * bump(Math.sin(a) * l * H.w, 0.07, 0.022) * smooth(-0.2, 0.5, c) * smooth(0.3, 0.6, yn);
    const k2 = 0.94 + out * (0.06 + puff / H.w * (1 + 0.1 * Math.sin(a * 9 + yn * 3))) - groove;
    o.set(Math.sin(a) * l * H.w * k2, yn * H.h * (0.94 + out * (0.06 + puff / H.h) - groove), Math.cos(a) * l * H.d * k2);
  }, true), (c, p) => c.copy(deep).lerp(base, smooth(-0.2, 0.25, p.y / H.h)).lerp(light, 0.25 * smooth(0.6, 1.05, p.y / H.h)));
  /** Point on the skull: angle round from the front, height -1..1, lift outward. */
  const at = (a: number, yn: number, lift = 0): P3 => { const l = headWidth(b, clamp(yn, -0.99, 0.99)); return [Math.sin(a) * (l * H.w + lift), yn * H.h + lift * yn, Math.cos(a) * (l * H.d + lift)]; };

  if (style === "none") {
    if (!hatted) strand([[0.02, H.h * 0.96, 0.02], [0.03, H.h * 1.2, 0.05], [0.1, H.h * 1.36, 0.05], [0.13, H.h * 1.2, 0.07], [0.07, H.h * 1.16, 0.08]], 0.021, 0.5, 1);
    return;
  }
  if (style === "bob") {
    cap(0.5, 0.1, -0.5, 0.05);
    // One thick helmet of hair that tucks under at the jaw.
    add(grid(s(34), s(12), (u, v, o) => {
      const a = lerp(0.86, Math.PI * 2 - 0.86, u), yn = lerp(0.75, -0.98, v), l = headWidth(b, clamp(yn * 0.75, -0.9, 0.9));
      const edge = smooth(0, 0.05, u) * smooth(1, 0.95, u), puff = (0.055 + 0.075 * smooth(0.25, 0.75, v)) * (1 - 0.95 * smooth(0.86, 1, v)) * edge - 0.03 * (1 - edge);
      o.set(Math.sin(a) * (l * H.w + puff), yn * H.h + 0.02 * Math.sin(a * 2 + 1), Math.cos(a) * (l * H.d + puff));
    }), (c, _p, u, v) => c.copy(base).lerp(light, 0.45 * bump(v, 0.32, 0.12)).lerp(deep, 0.5 * smooth(0.75, 1, v) + 0.12 * Math.sin(u * 60)));
    [-0.62, -0.3, 0.02, 0.34, 0.66].forEach((a, i) => strand([at(a * 0.6, 0.95, 0.03), at(a * 0.9, 0.72, 0.06), at(a * 1.1, 0.46 - 0.05 * (i % 2), 0.035)], 0.082, 0.45, 0.5));
    return;
  }
  if (style === "curls") {
    cap(0.55, 0.15, -0.55, 0.05);
    const n = 30;
    for (let i = 0; i < n; i++) {
      const y = 1 - (i + 0.5) / n * 1.62, a = i * 2.399963 + 0.4, front = Math.cos(a);
      if ((front > 0.35 && y < 0.62) || (front > -0.1 && y < 0.05)) continue;
      const r = 0.108 + 0.026 * Math.sin(i * 7.1), p = at(a, y, 0.045);
      add(blob(r, r * 0.94, r, s(11), s(8), (o) => o.multiplyScalar(1 + 0.09 * Math.sin(o.x * 5 + o.y * 7 + i))).applyMatrix4(mat(p, [i, i * 2, 0])), (c, q, _u, v) => c.copy(deep).lerp(base, smooth(1, 0.55, v)).lerp(light, 0.5 * smooth(0, 0.3, q.y - p[1] + r * 0.4)));
    }
    for (const [a, y] of [[-0.55, 0.72], [-0.15, 0.8], [0.28, 0.76], [0.66, 0.66]]) {
      const [x, yy, z] = at(a, y, 0.05), R = 0.055;
      strand([[x, yy + 0.03, z], [x + R, yy - 0.01, z + 0.03], [x, yy - R, z + 0.045], [x - R * 0.7, yy - 0.01, z + 0.05], [x, yy + 0.015, z + 0.06]], 0.04, 0.35, 1);
    }
    return;
  }
  if (style === "spikes") {
    cap(0.52, 0.12, -0.45, 0.045);
    // Wind-blown thorns, all leaning the same way.
    const rows: [number, number, number, number][] = [[-0.75, 0.62, 0.22, 0.1], [-0.3, 0.7, 0.28, 0.115], [0.18, 0.72, 0.3, 0.12], [0.65, 0.62, 0.25, 0.105], [-1.35, 0.42, 0.2, 0.1], [1.3, 0.4, 0.26, 0.11], [-1.95, 0.35, 0.24, 0.11], [1.95, 0.32, 0.3, 0.115], [-2.6, 0.2, 0.24, 0.11], [2.6, 0.18, 0.28, 0.11], [Math.PI, 0.5, 0.32, 0.13], [-1.2, 0.86, 0.3, 0.12], [1.0, 0.88, 0.36, 0.13], [2.6, 0.84, 0.36, 0.13], [-2.6, 0.82, 0.32, 0.12], [2.2, -0.2, 0.18, 0.09], [-2.2, -0.2, 0.16, 0.09], [Math.PI, -0.25, 0.2, 0.1]];
    for (const [a, y, len, r] of rows) {
      const p = at(a, y, -0.02), q = at(a, y, len * 0.55), e = at(a, y, len);
      strand([p, [q[0] + 0.03, q[1] + 0.03, q[2] - 0.02], [e[0] + 0.13 * (len * 3), e[1] + 0.1 * (0.6 + y), e[2] - 0.07]], r, 0.93, 0.85);
    }
    return;
  }
  if (style === "bun") {
    cap(0.5, 0.12, -0.6, 0.045);
    for (let i = 0; i < 9; i++) { const a = -1.5 + i * 0.375; strand([at(a, 0.5, 0.02), at(a * 0.95, 0.8, 0.045), [0.02 + Math.sin(a) * 0.08, H.h * 1.1, -0.05]], 0.066, 0.35, 0.5); }
    if (!hatted) {
      const c: P3 = [0.06, H.h * 1.4, -0.07], R = 0.19;
      add(blob(R, R * 0.86, R, s(20), s(14), (p) => { const sw = Math.atan2(p.x, p.z) + p.y * 2.2; p.multiplyScalar(1 + 0.055 * Math.cos(sw * 5)); }).applyMatrix4(mat(c, [0.1, 0, -0.28])), (o, p) => o.copy(base).lerp(light, 0.6 * smooth(0, R, p.y - c[1])).lerp(deep, 0.6 * smooth(0, -R, p.y - c[1])));
      add(ring(0.112, 0.034, s(18), s(7)).applyMatrix4(mat([0.028, H.h * 1.1, -0.06], [0.1, 0, -0.28])), "#ffc53d");
      add(lock([[-0.2, H.h * 1.3, 0.04], [0.33, H.h * 1.62, -0.14]], () => 0.017, { sides: 6, steps: 5 }), "#a8653c");
      k.gloss.add(blob(0.04, 0.04, 0.04, 10, 8), "#4dffb0", B.head, { at: mat([0.34, H.h * 1.63, -0.145]) });
    }
    for (const e of [1, -1]) strand([at(e * 1.0, 0.5, 0.02), at(e * 1.12, 0.1, 0.05), [e * (H.w + 0.05), -H.h * 0.35, H.d * 0.38], [e * (H.w + 0.0), -H.h * (e > 0 ? 0.78 : 0.6), H.d * 0.46]], 0.034, 0.6, 0.8);
    return;
  }
  if (style === "long") {
    cap(0.55, 0.1, -0.7, 0.05, 0.12);
    // Heavy waves: a curtain behind, two ropes in front.
    add(grid(s(26), s(14), (u, v, o) => {
      const a = lerp(1.22, Math.PI * 2 - 1.22, u), y = lerp(0.8, -2.25, v), l = headWidth(b, clamp(y, -0.35, 0.95)), edge = Math.sqrt(Math.sin(clamp(u, 0.002, 0.998) * Math.PI)) ** 0.5;
      const puff = (0.075 + 0.02 * Math.sin(y * 5 + a) + 0.012 * Math.sin(a * 11 + y * 2)) * (0.35 + 0.65 * edge) * (1 - 0.8 * smooth(0.93, 1, v));
      o.set(Math.sin(a) * (l * H.w + puff), y * H.h + 0.05 * Math.sin(a * 5) * v, Math.cos(a) * (l * H.d + puff));
    }), (c, _p, u, v) => c.copy(deep).lerp(base, 0.55 + 0.45 * Math.sin(u * 40 + v * 6)).lerp(light, 0.35 * smooth(0.6, 1, v)));
    for (let i = 0; i < 9; i++) {
      const a = 1.4 + i * (Math.PI * 2 - 2.8) / 8, len = 0.42 + 0.07 * Math.sin(i * 1.7), sx = Math.sin(a), cz = Math.cos(a), w = i % 2 ? 0.03 : -0.03;
      strand([at(a, 0.62, 0.02), at(a, 0.05, 0.07), [sx * (H.w + 0.05) + w, -H.h * 0.8, cz * (H.d + 0.06)], [sx * (H.w * 0.98) - w, -H.h - len * 0.45, cz * (H.d + 0.05)], [sx * H.w * 1.02 + w, -H.h - len * 0.8, cz * (H.d + 0.1)]], 0.085, 0.6, 0.55, [sx, 0.1, cz]);
    }
    for (const e of [1, -1]) strand([[0.07 + e * 0.02, H.h * 0.99, H.d * 0.3], at(0.14 + e * 0.62, 0.68, 0.045), at(e * 1.06, 0.2, 0.06), [e * (H.w + 0.04), -H.h * 0.5, H.d * 0.5], [e * (H.w * 0.86), -H.h * 1.15, H.d * 0.85], [e * (H.w * 0.98), -H.h * 1.55, H.d * 0.9]], 0.078, 0.55, 0.65);
    return;
  }
  // swoop
  cap(0.5, 0.12, -0.5, 0.045);
  // A breaking wave: roots at one temple, crest high over the other, tips flicking back up.
  for (let i = 0; i < 4; i++) {
    const z = H.d * (0.7 - i * 0.44), high = 1.1 + 0.24 * Math.sin(0.4 + i * 0.8), out = 0.92 + 0.13 * i;
    strand([[-H.w * 0.8, H.h * 0.42, z * 0.8], [-H.w * 0.6, H.h * (high - 0.12), z + 0.03], [-H.w * 0.05, H.h * (high + 0.16), z + 0.05], [H.w * 0.6, H.h * (high + 0.04), z + 0.05], [H.w * out, H.h * (0.84 + i * 0.1), z + 0.02], [H.w * (out + 0.3), H.h * (1.0 + i * 0.2), z - 0.03]], 0.135 - i * 0.006, 0.88, 0.95);
  }
  for (const e of [1, -1]) strand([at(e * 1.3, 0.5, 0.02), at(e * 1.35, 0.12, 0.035), at(e * 1.28, -0.22, 0.02)], 0.055, 0.75, 0.7);
  for (let i = 0; i < 6; i++) { const a = 1.85 + i * 0.516; strand([at(a, 0.6, 0.0), at(a, -0.05, 0.045), at(a, -0.6, 0.075)], 0.125, 0.8, 0.6, [Math.sin(a), 0, Math.cos(a)]); }
}
