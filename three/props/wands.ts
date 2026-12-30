/** Six wands. The grip is at the origin and the business end points up. */
import { CylinderGeometry, IcosahedronGeometry, Color, Object3D, Vector3, type Bone, type BufferGeometry } from "three";
import type { Prop, Quality } from "../contracts";
import { BOLT, DUST, GLOW, HALO, Motes, Rig, STAR, wobble } from "./rig";
import { ball, clamp01, coin, cutout, fade, leaf, mix, ring, sculpt, smooth, starShape, taper, turned, type Paint, type Vec } from "./shapes";

type Parts = { rig: Rig; motes: Motes; tip: Vec; tipBone: Bone; update(dt: number, t: number): void };
const TAU = Math.PI * 2;

/** Lobed column twisted along its length, like pulled sugar. */
function twist(y0: number, y1: number, radius: (v: number) => number, lobes: number, turns: number, depth: number, around: number, along: number): BufferGeometry {
  return sculpt(new CylinderGeometry(1, 1, 1, around, along, true), (p) => {
    const v = p.y + 0.5, a = Math.atan2(p.x, p.z), r = radius(v) * (1 + depth * Math.cos(lobes * a));
    const b = a + turns * TAU * v;
    p.set(Math.sin(b) * r, mix(y0, y1, v), Math.cos(b) * r);
  });
}

function bramble(q: Quality): Parts {
  const rig = new Rig("wand-bramble", q, false, true), n = (x: number) => rig.n(x);
  const root = rig.bone(null, 0, 0, 0), top = rig.bone(root, 0.02, 0.36, 0), sprig = rig.bone(top, 0.036, 0.32, 0.03), bud = rig.bone(top, 0.075, 0.575, 0);
  const bark = fade("#7a3d3a", "#c98a4c", -0.12, 0.55), young = fade("#a8623c", "#a7c957", 0.25, 0.6);
  const strand = (off: number, r: number): Vec[] => Array.from({ length: 15 }, (_, i) => {
    const v = i / 14, a = off + v * TAU * 1.6, w = r * (1 - v * 0.55);
    return [Math.sin(a) * w + Math.sin(v * 5) * 0.022, mix(-0.13, 0.5, v), Math.cos(a) * w] as const;
  });
  rig.model(() => {
    const bend = { chain: [root, top] as const, along: (p: Vector3) => smooth(0.2, 0.5, p.y) };
    rig.add("matte", taper(strand(0, 0.026), [0.034, 0.036, 0.03, 0.026, 0.018], n(40), n(10)), bark, bend);
    const second = strand(Math.PI, 0.026);
    rig.add("matte", taper([...second, [0.0, 0.56, -0.01], [0.03, 0.605, 0], [0.075, 0.6, 0.005], [0.085, 0.565, 0]], [0.036, 0.032, 0.03, 0.024, 0.02, 0.012], n(48), n(10)), young, bend);
    rig.add("matte", ball(0.05, n(14), 1, 0.8, 1), "#6d3440", root, { p: [0.005, -0.125, 0] });
    rig.add("matte", ball(0.03, n(10), 1.2, 0.7, 1), "#8a4a48", root, { p: [0.028, -0.1, 0.022] });
    // Thorns, fat and friendly.
    ([[0.18, 0.6, 1], [0.27, 3.4, 0.9], [0.36, 1.9, 1], [0.45, 4.9, 0.8], [0.52, 2.6, 0.7]] as const).forEach(([y, a, s]) =>
      rig.add("matte", taper([[0, 0, 0], [0.028, 0.012, 0], [0.05, 0.036, 0]], [0.017, 0.011, 0.002], 5, n(7)), fade("#c98a4c", "#ffd9a0", 0.01, 0.036), bend, { p: [Math.sin(a) * 0.03, y, Math.cos(a) * 0.032], r: [0, a - Math.PI / 2, 0], s: s * 1.35 }));
    // Moss cuff above the hand.
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; rig.add("matte", ball(0.021, n(8)), i % 2 ? "#6fb23f" : "#97d14d", root, { p: [Math.sin(a) * 0.05, 0.092 + (i % 3) * 0.008, Math.cos(a) * 0.05] }); }
    // The stubborn leaf, and a smaller one that gave in.
    rig.add("matte", taper([[0, 0, 0], [0.03, 0.02, 0.01], [0.05, 0.035, 0.015]], [0.009, 0.007, 0.006], 5, 6), "#7fae3c", sprig);
    rig.add("gloss", leaf(0.17, 0.062, 0.012, n(16), 0.3), (p, _n, o) => { o.set("#3fa845").lerp(new Color("#c6f05a"), clamp01(p.y / 0.17) * 0.6 + (Math.abs(p.x) < 0.007 ? 0.5 : 0)); }, sprig, { p: [0.045, 0.03, 0.015], r: [0.1, 0.2, -0.95] });
    rig.add("gloss", leaf(0.085, 0.034, 0.009, n(12), 0.3), fade("#3fa845", "#a7e04e", 0, 0.08), top, { p: [-0.02, 0.13, 0.0], r: [0.1, -0.2, 1.1] });
    // Lantern-berry at the tip.
    rig.add("lit", ball(0.036, n(14), 1, 1.12, 1), fade("#ff3f86", "#ffc3a8", -0.03, 0.035), bud, { p: [0.008, -0.03, 0] });
    for (let i = 0; i < 4; i++) rig.add("matte", leaf(0.036, 0.013, 0.005, 6, -0.4), "#7fc043", bud, { p: [0.008, 0.002, 0], r: [2.2, (i / 4) * TAU, 0] });
  });
  const motes = new Motes(5);
  return {
    rig, motes, tip: [0.03, 0.62, 0], tipBone: top,
    update(_dt, t) {
      const tickle = smooth(0.75, 0.8, (t * 0.23) % 1) * smooth(1, 0.9, (t * 0.23) % 1);
      top.rotation.z = Math.sin(t * 1.4) * 0.035 + Math.sin(t * 31) * 0.03 * tickle;
      sprig.rotation.set(Math.sin(t * 1.9) * 0.1, 0, Math.sin(t * 2.3) * 0.12 + Math.sin(t * 34) * 0.32 * tickle);
      bud.rotation.z = Math.sin(t * 2.1 + 1) * 0.16;
      const pulse = 1 + Math.sin(t * 2.6) * 0.18;
      rig.lit.color.setScalar(1.25 * pulse);
      motes.set(0, GLOW, 0.083, 0.545, 0, 0.13 * pulse, "#ff5f9a", 0.75);
      for (let i = 1; i < 5; i++) { const l = (t * 0.32 + i * 0.25) % 1, a = i * 2.2 + t * 0.8; motes.set(i, i % 2 ? STAR : DUST, 0.05 + Math.sin(a) * 0.09, 0.5 + l * 0.2, Math.cos(a) * 0.09, (i % 2 ? 0.032 : 0.009) * Math.sin(l * Math.PI), i % 2 ? "#ffd0e0" : "#c9f56a", 0.9); }
    },
  };
}

function toffee(q: Quality): Parts {
  const rig = new Rig("wand-toffee", q, false, true), n = (x: number) => rig.n(x);
  const root = rig.bone(null, 0, 0, 0), drop = rig.bone(root, 0, 0.555, 0), drip = rig.bone(root, 0.032, 0.5, 0.02), bow = rig.bone(root, 0, 0.115, 0);
  const amber = new Color("#ff9a1f"), deep = new Color("#a63c10"), honey = new Color("#ffd777");
  const sugar: Paint = (p, _n, o) => { const r = Math.hypot(p.x, p.z), v = clamp01((p.y - 0.1) / 0.42), e = smooth(0.8, 1.2, r / mix(0.043, 0.032, v)); o.copy(deep).lerp(amber, e).lerp(honey, e * smooth(0.35, 1, v) * 0.75); };
  const cream = new Color("#fff0d2"), rose = new Color("#f0476f");
  rig.model(() => {
    rig.add("gloss", twist(0.1, 0.535, (v) => mix(0.043, 0.03, v) * (1 + 0.1 * Math.sin(v * 9)), 3, 2.6, 0.27, n(24), n(30)), sugar, root);
    // Waxed-paper wrapper, pinched and frilled at both ends.
    rig.add("matte", twist(-0.1, 0.085, (v) => 0.044 + 0.007 * Math.sin(v * Math.PI), 10, 0.324, 0.05, q ? 40 : 20, 4), (p, _n, o) => { const a = Math.atan2(p.x, p.z) - (p.y + 0.1) * 11; o.copy(Math.sin(a * 5) > 0 ? rose : cream); }, root);
    const frill = (up: number) => sculpt(new CylinderGeometry(1, 0.35, 1, n(36), 2, true), (p) => {
      const v = p.y + 0.5, a = Math.atan2(p.x, p.z), r = 0.03 + v * v * 0.05 + 0.011 * v * Math.cos(a * 9);
      p.set(Math.sin(a) * r, up * (v * 0.05 + 0.008 * v * Math.sin(a * 9 + 1)), Math.cos(a) * r);
    });
    for (const up of [1, -1]) {
      const y = up > 0 ? 0.083 : -0.098;
      const paint = fade(up > 0 ? "#f0476f" : "#fff0d2", up > 0 ? "#fff0d2" : "#f0476f", up > 0 ? 0.012 : -0.045, up > 0 ? 0.045 : -0.012);
      rig.add("matte", frill(up), paint, root, { p: [0, y, 0] });
      rig.add("matte", inside(frill(up)), paint, root, { p: [0, y, 0] });
      rig.add("gloss", ring(0.036, 0.011, n(20)), "#ffa30f", root, { p: [0, y, 0], r: [Math.PI / 2, 0, 0] });
    }
    for (const s of [-1, 1]) rig.add("gloss", taper([[0, 0, 0.04], [s * 0.035, 0.022, 0.05], [s * 0.052, 0, 0.05], [s * 0.032, -0.014, 0.046], [0, 0, 0.04]], [0.007, 0.009, 0.01, 0.009, 0.007], 14, 6), "#ffa30f", bow, { p: [0, -0.032, 0] });
    rig.add("gloss", ball(0.013, n(9)), "#ffcb30", bow, { p: [0, -0.032, 0.046] });
    // A swirled caramel sits on top and never stops being warm.
    const c1 = new Color("#ffe2a0"), c2 = new Color("#f58a1c");
    rig.add("lit", sculpt(ball(0.064, n(32)), (p) => { const l = Math.hypot(p.x, p.y), a = Math.atan2(p.y, p.x) + l * 42; const k = 1 + 0.055 * Math.sin(a * 2) * smooth(0, 0.02, l); p.z *= 0.74 * k; p.x *= k; p.y *= k; }), (p, _n, o) => {
      const l = Math.hypot(p.x, p.y), a = Math.atan2(p.y, p.x) + l * 42; o.copy(c2).lerp(c1, smooth(-0.35, 0.5, Math.sin(a * 2)) * 0.9).multiplyScalar(0.72 + 0.34 * smooth(-0.06, 0.06, p.y));
    }, drop, { p: [0, 0.03, 0] });
    rig.add("gloss", ball(0.036, n(14), 1, 0.7, 1), "#d86a14", root, { p: [0, 0.535, 0] });
    rig.add("gloss", taper([[0, 0.03, 0], [0, 0, 0], [0, -0.045, 0]], [0.008, 0.01, 0.017], 6, n(8)), fade("#ffb648", "#ff8a1a", -0.05, 0.02), drip);
  });
  const motes = new Motes(5);
  return {
    rig, motes, tip: [0, 0.66, 0], tipBone: drop,
    update(_dt, t) {
      drop.rotation.y = Math.sin(t * 0.9) * 0.5; drop.scale.setScalar(1 + Math.sin(t * 2) * 0.03);
      const d = (t * 0.22) % 1; drip.scale.set(1 - d * 0.15, 0.5 + smooth(0, 0.8, d) * 0.8 - smooth(0.9, 1, d) * 0.8, 1 - d * 0.15);
      rig.lit.color.setScalar(1.2 + Math.sin(t * 2) * 0.15);
      motes.set(0, GLOW, 0, 0.585, 0, 0.2 + Math.sin(t * 2) * 0.015, "#ff9a2e", 0.5);
      const g = (t * 0.45) % 1.6; motes.set(1, STAR, Math.sin(g * 9) * 0.035, 0.12 + g * 0.42, 0.045, 0.055 * Math.sin(clamp01(g) * Math.PI), "#fff0c0", 1);
      for (let i = 2; i < 5; i++) { const l = (t * 0.28 + i / 3) % 1; motes.set(i, DUST, Math.sin(i * 2.4 + l * 5) * 0.075, 0.55 + l * 0.17, Math.cos(i * 2.4 + l * 5) * 0.075, 0.009 * Math.sin(l * Math.PI), "#ffcf6b", 1); }
    },
  };
}
/** The other face of an open shell. */
function inside(g: BufferGeometry): BufferGeometry {
  const ix = g.index;
  if (ix) for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); }
  g.computeVertexNormals();
  return g;
}

function tidebell(q: Quality): Parts {
  const rig = new Rig("wand-tidebell", q, false, true), n = (x: number) => rig.n(x);
  const root = rig.bone(null, 0, 0, 0), hang = rig.bone(root, 0.088, 0.612, 0), clap = rig.bone(hang, 0.088, 0.572, 0);
  const lo = new Color("#0f7f93"), hi = new Color("#7ff5e2"), foam = new Color("#eafff6");
  const glass: Paint = (p, nn, o) => { const v = smooth(-0.1, 0.62, p.y); o.copy(lo).lerp(hi, clamp01(v * 0.75 + nn.y * 0.22 + nn.x * 0.12)); if (Math.sin(p.y * 38 + Math.atan2(p.x, p.z) * 1) > 0.93) o.lerp(foam, 0.65); };
  rig.model(() => {
    const path: Vec[] = [[0, -0.12, 0], [0.012, 0.02, 0], [-0.012, 0.16, 0], [0.004, 0.3, 0], [-0.03, 0.42, 0]];
    for (let i = 0; i <= 13; i++) { const v = i / 13, a = Math.PI * 0.94 - v * TAU * 0.78, r = mix(0.128, 0.118, v); path.push([0.085 + Math.cos(a) * r, 0.52 + Math.sin(a) * r, v * 0.03]); }
    rig.add("gloss", taper(path, [0.034, 0.042, 0.037, 0.036, 0.034, 0.031, 0.026, 0.02, 0.013], n(60), n(11)), glass, root);
    // Three little breakers run along the outside of the curl.
    ([[1.02, 2.62, 1], [0.99, 1.95, 0.85], [0.93, 1.3, 0.7]] as const).forEach(([k, a, s]) =>
      rig.add("gloss", taper([[0, 0, 0], [0.03, 0.022, 0], [0.034, 0.055, 0], [0.008, 0.066, 0]], [0.021, 0.018, 0.012, 0.004], 9, n(8)), fade("#4fe0d2", "#f2fffa", 0.005, 0.055), root, { p: [0.085 + Math.cos(a) * 0.13 * k, 0.52 + Math.sin(a) * 0.13 * k, 0.004], r: [0, 0, a - Math.PI / 2 - 0.3], s }));
    // Rope grip and a pearl.
    for (let i = 0; i < 6; i++) rig.add("matte", ring(0.041, 0.0135, n(14), 5), i % 2 ? "#fff0d2" : "#f7c98b", root, { p: [0.006 - i * 0.001, -0.065 + i * 0.024, 0], r: [Math.PI / 2 + 0.16, 0, 0] });
    rig.add("gloss", ball(0.045, n(16)), fade("#d9b8ff", "#fff8f0", -0.04, 0.03), root, { p: [0, -0.135, 0] });
    rig.add("gloss", ring(0.036, 0.01, n(18)), "#e8eefc", root, { p: [0.002, -0.1, 0], r: [Math.PI / 2, 0, 0] });
    // The bell.
    const silver = fade("#8fa3d8", "#ffffff", -0.095, -0.01);
    rig.add("gloss", ring(0.015, 0.0055, 12, 5), "#ffffff", hang, { p: [0, -0.004, 0] });
    const bell: [number, number][] = [[0.052, -0.105], [0.066, -0.108], [0.069, -0.099], [0.056, -0.083], [0.047, -0.06], [0.042, -0.036], [0.026, -0.019], [0, -0.014]];
    rig.add("gloss", turned(bell, n(24), 18), silver, hang);
    rig.add("gloss", inside(turned(bell.slice(3).map(([r, y]) => [r * 0.95, y - 0.004] as const), n(20))), "#5a5aa8", hang);
    rig.add("gloss", ring(0.052, 0.0055, n(22), 5), "#ffd166", hang, { p: [0, -0.077, 0], r: [Math.PI / 2, 0, 0] });
    rig.add("gloss", ball(0.021, n(10)), "#ffa30f", clap, { p: [0, -0.072, 0] });
  });
  const motes = new Motes(6);
  return {
    rig, motes, tip: [0.06, 0.66, 0], tipBone: root,
    update(_dt, t) {
      const c = t % 4.2, ringing = Math.exp(-c * 1.1) * smooth(0, 0.08, c);
      hang.rotation.z = Math.sin(t * 1.7) * 0.08 + Math.sin(c * 13) * 0.62 * ringing;
      hang.rotation.x = Math.sin(t * 1.3) * 0.06;
      clap.rotation.z = -Math.sin(c * 13 - 0.9) * 0.55 * ringing - hang.rotation.z * 0.3;
      for (let i = 0; i < 2; i++) { const l = clamp01((c - i * 0.28) / 0.9); motes.set(i, HALO, 0.088, 0.53, 0, 0.05 + l * 0.22, "#a8fff0", (1 - l) * 0.65 * (l > 0 ? 1 : 0)); }
      motes.set(2, GLOW, 0.088, 0.53, -0.02, 0.19, "#4fe8d8", 0.35 + ringing * 0.5);
      for (let i = 3; i < 6; i++) { const l = (t * 0.35 + i / 3) % 1, a = i * 2.1 + l * 2; motes.set(i, i === 3 ? STAR : DUST, 0.085 + Math.cos(a) * 0.15, 0.5 + Math.sin(a) * 0.15, 0.04, (i === 3 ? 0.05 : 0.01) * Math.sin(l * Math.PI), "#d8fff6", 0.9); }
    },
  };
}

function stormfork(q: Quality): Parts {
  const rig = new Rig("wand-stormfork", q, false, true), n = (x: number) => rig.n(x);
  const root = rig.bone(null, 0, 0, 0), cloud = rig.bone(root, 0.0, 0.5, 0), puff = rig.bone(cloud, 0.03, 0.52, 0.01);
  const steel = fade("#3b2f8f", "#8b7bff", -0.1, 0.62), copper = fade("#e0713c", "#ffc07a", -0.02, 0.02);
  rig.model(() => {
    rig.add("gloss", taper([[0, -0.12, 0], [0.008, 0.02, 0], [0, 0.16, 0], [0, 0.27, 0]], [0.034, 0.038, 0.032, 0.042], n(18), n(12)), steel, root);
    // Uneven prongs: the left one is taller and knows it.
    rig.add("gloss", taper([[0, 0.25, 0], [-0.075, 0.31, 0], [-0.118, 0.4, 0], [-0.1, 0.5, 0], [-0.128, 0.585, 0], [-0.098, 0.675, 0]], [0.038, 0.034, 0.03, 0.028, 0.022, 0.006], n(28), n(10)), steel, root);
    rig.add("gloss", taper([[0, 0.25, 0], [0.075, 0.305, 0], [0.122, 0.385, 0], [0.102, 0.465, 0], [0.135, 0.545, 0], [0.12, 0.59, 0]], [0.038, 0.034, 0.03, 0.027, 0.021, 0.006], n(26), n(10)), steel, root);
    const coil: Vec[] = Array.from({ length: 27 }, (_, i) => { const a = (i / 26) * TAU * 4; return [Math.sin(a) * 0.041, 0.13 + (i / 26) * 0.1, Math.cos(a) * 0.041] as const; });
    rig.add("gloss", taper(coil, [0.005, 0.0105, 0.0105, 0.0105, 0.005], n(48), 5), copper, root);
    for (const [x, y, r] of [[-0.118, 0.4, 0.35], [0.121, 0.385, -0.35]] as const) rig.add("gloss", ring(0.031, 0.011, n(16)), "#ff9a5c", root, { p: [x, y, 0], r: [Math.PI / 2, r, 0] });
    for (let i = 0; i < 3; i++) rig.add("matte", ring(0.04, 0.015, n(18)), i % 2 ? "#ff8f5a" : "#5b45c9", root, { p: [0.004, -0.055 + i * 0.045, 0], r: [Math.PI / 2 + 0.2, 0, 0] });
    rig.add("gloss", sculpt(ball(0.05, n(14)), (p) => { p.y *= 0.95; if (p.y < 0) p.multiplyScalar(1 + p.y * 3); }), copper, root, { p: [0, -0.135, 0] });
    const puffPaint: Paint = (p, nn, o) => { o.set("#5a48d8").lerp(new Color("#fff2ff"), smooth(-0.7, 0.95, nn.y + p.y * 4)); };
    ([[0, 0.012, 0, 0.066], [-0.052, -0.006, 0.012, 0.045], [-0.02, 0.045, -0.02, 0.046], [0.012, -0.012, 0.045, 0.04], [0, -0.008, -0.045, 0.043]] as const).forEach(([x, y, z, r]) => rig.add("matte", ball(r, n(13), 1, 0.92, 1), puffPaint, cloud, { p: [x, y, z] }));
    ([[0.026, -0.014, 0.012, 0.046], [0.005, 0.026, 0.02, 0.045]] as const).forEach(([x, y, z, r]) => rig.add("matte", ball(r, n(13), 1, 0.92, 1), puffPaint, puff, { p: [x, y, z] }));
  });
  const motes = new Motes(9), flash = new Color("#ffd12e"), rain = new Color("#8fd8ff");
  return {
    rig, motes, tip: [0, 0.67, 0], tipBone: root,
    update(_dt, t) {
      cloud.position.y = 0.5 + Math.sin(t * 1.6) * 0.01; cloud.rotation.y = Math.sin(t * 0.7) * 0.3;
      const k = 1 + Math.sin(t * 2.4) * 0.05; puff.scale.set(k, 2 - k, k);
      // Two quick strikes, then a sulk.
      const beat = Math.floor(t * 9), on = wobble(beat) > 0.66 || t % 1.9 < 0.3;
      const s = on ? 1 : 0; cloud.scale.setScalar(1 + s * 0.05);
      motes.set(0, GLOW, 0, 0.49, 0.03, 0.24, flash, 0.16 + s * 0.45);
      motes.set(1, BOLT, -0.012, 0.385, 0.05, 0.085, flash, s, 0.1 + (beat % 5) * 0.03);
      motes.set(2, BOLT, 0.066, 0.545, 0.05, 0.06, flash, wobble(beat + 9) > 0.55 ? s : 0, 1.4);
      motes.set(3, BOLT, -0.07, 0.565, 0.05, 0.06, flash, wobble(beat + 5) > 0.55 ? s : 0, -1.1);
      for (let i = 4; i < 9; i++) { const l = (t * 1.1 + i * 0.37) % 1; motes.set(i, DUST, Math.sin(i * 2.6) * 0.05, 0.45 - l * 0.16, Math.cos(i * 3.1) * 0.05, 0.0085 * (1 - l * 0.6), rain, 1 - l * l); }
    },
  };
}

function emberheart(q: Quality): Parts {
  const rig = new Rig("wand-emberheart", q, false, true), n = (x: number) => rig.n(x);
  const root = rig.bone(null, 0, 0, 0), heart = rig.bone(root, 0, 0.5, 0);
  const char: Paint = (p, nn, o) => { o.set("#4a2d52").lerp(new Color("#8a5a63"), clamp01(0.3 + nn.y * 0.35 + Math.sin(Math.atan2(p.x, p.z) * 5 + p.y * 14) * 0.3)); o.lerp(new Color("#2fae74"), smooth(0.3, 0.42, p.y) * 0.32); };
  rig.model(() => {
    const trunk = sculpt(taper([[0, -0.13, 0], [0.012, 0, 0], [-0.012, 0.15, 0.004], [0.006, 0.28, 0], [0, 0.39, 0]], [0.046, 0.04, 0.037, 0.04, 0.062], n(34), n(18)), (p) => { const a = Math.atan2(p.x, p.z), k = 1 + 0.1 * Math.sin(a * 5 + p.y * 14); p.x *= k; p.z *= k; });
    rig.add("matte", trunk, char, root);
    // Five roots grip the ember, no two alike.
    ([[0.2, 1, 0.68], [1.5, 0.86, 0.6], [2.8, 1.06, 0.66], [4.0, 0.9, 0.61], [5.2, 1.0, 0.7]] as const).forEach(([a, w, y]) => {
      const c = Math.cos(a), s = Math.sin(a), at = (r: number, h: number, turn = 0): Vec => [Math.cos(a + turn) * r * w, h, Math.sin(a + turn) * r * w];
      rig.add("matte", taper([[c * 0.02, 0.36, s * 0.02], at(0.085, 0.42), at(0.112, 0.505, 0.12), at(0.082, 0.59, 0.28), at(0.026, y, 0.45)], [0.026, 0.026, 0.022, 0.017, 0.005], n(20), n(8)), char, root);
    });
    rig.add("matte", taper([[0.02, 0.2, 0], [0.06, 0.235, 0.01], [0.075, 0.275, 0.02]], [0.018, 0.013, 0.004], 7, n(7)), char, root);
    // The ember itself, cut like a coal.
    const coal = new IcosahedronGeometry(0.076, q === 0 ? 0 : 1);
    coal.computeVertexNormals();

    rig.add("lit", coal, (_p, nn, o) => { const k = wobble(Math.round(nn.x * 40) + Math.round(nn.y * 40) * 7 + Math.round(nn.z * 40) * 13); o.set("#009447").lerp(new Color("#6dff1f"), clamp01(k * 0.7 + nn.y * 0.3 - 0.1)); }, heart, { s: [1, 1.16, 1] });
    // Hot cracks down the wood.
    ([[0.35, 0.32, 0.12], [2.4, 0.3, 0.02], [4.3, 0.34, 0.16]] as const).forEach(([a, top, low]) => {
      const pts: Vec[] = Array.from({ length: 7 }, (_, i) => { const v = i / 6, b = a + (i % 2 ? 0.2 : -0.16), y = mix(top + 0.06, low, v), r = 0.036 + smooth(0.28, 0.39, y) * 0.016; return [Math.sin(b) * r, y, Math.cos(b) * r]; });
      rig.add("lit", taper(pts, [0.002, 0.0105, 0.008, 0.007, 0.002], n(16), 5), fade("#00a34a", "#7dff52", low, top), root);
    });
    // Gold collars, because gold comes close to it.
    rig.add("gloss", ring(0.044, 0.013, n(20)), fade("#cc7010", "#ffcb30", -0.02, 0.02), root, { p: [0.004, 0.092, 0], r: [Math.PI / 2 + 0.1, 0, 0] });
    rig.add("gloss", ring(0.046, 0.013, n(20)), fade("#cc7010", "#ffcb30", -0.02, 0.02), root, { p: [0.004, -0.085, 0], r: [Math.PI / 2 - 0.1, 0, 0] });
    rig.add("gloss", coin(0.034, 0.012, n(14)), "#ffa30f", root, { p: [0, 0.0915, 0.055], r: [Math.PI / 2, 0, 0] });
  });
  const motes = new Motes(9), green = new Color("#22ff55"), deep = new Color("#0fd850");
  return {
    rig, motes, tip: [0, 0.7, 0], tipBone: root,
    update(_dt, t) {
      const beat = Math.pow(Math.max(0, Math.sin(t * 2.5)), 4) + 0.55 * Math.pow(Math.max(0, Math.sin(t * 2.5 - 0.75)), 6);
      heart.scale.setScalar(1 + beat * 0.13); heart.rotation.y = t * 0.45; heart.position.y = 0.5 + Math.sin(t * 38) * 0.0012;
      rig.lit.color.setScalar(1.05 + beat * 0.35);
      motes.set(0, GLOW, 0, 0.5, 0, 0.27 + beat * 0.07, green, 0.55 + beat * 0.3);
      motes.set(1, GLOW, 0, 0.32, 0.02, 0.13, deep, 0.3 + beat * 0.2);
      for (let i = 2; i < 9; i++) { const l = (t * 0.5 + i / 7) % 1, a = i * 2.4 + l * 3; motes.set(i, i % 3 ? DUST : STAR, Math.sin(a) * (0.05 + l * 0.05), 0.54 + l * 0.26, Math.cos(a) * (0.05 + l * 0.05), (i % 3 ? 0.012 : 0.04) * Math.sin(l * Math.PI), i % 2 ? green : "#d4ff9a", 1); }
    },
  };
}

function firstLight(q: Quality): Parts {
  const rig = new Rig("wand-firstlight", q, false, true), n = (x: number) => rig.n(x);
  const root = rig.bone(null, 0, 0, 0), sun = rig.bone(root, 0, 0.51, 0), rays = rig.bone(sun, 0, 0.51, 0), band = rig.bone(root, 0, 0.51, 0), mist = rig.bone(root, 0, 0.46, 0);
  const brass = fade("#c46a10", "#ffcb30", 0.33, 0.68), R = 0.108;
  rig.model(() => {
    // Midnight enamel handle with a gold vine.
    rig.add("gloss", turned([[0, -0.13], [0.03, -0.125], [0.036, -0.09], [0.03, -0.05], [0.041, 0.02], [0.036, 0.12], [0.026, 0.24], [0.032, 0.31], [0.05, 0.36], [0, 0.375]], n(16), n(22)), fade("#2b2a8f", "#e06a9a", 0.05, 0.34), root);
    const vine: Vec[] = Array.from({ length: 25 }, (_, i) => { const v = i / 24, a = v * TAU * 1.6, r = mix(0.041, 0.032, v); return [Math.sin(a) * r, mix(0.07, 0.31, v), Math.cos(a) * r]; });
    rig.add("gloss", taper(vine, [0.003, 0.0085, 0.0085, 0.006], n(30), 5), "#ffa30f", root);
    for (const y of [-0.105, 0.065]) rig.add("gloss", ring(0.036, 0.0125, n(20)), "#ffa30f", root, { p: [0, y, 0], r: [Math.PI / 2, 0, 0] });
    rig.add("gloss", ball(0.04, n(14), 1, 0.8, 1), fade("#cc7010", "#ffcb30", -0.03, 0.03), root, { p: [0, -0.142, 0] });
    for (const [x, y, z, s] of [[0.012, 0.015, 0.037, 1], [-0.022, -0.03, 0.025, 0.7]] as const) rig.add("gloss", cutout(starShape(0.016 * s, 0.45), 0.004, 0.003, 1, 1), "#ffcb30", root, { p: [x, y, z], r: [0, x * 14, 0.2] });
    // Cage: a cup of leaves, six bowed ribs, a crown.
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.26, c = Math.cos(a), s = Math.sin(a);
      rig.add("gloss", taper([[c * 0.035, 0.36, s * 0.035], [c * 0.09, 0.425, s * 0.09], [c * R, 0.51, s * R], [c * 0.082, 0.6, s * 0.082], [c * 0.014, 0.645, s * 0.014]], [0.012, 0.0095, 0.0085, 0.0095, 0.011], n(11), n(6)), brass, root);
      rig.add("gloss", leaf(0.062, 0.024, 0.007, 7, -0.5), brass, root, { p: [Math.cos(a + 0.52) * 0.033, 0.355, Math.sin(a + 0.52) * 0.033], r: [0, Math.PI / 2 - a - 0.52, 0] });
    }
    rig.add("gloss", ring(R + 0.006, 0.0095, n(30), 5), "#ffb01c", band, { r: [Math.PI / 2, 0, 0] });
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; rig.add("gloss", ball(0.0145, n(8)), "#fff0c0", band, { p: [Math.cos(a) * (R + 0.008), 0, Math.sin(a) * (R + 0.008)] }); }
    rig.add("gloss", ball(0.026, n(12), 1, 0.75, 1), brass, root, { p: [0, 0.65, 0] });
    rig.add("gloss", cutout(starShape(0.042, 0.42, 5), 0.007, 0.005, 1), "#ffcb30", root, { p: [0.004, 0.7, 0], r: [0, 0, 0.16] });
    // The sunrise, with its own bank of cloud.
    rig.add("lit", ball(0.06, n(18)), fade("#ff2f63", "#ffc02e", -0.045, 0.03), sun);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; rig.add("lit", taper([[0, 0.058, 0], [0.003, i % 2 ? 0.084 : 0.094, 0]], [0.011, 0.002], 3, 6), "#ffa21a", rays, { r: [0, 0, a] }); }
    ([[0.036, 0, 0.044, 0.03], [-0.012, -0.006, 0.058, 0.026], [-0.05, 0, 0.026, 0.028], [0.058, -0.004, -0.012, 0.026], [-0.03, 0, -0.046, 0.03], [0.022, -0.004, -0.05, 0.027]] as const).forEach(([x, y, z, r]) => rig.add("matte", ball(r, n(9), 1.1, 0.72, 1), fade("#ff8fb4", "#fff1e6", -0.012, 0.018), mist, { p: [x, y, z] }));
  });
  const motes = new Motes(10), gold = new Color("#ff9a1f"), pink = new Color("#ff4f86");
  return {
    rig, motes, tip: [0, 0.74, 0], tipBone: root,
    update(_dt, t) {
      const b = Math.sin(t * 1.5);
      sun.position.y = 0.512 + b * 0.008; sun.rotation.y = Math.sin(t * 0.6) * 0.5; rays.rotation.z = t * 0.5; rays.scale.setScalar(1 + Math.sin(t * 3) * 0.07);
      band.rotation.set(0.32 + Math.sin(t * 0.8) * 0.14, t * 0.7, 0.2); mist.rotation.y = -t * 0.35;
      rig.lit.color.setScalar(1.12 + b * 0.12);
      motes.set(0, GLOW, 0, 0.52, 0, 0.3 + b * 0.03, gold, 0.7);
      motes.set(1, GLOW, 0, 0.44, 0, 0.22, pink, 0.4);
      motes.set(2, STAR, 0.022, 0.545, 0.062, 0.05 + Math.sin(t * 3.1) * 0.014, "#fff0c0", 0.9, t * 0.12);
      for (let i = 3; i < 10; i++) { const l = (t * 0.24 + i / 7) % 1, a = i * 2.4 + l * 2; motes.set(i, i % 2 ? STAR : DUST, Math.sin(a) * (0.1 + l * 0.08), 0.42 + l * 0.36, Math.cos(a) * (0.1 + l * 0.08), (i % 2 ? 0.045 : 0.01) * Math.sin(l * Math.PI), i % 3 ? "#ffe3a0" : pink, 0.95); }
    },
  };
}


const MAKERS: Record<string, (q: Quality) => Parts> = {
  "wand-bramble": bramble, "wand-toffee": toffee, "wand-tidebell": tidebell, "wand-stormfork": stormfork, "wand-emberheart": emberheart, "wand-firstlight": firstLight,
};
export function makeWand(id: string, q: Quality): Prop {
  const w = (MAKERS[id] ?? bramble)(q), object = w.rig.object;
  object.add(w.motes.mesh);
  const tip = new Object3D();
  tip.position.set(...w.tip).sub(BASE.setFromMatrixPosition(w.tipBone.matrixWorld));
  w.tipBone.add(tip);
  object.name = id; object.userData.tip = tip;
  const offset = w.rig.phase;
  const update = (dt: number, t: number) => { w.update(dt, t + offset); w.motes.flush(); };
  update(0, 0);
  return { object, seat: "none", update, dispose() { w.motes.dispose(); w.rig.dispose(); } };
}
const BASE = new Vector3();
