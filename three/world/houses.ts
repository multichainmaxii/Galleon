import {
  CapsuleGeometry, Color, ExtrudeGeometry, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, PlaneGeometry, Shape, ShaderMaterial, Path,
  Vector3, type BufferGeometry, type ColorRepresentation, type Material, type Object3D,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rng } from "@/lib/look";
import type { Actor, Quality } from "../contracts";
import { beside, streetAt } from "../path";
import { mergeToy, PALETTE, toy, type Part } from "../toy";
import { ball, box, deform, FOG, grounded, lathe, living, M, NOISE, OUT, sweep, time, tube, type Glow, type V3 } from "./kit";

export type Chimney = { x: number; y: number; z: number; hue: number };
type Pane = { m: Matrix4; seed: number; tint: string };
/** `fine` pieces are left out of the copy used further down the lane. */
type Piece = Part & { fine?: boolean };
type Bag = { parts: Piece[]; panes: Pane[]; pots: V3[]; glows: Glow[] };
type Rand = () => number;

const WALLS = ["#e8839a", "#3fa6a8", "#f0b04e", "#b06fd0", "#74c39a", "#f0917a", "#f3dcc0", "#6f9be0", "#d86aa0", "#8f7be0"];
const ROOFS = ["#2f7f92", "#7a3f9e", "#c24f6a", "#4a4fb0", "#3f8f6a", "#b85a3c", "#8a3a78"];
const pick = <T,>(r: Rand, a: readonly T[]) => a[Math.floor(r() * a.length) % a.length];
const shade = (c: ColorRepresentation, k: number) => new Color(c).multiplyScalar(k);

const bevel = (shape: Shape, depth: number, size = 0.08, curve = 5) =>
  new ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: size, bevelThickness: size, bevelSegments: 1, curveSegments: curve, steps: 1 });

/** Roof outline with thick overlapping shingle courses and flicked-up eaves. */
function courseShape(w: number, h: number, bulge: number, rows: number) {
  const s = new Shape(), side: [number, number][] = [];
  for (let i = 0; i <= rows; i++) {
    const u = i / rows, x = (w / 2) * (1 - u) * (1 + bulge * Math.sin(Math.PI * u)) + (i === 0 ? 0.28 : 0), y = h * u + (i === 0 ? 0.16 : 0);
    if (i) side.push([x + 0.17, y - 0.06]);
    side.push([x, y + 0.03]);
  }
  s.moveTo(-side[0][0], side[0][1]);
  for (let i = 1; i < side.length; i++) s.lineTo(-side[i][0], side[i][1]);
  for (let i = side.length - 1; i >= 0; i--) s.lineTo(side[i][0], side[i][1]);
  s.quadraticCurveTo(0, -0.22, -side[0][0], side[0][1]);
  return s;
}
function courseLathe(r: number, h: number, bulge: number, rows: number, seg: number) {
  const p: [number, number][] = [[0, -0.1], [r * 0.8, -0.12], [r * 1.12, 0.02]];
  for (let i = 0; i < rows; i++) {
    const u = i / rows, v = (i + 1) / rows, at = (k: number) => r * Math.pow(1 - k, 0.9) * (1 + bulge * Math.sin(Math.PI * k));
    p.push([at(u) + 0.13, h * u + 0.1], [at(v) + 0.1, h * v + 0.02]);
  }
  p.push([0.02, h * 1.06]);
  return lathe(p, seg);
}

function roof(b: Bag, r: Rand, style: number, w: number, d: number, y: number, color: string, q: Quality): number {
  const seg = q === 0 ? 8 : 12, z = -d / 2 + 0.25;
  if (style === 0 || style === 4) { // sagging gable, or a round loaf
    const h = style ? w * 0.52 : w * (0.75 + r() * 0.4), g = bevel(courseShape(w + 0.5, h, style ? 0.62 : -0.24, q === 0 ? 3 : 5), d + 0.7, 0.1);
    g.translate(0, 0, -d - 0.2);
    b.parts.push({ geo: g, color, at: M(0, y, 0) });
    b.parts.push({ geo: tube([[0, h + 0.06, 0.65], [0, h + 0.05, -d / 2], [0, h + 0.1, -d - 0.4]], 0.15, 3, 6), color: shade(color, 1.35), at: M(0, y, 0) });
    b.parts.push({ geo: tube([[0, h, 0.5], [0.05, h + 0.42, 0.85], [0.3, h + 0.62, 0.8], [0.36, h + 0.42, 0.75]], 0.12, 7, 6, (u) => 1.1 - u * 0.6), color: PALETTE.brass, at: M(0, y, 0) });
    if (w > 3.4) b.panes.push({ m: M(0, y + h * 0.3, 0.68, 0, 0, 0, 0.85, 0.85, 1), seed: r(), tint: "" });
    return h;
  }
  if (style === 1) { // tall bent cone with a curl
    const h = w * (1.35 + r() * 0.5), k = (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.5), g = courseLathe(w * 0.64, h, -0.18, q === 0 ? 4 : 7, seg);
    deform(g, (v) => { const u = Math.max(0, v.y / h); v.x += k * u * u * u * 1.7; v.z *= d / w; v.y -= u * u * u * u * h * 0.1; });
    b.parts.push({ geo: g, color, at: M(0, y, z) }, { geo: ball(0.24, 8, 6), color: PALETTE.gold, at: M(k * 1.85, y + h * 0.93, z) });
    return h;
  }
  if (style === 2) { // toadstool cap
    const h = w * 0.72, R = w * 0.74, g = lathe([[0, -0.05], [R * 0.7, -0.1], [R * 0.98, 0.02], [R * 1.02, 0.22], [R * 0.9, h * 0.42], [R * 0.62, h * 0.78], [R * 0.3, h * 0.96], [0, h]], seg + 4);
    b.parts.push({ geo: g, color, at: M(0, y, z, 0, 0, 0, 1, 1, d / w) });
    for (let i = 0; i < (q === 0 ? 4 : 9); i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3, u = i % 2 ? 0.34 : 0.66, rr = R * (i % 2 ? 0.93 : 0.7), s = 0.22 + r() * 0.2;
      b.parts.push({ geo: ball(1, 8, 5), color: PALETTE.cream, at: M(Math.sin(a) * rr, y + h * u, z + (Math.cos(a) * rr * d) / w, 0, a, 0, s, s * 0.9, 0.12) });
    }
    b.parts.push({ geo: tube([[0, h - 0.1, 0], [0.1, h + 0.5, 0], [0.45, h + 0.8, 0], [0.7, h + 0.55, 0]], 0.14, 7, 6, (u) => 1.2 - u * 0.7), color: PALETTE.cream, at: M(0, y, z) });
    return h;
  }
  if (style === 3) { // stacked onion
    const h = w * 1.12, R = w * 0.6;
    b.parts.push({ geo: lathe([[0, -0.1], [R * 1.12, -0.08], [R * 1.14, 0.14], [R * 0.8, 0.4], [R * 0.72, 0.6], [R * 0.95, h * 0.32], [R * 0.98, h * 0.45], [R * 0.7, h * 0.66], [R * 0.24, h * 0.84], [R * 0.1, h], [0, h * 1.08]], seg + 2), color, at: M(0, y, z, 0, 0, 0, 1, 1, d / w) });
    b.parts.push({ geo: ball(0.2, 8, 6), color: PALETTE.gold, at: M(0, y + h * 1.1, z) }, { geo: lathe([[0, -0.06], [0.42, 0], [0, 0.06]], 8), color: PALETTE.gold, at: M(0, y + h * 0.94, z) });
    return h;
  }
  // a quarrelling pair of peaks
  for (const s of [-1, 1]) {
    const hh = w * (s > 0 ? 1.05 : 0.72), g = courseLathe(w * 0.36, hh, 0.08, q === 0 ? 3 : 5, seg - 2);
    deform(g, (v) => { const u = Math.max(0, v.y / hh); v.x += s * u * u * 0.6; v.z *= (d / w) * 1.7; });
    b.parts.push({ geo: g, color: s > 0 ? color : shade(color, 1.25), at: M(s * w * 0.26, y, z) }, { geo: ball(0.17, 7, 5), color: PALETTE.gold, at: M(s * (w * 0.26 + 0.6), y + hh, z) });
  }
  return w;
}

const signShapes = [
  () => { const s = new Shape(); s.absarc(0, 0, 0.42, 0.5, 5.4, false); s.absarc(0.2, 0.04, 0.3, 5.1, 0.7, true); return s; },
  () => { const s = new Shape(); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283, k = i % 2 ? 0.24 : 0.46; s[i ? "lineTo" : "moveTo"](Math.sin(a) * k, Math.cos(a) * k); } return s; },
  () => { const s = new Shape(); s.moveTo(0, -0.45); s.bezierCurveTo(0.5, -0.4, 0.45, 0.05, 0.12, 0.45); s.bezierCurveTo(0.08, 0.2, -0.05, 0.15, -0.15, 0.22); s.bezierCurveTo(-0.5, -0.02, -0.42, -0.42, 0, -0.45); return s; },
  () => { const s = new Shape(); s.absellipse(0, 0, 0.46, 0.28, 0, 6.283, false, 0); return s; },
];

/** One townhouse, front at z = 0 facing +z, each floor a different size and mood. */
function house(r: Rand, w: number, d: number, floors: number, style: number, q: Quality) {
  const b: Bag = { parts: [], panes: [], pots: [], glows: [] }, trim = pick(r, [PALETTE.timber, PALETTE.bark, "#8a5238", "#5b3560"]);
  let y = 0, wall = Math.floor(r() * WALLS.length), front = 0;
  const lean = (r() - 0.5) * 1.1, H = floors * 2.7 + 3;
  for (let f = 0; f < floors; f++) {
    const h = f === 0 ? 2.75 : 2.2 + r() * 0.5, ww = w * (f === 0 ? 0.9 : 0.96 + f * 0.05), dx = f ? (r() - 0.5) * 0.35 : 0, tilt = f ? (r() - 0.5) * 0.07 : 0;
    if (f) front += 0.22 + r() * 0.2;
    const at = M(dx, y, front, 0, 0, tilt), put = (geo: BufferGeometry, color: ColorRepresentation, m: Matrix4, fine = false) => b.parts.push({ geo, color, at: at.clone().multiply(m), fine });
    const color = f === 0 && r() < 0.55 ? pick(r, ["#8d7bb5", "#9a86c4", "#b08fb8"]) : WALLS[wall];
    wall = (wall + 1 + Math.floor(r() * 4)) % WALLS.length;
    put(box(ww, h + 0.1, d, 0.24, q === 2 ? 2 : 1), color, M(0, h / 2, -d / 2));
    // jetty beam with round joist ends
    if (f) {
      put(box(ww + 0.22, 0.26, 0.34, 0.09), trim, M(0, 0.05, 0.02));
      if (q > 0) for (let i = 0; i < 4; i++) put(ball(0.13, 6, 4), shade(trim, 1.4), M(-ww / 2 + 0.35 + (i * (ww - 0.7)) / 3, -0.13, 0.08), true);
    }
    if (q > 0 && f && ww > 3.6) for (const s of [-1, 1]) {
      put(box(0.19, h, 0.16, 0.06), trim, M(s * (ww / 2 - 0.1), h / 2, 0.03, 0, 0, s * 0.02), true);
      put(tube([[s * (ww / 2 - 0.2), 0.25, 0.04], [s * (ww / 2 - 0.42), h * 0.42, 0.05], [s * (ww / 2 - 0.95), 0.2, 0.04]], 0.075, 5, 4), trim, M(), true);
    }
    if (f === 0) {
      const s = r() < 0.5 ? -1 : 1, dc = pick(r, ["#1f8f9a", "#c2436a", "#3f8f5a", "#6a3fc4", "#d9843a"]), door = new Shape();
      door.moveTo(-0.52, 0); door.lineTo(-0.5, 1.35); door.quadraticCurveTo(-0.42, 2.0, 0.08, 2.08); door.quadraticCurveTo(0.55, 1.95, 0.54, 1.3); door.lineTo(0.54, 0);
      put(bevel(door, 0.06, 0.14), trim, M(s * ww * 0.24, 0.06, 0.0, 0, 0, 0, 1.12, 1.07, 1)); put(bevel(door, 0.1, 0.06), dc, M(s * ww * 0.24, 0.06, 0.12), true);
      put(ball(0.09, 7, 5), PALETTE.gold, M(s * ww * 0.24 + 0.32, 1.02, 0.34), true); put(box(1.6, 0.2, 0.7, 0.08), PALETTE.stone, M(s * ww * 0.24, 0.1, 0.32, 0, 0.05), true);
      b.panes.push({ m: at.clone().multiply(M(s * ww * 0.24, 1.42, 0.31, 0, 0, 0, 0.38, 0.3, 1)), seed: r(), tint: "bare" });
      b.panes.push({ m: at.clone().multiply(M(-s * ww * 0.22, 0.95, 0.03, 0, 0, 0, w > 4 ? 1.45 : 1.1, 1.0, 1)), seed: r(), tint: "" });
      if (r() < 0.75) { // scalloped awning
        const c = pick(r, [PALETTE.rose, PALETTE.gold, PALETTE.mint, PALETTE.sky]);
        for (let i = 0; i < 5; i++) put(ball(1, 7, 5), i % 2 ? PALETTE.cream : c, M(-s * ww * 0.22 - 0.8 + i * 0.4, 2.25, 0.38, 0.5, 0, 0, 0.24, 0.13, 0.62));
      }
      if (r() < 0.8) b.glows.push({ x: -s * ww * 0.22, y: 1.5, z: 0.7, size: 2.1, color: "#ff9a3c", flicker: 0.4 });
    } else {
      const n = ww > 4.4 ? 3 : 2;
      for (let i = 0; i < n; i++) {
        const k = 0.78 + r() * 0.34;
        b.panes.push({ m: at.clone().multiply(M((i - (n - 1) / 2) * (ww / n) * 0.86, h * 0.26, 0.04, 0, 0, (r() - 0.5) * 0.1, k, k * (0.95 + r() * 0.2), 1)), seed: r(), tint: r() < 0.09 ? "#4dff9a" : r() < 0.09 ? "#d58bff" : "" });
      }
      // side windows catch the eye down the lane
      for (const s of [-1, 1]) b.panes.push({ m: at.clone().multiply(M(s * (ww / 2 + 0.02), h * 0.3, -1.25, 0, (s * Math.PI) / 2, 0, 0.8, 0.85, 1)), seed: r(), tint: "" });
      if (r() < 0.55) { // balcony of flowers
        const fx = (r() - 0.5) * ww * 0.3;
        put(box(1.5, 0.3, 0.42, 0.12), "#b3603c", M(fx, h * 0.17, 0.32));
        for (let i = 0; i < (q === 0 ? 3 : 6); i++) put(ball(0.2 + r() * 0.1, 7, 5), pick(r, ["#4fb87a", "#3f9f7f", PALETTE.rose, PALETTE.gold, "#c79bff"]), M(fx - 0.6 + i * 0.24, h * 0.17 + 0.25 + r() * 0.08, 0.36 + r() * 0.1), true);
      }
    }
    y += h;
  }
  const mark = b.parts.length, panesAt = b.panes.length, top = roof(b, r, style, w * (0.98 + floors * 0.05), d, y - 0.02, pick(r, ROOFS), q);
  for (const p of b.parts.slice(mark)) p.at!.premultiply(M(0, 0, front));
  for (const p of b.panes.slice(panesAt)) p.m.premultiply(M(0, 0, front));
  // a chimney with a bad back
  const cx = (r() < 0.5 ? -1 : 1) * w * 0.33, base = y + top * 0.12; let cy = base, px = cx;
  for (let i = 0; i < 3; i++) { const ch = 0.85 + r() * 0.3; b.parts.push({ geo: box(0.74 - i * 0.07, ch + 0.08, 0.74 - i * 0.07, 0.12), color: pick(r, ["#b5606a", "#96507a", "#c77a62"]), at: M(px, cy + ch / 2, -d * 0.45, 0, r() * 0.4, (r() - 0.5) * 0.28) }); cy += ch; px += (r() - 0.45) * 0.24; }
  b.parts.push({ geo: box(0.92, 0.22, 0.92, 0.09), color: PALETTE.stone, at: M(px, cy, -d * 0.45, 0, 0.2, 0.05) }, { geo: lathe([[0.2, 0], [0.26, 0.1], [0.2, 0.5], [0.27, 0.6], [0.15, 0.58]], 8), color: "#e08a5c", at: M(px, cy + 0.08, -d * 0.45, 0, 0, 0.1) });
  b.pots.push([px, cy + 0.75, -d * 0.45]);
  if (r() < 0.8) { // something swinging over the door
    const s = r() < 0.5 ? -1 : 1, sx = s * w * 0.42, sy = 3.2 + r() * 0.7, c = pick(r, [PALETTE.gold, PALETTE.mint, PALETTE.rose, PALETTE.sky]);
    b.parts.push({ geo: tube([[sx, sy + 0.5, 0], [sx, sy + 0.75, 0.6], [sx, sy + 0.55, 1.2]], 0.06, 5, 4), color: PALETTE.bark, fine: true });
    b.parts.push({ geo: lathe([[0, -0.05], [0.62, -0.04], [0.62, 0.04], [0, 0.05]], 14), color: pick(r, ["#4a2f8f", "#7a3158", "#1f6f7a"]), at: M(sx, sy - 0.15, 1.02, 0, 0, Math.PI / 2) });
    for (const side of [-1, 1]) b.parts.push({ geo: bevel(pick(r, signShapes)(), 0.03, 0.03, 4), color: c, at: M(sx + side * 0.06, sy - 0.15, 1.02, 0, (side * Math.PI) / 2, 0) });
  }
  for (const p of b.parts) p.at ??= M();
  const bend = (v: Vector3) => { const k = Math.max(0, v.y / H); v.x += lean * k * k + Math.sin(k * 3.1) * lean * -0.35; v.z += k * k * 0.35; };
  for (const p of b.panes) { const v = new Vector3().setFromMatrixPosition(p.m), o = v.clone(); bend(v); p.m.premultiply(M(v.x - o.x, v.y - o.y, v.z - o.z)); }
  for (const p of b.pots) { const v = new Vector3(...p); bend(v); p[0] = v.x; p[1] = v.y; p[2] = v.z; }
  const bake = (list: Piece[]) => grounded(deform(mergeToy(list), bend), 2.2, 0.5), geo = bake(b.parts), far = bake(b.parts.filter((p) => !p.fine));
  for (const p of b.parts) p.geo.dispose();
  return { geo, far, panes: b.panes, pots: b.pots, glows: b.glows };
}

/** Thin silhouettes that crowd the skyline behind the front row. */
function tower(r: Rand, w: number, h: number, q: Quality) {
  const b: Bag = { parts: [], panes: [], pots: [], glows: [] }, c = pick(r, ["#6d58b8", "#8a5cb8", "#5a62c0", "#a05fa8", "#5f7fc0"]), bend = (r() - 0.5) * 2.4;
  const R = w / 2, seg = q === 0 ? 7 : 10, k = h * 0.68;
  b.parts.push({ geo: lathe([[R * 1.15, 0], [R * 0.9, k * 0.25], [R * 0.82, k * 0.6], [R * 0.95, k * 0.82], [R * 1.22, k * 0.9], [R * 1.22, k], [0, k]], seg), color: c });
  b.parts.push({ geo: courseLathe(R * 1.35, h * 0.42, [-0.2, 0.28, -0.1][Math.floor(r() * 3)], q === 0 ? 3 : 5, seg), color: pick(r, ROOFS), at: M(0, k, 0) });
  b.parts.push({ geo: ball(0.24, 7, 5), color: PALETTE.gold, at: M(0, k + h * 0.45, 0) });
  if (r() < 0.6) b.parts.push({ geo: lathe([[0, -0.9], [0.5, -0.4], [0.75, 0.2], [0.75, 0.9], [0.9, 0.95], [0, 2.1]], 8), color: pick(r, WALLS), at: M((r() < 0.5 ? -1 : 1) * R, k * 0.55, R * 0.4) });
  for (let i = 0; i < 4; i++) { const a = (r() - 0.5) * 1.6; b.panes.push({ m: M(Math.sin(a) * R * 0.9, k * (0.42 + i * 0.13), Math.cos(a) * R * 0.92, 0, a, 0, 0.8, 0.9, 1), seed: r(), tint: r() < 0.15 ? "#4dff9a" : "" }); }
  const f = (v: Vector3) => { const u = v.y / h; v.x += bend * u * u; };
  for (const p of b.panes) { const v = new Vector3().setFromMatrixPosition(p.m), x = v.x; f(v); p.m.premultiply(M(v.x - x, 0, 0)); }
  const geo = deform(mergeToy(b.parts), f);
  for (const p of b.parts) p.geo.dispose();
  return { geo, far: geo.clone(), panes: b.panes, pots: [[bend * 0.5 + R, k + 0.6, 0]] as V3[], glows: b.glows };
}

function arch(w = 0.5, h = 1.5, grow = 0) {
  const s = new Shape(), a = w + grow, t = h + grow;
  s.moveTo(-a, -grow); s.lineTo(-a, t * 0.62); s.quadraticCurveTo(-a * 0.9, t, 0, t); s.quadraticCurveTo(a * 0.9, t, a, t * 0.62); s.lineTo(a, -grow); s.closePath();
  return s;
}
/** All frames in one instanced draw, all panes in another. */
function windows(list: Pane[], q: Quality) {
  const ring = arch(0.5, 1.4, 0.1); ring.holes.push(new Path(arch(0.5, 1.4, -0.02).getPoints(q === 2 ? 3 : 2)));
  const outer = new ExtrudeGeometry(ring, { depth: 0.1, bevelEnabled: q === 2, bevelSize: 0.03, bevelThickness: 0.05, bevelSegments: 1, curveSegments: q === 2 ? 3 : 2, steps: 1 }), sill = new CapsuleGeometry(0.09, 1.2, 1, 5).rotateZ(Math.PI / 2);
  const frame = mergeToy([{ geo: outer, color: "#ffffff" }, { geo: sill, color: "#ffd9b0", at: M(0, -0.14, 0.12) }]);
  outer.dispose(); sill.dispose();
  const wood = [PALETTE.timber, "#8a5238", "#f3dcc0", "#5b3560", "#c98a52"], c = new Color();
  const frames: InstancedMesh[] = [];
  for (let a = -4; a < 110; a += 19) {
    const part = list.filter((p) => { const z = -p.m.elements[14]; return p.tint !== "bare" && z >= a && z < a + 19; }); if (!part.length) continue;
    const mesh = new InstancedMesh(frame, toy("#ffffff", { vertex: true }), part.length);
    part.forEach((p, i) => { mesh.setMatrixAt(i, p.m); mesh.setColorAt(i, c.set(wood[Math.floor(p.seed * 97) % wood.length])); });
    mesh.computeBoundingSphere(); mesh.userData.s = a + 9.5; frames.push(mesh);
  }
  const quad = new PlaneGeometry(1.04, 1.42).translate(0, 0.7, 0.05), g = new InstancedBufferGeometry();
  g.index = quad.index; g.setAttribute("position", quad.attributes.position); g.setAttribute("uv", quad.attributes.uv);
  const mats = new Float32Array(list.length * 16), info = new Float32Array(list.length * 4);
  list.forEach((p, i) => { p.m.toArray(mats, i * 16); c.set(p.tint && p.tint !== "bare" ? p.tint : ["#ffb347", "#ffc766", "#ff9a4a"][Math.floor(p.seed * 31) % 3]); info.set([c.r, c.g, c.b, p.seed], i * 4); });
  for (let k = 0; k < 4; k++) { const a = new Float32Array(list.length * 4); for (let i = 0; i < list.length; i++) a.set(mats.subarray(i * 16 + k * 4, i * 16 + k * 4 + 4), i * 4); g.setAttribute(`m${k}`, new InstancedBufferAttribute(a, 4)); }
  g.setAttribute("aInfo", new InstancedBufferAttribute(info, 4));
  g.instanceCount = list.length;
  const mat = new ShaderMaterial({
    uniforms: { uTime: time, uFog: { value: new Color(FOG.color) } },
    vertexShader: `attribute vec4 m0, m1, m2, m3, aInfo; varying vec2 vU; varying vec4 vI; varying float vZ;
void main(){ vU = uv; vI = aInfo; vec4 mv = modelViewMatrix * (mat4(m0, m1, m2, m3) * vec4(position, 1.)); vZ = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uTime; uniform vec3 uFog; varying vec2 vU; varying vec4 vI; varying float vZ; ${NOISE}
void main(){ vec2 p = vU - vec2(.5, .42); float s = vI.a;
  float fl = .9 + .1 * sin(uTime * (3. + s * 5.) + s * 60.) + .06 * sin(uTime * 13. + s * 90.);
  float g = 1. - smoothstep(.0, .75, length(p * vec2(1.1, .95)));
  vec3 c = mix(vI.rgb * vec3(.95, .55, .6), vI.rgb * vec3(1.5, 1.35, 1.1) + vec3(.22, .15, .05), g) * fl;
  c *= .92 + .16 * vnoise(vU * vec2(9., 5.) + s * 40.);
  // curtains, and now and then somebody moving about
  float drape = smoothstep(.30 + .06 * sin(vU.y * 9.), .34, abs(p.x) + (1. - vU.y) * .06); c = mix(c, c * vec3(.75, .38, .5), drape * step(.35, s));
  if (s > .72) { float x = p.x + .26 * sin(uTime * .35 + s * 80.); float body = min(length(vec2(x, p.y + .02) * vec2(1., .9)) - .13, length(vec2(x, p.y + .36) * vec2(.8, .7)) - .2); c = mix(c * vec3(.4, .22, .38), c, smoothstep(0., .03, body)); }
  float bars = min(abs(p.x - .015), abs(vU.y - .5)); c = mix(vec3(.17, .055, .10), c, smoothstep(.022, .034, bars));
  c = mix(c, uFog, smoothstep(30., 190., vZ) * .8);
  gl_FragColor = vec4(c * 1.12, 1.); ${OUT} }`,
  });
  const panes = new Mesh(g, mat); panes.frustumCulled = false;
  return { frames, panes, mat };
}

/** Shirts, socks and one alarming pair of bloomers, over the lane. */
function laundry(q: Quality) {
  const r = rng("laundry"), parts: Part[] = [], wear: Shape[] = [];
  const shirt = new Shape(); [[-0.3, 0], [-0.62, -0.25], [-0.48, -0.45], [-0.3, -0.32], [-0.34, -0.95], [0.34, -0.95], [0.3, -0.32], [0.48, -0.45], [0.62, -0.25], [0.3, 0]].forEach(([x, y], i) => shirt[i ? "lineTo" : "moveTo"](x, y)); wear.push(shirt);
  const sock = new Shape(); sock.moveTo(-0.13, 0); sock.lineTo(-0.13, -0.5); sock.bezierCurveTo(-0.16, -0.85, 0.42, -0.85, 0.4, -0.6); sock.bezierCurveTo(0.38, -0.5, 0.13, -0.52, 0.13, -0.4); sock.lineTo(0.13, 0); wear.push(sock);
  const bloom = new Shape(); bloom.moveTo(-0.4, 0); bloom.bezierCurveTo(-0.75, -0.6, -0.6, -0.85, -0.4, -0.85); bloom.lineTo(-0.12, -0.85); bloom.lineTo(0, -0.42); bloom.lineTo(0.12, -0.85); bloom.lineTo(0.4, -0.85); bloom.bezierCurveTo(0.6, -0.85, 0.75, -0.6, 0.4, 0); wear.push(bloom);
  const robe = new Shape(); robe.moveTo(-0.22, 0); robe.lineTo(-0.7, -0.6); robe.lineTo(-0.5, -0.72); robe.lineTo(-0.27, -0.45); robe.quadraticCurveTo(-0.36, -0.9, -0.5, -1.35); robe.quadraticCurveTo(0, -1.5, 0.5, -1.35); robe.quadraticCurveTo(0.36, -0.9, 0.27, -0.45); robe.lineTo(0.5, -0.72); robe.lineTo(0.7, -0.6); robe.lineTo(0.22, 0); wear.push(robe);
  const cloth = wear.map((s) => bevel(s, 0.03, 0.035, 4));
  for (const [s, y] of [[21, 8], [48.4, 7.9]] as const) {
    const a = beside(s - 0.8, -5), b = beside(s + 0.8, 5), yaw = Math.atan2(-(b.z - a.z), b.x - a.x), len = Math.hypot(b.x - a.x, b.z - a.z), at = M(a.x, 0, a.z, 0, yaw);
    const sag = (u: number) => y - Math.sin(Math.PI * u) * 1.0;
    parts.push({ geo: tube([0, 0.2, 0.4, 0.6, 0.8, 1].map((u) => [u * len, sag(u), 0] as V3), 0.035, 12, 4), color: PALETTE.cream, at });
    for (let i = 0; i < (q === 0 ? 4 : 7); i++) { const u = (i + 0.9) / (q === 0 ? 5 : 7.8); parts.push({ geo: cloth[Math.floor(r() * 4)], color: pick(r, [PALETTE.rose, PALETTE.cream, PALETTE.mint, PALETTE.sky, PALETTE.gold, PALETTE.orchid]), at: at.clone().multiply(M(u * len, sag(u) + 0.02, 0, 0, 0, (r() - 0.5) * 0.2, 1.05)) }); }
  }
  const mat = living("#ffffff", { vertex: true, side: 2 }, "washing", `float hang = clamp((7.1 - transformed.y) * .8 + .3, 0., 1.4); float ph = position.x * 1.3 + uTime * 1.7; transformed.z += sin(ph) * .16 * hang; transformed.x += sin(ph * .7 + 1.) * .05 * hang;`);
  const mesh = new Mesh(mergeToy(parts), mat);
  parts.forEach((p) => p.geo.dispose());
  return { mesh, mat };
}

/** A covered footbridge between two upper floors. */
function bridge(s: number, y: number, color: string, wall: string, q: Quality): { parts: Part[]; panes: Pane[] } {
  const a = beside(s, -5.6), b = beside(s, 5.6), yaw = Math.atan2(-(b.z - a.z), b.x - a.x), mid = streetAt(s), at = M(mid.x, y, mid.z, 0, yaw, 0.025), L = 12;
  const hump = (g: BufferGeometry) => deform(g, (v) => { v.y += 0.75 * (1 - Math.pow(v.x / 6, 2)) + Math.sin(v.x * 1.3) * 0.06; });
  const cut = (w: number, h: number, d: number) => { const n: BufferGeometry[] = []; for (let i = 0; i < 8; i++) n.push(box(w / 8 + 0.04, h, d, 0.09).translate((i - 3.5) * (w / 8), 0, 0)); const g = mergeGeometries(n)!; n.forEach((x) => x.dispose()); return hump(g); };
  const parts: Part[] = [{ geo: cut(L, 1.5, 1.9), color: wall, at: at.clone().multiply(M(0, 0.7, 0)) }, { geo: cut(L + 0.2, 0.24, 2.15), color: PALETTE.timber, at }];
  const roofGeo = hump(deform(bevel(courseShape(2.5, 1.35, -0.12, q === 0 ? 3 : 4), L + 0.3, 0.07).rotateY(Math.PI / 2).translate(-L / 2 - 0.15, 0, 0), () => {}));
  parts.push({ geo: roofGeo, color, at: at.clone().multiply(M(0, 1.45, 0)) });
  // braces underneath
  for (const k of [-1, 1]) parts.push({ geo: tube([[k * 5.4, -1.6, 0], [k * 4.4, -0.4, 0], [k * 2.6, 0.35, 0]], 0.17, 7, 6), color: PALETTE.timber, at });
  const panes: Pane[] = [];
  for (let i = -2; i <= 2; i++) for (const f of [1, -1]) panes.push({ m: at.clone().multiply(M(i * 1.55, 0.22 + 0.75 * (1 - Math.pow((i * 1.55) / 6, 2)), f * 0.96, 0, f > 0 ? 0 : Math.PI, 0, 0.72, 0.62, 1)), seed: (i + 3) * 0.13, tint: "" });
  return { parts, panes };
}

/** Barrels, crates, book stacks, squashes and lamp mushrooms against the walls. */
function clutter(q: Quality, glows: Glow[]): Part[] {
  const r = rng("clutter"), out: Part[] = [];
  const barrel = lathe([[0, 0], [0.34, 0], [0.45, 0.25], [0.47, 0.5], [0.44, 0.75], [0.35, 1], [0, 0.96]], 9), hoop = lathe([[0.44, -0.05], [0.5, 0], [0.44, 0.05]], 9), crate = box(0.85, 0.75, 0.85, 0.08), slat = box(0.95, 0.12, 0.95, 0.05);
  const cap = lathe([[0, -0.02], [0.34, -0.06], [0.42, 0.04], [0.3, 0.26], [0, 0.38]], 9), stem = lathe([[0.16, 0], [0.09, 0.2], [0.11, 0.5]], 6), squash = lathe([[0, 0.05], [0.2, 0], [0.44, 0.14], [0.42, 0.4], [0.18, 0.56], [0, 0.46]], 10), book = box(0.75, 0.16, 0.52, 0.05), leaf = ball(1, 8, 6);
  for (const side of [-1, 1] as const) for (let s = -9; s < 84; s += 1.7 + r() * 2.4) {
    const nearDoor = [14, 41, 69].some((x) => side < 0 && Math.abs(x - s) < 5) || [27, 55].some((x) => side > 0 && Math.abs(x - s) < 5);
    if (nearDoor) continue;
    const p = beside(s, side * (4.95 + r() * 0.25)), at = M(p.x, 0, p.z, 0, r() * 6, 0, 0.85 + r() * 0.35), put = (geo: BufferGeometry, color: ColorRepresentation, m = M()) => out.push({ geo, color, at: at.clone().multiply(m) });
    const kind = Math.floor(r() * 5);
    if (kind === 0) { put(barrel, "#a5653f"); put(hoop, PALETTE.brass, M(0, 0.25)); put(hoop, PALETTE.brass, M(0, 0.75)); if (r() < 0.6) put(squash, "#ff9a3c", M(0, 0.95)); }
    else if (kind === 1) { put(crate, "#b57a4c", M(0, 0.4)); put(slat, "#8a5238", M(0, 0.1)); put(slat, "#8a5238", M(0, 0.72)); put(book, PALETTE.teal, M(0, 0.88, 0, 0, 0.4)); put(book, PALETTE.rose, M(0.03, 1.04, 0, 0, 0.1)); }
    else if (kind === 2) for (let i = 0; i < 3; i++) { const h = [1.35, 0.9, 0.6][i], x = [0, 0.45, -0.4][i], hue = i === 1 ? "#59f2a0" : "#8ff0c4"; put(stem, PALETTE.cream, M(x, 0, i * 0.16, 0, 0, x * -0.25, h * 1.1, h * 1.3)); put(cap, hue, M(x * 1.2, 0.62 * h, i * 0.16, 0, 0, x * -0.3, h)); if (i < 2) glows.push({ x: p.x, y: 0.5 * h, z: p.z, size: 0.9, color: "#2fe08a", flicker: 0.3 }); }
    else if (kind === 3) { put(squash, "#ff8f4a", M(0, 0, 0, 0, 0, 0, 1.2)); put(squash, "#ffc53d", M(0.65, 0, 0.1, 0, 0, 0.1, 0.8)); put(squash, "#8fd07a", M(0.3, 0, 0.6, 0, 1, 0, 0.6)); }
    else { put(barrel, "#c2607a", M(0, 0, 0, 0, 0, 0, 0.9, 0.55, 0.9)); for (let i = 0; i < (q === 0 ? 3 : 6); i++) put(leaf, pick(r, ["#4fb87a", "#2f9a7a", "#6fcf8a"]), M(Math.sin(i * 1.2) * 0.26, 0.75 + (i % 3) * 0.26, Math.cos(i * 1.2) * 0.26, 0, 0, 0, 0.32)); put(leaf, PALETTE.rose, M(0.2, 1.15, 0.3, 0, 0, 0, 0.13)); put(leaf, PALETTE.gold, M(-0.25, 0.95, 0.38, 0, 0, 0, 0.12)); }
  }
  return out;
}

/** Garden walls and lollipop trees that flank the way in. */
function garden(q: Quality): Part[] {
  const r = rng("garden"), out: Part[] = [];
  for (const side of [-1, 1]) for (let i = 0; i < 6; i++) {
    const s = -2.5 - i * 3.1, p = beside(s, side * (6.6 + (i % 2) * 1.7 + r())), h = 2.6 + r() * 2.2, tint = pick(r, ["#2f9a86", "#4fb87a", "#3a86a8", "#7a5fc4", "#c85f98"]);
    out.push({ geo: tube([[0, 0, 0], [0.25 * side, h * 0.4, 0], [-0.2 * side, h * 0.75, 0], [0.1, h, 0]], 0.26, 6, 6, (u) => 1.3 - u * 0.6), color: PALETTE.timber, at: M(p.x, 0, p.z, 0, r() * 3) });
    for (let k = 0; k < (q === 0 ? 2 : 4); k++) { const a = r() * 6.3, g = deform(ball(1.1 + r() * 0.5, [9, 13, 24][q], [7, 9, 16][q]), (v) => { const n = 1 + 0.09 * Math.sin(v.x * 5 + k) * Math.sin(v.y * 5) + 0.05 * Math.sin(v.z * 7); v.multiplyScalar(n); }, true); out.push({ geo: g, color: shade(tint, 0.85 + k * 0.13), at: M(p.x + Math.cos(a) * 0.75, h + 0.1 + k * 0.55, p.z + Math.sin(a) * 0.75) }); }
  }
  return out;
}

const PLOTS: { side: -1 | 1; from: number; to: number; n: number }[] = [
  { side: -1, from: 1.2, to: 9, n: 2 }, { side: -1, from: 19, to: 36, n: 4 }, { side: -1, from: 46, to: 64, n: 4 }, { side: -1, from: 74, to: 87, n: 3 },
  { side: 1, from: 1.2, to: 22, n: 5 }, { side: 1, from: 32, to: 50, n: 4 }, { side: 1, from: 60, to: 87, n: 6 },
];

export function makeHouses(q: Quality): Actor & { /** Chooses detail for a camera at this point along the Row. */ near(s: number): void; pots: Chimney[]; glows: Glow[] } {
  const object = new Group(), r = rng("emberwick-7"), pots: Chimney[] = [], glows: Glow[] = [], panes: Pane[] = [], geos: { s: number; g: BufferGeometry; far: BufferGeometry }[] = [];
  const settle = (h: ReturnType<typeof tower>, s: number, off: number, plain = false) => {
    const p = beside(s, off), c = streetAt(s), at = M(p.x, 0, p.z, 0, Math.atan2(c.x - p.x, c.z - p.z) + (r() - 0.5) * 0.1), v = new Vector3();
    geos.push({ s, g: h.geo.applyMatrix4(at), far: h.far.applyMatrix4(at) });
    for (const w of h.panes) panes.push({ ...w, tint: plain && !w.tint ? "bare" : w.tint, m: w.m.premultiply(at) });
    for (const o of h.pots) { v.set(...o).applyMatrix4(at); pots.push({ x: v.x, y: v.y, z: v.z, hue: r() }); }
    for (const g of h.glows) { v.set(g.x, g.y, g.z).applyMatrix4(at); glows.push({ ...g, x: v.x, y: v.y, z: v.z }); }
  };
  let k = 0;
  for (const plot of PLOTS) {
    const span = (plot.to - plot.from) / plot.n;
    for (let i = 0; i < plot.n; i++, k++) settle(house(r, span * 0.94, 5.4, [2, 3, 2, 3, 3][k % 5], [1, 0, 2, 5, 3, 0, 4, 1][k % 8], q), plot.from + span * (i + 0.5), plot.side * (5.15 + r() * 0.45));
  }
  const step = q === 0 ? 11 : 7.2;
  for (const side of [-1, 1]) for (let s = 6; s < 104; s += step + r() * 2) settle(tower(r, 3.4 + r() * 1.8, 14 + r() * 8 + (s > 86 ? 3 : 0), q), s, side * (s > 86 ? 9.5 + r() * 3 : 14 + r() * 3.5), true);
  const extra: Part[] = [...clutter(q, glows), ...garden(q)];
  for (const [s, y, c, w] of [[33.9, 7.4, "#c24f6a", "#f0b04e"], [62, 8.1, "#2f7f92", "#d86aa0"]] as const) { const b = bridge(s, y, c, w, q); extra.push(...b.parts); panes.push(...b.panes); }
  // Chunks along the lane: what is behind costs nothing, and what is far away is simpler.
  const paint = toy("#ffffff", { vertex: true }), blocks: { mesh: Mesh; near: BufferGeometry; far: BufferGeometry; s: number }[] = [], small: { o: Object3D; s: number }[] = [];
  const join = (list: BufferGeometry[]) => { const g = mergeGeometries(list)!; list.forEach((x) => x.dispose()); g.computeBoundingSphere(); return g; };
  for (let a = 0; a < 110; a += 16) {
    const part = geos.filter((e) => e.s >= a && e.s < a + 16); if (!part.length) continue;
    const near = join(part.map((e) => e.g)), far = join(part.map((e) => e.far)), mesh = new Mesh(near, paint); mesh.receiveShadow = true;
    blocks.push({ mesh, near, far, s: a + 8 }); object.add(mesh);
  }
  const where = (m: Matrix4 | undefined) => -(m?.elements[14] ?? 0), used = new Set(extra.map((p) => p.geo));
  for (let a = -24; a < 96; a += 20) { const part = extra.filter((p) => { const s = where(p.at); return s >= a && s < a + 20; }); if (part.length) { const m = new Mesh(mergeToy(part), paint); object.add(m); small.push({ o: m, s: a + 10 }); } }
  used.forEach((g) => g.dispose());
  const w = windows(panes, q), wash = laundry(q);
  object.add(...w.frames, w.panes, wash.mesh);
  w.frames.forEach((f) => small.push({ o: f, s: f.userData.s as number }));
  const own: Material[] = [w.mat, wash.mat];
  const reach = [20, 34, 80][q], crisp = [-5, 3, 60][q];
  return {
    object, pots, glows, update() {},
    near(s) { for (const b of blocks) b.mesh.geometry = b.s - s < crisp ? b.near : b.far; for (const b of small) b.o.visible = b.s - s < reach; },
    dispose() { sweep(object, own); for (const b of blocks) { b.near.dispose(); b.far.dispose(); } w.frames.forEach((f) => f.dispose()); },
  };
}
