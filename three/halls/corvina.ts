/** Corvina Pennyfeather, who minds the Ember Vault. Feet at the origin, facing +Z, about 2 tall in her hat. */
import { Color, Group, Vector3, type Mesh } from "three";
import type { Actor, Quality } from "../contracts";
import { toy } from "../toy";
import { at, Bag, blob, box, clamp, disposeTree, lathe, meshOf, patch, ring, segsFor, smooth, Spring, sweep, type P3 } from "./kit";

const PLUME = "#2c1a47", SHEEN = "#4b53a8", TEAL = "#2a9a98", WHITE = "#fff3e4", MUSTARD = "#eeaa1e", BRASS = "#ffc244", BEAK = "#ff9d3a", INK = "#1a0f30";

/** Plump pear, h from 0 (tail end) to 1 (neck). */
const girth = (h: number) => 0.6 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(h, 0.001, 0.999), 0.82)), 0.62) * (1.04 - h * 0.3) + 0.02;
const skin = (h: number, a: number, off: number, out: Vector3) => {
  const r = girth(h) + off;
  return out.set(Math.sin(a) * r, 0.3 + h * 1.06, Math.cos(a) * r * 0.96 + Math.sin(h * Math.PI) * 0.05);
};

function key(bag: Bag, color: string, len: number) {
  bag.add(ring(0.055, 0.02, 10, 5), color, at(0, -0.05, 0));
  bag.add(box(0.032, len, 0.032, 0.012), color, at(0, -0.1 - len / 2, 0));
  bag.add(box(0.08, 0.034, 0.03, 0.01), color, at(0.04, -0.09 - len, 0));
  bag.add(box(0.055, 0.03, 0.03, 0.01), color, at(0.032, -0.03 - len, 0));
}

function wing(side: 1 | -1, n: (v: number, min?: number) => number, keys: boolean): Bag {
  const b = new Bag();
  b.add(blob(0.17, 0.2, 0.17, n(14)), WHITE, at(side * 0.05, -0.03, 0));
  b.add(sweep([[0, 0, 0], [side * 0.14, -0.2, 0.02], [side * 0.2, -0.42, 0.06]], (u) => 0.19 - u * 0.05, (u) => 0.12 - u * 0.03, { seg: n(8), rad: n(8, 6) }), PLUME);
  // Five long finger feathers, so a wave really waves.
  for (let i = 0; i < 5; i++) {
    const f = (i - 2) / 2, len = 0.42 - Math.abs(f - 0.2) * 0.1;
    const x = side * (0.2 + f * 0.1), y = -0.36;
    b.add(sweep([[x * 0.8, y + 0.06, 0.05 - i * 0.012], [x + side * f * 0.09, y - len * 0.55, 0.08 - i * 0.012], [x + side * f * 0.24, y - len, 0.05 - i * 0.012]],
      (u) => (0.068 + Math.sin(u * 2.6) * 0.034) * (1 - Math.pow(u, 5) * 0.72), 0.03, { seg: n(7), rad: 6 }), i % 2 ? SHEEN : PLUME, undefined,
    { paint: (p, c) => { if (p.y < y - len * 0.72) c.set(i % 2 ? TEAL : SHEEN); } });
  }
  for (let i = 0; i < 3; i++) b.add(sweep([[side * (0.02 + i * 0.07), -0.08 - i * 0.05, 0.12], [side * (0.05 + i * 0.08), -0.24 - i * 0.05, 0.13], [side * (0.08 + i * 0.09), -0.34 - i * 0.04, 0.1]], (u) => 0.07 - u * 0.03, 0.025, { seg: 5, rad: 5 }), i === 1 ? TEAL : SHEEN);
  if (keys) b.in(at(side * 0.24, -0.56, 0.2), () => {
    b.add(ring(0.17, 0.026, n(20), 6), BRASS, at(0, 0, 0));
    ([[-0.5, 0.16, BRASS], [0, 0.23, "#e9e2ff"], [0.5, 0.14, "#ff8a5c"]] as const).forEach(([a, len, c]) => b.in(at(Math.sin(a) * 0.17, -Math.cos(a) * 0.17, 0.01, 0, 0.3, a * 0.8, 1.25), () => key(b, c, len)));
  });
  return b;
}

export type Corvina = Actor & { bow(): void; cheer(): void };

export function makeCorvina(q: Quality): Corvina {
  const n = segsFor(q, q === 2 ? 1 : 0.9), glossy = toy("#ffffff", { vertex: true, rough: 0.3, rim: 1.15, paint: 0.35 });
  const root = new Group(), hop = new Group(), torso = new Group(), head = new Group(), eyes = new Group(), left = new Group(), right = new Group();

  // Legs and big careful feet.
  const legs = new Bag();
  for (const s of [-1, 1]) {
    legs.add(sweep([[s * 0.17, 0.5, 0], [s * 0.19, 0.22, 0.02], [s * 0.2, 0.06, 0.04]], (u) => 0.06 - u * 0.018, (u) => 0.06 - u * 0.018, { seg: 5, rad: 6 }), BEAK);
    legs.add(blob(0.16, 0.13, 0.15, n(10)), PLUME, at(s * 0.17, 0.42, 0.01));
    for (const a of [-0.55, 0, 0.55, Math.PI]) legs.add(sweep([[s * 0.2, 0.06, 0.04], [s * 0.2 + Math.sin(a) * 0.12, 0.055, 0.04 + Math.cos(a) * 0.12], [s * 0.2 + Math.sin(a) * 0.22, 0.03, 0.04 + Math.cos(a) * 0.22]], 0.042, 0.04, { seg: 4, rad: 5, up: [0, 1, 0.01] }), BEAK);
  }
  // Body.
  const b = new Bag(), white = new Color(WHITE), sheen = new Color(SHEEN);
  b.add(patch((u, v, o) => skin(v, u * Math.PI * 2, 0, o), n(30), n(18)), PLUME, undefined, { paint: (p, c) => {
    const a = Math.abs(Math.atan2(p.x, p.z));
    if (a < 1.15 || (p.y < 0.62 && a < 2)) c.copy(white); else c.lerp(sheen, smooth(1.6, 3.1, a) * 0.5);
  } });
  // Waistcoat: two wrapped panels with a deep V and points at the hem.
  const open = (v: number) => 0.03 + Math.pow(smooth(0.42, 1, v), 1.2) * 0.62, foot = (u: number) => 0.2 - Math.max(0, 0.13 - Math.abs(u - 0.14) * 0.6), top = 0.88;
  for (const s of [1, -1]) {
    const edge = (u: number, v: number, off: number, o: Vector3) => skin(foot(u) + (top - foot(u)) * v, s * (open(v) + (1.95 - open(v)) * u), off, o);
    b.add(patch((u, v, o) => edge(u, v, 0.034 + Math.sin(u * Math.PI) * 0.008, o), n(12), n(12), s < 0), MUSTARD, undefined, { shade: 0.8 });
    const trim = (f: (k: number, o: Vector3) => void): P3[] => Array.from({ length: 9 }, (_, i) => { const o = new Vector3(); f(i / 8, o); return [o.x, o.y, o.z]; });
    const front = trim((k, o) => edge(0, k, 0.04, o)), hem = trim((k, o) => edge(k, 0, 0.034, o));
    for (const line of [front, hem]) b.add(sweep(line, 0.024, 0.024, { seg: n(12), rad: 5 }), "#b8541e");
    // Pocket.
    const pk = skin(0.36, s * 0.62, 0.05, new Vector3());
    b.add(box(0.2, 0.045, 0.04, 0.018), "#b8541e", at(pk.x, pk.y, pk.z, -0.1, s * 0.62, s * 0.1));
  }
  const pv = new Vector3();
  for (let i = 0; i < 3; i++) { skin(0.27 + i * 0.12, 0, 0.062, pv); b.add(blob(0.04, 0.04, 0.026, 9), i === 1 ? "#ff6f61" : BRASS, at(pv.x, pv.y, pv.z)); }
  // Emerald bow at the throat.
  b.in(at(0, 1.25, 0.4, -0.25), () => {
    for (const s of [-1, 1]) b.add(sweep([[0, 0, 0.02], [s * 0.1, 0.035, 0.04], [s * 0.2, 0.01, 0]], (u) => 0.035 + u * 0.06, 0.035, { seg: 6, rad: 6 }), "#19b57e");
    b.add(blob(0.05, 0.055, 0.05, 9), "#6dffb5", at(0, 0, 0.045));
  });
  // Watch chain, pocket to button.
  const pa = skin(0.36, 0.55, 0.075, new Vector3()), pb = skin(0.39, 0.03, 0.08, new Vector3()), low = skin(0.27, 0.3, 0.09, new Vector3());
  b.add(sweep([pa.toArray(), low.toArray(), pb.toArray()] as P3[], 0.017, 0.017, { seg: n(10), rad: 5 }), BRASS);
  // Tail, cocked to one side like a raised eyebrow.
  for (let i = 0; i < 5; i++) {
    const f = i - 2;
    b.add(sweep([[f * 0.05, 0.52, -0.38], [-0.28 + f * 0.09, 0.6, -0.72], [-0.74 + f * 0.17, 1.22 - f * 0.1, -0.98 + Math.abs(f) * 0.06]], (u) => (0.08 + u * 0.06) * (1 - Math.pow(u, 6) * 0.7), 0.03, { seg: n(9), rad: 6, up: [0, 1, 0.2] }), [TEAL, SHEEN, PLUME, SHEEN, "#5a3bb5"][i], undefined, { shade: 0.6 });
  }
  // Head.
  const h = new Bag();
  h.add(blob(0.41, 0.385, 0.385, n(24)), PLUME, at(0, 0.24, 0), { paint: (p, c) => { c.lerp(sheen, smooth(0.15, -0.4, -p.y * 0.5 + p.z * 0.6) * 0.5); } });
  for (const s of [-1, 1]) {
    h.add(blob(0.17, 0.12, 0.08, n(12)), WHITE, at(s * 0.235, 0.09, 0.275, 0, s * 0.65, s * 0.35));
    h.add(blob(0.055, 0.035, 0.03, 8), "#ff8f9e", at(s * 0.29, 0.085, 0.325, 0, s * 0.7, 0));
    // Brow feather and lashes.
    h.add(sweep([[s * 0.07, 0.52 + (s > 0 ? 0.04 : 0), 0.3], [s * 0.17, 0.555 + (s > 0 ? 0.05 : 0), 0.265], [s * 0.3, 0.5 + (s > 0 ? 0.03 : 0), 0.2]], (u) => 0.032 * (1 - u * 0.6), 0.03, { seg: 6, rad: 5 }), SHEEN);
    for (let i = 0; i < 2; i++) h.add(sweep([[s * 0.29, 0.34 + i * 0.05, 0.27], [s * (0.36 + i * 0.01), 0.37 + i * 0.07, 0.27], [s * 0.4, 0.42 + i * 0.075, 0.25]], (u) => 0.018 * (1 - u * 0.8), 0.016, { seg: 4, rad: 4 }), INK);
  }
  // Beak: fat upper bill with a smile tucked under it.
  h.add(sweep([[0, 0.21, 0.3], [0, 0.205, 0.48], [0, 0.13, 0.68]], (u) => 0.13 * (1 - u * 0.86), (u) => 0.095 * (1 - u * 0.8), { seg: n(9), rad: n(10, 6), up: [0, 1, 0] }), BEAK, undefined, { shade: 0.5 });
  h.add(sweep([[0, 0.115, 0.3], [0, 0.09, 0.44], [0, 0.085, 0.56]], (u) => 0.095 * (1 - u * 0.8), (u) => 0.05 * (1 - u * 0.7), { seg: 6, rad: 7, up: [0, 1, 0] }), "#e0662a", undefined, { shade: 0.5 });
  for (const s of [-1, 1]) h.add(blob(0.013, 0.01, 0.022, 6), "#8d3a1d", at(s * 0.05, 0.27, 0.45, 0.2, 0, 0));
  for (let i = 0; i < 3; i++) h.add(sweep([[(i - 1) * 0.05, 0.48, -0.26], [(i - 1) * 0.1, 0.56, -0.38], [(i - 1) * 0.14, 0.56 + i * 0.02, -0.52]], (u) => 0.05 * (1 - u * 0.7), 0.025, { seg: 5, rad: 5 }), i === 1 ? TEAL : SHEEN);
  // Monocle and the chain that never lets it go.
  h.add(ring(0.143, 0.021, n(22), 6), BRASS, at(0.186, 0.325, 0.405, -0.03, 0.3, 0));
  h.add(sweep([[0.3, 0.25, 0.37], [0.39, 0.05, 0.36], [0.33, -0.16, 0.4], [0.2, -0.3, 0.47]], 0.012, 0.012, { seg: n(12), rad: 4 }), BRASS);
  // Tiny top hat, worn at an angle of complete confidence.
  h.in(at(-0.13, 0.585, 0.02, -0.08, 0, 0.26), () => {
    h.add(lathe([[0, 0], [0.255, -0.01], [0.27, 0.025], [0.165, 0.045], [0.15, 0.2], [0.185, 0.36], [0.17, 0.385], [0, 0.375]], n(20), 0.03), "#5b36b4");
    h.add(lathe([[0.158, 0.05], [0.176, 0.055], [0.17, 0.13], [0.15, 0.13]], n(20), 0.01), "#23d18c");
    h.add(lathe([[0, -0.018], [0.058, -0.018], [0.068, 0], [0.058, 0.018], [0, 0.018]], 14, 0.01), BRASS, at(0.03, 0.095, 0.18, Math.PI / 2, 0, 0));
    h.add(sweep([[-0.12, 0.09, 0.1], [-0.2, 0.26, 0.07], [-0.32, 0.4, 0.02]], (u) => 0.03 + Math.sin(u * 3) * 0.035, 0.014, { seg: 7, rad: 5 }), "#ff6f8f");
  });
  // Eyes blink as one piece.
  const e = new Bag();
  for (const s of [-1, 1]) e.in(at(s * 0.062, 0, 0.01, 0, s * 0.3, 0), () => {
    e.add(blob(0.128, 0.142, 0.075, n(16)), "#fffaf0", at(0, 0, 0.325), { shade: 0.3 });
    e.add(blob(0.076, 0.086, 0.03, n(12)), "#f2a51f", at(-s * 0.018, -0.002, 0.383), { shade: 0.6 });
    e.add(blob(0.05, 0.06, 0.026, n(12)), INK, at(-s * 0.018, 0, 0.394), { shade: 0 });
    e.add(blob(0.021, 0.024, 0.012, 7), "#ffffff", at(-s * 0.018 + 0.02, 0.032, 0.416), { shade: 0 });
  });

  const parts: Mesh[] = [legs, b, h, e, wing(1, n, false), wing(-1, n, true)].map((bag) => meshOf(bag, glossy));
  [hop, torso, head, eyes, right, left].forEach((g, i) => g.add(parts[i]));
  torso.position.y = 0; head.position.set(0, 1.27, 0.03); eyes.position.y = 0.33;
  right.position.set(0.42, 1.08, 0.02); left.position.set(-0.42, 1.08, 0.02);
  head.add(eyes); torso.add(head, left, right); hop.add(torso); root.add(hop);

  const CYCLE = 11, bend = new Spring(0, 70, 10), lift = new Spring(0, 60, 9), squash = new Spring(0, 220, 11);
  let bowFor = 0, cheerFor = 0, airborne = false;
  return {
    object: root,
    bow() { bowFor = 1.5; },
    cheer() { cheerFor = 1.6; },
    update(dt, t) {
      bowFor = Math.max(0, bowFor - dt); cheerFor = Math.max(0, cheerFor - dt);
      // Wave, two hops, a deep bow, a look round. Then again, since manners never close.
      const c = (t + 0.6) % CYCLE;
      const waving = (c > 0.6 && c < 3.6) || cheerFor > 0, bowing = (c > 6.6 && c < 8.2) || bowFor > 0;
      const hopping = cheerFor > 0 ? (1.6 - cheerFor) / 0.4 : c > 4.4 && c < 5.4 ? (c - 4.4) / 0.5 : -1;
      const up = hopping >= 0 ? Math.sin((hopping % 1) * Math.PI) : 0;
      if (airborne && up < 0.12) { squash.v -= 2.4; airborne = false; } else if (up > 0.5) airborne = true;
      const k = squash.step(up * 0.09, dt), nod = bend.step(bowing ? 1 : 0, dt), arm = lift.step(waving ? 1 : 0, dt), breath = Math.sin(t * 2.2);
      hop.position.y = up * 0.34; hop.scale.set(1 - k * 0.6, 1 + k, 1 - k * 0.6);
      torso.rotation.set(nod * 0.62, 0, Math.sin(t * 1.1) * 0.025 + arm * -0.05); torso.position.set(0, nod * 0.04, nod * -0.18);
      torso.scale.set(1 + breath * 0.008, 1 + breath * 0.01, 1 + breath * 0.012);
      const look = Math.sin(t * 0.45) * 0.22 + Math.sin(t * 1.3) * 0.05;
      head.rotation.set(nod * 0.3 + Math.sin(t * 2.6) * 0.02, look * (1 - nod), arm * -0.13 + Math.sin(t * 0.8) * 0.05);
      const wink = (t * 0.31) % 1, lid = wink > 0.965 ? Math.abs((wink - 0.9825) / 0.0175) : 1;
      eyes.scale.set(1, clamp(lid * (1 - nod * 0.75), 0.06, 1), 1);
      right.rotation.set(-nod * 0.5, arm * -0.2, 0.22 + arm * (2.25 + Math.sin(t * 9) * 0.3) + nod * -1.0 + up * 0.5);
      left.rotation.set(-0.12 - nod * 0.1, 0, -0.42 - breath * 0.03 - up * 0.8 - nod * 0.75);
    },
    dispose() { disposeTree(root, []); },
  };
}
