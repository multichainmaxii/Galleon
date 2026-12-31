/** Sir Burble: a common toad of uncommon bearing. The bow tie was his idea. */
import { Vector3 } from "three";
import type { Quality } from "../../contracts";
import type { Muscle } from "../flesh";
import { TAU, blend, both, near, type Pet } from "../kin";
import { Rig, blink, eyeBones, eyeModel, glance, setLid, wobble } from "../rig";
import { ball, clamp01, ring, sculpt, smooth, taper, type Vec } from "../shapes";

export function toad(q: Quality): Pet {
  const rig = new Rig("pet-toad", q, { rim: 0.8, damp: 0.8, grime: 0.15 }), n = (x: number) => rig.n(x);
  const root = rig.bone(null, 0, 0, 0), body = rig.bone(root, 0, 0.07, -0.02), head = rig.bone(body, 0, 0.118, 0.045), throat = rig.bone(head, 0, 0.088, 0.068), bow = rig.bone(body, 0, 0.073, 0.098);
  const eyes = both.map((s) => eyeBones(rig, head, s * 0.0405, 0.1525, 0.066));
  const arm = both.map((s) => rig.bone(body, s * 0.06, 0.082, 0.045)), hand = both.map((s, i) => rig.bone(arm[i], s * 0.096, 0.05, 0.04)), thigh = both.map((s) => rig.bone(root, s * 0.055, 0.055, -0.07)), shin = both.map((s, i) => rig.bone(thigh[i], s * 0.108, 0.058, -0.005)), foot = both.map((s, i) => rig.bone(shin[i], s * 0.088, 0.02, -0.075));
  rig.model(() => {
    const m: Muscle[] = [
      { bone: body, at: [0, 0.075, -0.03], size: [0.078, 0.058, 0.082], turn: [-0.32, 0, 0] }, { bone: body, at: [0, 0.082, 0.025], size: [0.07, 0.055, 0.055], k: 0.04 }, { bone: root, at: [0, 0.04, -0.03], size: [0.074, 0.034, 0.075], k: 0.04 },
      { bone: head, at: [0, 0.122, 0.05], size: [0.062, 0.032, 0.05], k: 0.03 }, { bone: head, at: [0, 0.12, 0.085], size: [0.04, 0.0235, 0.026], k: 0.03 }, { bone: throat, at: [0, 0.092, 0.066], size: [0.048, 0.028, 0.034], k: 0.02 },
    ];
    both.forEach((s, i) => m.push(
      { bone: head, at: [s * 0.0395, 0.15, 0.062], r: 0.0205, k: 0.012 }, { bone: head, at: [s * 0.053, 0.132, 0.012], size: [0.0155, 0.014, 0.031], turn: [0.25, s * 0.2, 0], k: 0.01 },
      { bone: arm[i], at: [s * 0.055, 0.082, 0.042], to: [s * 0.094, 0.052, 0.04], r: 0.027, r2: 0.0185, k: 0.018 }, { bone: hand[i], at: [s * 0.094, 0.052, 0.04], to: [s * 0.07, 0.014, 0.085], r: 0.0175, r2: 0.0115, k: 0.01 },
      { bone: thigh[i], at: [s * 0.055, 0.052, -0.07], to: [s * 0.106, 0.06, -0.008], r: 0.035, r2: 0.022, k: 0.02 }, { bone: shin[i], at: [s * 0.106, 0.056, -0.008], to: [s * 0.088, 0.022, -0.074], r: 0.0215, r2: 0.0125, k: 0.009 }, { bone: foot[i], at: [s * 0.088, 0.017, -0.074], to: [s * 0.112, 0.009, 0.008], r: 0.0115, r2: 0.0085, k: 0.008 },
      { bone: head, at: [s * 0.0405, 0.1525, 0.0705], r: 0.0165, k: 0.006, cut: true }, { bone: head, at: [s * 0.013, 0.136, 0.106], r: 0.0026, k: 0.004, cut: true }));
    const blotch = (p: Vector3) => smooth(0.15, 0.55, Math.sin(p.x * 74 + 1.3) * Math.sin(p.z * 61 + p.y * 40) + 0.35 * Math.sin(p.x * 170 + p.z * 130));
    const hide = blend("#6e5c3c", ["#3c321f", (p, nn) => blotch(p) * smooth(-0.1, 0.4, nn.y) * 0.85], ["#8a6a3e", (p) => near(p, Math.sign(p.x) * 0.053, 0.134, 0.012, 0.03) * 0.7], ["#a99a74", (p, nn) => smooth(0.25, -0.45, nn.y) * 0.9 + smooth(0.105, 0.085, p.y) * smooth(0.03, 0.08, p.z) * 0.85]);
    const f = rig.flesh(m, 0.0072, "leather", hide, { grain: 3.4 });
    // Warts, big over the shoulders, fine down the legs.
    for (const [i, k] of rig.scatter(f, [0.04, 0.023, 0.0135][q], 4, (p, nn) => (nn.y > -0.05 && p.y > 0.03 && !(p.z > 0.05 && p.y < 0.116) && Math.hypot(Math.abs(p.x) - 0.0405, p.y - 0.153, p.z - 0.07) > 0.021 ? 0.55 + wobble(p.x * 900 + p.z * 500) * 0.6 : 0))) {
      const p = new Vector3().fromArray(f.pos, i * 3), nn = new Vector3().fromArray(f.nor, i * 3), b = f.bone[i][0], r = 0.0044 * k * (q ? 1 : 1.3), at = b.getWorldPosition(new Vector3());
      rig.add("leather", sculpt(ball(1, q === 2 ? 7 : 5), (v) => { v.set(v.x * r, v.y * r, v.z * r).addScaledVector(nn, -nn.dot(v) * 0.45); }), k > 0.95 ? "#7d6440" : "#6a5736", b, { p: [p.x - at.x, p.y - at.y, p.z - at.z], grain: 5, rough: 0.4 });
    }
    eyes.forEach((e, i) => eyeModel(rig, e, 0.0172, { iris: "#96702c", size: 0.9, pupil: "eyeBar", lid: "#6a5638", lidMat: "leather", yaw: both[i] * 0.55, pitch: -0.12 }));
    const digits = (b: typeof root, from: Vec, dirs: readonly (readonly [number, number, number])[], r: number) => { for (const [x, z, l] of dirs) { const d = Math.hypot(x, z); rig.add("leather", taper([[from[0], from[1], from[2]], [from[0] + (x / d) * l * 0.55, from[1] - 0.001, from[2] + (z / d) * l * 0.55], [from[0] + (x / d) * l, from[1] - 0.0035, from[2] + (z / d) * l]], [r, r * 0.68, r * 0.8], n(7), n(6)), "#83704c", b, { grain: 4 }); } };
    hand.forEach((b, i) => { const s = both[i]; digits(b, [s * -0.026, -0.0415, 0.046], [[s * -0.7, 0.75, 0.023], [s * -0.1, 1, 0.027], [s * 0.5, 0.9, 0.027], [s * 1, 0.35, 0.022]], 0.0066); });
    foot.forEach((b, i) => { const s = both[i]; digits(b, [s * 0.023, -0.013, 0.08], [[s * -0.45, 1, 0.026], [s * 0, 1, 0.036], [s * 0.35, 1, 0.04], [s * 0.8, 0.8, 0.032]], 0.0066); });
    // The mouth is a long, unimpressed line under a heavy lip.
    const hug = (a: number, h: number, out: number): Vec => { let best: Vec = [0, h, 0], far = 1e3; const dx = Math.sin(a), dz = Math.cos(a); for (let i = 0; i < f.count; i++) { const x = f.pos[i * 3], y = f.pos[i * 3 + 1], z = f.pos[i * 3 + 2] - 0.045; if (x * dx + z * dz < 0.02 || Math.abs(y - h) > 0.014) continue; const d = Math.abs(x * dz - z * dx) + Math.abs(y - h) * 0.8; if (d < far) { far = d; const r = Math.hypot(x, z) + out; best = [dx * r, h, dz * r + 0.045]; } } return best; };
    const raw = Array.from({ length: 17 }, (_, i) => { const a = (i / 16 - 0.5) * 2.7; return [a, 0.1105 + a * a * 0.0042 - 0.0016 * Math.cos(a * 3)] as const; });
    const at = (out: number, up: number): Vec[] => { const p = raw.map(([a, h]) => hug(a, h + up, out)); return p.map((v, i) => { const l = p[Math.max(0, i - 1)], r = p[Math.min(16, i + 1)]; return [(l[0] + 2 * v[0] + r[0]) / 4 , v[1], (l[2] + 2 * v[2] + r[2]) / 4] as const; }); };
    const own = head.getWorldPosition(new Vector3()), local = (p: Vec[]) => p.map(([x, y, z]) => [x - own.x, y - own.y, z - own.z] as const);
    rig.add("leather", taper(local(at(0.0002, 0)), [0.0008, 0.0022, 0.0024, 0.0022, 0.0008], n(40), 6), "#1c150e", head, { rough: 0.3 });
    rig.add("leather", taper(local(at(-0.0008, 0.0042)), [0.0014, 0.0038, 0.0042, 0.0038, 0.0014], n(40), 7), "#7a6643", head, { grain: 4 });
    // Bow tie in heavy silk, monocle in worn brass.
    for (const s of both) rig.add("cloth", sculpt(ball(1, n(20)), (p) => { const v = (p.x + 1) / 2, h = 0.24 + 0.76 * smooth(0, 0.85, v); p.set(s * (v * 0.041 - 0.001), p.y * 0.0215 * h * (1 + 0.08 * Math.sin(v * 9)), p.z * 0.0085 * (0.5 + 0.5 * Math.sin(v * 3)) + Math.sin(p.y * 7) * 0.0012 * v); }), blend("#5e2622", ["#8a6a3a", (p) => smooth(0.55, 0.75, Math.sin(p.x * 620) * Math.sin(p.y * 620)) * 0.8]), bow, { r: [0.1, s * -0.42, s * 0.05], grain: 1.4 });
    rig.add("cloth", ball(0.0088, n(12), 0.85, 1.15, 0.8), "#4d1f1c", bow, { p: [0, 0, 0.0045], grain: 1.4 });
    rig.add("brass", ring(0.0215, 0.0015, n(34), 6), "#a87b3c", head, { p: [0.0505, 0.033, 0.037], r: [0.02, 0.52, 0], grain: 6 });
    for (let i = 0; i < (q ? 20 : 8); i++) { const v = i / (q ? 19 : 7), a: Vec = [0.07, 0.022, 0.031], c: Vec = [0.05, -0.042, 0.045], y = a[1] + (c[1] - a[1]) * v - Math.sin(v * Math.PI) * 0.012; rig.add("brass", ring(0.0021, 0.0006, 7, 4), "#a87b3c", head, { p: [a[0] + (c[0] - a[0]) * v + Math.sin(v * Math.PI) * 0.018, y, a[2] + (c[2] - a[2]) * v + 0.004], r: [0, i % 2 ? 1.4 : 0, 0.4], grain: 6 }); }
  });
  let air = 0;
  return {
    rig, seat: "ground", stride: 6.5,
    update(dt, t, go, step) {
      const busy = clamp01(go / 1), c = (step / TAU) % 1, fly = clamp01((c - 0.3) / 0.55), up = Math.sin(fly * Math.PI) * busy, crouch = (smooth(0, 0.18, c) * smooth(0.36, 0.26, c) + smooth(0.82, 0.88, c) * smooth(1, 0.92, c)) * busy; air += (up - air) * Math.min(1, dt * 28);
      const b = Math.sin(t * 1.5), look = glance(t, 3.9, 31), shut = blink(t), croak = smooth(0.72, 0.77, (t * 0.19) % 1) * smooth(1, 0.9, (t * 0.19) % 1);
      root.position.y = air * 0.13 - crouch * 0.008; root.rotation.x = fly > 0 && fly < 1 ? Math.cos(fly * Math.PI) * -0.34 * busy : 0;
      body.scale.set(1 + b * 0.014 + crouch * 0.05 + croak * 0.03, 1 + b * 0.01 - crouch * 0.12, 1); body.rotation.x = -0.04 + b * 0.012;
      head.rotation.set(glance(t, 4.7, 8) * 0.06 - croak * 0.05, look * 0.16, 0); const puff = 1 + 0.035 * Math.sin(t * 9) * (1 - busy) + croak * (0.3 + 0.05 * Math.sin(t * 31)); throat.scale.set(puff, 1 + (puff - 1) * 0.8, puff);
      bow.position.z = 0.118 + croak * 0.012; bow.rotation.set(-croak * 0.15, 0, croak * Math.sin(t * 31) * 0.05);
      both.forEach((s, i) => { arm[i].rotation.set(-air * 0.9 + crouch * 0.2, 0, s * -crouch * 0.2); hand[i].rotation.x = -air * 0.5; thigh[i].rotation.set(air * 0.9, s * -air * 0.5, 0); shin[i].rotation.x = air * 1.7; shin[i].rotation.y = s * air * 0.8; foot[i].rotation.x = -air * 1.1; });
      eyes.forEach((e, i) => { setLid(e, 0.16 + shut * 0.84 + croak * 0.35, both[i] * 0.05); e.ball.position.y = 0.0345 - shut * 0.004 - croak * 0.003; e.ball.rotation.set(0, look * 0.16, 0); });
    },
  };
}
