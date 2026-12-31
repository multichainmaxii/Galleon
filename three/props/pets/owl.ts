/** Pudding: a tawny owl, all chest and patience. One model perches, the other flies the post. */
import { Vector3 } from "three";
import type { Quality } from "../../contracts";
import type { Muscle } from "../flesh";
import { blend, both, near, quill, type Pet } from "../kin";
import { Rig, blink, eyeBones, eyeModel, glance, setLid, wobble, type Eye } from "../rig";
import { ball, clamp01, mix, smooth, taper, type Paint, type Vec } from "../shapes";
import type { Bone } from "three";

const RUST = "#6e5844", BARK = "#41352b", BUFF = "#a4947a", CREAM = "#c0b59d";
/** The skin under the feathers sits in their shade. */
const under: Paint = "#33251a";
const rnd = (p: Vector3) => wobble(Math.round(p.x * 190) * 3.1 + Math.round(p.y * 160) * 7.7 + Math.round(p.z * 190) * 13.3);

/** Head, face and eyes, about a head bone resting at `c`. */
function visage(rig: Rig, head: Bone, eyes: Eye[], c: Vec, neck: Muscle[]) {
  const [, y, z] = c, n = (x: number) => rig.n(x);
  const skull: Muscle[] = [...neck, { bone: head, at: [0, y + 0.004, z], size: [0.068, 0.058, 0.06], k: 0.03 }, { bone: head, at: [0, y + 0.012, z + 0.036], to: [0, y - 0.012, z + 0.052], r: 0.013, r2: 0.009, k: 0.02 }];
  for (const s of both) skull.push({ bone: head, at: [s * 0.03, y - 0.002, z + 0.034], size: [0.034, 0.038, 0.022], turn: [0, s * 0.35, 0], k: 0.018 }, { bone: head, at: [s * 0.0305, y + 0.003, z + 0.062], r: 0.0175, k: 0.012, cut: true });
  const crown = blend(RUST, [BARK, (p) => (rnd(p) > 0.5 ? 0.85 : 0.1)], [BUFF, (p) => (rnd(p) > 0.86 ? 0.7 : 0)], [CREAM, (p) => near(p, Math.sign(p.x) * 0.012, y + 0.036, z + 0.05, 0.016) * 0.8]);
  const mask = blend("#988870", ["#54443a", (p) => { const d = Math.hypot(Math.abs(p.x) - 0.0305, p.y - y - 0.003); return smooth(0.03, 0.036, d) * 0.9 + smooth(0.02, 0.012, d) * 0.55; }], [CREAM, (p) => near(p, 0, y - 0.004, z + 0.06, 0.018) * 0.9]);
  const f = rig.flesh(skull, 0.0082, "skin", under, { grain: 1 });
  const disc = (p: Vector3) => p.z > z + 0.024 && Math.hypot((Math.abs(p.x) - 0.031) * 0.95, (p.y - y - 0.001) * 0.9) < 0.038;
  rig.coat(f, { kind: "feather", mat: "skin", gap: 0.0074, long: 0.0195, wide: 0.0118, lift: 0.002, dome: 0.0018, seed: 3, paint: crown, bars: () => 10.45, where: (p) => (disc(p) ? 0 : p.z > z + 0.02 ? 0.72 : 1), flow: (p, o) => o.set(p.x * 3, p.y - y - 0.05 - (p.z < z ? 0.05 : 0), -0.05) });
  // The facial disc: stiff little feathers combed outwards from each eye.
  rig.coat(f, { kind: "feather", mat: "skin", gap: 0.0041, long: 0.0165, wide: 0.0046, lift: 0.0012, dome: 0.0006, seed: 8, steps: 1, paint: mask, where: (p) => (disc(p) && Math.hypot(Math.abs(p.x) - 0.0305, p.y - y - 0.003) > 0.0125 ? 1 : 0), flow: (p, o) => o.set(p.x - Math.sign(p.x) * 0.0305, p.y - y - 0.003, 0) });
  eyes.forEach((e, i) => eyeModel(rig, e, 0.0182, { iris: "#54341c", size: 0.95, lid: "#4a3b30", lidMat: "skin", yaw: both[i] * 0.16 }));
  rig.add("glaze", taper([[0, y + 0.004, z + 0.056], [0, y - 0.003, z + 0.0725], [0, y - 0.0145, z + 0.0745], [0, y - 0.0215, z + 0.0685]], [0.0062, 0.0062, 0.0042, 0.0007], n(12), n(10)), blend("#8f7f52", ["#3c372c", (p) => smooth(y - 0.012, y - 0.021, p.y)]), head, { p: [0, -y, -z], grain: 5, rough: 0.35 });
  for (const s of both) for (let k = 0; k < 4; k++) quill(rig, head, [s * 0.006, 0.006 - k * 0.003, 0.058], [2.6 - k * 0.5, s * (0.5 + k * 0.25), s * (0.55 + k * 0.45)], 0.021, 0.0055, CREAM, 0, k * 0.21, 0.35);
}

export function owl(q: Quality): Pet {
  const rig = new Rig("pet-owl", q, { rim: 0.7, damp: 0.1 }), n = (x: number) => rig.n(x);
  const root = rig.bone(null, 0, 0, 0), body = rig.bone(root, 0, 0.05, 0), neck = rig.bone(body, 0, 0.2, 0.0), head = rig.bone(neck, 0, 0.256, 0.012), tail = rig.bone(body, 0, 0.075, -0.066);
  const wings = both.map((s) => rig.bone(body, s * 0.064, 0.198, -0.004)), eyes = both.map((s) => eyeBones(rig, head, s * 0.0305, 0.26, 0.0635));
  const toes = both.map((s) => rig.bone(root, s * 0.03, 0.02, 0.018));
  rig.model(() => {
    const chest: Paint = blend(BUFF, [CREAM, (p) => (rnd(p) > 0.45 ? 0.7 : 0)], [RUST, (p) => smooth(0.045, 0.075, Math.abs(p.x)) * 0.7]);
    const mantle: Paint = blend(RUST, [BARK, (p) => (rnd(p) > 0.4 ? 0.8 : 0.15)], [BUFF, (p) => (rnd(p) > 0.88 ? 0.8 : 0)]);
    const front = (p: Vector3) => smooth(-0.01, 0.018, p.z), hide: Paint = (p, nn, o) => (front(p) > 0.5 ? (chest as (a: Vector3, b: Vector3, c: typeof o) => void)(p, nn, o) : (mantle as (a: Vector3, b: Vector3, c: typeof o) => void)(p, nn, o));
    const f = rig.flesh([
      { bone: body, at: [0, 0.13, -0.004], size: [0.07, 0.088, 0.066], turn: [-0.16, 0, 0] }, { bone: body, at: [0, 0.168, 0.012], size: [0.064, 0.058, 0.056], k: 0.03 }, { bone: body, at: [0, 0.075, -0.03], size: [0.045, 0.042, 0.05], k: 0.03 },
      { bone: neck, at: [0, 0.212, 0.004], size: [0.055, 0.04, 0.05], k: 0.03 }, ...both.map((s): Muscle => ({ bone: body, at: [s * 0.03, 0.085, 0.012], to: [s * 0.031, 0.024, 0.016], r: 0.03, r2: 0.0135, k: 0.02 })),
    ], 0.0105, "skin", under);
    rig.coat(f, { kind: "feather", mat: "skin", gap: 0.0092, long: 0.03, wide: 0.0165, lift: 0.0038, dome: 0.0022, seed: 1, paint: hide, bars: (p) => (front(p) > 0.5 ? 10.72 : 3.45), where: (p) => (p.y < 0.05 ? 0.55 : p.y < 0.08 ? 0.8 : 1), flow: (p, o) => o.set(p.x * 1.2, -1, p.z > 0 ? 0.1 : -0.35) });
    visage(rig, head, eyes, [0, 0.256, 0.012], [{ bone: neck, at: [0, 0.222, 0.006], size: [0.05, 0.036, 0.046] }]);
    // Folded wings: small feathers over great ones, the longest crossing above the tail.
    wings.forEach((w, i) => {
      const s = both[i], g = rig.flesh([{ bone: w, at: [s * 0.0705, 0.165, -0.01], size: [0.0135, 0.052, 0.046], turn: [0.25, 0, s * -0.1] }, { bone: w, at: [s * 0.066, 0.115, -0.034], size: [0.0105, 0.05, 0.032], turn: [0.35, 0, s * 0.08], k: 0.03 }], 0.0105, "skin", under);
      rig.coat(g, { kind: "feather", mat: "skin", gap: 0.0098, long: 0.028, wide: 0.0175, lift: 0.0026, dome: 0.002, seed: 5 + i, paint: mantle, bars: () => 3.55, where: (p, nn) => (nn.x * s > -0.2 ? 1 : 0), flow: (_p, o) => o.set(0, -1, -0.5) });
      for (let k = 0; k < 9; k++) quill(rig, w, [s * (0.0095 - k * 0.0011), -0.05 - k * 0.0085, 0.022 - k * 0.0098], [0.32 + k * 0.022, s * (1.38 - k * 0.05), 0], 0.074 + k * 0.0062, 0.0215, k % 2 ? RUST : "#5a4736", 5.72, k * 0.13 + i * 0.4, -0.02);
      for (let k = 0; k < 6; k++) quill(rig, w, [s * 0.0125, -0.022 - k * 0.01, 0.024 - k * 0.0105], [0.34, s * (1.4 - k * 0.03), 0], 0.05, 0.021, k % 3 ? RUST : BUFF, 3.7, k * 0.17 + i * 0.3, -0.02);
    });
    for (let k = -3; k <= 3; k++) quill(rig, tail, [k * 0.0085, 0.008, -Math.abs(k) * 0.0015], [0.5, k * 0.06, k * 0.075], 0.094 - Math.abs(k) * 0.003, 0.024, k % 2 ? "#5a4736" : RUST, 6.68, k * 0.19 + 0.7, 0.05);
    // Three toes forward, one back, horn at every end.
    toes.forEach((b, i) => { const s = both[i]; for (const [a, l] of [[-0.5, 0.027], [0.02, 0.031], [0.55, 0.027], [Math.PI + 0.3, 0.02]] as const) {
      const c = Math.sin(a * 1 + s * 0.12), d = Math.cos(a + s * 0.12);
      rig.add("leather", taper([[0, -0.006, 0], [c * l * 0.5, -0.0095, d * l * 0.5], [c * l, -0.0145, d * l]], [0.0072, 0.006, 0.0048], n(7), n(7)), "#8a7653", b, { grain: 5 });
      rig.add("glaze", taper([[c * l, -0.012, d * l], [c * (l + 0.0085), -0.0115, d * (l + 0.0085)], [c * (l + 0.0145), -0.0188, d * (l + 0.0145)]], [0.0034, 0.0025, 0.0003], n(6), 6), "#1d1a17", b, { rough: 0.3 });
    } });
  });
  return {
    rig, seat: "shoulder", stride: 9,
    update(_dt, t, go, step) {
      const busy = clamp01(go / 1.5), b = Math.sin(t * 1.7), look = glance(t, 3.1, 3), tilt = glance(t, 4.7, 9), shrug = smooth(0.93, 0.95, (t * 0.07) % 1) * smooth(1, 0.975, (t * 0.07) % 1), shut = blink(t);
      body.scale.set(1 + b * 0.012 + shrug * 0.07, 1 - b * 0.006, 1 + b * 0.016 + shrug * 0.08); body.rotation.set(0.03 + busy * 0.14 + Math.sin(step) * 0.03 * busy, 0, Math.sin(t * 0.8) * 0.02 + Math.sin(step * 0.5) * 0.05 * busy);
      // Owls keep the head still in space while the body rides about beneath it.
      neck.rotation.set(-body.rotation.x * 0.6, look * 0.6, 0); head.rotation.set(-body.rotation.x * 0.4 + glance(t, 3.9, 14) * 0.08, look * 0.8, tilt * 0.32 - body.rotation.z); head.position.y = 0.056 + Math.sin(step + 0.6) * -0.004 * busy;
      eyes.forEach((e, i) => { setLid(e, 0.14 + shut * 0.86 + shrug * 0.4, both[i] * 0.1); });
      const flap = Math.max(shrug * 0.35, busy * (0.25 + 0.2 * Math.sin(t * 13))); wings.forEach((w, i) => { w.rotation.set(0, both[i] * flap * 0.25, both[i] * (0.02 + flap * 0.75)); });
      tail.rotation.set(Math.sin(t * 1.1) * 0.03 - busy * 0.15, Math.sin(t * 0.9) * 0.04, 0);
    },
  };
}

/** The same bird on the wing, facing +Z, about 0.95 across. `beat` drives the wings, `glide` 0..1 holds them out. */
export function owlOnTheWing(q: Quality): { rig: Rig; fly(t: number, glide: number, bank: number): void } {
  const rig = new Rig("owl-aloft", q, { rim: 0.8, damp: 0.1, fill: 0.42 });
  const root = rig.bone(null, 0, 0, 0), body = rig.bone(root, 0, 0, 0), head = rig.bone(body, 0, 0.012, 0.125), tail = rig.bone(body, 0, 0.0, -0.105), feet = rig.bone(body, 0, -0.045, -0.02);
  const arm = both.map((s) => rig.bone(body, s * 0.045, 0.03, 0.045)), fore = both.map((s, i) => rig.bone(arm[i], s * 0.16, 0.036, 0.03)), hand = both.map((s, i) => rig.bone(fore[i], s * 0.275, 0.034, 0.05)), eyes = both.map((s) => eyeBones(rig, head, s * 0.0305, 0.016, 0.1765));
  rig.model(() => {
    const top: Paint = blend(RUST, [BARK, (p, nn) => (nn.y > 0 && rnd(p) > 0.4 ? 0.8 : 0)], [BUFF, (p, nn) => smooth(0.1, -0.4, nn.y) * 0.8 + (rnd(p) > 0.9 ? 0.25 : 0)]);
    const f = rig.flesh([{ bone: body, at: [0, 0, 0], size: [0.06, 0.056, 0.115], turn: [0.08, 0, 0] }, { bone: body, at: [0, -0.004, 0.05], size: [0.058, 0.056, 0.06], k: 0.03 }, { bone: head, at: [0, 0.008, 0.1], size: [0.052, 0.048, 0.045], k: 0.03 }, { bone: body, at: [0, 0, -0.1], size: [0.03, 0.022, 0.045], k: 0.03 }], 0.0125, "skin", under);
    rig.coat(f, { kind: "feather", mat: "skin", gap: 0.0145, long: 0.038, wide: 0.026, lift: 0.004, paint: top, bars: () => 3.5, where: () => 1, flow: (_p, o) => o.set(0, 0, -1) });
    visage(rig, head, eyes, [0, 0.012, 0.125], [{ bone: head, at: [0, 0.01, 0.105], size: [0.05, 0.046, 0.04] }]);
    for (let k = -4; k <= 4; k++) quill(rig, tail, [k * 0.007, 0.003, 0], [Math.PI / 2 - 0.05, 0, k * -0.11], 0.125 - Math.abs(k) * 0.004, 0.031, k % 2 ? RUST : "#5a4736", 5.7, k * 0.17 + 0.8, 0.0);
    both.forEach((s, i) => {
      const chain = [arm[i], fore[i], hand[i]], along = (p: Vector3) => { const x = Math.abs(p.x); return x < 0.16 ? smooth(0.1, 0.2, x) * 1 : 1 + smooth(0.23, 0.32, x); }, rest: Vec = [s * 0.045, 0.03, 0.045];
      const at = (x: number, y: number, z: number): Vec => [s * x - rest[0], y - rest[1], z - rest[2]];
      const g = rig.flesh([{ bone: arm[i], at: [s * 0.04, 0.028, 0.04], to: [s * 0.16, 0.036, 0.034], r: 0.019, r2: 0.011 }, { bone: fore[i], at: [s * 0.16, 0.036, 0.034], to: [s * 0.275, 0.034, 0.052], r: 0.011, r2: 0.0085, k: 0.02 }, { bone: hand[i], at: [s * 0.275, 0.034, 0.052], to: [s * 0.33, 0.032, 0.042], r: 0.0085, r2: 0.005, k: 0.02 }], 0.0125, "skin", under);
      rig.coat(g, { kind: "feather", mat: "skin", gap: 0.0135, long: 0.05, wide: 0.019, lift: -0.002, dome: 0.0008, seed: 4 + i, paint: top, bars: () => 3.55, where: () => 1, flow: (_p, o) => o.set(s * 0.25, 0, -1) });
      // Twenty great feathers, fanning from straight back at the elbow to straight out at the tip.
      for (let k = 0; k < 20; k++) { const v = k / 19, x = 0.055 + 0.27 * Math.pow(v, 0.9), out = Math.pow(smooth(0.35, 1.02, v), 1.25) * 1.32, long = mix(0.165, 0.25, smooth(0.2, 0.85, v)) * (1 - 0.1 * smooth(0.93, 1, v)); quill(rig, { chain, along }, at(x, 0.028 - v * 0.0006 * k * 0.1, 0.03 + 0.014 * smooth(0.3, 0.9, v)), [Math.PI / 2 + 0.02, 0, -s * out], long, 0.0305, k % 2 ? RUST : "#5f4b39", 5.74, wobble(k + i * 31), -0.03); }
      for (let row = 0; row < 2; row++) for (let k = 0; k < 15; k++) { const v = k / 14, x = 0.05 + 0.265 * v, out = smooth(0.35, 1.05, v) * 1.05; quill(rig, { chain, along }, at(x, 0.036 + row * 0.005, 0.042 + row * 0.008), [Math.PI / 2 - 0.05, 0, -s * out], row ? 0.066 : 0.108, 0.029, (k + row) % 5 ? (k % 2 ? "#5f4b39" : "#4c3b2e") : "#8a7454", 3.6, wobble(k * 3 + row * 11 + i), 0); }
    });
    for (const s of both) { rig.add("cloth", ball(0.017, rig.n(10), 0.9, 1.2, 1), BUFF, feet, { p: [s * 0.024, 0, 0] }); for (const a of [-0.45, 0, 0.45]) rig.add("glaze", taper([[s * 0.024, -0.014, 0.004], [s * 0.024 + a * 0.02, -0.03, 0.013], [s * 0.024 + a * 0.028, -0.045, 0.004]], [0.0055, 0.0042, 0.0006], 6, 6), "#5a4b35", feet, { rough: 0.45 }); }
  });
  return { rig, fly(t, glide, bank) {
    const w = t * 9.5, f = Math.sin(w), lag = Math.sin(w - 0.9), far = Math.sin(w - 1.6), k = 1 - glide; body.position.y = -f * 0.02 * k; body.rotation.z = bank;
    both.forEach((s, i) => { arm[i].rotation.set(-lag * 0.1 * k, s * -0.05, s * (0.1 + f * 0.62 * k)); fore[i].rotation.set(0, s * 0.12 * k * Math.max(0, lag), s * (-0.05 + lag * 0.32 * k)); hand[i].rotation.set(-far * 0.2 * k, s * 0.25 * k * Math.max(0, far), s * (0.06 + far * 0.42 * k)); });
    tail.rotation.x = Math.sin(t * 2.1) * 0.06; head.rotation.set(Math.sin(t * 0.9) * 0.05, glance(t, 1.9, 4) * 0.3, -bank * 0.8); eyes.forEach((e) => setLid(e, 0.12 + blink(t) * 0.88)); feet.rotation.x = 0.35 + Math.sin(t * 2.4) * 0.08;
  } };
}
