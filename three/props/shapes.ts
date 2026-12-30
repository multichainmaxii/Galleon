/** Soft, chunky building blocks shared by the wands and pets. */
import {
  BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, ExtrudeGeometry, LatheGeometry, Shape, SphereGeometry, SplineCurve,
  TorusGeometry, Vector2, Vector3, type ColorRepresentation,
} from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type Vec = readonly [number, number, number];
export type Paint = ColorRepresentation | ((p: Vector3, n: Vector3, out: Color) => void);

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const smooth = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Vertical gradient between two colours, in the piece's own space. */
export function fade(low: ColorRepresentation, high: ColorRepresentation, y0: number, y1: number, axis: "x" | "y" | "z" = "y"): Paint {
  const a = new Color(low), b = new Color(high);
  return (p, _n, out) => { out.copy(a).lerp(b, smooth(y0, y1, p[axis])); };
}

export const ball = (r: number, seg: number, sx = 1, sy = 1, sz = 1): BufferGeometry =>
  new SphereGeometry(r, Math.max(6, Math.round(seg)), Math.max(4, Math.round(seg * 0.7))).scale(sx, sy, sz);
/** Part of a ball around +Z. */
export const cap = (r: number, theta: number, seg: number, rows = 3): BufferGeometry =>
  new SphereGeometry(r, Math.max(8, Math.round(seg)), rows, 0, Math.PI * 2, 0, theta).rotateX(Math.PI / 2);
export const ring = (r: number, thick: number, seg: number, round = 6, arc = Math.PI * 2): BufferGeometry =>
  new TorusGeometry(r, thick, Math.max(4, round), Math.max(8, Math.round(seg)), arc);

/** Push points around by hand, then smooth the surface again. */
export function sculpt(geo: BufferGeometry, fn: (p: Vector3) => void): BufferGeometry {
  geo.deleteAttribute("uv");
  geo.deleteAttribute("normal");
  const g = mergeVertices(geo, 1e-5);
  geo.dispose();
  const at = g.attributes.position, p = new Vector3();
  for (let i = 0; i < at.count; i++) { p.fromBufferAttribute(at, i); fn(p); at.setXYZ(i, p.x, p.y, p.z); }
  g.computeVertexNormals();
  return g;
}

/** Turned shape through [radius, y] points, bottom to top. */
export function turned(points: readonly (readonly [number, number])[], seg: number, samples = 0): BufferGeometry {
  const v = points.map(([x, y]) => new Vector2(x, y));
  const line = samples ? new SplineCurve(v).getPoints(samples).map((p) => p.set(Math.max(0, p.x), p.y)) : v;
  return new LatheGeometry(line, Math.max(6, Math.round(seg)));
}

/** A tube through points with its own thickness along the way and round ends. squash flattens the section. */
export function taper(points: readonly Vec[], radii: readonly number[], along: number, around: number, squash = 1): BufferGeometry {
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, "centripetal");
  const len = curve.getLength(), last = radii.length - 1;
  const rad = (u: number) => { const x = clamp01(u) * last, i = Math.min(last - 1, Math.floor(x)), f = x - i; return mix(radii[i], radii[i + 1], f * f * (3 - 2 * f)); };
  const n = Math.max(3, Math.round(along)), m = Math.max(4, Math.round(around));
  const stops: [number, number][] = [];
  const r0 = Math.min(radii[0], len * 0.3), r1 = Math.min(radii[last], len * 0.3);
  const caps = 3;
  for (let k = 0; k < caps; k++) { const a = (k / caps) * Math.PI / 2; stops.push([(r0 * (1 - Math.cos(a))) / len, Math.sin(a)]); }
  for (let i = 0; i <= n; i++) stops.push([mix(r0 / len, 1 - r1 / len, i / n), 1]);
  for (let k = caps - 1; k >= 0; k--) { const a = (k / caps) * Math.PI / 2; stops.push([1 - (r1 * (1 - Math.cos(a))) / len, Math.sin(a)]); }
  const pos: number[] = [], idx: number[] = [];
  const T = new Vector3(), N = new Vector3(), B = new Vector3(), P = new Vector3();
  curve.getTangentAt(0, T);
  N.set(0, 0, 1); if (Math.abs(T.z) > 0.9) N.set(1, 0, 0);
  for (const [u, c] of stops) {
    curve.getPointAt(clamp01(u), P); curve.getTangentAt(clamp01(u), T);
    N.addScaledVector(T, -N.dot(T)).normalize(); B.crossVectors(T, N);
    const r = Math.max(rad(u) * c, 1e-5);
    for (let j = 0; j < m; j++) {
      const a = (j / m) * Math.PI * 2, x = Math.cos(a) * r * squash, y = Math.sin(a) * r;
      pos.push(P.x + N.x * x + B.x * y, P.y + N.y * x + B.y * y, P.z + N.z * x + B.z * y);
    }
  }
  for (let i = 0; i < stops.length - 1; i++) for (let j = 0; j < m; j++) {
    const a = i * m + j, b = i * m + ((j + 1) % m), c = a + m, d = b + m;
    idx.push(a, b, c, b, d, c);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A flat shape with soft edges, centred on z. */
export function cutout(shape: Shape, depth: number, bevel: number, curve = 6, bevels = 2): BufferGeometry {
  return new ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: bevels, curveSegments: curve }).translate(0, 0, -depth / 2);
}
export function starShape(r: number, inner = 0.5, points = 5): Shape {
  const s = new Shape();
  for (let i = 0; i < points * 2; i++) {
    const a = (i / points) * Math.PI + Math.PI / 2, d = i % 2 ? r * inner : r;
    if (i) s.lineTo(Math.cos(a) * d, Math.sin(a) * d); else s.moveTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  s.closePath();
  return s;
}
/** Coin facing +Y with a raised rim. */
export const coin = (r: number, h: number, seg: number): BufferGeometry =>
  turned([[0, -h * 0.5], [r, -h * 0.35], [r * 0.97, h * 0.5], [r * 0.8, h * 0.62], [r * 0.68, h * 0.2], [0, h * 0.5]], seg);
/** Pointed leaf or feather lying along +Y, face to +Z. */
export function leaf(len: number, wide: number, thick: number, seg: number, curl = 0.25): BufferGeometry {
  return sculpt(ball(1, seg), (p) => {
    const v = (p.y + 1) / 2, w = Math.pow(Math.sin(Math.PI * Math.pow(v, 0.72)), 0.8);
    const x = Math.sign(p.x) * Math.pow(Math.abs(p.x), 0.9) * wide * (w * 0.75 + 0.25);
    p.set(x, v * len, p.z * thick - curl * len * v * v + Math.abs(x) * 0.35);
  });
}
