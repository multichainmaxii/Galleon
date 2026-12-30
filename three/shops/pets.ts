/** The Purring Cauldron: a dented copper pot that fell asleep and became a cat. */
import { Color, InstancedMesh, Object3D, Shape, Sphere, SphereGeometry, Vector3 } from "three";
import type { Building, Quality } from "../contracts";
import { PALETTE } from "../toy";
import {
  Bag, M, assemble, ball, bay, both, door, extrude, glimmers, lamp, living, lump, plank, potted, rbox, ring, seg, sign, slab, smooth, solid, turned, vine,
  type Glimmer, type Sway, type V3,
} from "./kit";

const CZ = -4.15;
const PROFILE: [number, number][] = [[1.7, 0.3], [2.9, 0.55], [3.5, 1.5], [3.62, 2.5], [3.35, 3.6], [2.85, 4.55], [2.68, 5.0]];
function wall(y: number) {
  for (let i = 1; i < PROFILE.length; i++) if (y <= PROFILE[i][1]) {
    const [r0, y0] = PROFILE[i - 1], [r1, y1] = PROFILE[i];
    return r0 + (r1 - r0) * ((y - y0) / (y1 - y0));
  }
  return 2.68;
}
const DENTS = [[-2.6, 3.35, 2.1, 1.0, 0.11], [2.95, 2.0, -1.9, 1.3, 0.12], [-2.4, 1.6, -2.6, 1.2, 0.1], [0.9, 4.45, 2.7, 0.8, 0.08]] as const;
/** Dents and a sleepy sideways slump. */
const slump = (p: Vector3) => {
  const x = p.x, z = p.z - CZ, y = p.y;
  for (const [dx, dy, dz, r, deep] of DENTS) {
    const k = deep * (1 - smooth(0, r, Math.hypot(x - dx, y - dy, z - dz)));
    p.x -= x * k; p.z -= z * k;
  }
  if (y > 0.3) {
    const f = smooth(0.3, 1.5, y) * (1 - smooth(5, 7.5, y)) * (0.022 * Math.sin(x * 1.3 + y * 1.1) + 0.018 * Math.sin(z * 1.7 - y * 1.6));
    p.x += x * f; p.z += z * f;
    p.y += 0.05 * x * smooth(1, 5, y);
  }
};
const on = (az: number, y: number, r: number, tilt = 0, roll = 0) => M(Math.sin(az) * r, y, CZ + Math.cos(az) * r, 0, az, 0).multiply(M(0, 0, 0, tilt, 0, roll));

export function makePets(q: Quality): Building {
  const time = { value: 0 }, b = new Bag(q), glow = new Bag(q), lights: Glimmer[] = [];
  const copper = new Color("#e8743b"), dark = new Color("#a83f3a"), bright = new Color("#ffae62"), jade = new Color("#3fbf9a");

  // The pot, its rolled lip and a little verdigris under it.
  const skin = (p: Vector3, c: Color) => {
    c.copy(dark).lerp(copper, smooth(0.3, 2.4, p.y)).lerp(bright, smooth(3.2, 5.2, p.y) * 0.5);
    c.lerp(jade, 0.55 * smooth(0.35, 0.9, Math.sin(p.x * 2.1 + 1) * Math.sin(p.z * 1.7) + 0.4 * Math.sin(p.y * 4)) * smooth(4, 4.9, p.y));
  };
  b.add(turned(q, PROFILE, 22, 44), copper, M(0, 0, CZ), { tint: skin, shine: 0.85 });
  b.add(turned(q, [[2.6, 4.9], [3.0, 5.0], [3.22, 5.2], [3.2, 5.42], [2.95, 5.52], [2.6, 5.4], [2.45, 5.1]], 14, 40), "#f08a48", M(0, 0, CZ), { shine: 1 });
  // Patches and rivets from a long, happy life.
  for (const [az, y, roll] of [[1.12, 3.55, 0.3], [-1.35, 1.5, -0.2], [2.4, 2.6, 0.1]]) {
    b.in(on(az, y, wall(y) - 0.02, -0.15, roll), () => {
      b.add(rbox(q, 0.95, 0.75, 0.14, 0.07), "#ffbe78", undefined, { shine: 1 });
      for (const x of [-0.36, 0.36]) for (const v of [-0.26, 0.26]) b.add(ball(q, 0.055, 6), "#8c3a34", M(x, v, 0.08));
    });
  }

  // Two front paws and a pair behind, tucked under.
  for (const [x, z, s] of [[-1.68, -1.1, 0.8], [1.55, -1.1, 0.8], [-2.1, -6.6, 1], [2.1, -6.6, 1]]) {
    b.in(M(x, 0, z, 0, x * 0.08, 0, s), () => {
      b.add(lump(q, 0.72, 0.05, x), "#d9623a", M(0, 0.42, 0, 0, 0, 0, 1, 0.68, 1.15), { shine: 0.8 });
      if (z > -4) for (const t of [-1, 0, 1]) b.add(ball(q, 0.27, 9), "#ffab6a", M(t * 0.36, 0.24, 0.66 - Math.abs(t) * 0.1, 0, 0, 0, 1, 0.92, 1.1), { shine: 0.8 });
    });
  }

  // Ears: dormer rooms with rosy lamplit windows. One was nibbled by a dragon.
  const ear = (w: number, h: number, nick: boolean) => {
    const s = new Shape();
    s.moveTo(-w, 0); s.quadraticCurveTo(-w * 0.95, h * 0.62, -w * 0.16, h * 0.97); s.quadraticCurveTo(0, h * 1.06, w * 0.16, h * 0.95);
    if (nick) { s.lineTo(w * 0.42, h * 0.72); s.lineTo(w * 0.36, h * 0.6); s.lineTo(w * 0.7, h * 0.55); }
    s.quadraticCurveTo(w * 0.98, h * 0.42, w, 0); s.quadraticCurveTo(0, -h * 0.16, -w, 0);
    return s;
  };
  for (const [az, h, roll, nick] of [[-0.72, 2.5, 0.3, 0], [0.74, 2.25, -0.38, 1]] as const) {
    both(b, glow, on(az * 1.0, 5.24, 2.12, -0.1, roll).multiply(M(0, 0, 0, 0, -az * 0.65, 0)), () => {
      b.add(extrude(q, ear(1.1, h, nick === 1), 0.95, 0.2, 9), "#ec7a40", M(0, 0, -0.35), { shine: 0.8, tint: (p, c) => { c.copy(copper).lerp(bright, smooth(5.4, 7.5, p.y) * 0.8); } });
      const inner = ear(0.72, h * 0.66, false);
      b.add(extrude(q, inner, 0.14, 0.05, 9), "#c23f6b", M(0, 0.36, 0.55));
      both(b, glow, M(0, 0.55, 0.52), () => bay(b, glow, { kind: "arch", w: 0.62, h: 0.92, frame: 0.11, depth: 0.32, back: 0.2, color: "#ffd9a0", hot: "#ffc9a8", warm: "#ff5f8a", bars: 1, sill: false }));
    });
  }

  // Eyes, nose and whiskers.
  const eyes: [number, number][] = [[-0.47, 1], [0.47, 0.92]], eyeY = 3.92;
  for (const [az, s] of eyes) both(b, glow, on(az, eyeY, wall(eyeY) - 0.02, -0.34, 0).multiply(M(0, 0, 0, 0, 0, az * -0.35, s)), () => {
    b.add(ring(q, 0.72, 0.15, 26), "#8e3437", M(0, 0, 0.12, 0, 0, 0, 1, 0.92, 1.3), { shine: 0.7 });
    const hot = new Color("#fff2a0"), amber = new Color("#ff9d14"), mid = new Vector3();
    glow.add(new SphereGeometry(0.7, seg(q, 18), seg(q, 10), 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), "#fff", M(0, 0, 0.06, 0, 0, 0, 1, 0.92, 0.5),
      { tint: (p, c) => { if (mid.lengthSq() === 0) mid.setFromMatrixPosition(on(az, eyeY - 0.15, wall(eyeY) + 0.3)); c.copy(hot).lerp(amber, smooth(0.1, 0.75, p.distanceTo(mid))); } });
    b.add(ball(q, 0.2, 10), "#4a1d2c", M(0.02, -0.04, 0.38, 0, 0, 0, 0.62, 1.75, 0.45));
    b.add(ball(q, 0.075, 7), "#fffbe6", M(-0.12, 0.2, 0.47));
  });
  const nose = new Shape();
  nose.moveTo(0, -0.24); nose.bezierCurveTo(-0.12, -0.14, -0.38, 0.0, -0.32, 0.14); nose.bezierCurveTo(-0.26, 0.24, -0.08, 0.2, 0, 0.14); nose.bezierCurveTo(0.08, 0.2, 0.26, 0.24, 0.32, 0.14); nose.bezierCurveTo(0.38, 0, 0.12, -0.14, 0, -0.24);
  b.add(extrude(q, nose, 0.34, 0.09, 7), "#ff6f91", on(0.02, 3.52, wall(3.5) - 0.06, -0.25), { shine: 0.5 });
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
    const az = side * 0.3, y = 3.5 - i * 0.13, r = wall(y) - 0.03, x = Math.sin(az) * r, z = CZ + Math.cos(az) * r, d = 0.16 - i * 0.2;
    const pts: V3[] = [[x, y, z], [x + side * 0.6, y + d * 0.6, z + 0.32], [x + side * 1.35, y + d * 0.9, z + 0.12], [x + side * (2.05 - i * 0.12), y + d * 0.55 - 0.1, z - 0.25]];
    b.add(vine(q, pts, (u) => 0.042 * (1 - u * 0.7), 9, 5), "#ffe2a3", undefined, { shine: 0.8, sway: (p, o) => { const k = Math.max(0, Math.abs(p.x) - 1) * 0.03; o.set(0, k, 0, side + i * 0.4); } });
  }

  // The collar: rosy leather, brass studs, one very proud bell.
  const collarY = 2.62;
  b.add(turned(q, [[3.5, -0.24], [3.72, -0.24], [3.78, -0.12], [3.78, 0.12], [3.7, 0.24], [3.45, 0.24]], 6, 44, false), "#d8345f", M(0, collarY, CZ, 0.02, 0, 0));
  for (let i = 0; i < seg(q, 20); i++) {
    const az = 0.62 + (i / seg(q, 20)) * (Math.PI * 2 - 1.1);
    b.add(ball(q, 0.1, 6), PALETTE.gold, on(az, collarY, 3.78).multiply(M(0, 0, 0, 0, 0, 0, 1, 1, 0.6)), { shine: 1 });
  }

  for (const x of [-1.0, 1.0]) b.add(vine(q, [[x, 2.75, CZ + 3.55], [x, 3.12, CZ + 3.95], [x, 3.3, CZ + 4.25], [x, 3.2, CZ + 4.36]], () => 0.06, 8, 6), PALETTE.gold, undefined, { shine: 1 });

  // The door is where the purr comes out.
  both(b, glow, M(0, 0.22, CZ + 3.3), () => door(b, glow, { kind: "arch", w: 1.45, h: 1.86, color: "#1fa79c", trim: "#7d3a34", depth: 0.78 }));
  slab(b, 3.3, 0.18, 1.9, M(0.05, 0, -0.6, 0, 0.1, 0), "#9382c4");
  slab(b, 2.0, 0.16, 0.85, M(-0.05, 0.16, -0.62, 0, -0.1, 0), "#b19fdc");

  // Cheek windows. The big one holds perches, cushions and a snoozer.
  both(b, glow, on(0.72, 0.62, 3.2, 0.02), () => {
    bay(b, glow, { kind: "arch", w: 1.75, h: 1.5, frame: 0.18, depth: 0.84, back: 0.42, color: "#f2a63c", hot: "#ffeaa0", warm: "#ff8a2a" });
    const cushion = (x: number, y: number, z: number, s: number, color: string) => {
      b.add(lump(q, 0.3, 0.04, x, 1), color, M(x, y, z, 0, 0, 0, s * 1.15, s * 0.5, s));
      b.add(ball(q, 0.05, 6), PALETTE.gold, M(x, y + 0.14 * s, z, 0, 0, 0, 1, 0.6, 1));
    };
    cushion(-0.45, 0.16, 0.7, 1.1, "#ff6fa3"); cushion(-0.42, 0.4, 0.7, 0.9, "#6ad8d0"); cushion(0.42, 0.16, 0.72, 1.15, "#8a5be0");
    // A round snoozer, all curl and two ears.
    b.add(lump(q, 0.25, 0.05, 3), "#3b2a55", M(0.42, 0.42, 0.7, 0, 0, 0, 1.15, 0.72, 0.9));
    b.add(ball(q, 0.15, 9), "#4a3768", M(0.25, 0.48, 0.86));
    for (const x of [0.17, 0.33]) b.add(turned(q, [[0.055, 0], [0.03, 0.07], [0.002, 0.12]], 3, 6), "#4a3768", M(x, 0.59, 0.86));
    // A perch with a fat bird on it.
    b.add(vine(q, [[-0.62, 1.02, 0.66], [0, 0.98, 0.7], [0.62, 1.05, 0.66]], () => 0.035, 5, 5), "#7a4732");
    b.add(turned(q, [[0, 0], [0.13, 0.03], [0.17, 0.14], [0.12, 0.26], [0, 0.31]], 8, 10), "#ffc53d", M(-0.18, 0.99, 0.7));
    b.add(turned(q, [[0.035, 0], [0.002, 0.08]], 2, 5), "#ff7a3c", M(-0.18, 1.18, 0.83, Math.PI / 2));
  });
  both(b, glow, on(-0.76, 0.85, 3.3, 0.02), () => bay(b, glow, { kind: "round", w: 1.05, h: 1.1, frame: 0.17, depth: 0.55, back: 0.33, color: "#f2a63c", hot: "#ffeaa0", warm: "#ff8a2a", bars: 2, sill: false }));

  // The tail is the chimney.
  const tail: V3[] = [[2.0, 1.0, -6.4], [3.4, 1.5, -6.9], [4.05, 3.0, -6.7], [3.6, 4.6, -6.4], [3.3, 6.2, -6.2], [3.9, 7.5, -6.0], [4.35, 8.2, -5.9], [3.95, 8.95, -5.8], [3.25, 8.75, -5.8]];
  const swish: Sway = (p, o) => { const k = smooth(2, 9, p.y); o.set(k * 0.34, 0, k * 0.12, -p.y * 0.42); };
  const cream = new Color("#ffd9a8");
  b.add(vine(q, tail, (u) => (0.6 - 0.22 * u) * Math.sqrt(Math.min(1, (1 - u) * 14 + 0.12)), 56, 12), copper, undefined,
    { sway: swish, shine: 0.75, tint: (p, c) => { const stripe = smooth(0.1, 0.5, Math.sin(p.y * 4.2 + p.x * 0.8)); c.copy(copper).lerp(dark, stripe * 0.85).lerp(cream, smooth(8.0, 8.5, p.y)); } });
  for (let i = 0; i < 5; i++) lights.push({ kind: "puff", at: [3.1, 8.95, -5.8], go: [-0.5 + i * 0.1, 2.1, 0.2], size: 0.62, color: ["#ff8fce", "#b08cff", "#6fe8c8"][i % 3], rate: 0.17, seed: i / 5, sway: [0.34, 0, 0.12, -3.7], strength: 0.75 });

  // The brew: a heap of pastel suds always about to spill.
  const suds = ["#ff7cc6", "#a878ff", "#5fe6bd", "#ff9f9f", "#6cc0ff"];
  glow.add(turned(q, [[2.7, 0], [1.6, 0.1], [0, 0.16]], 5, 24), "#ff8fd0", M(0, 5.2, CZ));
  for (let i = 0; i < 19; i++) {
    const a = i * 2.4, r = 2.35 * Math.sqrt((i + 0.4) / 19), s = 0.62 + ((i * 7) % 5) * 0.1 - r * 0.05;
    b.add(lump(q, s, 0.02, i, q === 0 ? 1 : 2), suds[(i * i * 3 + (i >> 2)) % 5], M(Math.sin(a) * r, 5.45 + (2.4 - r) * 0.42, CZ + Math.cos(a) * r), { shine: 0.45, sway: (_, o) => { o.set(0, 0.05, 0, i * 1.3); } });
  }
  b.add(lump(q, 0.42, 0.05, 4), suds[0], M(-0.25, 5.32, CZ + 3.02, 0, 0, 0, 1, 1.25, 0.7), { shine: 0.45 });
  b.add(lump(q, 0.27, 0.05, 4), suds[0], M(-0.32, 4.85, CZ + 3.0, 0, 0, 0, 1, 1.4, 0.7), { shine: 0.45 });
  for (let i = 0; i < seg(q, 9); i++) lights.push({ kind: "puff", at: [Math.sin(i * 2.4) * 1.5, 6.1, CZ + Math.cos(i * 2.4) * 1.2], go: [0.3 * Math.sin(i), 2.3 + (i % 3) * 0.5, 0], size: 0.6 + (i % 3) * 0.16, color: suds[(i + 1) % 5], rate: 0.13 + (i % 3) * 0.02, strength: 0.8 });
  lights.push({ kind: "halo", at: [0, 6.4, CZ + 1], size: 3.4, color: "#ff7fd0", strength: 0.45 });
  for (const [az] of eyes) lights.push({ kind: "halo", at: [Math.sin(az) * 3.9, eyeY, CZ + Math.cos(az) * 3.9], size: 1.7, color: "#ffa01e", strength: 0.55 });
  lights.push({ kind: "halo", at: [2.5, 1.35, -0.5], size: 2.1, color: "#ff9a3c", strength: 0.45 });

  // Outside: a basket of cushions, pots and a hooked lamp.
  b.in(M(-2.45, 0, -0.3, 0, 0.3, 0), () => {
    b.add(turned(q, [[0, 0], [0.36, 0], [0.47, 0.16], [0.5, 0.36], [0.45, 0.4], [0.4, 0.3], [0, 0.26]], 12, 16), "#c98a4e", undefined, { tint: (p, c) => { c.multiplyScalar(0.8 + 0.3 * Math.sin(p.y * 38)); } });
    b.add(ring(q, 0.48, 0.055, 18), "#e9b06a", M(0, 0.38, 0, Math.PI / 2));
    b.add(lump(q, 0.32, 0.05, 1), "#6ad8d0", M(-0.1, 0.42, 0, 0, 0, 0.3, 1.1, 0.6, 1)); b.add(lump(q, 0.28, 0.05, 2), "#ff7fae", M(0.14, 0.55, 0.05, 0, 0, -0.3, 1.1, 0.6, 1));
  });
  potted(b, M(-3.2, 0, -0.95, 0, 0, 0, 1.05), { pot: "#5a48c8", leaf: "#00a85a", bloom: "#ffd166", seed: 3, kind: "bells" });
  potted(b, M(3.35, 0, -0.8, 0, 0, 0, 1.0), { pot: "#2f9fb0", leaf: "#00a04a", bloom: "#ff6fae", seed: 7 });
  b.add(vine(q, [[-1.05, 2.0, CZ + 3.4], [-1.25, 2.35, -0.35], [-1.32, 2.3, -0.15], [-1.3, 2.05, -0.13]], (u) => 0.055 * (1 - u * 0.4), 8, 5), PALETTE.gold, undefined, { shine: 1 });
  lamp(b, glow, M(-1.3, 1.55, -0.13));
  lights.push({ kind: "halo", at: [-1.3, 1.72, 0.05], size: 1.2, color: "#ffb14a", strength: 0.9 });

  const brass = living(time);
  const board = sign(q, brass, {
    lines: ["THE PURRING", "CAULDRON"], w: 2.5, h: 1.0, y: -0.42, board: plank(2.72, 1.12, -0.42, 0.025, 4), color: "#0b6a68", ink: "#ffd34f", face: "#fff0a6", shade: "#123a4a", thick: 0.16,
    extra(x) {
      for (const px of [-1.0, 1.0]) x.add(ring(q, 0.13, 0.045, 12), PALETTE.gold, M(px, 0.16, 0, 0, 0.6, 0), { shine: 1 });
      // The bell hangs off one corner, because the cat likes it there.
      x.in(M(1.52, -1.0, 0.1, 0, 0, 0.12, 1.15), () => {
        x.add(turned(q, [[0.03, 0.42], [0.16, 0.38], [0.25, 0.22], [0.28, 0.04], [0.38, -0.08], [0.36, -0.13], [0, -0.1]], 14, 18), PALETTE.gold, undefined, { shine: 1 });
        x.add(ring(q, 0.085, 0.035, 10), PALETTE.gold, M(0, 0.49, 0), { shine: 1 });
        x.add(ball(q, 0.11, 8), "#b5552e", M(0.02, -0.17, 0), { shine: 1 });
      });
    },
  });
  board.group.position.set(0, 3.06, CZ + 4.3);
  board.group.rotation.set(-0.06, 0.05, 0.035);

  // Copper eyelids, hinged across the middle of each eye.
  const lidBag = new Bag(q);
  lidBag.add(new SphereGeometry(0.79, seg(q, 20), seg(q, 8), 0, Math.PI, 0, Math.PI), "#f08a48", M(0, 0, 0, -Math.PI / 2, 0, 0, 1, 1, 0.92), { shine: 0.9 });
  const lidMat = living(time, { side: 2 });
  const lids = new InstancedMesh(lidBag.build(), lidMat, 2);
  lids.castShadow = true;
  const o = new Object3D(), hinge = new Object3D();
  hinge.add(o); hinge.matrixAutoUpdate = false;
  const hinges = eyes.map(([az, s]) => { const p = new Vector3().setFromMatrixPosition(on(az, eyeY, wall(eyeY) + 0.02)); slump(p); return on(az, eyeY, 0, -0.34).setPosition(p).multiply(M(0, 0, 0, 0, 0, az * -0.35, s, s * 0.92, s * 0.76)); });
  const blink = (i: number, open: number) => { o.rotation.x = 0.8 - open * 1.55; o.updateMatrix(); lids.setMatrixAt(i, hinge.matrix.multiplyMatrices(hinges[i], o.matrix)); };
  blink(0, 0.6); blink(1, 0.6);
  lids.boundingSphere = new Sphere(new Vector3(0, eyeY, CZ + 3), 3);

  // Loose bubbles that drift up and pop.
  const bubbleBag = new Bag(q);
  bubbleBag.add(ball(q, 1, 12), "#ffffff", undefined, { shine: 0.8 });
  const bubbleMat = living(time, { glow: "#5a2f7a", glowPower: 0.35, rim: 1.4 }), count = seg(q, 11);
  const bubbles = new InstancedMesh(bubbleBag.build(), bubbleMat, count);
  const c = new Color();
  for (let i = 0; i < count; i++) bubbles.setColorAt(i, c.set(suds[i % 5]));
  const drift = (t: number) => {
    for (let i = 0; i < count; i++) {
      const l = (t * (0.11 + (i % 4) * 0.018) + i * 0.618) % 1, a = i * 2.4, r = 0.5 + (i % 3) * 0.75;
      o.rotation.set(0, 0, 0);
      o.position.set(Math.sin(a) * r + Math.sin(t * 0.9 + i) * 0.2 * l, 5.7 + l * 3.2, CZ + Math.cos(a) * r);
      const s = (0.14 + (i % 4) * 0.055) * smooth(0, 0.15, l) * (l > 0.95 ? 1 + (l - 0.95) * 12 : 1) * (l > 0.985 ? 0 : 1), jelly = Math.sin(t * 5 + i) * 0.06;
      o.scale.set(s * (1 + jelly), s * (1 - jelly), s * (1 + jelly));
      o.updateMatrix(); bubbles.setMatrixAt(i, o.matrix);
    }
    o.position.set(0, 0, 0); o.scale.set(1, 1, 1);
    bubbles.instanceMatrix.needsUpdate = true;
  };
  drift(0);
  bubbles.boundingSphere = new Sphere(new Vector3(0, 7.2, CZ), 4);

  let last = -1;
  return assemble({
    q, time, body: solid(b.build({ warp: slump, ground: true }), brass), glow: glow.build({ warp: slump }), sign: board,
    glimmer: glimmers(time, lights, new Sphere(new Vector3(0, 5, CZ), 9)), focus: { y: 3.5, distance: 14 }, movers: [lids, bubbles],
    tick: (_, t, lit) => {
      // Half asleep, a slow blink now and then, wide awake for a visitor.
      const beat = t % 5.2, shut = smooth(0, 0.16, beat) * (1 - smooth(0.3, 0.62, beat)), wink = t % 15.6 > 10.4 ? 0.15 : 1;
      const lazy = 0.62 + 0.1 * Math.sin(t * 0.6) + lit * 0.4, key = lazy * (1 - shut);
      if (Math.abs(key - last) > 0.0005) { blink(0, key); blink(1, lazy * (1 - shut * wink)); lids.instanceMatrix.needsUpdate = true; last = key; }
      drift(t);
    },
    disposers: [() => { for (const m of [lids, bubbles]) { m.geometry.dispose(); m.dispose(); } lidMat.dispose(); bubbleMat.dispose(); brass.dispose(); }],
  });
}
