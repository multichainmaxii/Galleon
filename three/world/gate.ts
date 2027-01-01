import { BoxGeometry, CircleGeometry, CylinderGeometry, ExtrudeGeometry, Group, Matrix4, Mesh, Path, Shape, TorusGeometry, Vector3, type BufferGeometry } from "three";
import { rng } from "@/lib/look";
import type { Actor, Quality } from "../contracts";
import { streetAt } from "../path";
import { lamps } from "../surface";
import { mergeToy, toy, type Mat, type Part } from "../toy";
import { ball, box, grounded, lathe, M, makeGlows, sweep, tube, type V3 } from "./kit";
import { lanternGlass, lanternParts, makeFlames, makePanes } from "./lamps";

const P = Math.PI;
/** Roman capitals cut as flat pieces, one unit high: thick stems, hairlines and bracketed feet. */
type Piece = Shape;
const poly = (...p: number[]): Piece => { const s = new Shape(); s.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) s.lineTo(p[i], p[i + 1]); s.closePath(); return s; };
const bar = (x0: number, y0: number, x1: number, y1: number) => poly(x0, y0, x1, y0, x1, y1, x0, y1);
const foot = (x: number, half: number, top = false) => { const y = (v: number) => (top ? 1 - v : v), p = [x - half, y(0), x + half, y(0), x + half, y(0.035), x + half * 0.5, y(0.085), x - half * 0.5, y(0.085), x - half, y(0.035)]; return poly(...p); };
const ring = (cx: number, rx: number, ix: number, iy: number, a = 0, b = P * 2): Piece => {
  const s = new Shape();
  if (b - a > 6.2) { s.absellipse(cx, 0.5, rx, 0.52, 0, P * 2, false); const h = new Path(); h.absellipse(cx, 0.5, ix, iy, 0, P * 2, true); s.holes.push(h); return s; }
  const n = 16, at = (i: number, x: number, y: number): [number, number] => { const t = a + ((b - a) * i) / n; return [cx + Math.cos(t) * x, 0.5 + Math.sin(t) * y]; };
  s.moveTo(...at(0, rx, 0.52)); for (let i = 1; i <= n; i++) s.lineTo(...at(i, rx, 0.52)); for (let i = n; i >= 0; i--) s.lineTo(...at(i, ix, iy)); s.closePath(); return s;
};
const E = [bar(0.1, 0, 0.27, 1), foot(0.18, 0.18), foot(0.18, 0.18, true)];
/** A half-round bowl on a stem, for B and R. */
const bowl = (y0: number, y1: number, r: number): Piece[] => { const s = new Shape(), n = 12, cy = (y0 + y1) / 2, h = (y1 - y0) / 2, pt = (i: number, x: number, y: number): [number, number] => { const t = -P / 2 + (P * i) / n; return [0.3 + Math.cos(t) * x, cy + Math.sin(t) * y]; }; s.moveTo(0.24, y0); for (let i = 0; i <= n; i++) s.lineTo(...pt(i, r, h)); s.lineTo(0.24, y1); s.lineTo(0.24, y1 - 0.06); for (let i = n; i >= 0; i--) s.lineTo(...pt(i, r - 0.16, h - 0.06)); s.lineTo(0.24, y0 + 0.06); s.closePath(); return [s]; };
const LETTERS: Record<string, { w: number; p: Piece[] }> = {
  D: { w: 0.92, p: [...E, ring(0.3, 0.6, 0.42, 0.455, -P / 2, P / 2)] },
  I: { w: 0.38, p: [bar(0.105, 0, 0.275, 1), foot(0.19, 0.19), foot(0.19, 0.19, true)] },
  A: { w: 0.98, p: [poly(0.12, 0, 0.19, 0, 0.5, 0.92, 0.44, 1.02), poly(0.44, 1.02, 0.54, 1.02, 0.9, 0, 0.71, 0), bar(0.24, 0.3, 0.76, 0.365), foot(0.15, 0.15), foot(0.81, 0.18)] },
  G: { w: 0.96, p: [ring(0.5, 0.48, 0.3, 0.455, P * 0.24, P * 1.72), bar(0.7, 0.06, 0.87, 0.44), foot(0.785, 0.12), poly(0.6, 0.4, 0.97, 0.4, 0.97, 0.45, 0.6, 0.45), poly(0.8, 0.98, 0.86, 0.98, 0.86, 0.7, 0.82, 0.7)] },
  M: { w: 1.18, p: [bar(0.13, 0, 0.19, 1), poly(0.1, 1, 0.29, 1, 0.65, 0.1, 0.58, 0), poly(0.9, 1, 0.96, 1, 0.62, 0, 0.58, 0.06), bar(0.89, 0, 1.06, 1), foot(0.16, 0.15), foot(0.975, 0.18), foot(0.13, 0.13, true), foot(1.0, 0.16, true)] },
  B: { w: 0.8, p: [...E, ...bowl(0.52, 1.0, 0.36), ...bowl(0.0, 0.54, 0.44)] },
  R: { w: 0.92, p: [...E, ...bowl(0.48, 1.0, 0.42), poly(0.36, 0.52, 0.55, 0.52, 0.93, 0, 0.72, 0), foot(0.83, 0.12)] },
  W: { w: 1.36, p: [poly(0.06, 1, 0.25, 1, 0.52, 0.12, 0.44, 0), poly(0.62, 1, 0.68, 1, 0.48, 0, 0.44, 0.04), poly(0.56, 1, 0.75, 1, 1.0, 0.12, 0.92, 0), poly(1.17, 1, 1.24, 1, 0.96, 0, 0.92, 0.04), foot(0.16, 0.17, true), foot(0.65, 0.16, true), foot(1.2, 0.14, true)] },
  C: { w: 0.9, p: [ring(0.5, 0.48, 0.3, 0.455, P * 0.24, P * 1.76), poly(0.79, 0.98, 0.85, 0.98, 0.85, 0.7, 0.81, 0.7)] },
  K: { w: 0.96, p: [...E, poly(0.72, 1, 0.8, 1, 0.33, 0.46, 0.27, 0.5), poly(0.38, 0.6, 0.52, 0.68, 0.95, 0, 0.74, 0), foot(0.77, 0.14, true), foot(0.85, 0.13)] },
  O: { w: 1.0, p: [ring(0.5, 0.49, 0.31, 0.46)] },
  N: { w: 1.0, p: [bar(0.13, 0, 0.2, 1), bar(0.8, 0, 0.87, 1), poly(0.08, 1, 0.27, 1, 0.87, 0, 0.8, -0.03), foot(0.165, 0.15), foot(0.835, 0.15, true), foot(0.12, 0.12, true)] },
  L: { w: 0.74, p: [...E, poly(0.2, 0, 0.66, 0, 0.73, 0.27, 0.68, 0.27, 0.58, 0.07, 0.2, 0.07)] },
  E: { w: 0.76, p: [...E, poly(0.2, 0, 0.67, 0, 0.74, 0.25, 0.69, 0.25, 0.59, 0.07, 0.2, 0.07), poly(0.2, 1, 0.68, 1, 0.68, 0.77, 0.635, 0.77, 0.57, 0.93, 0.2, 0.93), bar(0.2, 0.485, 0.52, 0.545), poly(0.5, 0.4, 0.55, 0.4, 0.55, 0.63, 0.5, 0.63)] },
  Y: { w: 0.96, p: [poly(0.08, 1, 0.28, 1, 0.57, 0.46, 0.4, 0.46), poly(0.78, 1, 0.86, 1, 0.57, 0.44, 0.5, 0.48), bar(0.4, 0, 0.57, 0.48), foot(0.485, 0.18), foot(0.18, 0.18, true), foot(0.82, 0.14, true)] },
};
const NAME = "EMBERWICK ROW";

/**
 * The way in: an old wall of soot-dark brick with worn limestone corners, an arch of cut bricks, the name in
 * gilt on dark oak, and a great bronze bell under its own small roof. Front faces +Z.
 */
export function makeGate(q: Quality): Actor {
  const r = rng("gate"), parts: Part[] = [], level: Part[] = [], letters: Part[] = [], object = new Group(), p = streetAt(0);
  const put = (geo: BufferGeometry, color: string, mat: Mat, at: Matrix4 = M()) => parts.push({ geo, color, mat, at });
  // Level timbers are built standing up and laid down as one mesh, so their grain runs along them.
  const lay = new Matrix4().makeRotationZ(P / 2), beam = (geo: BufferGeometry, color: string, at: Matrix4, mat: Mat = "timber") => level.push({ geo, color, mat, at: lay.clone().multiply(at) });
  const fine = q > 0, stone = (w: number, h: number, d: number, b = 0.03) => (fine ? box(w, h, d, b) : new BoxGeometry(w, h, d)), limes = ["#77705f", "#6a6558", "#807866", "#5f5b53"], reds = ["#493b35", "#3d332f", "#54443c", "#352d2a", "#4b433d"];
  const any = (a: string[]) => a[Math.floor(r() * a.length)];

  const HALF = 4.05, SPRING = 2.75, CROWN = 5, R = (HALF ** 2 + (CROWN - SPRING) ** 2) / (2 * (CROWN - SPRING)), CY = CROWN - R, A = Math.asin(HALF / R), D = 1.1;
  const wall = new Shape(); wall.moveTo(-6.5, 0); wall.lineTo(-HALF, 0); wall.lineTo(-HALF, SPRING); wall.absarc(0, CY, R, P / 2 + A, P / 2 - A, true); wall.lineTo(HALF, 0); wall.lineTo(6.5, 0);
  for (const [x, y] of [[6.5, 5.7], [5.2, 5.8], [5.2, 6.35], [3.75, 6.42], [3.75, 7.0], [-3.7, 7.05], [-3.7, 6.48], [-5.2, 6.4], [-5.2, 5.86], [-6.5, 5.78]]) wall.lineTo(x, y);
  put(new ExtrudeGeometry(wall, { depth: D, bevelEnabled: false, curveSegments: fine ? 30 : 16 }), "#443833", "brick", M(0, 0, -D / 2));
  // two rings of cut bricks around the arch, and a limestone key
  for (const [ring0, len, size] of [[0, 0.34, 0.135], [1, 0.22, 0.2]] as const) {
    const rad = R + (ring0 ? 0.36 + len / 2 : len / 2), n = Math.round((2 * A * rad) / size), step = (2 * A) / n;
    for (let i = 0; i < n; i++) { const a = -A + (i + 0.5) * step; if (Math.abs(a) < 0.055) continue; put(new BoxGeometry(size * 0.9, len, D + 0.12 + r() * 0.05 - ring0 * 0.05), any(reds), "plain", M(Math.sin(a) * rad, CY + Math.cos(a) * rad, 0, 0, (r() - 0.5) * 0.02, -a + (r() - 0.5) * 0.02)); }
  }
  put(deform4(stone(0.52, 0.86, D + 0.3, 0.035)), "#8a8271", "rock", M(0, CROWN + 0.37, 0));
  // quoins, footings, sills of the springing, and the coping, each stone a little out of true
  for (const s of [-1, 1]) {
    for (let y = 0.34, i = 0; y < SPRING - 0.05; i++) { const h = 0.29 + r() * 0.07, w = i % 2 ? 0.42 : 0.7; put(stone(w, h - 0.022, D + 0.13 + (r() - 0.5) * 0.04), any(limes), "rock", M(s * (HALF + w / 2 - 0.05), y + h / 2, 0, 0, (r() - 0.5) * 0.015, (r() - 0.5) * 0.012)); y += h; }
    for (let y = 0.34, i = 0; y < 5.5; i++) { const h = 0.32 + r() * 0.08, w = i % 2 ? 0.38 : 0.62; put(stone(w, h - 0.022, D + 0.12), any(limes), "rock", M(s * (6.55 - w / 2), y + h / 2, 0, 0, 0, (r() - 0.5) * 0.012)); y += h; }
    put(stone(0.86, 0.2, D + 0.34), "#8f8675", "rock", M(s * (HALF + 0.3), SPRING + 0.06, 0)); put(stone(0.74, 0.1, D + 0.24), "#7c7566", "rock", M(s * (HALF + 0.27), SPRING - 0.09, 0));
    put(stone(2.72, 0.24, D + 0.44), "#6a655b", "rock", M(s * 5.28, 0.1, 0, 0, 0, s * 0.006)); put(stone(2.6, 0.2, D + 0.28), "#747063", "rock", M(s * 5.28, 0.27, 0));
    // an iron tie plate, a hinge pin that lost its gate, and an old bell pull
    for (const a of [0.78, -0.78]) put(new BoxGeometry(0.075, 0.72, 0.035), "#37302c", "iron", M(s * 5.75, 4.55, D / 2 + 0.03, 0, 0, a)); put(ball(0.07, 8, 6), "#37302c", "iron", M(s * 5.75, 4.55, D / 2 + 0.06, 0, 0, 0, 1, 1, 0.6));
    for (const y of [0.9, 2.25]) put(tube([[0, 0, 0], [0, 0, 0.16], [0, 0.03, 0.2], [0, 0.16, 0.2]], 0.026, 7, 6), "#37302c", "iron", M(s * (HALF + 0.2), y, D / 2 + 0.05));
  }
  for (const [x0, x1, y] of [[-6.62, -5.12, 5.8], [-5.28, -3.62, 6.44], [-3.82, 3.86, 7.03], [3.68, 5.3, 6.39], [5.12, 6.62, 5.76]]) for (let x = x0; x < x1 - 0.1;) {
    const w = Math.min(x1 - x, 0.55 + r() * 0.4); put(stone(w - 0.015, 0.17, D + 0.34 + (r() - 0.5) * 0.06, 0.035), any(limes), "rock", M(x + w / 2, y + 0.08 + (r() - 0.5) * 0.02, 0, (r() - 0.5) * 0.02, (r() - 0.5) * 0.02, (r() - 0.5) * 0.025));
    if (fine && r() < 0.7) put(ball(0.1, 7, 4), any(["#3d4430", "#454a33", "#353c2c"]), "fur", M(x + r() * w, y + 0.165, (r() - 0.5) * D, 0, r() * 3, 0, 1.2 + r() * 1.7, 0.3, 1 + r()));
    x += w;
  }
  // bricks that have crept out of the face, and holes where some fell
  if (fine) for (let i = 0; i < 110; i++) { const x = (r() - 0.5) * 12.4, y = 0.5 + Math.round(r() * 58) * 0.107; if (Math.hypot(x, y - CY) < R + 0.75 && Math.abs(x) < HALF + 0.7 || y > 6.6 - Math.max(0, Math.abs(x) - 3.6) * 0.7 || (Math.abs(x) < 3.7 && y > 5.7) || Math.abs(x) > 5.95) continue; put(new BoxGeometry(0.28, 0.095, 0.1), r() < 0.2 ? "#1d1917" : any(reds), "plain", M(x, y, D / 2 + (r() < 0.6 ? 0.0 : -0.015), 0, (r() - 0.5) * 0.05, (r() - 0.5) * 0.04)); }

  // The name board: three oak planks in a moulded frame, on iron brackets, over the crown of the arch.
  const SY = 6.28, BW = 6.1;
  [[-0.31, 0.3], [0, 0.3], [0.305, 0.29]].forEach(([dy, h], i) => beam(stone(BW + (r() - 0.5) * 0.04, h, 0.09, 0.012), ["#2e231c", "#33261d", "#2a201a"][i], M(0, SY + dy, 0.82 + (i % 2) * 0.012, 0, 0, (r() - 0.5) * 0.004)));
  for (const s of [-1, 1]) {
    beam(stone(BW + 0.3, 0.11, 0.17, 0.02), "#4a3324", M(0, SY + s * 0.51, 0.84, 0, 0, 0.002)); if (fine) beam(new BoxGeometry(BW + 0.06, 0.022, 0.02), "#a87b3c", M(0, SY + s * 0.435, 0.878), "brass");
    put(stone(0.12, 1.1, 0.18, 0.02), "#4a3324", "timber", M(s * (BW / 2 + 0.05), SY, 0.84)); put(ball(0.075, 10, 7), "#a87b3c", "brass", M(s * (BW / 2 + 0.05), SY + 0.63, 0.84));
    for (const x of [1.05, 2.75]) { put(new BoxGeometry(0.075, 1.16, 0.03), "#2b2d30", "iron", M(s * x, SY, 0.76)); put(tube([[0, -0.78, 0.02], [0, -0.74, 0.16], [0, -0.6, 0.24], [0, -0.52, 0.22]], 0.022, 8, 6), "#2b2d30", "iron", M(s * x, SY, 0.55)); put(new BoxGeometry(0.05, 0.05, 0.3), "#2b2d30", "iron", M(s * x, SY + 0.52, 0.68)); }
  }
  const size = 0.43, gap = 0.13, space = 0.42, total = [...NAME].reduce((n, c) => n + (c === " " ? space : LETTERS[c].w + gap), -gap); let x = (-total * size) / 2;
  [...NAME].forEach((c, i) => {
    if (c === " ") { x += space * size; return; }
    const at = M(x, SY - size / 2 + Math.sin(i * 2.3) * 0.006, 0.872, 0, 0, Math.sin(i * 1.7) * 0.008, size, size, size);
    for (const s of LETTERS[c].p) letters.push({ geo: new ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: fine, bevelSize: 0.008, bevelThickness: 0.022, bevelSegments: 1, curveSegments: q === 2 ? 22 : 13, steps: 1 }), color: "#d0a04a", mat: "brass", at });
    x += (LETTERS[c].w + gap) * size;
  });

  // The bellcote: oak posts and braces, and a slate roof laid slate by slate.
  const base = 7.18;
  for (const s of [-1, 1]) for (const z of [-0.42, 0.42]) { put(stone(0.17, 2.0, 0.17, 0.015), "#4a3324", "timber", M(s * 0.98, base + 0.98, z, 0, 0, s * 0.02)); put(stone(0.1, 0.72, 0.1, 0.01), "#3b2a1f", "timber", M(s * 0.76, base + 1.66, z, 0, 0, s * 0.72)); }
  for (const z of [-0.42, 0.42]) { beam(stone(2.5, 0.17, 0.19, 0.015), "#4a3324", M(0, base + 2.0, z)); beam(stone(2.35, 0.17, 0.21, 0.015), "#3b2a1f", M(0, base + 0.07, z)); for (const s of [-1, 1]) for (const y of [0.07, 2]) put(new CylinderGeometry(0.018, 0.018, 0.26, 6).rotateX(P / 2), "#6a4c34", "plain", M(s * 0.98, base + y, z)); }
  for (const s of [-1, 1]) {
    const pitch = 0.86, L = 1.72; put(new BoxGeometry(L, 0.05, 1.5), "#2e231c", "plain", M(s * 0.6, base + 2.56, 0, 0, 0, -s * pitch));
    const rows = fine ? 8 : 4, cols = fine ? 7 : 4; for (let i = 0; i < rows; i++) for (let j = 0; j <= cols; j++) {
      const along = -L / 2 + (i + 0.35) * (L / rows), w = (1.62 / cols) * (0.88 + r() * 0.08), z = -0.81 + (j + (i % 2) * 0.5) * (1.62 / cols); if (z > 0.86) continue;
      put(new BoxGeometry((L / rows) * 1.5, 0.022, w), any(["#3a4048", "#343a42", "#424850", "#3d4144"]), "slate", M(s * 0.6, base + 2.56, 0, 0, 0, -s * pitch).multiply(M(s * along, 0.045 + r() * 0.012, z, 0, (r() - 0.5) * 0.07, s * (0.045 + r() * 0.02))));
    }
  }
  for (let i = 0; i < 5; i++) put(stone(0.24, 0.12, 0.36, 0.03), "#4a4640", "slate", M(0, base + 3.23 - Math.sin((i / 4) * P) * 0.025, -0.68 + i * 0.34));
  put(lathe([[0, 0], [0.03, 0.02], [0.02, 0.3], [0.05, 0.34], [0.05, 0.4], [0.015, 0.44], [0.01, 0.8], [0, 0.82]], 7), "#2b2d30", "iron", M(0, base + 3.26, 0)); put(new BoxGeometry(0.62, 0.02, 0.014), "#2b2d30", "iron", M(0, base + 3.85, 0, 0, 0.5)); put(new ExtrudeGeometry(poly(0, 0, 0.26, 0.09, 0.26, -0.09), { depth: 0.012, bevelEnabled: false }), "#2b2d30", "iron", M(0.24, base + 3.85, -0.13, 0, 0.5));

  // Handbills pasted and nailed at eye level, long since rained on.
  for (const [bx, by, w, h, a, c] of [[-4.98, 1.75, 0.36, 0.5, 0.04, "#9d8f6f"], [-5.4, 1.62, 0.3, 0.38, -0.07, "#8a7d62"], [-5.2, 2.22, 0.42, 0.28, 0.02, "#a3956f"], [5.12, 1.8, 0.38, 0.52, -0.03, "#96886a"]] as const) {
    put(stone(w, h, 0.012, 0.004), c, "paper", M(bx, by, D / 2 + 0.07, -0.02, 0.03, a)); for (const s of [-1, 1]) put(ball(0.011, 5, 4), "#2b2d30", "iron", M(bx + s * w * 0.4, by + h * 0.43, D / 2 + 0.085));
    if (fine) for (let i = 0; i < 6; i++) put(new BoxGeometry(w * (i ? 0.52 + r() * 0.24 : 0.7), i ? 0.012 : 0.045, 0.004), "#3a3026", "plain", M(bx, by + h * (0.3 - i * 0.11), D / 2 + 0.079, -0.02, 0.03, a));
  }
  // Ivy that has got into the left shoulder.
  if (fine) for (let i = 0; i < (q === 2 ? 760 : 460); i++) { const u = r(), x0 = -6.45 + u * u * 2.6, y0 = 5.95 - r() * (2.9 - u * 2.4) + (x0 > -5.2 ? 0.5 : 0); if (x0 > -HALF - 0.1 && y0 < 5.4) continue; put(new CircleGeometry(0.068, 5), any(["#27301f", "#2f3824", "#363c26", "#3c3a26"]), "plain", M(x0, y0, D / 2 + 0.06 + r() * 0.1, (r() - 0.5) * 1.3 - 0.4, (r() - 0.5) * 1.3, r() * 6, 0.7 + r() * 0.7)); }

  // Two lanterns on swan necks light the name; two more hang beside the arch.
  const hearts: Matrix4[] = [];
  for (const s of [-1, 1]) {
    put(tube([[s * 3.98, 7.0, 0.6], [s * 3.98, 7.3, 0.85], [s * 3.95, 7.42, 1.35], [s * 3.95, 7.28, 1.62]], 0.024, fine ? 16 : 8, 6), "#2b2d30", "iron");
    put(tube([[0, 0.55, 0.55], [0, 0.72, 0.8], [0, 0.78, 1.05], [0, 0.72, 1.1]], 0.026, fine ? 14 : 7, 6), "#2b2d30", "iron", M(s * 4.95, 2.72, 0)); put(stone(0.16, 0.5, 0.05, 0.015), "#2b2d30", "iron", M(s * 4.95, 3.2, 0.6)); put(tube([[0, 0.02, 0.6], [0, 0.18, 0.82], [0, 0.44, 0.88], [0, 0.62, 0.78]], 0.015, 10, 5), "#2b2d30", "iron", M(s * 4.95, 2.92, 0));
    hearts.push(M(s * 3.95, 6.5, 1.62, 0, 0.1 * s, 0, 0.95), M(s * 4.95, 2.66, 1.1, 0, 0.05, 0, 1.05));
  }
  for (const h of hearts) parts.push(...lanternParts(h, fine));

  // The bell, cast thick, with its bands and its oak headstock.
  const bell: Part[] = [
    { geo: lathe([[0, -0.1], [0.28, -0.16], [0.36, -0.5], [0.5, -0.86], [0.6, -1.04], [0.655, -1.03], [0.65, -0.98], [0.56, -0.86], [0.545, -0.82], [0.52, -0.8], [0.445, -0.6], [0.43, -0.58], [0.42, -0.56], [0.37, -0.26], [0.355, -0.24], [0.35, -0.2], [0.33, -0.16], [0.27, -0.05], [0.13, 0], [0, 0]], [16, 26, 40][q]), color: "#94774a", mat: "brass", at: M(0, -0.2, 0) },
    { geo: new TorusGeometry(0.1, 0.035, 6, 12), color: "#5d4a2e", mat: "brass", at: M(0, -0.14, 0) }, { geo: lathe([[0, -0.95], [0.05, -0.95], [0.11, -0.86], [0.1, -0.78], [0.025, -0.7], [0.03, 0.1], [0, 0.12]], 8), color: "#2b2d30", mat: "iron", at: M(0, -0.45, 0) },
    { geo: box(0.3, 0.22, 0.96, 0.025), color: "#3b2a1f", mat: "timber", at: M(0, 0.02, 0) }, ...[-0.12, 0.12].map((z): Part => ({ geo: new BoxGeometry(0.33, 0.25, 0.05), color: "#2b2d30", mat: "iron", at: M(0, 0.02, z) })),
  ];
  const skin = toy("#ffffff", { vertex: true, paint: 1 }), gilt = toy("#ffffff", { vertex: true, glow: "#7d5a1e", glowPower: 0.32, rough: 0.34, paint: 0.3 });
  const flatBeams = new Mesh(mergeToy(level), skin), clapper = new Mesh(mergeToy(bell), skin), meshes = [new Mesh(grounded(mergeToy(parts), 1.1, 0.42), skin), flatBeams, clapper, new Mesh(mergeToy(letters), gilt)];
  flatBeams.rotation.z = -P / 2; clapper.position.set(0, base + 1.88, 0);
  new Set([...parts, ...level, ...bell, ...letters].map((l) => l.geo)).forEach((g) => g.dispose());
  for (const m of meshes) m.castShadow = m.receiveShadow = q === 2;
  const v = new Vector3(), flames = hearts.map((h) => { v.setFromMatrixPosition(h); return { x: v.x, y: v.y + 0.02, z: v.z, size: 0.09 }; }), fire = makeFlames(flames), panes = makePanes(lanternGlass(), hearts), glow = makeGlows(flames.map((f) => ({ ...f, size: 0.6, color: "#8a4715", flicker: 0.7 })), 0.35);
  object.add(...meshes, panes, fire, glow);
  object.position.set(p.x, 0, p.z); object.rotation.y = Math.atan2(-p.tx, -p.tz); object.updateMatrixWorld(true);
  flames.forEach((f, i) => { v.set(f.x, f.y, f.z).applyMatrix4(object.matrixWorld); lamps.push({ x: v.x, y: v.y, z: v.z, color: "#ffa65c", power: i % 2 ? 13 : 9 }); });
  return { object, update(_dt, t) { clapper.rotation.z = Math.sin(t * 1.9) * 0.035 * (0.6 + 0.4 * Math.sin(t * 0.13)); }, dispose() { sweep(object, [fire.material, panes.material, glow.material]); panes.dispose(); } };
}
/** Wider at the top, like a keystone. */
function deform4(g: BufferGeometry) { const pos = g.attributes.position; for (let i = 0; i < pos.count; i++) pos.setX(i, pos.getX(i) * (1 + pos.getY(i) * 0.28)); return g; }
