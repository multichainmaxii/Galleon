/** The Moon Moth: ash-grey wings a forearm across, with a moon on each and a little night light in the panes. */
import { Color, type Bone } from "three";
import type { Quality } from "../../contracts";
import { blend, both, sheet, sheetUV, type Pet } from "../kin";
import { EMBER, GLOW, Motes, Rig, blink, eyeBones, eyeModel, glance, setLid, wobble } from "../rig";
import { clamp01, mix, smooth, taper, type Vec } from "../shapes";

export function moonMoth(q: Quality): Pet {
  const rig = new Rig("pet-moonmoth", q, { rim: 0.9, damp: 0 }), n = (x: number) => rig.n(x);
  const root = rig.bone(null, 0, 0, 0), body = rig.bone(root, 0, 0, 0), head = rig.bone(body, 0, 0.062, 0.012), belly = rig.bone(body, 0, -0.022, 0), end = rig.bone(belly, 0, -0.075, 0.006);
  const fore = both.map((s) => rig.bone(body, s * 0.018, 0.034, -0.012)), hind = both.map((s) => rig.bone(body, s * 0.016, 0.0, -0.018)), feel = both.map((s) => rig.bone(head, s * 0.011, 0.082, 0.026)), eyes = both.map((s) => eyeBones(rig, head, s * 0.0185, 0.0665, 0.0265));
  rig.model(() => {
    const down = blend("#a39a86", ["#5c574f", (p) => smooth(0.5, 0.9, Math.sin(p.y * 300)) * smooth(0, -0.02, p.y) * 0.75], ["#cbbfa4", (p, nn) => smooth(0, 0.8, nn.z) * smooth(0, 0.05, p.y) * 0.7]);
    const f = rig.flesh([{ bone: body, at: [0, 0.022, 0], size: [0.0265, 0.034, 0.0265] }, { bone: head, at: [0, 0.063, 0.012], size: [0.0215, 0.0175, 0.0195], k: 0.012 }, { bone: belly, at: [0, -0.012, 0], to: [0, -0.075, 0.006], r: 0.0215, r2: 0.0165, k: 0.02 }, { bone: end, at: [0, -0.075, 0.006], to: [0, -0.118, 0.02], r: 0.0165, r2: 0.0055, k: 0.005 }], 0.0066, "fur", down, { grain: 2 });
    rig.fur(f, { layers: [0, 5, 9][q], fine: 720, paint: down, comb: (p, o) => o.set(p.x * 8, p.y > 0.05 ? 0.4 : -1, p.z * 6), long: (p) => (Math.hypot(Math.abs(p.x) - 0.0185, p.y - 0.0665, p.z - 0.0285) < 0.0085 ? 0 : p.y > 0.0 ? 0.0125 : mix(0.0052, 0.009, Math.pow(Math.max(0, Math.sin(p.y * 300)), 2))) });
    eyes.forEach((e, i) => eyeModel(rig, e, 0.0094, { iris: "#2a211c", size: 0.98, lid: "#7a705f", lidMat: "fur", yaw: both[i] * 0.7 }));
    // Each wing is one curved vane. The pattern is drawn in the shader; the shape is all here.
    const vane = (b: Bone, s: number, front: boolean, from: number, to: number, reach: (a: number) => number, dish: number) => {
      const nu = n(26), nv = n(9), uv = sheetUV(nu, nv);
      rig.add("cloth", sheet(nu, nv, (u, v) => { const a = 0.5 + 0.5 * u, g = mix(from, to, a) + Math.sin(v * Math.PI) * (front ? 0.07 : -0.03), r = reach(a) * v; return [s * Math.cos(g) * r, Math.sin(g) * r, -Math.sin(v * 2.1) * dish + Math.sin(a * Math.PI * (front ? 7 : 6) * 2) * 0.0016 * v + (a - 0.5) * v * 0.01]; }), "#ffffff", b, { kind: "moth", grain: 3, ex: () => { const [u, v] = uv(); return [0.5 + 0.5 * u, v, front ? 1 : 0, 0.3]; } });
      const rib: Vec[] = Array.from({ length: 7 }, (_, i) => { const v = i / 6, g = to + Math.sin(v * Math.PI) * (front ? 0.07 : -0.03), r = reach(1) * v; return [s * Math.cos(g) * r, Math.sin(g) * r, -Math.sin(v * 2.1) * dish + 0.005 * v]; }); if (front) rig.add("fur", taper(rib, [0.0042, 0.003, 0.0018, 0.0008], n(18), 5), "#8d8472", b, { grain: 5 });
    };
    fore.forEach((b, i) => vane(b, both[i], true, -0.34, 0.9, (a) => 0.232 + 0.052 * smooth(0.42, 0.95, a) - 0.03 * Math.sin(a * Math.PI) + 0.0045 * Math.sin(a * 44), 0.02));
    hind.forEach((b, i) => vane(b, both[i], false, -1.42, 0.06, (a) => 0.162 + 0.085 * Math.exp(-Math.pow((a - 0.13) / 0.13, 2)) + 0.004 * Math.sin(a * 38), 0.014));
    feel.forEach((b, i) => {
      const s = both[i], at = (v: number): Vec => [s * (0.05 * v + 0.012 * v * v), 0.05 * v - 0.016 * v * v, 0.012 * v]; rig.add("fur", taper([0, 0.33, 0.66, 1].map(at), [0.0016, 0.0013, 0.001, 0.0005], n(10), 5), "#8d7a58", b, { grain: 6 });
      const k = [9, 15, 22][q]; for (let j = 1; j < k; j++) { const v = j / k, p = at(v), l = 0.0165 * Math.sin(Math.PI * Math.pow(v, 0.7)); for (const d of both) rig.add("fur", taper([p, [p[0] + s * l * 0.4 + d * l * 0.1, p[1] + d * l * 0.7, p[2] + 0.002], [p[0] + s * l * 0.75, p[1] + d * l, p[2] + 0.004]], [0.0007, 0.0005, 0.0002], 3, 3), "#a99676", b, { grain: 6 }); }
    });
    for (const s of both) for (let k = 0; k < 3; k++) rig.add("fur", taper([[s * 0.012, 0.018 - k * 0.013, 0.018], [s * (0.026 + k * 0.003), 0.004 - k * 0.014, 0.034], [s * (0.018 + k * 0.004), -0.018 - k * 0.013, 0.038], [s * (0.022 + k * 0.004), -0.032 - k * 0.012, 0.044]], [0.0036, 0.0026, 0.0016, 0.0007], n(10), 5), "#6e6350", body, { grain: 5 });
  });
  const motes = new Motes(9), moon = new Color("#8fa6c4");
  return {
    rig, motes, seat: "air", stride: 4,
    update(_dt, t, go) {
      const busy = clamp01(go / 1.5), w = t * 7.2, glide = smooth(0.55, 0.66, (t * 0.11) % 1) * smooth(0.98, 0.88, (t * 0.11) % 1) * (1 - busy), f = Math.sin(w + 0.35 * Math.sin(w)), lag = Math.sin(w - 0.7);
      root.position.set(Math.sin(t * 0.8) * 0.02, -f * 0.012 * (1 - glide) + Math.sin(t * 1.1) * 0.02, 0); root.rotation.set(0.12 + busy * 0.4, Math.sin(t * 0.6) * 0.12, Math.sin(t * 0.8) * 0.07);
      fore.forEach((b, i) => { b.rotation.set(-0.04 - lag * 0.08 * (1 - glide), both[i] * mix(0.42 - f * 0.66, 0.1 + Math.sin(t * 1.4) * 0.05, glide), both[i] * (0.02 - lag * 0.06 * (1 - glide))); });
      hind.forEach((b, i) => { b.rotation.set(0.03, both[i] * mix(0.4 - lag * 0.54, 0.12, glide), both[i] * -lag * 0.05 * (1 - glide)); });
      belly.rotation.x = 0.1 + f * 0.05; end.rotation.x = 0.16 + lag * 0.07; head.rotation.set(Math.sin(t * 1.3) * 0.05, glance(t, 2.8, 91) * 0.3, glance(t, 3.9, 17) * 0.16); feel.forEach((b, i) => { b.rotation.set(Math.sin(t * 2.1 + i) * 0.1, 0, both[i] * Math.sin(t * 1.7 + i * 0.8) * 0.1); }); const shut = blink(t); eyes.forEach((e) => setLid(e, 0.05 + shut * 0.9));
      motes.set(0, GLOW, 0, 0.02, -0.03, 0.2, moon, 0.05); for (let i = 1; i < 9; i++) { const l = (t * 0.17 + i / 8) % 1, a = i * 2.4 + Math.floor(t * 0.17 + i / 8) * 1.7; motes.set(i, EMBER, Math.sin(a) * (0.06 + 0.12 * wobble(i)), -l * 0.24, Math.cos(a) * 0.05 - busy * l * 0.3, 0.0026, i % 2 ? "#c9b88e" : moon, 0.55 * Math.sin(l * Math.PI)); }
    },
  };
}
