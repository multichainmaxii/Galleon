/** Things left out in the lane: casks, crates, baskets, barrows, seats, tubs. Each stands on y = 0 at the matrix it is given. */
import { BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry, type Matrix4 } from "three";
import { foliage, lathe, notice, pick, striped, type Mason } from "./houses";
import { M, tube, type V3 } from "./kit";

export const IRON = "#26282b", BRASS = "#a87b3c", OAK = "#4a3728", WICKER = ["#8a6a3e", "#775a34", "#96784a"], SLATE = ["#3a4048", "#434850", "#33383f"], STONE = "#646260";
export const on = (m: Matrix4, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => m.clone().multiply(M(x, y, z, rx, ry, rz, s));
export function barrel(b: Mason, m: Matrix4, full = true) {
  const seg = [9, 12, 16][b.q], w = pick(b.r, ["#5a4230", "#4a3626", "#64492f"]);
  b.geo(lathe([[0.27, 0], [0.32, 0.18], [0.345, 0.42], [0.32, 0.66], [0.275, 0.85], [0.25, 0.85], [0.245, 0.8], [0, 0.8]], seg), w, "timber", m);
  for (const [y, rr] of [[0.09, 0.3], [0.24, 0.334], [0.6, 0.334], [0.76, 0.302]]) b.geo(new CylinderGeometry(rr + 0.008, rr + 0.008, 0.045, seg, 1, true), IRON, "iron", m.clone().multiply(M(0, y, 0)));
  if (!full) b.geo(new CylinderGeometry(0.244, 0.244, 0.02, seg), "#0f1518", "glaze", m.clone().multiply(M(0, 0.805, 0)));
}
export function crate(b: Mason, m: Matrix4, s = 0.62) {
  const c = pick(b.r, ["#6a5036", "#5a4430", "#735a3e"]), h = s * 0.82; b.bar(m.clone().multiply(M(0, h / 2, 0)), [s * 0.94, h * 0.96, s * 0.94], "#1d1712", "timber");
  for (let i = 0; i < 4; i++) { const y = h * (0.13 + i * 0.247); for (let k = 0; k < 4; k++) b.bar(m.clone().multiply(M(0, y, 0, 0, (k * Math.PI) / 2)).multiply(M(0, 0, s / 2)), [s, h * 0.21, 0.022], c, "timber", { bev: 0.006 }); }
  for (let k = 0; k < 4; k++) b.bar(m.clone().multiply(M(0, h / 2, 0, 0, (k * Math.PI) / 2)).multiply(M(s / 2 - 0.03, 0, s / 2 + 0.02)), [0.07, h, 0.025], c, "timber", { bev: 0.006 });
  b.fine(() => { for (let i = 0; i < 4; i++) b.bar(m.clone().multiply(M(-s * 0.375 + i * s * 0.25, h + 0.012, 0)), [s * 0.235, 0.022, s], c, "timber"); });
}
export function sack(b: Mason, m: Matrix4) { const c = pick(b.r, ["#7d6d4f", "#6e6048", "#857555"]), g = lathe([[0, 0], [0.24, 0.01], [0.3, 0.12], [0.27, 0.34], [0.16, 0.5], [0.07, 0.56], [0.12, 0.66], [0.05, 0.64], [0, 0.6]], [8, 11, 14][b.q]), p = g.attributes.position, h = b.r() * 9; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.1 * Math.sin(Math.atan2(z, x) * 3 + h) * Math.min(1, y * 4) + 0.05 * Math.sin(y * 22 + h); p.setXYZ(i, x * k + y * 0.1, y, z * k); } g.computeVertexNormals(); b.geo(g, c, "cloth", m); b.fine(() => b.geo(new TorusGeometry(0.075, 0.014, 4, 9).rotateX(Math.PI / 2), "#8a7650", "cloth", m.clone().multiply(M(0.055, 0.56, 0)))); }
export function rope(b: Mason, m: Matrix4) { for (let i = 0; i < 4; i++) b.geo(new TorusGeometry(0.21 - (i % 2) * 0.02, 0.028, 5, 16).rotateX(Math.PI / 2), "#7a6748", "cloth", m.clone().multiply(M((b.r() - 0.5) * 0.03, 0.03 + i * 0.05, (b.r() - 0.5) * 0.03))); }
function wheel(b: Mason, m: Matrix4, R: number) { const c = "#4d3827", n = 12; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; b.bar(m.clone().multiply(M(0, 0, 0, a)).multiply(M(0, R, 0)), [0.06, 0.07, (2 * Math.PI * R) / n + 0.02], c, "timber", { bev: 0.01 }); if (i % 2 === 0 || b.q) b.bar(m.clone().multiply(M(0, 0, 0, a)).multiply(M(0, R / 2, 0)), [0.032, R, 0.04], c, "timber", { bev: 0.008 }); } b.geo(new TorusGeometry(R + 0.042, 0.012, 4, 24).rotateY(Math.PI / 2), IRON, "iron", m); b.geo(new CylinderGeometry(0.07, 0.085, 0.2, 10).rotateZ(Math.PI / 2), c, "timber", m); }
export function butt(b: Mason, m: Matrix4) { barrel(b, m.clone().multiply(M(0, 0.24, 0, 0, 0, 0, 1.25)), false); for (const s of [-1, 1]) b.bar(m.clone().multiply(M(s * 0.2, 0.12, 0)), [0.16, 0.24, 0.6], STONE, "rock", { bev: 0.03 }); b.fine(() => b.geo(new CylinderGeometry(0.018, 0.018, 0.12, 6).rotateX(Math.PI / 2), BRASS, "brass", m.clone().multiply(M(0, 0.42, 0.42)))); }
/** Unfinished work from a bell-founder's yard. */
export function bell(b: Mason, m: Matrix4) { const p = (x: number, y: number, z: number, rz = 0) => m.clone().multiply(M(x, y, z, 0, 0, rz)), c = "#4a3728"; b.geo(lathe([[0, 0.78], [0.12, 0.77], [0.2, 0.7], [0.24, 0.52], [0.29, 0.28], [0.4, 0.08], [0.44, 0], [0.4, 0], [0.24, 0.24], [0, 0.6]], [12, 18, 26][b.q]), "#6b6a50", "brass", p(0, 0.3, 0, 0.05)); b.fine(() => { for (const [y, rr] of [[0.98, 0.215], [0.6, 0.287], [0.42, 0.37]]) b.geo(new TorusGeometry(rr, 0.012, 4, 20).rotateX(Math.PI / 2), "#6b6a50", "brass", p(0, y, 0)); }); for (const s of [-1, 1]) { b.bar(p(s * 0.3, 0.22, 0), [0.14, 0.14, 1.0], c, "timber", { bev: 0.02 }); b.bar(p(s * 0.3, 0.08, 0), [0.2, 0.16, 0.2], c, "timber", { bev: 0.02 }); } }
export function logs(b: Mason, m: Matrix4) { for (let j = 0; j < 4; j++) for (let i = 0; i < 6 - (j % 2); i++) b.geo(new CylinderGeometry(0.075, 0.08, 0.42 + b.r() * 0.06, 7).rotateX(Math.PI / 2), pick(b.r, ["#4a3a2b", "#5a4632", "#3c3026"]), "bark", m.clone().multiply(M(-0.42 + i * 0.165 + (j % 2) * 0.08, 0.09 + j * 0.142, 0))); }
export function ladder(b: Mason, m: Matrix4) { const c = "#5d4a35"; for (const s of [-1, 1]) b.bar(m.clone().multiply(M(s * 0.2, 1.5, 0)), [0.05, 3.1, 0.07], c, "timber", { bev: 0.01 }); for (let i = 0; i < 9; i++) b.bar(m.clone().multiply(M(0, 0.25 + i * 0.32, 0)), [0.4, 0.035, 0.035], c, "timber"); }

/** A notice board under its own little roof. */
export function board(b: Mason, m: Matrix4) {
  for (const s of [-1, 1]) b.bar(on(m, s * 0.62, 1.1), [0.1, 2.2, 0.1], OAK, "timber", { bev: 0.015 });
  for (let i = 0; i < 5; i++) b.bar(on(m, 0, 0.98 + i * 0.2, 0.01), [1.18, 0.19, 0.04], OAK, "timber", { bev: 0.008 }); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.bar(on(m, 0, 2.32 - i * 0.07, s * (0.05 + i * 0.1), s * 0.62), [1.56, 0.025, 0.2], SLATE[i], "slate");
  for (let i = 0; i < (b.q ? 9 : 5); i++) { const w = 0.18 + b.r() * 0.14; notice(b, on(m, -0.42 + (i % 3) * 0.41 + (b.r() - 0.5) * 0.12, 1.82 - Math.floor(i / 3) * 0.33 + (b.r() - 0.5) * 0.1, 0.04, 0, 0, (b.r() - 0.5) * 0.24), w, w * (1.2 + b.r() * 0.4)); }
}
/** A woven basket: staves, rings, and a rolled lip. Empty until something is heaped in it. */
export function basket(b: Mason, m: Matrix4, r = 0.27, h = 0.26, handle = false) {
  const seg = [8, 10, 11][b.q], c = pick(b.r, WICKER); b.geo(lathe([[0, 0.01], [r * 0.78, 0], [r * 0.9, h * 0.45], [r, h], [r * 0.93, h], [r * 0.8, h * 0.4], [0, h * 0.3]], seg), c, "cloth", m, 0.85);
  b.fine(() => { for (let i = 0; i < 4; i++) { const k = 0.8 + i * 0.065; b.geo(new TorusGeometry(r * k, 0.013, 4, seg).rotateX(Math.PI / 2), c, "bark", on(m, 0, h * (0.08 + i * 0.26)), i % 2 ? 1.1 : 0.8); } for (let i = 0; i < seg; i++) { const a = (i / seg) * 6.283; b.bar(on(m, Math.cos(a) * r * 0.91, h * 0.5, Math.sin(a) * r * 0.91, 0, -a, -0.16), [0.016, h, 0.026], c, "timber", { k: 0.8 }); } });
  b.geo(new TorusGeometry(r, 0.024, 5, seg).rotateX(Math.PI / 2), c, "bark", on(m, 0, h)); if (handle) b.geo(new TorusGeometry(r * 0.96, 0.014, 4, 12, Math.PI), c, "bark", on(m, 0, h, 0, 0, 0.6));
}
export type Good = "apple" | "pear" | "onion" | "turnip" | "cabbage" | "pumpkin" | "loaf" | "bun" | "egg" | "mushroom" | "coal";
const GOODS: Record<Good, { r: number; colors: string[]; squash?: number; mat?: "glaze" | "leather" | "plain" | "rock" }> = {
  apple: { r: 0.046, colors: ["#8a2f22", "#9a4426", "#a06a2c", "#7a2a22"], mat: "glaze" }, pear: { r: 0.046, colors: ["#8f8438", "#a08c40", "#7d7a36"], squash: 1.35, mat: "glaze" }, onion: { r: 0.05, colors: ["#a0703a", "#b08550", "#7a3f44"], squash: 0.85, mat: "glaze" },
  turnip: { r: 0.06, colors: ["#b8a890", "#94707c", "#a8988a"], squash: 0.85 }, cabbage: { r: 0.115, colors: ["#4f6238", "#5d6e42", "#5a3f50"], squash: 0.85 }, pumpkin: { r: 0.17, colors: ["#a8622a", "#94542a", "#b57a38", "#7f7a4c"], squash: 0.72 },
  loaf: { r: 0.085, colors: ["#8a5a2c", "#9a6a36", "#74481f"], squash: 0.72, mat: "leather" }, bun: { r: 0.062, colors: ["#a06a32", "#b07c40", "#8a5828"], squash: 0.66, mat: "leather" }, egg: { r: 0.03, colors: ["#c9b898", "#b59a78", "#d2c6ac"], squash: 1.25, mat: "glaze" }, mushroom: { r: 0.05, colors: ["#8a6a48", "#a08058", "#6d4a38"], squash: 0.6 }, coal: { r: 0.06, colors: ["#17171a", "#202024", "#121214"], mat: "rock" },
};
function good(b: Mason, k: Good, m: Matrix4) {
  const g = GOODS[k], c = pick(b.r, g.colors), s = g.r * (0.85 + b.r() * 0.3), q = b.q === 2 ? 1 : 0, mt = g.mat ?? "plain";
  if (k === "pumpkin") { const p = new SphereGeometry(s, 16 - (q ? 0 : 6), 7 - (q ? 0 : 2)), a = p.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i), f = 0.9 + 0.1 * Math.abs(Math.cos(Math.atan2(z, x) * 4)); a.setXYZ(i, x * f, a.getY(i) * (g.squash ?? 1), z * f); } p.computeVertexNormals(); b.geo(p, c, mt, m); b.fine(() => b.bar(on(m, 0.01, s * 0.78, 0, 0, 0, 0.3), [0.025, 0.07, 0.025], "#4a4a2a", "bark")); return; }
  if (k === "loaf") { b.geo(new SphereGeometry(s, 8, 5).scale(1.7, g.squash!, 1), c, mt, m); return; }
  if (k === "mushroom") { b.geo(lathe([[0, s * 0.95], [s * 0.7, s * 0.7], [s, s * 0.2], [s * 0.25, s * 0.1], [s * 0.3, -s]], q ? 8 : 6), c, mt, m); return; }
  b.geo(new SphereGeometry(s, k === "coal" ? 5 : q ? 8 : 6, k === "coal" ? 3 : q ? 6 : 4).scale(1, g.squash ?? 1, 1), c, mt, m, k === "cabbage" ? 0.9 : 1);
  if (k === "cabbage" && b.q) b.fine(() => { for (let i = 0; i < 5; i++) b.geo(new SphereGeometry(s * 1.12, 5, 3, 0, 1.5, 0.9, 1.3), c, mt, on(m, 0, -0.01, 0, 0.2, i * 1.26), 0.85 + (i % 2) * 0.35); });
}
/** A heap filling w by d. Near the eye every piece is there; further off it is one rounded mound. */
export function heap(b: Mason, k: Good, m: Matrix4, w: number, d: number, round = false) {
  const g = GOODS[k], step = g.r * 2.02, nx = Math.max(1, Math.floor(w / step)), nz = Math.max(1, Math.floor(d / step));
  b.fine(() => {
    for (let l = 0; l < (k === "pumpkin" ? 1 : 2); l++) for (let i = 0; i < nx - l; i++) for (let j = 0; j < nz - l; j++) { if (l && b.r() < 0.3) continue; const x = (i + 0.5 + l * 0.5) * (w / nx) - w / 2, z = (j + 0.5 + l * 0.5) * (d / nz) - d / 2; if (round && Math.hypot(x / w, z / d) > 0.47 - l * 0.08) continue; good(b, k, on(m, x + (b.r() - 0.5) * 0.02, g.r * (0.8 + l * 1.3), z + (b.r() - 0.5) * 0.02, b.r() * 0.6, b.r() * 6, b.r() * 0.5)); }
  });
  const was = b.mode; if (was !== 1) { b.mode = 2; b.geo(round ? new SphereGeometry(w * 0.47, 7, 4).scale(1, g.r * 2.6 / w, d / w) : new BoxGeometry(w, g.r * 2.4, d), g.colors[0], "plain", on(m, 0, g.r)); b.mode = was; }
}
/** A shallow tray of thin boards, tipped towards the buyer by the matrix. */
export function tray(b: Mason, m: Matrix4, w: number, d: number, k: Good) {
  const c = pick(b.r, ["#6a5036", "#5f4a32", "#735a3e"]); b.bar(on(m, 0, 0.012), [w, 0.02, d], c, "timber"); for (const s of [-1, 1]) { b.bar(on(m, 0, 0.055, s * d / 2), [w + 0.02, 0.1, 0.018], c, "timber", { bev: 0.004 }); b.bar(on(m, s * w / 2, 0.055), [0.018, 0.1, d], c, "timber"); }
  heap(b, k, on(m, 0, 0.02), w - 0.04, d - 0.04);
}
export function bottle(b: Mason, m: Matrix4, h: number, kind: number, c: string) {
  const r = h * [0.2, 0.34, 0.3, 0.14][kind % 4], body: [number, number][] = kind % 4 === 1 ? [[0, 0], [r * 0.5, 0], [r, h * 0.3], [r * 0.8, h * 0.52], [r * 0.26, h * 0.66], [r * 0.3, h]] : kind % 4 === 2 ? [[0, 0], [r, 0.005], [r, h * 0.6], [r * 0.5, h * 0.74], [r * 0.5, h * 0.9], [r * 0.62, h * 0.92], [r * 0.6, h]] : [[0, 0], [r, 0.005], [r * 0.98, h * 0.58], [r * 0.34, h * 0.74], [r * 0.34, h * 0.96], [r * 0.5, h]];
  const was = b.glow; b.glow = Math.max(was, 0.06); b.geo(lathe([...body, [0, h]], [5, 6, 8][b.q]), c, "glaze", m, 0.8); b.glow = was; b.fine(() => { b.geo(new CylinderGeometry(r * 0.3, r * 0.26, h * 0.1, 6), "#8a6a48", "bark", on(m, 0, h * 1.03)); if (kind % 2 === 0) b.geo(new CylinderGeometry(r * 1.02, r * 1.02, h * 0.24, 8, 1, true), "#a8956c", "paper", on(m, 0, h * 0.32)); });
}
export const GLASS = ["#35492f", "#6a3d1a", "#2b3f48", "#6a5426", "#4e1f1c", "#3b2e42", "#5d665c", "#5a3a1c"], HIDES = ["#5a2a26", "#3c4436", "#6b4a2a", "#2e3a44", "#4a3144", "#7a6236"];
/** Books: a lying pile, or a standing row when `row` is its width. */
export function books(b: Mason, m: Matrix4, n: number, row = 0) {
  let x = -row / 2; for (let i = 0; i < n; i++) {
    const w = 0.15 + b.r() * 0.07, d = 0.11 + b.r() * 0.05, t = 0.03 + b.r() * 0.035, c = pick(b.r, HIDES), lean = row && b.r() < 0.15 ? 0.2 : 0, at = row ? on(m, x + t / 2, w * 0.62, 0, 0, 0, Math.PI / 2 - lean) : on(m, (b.r() - 0.5) * 0.03, x + t / 2 + row, (b.r() - 0.5) * 0.03, 0, (b.r() - 0.5) * 0.7); if (row && x + t > row / 2) return;
    b.bar(at, [row ? w * 1.25 : w * 1.3, t, d * 1.15], c, "leather", { bev: 0.004 }); b.fine(() => b.bar(on(at, row ? 0 : w * 0.02, 0, row ? -0.004 : 0.006), [w * 1.27, t * 0.72, d * 1.16], "#bfae86", "paper")); b.fine(() => { for (const s of [-0.3, 0.3]) b.bar(on(at, w * s, 0, row ? 0.005 : -0.004), [0.01, t * 1.04, d * 1.15], BRASS, "brass"); }); x += t + 0.003;
  }
}
/** An oak settle against the wall, sometimes with a folded rug. */
export function bench(b: Mason, m: Matrix4) {
  b.bar(on(m, 0, 0.45, 0.02, 0.02), [1.45, 0.06, 0.38], OAK, "timber", { bev: 0.015 }); for (const s of [-1, 1]) { b.bar(on(m, s * 0.58, 0.22, 0.02), [0.07, 0.44, 0.34], OAK, "timber", { bev: 0.012 }); b.bar(on(m, s * 0.58, 0.7, -0.18, -0.12), [0.06, 0.62, 0.05], OAK, "timber", { bev: 0.01 }); } b.bar(on(m, 0, 0.16, 0.02), [1.2, 0.07, 0.04], OAK, "timber");
  for (const y of [0.68, 0.88]) b.bar(on(m, 0, y, -0.17 - (y - 0.68) * 0.12, -0.12), [1.4, 0.12, 0.03], OAK, "timber", { bev: 0.01 }); const old = b.at; b.at = old.clone().multiply(m); const x = b.r() * 0.5 - 0.1; striped(b, (u, v) => [x + (u - 0.5) * 0.42, 0.495 - Math.max(0, v - 0.72) * 0.8, -0.14 + Math.min(v, 0.75) * 0.5], 5, 5, ["#5b2f2c", "#5b2f2c", "#9a8a66"]); b.at = old;
}
/** A half-cask planted up. */
export function tub(b: Mason, m: Matrix4, tall = 0.7, blooms: string[] = []) {
  const seg = [8, 11, 14][b.q]; b.geo(lathe([[0.22, 0], [0.27, 0.34], [0.245, 0.34], [0.24, 0.29], [0, 0.29]], seg), "#55402c", "timber", m); for (const [y, r] of [[0.07, 0.238], [0.26, 0.264]]) b.geo(new CylinderGeometry(r + 0.008, r, 0.035, seg, 1, true), IRON, "iron", on(m, 0, y));
  const old = b.at; b.at = old.clone().multiply(m); foliage(b, [0, 0.27, 0], [0.78, tall, 0.78], 240, undefined, blooms); b.at = old;
}
export function pail(b: Mason, m: Matrix4, c = "#6b6e70") { b.geo(lathe([[0, 0.01], [0.11, 0], [0.145, 0.27], [0.155, 0.275], [0.135, 0.275], [0.11, 0.05], [0, 0.05]], [8, 10, 14][b.q]), c, "iron", m); b.geo(new TorusGeometry(0.145, 0.007, 4, 10, Math.PI), IRON, "iron", on(m, 0, 0.26, 0, 1.2)); }
export function churn(b: Mason, m: Matrix4) { b.geo(lathe([[0.17, 0], [0.18, 0.03], [0.18, 0.42], [0.11, 0.55], [0.1, 0.62], [0.13, 0.65], [0.13, 0.68], [0.04, 0.71], [0, 0.71]], [8, 11, 16][b.q]), "#7a7c78", "iron", m); for (const s of [-1, 1]) b.geo(new TorusGeometry(0.05, 0.011, 4, 8), IRON, "iron", on(m, s * 0.18, 0.43, 0)); }
/** Nested cooking pots, biggest at the bottom. */
export function pots(b: Mason, m: Matrix4) { for (let i = 0; i < 3; i++) { const r = 0.27 - i * 0.055; b.geo(lathe([[0, 0], [r * 0.7, 0.02], [r, r * 0.6], [r * 0.88, r * 1.05], [r, r * 1.12], [r * 0.82, r * 1.1], [0, r * 0.5]], [9, 12, 16][b.q]), ["#2c2d30", "#6a4a30", "#33353a"][i], i === 1 ? "brass" : "iron", on(m, 0.01 * i, i * 0.17, 0, 0.05 * i, 0, 0.06 * i)); } }
/** Rolled carpets leaning together. */
export function rolls(b: Mason, m: Matrix4, n = 3) { for (let i = 0; i < n; i++) { const c = pick(b.r, ["#5b2f2c", "#35424f", "#4a4a34", "#7a5a2c", "#5b3a46"]), h = 1.15 + b.r() * 0.45, at = on(m, (i - (n - 1) / 2) * 0.24, 0, 0.1, -0.17, 0, (b.r() - 0.5) * 0.14); b.geo(new CylinderGeometry(0.095, 0.1, h, 9).translate(0, h / 2, 0), c, "cloth", at); b.geo(new CylinderGeometry(0.03, 0.03, h + 0.02, 6).translate(0, h / 2, 0), "#1d1712", "cloth", at); for (const u of [0.08, 0.92]) b.geo(new CylinderGeometry(0.1, 0.103, 0.05, 9, 1, true).translate(0, h * u, 0), "#a39676", "cloth", at, 0.9); } }
/** A two-wheeled barrow standing on its legs, piled with something. */
export function barrow(b: Mason, m: Matrix4, load: Good) {
  const c = "#5b4431"; for (const s of [-1, 1]) { wheel(b, on(m, s * 0.46, 0.34, 0.22), 0.3); b.bar(on(m, s * 0.34, 0.56, -0.2, 0.05), [0.05, 0.06, 1.9], c, "timber", { bev: 0.01 }); b.bar(on(m, s * 0.34, 0.28, -0.62), [0.05, 0.56, 0.05], c, "timber"); b.bar(on(m, s * 0.37, 0.72, 0.15, 0.05), [0.025, 0.26, 1.15], c, "timber", { bev: 0.006 }); }
  for (const z of [-0.42, 0.72]) b.bar(on(m, 0, 0.72, z, 0.05), [0.74, 0.26, 0.025], c, "timber", { bev: 0.006 }); b.bar(on(m, 0, 0.6, 0.15, 0.05), [0.74, 0.03, 1.15], c, "timber"); b.bar(on(m, 0, 0.34, 0.22), [0.9, 0.05, 0.05], IRON, "iron"); heap(b, load, on(m, 0, 0.66, 0.15, 0.05), 0.68, 1.08);
}
/** A cat asleep or watching, about 0.3 high. The tail is left off so it can move. */
export function cat(b: Mason, m: Matrix4, c: string, sit: boolean) {
  const e = (x: number, y: number, z: number, r: number, sx: number, sy: number, sz: number, rx = 0) => b.geo(new SphereGeometry(r, b.q === 2 ? 10 : 7, b.q === 2 ? 7 : 5).scale(sx, sy, sz), c, "fur", on(m, x, y, z, rx)), hy = sit ? 0.315 : 0.15, hz = sit ? 0.07 : 0.17;
  if (sit) { e(0, 0.1, -0.02, 0.1, 0.92, 1, 1.12); e(0, 0.19, 0.03, 0.075, 0.9, 1.35, 0.95, 0.25); for (const s of [-1, 1]) { b.geo(new CylinderGeometry(0.019, 0.022, 0.2, 6), c, "fur", on(m, s * 0.035, 0.1, 0.095, -0.05)); e(s * 0.035, 0.014, 0.115, 0.026, 1, 0.7, 1.4); e(s * 0.075, 0.07, 0, 0.065, 0.7, 1, 1.3); } }
  else { e(0, 0.085, -0.02, 0.1, 0.95, 0.85, 1.7); for (const s of [-1, 1]) { e(s * 0.06, 0.03, 0.15, 0.03, 0.8, 0.75, 2); e(s * 0.085, 0.06, -0.1, 0.06, 0.7, 0.9, 1.3); } }
  e(0, hy, hz, 0.062, 1.05, 0.92, 0.95); e(0, hy - 0.018, hz + 0.05, 0.028, 1.15, 0.8, 1); for (const s of [-1, 1]) { b.geo(new CylinderGeometry(0.001, 0.026, 0.055, 4).scale(1, 1, 0.55), c, "fur", on(m, s * 0.037, hy + 0.066, hz - 0.005, -0.1, 0, -s * 0.22)); b.fine(() => b.geo(new SphereGeometry(0.0095, 6, 4), "#b9a24a", "glaze", on(m, s * 0.025, hy + 0.008, hz + 0.053), 1.2)); }
}
const tailOf = (sit: boolean): V3[] => (sit ? [[0, 0.05, -0.12], [0.09, 0.03, -0.14], [0.17, 0, -0.06], [0.19, -0.12, 0.04], [0.17, -0.22, 0.07]] : [[0, 0.07, -0.18], [0.08, 0.03, -0.24], [0.16, -0.06, -0.2], [0.17, -0.18, -0.13]]);
export const tail = (c: string, b: Mason, m: Matrix4, sit: boolean) => b.geo(tube(tailOf(sit), 0.019, 10, 6, (u) => 1.1 - u * 0.5), c, "fur", m);
