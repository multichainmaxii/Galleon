/** Market stalls. Each is a trestle under a cloth, 2.2 wide and 0.9 deep, with the buyer's side at +z. */
import { CylinderGeometry, SphereGeometry, TorusGeometry, type Matrix4 } from "three";
import { bracket, DYES, foliage, lathe, pick, striped, type Mason } from "./houses";
import { M, tube, type V3 } from "./kit";
import { BRASS, GLASS, IRON, OAK, barrel, basket, books, bottle, churn, crate, heap, on, pail, rolls, sack, tray, tub, type Good } from "./dressing-yard";

export type Trade = "greens" | "tonics" | "books" | "cloth" | "lamps" | "bakes" | "herbs" | "brass" | "gourds";
/** What a stall needs from the street: things that swing, light, and steam. */
export type Street = {
  /** Draws something that swings from a point of the current frame, about the local x or z axis. `wave` above 0 makes cloth of it. */
  hang(pivot: V3, axis: "x" | "z", amp: number, wave: number, draw: (b: Mason) => void): void;
  lamp(at: V3, power: number, color?: string): void;
  halo(at: V3, size: number, color?: string): void;
  steam(at: V3, size: number): void;
};
const GOLD = "#ff9c46";

/** A lantern hung by its ring at the origin of `m`. Every shape is ours: a ribbed drum, a pierced onion, a glass bell, a long tin. */
export function hungLamp(b: Mason, m: Matrix4, kind: number, s = 1, color = "#e08a3a") {
  const seg = [6, 8, 10][b.q], at = (y: number, rx = 0, ry = 0) => on(m, 0, y * s, 0, rx, ry, 0, s);
  b.fine(() => b.geo(new TorusGeometry(0.025, 0.005, 4, 8), IRON, "iron", at(-0.02))); b.geo(new CylinderGeometry(0.03, 0.085, 0.06, seg), IRON, "iron", at(-0.07));
  b.glow = 1;
  if (kind === 0) b.geo(lathe([[0.07, -0.32], [0.105, -0.28], [0.115, -0.2], [0.105, -0.13], [0.07, -0.1]], seg), color, "paper", at(0)); // ribbed drum
  else if (kind === 1) b.geo(lathe([[0.02, -0.34], [0.09, -0.27], [0.125, -0.2], [0.09, -0.13], [0.05, -0.1]], seg), color, "paper", at(0)); // onion
  else if (kind === 2) b.geo(lathe([[0.13, -0.3], [0.1, -0.22], [0.075, -0.14], [0.05, -0.1]], seg), color, "glaze", at(0)); // bell
  else b.geo(new CylinderGeometry(0.06, 0.06, 0.26, 6), color, "paper", at(-0.23)); // long tin
  b.glow = 0;
  const low = [-0.33, -0.36, -0.31, -0.37][kind], r = [0.075, 0.03, 0.135, 0.07][kind]; b.geo(new CylinderGeometry(r, r * 0.8, 0.025, seg), IRON, "iron", at(low));
  b.fine(() => { const ribs = kind === 3 ? 6 : 8, prof: V3[] = kind === 0 ? [[0.072, -0.32, 0], [0.11, -0.28, 0], [0.12, -0.2, 0], [0.11, -0.13, 0], [0.072, -0.1, 0]] : kind === 1 ? [[0.022, -0.34, 0], [0.094, -0.27, 0], [0.13, -0.2, 0], [0.094, -0.13, 0], [0.05, -0.1, 0]] : kind === 2 ? [[0.134, -0.3, 0], [0.104, -0.22, 0], [0.079, -0.14, 0], [0.05, -0.1, 0]] : [[0.062, -0.36, 0], [0.062, -0.1, 0]]; if (b.q) for (let i = 0; i < ribs; i++) b.geo(tube(prof, 0.005, 5, 3), IRON, "iron", at(0, 0, (i / ribs) * 6.283)); if (kind !== 1) b.geo(new TorusGeometry(kind === 2 ? 0.1 : kind === 3 ? 0.062 : 0.118, 0.006, 4, seg).rotateX(Math.PI / 2), IRON, "iron", at(-0.21)); });
}
/** A bunch tied by the stalks and hung upside down. */
function bunch(b: Mason, x: number, y: number, z: number, l: number, colors: string[]) { b.bar([x, y - 0.03, z], [0.008, 0.1, 0.008], "#8a7650", "cloth"); b.geo(new CylinderGeometry(0.018, 0.035, 0.1, 5), colors[0], "bark", M(x, y - 0.12, z)); foliage(b, [x, y - l, z], [0.2, l - 0.12, 0.2], 26, colors, []); }

/** The frame every stall shares: trestle, posts, cloth roof and its moving edge. Returns where the front bar hangs. */
function frame(b: Mason, st: Street, dyes: readonly string[], roof: number, skirt: boolean) {
  const w = 2.2, back = 2.62, front = 2.28, zb = -0.5, zf = 0.62, n = 8, c = pick(b.r, [OAK, "#55402c", "#5f4a32"]);
  for (const s of [-1, 1]) { b.bar(M(s * 1.06, back / 2, zb, 0, 0, s * 0.012), [0.075, back, 0.075], c, "timber", { bev: 0.012 }); b.bar(M(s * 1.06, front / 2, zf - 0.16, 0, 0, s * 0.012), [0.07, front, 0.07], c, "timber", { bev: 0.012 }); b.strut([s * 1.06, 1.85, zf - 0.16], [s * 1.06, 2.5, zb + 0.1], 0.045, 0.045, c, "timber"); b.bar([s * 1.06, 0.72, 0], [0.06, 0.07, 1.0], c, "timber"); }
  b.bar([0, back, zb], [w + 0.1, 0.06, 0.06], c, "timber"); b.bar([0, front, zf - 0.16], [w + 0.1, 0.06, 0.06], c, "timber");
  // counter
  for (let i = 0; i < 4; i++) b.bar([0, 0.84, -0.3 + i * 0.22], [w, 0.045, 0.21], c, "timber", { bev: 0.008 }); b.bar([0, 0.79, 0.45], [w, 0.1, 0.03], c, "timber");
  if (skirt) striped(b, (u, v) => [(u - 0.5) * w, 0.82 - v * 0.7, 0.475 + 0.022 * Math.sin(u * 44) * v + 0.03 * v], n * 2, 3, [dyes[0]], 3, 0.85);
  else for (let i = 0; i < 7; i++) b.bar([-w / 2 + (w * (i + 0.5)) / 7, 0.42, 0.44], [w / 7 - 0.012, 0.7, 0.025], c, "timber", { bev: 0.006, k: 0.85 });
  const y = (v: number) => (roof === 1 ? back + 0.1 + 0.36 * (1 - Math.abs(v * 2 - 1)) - v * 0.3 : back + 0.06 - v * (back - front + 0.06)), Z = (v: number) => zb - 0.16 + v * (zf - zb + 0.36), sag = (u: number, v: number) => 0.05 * Math.sin(Math.PI * v) * Math.sin(Math.PI * ((u * 2) % 1)) + 0.02 * Math.sin(u * 9 + v * 4), X = (u: number) => (u - 0.5) * (w + 0.34);
  striped(b, (u, v) => [X(u), y(v) - sag(u, v), Z(v)], n, 6, dyes, b.q ? 2 : 1);
  const edge: V3 = [0, y(1), Z(1)];
  st.hang(edge, "x", 0.1, 3, (h) => striped(h, (u, v) => [X(u), edge[1] - 0.005 - sag(u, 1) - v * 0.24 * (0.6 + 0.4 * Math.abs(Math.sin(Math.PI * u * n))), edge[2] + 0.012 * v], n, 2, dyes, b.q ? 4 : 2, 0.95));
  if (roof === 1) for (const s of [-1, 1]) striped(b, (u, v) => { const zu = u, top = y(zu); return [s * (w / 2 + 0.165), top - (top - back - 0.02) * v, Z(zu)]; }, 1, 1, [dyes[0]], 6, 0.8);
}
/** A lantern under the roof, and the light it gives. */
function burn(b: Mason, st: Street, x: number, y: number, z: number, kind: number, power: number, s = 1.15) { b.fine(() => b.bar([x, y + 0.08, z], [0.008, 0.16, 0.008], IRON, "iron")); st.hang([x, y, z], "x", 0.06, 0, (h) => hungLamp(h, M(x, y, z), kind, s)); st.lamp([x, y - 0.25 * s, z + 0.12], power, GOLD); st.halo([x, y - 0.22 * s, z], 0.34); }
const shelf = (b: Mason, y: number, z = -0.46, w = 2.05) => b.bar([0, y, z], [w, 0.03, 0.22], OAK, "timber");

export function stall(b: Mason, st: Street, kind: Trade, n: number) {
  const r = b.r, dyes = DYES[n % DYES.length], T = (x: number, z: number, y = 0.89, tip = 0.3) => M(x, y, z, tip);
  frame(b, st, dyes, n % 3 === 1 ? 1 : 0, n % 2 === 0);
  burn(b, st, 0.62, 2.16, 0.2, n % 4, 6);
  if (kind === "greens") {
    const row: Good[] = ["apple", "pear", "onion", "turnip"]; row.forEach((g, i) => tray(b, T(-0.81 + i * 0.54, 0.26, 0.93), 0.5, 0.42, g)); (["cabbage", "apple", "cabbage"] as const).forEach((g, i) => tray(b, T(-0.72 + i * 0.72, -0.16, 1.08, 0.22), 0.66, 0.38, g));
    for (let i = 0; i < 5; i++) bunch(b, -0.9 + i * 0.28, 2.24, 0.42, 0.42, i % 2 ? ["#6e5a34", "#7d6a40"] : ["#46542e", "#3a4a2a"]);
    basket(b, M(-0.75, 0, 0.78)); heap(b, "onion", M(-0.75, 0.17, 0.78), 0.44, 0.44, true); sack(b, M(0.95, 0, 0.74, 0, 2, 0, 0.8)); crate(b, M(-1.5, 0, 0.1, 0, 0.2), 0.5); heap(b, "cabbage", M(-1.5, 0.42, 0.1, 0, 0.2), 0.44, 0.44);
  } else if (kind === "gourds") {
    heap(b, "pumpkin", M(-0.45, 0.87, 0.1), 1.2, 0.7); heap(b, "pumpkin", M(0.66, 0.87, 0.2), 0.7, 0.5); tray(b, T(0.66, -0.3, 1.1, 0.2), 0.7, 0.3, "turnip"); tray(b, T(-0.5, -0.4, 1.2, 0.2), 1.1, 0.24, "mushroom");
    for (const [x, z] of [[-1.42, 0.2], [-1.1, 0.72], [-0.68, 0.84], [1.38, 0.5]]) heap(b, "pumpkin", M(x, 0, z, 0, x * 3, 0, 1.25), 0.36, 0.36); for (let i = 0; i < 4; i++) bunch(b, -0.8 + i * 0.36, 2.24, 0.42, 0.5, ["#8a7648", "#9a8654", "#76643c"]);
  } else if (kind === "tonics") {
    for (const [y, z, h] of [[0.87, 0.3, 0.2], [0.87, 0.08, 0.26], [1.2, -0.42, 0.24], [1.58, -0.46, 0.22], [1.94, -0.48, 0.18]]) { if (y > 1) shelf(b, y - 0.015, z); for (let x = -0.94; x < 0.94; x += 0.1 + r() * 0.05) if (r() < 0.9) bottle(b, M(x, y, z + (r() - 0.5) * 0.05), h * (0.8 + r() * 0.5), Math.floor(r() * 4), pick(r, GLASS)); }
    // a still on the counter's end
    b.geo(lathe([[0, 0], [0.1, 0.01], [0.15, 0.1], [0.12, 0.2], [0.05, 0.27], [0.045, 0.33], [0, 0.35]], 14), "#8a5a34", "brass", M(0.84, 0.87, 0.2)); b.geo(tube([[0.84, 1.2, 0.2], [0.74, 1.3, 0.24], [0.6, 1.2, 0.3], [0.56, 1.0, 0.33]], 0.014, 10, 5), "#8a5a34", "brass"); crate(b, M(-1.45, 0, 0.3, 0, 0.3), 0.48); for (let i = 0; i < 6; i++) bottle(b, M(-1.58 + (i % 3) * 0.13, 0.36, 0.22 + Math.floor(i / 3) * 0.16), 0.26, i, pick(r, GLASS)); barrel(b, M(1.5, 0, 0.1));
  } else if (kind === "books") {
    for (let i = 0; i < 6; i++) books(b, M(-0.9 + i * 0.35, 0.87, 0.24 + (i % 2) * 0.06, 0, (r() - 0.5) * 0.4), 2 + Math.floor(r() * 5)); for (const y of [1.2, 1.56, 1.92]) { shelf(b, y); books(b, M(-0.5, y + 0.015, -0.46), 30, 0.95); books(b, M(0.52, y + 0.015, -0.46), 30, 0.85); }
    // one open on a stand
    for (const s of [-1, 1]) b.bar(M(0.85 + s * 0.1, 1.04, 0.1, 0.9, 0, -s * 0.12), [0.2, 0.02, 0.28], "#cdbb95", "paper"); b.bar(M(0.85, 1.0, 0.06, 0.9), [0.44, 0.02, 0.32], "#5a2a26", "leather"); crate(b, M(-1.42, 0, 0.35, 0, -0.2), 0.52); books(b, M(-1.42, 0.43, 0.35), 5); books(b, M(1.42, 0, 0.5), 7); books(b, M(1.38, 0, 0.14), 4);
  } else if (kind === "cloth") {
    for (let j = 0; j < 3; j++) for (let i = 0; i < 6 - j; i++) { const c = pick(r, ["#5b2f2c", "#35424f", "#4a4a34", "#7a5a2c", "#5b3a46", "#8a7a5a", "#3a4f4a"]); b.geo(new CylinderGeometry(0.075, 0.075, 0.62, 9).rotateX(Math.PI / 2), c, "cloth", M(-0.88 + i * 0.165 + j * 0.08, 0.95 + j * 0.135, 0.06)); b.fine(() => b.geo(new CylinderGeometry(0.025, 0.025, 0.63, 6).rotateX(Math.PI / 2), "#1d1712", "cloth", M(-0.88 + i * 0.165 + j * 0.08, 0.95 + j * 0.135, 0.06))); }
    for (let i = 0; i < 5; i++) b.bar([0.62, 0.9 + i * 0.055, 0.1], [0.6, 0.05, 0.46], pick(r, ["#5b2f2c", "#35424f", "#7a5a2c", "#8a7a5a"]), "cloth", { bev: 0.018 });
    // lengths over the back rail, and two that stir in the draught
    (["#5b3a46", "#35424f", "#7a5a2c", "#3c4a3a", "#6b2f29"] as const).forEach((c, i) => striped(b, (u, v) => [-0.84 + i * 0.42 + (u - 0.5) * 0.38, 2.5 - v * (1.1 + (i % 2) * 0.25), -0.44 + 0.03 * Math.sin(u * 13 + i) * (0.3 + v)], 2, 5, [c], 4)); for (const [x, c, d] of [[-1.16, "#6b2f29", "#b59a55"], [1.17, "#35424f", "#a39676"]] as const) st.hang([x, 2.34, 0.1], "z", 0.07, 2.4, (h) => striped(h, (u, v) => [x, 2.34 - v * 1.15, 0.1 + (u - 0.5) * 0.44 * (1 - 0.12 * v)], 5, 7, [c, c, d, c, c], 1)); rolls(b, M(-1.5, 0, 0.1), 2);
  } else if (kind === "lamps") {
    for (let i = 0; i < 6; i++) if (i !== 4) { const x = -0.92 + i * 0.37, y = 2.18 - (i % 2) * 0.12; st.hang([x, y, 0.44], "x", 0.05, 0, (h) => hungLamp(h, M(x, y, 0.44), (i + 1) % 4, 0.95 + (i % 3) * 0.16, ["#d9803a", "#c9943f", "#c8662e"][i % 3])); st.halo([x, y - 0.2, 0.44], 0.2); }
    for (let i = 0; i < 5; i++) hungLamp(b, M(-0.85 + i * 0.4, 1.27, 0.12 + (i % 2) * 0.16), (i * 3) % 4, 1.1, i % 2 ? "#7a4a24" : "#c98238"); shelf(b, 1.55); for (let i = 0; i < 7; i++) b.geo(new CylinderGeometry(0.02, 0.024, 0.16 + r() * 0.12, 6), "#c2b08a", "glaze", M(-0.8 + i * 0.24, 1.64, -0.44)); st.lamp([-0.5, 1.6, 0.5], 5, GOLD); pail(b, M(1.34, 0, 0.5)); churn(b, M(1.42, 0, 0.1));
  } else if (kind === "bakes") {
    tray(b, T(-0.72, 0.24, 0.92), 0.66, 0.46, "loaf"); tray(b, T(-0.02, 0.24, 0.92), 0.6, 0.46, "bun"); for (const x of [-0.7, 0.05]) { basket(b, M(x, 0.87, -0.24), 0.24, 0.2); heap(b, x < 0 ? "bun" : "loaf", M(x, 1.0, -0.24), 0.42, 0.42, true); } shelf(b, 1.5); for (let i = 0; i < 5; i++) b.geo(new SphereGeometry(0.1, 9, 5).scale(1, 0.55, 1), pick(r, ["#8a5a2c", "#a06a32"]), "leather", M(-0.8 + i * 0.28, 1.56, -0.44));
    // a copper of broth on its own small fire
    const px = 0.76; b.geo(new CylinderGeometry(0.2, 0.23, 0.18, 12, 1, true), IRON, "iron", M(px, 0.97, 0.12)); b.glow = 0.8; b.geo(new CylinderGeometry(0.17, 0.17, 0.03, 10), "#e0561e", "rock", M(px, 0.93, 0.12)); b.glow = 0; b.geo(lathe([[0, 0], [0.16, 0.02], [0.24, 0.14], [0.21, 0.27], [0.24, 0.29], [0.19, 0.28], [0, 0.24]], 16), "#9a5f38", "brass", M(px, 1.05, 0.12)); b.bar(M(px + 0.06, 1.42, 0.1, 0, 0, -0.35), [0.025, 0.42, 0.025], "#6a5036", "timber"); st.steam([px, 1.38, 0.12], 0.5); st.halo([px, 0.96, 0.36], 0.24, "#a03a10"); sack(b, M(-1.42, 0, 0.1, 0, 3)); sack(b, M(-1.3, 0, 0.56, 0, 1, 0, 0.8)); churn(b, M(1.42, 0, 0.3));
  } else if (kind === "herbs") {
    for (let i = 0; i < 8; i++) bunch(b, -0.94 + i * 0.25, 2.24, 0.42 - (i % 2) * 0.12, 0.34 + (i % 3) * 0.1, [["#4f5f38", "#5d6e42"], ["#7d6f8a", "#685c78"], ["#8a7648", "#9a8654"], ["#6a3a30", "#7d4a38"]][i % 4]); for (let i = 0; i < 4; i++) { basket(b, M(-0.8 + i * 0.52, 0.87, 0.2), 0.22, 0.16); if (i % 2) heap(b, "mushroom", M(-0.8 + i * 0.52, 0.95, 0.2), 0.38, 0.38, true); else foliage(b, [-0.8 + i * 0.52, 0.95, 0.2], [0.4, 0.2, 0.4], 50, ["#5d6e42", "#6e5a34", "#46542e"]); }
    shelf(b, 1.3); for (let i = 0; i < 9; i++) bottle(b, M(-0.86 + i * 0.21, 1.315, -0.45), 0.2 + r() * 0.06, 2, pick(r, ["#8a7a50", "#6a5a3a", "#7d8a80"])); tub(b, M(-1.44, 0, 0.3, 0, 0, 0, 0.9), 0.5, ["#8d7f96", "#a79db0"]); tub(b, M(1.45, 0, 0.4, 0, 0, 0, 0.8), 0.6);
  } else {
    // brass: pans, bells, weights and turning wheels
    for (let i = 0; i < 4; i++) b.geo(lathe([[0, 0], [0.1, 0.005], [0.14, 0.06], [0.15, 0.065], [0.13, 0.065], [0, 0.02]], 14).rotateX(1.35), i % 2 ? "#8a5a34" : BRASS, "brass", M(-0.8 + i * 0.5, 2.0, -0.44, 0, 0, 0, 1 + (i % 3) * 0.22)); shelf(b, 1.42); for (let i = 0; i < 6; i++) b.geo(lathe([[0.1, 0], [0.085, 0.03], [0.06, 0.12], [0.03, 0.17], [0, 0.175]], 12), BRASS, "brass", M(-0.85 + i * 0.33, 1.44, -0.44, 0, 0, 0, 0.7 + (i % 3) * 0.25));
    for (let i = 0; i < 5; i++) { const x = -0.84 + i * 0.4, R = 0.1 + (i % 3) * 0.035; b.geo(new TorusGeometry(R, 0.018, 5, 18), BRASS, "brass", M(x, 0.9 + R, 0.24, -0.25, 0.2)); for (let j = 0; j < 3; j++) b.bar(M(x, 0.9 + R, 0.24, -0.25, 0.2).multiply(M(0, 0, 0, 0, 0, (j * Math.PI) / 3)), [0.012, R * 2, 0.012], BRASS, "brass"); } for (let i = 0; i < 5; i++) b.geo(lathe([[0, 0], [0.05, 0], [0.05, 0.07], [0.02, 0.09], [0.03, 0.12], [0, 0.13]], 10), BRASS, "brass", M(-0.7 + i * 0.33, 0.87, 0.02, 0, 0, 0, 0.7 + i * 0.12)); crate(b, M(1.44, 0, 0.3, 0, 0.3), 0.5); pail(b, M(-1.36, 0, 0.5), BRASS);
  }
}
/** A cloth on two poles against a wall: shelter for whatever is stacked below. */
export function lean(b: Mason, w: number, dyes: readonly string[]) { for (const s of [-1, 1]) bracket(b, s * w * 0.46, 2.5, 0, 0.6, 0.5, OAK); striped(b, (u, v) => [(u - 0.5) * w, 2.75 - v * 0.45 - 0.06 * Math.sin(Math.PI * v), v * 0.95], Math.round(w / 0.28), 4, dyes, 2); }
