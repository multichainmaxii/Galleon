/** Soot: a lean young black cat with ash on his chest and somewhere better to be. */
import type { Bone } from "three";
import type { Quality } from "../../contracts";
import type { Muscle } from "../flesh";
import { blend, both, near, sheet, type Pet } from "../kin";
import { Rig, blink, eyeBones, eyeModel, glance, setLid } from "../rig";
import { ball, clamp01, coin, mix, ring, smooth, taper, type Vec } from "../shapes";

export function cat(q: Quality): Pet {
  const rig = new Rig("pet-cat", q, { rim: 0.7, damp: 0.05 }), n = (x: number) => rig.n(x);
  const root = rig.bone(null, 0, 0, 0), hips = rig.bone(root, 0, 0.225, -0.13), chest = rig.bone(hips, 0, 0.23, 0.0), neck = rig.bone(chest, 0, 0.255, 0.115), head = rig.bone(neck, 0, 0.33, 0.165);
  const arm = both.map((s) => rig.bone(chest, s * 0.043, 0.2, 0.085)), fore = both.map((s, i) => rig.bone(arm[i], s * 0.045, 0.118, 0.07)), paw = both.map((s, i) => rig.bone(fore[i], s * 0.043, 0.03, 0.088));
  const thigh = both.map((s) => rig.bone(hips, s * 0.045, 0.205, -0.14)), shin = both.map((s, i) => rig.bone(thigh[i], s * 0.056, 0.13, -0.095)), foot = both.map((s, i) => rig.bone(shin[i], s * 0.052, 0.075, -0.172));
  const spots: Vec[] = Array.from({ length: 7 }, (_, i) => [0, 0.248 - Math.sin(i * 0.42) * 0.075, -0.19 - i * 0.046]), tail: Bone[] = [];
  spots.forEach((p, i) => tail.push(rig.bone(tail[i - 1] ?? hips, ...p)));
  const ears = both.map((s) => rig.bone(head, s * 0.037, 0.378, 0.165)), eyes = both.map((s) => eyeBones(rig, head, s * 0.0262, 0.3465, 0.2095)), tag = rig.bone(neck, 0, 0.247, 0.172);
  rig.model(() => {
    const body: Muscle[] = [
      { bone: hips, at: [0, 0.226, -0.125], size: [0.05, 0.058, 0.08] }, { bone: hips, at: [0, 0.222, -0.05], size: [0.045, 0.053, 0.09], k: 0.05 },
      { bone: chest, at: [0, 0.215, 0.04], size: [0.05, 0.066, 0.09], k: 0.05 }, { bone: chest, at: [0, 0.212, 0.095], size: [0.042, 0.052, 0.045], k: 0.04 },
      { bone: neck, at: [0, 0.236, 0.1], to: [0, 0.312, 0.155], r: 0.043, r2: 0.036, k: 0.04 },
    ];
    both.forEach((s, i) => body.push(
      { bone: arm[i], at: [s * 0.036, 0.205, 0.082], to: [s * 0.044, 0.122, 0.068], r: 0.031, r2: 0.02, k: 0.025 }, { bone: fore[i], at: [s * 0.045, 0.12, 0.068], to: [s * 0.043, 0.032, 0.086], r: 0.02, r2: 0.0135, k: 0.012 },
      { bone: paw[i], at: [s * 0.043, 0.016, 0.1], size: [0.0195, 0.015, 0.027], k: 0.014 },
      { bone: thigh[i], at: [s * 0.038, 0.2, -0.135], to: [s * 0.054, 0.135, -0.1], r: 0.047, r2: 0.028, k: 0.03 }, { bone: shin[i], at: [s * 0.055, 0.132, -0.098], to: [s * 0.052, 0.078, -0.168], r: 0.026, r2: 0.0145, k: 0.014 },
      { bone: foot[i], at: [s * 0.052, 0.076, -0.17], to: [s * 0.051, 0.022, -0.148], r: 0.0145, r2: 0.013, k: 0.01 }, { bone: foot[i], at: [s * 0.051, 0.016, -0.128], size: [0.019, 0.0145, 0.03], k: 0.012 }));
    tail.forEach((b, i) => { if (i < 6) body.push({ bone: b, at: spots[i], to: spots[i + 1], r: 0.0165 - i * 0.0006, r2: 0.0159 - i * 0.0006, k: i ? 0.004 : 0.03 }); });
    const soot = "#4a4340", deep = "#2a2624", ash = "#a79d90";
    const coat = blend(soot, [deep, (p, nn) => smooth(0.1, 0.9, nn.y) * 0.7], ["#5c4b40", (p) => smooth(0.12, 0.05, p.y) * 0.5], [ash, (p, nn) => Math.max(near(p, 0, 0.215, 0.145, 0.05) * smooth(0.2, 0.7, nn.z), p.x > 0 && p.z > 0.05 ? smooth(0.028, 0.02, p.y) : 0)]);
    const back = (p: { y: number }, out: { set(x: number, y: number, z: number): unknown }) => { out.set(0, p.y < 0.16 ? -1 : -0.35, p.y < 0.16 ? 0.05 : -1); };
    const f = rig.flesh(body, 0.0118, "fur", coat, { grain: 1.6 }), layers = [0, 2, 6][q];
    rig.fur(f, { layers, fine: 620, comb: back, paint: coat, long: (p) => (p.y < 0.03 ? 0.003 : mix(0.0065, 0.013, clamp01(smooth(0.1, 0.17, p.y) * (0.55 + smooth(-0.17, -0.24, p.z) + near(p, 0, 0.21, 0.12, 0.08))))) });
    // The head is finer work, so it gets a finer mesh.
    const skull: Muscle[] = [
      { bone: neck, at: [0, 0.3, 0.145], size: [0.034, 0.034, 0.034] }, { bone: head, at: [0, 0.342, 0.172], size: [0.049, 0.043, 0.05], k: 0.02 }, { bone: head, at: [0, 0.336, 0.205], to: [0, 0.329, 0.226], r: 0.026, r2: 0.017, k: 0.02 },
      { bone: head, at: [0, 0.352, 0.21], to: [0, 0.3385, 0.2385], r: 0.0125, r2: 0.0075, k: 0.012 }, { bone: head, at: [0, 0.3135, 0.2235], r: 0.0095, k: 0.009 },
    ];
    for (const s of both) skull.push({ bone: head, at: [s * 0.03, 0.327, 0.185], size: [0.022, 0.023, 0.026], k: 0.018 }, { bone: head, at: [s * 0.0095, 0.3245, 0.236], size: [0.0115, 0.0092, 0.0095], k: 0.005 }, { bone: head, at: [s * 0.026, 0.363, 0.206], size: [0.0175, 0.0085, 0.0135], k: 0.012 }, { bone: head, at: [s * 0.0285, 0.3475, 0.2175], r: 0.0135, k: 0.008, cut: true });
    const face = blend(soot, [deep, (p, nn) => smooth(0, 0.8, nn.y) * 0.6 + near(p, Math.sign(p.x) * 0.028, 0.347, 0.222, 0.022) * 0.9], [ash, (p) => near(p, 0, 0.314, 0.232, 0.013) * 0.55]);
    const h = rig.flesh(skull, 0.0074, "fur", face, { grain: 2.4 });
    rig.fur(h, { layers: [0, 3, 6][q], fine: 760, comb: (p, out) => { out.set(p.x * 6, p.y - 0.335, -1); }, paint: face, long: (p) => (near(p, Math.sign(p.x) * 0.0285, 0.3475, 0.221, 0.017) > 0 ? 0 : mix(0.0022, 0.0125, smooth(0.232, 0.17, p.z) * (0.5 + 0.5 * smooth(0.02, 0.045, Math.abs(p.x))))) });
    rig.add("skin", ball(0.0068, n(11), 1.15, 0.75, 0.7), "#6a4a44", head, { p: [0, 0.0045, 0.0785], grain: 6, rough: 0.28 });
    rig.add("skin", taper([[0, 0.0015, 0.0805], [0, -0.0075, 0.0795]], [0.0011, 0.0009], 3, 4), "#1c1413", head, { p: [0, 0, 0] });
    for (const s of both) {
      rig.add("skin", taper([[0, -0.0085, 0.0795], [s * 0.008, -0.0135, 0.0755], [s * 0.017, -0.0105, 0.065]], [0.0011, 0.0012, 0.0006], 7, 4), "#1c1413", head);
      for (let k = 0; k < (q ? 6 : 3); k++) { const a = (k % 3) - 1, r = k > 2 ? 0.8 : 1; rig.add("plain", taper([[s * 0.012, -0.004 + a * 0.003, 0.074], [s * 0.042 * r, -0.002 + a * 0.011, 0.073], [s * 0.074 * r, -0.013 + a * 0.02, 0.052]], [0.00055, 0.00042, 0.0001], 6, 3), "#cfc5b6", head, { rough: 0.4 }); }
    }
    eyes.forEach((e, i) => eyeModel(rig, e, 0.0142, { iris: "#8c7a36", size: 0.93, pupil: "eyeSlit", lid: "#2b2523", lidMat: "fur", yaw: both[i] * 0.2 }));
    ears.forEach((b, i) => {
      const s = both[i], shell = (k: number, w: number, tall: number, deepness: number) => sheet(6, n(7), (u, v) => { const wv = w * Math.pow(1 - v, 0.62) * (1 + 0.35 * Math.sin(v * Math.PI)), a = u * 1.25; return [s * (Math.sin(a) * wv + v * v * 0.009), v * tall - 0.006 + (1 - Math.abs(u)) * 0.0, (Math.cos(a) - 0.6) * -wv * deepness + k - v * 0.008]; });
      rig.add("fur", shell(0, 0.0185, 0.054, 1), blend(deep, ["#5a4c45", (p) => smooth(0.03, 0.05, p.y)]), b, { r: [-0.05, s * 0.38, -s * 0.22], grain: 3 });
      rig.add("fur", shell(0.0022, 0.0155, 0.044, 1), blend("#8a6158", ["#3b302d", (p) => smooth(0.018, 0.042, p.y)]), b, { r: [-0.05, s * 0.38, -s * 0.22], grain: 3 });
      if (q) for (let k = 0; k < 5; k++) rig.add("fur", taper([[s * 0.006, 0, 0.004], [s * (0.0 - k * 0.0028), 0.012 + k * 0.003, 0.011], [s * (-0.002 - k * 0.004), 0.022 + k * 0.004, 0.009]], [0.0011, 0.0009, 0.0002], 4, 3), "#a79d90", b, { grain: 3 });
    });
    for (const [i, s] of both.entries()) for (let k = -1.5; k <= 1.5; k++) { rig.add("fur", ball(0.0068, n(8), 0.9, 0.95, 1.25), i ? ash : "#3d3634", paw[i], { p: [k * 0.0088, -0.0165, 0.036 - Math.abs(k) * 0.003], grain: 3 }); rig.add("fur", ball(0.0066, n(8), 0.9, 0.95, 1.25), "#3d3634", foot[i], { p: [-s * 0.001 + k * 0.0086, -0.0615, 0.069 - Math.abs(k) * 0.003], grain: 3 }); }
    // A saddler's collar with a worn brass coin that is definitely his.
    rig.add("leather", ring(0.0455, 0.0052, n(30), 6), "#5a2f26", neck, { p: [0, 0.018, 0.024], r: [Math.PI / 2 - 0.62, 0, 0], s: [1, 1, 1.5], grain: 3 });
    rig.add("brass", ring(0.0075, 0.0016, n(12), 5), "#a87b3c", neck, { p: [0, -0.004, 0.0625] });
    rig.add("brass", coin(0.0155, 0.0036, n(20)), "#a87b3c", tag, { p: [0, -0.018, 0.0], r: [Math.PI / 2, 0, 0], kind: "coin", ex: (p, nn) => [p.x / 0.0155, -p.z / 0.0155, nn.y, 0.3] });
  });
  let sit = 1;
  return {
    rig, seat: "ground", stride: 11,
    update(dt, t, go, step) {
      const busy = clamp01(go / 0.8); sit += ((busy > 0.05 ? 0 : 1) - sit) * Math.min(1, dt * 5);
      const e = smooth(0, 1, sit), b = Math.sin(t * 1.9), look = glance(t, 3.4, 21), shut = blink(t);
      hips.position.set(0, 0.225 - e * 0.125 + Math.abs(Math.sin(step)) * 0.006 * busy, -0.13 + e * 0.045); hips.rotation.set(-e * 0.6, 0, Math.sin(step) * 0.03 * busy);
      chest.rotation.set(-e * 0.1, Math.sin(step) * 0.05 * busy, 0); chest.scale.set(1 + b * 0.012, 1 + b * 0.008, 1);
      head.scale.setScalar(1.16); neck.scale.y = 0.86; neck.rotation.set(e * 0.3 + busy * 0.12, look * 0.25, 0); head.rotation.set(e * 0.4 - busy * 0.1 + b * 0.012 + glance(t, 4.3, 8) * 0.08, look * 0.55 * (1 - busy * 0.6), glance(t, 5.1, 5) * 0.14);
      for (let i = 0; i < 2; i++) {
        const a = step + i * Math.PI, sw = Math.sin(a) * 0.5 * busy, up = Math.max(0, Math.cos(a)) * busy;
        arm[i].rotation.set(e * 0.7 + sw + up * 0.1, 0, 0); fore[i].rotation.x = e * 0.02 - up * 0.7; paw[i].rotation.x = up * 0.75 - sw * 0.5; arm[i].position.y = -0.03 - e * 0.012;
        const c = a + Math.PI * 0.55, hs = Math.sin(c) * 0.48 * busy, hu = Math.max(0, Math.cos(c)) * busy;
        thigh[i].rotation.set(-e * 0.6 + hs - hu * 0.2, both[i] * e * 0.3, 0); shin[i].rotation.x = e * 1.42 + hu * 0.5; foot[i].rotation.x = -e * 0.55 - hu * 0.45;
        const tw = smooth(0.94, 0.96, (t * 0.23 + i * 0.37) % 1) * smooth(1, 0.98, (t * 0.23 + i * 0.37) % 1);
        ears[i].rotation.set(tw * 0.15, both[i] * (0.1 + look * both[i] * 0.2 + tw * 0.5), -both[i] * tw * 0.2);
        setLid(eyes[i], 0.38 + shut * 0.62, both[i] * -0.16); eyes[i].ball.rotation.set(0, look * 0.2, 0);
      }
      tail.forEach((s, i) => { s.rotation.set(e * (i ? -0.02 : 0.5) + (1 - e) * (i ? -0.16 : 0.3) + Math.sin(t * 1.2 - i * 0.5) * 0.03, e * (i ? 0.5 : 0.35) + Math.sin(t * 1.5 - i * 0.7) * (0.04 + i * 0.03) * (i > 3 ? 1.6 : 1), 0); });
      tag.rotation.z = Math.sin(t * 2.2) * 0.05 + Math.sin(step * 2) * 0.3 * busy; tag.rotation.x = -neck.rotation.x + e * 0.5;
    },
  };
}
