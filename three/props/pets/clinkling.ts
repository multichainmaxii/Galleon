/** Clinkling: a small burrowing creature that armours itself in lost change, laid like roof tiles. */
import { Vector3, type Bone } from "three";
import type { Quality } from "../../contracts";
import type { Muscle } from "../flesh";
import { TAU, blend, both, near, type Pet } from "../kin";
import { EMBER, GLINT, Motes, Rig, TUCK, blink, eyeBones, eyeModel, glance, place, setLid, wobble } from "../rig";
import { ball, clamp01, smooth, taper, turned, type Vec } from "../shapes";
import { Object3D, Quaternion } from "three";

const up = new Vector3(0, 1, 0), probe = new Object3D(), spin = new Quaternion();
/** Euler angles that lay a +Y-facing coin on a surface, tipped towards `lie`. */
function facing(n: Vector3, turn: number): Vec { probe.quaternion.setFromUnitVectors(up, n).multiply(spin.setFromAxisAngle(up, turn)); return [probe.rotation.x, probe.rotation.y, probe.rotation.z]; }

export function clinkling(q: Quality): Pet {
  const rig = new Rig("pet-clinkling", q, { rim: 0.7, damp: 0.12 }, true), n = (x: number) => rig.n(x);
  const root = rig.bone(null, 0, 0, 0), roll = rig.bone(root, TUCK.x, TUCK.y, TUCK.z), body = rig.bone(roll, 0, 0.06, -0.01), chest = rig.bone(body, 0, 0.125, 0.005), head = rig.bone(chest, 0, 0.19, 0.03), nose = rig.bone(head, 0, 0.185, 0.095);
  const ears = both.map((s) => rig.bone(head, s * 0.032, 0.212, 0.032)), eyes = both.map((s) => eyeBones(rig, head, s * 0.0235, 0.2005, 0.069)), arms = both.map((s) => rig.bone(chest, s * 0.042, 0.14, 0.034));
  const spots: Vec[] = [[0, 0.045, -0.05], [0.004, 0.03, -0.095], [0.016, 0.02, -0.135], [0.04, 0.0165, -0.168], [0.068, 0.0155, -0.19]], tail: Bone[] = []; spots.forEach((p, i) => { if (i < 4) tail.push(rig.bone(tail[i - 1] ?? body, ...p)); });
  rig.model(() => {
    const m: Muscle[] = [
      { bone: body, at: [0, 0.066, -0.012], size: [0.056, 0.058, 0.054] }, { bone: chest, at: [0, 0.122, -0.002], size: [0.044, 0.05, 0.043], turn: [0.25, 0, 0], k: 0.04 }, { bone: head, at: [0, 0.194, 0.034], size: [0.034, 0.031, 0.036], k: 0.03 },
      { bone: head, at: [0, 0.189, 0.056], to: [0, 0.184, 0.092], r: 0.0215, r2: 0.0125, k: 0.02 }, { bone: nose, at: [0, 0.184, 0.092], to: [0, 0.1865, 0.116], r: 0.0122, r2: 0.0078, k: 0.008 },
    ];
    tail.forEach((b, i) => m.push({ bone: b, at: spots[i], to: spots[i + 1], r: [0.036, 0.026, 0.0185, 0.0125][i], r2: [0.026, 0.0185, 0.0125, 0.006][i], k: i ? 0.004 : 0.03 }));
    both.forEach((s, i) => m.push({ bone: head, at: [s * 0.0245, 0.2015, 0.0735], r: 0.0095, k: 0.005, cut: true }, { bone: arms[i], at: [s * 0.036, 0.142, 0.026], to: [s * 0.043, 0.118, 0.055], r: 0.0155, r2: 0.0115, k: 0.012 }, { bone: arms[i], at: [s * 0.043, 0.118, 0.055], to: [s * 0.018, 0.122, 0.079], r: 0.011, r2: 0.0082, k: 0.004 },
      { bone: body, at: [s * 0.036, 0.034, 0.018], size: [0.024, 0.029, 0.033], k: 0.018 }, { bone: body, at: [s * 0.04, 0.011, 0.045], size: [0.0155, 0.0115, 0.031], turn: [0, s * 0.3, 0], k: 0.012 }));
    const hide = blend("#6e543c", ["#a58b68", (p, nn) => smooth(0.15, 0.8, nn.z) * (p.y < 0.17 ? 0.8 : 0.35)], ["#4c3628", (p) => near(p, Math.sign(p.x) * 0.024, 0.202, 0.075, 0.017) * 0.7], ["#8a6052", (p) => smooth(0.104, 0.115, p.z) * 0.9]);
    const f = rig.flesh(m, 0.0072, "fur", hide, { grain: 2.4 });
    const bare = (p: Vector3, nn: Vector3) => p.y > 0.02 && ((nn.z > 0.35 && p.y < 0.178) || (p.y >= 0.178 && p.z > 0.052) || Math.abs(p.x) > 0.03 && p.z > 0.03 && p.y < 0.15);
    rig.fur(f, { layers: [0, 1, 4][q], fine: 760, comb: (p, o) => o.set(p.x * 3, p.y > 0.17 ? 0.1 : -1, p.y > 0.17 ? -1 : 0), paint: hide, long: (p, nn) => (bare(p, nn) && Math.hypot(Math.abs(p.x) - 0.0245, p.y - 0.2015, p.z - 0.075) > 0.0125 ? (p.z > 0.1 ? 0.0012 : p.y > 0.17 ? 0.0034 : 0.0062) : 0) });
    // Coins from the brow to the tail. Each knows a second place on the closed ball.
    const seg = [7, 9, 16][q], roots = rig.scatter(f, [0.026, 0.021, 0.0165][q], 11, (p, nn) => (bare(p, nn) || p.y < 0.012 || (p.z > 0.02 && p.y < 0.165) || nn.y < -0.75 ? 0 : p.z < -0.12 ? 0.62 : p.z < -0.07 || p.y > 0.18 ? 0.8 : 1));
    const flow = new Vector3(), nn = new Vector3(), p = new Vector3(), ball2 = new Vector3(), golds = ["#c2985a", "#ab8449", "#cba76a", "#94774a"];
    roots.forEach(([i, k], j) => {
      p.fromArray(f.pos, i * 3); nn.fromArray(f.nor, i * 3); const b = f.bone[i][0], at = b.getWorldPosition(ball2.clone()), r = 0.0162 * k * [1.45, 1.22, 1][q] * (0.92 + wobble(j) * 0.2);
      if (p.z < -0.05) flow.set(p.x > 0.02 ? 0.6 : 0, 0, -1); else flow.set(0, p.y > 0.2 ? 0.2 : -1, p.y > 0.2 ? -1 : -0.25); flow.addScaledVector(nn, -flow.dot(nn)).normalize();
      const face = nn.clone().addScaledVector(flow, -0.38).normalize(), y = 1 - (2 * (j + 0.5)) / roots.length, h = Math.sqrt(1 - y * y), a = j * 2.39996; ball2.set(Math.cos(a) * h, y, Math.sin(a) * h);
      const R = 0.083, bulge = R * Math.sqrt((4 * 1.7) / roots.length) / r, tip = ball2.clone().add(new Vector3(0, -0.28 * h, 0)).normalize(), side = wobble(j + 5) * TAU, th = 0.0021;
      rig.add("brass", turned([[r * 0.8, -th], [r, -th * 0.6], [r, th * 0.55], [r * 0.95, th], [0, th * 0.8]], seg), golds[Math.floor(wobble(j * 3) * 4)], b, {
        p: [p.x + flow.x * r * 0.35 + nn.x * 0.0028 - at.x, p.y + flow.y * r * 0.35 + nn.y * 0.0028 - at.y, p.z + flow.z * r * 0.35 + nn.z * 0.0028 - at.z], r: facing(face, side), grain: 8, kind: "coin", ex: (v, m2) => [v.x / r, v.z / r, m2.y, wobble(j)],
        to: place([TUCK.x + ball2.x * R, TUCK.y + ball2.y * R, TUCK.z + ball2.z * R], facing(tip, side), bulge) });
    });
    eyes.forEach((e, i) => eyeModel(rig, e, 0.0098, { iris: "#2c1a10", size: 0.97, lid: "#5a4433", lidMat: "fur", yaw: both[i] * 0.5 }));
    rig.add("skin", ball(0.0068, n(11), 1.1, 0.85, 0.7), "#7a5048", nose, { p: [0, 0.0035, 0.0275], grain: 6, rough: 0.25 });
    for (const s of both) for (let k = 0; k < (q ? 4 : 2); k++) rig.add("plain", taper([[s * 0.007, 0.001, 0.017], [s * 0.024, 0.005 - k * 0.004, 0.018], [s * 0.038, 0.002 - k * 0.007, 0.006]], [0.00045, 0.0003, 0.0001], 4, 3), "#b8a88f", nose, { rough: 0.4 });
    ears.forEach((b, i) => { const s = both[i]; rig.add("skin", ball(0.0135, n(12), 0.95, 1.1, 0.28), "#7d594a", b, { p: [s * 0.004, 0.004, 0], r: [-0.2, s * 0.55, s * -0.35], grain: 5 }); });
    // Digging claws, worn at the tips, folded as if about to be paid.
    arms.forEach((b, i) => { const s = both[i]; for (let k = -1; k <= 1; k++) rig.add("glaze", taper([[s * -0.026, -0.018 + k * 0.0045, 0.049], [s * -0.034, -0.018 + k * 0.0055, 0.057], [s * -0.038, -0.025 + k * 0.006, 0.062]], [0.0034, 0.0027, 0.0006], 6, 6), "#a58f6d", b, { grain: 6, rough: 0.4 }); });
    for (const s of both) for (let k = -1; k <= 1; k++) rig.add("glaze", taper([[s * (0.049 + k * 0.007), -0.05, 0.078], [s * (0.052 + k * 0.008), -0.05, 0.09], [s * (0.053 + k * 0.009), -0.0575, 0.097]], [0.0038, 0.003, 0.0006], 5, 6), "#a58f6d", body, { grain: 6, rough: 0.4 });
  });
  const motes = new Motes(3);
  return {
    rig, motes, seat: "shoulder", stride: 8,
    update(_dt, t, go, step) {
      const c = (t + 5) % 17, shut2 = smooth(12.2, 12.65, c) * smooth(16.2, 15.7, c), busy = clamp01(go / 1.5), free = 1 - shut2, b = Math.sin(t * 2.3), look = glance(t, 2.3, 51), shut = blink(t);
      rig.curl = shut2; const drop = (TUCK.y - 0.095) * shut2;
      roll.position.y = TUCK.y - drop + Math.abs(Math.sin(step)) * 0.006 * busy; roll.rotation.set(Math.sin((c - 12.6) * 5) * 0.22 * shut2 * Math.exp(-Math.max(0, c - 12.6) * 0.9), 0, Math.sin(t * 27) * 0.02 * shut2 * smooth(0.9, 1, Math.sin(t * 2.2)));
      body.scale.set(1 + b * 0.012 * free, 1, 1 + b * 0.014 * free); chest.rotation.set((b * 0.015 + glance(t, 5.1, 2) * 0.07 + busy * 0.12) * free, look * 0.16 * free, 0);
      const sniff = smooth(0.5, 0.56, (t * 0.31) % 1) * smooth(0.95, 0.86, (t * 0.31) % 1); head.rotation.set((-0.02 - sniff * 0.18 + b * 0.015) * free, look * 0.5 * free, glance(t, 3.7, 14) * 0.16 * free);
      nose.rotation.set(Math.sin(t * 21) * 0.09 * sniff * free, Math.sin(t * 13) * 0.11 * sniff * free, 0); ears.forEach((e, i) => { e.rotation.set(0, Math.sin(t * 24 + i) * 0.1 * sniff * free, both[i] * -0.06 * (1 + look * both[i]) * free); });
      arms.forEach((a, i) => { a.rotation.x = (Math.sin(t * 6 + i * 1.7) * 0.1 * (0.25 + sniff) + Math.sin(step + i * Math.PI) * 0.3 * busy) * free; });
      tail.forEach((s, i) => { s.rotation.y = Math.sin(t * 1.3 - i * 0.7) * (0.06 + i * 0.05) * free; });
      eyes.forEach((e, i) => { setLid(e, (0.1 + shut * 0.9) * free, both[i] * 0.05 * free); e.ball.rotation.y = look * 0.1 * free; e.lid.rotation.x *= free; e.low.rotation.x *= free; });
      const g = (t * 0.45) % 1, k = Math.floor(t * 0.45); motes.set(0, GLINT, (wobble(k) - 0.5) * 0.09, 0.07 + wobble(k + 3) * 0.09, -0.02 + wobble(k + 6) * 0.05, 0.016, "#ffdc9a", smooth(0.4, 0.5, g) * smooth(0.65, 0.52, g) * 0.8); motes.set(1, EMBER, 0, -9, 0, 0, "#000000", 0); motes.set(2, EMBER, 0, -9, 0, 0, "#000000", 0);
    },
  };
}
