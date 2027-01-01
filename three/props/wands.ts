/** Six wands, each the work of a different bench. The grip is at the origin and the business end points up. */
import { Color, CylinderGeometry, Vector3, type BufferGeometry } from "three";
import type { Prop, Quality } from "../contracts";
import { TAU, blend, both, sheet } from "./kin";
import { ARC, EMBER, GLINT, GLOW, HALO, Motes, Rig, SMOKE, wobble } from "./rig";
import { ball, clamp01, fade, mix, ring, sculpt, smooth, taper, turned, type Vec } from "./shapes";

type Wand = { rig: Rig; motes: Motes; tip: Vec; update(t: number): void };
const flat: Vec = [Math.PI / 2, 0, 0];

/** A turned or carved shaft: the radius may depend on the way round as well as the height. */
function shaft(y0: number, y1: number, around: number, along: number, radius: (v: number, a: number) => number, bend: (v: number) => readonly [number, number] = () => [0, 0]): BufferGeometry {
  return sculpt(new CylinderGeometry(1, 1, 1, around, along, false), (p) => {
    const v = p.y + 0.5, a = Math.atan2(p.x, p.z), r = Math.hypot(p.x, p.z) < 0.01 ? 0 : radius(v, a), [x, z] = bend(v);
    p.set(Math.sin(a) * r + x, mix(y0, y1, v), Math.cos(a) * r + z);
  });
}
const helix = (turns: number, y0: number, y1: number, r: (v: number) => number, steps: number, from = 0): Vec[] =>
  Array.from({ length: steps + 1 }, (_, i) => { const v = i / steps, a = from + v * TAU * turns; return [Math.sin(a) * r(v), mix(y0, y1, v), Math.cos(a) * r(v)] as const; });
const noise = (a: number, y: number) => Math.sin(a * 3 + y * 61) * 0.5 + Math.sin(a * 7 - y * 143 + 2) * 0.3 + Math.sin(a * 13 + y * 310) * 0.2;

/** Two briar stems grown round each other, bound with waxed thread. */
function bramble(q: Quality): Wand {
  const rig = new Rig("wand-bramble", q), n = (x: number) => rig.n(x), root = rig.bone(null, 0, 0, 0), sprig = rig.bone(root, 0.0135, 0.205, 0.004), hip = rig.bone(root, 0.014, 0.405, 0);
  const line = (off: number, r: number, end: number): Vec[] => Array.from({ length: 23 }, (_, i) => { const v = i / 22, a = off + v * TAU * 2.1, w = r * (1 - v * 0.5); return [Math.sin(a) * w + Math.sin(v * 6) * 0.0045, mix(-0.1, end, v), Math.cos(a) * w + Math.sin(v * 9 + 1) * 0.003] as const; });
  rig.model(() => {
    const cane = blend("#5b3a2a", ["#6d5a3a", (p, nn) => smooth(0.2, 0.9, nn.x) * 0.6], ["#4d5534", (p) => smooth(0.2, 0.4, p.y) * 0.75], ["#2c1d17", (p) => smooth(0.02, -0.02, Math.sin(p.y * 118) + 0.86) * 0.8]);
    const a = line(0, 0.0072, 0.375), b = line(Math.PI, 0.0072, 0.33);
    rig.add("bark", taper(a, [0.0098, 0.0088, 0.0078, 0.0066, 0.0056, 0.0046], n(70), n(11)), cane, root, { grain: 9 });
    rig.add("bark", taper([...b, [0.004, 0.352, 0.007], [0.012, 0.378, 0.006], [0.016, 0.398, 0.002]], [0.0092, 0.0082, 0.0074, 0.006, 0.0042, 0.0022], n(76), n(10)), blend("#6a4530", ["#5c6139", (p) => smooth(0.18, 0.36, p.y) * 0.9]), root, { grain: 9 });
    for (const [y, r] of [[-0.099, 0.0135], [0.372, 0.0054]] as const) rig.add("bark", ball(r, n(12), 1, 0.55, 1), "#6b513a", root, { p: [y < 0 ? 0 : a[22][0], y, y < 0 ? 0 : a[22][2]], grain: 8 });
    // Thorns break from the bark at a slant, with a pale scar round each.
    for (let k = 0; k < 13; k++) {
      const v = 0.42 + k * 0.043, i = Math.min(21, Math.floor(v * 22)), p = (k % 2 ? b : a)[i], turn = k * 2.4, s = 0.75 + wobble(k) * 0.5;
      rig.add("bark", taper([[0, -0.0015, 0], [0.0052, 0.0008, 0], [0.0095, 0.0014, 0], [0.0142, -0.0012, 0]], [0.0042, 0.0026, 0.0014, 0.0002], 5, n(7), 0.7), fade("#5d3324", "#a8764f", 0.004, 0.014, "x"), root, { p: [p[0] + Math.cos(turn) * 0.003, p[1], p[2] - Math.sin(turn) * 0.003], r: [0, turn, 0.12], s, grain: 10 });
    }
    // Waxed linen thread, laid turn on turn, and tied off.
    rig.add("cloth", taper(helix(19, -0.062, 0.058, (v) => 0.0158 + Math.sin(v * 9) * 0.0006, 19 * [8, 12, 16][q]), [0.0032, 0.0033, 0.0032], 19 * [8, 12, 16][q], [4, 5, 6][q]), blend("#7d6a4c", ["#4a3b2a", (p) => 0.5 + 0.5 * Math.sin(p.y * 900 + Math.atan2(p.x, p.z) * 3) - 0.4]), root, { grain: 3 });
    rig.add("cloth", taper([[0.012, 0.055, 0.009], [0.017, 0.05, 0.012], [0.019, 0.036, 0.013], [0.0165, 0.022, 0.014]], [0.0018, 0.0018, 0.0016, 0.0022], 9, 5), "#7d6a4c", root, { grain: 3 });
    // The stubborn leaf: folded along the rib, toothed, going brown at the edge.
    rig.add("bark", taper([[0, 0, 0], [0.008, 0.006, 0.002], [0.016, 0.013, 0.004]], [0.0022, 0.0016, 0.0013], 5, 5), "#5c6139", sprig, { grain: 9 });
    const leaf = (len: number, wide: number) => sheet(8, n(18), (u, v) => { const tooth = 1 + 0.13 * (((v * 11) % 1) - 0.4), w = Math.pow(Math.sin(Math.PI * Math.pow(v * 0.97 + 0.015, 0.78)), 0.85) * wide * tooth; return [u * w, v * len, Math.abs(u) * w * 0.42 - v * v * len * 0.32 + Math.sin(v * 14) * Math.abs(u) * 0.0012]; });
    const green = blend("#4f6233", ["#8a8a55", (p) => smooth(0.0016, 0.0004, Math.abs(p.x)) + smooth(0.8, 1, Math.sin(Math.abs(p.x) * 420 - p.y * 330)) * 0.4], ["#6e4a26", (p) => smooth(0.034, 0.05, p.y) * 0.8]);
    rig.add("leather", leaf(0.052, 0.0165), green, sprig, { p: [0.0155, 0.012, 0.004], r: [0.3, 0.35, -1.0], grain: 4, rough: 0.55 });
    rig.add("leather", leaf(0.03, 0.0095), green, root, { p: [-0.006, 0.285, 0.004], r: [0.35, -0.5, 0.95], grain: 4, rough: 0.55 });
    // A rosehip, lit from somewhere inside.
    rig.add("skin", sculpt(ball(0.0092, n(16), 1, 1.25, 1), (p) => { if (p.y > 0.007) p.multiplyScalar(0.96); }), fade("#6d1f17", "#a8462a", -0.01, 0.01), hip, { p: [0.002, 0.004, 0], grain: 6, kind: "glass", ex: () => [0, 1.3, 0, 0] });
    for (let k = 0; k < 5; k++) { const c = (k / 5) * TAU; rig.add("leather", taper([[0, 0, 0], [Math.sin(c) * 0.005, 0.004, Math.cos(c) * 0.005], [Math.sin(c) * 0.0075, 0.0105, Math.cos(c) * 0.0075]], [0.0014, 0.001, 0.0003], 4, 4), "#4a4a2c", hip, { p: [0.002, 0.0145, 0], grain: 6 }); }
  });
  const motes = new Motes(4);
  return { rig, motes, tip: [0.016, 0.425, 0], update(t) {
    const w = smooth(0.8, 0.84, (t * 0.17) % 1) * smooth(1, 0.92, (t * 0.17) % 1); sprig.rotation.set(Math.sin(t * 1.9) * 0.06, 0, Math.sin(t * 1.4) * 0.07 + Math.sin(t * 29) * 0.14 * w); hip.rotation.z = Math.sin(t * 1.3) * 0.05;
    motes.set(0, GLOW, 0.016, 0.409, 0, 0.05, "#c4502c", 0.22 + Math.sin(t * 1.7) * 0.05);
    for (let i = 1; i < 4; i++) { const l = (t * 0.2 + i / 3) % 1, a = i * 2.2 + l * 2; motes.set(i, EMBER, 0.014 + Math.sin(a) * 0.022, 0.405 + l * 0.07, Math.cos(a) * 0.022, 0.0032, "#d98a4a", Math.sin(l * Math.PI) * 0.7); }
  } };
}

/** Barley-twist applewood, boiled in amber varnish, with a drop of real amber at the end. */
function toffee(q: Quality): Wand {
  const rig = new Rig("wand-toffee", q), n = (x: number) => rig.n(x), root = rig.bone(null, 0, 0, 0);
  rig.model(() => {
    const wood = blend("#8a5428", ["#4a2814", (p) => smooth(0.0098, 0.0062, Math.hypot(p.x, p.z)) * 0.85], ["#b98042", (_p, nn) => smooth(0.55, 1, Math.abs(nn.x)) * 0.35]);
    rig.add("fur", shaft(0.088, 0.352, n(26), n(74), (v, a) => mix(0.0125, 0.0075, v) * (1 + 0.24 * Math.cos(2 * (a - v * TAU * 5.2)) * smooth(0, 0.05, v) * smooth(1, 0.96, v))), wood, root, { grain: 2.2, rough: 0.27 });
    const grip: [number, number][] = [[0, -0.108], [0.007, -0.107], [0.0125, -0.1], [0.0135, -0.092], [0.0095, -0.084], [0.0088, -0.08], [0.0115, -0.077], [0.0115, -0.073], [0.0095, -0.07], [0.0118, -0.045], [0.0152, -0.012], [0.0158, 0.012], [0.0136, 0.04], [0.0102, 0.058], [0.0096, 0.063], [0.0132, 0.067], [0.0138, 0.071], [0.0128, 0.0755], [0.0106, 0.079], [0.0124, 0.084], [0.0126, 0.09]];
    rig.add("fur", turned(grip, n(30)), blend("#6b3d1f", ["#3a2012", (p) => smooth(0.4, 0.9, Math.sin(p.y * 52 + 1.4)) * 0.4]), root, { grain: 2.2, rough: 0.3 });
    for (const y of [-0.03, -0.024, 0.024, 0.03]) rig.add("fur", ring(y < 0 ? 0.01415 : 0.0149, 0.0006, n(26), 4), "#24140c", root, { p: [0, y, 0], r: flat, grain: 3 });
    // A brass ferrule with a rolled lip holds the amber, with four little claws.
    rig.add("brass", turned([[0.0074, 0.346], [0.0094, 0.347], [0.0098, 0.35], [0.0088, 0.353], [0.0086, 0.362], [0.0102, 0.365], [0.0104, 0.368], [0.007, 0.369]], n(24)), "#a87b3c", root, { grain: 6 });
    for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + 0.4, c = Math.cos(a), s = Math.sin(a); rig.add("brass", taper([[c * 0.0092, 0.365, s * 0.0092], [c * 0.0128, 0.376, s * 0.0128], [c * 0.0122, 0.387, s * 0.0122], [c * 0.0092, 0.3925, s * 0.0092]], [0.0016, 0.0014, 0.0011, 0.0006], 7, 5), "#a87b3c", root, { grain: 6 }); }
    rig.add("glaze", sculpt(ball(0.0125, n(24), 1, 1.3, 1), (p) => { const k = 1 + 0.05 * Math.sin(p.x * 300 + 1) * Math.sin(p.y * 210) + (p.y > 0 ? p.y * -4 : 0); p.x *= k; p.z *= k * 0.94; }), fade("#7a3208", "#c47818", -0.012, 0.014), root, { p: [0, 0.383, 0], grain: 9, kind: "glass", ex: () => [0, 1.25, 0, 0] });
  });
  const motes = new Motes(3);
  return { rig, motes, tip: [0, 0.4, 0], update(t) {
    motes.set(0, GLOW, 0, 0.384, 0, 0.06, "#d9822a", 0.3 + Math.sin(t * 1.6) * 0.06); motes.set(1, GLINT, 0.004, 0.39, 0.012, 0.014, "#ffe0a8", smooth(0.86, 0.93, (t * 0.21) % 1) * smooth(1, 0.94, (t * 0.21) % 1));
    const l = (t * 0.16) % 1; motes.set(2, EMBER, Math.sin(l * 9) * 0.016, 0.395 + l * 0.06, 0.005, 0.003, "#e8a04a", Math.sin(l * Math.PI) * 0.6);
  } };
}

/** Sea glass drawn out like a breaking wave, on a tarred driftwood grip, with a silver watch bell. */
function tidebell(q: Quality): Wand {
  const rig = new Rig("wand-tidebell", q), n = (x: number) => rig.n(x), root = rig.bone(null, 0, 0, 0), hang = rig.bone(root, 0.0245, 0.346, 0), clap = rig.bone(hang, 0.0245, 0.334, 0);
  rig.model(() => {
    const drift = shaft(-0.106, 0.092, n(20), n(34), (v, a) => (0.0132 + 0.002 * Math.sin(v * 8.5 + 0.6) - 0.004 * smooth(0.85, 1, v)) * (1 + 0.05 * noise(a, v * 0.2)) * (v < 0.03 ? 0.7 + v * 10 : 1));
    rig.add("timber", drift, blend("#7d7466", ["#4d463d", (p) => 0.5 + 0.5 * noise(Math.atan2(p.x, p.z), p.y)]), root, { grain: 11 });
    rig.add("cloth", taper(helix(13, -0.05, 0.034, () => 0.0156, 13 * [8, 12, 15][q]), [0.0032, 0.0032], 13 * [8, 12, 15][q], [4, 5, 6][q]), blend("#6e5b3e", ["#2e261d", (p) => 0.55 * (0.5 + 0.5 * Math.sin(p.y * 1500 + Math.atan2(p.x, p.z) * 5))]), root, { grain: 3 });
    const path: Vec[] = [[0, 0.075, 0], [0.002, 0.13, 0.001], [-0.003, 0.19, 0], [0, 0.25, -0.001], [-0.004, 0.3, 0]];
    for (let i = 1; i <= 15; i++) { const v = i / 15, a = Math.PI * 0.98 - v * TAU * 0.98, r = mix(0.034, 0.017, v); path.push([0.03 + Math.cos(a) * r, 0.345 + Math.sin(a) * r * 1.05, v * 0.004]); }
    const sea = blend("#5b7a72", ["#8f9c92", (p) => smooth(0.3, 0.385, p.y) * 0.8], ["#2f4a47", (p) => smooth(0.16, 0.08, p.y) * 0.8]);
    rig.add("glaze", taper(path, [0.0078, 0.0092, 0.0084, 0.0076, 0.0072, 0.0062, 0.0046, 0.0028, 0.0012], n(92), n(14)), sea, root, { grain: 7, kind: "glass", ex: (p) => [0, 0.22 + 0.5 * smooth(0.25, 0.36, p.y), 0, 0] });
    // Verdigris wire and a cap where glass meets wood.
    rig.add("brass", turned([[0.0098, 0.076], [0.0122, 0.078], [0.0126, 0.082], [0.0112, 0.086], [0.0108, 0.096], [0.0118, 0.099], [0.0092, 0.101]], n(22)), "#8f8a72", root, { grain: 6, rough: 0.42 });
    rig.add("brass", taper(helix(3.5, 0.1, 0.135, (v) => 0.0098 - v * 0.0006, n(60)), [0.0009, 0.0009, 0.0005], n(60), 4), "#8f8a72", root, { grain: 8, rough: 0.4 });
    // The bell, cast thin, tarnished in the hollows.
    const silver = blend("#b9b6ab", ["#4a4a48", (p) => smooth(-0.0155, -0.0145, p.y) * smooth(-0.0125, -0.0135, p.y) * 0.8 + smooth(-0.005, -0.001, p.y) * 0.6]);
    rig.add("brass", ring(0.0033, 0.0008, 12, 5), "#a8a69c", hang, { p: [0, -0.0005, 0], grain: 6, rough: 0.35 });
    const bell: [number, number][] = [[0.0108, -0.0245], [0.0126, -0.025], [0.0129, -0.0235], [0.0112, -0.0205], [0.0094, -0.0155], [0.009, -0.0142], [0.0092, -0.0128], [0.0084, -0.0095], [0.0062, -0.0062], [0.0026, -0.0046], [0, -0.0042]];
    rig.add("brass", turned(bell, n(28)), silver, hang, { grain: 7, rough: 0.24 });
    rig.add("brass", ball(0.0034, n(10)), "#7a776c", clap, { p: [0, -0.0125, 0], rough: 0.35 });
  });
  const motes = new Motes(4);
  return { rig, motes, tip: [0.03, 0.385, 0], update(t) {
    const c = t % 5.2, r = Math.exp(-c * 1.1) * smooth(0, 0.08, c); hang.rotation.z = Math.sin(t * 1.5) * 0.08 + Math.sin(c * 14) * 0.5 * r; hang.rotation.x = Math.sin(t * 1.2) * 0.07; clap.rotation.z = -Math.sin(c * 14 - 0.9) * 0.6 * r;
    motes.set(0, GLOW, 0.028, 0.345, -0.006, 0.075, "#6d8278", 0.16 + r * 0.25);
    for (let i = 0; i < 2; i++) { const l = clamp01((c - i * 0.22) / 0.8); motes.set(1 + i, HALO, 0.0245, 0.328, 0, 0.012 + l * 0.07, "#b8cfc6", l > 0 ? (1 - l) * (1 - l) * 0.3 : 0); }
    motes.set(3, GLINT, 0.03, 0.326, 0.011, 0.013, "#e8f0ea", r * 0.9);
  } };
}

/** A smith's tuning fork in black iron, wound with copper, keeping a thimble of bad weather. */
function stormfork(q: Quality): Wand {
  const rig = new Rig("wand-stormfork", q), n = (x: number) => rig.n(x), root = rig.bone(null, 0, 0, 0);
  rig.model(() => {
    rig.add("fur", shaft(-0.1, 0.075, n(22), n(30), (v, a) => (0.0112 + 0.0036 * Math.sin(smooth(0, 1, v) * Math.PI) + (v < 0.06 ? 0.0022 : 0)) * (1 - 0.07 * Math.pow(Math.abs(Math.cos(a * 3)), 3))), blend("#5a4a3a", ["#2e261f", (p) => 0.4 + 0.4 * noise(Math.atan2(p.x, p.z), p.y)]), root, { grain: 2.4, rough: 0.5 });
    const iron = blend("#3b3c3e", ["#6e6a66", (_p, nn) => smooth(0.9, 1, Math.max(Math.abs(nn.x), Math.abs(nn.z))) * 0.35], ["#4a3a4a", (p) => smooth(0.33, 0.4, p.y) * 0.5], ["#7a4526", (p) => smooth(0.7, 1, Math.sin(p.y * 90 + p.x * 160)) * 0.35]);
    // Forged square, so every edge catches a light.
    const bar = (pts: Vec[], r: number[], along: number) => { const g = taper(pts, r, along, 4).toNonIndexed(); g.computeVertexNormals(); return g; };
    rig.add("iron", bar([[0, 0.066, 0], [0, 0.12, 0], [0, 0.19, 0], [0, 0.222, 0]], [0.0098, 0.0092, 0.0098, 0.0125], n(16)), iron, root, { grain: 7 });
    for (const s of both) rig.add("iron", bar([[0, 0.212, 0], [s * 0.014, 0.226, 0], [s * 0.0235, 0.248, 0], [s * 0.0225, 0.3, 0], [s * (s < 0 ? 0.0255 : 0.0245), s < 0 ? 0.372 : 0.352, 0], [s * 0.0205, s < 0 ? 0.402 : 0.376, 0]], [0.0118, 0.0102, 0.0088, 0.0078, 0.006, 0.0008], n(30)), iron, root, { grain: 7 });
    for (const [y, r] of [[-0.098, 0.0142], [0.064, 0.0142], [0.078, 0.0128]] as const) rig.add("iron", ring(r, 0.0023, n(24), 6), "#333436", root, { p: [0, y, 0], r: flat, s: [1, 1, 1.8], grain: 7 });
    rig.add("iron", ball(0.0125, n(16), 1, 0.7, 1), "#333436", root, { p: [0, -0.103, 0], grain: 7 });
    rig.add("brass", taper(helix(11, 0.128, 0.172, () => 0.0112, 11 * [7, 11, 15][q]), [0.0013, 0.002, 0.002, 0.0013], 11 * [7, 11, 15][q], [4, 5, 6][q]), blend("#8a4a2c", ["#3f5a50", (p) => smooth(0.6, 1, Math.sin(p.y * 240 + p.x * 200)) * 0.5]), root, { grain: 7, rough: 0.36 });
    for (const s of both) rig.add("brass", taper([[0, s < 0 ? 0.128 : 0.172, 0.0115], [s * 0.006, s < 0 ? 0.15 : 0.2, 0.011], [s * 0.0235, 0.252, 0.0085], [s * 0.0225, 0.29, 0.0076]], [0.0013, 0.0013, 0.0013, 0.0011], n(18), 5), "#8a4a2c", root, { grain: 7, rough: 0.36 });
    for (const s of both) rig.add("brass", taper(helix(3, 0.284, 0.296, () => 0.0088, n(36)), [0.0011, 0.0011], n(36), 4), "#8a4a2c", root, { p: [s * 0.0225, 0, 0], grain: 7, rough: 0.36 });
  });
  const motes = new Motes(11), arc = new Color("#a9c4e8"), haze = new Color("#23272e");
  return { rig, motes, tip: [0, 0.395, 0], update(t) {
    // A small weather system turns over between the tines, and sometimes loses its temper.
    const beat = Math.floor(t * 11), on = t % 3.4 < 0.32 && wobble(beat) > 0.35 ? 1 : 0;
    for (let i = 0; i < 7; i++) { const a = i * 0.9 + t * 0.5, y = 0.318 + Math.sin(i * 2.1 + t * 0.4) * 0.018; motes.set(i, SMOKE, Math.sin(a) * 0.0105, y, Math.cos(a) * 0.0105, 0.0195 + 0.004 * Math.sin(i + t * 0.8), haze, 0.62 + on * 0.1, i * 1.7 + t * 0.12); }
    motes.set(7, GLOW, 0, 0.32, 0.004, 0.07, arc, on * 0.8 + 0.05); motes.set(8, ARC, 0, 0.306 + wobble(beat) * 0.045, 0.012, 0.024, arc, on, Math.PI / 2 + (wobble(beat + 3) - 0.5) * 0.7); motes.set(9, ARC, 0.002, 0.345, 0.01, 0.021, arc, wobble(beat + 9) > 0.5 ? on * 0.8 : 0, Math.PI / 2 - 0.4);
    motes.set(10, EMBER, -0.0205, 0.402, 0, 0.004, arc, on);
  } };
}

/** Charred oak, split by the live ember that grew in it, held together by a smith. */
function emberheart(q: Quality): Wand {
  const rig = new Rig("wand-emberheart", q), n = (x: number) => rig.n(x), root = rig.bone(null, 0, 0, 0), heart = rig.bone(root, 0, 0.325, 0), G = "#18d868";
  rig.model(() => {
    const char = blend("#2b2320", ["#5a5049", (p, nn) => smooth(0.1, 0.8, nn.y + noise(Math.atan2(p.x, p.z), p.y) * 0.6) * 0.5], ["#4a3324", (p) => smooth(0.06, -0.04, p.y) * 0.85], ["#0d0b0a", (p) => smooth(0.18, 0.3, p.y) * 0.5]);
    // Charcoal breaks into little cushions: a net of cracks deepens towards the fire.
    const crazed = (a: number, y: number, v: number) => { const g = smooth(0.35, 0.95, v), u = Math.abs(((a * 1.9 + Math.sin(y * 70) * 0.35 + 9) % 1) - 0.5), w = Math.abs(((y * 74 + Math.sin(a * 3) * 0.3 + 9) % 1) - 0.5); return 1 - g * 0.16 * Math.max(smooth(0.13, 0.02, u), smooth(0.13, 0.02, w)); };
    rig.add("timber", shaft(-0.106, 0.292, n(38), n(96), (v, a) => (0.0132 + 0.0022 * Math.sin(v * 9 + 0.5) - 0.003 * smooth(0.3, 0.6, v) + 0.0058 * smooth(0.8, 1, v)) * crazed(a, v * 0.4, v) * (1 + 0.05 * noise(a, v * 0.12)) * (v < 0.02 ? 0.75 : 1), (v) => [Math.sin(v * 7) * 0.0032, Math.sin(v * 5 + 1) * 0.0022]), char, root, { grain: 9 });
    // Splinters of the split head stand round the ember like a crown of teeth.
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + wobble(k) * 0.5, c = Math.cos(a), s = Math.sin(a), h = 0.352 + wobble(k + 4) * 0.045, w = 0.0062 + wobble(k + 9) * 0.0022;
      rig.add("timber", taper([[c * 0.0075, 0.268, s * 0.0075], [c * 0.0155, 0.296, s * 0.0155], [c * 0.0205, 0.325, s * 0.0205], [c * 0.0165, h - 0.014, s * 0.0165], [c * 0.0085 + 0.002, h + 0.006, s * 0.0085]], [w, w * 0.95, w * 0.72, w * 0.5, 0.0005], n(20), n(8), 0.6), char, root, { grain: 9 });
    }
    // The ember: a coal, cracked, brighter in the cracks than on the faces.
    rig.add("lit", sculpt(ball(0.0142, n(30), 1, 1.2, 1), (p) => { const k = 0.9 + 0.2 * wobble(Math.round(p.x * 210) + Math.round(p.y * 180) * 7 + Math.round(p.z * 210) * 13); p.multiplyScalar(k); }), (p, nn, o) => { const k = wobble(Math.round(p.x * 260) + Math.round(p.y * 220) * 7 + Math.round(p.z * 260) * 13); o.set(G).multiplyScalar(0.10 + 3.2 * k * k * k + 0.4 * Math.max(0, -nn.y)); }, heart);
    // Hot seams run down from it and die away.
    for (const [a, low, w] of [[0.5, 0.2, 1], [2.7, 0.225, 0.8], [4.4, 0.17, 1]] as const) {
      const pts: Vec[] = Array.from({ length: 9 }, (_, i) => { const v = i / 8, y = mix(0.292, low, v), b = a + (wobble(i * 3 + a) - 0.5) * 0.55, sv = (y + 0.106) / 0.398, r = 0.0106 + 0.0022 * Math.sin(sv * 9 + 0.5) + 0.0052 * smooth(0.8, 1, sv); return [Math.sin(b) * r + Math.sin(sv * 7) * 0.0032, y, Math.cos(b) * r + Math.sin(sv * 5 + 1) * 0.0022]; });
      rig.add("lit", taper(pts, [0.0021 * w, 0.0017 * w, 0.0012 * w, 0.0004], n(26), 5), (p, _n, o) => { o.set(G).multiplyScalar(mix(0.05, 1.7, smooth(low, 0.29, p.y))); }, root);
    }
    // Hammered straps, each with its rivet, and a brass pommel.
    for (const [y, r] of [[0.262, 0.0148], [0.082, 0.0143], [-0.088, 0.0139]] as const) {
      const sv = (y + 0.106) / 0.398, x = Math.sin(sv * 7) * 0.0032, z = Math.sin(sv * 5 + 1) * 0.0022;
      rig.add("iron", sculpt(ring(r, 0.0021, n(30), 8), (p) => { const k = 1 + 0.045 * Math.sin(Math.atan2(p.y, p.x) * 11); p.x *= k; p.y *= k; p.z *= 2.6; }), "#3a3b3d", root, { p: [x, y, z], r: flat, grain: 7 });
      rig.add("brass", ball(0.0027, n(9), 1, 1, 0.6), "#a87b3c", root, { p: [x, y, z + r + 0.002], grain: 7 });
    }
    rig.add("brass", turned([[0, -0.119], [0.0075, -0.118], [0.0122, -0.113], [0.0128, -0.108], [0.0108, -0.104], [0.0118, -0.1], [0.0112, -0.097]], n(24)), "#9a7038", root, { grain: 6 });
  });
  const motes = new Motes(8), green = new Color("#1fc766");
  return { rig, motes, tip: [0, 0.395, 0], update(t) {
    const beat = Math.pow(Math.max(0, Math.sin(t * 2)), 4) + 0.5 * Math.pow(Math.max(0, Math.sin(t * 2 - 0.7)), 6); rig.lit.color.setScalar(0.72 + beat * 0.7); heart.rotation.y = t * 0.1;
    motes.set(0, GLOW, 0, 0.325, 0, 0.1, green, 0.26 + beat * 0.22); motes.set(1, SMOKE, 0.003, 0.4 + Math.sin(t * 0.7) * 0.004, 0, 0.02, "#0c1510", 0.25, t * 0.3);
    for (let i = 2; i < 8; i++) { const l = (t * 0.3 + i / 6) % 1, a = i * 2.4 + l * 3; motes.set(i, EMBER, Math.sin(a) * (0.008 + l * 0.018), 0.335 + l * 0.13, Math.cos(a) * (0.008 + l * 0.018), 0.0034 * (1 - l * 0.6), green, (1 - l) * smooth(0, 0.1, l) * (0.5 + 0.5 * wobble(i + Math.floor(t * 9)))); }
  } };
}

/** A lamplighter's masterpiece: ebony and brass, with the first light of a morning kept in blown glass. */
function firstLight(q: Quality): Wand {
  const rig = new Rig("wand-firstlight", q), n = (x: number) => rig.n(x), root = rig.bone(null, 0, 0, 0), sun = rig.bone(root, 0, 0.338, 0), hoop = rig.bone(root, 0, 0.338, 0), hoop2 = rig.bone(root, 0, 0.338, 0), R = 0.0285;
  rig.model(() => {
    const ebony = blend("#2a201c", ["#4a352a", (p) => 0.35 + 0.35 * noise(Math.atan2(p.x, p.z), p.y)]), old = blend("#a87b3c", ["#5a4526", (_p, nn) => smooth(0.1, -0.8, nn.y) * 0.6]);
    rig.add("fur", shaft(-0.092, 0.262, n(28), n(60), (v, a) => (0.0125 + 0.003 * Math.sin(smooth(0, 0.5, v) * Math.PI) - 0.0052 * smooth(0.45, 1, v)) * (1 - 0.055 * smooth(0.47, 0.5, v) * smooth(0.97, 0.94, v) * (0.5 + 0.5 * Math.cos(a * 8)))), ebony, root, { grain: 2.4, rough: 0.24 });
    // Fillets of brass wire inlaid round the grip in a long spiral.
    for (const f of [0, Math.PI]) rig.add("brass", taper(helix(2.6, -0.075, 0.062, (v) => 0.01235 + 0.003 * Math.sin(smooth(0, 0.5, (v * 0.137 + 0.017) / 0.354) * Math.PI), n(70), f), [0.0008, 0.0011, 0.0011, 0.0008], n(70), 5), old, root, { grain: 7 });
    rig.add("brass", turned([[0, -0.118], [0.0035, -0.1172], [0.0052, -0.114], [0.004, -0.1105], [0.0062, -0.1085], [0.0118, -0.105], [0.0142, -0.099], [0.0142, -0.095], [0.0122, -0.0915], [0.0132, -0.0885], [0.0128, -0.0855]], n(30)), old, root, { grain: 6 });
    rig.add("brass", turned([[0.0118, 0.071], [0.0142, 0.0725], [0.0146, 0.076], [0.0128, 0.079], [0.0122, 0.086], [0.0136, 0.0885], [0.0138, 0.092], [0.0112, 0.0945]], n(30)), old, root, { grain: 6 });
    rig.add("brass", turned([[0.0078, 0.252], [0.0098, 0.254], [0.0102, 0.258], [0.0086, 0.262], [0.0078, 0.27], [0.0098, 0.2755], [0.0108, 0.279], [0.0096, 0.282], [0.0128, 0.2895], [0.0182, 0.2985], [0.0205, 0.306], [0.0212, 0.3095], [0.0196, 0.3098], [0.0152, 0.302], [0, 0.297]], n(34)), old, root, { grain: 6 });
    // Six ribs, a crown and a finial, all pinned.
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU, c = Math.cos(a), s = Math.sin(a); rig.add("brass", taper([[c * 0.0198, 0.307, s * 0.0198], [c * R, 0.327, s * R], [c * R, 0.35, s * R], [c * 0.0175, 0.3755, s * 0.0175], [c * 0.0045, 0.386, s * 0.0045]], [0.0019, 0.0014, 0.0013, 0.0014, 0.0017], n(18), 6), old, root, { grain: 7 });
      rig.add("brass", ball(0.0019, 6), old, root, { p: [c * 0.0212, 0.3055, s * 0.0212], grain: 7 });
      for (const d of both) rig.add("brass", taper([[c * R, 0.332, s * R], [Math.cos(a + d * 0.2) * (R - 0.0005), 0.3245, Math.sin(a + d * 0.2) * (R - 0.0005)], [Math.cos(a + d * 0.42) * 0.0265, 0.3205, Math.sin(a + d * 0.42) * 0.0265], [Math.cos(a + d * 0.34) * 0.0262, 0.316, Math.sin(a + d * 0.34) * 0.0262]], [0.0009, 0.0008, 0.0008, 0.0011], n(8), 4), old, root, { grain: 7 });
    }
    rig.add("brass", turned([[0.0072, 0.3835], [0.0078, 0.387], [0.0052, 0.3895], [0.0042, 0.3935], [0.0062, 0.397], [0.0058, 0.401], [0.0026, 0.405], [0.0012, 0.4135], [0, 0.4185]], n(24)), old, root, { grain: 6 });
    for (const [b, r] of [[hoop, 0.0245], [hoop2, 0.0212]] as const) { rig.add("brass", ring(r, 0.0009, n(46), 5), old, b, { r: flat, s: [1, 1, 2.2], grain: 7 }); rig.add("brass", ball(0.0023, 8), "#c39a55", b, { p: [r, 0, 0], grain: 7 }); }
    // The light itself: a filament of sun in cloudy glass.
    rig.add("lit", ball(0.0075, n(16)), (_p, nn, o) => { o.set("#ff9a42").multiplyScalar(3.2 + nn.y * 1.4); }, sun);
    for (let k = 0; k < 9; k++) { const a = k * 2.4, y = 1 - (k + 0.5) / 4.5, w = Math.sqrt(1 - y * y); rig.add("lit", taper([[0, 0, 0], [Math.cos(a) * w * 0.009, y * 0.009, Math.sin(a) * w * 0.009], [Math.cos(a + 0.5) * w * 0.0155, y * 0.0155, Math.sin(a + 0.5) * w * 0.0155]], [0.0018, 0.0011, 0.0002], 6, 4), (_p, _n, o) => { o.set("#ff8a38").multiplyScalar(1.6); }, sun); }
  });
  const motes = new Motes(7), gold = new Color("#e8903c");
  return { rig, motes, tip: [0, 0.42, 0], update(t) {
    const b = Math.sin(t * 1.3); hoop.rotation.set(0.42, t * 0.35, 0.2); hoop2.rotation.set(-0.6, -t * 0.5, 0.5); sun.rotation.set(t * 0.2, t * 0.3, 0); sun.scale.setScalar(1 + b * 0.04); rig.lit.color.setScalar(0.95 + b * 0.12 + Math.sin(t * 7.1) * 0.03);
    motes.set(0, GLOW, 0, 0.338, 0, 0.12, gold, 0.42 + b * 0.05); motes.set(1, GLINT, 0.0205, 0.352, 0.021, 0.012, "#ffe2b0", smooth(0.86, 0.93, (t * 0.19) % 1) * smooth(1, 0.94, (t * 0.19) % 1));
    for (let i = 2; i < 7; i++) { const l = (t * 0.13 + i / 5) % 1, a = i * 2.4 + l * 2.5; motes.set(i, EMBER, Math.sin(a) * (0.02 + l * 0.03), 0.335 + l * 0.12, Math.cos(a) * (0.02 + l * 0.03), 0.0028, "#f0b468", Math.sin(l * Math.PI) * 0.75); }
  } };
}

const MAKERS: Record<string, (q: Quality) => Wand> = {
  "wand-bramble": bramble, "wand-toffee": toffee, "wand-tidebell": tidebell, "wand-stormfork": stormfork, "wand-emberheart": emberheart, "wand-firstlight": firstLight,
};
export function makeWand(id: string, q: Quality): Prop {
  const w = (MAKERS[id] ?? bramble)(q), object = w.rig.object, offset = w.rig.phase;
  object.add(w.motes.mesh); object.name = id; object.userData.tip = new Vector3(...w.tip);
  const update = (_dt: number, t: number) => { w.update(t + offset); w.motes.flush(); };
  update(0, 0);
  return { object, seat: "none", update, dispose() { w.motes.dispose(); w.rig.dispose(); } };
}
