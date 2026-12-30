/** Thistle & Spark: a leaning thistle the size of a tower, still in flower. */
import { Color, InstancedMesh, Object3D, Sphere, Vector3 } from "three";
import type { Building, Quality } from "../contracts";
import { PALETTE } from "../toy";
import {
  Bag, M, assemble, ball, bay, both, door, glimmers, lamp, leaf, living, plank, potted, rbox, ring, seg, sign, slab, smooth, solid, turned, twig, vine,
  type Glimmer, type Sway, type V3,
} from "./kit";

const CZ = -4.1;
const PROFILE: [number, number][] = [[2.15, 0], [2.75, 0.5], [3.05, 1.5], [2.95, 2.6], [2.5, 3.7], [1.8, 4.8], [1.24, 5.9], [1.1, 6.7], [1.4, 7.3], [1.05, 7.55], [0, 7.6]];
const lean = (p: Vector3) => { p.x += 0.05 * p.y * p.y - 0.17 * p.y; };
/** Wall radius at a height. */
function wall(y: number) {
  for (let i = 1; i < PROFILE.length; i++) if (y <= PROFILE[i][1]) {
    const [r0, y0] = PROFILE[i - 1], [r1, y1] = PROFILE[i];
    return r0 + (r1 - r0) * ((y - y0) / (y1 - y0));
  }
  return 0;
}
const on = (az: number, y: number, r: number, tilt = 0, roll = 0) => M(Math.sin(az) * r, y, CZ + Math.cos(az) * r, 0, az, 0).multiply(M(0, 0, 0, tilt, 0, roll));

export function makeWands(q: Quality): Building {
  const time = { value: 0 }, b = new Bag(q), glow = new Bag(q), lights: Glimmer[] = [];
  const deep = new Color("#0c8f5c"), leafy = new Color("#1fce5e"), lime = new Color("#c4f84a"), pink = new Color("#ff5fc0"), c2 = new Color();

  // The bulb: shop floor below, store room above.
  b.add(turned(q, PROFILE, 26, 40), "#17805c", M(0, 0, CZ), { tint: (p, c) => { c.copy(deep).lerp(leafy, smooth(0.4, 5, p.y)); } });

  // Overlapping scales, each ending in a hooked spine.
  const door0 = 0.36, bay0 = -0.55, rows = 11;
  for (let r = 0; r < rows; r++) {
    const v = r / (rows - 1), y = 0.15 + v * 6.1, n = [14, 14, 14, 13, 13, 12, 11, 10, 9, 8, 8][r], size = 1.28 - v * 0.38;
    for (let i = 0; i < n; i++) {
      const az = ((i + (r % 2) * 0.5) / n) * Math.PI * 2, wrap = (a: number) => Math.abs(Math.atan2(Math.sin(az - a), Math.cos(az - a)));
      if ((wrap(door0) < 0.36 && y < 2.0) || (wrap(bay0) < 0.38 && y < 2.2) || (y < 0.5 && wrap(-0.1) < 0.9)) continue;
      const slope = (wall(y + 0.4) - wall(y - 0.2)) / 0.6;
      const wide = (0.62 - v * 0.2) * (1 + 0.1 * Math.sin(i * 5 + r));
      const y0 = y;
      b.add(leaf(q, size, (k) => wide * (k < 0.45 ? 0.75 + 0.25 * smooth(0, 0.4, k) : (1 - smooth(0.4, 1.02, k)) * 0.94 + 0.06 * (1 - k)), { thick: 0.13, cup: -0.24, curl: 0.2, rows: 7, around: 6 }),
        "#fff", on(az, y, wall(y) + 0.03, Math.atan(slope) + 0.1, Math.sin(i * 3 + r) * 0.06),
        { tint: (p, c) => { const k = (p.y - y0) / size; c.copy(deep).lerp(leafy, smooth(-0.05, 0.55, k)).lerp(lime, smooth(0.45, 0.85, k) * (0.45 + v * 0.4)).lerp(pink, smooth(0.86, 1, k) * 0.9); } });
    }
  }

  // Ragged ground leaves, flopping out like open arms.
  const ragged = (w: number) => (v: number) => w * Math.sin(Math.PI * Math.min(1, v * 0.9 + 0.08)) * (0.5 + 0.62 * Math.abs(((v * 5.5) % 1) - 0.12)) + 0.02 * (1 - v);
  // Position, turn, tilt back, roll outwards, length, width.
  const arms: [V3, number, number, number, number, number][] = [
    [[-1.9, 0.1, -3.0], -0.35, 0.15, 0.95, 3.0, 0.8], [[2.0, 0.1, -2.7], 0.35, 0.1, -0.9, 2.9, 0.8], [[-1.9, 0.6, -4.6], -0.3, -0.1, 0.62, 3.9, 0.95], [[1.9, 0.6, -4.7], 0.3, -0.15, -0.55, 4.2, 1.0],
    [[0.9, 0.2, -6.2], Math.PI, 0.7, 0.3, 2.4, 0.9], [[-1.0, 0.2, -6.2], Math.PI, 0.7, -0.3, 2.4, 0.9],
  ];
  arms.forEach(([at, turn, tilt, roll, len, w], i) => {
    const sway: Sway = (p, o) => { const d = Math.max(0, Math.hypot(p.x, p.z - CZ) - 2.4); o.set(0, d * 0.05, 0, i * 1.7); };
    b.add(leaf(q, len, ragged(w), { thick: 0.12, cup: 0.3, curl: 0.3, rows: 22, around: 8 }), "#fff", M(...at, 0, turn, 0).multiply(M(0, 0, 0, tilt, 0, roll)),
      { sway, tint: (p, c) => { const d = Math.hypot(p.x, p.z - CZ) - 2.2; c.copy(deep).lerp(leafy, smooth(0, 1.2, d)).lerp(lime, smooth(1, 2.6, d) * 0.7); } });
  });

  // A round door in a pale root-wood ring.
  both(b, glow, on(door0, 0.42, 2.82), () => door(b, glow, { kind: "round", w: 1.72, h: 2.05, color: "#8b46d8", trim: "#e9b06a", depth: 0.72 }));
  // The bay: jars of wands arranged like cut flowers.
  const jar = (x: number, y: number, z: number, s: number, color: string, wands: [number, number, string, string][]) => both(b, glow, M(x, y, z, 0, 0, 0, s), () => {
    b.add(turned(q, [[0, 0], [0.24, 0], [0.3, 0.12], [0.28, 0.36], [0.2, 0.46], [0.25, 0.54], [0.2, 0.55], [0.15, 0.48], [0, 0.45]], 13, 12), color, undefined, { shine: 0.7 });
    b.add(ring(q, 0.215, 0.035, 12), PALETTE.gold, M(0, 0.45, 0, Math.PI / 2), { shine: 1 });
    for (const [tilt, len, wood, tip] of wands) twig(b, glow, M(tilt * 0.2, 0.36, tilt * 0.1, 0.1, 0, -tilt), len, wood, tip, 0.07);
  });
  both(b, glow, on(bay0, 0.72, 2.82), () => {
    bay(b, glow, { kind: "round", w: 2.05, h: 1.95, frame: 0.22, depth: 0.74, back: 0.27, color: "#c98a4e", hot: "#fff3b8", warm: "#ff9a35" });
    b.add(rbox(q, 1.75, 0.1, 0.42, 0.04), "#a4643a", M(0, 0.36, 0.38));
    jar(-0.52, 0.41, 0.42, 0.95, "#ff7f9c", [[-0.35, 0.62, "#5a2f3f", "#00b8ff"], [0.12, 0.8, "#7a4732", "#ffa800"], [0.42, 0.55, "#3b1f6e", "#ff2a9a"]]);
    jar(0.08, 0.41, 0.46, 0.8, "#43c6c0", [[-0.2, 0.75, "#4a2a3f", "#20f040"], [0.25, 0.6, "#8a4a2b", "#ffa800"]]);
    jar(0.58, 0.41, 0.4, 0.9, "#a071ff", [[-0.3, 0.5, "#7a4732", "#ff2a9a"], [0.1, 0.72, "#2a1746", "#00b8ff"], [0.36, 0.5, "#8a4a2b", "#ffa800"]]);
  });
  // A keeper's window under the flower.
  both(b, glow, on(0.72, 2.95, 2.66, -0.36), () => bay(b, glow, { kind: "round", w: 0.72, h: 0.8, frame: 0.13, depth: 0.5, back: 0.3, color: "#e9b06a", bars: 1, sill: false }));

  // Sepals cupping the bloom.
  for (let i = 0; i < 11; i++) {
    const az = (i / 11) * Math.PI * 2;
    b.add(leaf(q, 1.15, (k) => 0.42 * (1 - k ** 2.2) + 0.01, { thick: 0.1, cup: -0.3, curl: 0.42, rows: 6, around: 6 }), "#fff", on(az, 6.6, 1.1, 0.42), { tint: (p, c) => { c.copy(leafy).lerp(lime, smooth(6.7, 7.6, p.y)); } });
  }

  // A thorny branch reaches round to hold the sign.
  const arm: V3[] = [[-0.9, 5.2, CZ + 0.9], [-1.6, 5.9, CZ + 1.7], [-1.25, 6.4, -1.5], [0.0, 6.4, -1.0], [1.05, 6.15, -0.95], [1.5, 5.75, -0.95], [1.25, 5.5, -0.95], [1.05, 5.7, -0.95]];
  b.add(vine(q, arm, (u) => 0.19 * (1 - u * 0.62), 26, 7), "#3f9c57", undefined, { tint: (p, c) => { c.copy(leafy).lerp(lime, smooth(0, 1.4, p.x) * 0.5); } });
  for (const [x, y, z, r] of [[-1.55, 6.15, -1.9, 0.5], [-0.6, 6.5, -1.15, 0.1], [0.7, 6.32, -0.95, -0.3]]) b.add(turned(q, [[0.1, 0], [0.05, 0.14], [0.005, 0.3]], 4, 6), "#ff8fd0", M(x, y, z, 0, 0, r));

  // Doorstep, big jar of wands, planting.
  slab(b, 3.1, 0.2, 1.7, M(1.0, 0, -0.75, 0, -0.1, 0), "#9382c4");
  slab(b, 2.3, 0.2, 1.1, M(1.0, 0.18, -1.0, 0, 0.12, 0), "#ab98d8");
  jar(-0.35, 0, -0.45, 1.5, "#3f7fe0", [[-0.42, 0.75, "#7a4732", "#ff2a9a"], [-0.12, 1.0, "#4a2a3f", "#00b8ff"], [0.2, 0.86, "#8a4a2b", "#ffa800"], [0.48, 0.66, "#3b1f6e", "#20f040"]]);
  lights.push({ kind: "halo", at: [-0.35, 1.9, -0.3], size: 1.1, color: "#c79cff", strength: 0.7 });
  potted(b, M(-3.1, 0, -1.2, 0, 0, 0, 1.15), { pot: "#ff7f5c", leaf: "#00a04a", bloom: "#ff5fa0", seed: 2 });
  potted(b, M(2.75, 0, -0.75, 0, 0, 0, 0.95), { pot: "#5a48c8", leaf: "#00a85a", bloom: "#ff7fc4", seed: 5, kind: "tongues" });
  lamp(b, glow, M(2.32, 2.35, -1.05, 0, 0, 0, 1.15));
  b.add(vine(q, [[2.2, 2.6, CZ + 2.1], [2.35, 3.15, -1.5], [2.45, 3.2, -1.1], [2.33, 2.92, -1.05]], (u) => 0.08 * (1 - u * 0.5), 8, 5), "#3f9c57");
  // The warp bends the lamp, so its halo follows by hand.
  const halo = (p: V3, size: number, color: string, strength = 1) => { const v = new Vector3(...p); lean(v); lights.push({ kind: "halo", at: [v.x, v.y, v.z], size, color, strength }); };
  halo([2.32, 2.6, -0.8], 1.5, "#ffb14a", 0.9);
  halo([-1.75, 1.7, -0.5], 2.5, "#ff9a3c", 0.55);
  halo([1.2, 1.9, -0.6], 1.2, "#ffc45e", 0.4);
  halo([1.9, 3.4, -1.4], 1.0, "#ffb14a", 0.6);

  // The flower itself: slow breathing petals, bright as a boiled sweet.
  const top = new Vector3(0, 7.2, CZ); lean(top);
  const petal = new Bag(q), violet = new Color("#7b2fe0"), hot = new Color("#ff3fae"), tip = new Color("#ffc2f2");
  petal.add(leaf(q, 1, (v) => 0.02 + 0.125 * Math.sin(Math.PI * Math.min(1, 0.12 + v * 0.88)) ** 0.7, { thick: 0.085, curl: -0.16, cup: 0.6, rows: 7, around: 6 }), "#fff", undefined,
    { tint: (p, c) => { c.copy(violet).lerp(hot, smooth(0.08, 0.6, p.y)).lerp(tip, smooth(0.66, 0.98, p.y)); } });
  const rings = [{ n: 17, r: 1.05, len: 2.5, tilt: 0.62, open: 0.5 }, { n: 15, r: 0.8, len: 3.0, tilt: 0.3, open: 0.4 }, { n: 12, r: 0.5, len: 3.25, tilt: 0.08, open: 0.28 }, { n: 7, r: 0.22, len: 3.0, tilt: -0.02, open: 0.14 }]
    .map((r) => ({ ...r, n: seg(q, r.n, 5) }));
  const mat = living(time, { glow: "#8a1fb0", glowPower: 0.5 });
  const bloom = new InstancedMesh(petal.build(), mat, rings.reduce((a, r) => a + r.n, 0));
  bloom.castShadow = true;
  bloom.position.copy(top);
  bloom.rotation.z = -0.27;
  let id = 0;
  for (const r of rings) for (let i = 0; i < r.n; i++) bloom.setColorAt(id++, c2.setHSL(0, 0, 0.82 + 0.18 * Math.sin(i * 2.7)));
  const o = new Object3D();
  o.rotation.order = "YXZ";
  const pose = (open: number) => {
    let k = 0;
    for (let j = 0; j < rings.length; j++) {
      const r = rings[j];
      for (let i = 0; i < r.n; i++) {
        const az = ((i + j * 0.37) / r.n) * Math.PI * 2, wild = Math.sin(i * 4.3 + j);
        o.position.set(Math.sin(az) * r.r, 0.05 + j * 0.06, Math.cos(az) * r.r);
        o.rotation.set(r.tilt + r.open * open + wild * 0.06, az, wild * 0.08);
        o.scale.set(1.75, r.len * (1 + wild * 0.09), 1.75);
        o.updateMatrix();
        bloom.setMatrixAt(k++, o.matrix);
      }
    }
    bloom.instanceMatrix.needsUpdate = true;
  };
  pose(0.4);
  bloom.boundingSphere = new Sphere(new Vector3(0, 1.3, 0), 4.2);
  // Lit heart and the sparks it coughs up.
  glow.add(ball(q, 0.62, 12), "#d01ec0", M(0, 7.6, CZ));
  const heart: V3 = [top.x + 0.5, top.y + 1.9, CZ];
  lights.push({ kind: "halo", at: [heart[0], heart[1], CZ + 1.5], size: 3.1, color: "#e04dff", strength: 0.75 });
  const colors = ["#ffd166", "#3dff9a", "#ff62dc", "#ffb02e"];
  for (let i = 0; i < seg(q, 34); i++) {
    const a = i * 2.4, f = 0.5 + (i % 5) * 0.3;
    lights.push({ kind: "spark", at: [heart[0] + Math.sin(a) * 0.3, heart[1] + 0.3, CZ + Math.cos(a) * 0.3], go: [Math.sin(a) * f + 0.5, 2.6 + (i % 4) * 0.55, Math.cos(a) * f], size: 0.24 + (i % 3) * 0.09, color: colors[i % 4], rate: 0.22 + (i % 3) * 0.05 });
  }

  const wood = living(time);
  const board = sign(q, wood, {
    lines: ["THISTLE", "& SPARK"], w: 2.75, h: 1.5, y: -1.02, board: plank(2.95, 1.62, -1.02, 0.03, 2), color: "#5b2a9d", ink: "#ffd34f", face: "#fff0a6", shade: "#2a1146",
    extra(x) {
      for (const [px, r] of [[-0.8, 0.12], [0.85, -0.1]]) x.add(vine(q, [[px, 0.1, 0], [px + r, -0.1, 0.06], [px, -0.3, 0]], () => 0.045, 5, 5), PALETTE.gold, undefined, { shine: 1 });
      x.add(leaf(q, 0.75, (v) => 0.2 * Math.sin(Math.PI * (0.1 + v * 0.9)), { thick: 0.07, curl: 0.2 }), "#54c46a", M(-1.38, -0.42, 0.08, 0.1, 0, 0.75));
      x.add(leaf(q, 0.55, (v) => 0.16 * Math.sin(Math.PI * (0.1 + v * 0.9)), { thick: 0.07, curl: 0.2 }), "#9be05c", M(-1.4, -0.45, 0.1, 0.1, 0, 0.1));
    },
  });
  const hook = new Vector3(0.0, 6.4, -0.95); lean(hook);
  board.group.position.copy(hook);
  board.group.rotation.set(0, -0.22, -0.03);

  return assemble({
    q, time, body: solid(b.build({ warp: lean, ground: true }), wood), glow: glow.build({ warp: lean }), sign: board,
    glimmer: glimmers(time, lights, new Sphere(new Vector3(0, 5, CZ), 9)), focus: { y: 4.4, distance: 15 }, movers: [bloom],
    tick: (_, t, lit) => {
      const s = Math.sin(t * 0.7);
      pose(0.5 + 0.5 * s * (1.5 - 0.5 * s * s) + lit * 0.25);
      bloom.rotation.z = -0.27 + Math.sin(t * 0.9) * 0.025;
    },
    disposers: [() => { bloom.geometry.dispose(); bloom.dispose(); mat.dispose(); wood.dispose(); }],
  });
}
