/** Cinderpip: a hatchling dragon, all scale and appetite, warm as a teapot. */
import { Color, Vector3, type Bone } from "three";
import type { Quality } from "../../contracts";
import type { Muscle } from "../flesh";
import { blend, both, near, sheet, sheetUV, type Pet } from "../kin";
import { EMBER, FLAME, GLOW, Motes, Rig, SMOKE, blink, eyeBones, eyeModel, glance, setLid, wobble } from "../rig";
import { clamp01, mix, smooth, taper, type Vec } from "../shapes";

export function dragon(q: Quality): Pet {
  const rig = new Rig("pet-dragon", q, { rim: 0.45, damp: 0.08 }), n = (x: number) => rig.n(x);
  const root = rig.bone(null, 0, 0, 0), hips = rig.bone(root, 0, 0.13, -0.085), chest = rig.bone(hips, 0, 0.15, 0.03), neck = rig.bone(chest, 0, 0.18, 0.085), nape = rig.bone(neck, 0, 0.24, 0.115), head = rig.bone(nape, 0, 0.292, 0.118), jaw = rig.bone(head, 0, 0.281, 0.128);
  const arm = both.map((s) => rig.bone(chest, s * 0.05, 0.145, 0.055)), fore = both.map((s, i) => rig.bone(arm[i], s * 0.068, 0.085, 0.045)), thigh = both.map((s) => rig.bone(hips, s * 0.05, 0.125, -0.09)), shin = both.map((s, i) => rig.bone(thigh[i], s * 0.076, 0.075, -0.045)), foot = both.map((s, i) => rig.bone(shin[i], s * 0.074, 0.032, -0.1));
  const eyes = both.map((s) => eyeBones(rig, head, s * 0.0196, 0.3080, 0.1445)), wing = both.map((s) => rig.bone(chest, s * 0.036, 0.195, 0.01)), elbow = both.map((s, i) => rig.bone(wing[i], s * 0.095, 0.255, -0.05)), wrist = both.map((s, i) => rig.bone(elbow[i], s * 0.125, 0.315, 0.012));
  const spots: Vec[] = Array.from({ length: 8 }, (_, i) => [0, 0.125 - 0.098 * Math.sin(Math.min(1, i / 4.6) * 1.57) + (i > 5 ? (i - 5) * 0.012 : 0), -0.14 - i * 0.046]), tail: Bone[] = []; spots.forEach((p, i) => { if (i < 7) tail.push(rig.bone(tail[i - 1] ?? hips, ...p)); });
  rig.model(() => {
    const m: Muscle[] = [
      { bone: hips, at: [0, 0.13, -0.085], size: [0.052, 0.053, 0.066] }, { bone: hips, at: [0, 0.127, -0.02], size: [0.052, 0.055, 0.065], k: 0.05 }, { bone: chest, at: [0, 0.145, 0.045], size: [0.053, 0.06, 0.055], turn: [-0.4, 0, 0], k: 0.05 },
      { bone: neck, at: [0, 0.172, 0.075], to: [0, 0.238, 0.112], r: 0.038, r2: 0.0255, k: 0.03 }, { bone: nape, at: [0, 0.238, 0.112], to: [0, 0.29, 0.116], r: 0.0255, r2: 0.025, k: 0.006 },
    ];
    both.forEach((s, i) => m.push(
      { bone: arm[i], at: [s * 0.044, 0.148, 0.052], to: [s * 0.068, 0.087, 0.044], r: 0.0265, r2: 0.0165, k: 0.02 }, { bone: fore[i], at: [s * 0.068, 0.087, 0.044], to: [s * 0.062, 0.022, 0.066], r: 0.0165, r2: 0.0112, k: 0.008 }, { bone: fore[i], at: [s * 0.062, 0.013, 0.075], size: [0.0155, 0.0105, 0.0185], k: 0.01 },
      { bone: thigh[i], at: [s * 0.045, 0.125, -0.09], to: [s * 0.075, 0.078, -0.048], r: 0.041, r2: 0.0235, k: 0.022 }, { bone: shin[i], at: [s * 0.075, 0.076, -0.048], to: [s * 0.073, 0.033, -0.098], r: 0.022, r2: 0.0125, k: 0.009 }, { bone: foot[i], at: [s * 0.073, 0.032, -0.098], to: [s * 0.073, 0.013, -0.062], r: 0.0125, r2: 0.0115, k: 0.008 }, { bone: foot[i], at: [s * 0.074, 0.0115, -0.05], size: [0.0165, 0.0105, 0.021], k: 0.01 }));
    tail.forEach((b, i) => m.push({ bone: b, at: spots[i], to: spots[i + 1], r: mix(0.041, 0.0075, Math.pow(i / 7, 0.75)), r2: mix(0.041, 0.0075, Math.pow((i + 1) / 7, 0.75)), k: i ? 0.004 : 0.04 }));
    const back = "#443a33", side = "#68574a", pale = "#a5946f", soot = "#241f1d";
    const hide = blend(side, [back, (_p, nn) => smooth(0.0, 0.7, nn.y)], [soot, (p, nn) => smooth(0.4, 0.95, Math.sin(p.z * 74) * 0.5 + 0.5) * smooth(0, 0.5, nn.y) * 0.75 + smooth(0.05, 0.015, p.y) * 0.6 + smooth(-0.28, -0.42, p.z) * 0.6]);
    const under = (p: Vector3, nn: Vector3) => (p.z > 0.02 ? smooth(0.25, 0.6, nn.z * 0.8 - nn.y * 0.55) * smooth(0.034, 0.024, Math.abs(p.x)) : smooth(-0.35, -0.75, nn.y));
    const f = rig.flesh(m, 0.0084, "leather", blend(soot, [pale, under]), { grain: 3 });
    rig.coat(f, { kind: "scale", mat: "leather", gap: 0.0088, long: 0.0175, wide: 0.0185, lift: -0.0006, dome: 0.0018, seed: 2, paint: hide, where: (p, nn) => (under(p, nn) > 0.45 ? 0 : p.y < 0.03 && p.z > -0.12 ? 0.52 : p.z < -0.28 ? 0.62 : Math.abs(p.x) > 0.055 && p.y < 0.1 ? 0.68 : p.y > 0.22 ? 0.74 : 1), flow: (p, o) => { if (p.z < -0.1 && Math.abs(p.x) < 0.04) o.set(0, 0, -1); else if (p.y > 0.17) o.set(0, -0.8, -0.6); else o.set(0, Math.abs(p.x) > 0.05 ? -1 : -0.35, Math.abs(p.x) > 0.05 ? -0.15 : -1); } });
    // Belly plates, wide as roof lead, from the throat to the hips.
    for (let k = 0; k < 15; k++) { const v = k / 14, z = mix(0.143, 0.02, smooth(0, 0.75, v)) + (v > 0.75 ? -(v - 0.75) * 0.32 : 0); const y = mix(0.262, 0.077, Math.pow(v, 0.85)), w = mix(0.0155, 0.031, smooth(0, 0.55, v)), b = v < 0.22 ? nape : v < 0.45 ? neck : v < 0.85 ? chest : hips, at = b.getWorldPosition(new Vector3());
      let best = z; for (let i = 0; i < f.count; i++) if (Math.abs(f.pos[i * 3]) < 0.008 && Math.abs(f.pos[i * 3 + 1] - y) < 0.006 && f.nor[i * 3 + 2] > 0.1) best = Math.max(best === z ? -1 : best, f.pos[i * 3 + 2]); const uv = sheetUV(6, 3);
      rig.add("leather", sheet(6, 3, (u, t) => [u * w * (1 - 0.12 * t), -t * 0.0185, 0.0026 + t * 0.0016 - u * u * w * 0.8]), blend(pale, ["#7a5e3e", (p) => smooth(0.45, 1, Math.abs(p.x) / w)]), b, { p: [0, y - at.y, best - at.z], r: [mix(-0.35, 0.55, v), 0, 0], kind: "scale", ex: () => { const [u, t] = uv(); return [u * 0.68, 0.3 + t * 0.62, 0, wobble(k)]; } }); }
    // The head, finer: brow ridges, cheek, a blunt baby snout.
    const skull: Muscle[] = [
      { bone: nape, at: [0, 0.274, 0.116], size: [0.024, 0.026, 0.024] }, { bone: head, at: [0, 0.303, 0.121], size: [0.0315, 0.0275, 0.034], k: 0.02 }, { bone: head, at: [0, 0.3, 0.145], to: [0, 0.2955, 0.193], r: 0.0215, r2: 0.0128, k: 0.018 }, { bone: head, at: [0, 0.2905, 0.18], size: [0.0168, 0.0085, 0.022], k: 0.01 }, { bone: head, at: [0, 0.3035, 0.198], size: [0.0105, 0.006, 0.0065], k: 0.012 },
    ];
    for (const s of both) skull.push({ bone: head, at: [s * 0.0215, 0.327, 0.128], to: [s * 0.0225, 0.322, 0.16], r: 0.0066, r2: 0.0046, k: 0.01 }, { bone: head, at: [s * 0.026, 0.292, 0.127], size: [0.0125, 0.0135, 0.02], k: 0.012 }, { bone: head, at: [s * 0.0285, 0.3085, 0.1505], r: 0.0115, k: 0.006, cut: true }, { bone: head, at: [s * 0.0072, 0.3065, 0.2055], r: 0.0034, k: 0.003, cut: true });
    const face = blend("#5d4d42", [soot, (p) => near(p, Math.sign(p.x) * 0.029, 0.309, 0.153, 0.02) * 0.8 + smooth(0.318, 0.33, p.y) * 0.4], [pale, (p) => smooth(0.293, 0.284, p.y) * smooth(0.13, 0.15, p.z) * 0.7], ["#2a1613", (p, nn) => (p.z > 0.14 && p.y < 0.288 ? smooth(-0.5, -0.9, nn.y) : 0)]);
    const h = rig.flesh(skull, 0.0062, "leather", face, { grain: 7 });
    rig.coat(h, { kind: "scale", mat: "leather", gap: 0.0052, long: 0.0105, wide: 0.0102, lift: 0.0004, dome: 0.001, seed: 6, paint: face, where: (p) => (p.z < 0.105 && p.y < 0.285 ? 0 : p.y < 0.289 && p.z > 0.135 ? 0 : Math.hypot(Math.abs(p.x) - 0.029, p.y - 0.3085, p.z - 0.152) < 0.0135 || p.z > 0.204 ? 0 : p.z > 0.165 ? 0.72 : 1), flow: (p, o) => o.set(p.x * 4, p.y > 0.31 ? 0.1 : -0.25, -1) });
    const chin = rig.flesh([{ bone: jaw, at: [0, 0.279, 0.128], size: [0.0215, 0.0085, 0.02] }, { bone: jaw, at: [0, 0.278, 0.14], to: [0, 0.2795, 0.19], r: 0.0138, r2: 0.0092, k: 0.012 }, { bone: jaw, at: [0, 0.2935, 0.17], size: [0.0125, 0.0105, 0.035], k: 0.006, cut: true }], 0.0062, "leather", blend(pale, ["#7a4a34", (p) => smooth(0.274, 0.282, p.y)], ["#4a1f1c", (p, nn) => smooth(0.5, 0.9, nn.y) * 0.9]), { grain: 7 }); void chin;
    rig.add("skin", taper([[0, 0.001, 0.014], [0, 0.004, 0.034], [0, 0.003, 0.054]], [0.0062, 0.0075, 0.0036], n(9), n(9), 0.5), "#7a3a36", jaw, { rough: 0.2 });
    for (const s of both) for (let k = 0; k < 5; k++) { rig.add("glaze", taper([[s * (0.0152 - k * 0.0012), -0.0015, 0.047 + k * 0.0075 - 0.01], [s * (0.0154 - k * 0.0012), -0.0078 + k * 0.0004, 0.0475 + k * 0.0075 - 0.01]], [0.0016, 0.0002], 3, 5), "#d2c39c", head, { p: [0, -0.0065, 0.01], rough: 0.25 }); if (k < 4) rig.add("glaze", taper([[s * (0.0115 - k * 0.0011), 0.004, 0.028 + k * 0.009], [s * (0.0115 - k * 0.0011), 0.0092, 0.0285 + k * 0.009]], [0.0014, 0.0002], 3, 5), "#d2c39c", jaw, { rough: 0.25 }); }
    eyes.forEach((e, i) => eyeModel(rig, e, 0.0122, { iris: "#937a3a", size: 0.93, pupil: "eyeSlit", lid: "#3a302a", lidMat: "leather", yaw: both[i] * 0.62 }));
    // Horn: two that have come in, a row of cheek spines, and the ridge.
    for (const s of both) {
      rig.add("bark", taper([[s * 0.016, 0.028, 0.0], [s * 0.021, 0.042, -0.017], [s * 0.0235, 0.047, -0.038], [s * 0.021, 0.056, -0.056]], [0.0078, 0.006, 0.0038, 0.0005], n(16), n(9)), blend("#3a2f28", ["#a08a66", (p) => smooth(-0.02, -0.05, p.z)]), head, { grain: 11, rough: 0.42 });
      for (let k = 0; k < 4; k++) rig.add("bark", taper([[s * 0.029, 0.006 - k * 0.0075, 0.006 - k * 0.004], [s * (0.039 - k * 0.001), 0.007 - k * 0.0085, -0.009 - k * 0.004], [s * (0.043 - k * 0.002), 0.011 - k * 0.009, -0.021 - k * 0.003 + k * 0.002]], [0.0036, 0.0025, 0.0003], 6, 6), "#5a4836", head, { grain: 11, rough: 0.45 });
    }
    const ridge = (b: Bone, p: Vec, tall: number, tip: number) => { const at = b.getWorldPosition(new Vector3()); rig.add("leather", taper([[0, -0.004, 0.002], [0, tall * 0.55, -tall * 0.28], [0, tall, -tall * 0.85]], [tall * 0.42, tall * 0.26, 0.0003], n(6), n(7), 0.36), blend("#3a221c", ["#8a6a48", (v) => smooth(tall * 0.4, tall, v.y)]), b, { p: [p[0] - at.x, p[1] - at.y, p[2] - at.z], r: [tip, 0, 0], grain: 8, rough: 0.5 }); };
    ([[head, 0.329, 0.112, 0.011, -0.2], [nape, 0.302, 0.094, 0.013, -1.1], [nape, 0.268, 0.09, 0.014, -1.25], [neck, 0.236, 0.082, 0.0155, -1.0], [neck, 0.212, 0.058, 0.017, -0.75], [chest, 0.203, 0.03, 0.0175, -0.35], [chest, 0.194, 0.0, 0.0175, -0.15], [hips, 0.185, -0.032, 0.017, 0], [hips, 0.183, -0.066, 0.0165, 0], [hips, 0.176, -0.1, 0.016, -0.2]] as const).forEach(([b, y, z, t, r]) => ridge(b, [0, y - 0.003, z], t, r));
    tail.forEach((b, i) => { const r = mix(0.041, 0.0075, Math.pow(i / 7, 0.75)); ridge(b, [0, spots[i][1] + r - 0.002, spots[i][2] - 0.012], mix(0.0155, 0.0075, i / 6), -0.3); });
    for (const s of both) { const uv = sheetUV(4, n(6)); rig.add("skin", sheet(4, n(6), (u, v) => [s * (0.002 + (0.5 + 0.5 * u) * 0.021 * Math.sin(Math.PI * Math.pow(v, 0.7))), 0.002 + v * 0.004, -0.028 - v * 0.055]), "#5a3f35", tail[6], { kind: "web", ex: () => { const [u, v] = uv(); return [0.5 + 0.5 * u, v, 3, 0.4]; } }); }
    // Claws.
    const claws = (b: Bone, c: Vec, len: number) => { for (let k = -1; k <= 1; k++) rig.add("glaze", taper([[c[0] + k * 0.0088, c[1] + 0.001, c[2]], [c[0] + k * 0.0105, c[1] + 0.002, c[2] + len * 0.6], [c[0] + k * 0.0112, c[1] - 0.0085, c[2] + len]], [0.0046, 0.0034, 0.0004], 6, n(8)), "#2a211c", b, { rough: 0.3 }); };
    both.forEach((s, i) => { claws(fore[i], [s * -0.006, -0.0745, 0.042], 0.018); claws(foot[i], [s * 0.001, -0.0225, 0.062], 0.02); });
    // Wings, half furled: long fingers with skin slung between them.
    both.forEach((s, i) => {
      const W = (p: Vec): Vec => [s * p[0], p[1], p[2]], S0: Vec = [0.036, 0.195, 0.01], E0: Vec = [0.095, 0.255, -0.05], R0: Vec = [0.125, 0.315, 0.012], sub = (p: Vec, o: Vec): Vec => [s * (p[0] - o[0]), p[1] - o[1], p[2] - o[2]];
      const tips: Vec[] = [[0.158, 0.302, -0.168], [0.142, 0.222, -0.178], [0.108, 0.158, -0.158], [0.046, 0.142, -0.075]], bone = blend("#4a3c33", [soot, (_p, nn) => smooth(0.3, 0.9, nn.y) * 0.5]);
      rig.add("leather", taper([[0, -0.012, 0], sub([0.066, 0.232, -0.028], S0), sub(E0, S0)], [0.0145, 0.0095, 0.0078], n(10), n(8)), bone, wing[i], { grain: 7 }); rig.add("leather", taper([[0, 0, 0], sub([0.112, 0.288, -0.022], E0), sub(R0, E0)], [0.0078, 0.0062, 0.0062], n(10), n(8)), bone, elbow[i], { grain: 7 });
      rig.add("glaze", taper([[0, 0, 0], [s * 0.002, 0.012, 0.009], [s * 0.003, 0.0145, 0.021]], [0.004, 0.0028, 0.0003], 6, 6), "#2a211c", wrist[i], { rough: 0.3 });
      const bow = (a: Vec, b: Vec, v: number, up: number): Vec => [mix(a[0], b[0], v) + Math.sin(v * Math.PI) * 0.012, mix(a[1], b[1], v) + Math.sin(v * Math.PI) * up, mix(a[2], b[2], v)];
      tips.slice(0, 3).forEach((p, k) => rig.add("leather", taper([0, 0.25, 0.5, 0.75, 1].map((v) => sub(bow(R0, p, v, 0.018 - k * 0.004), R0)), [0.0052, 0.0036, 0.0028, 0.002, 0.0006], n(14), n(6)), bone, wrist[i], { grain: 7 }));
      const lines: ((v: number) => Vec)[] = [(v) => bow(R0, tips[0], v, 0.018), (v) => bow(R0, tips[1], v, 0.014), (v) => bow(R0, tips[2], v, 0.01), (v) => { const c: Vec[] = [R0, E0, S0, tips[3]], x = v * 3, j = Math.min(2, Math.floor(x)); return bow(c[j], c[j + 1], x - j, 0).map((d, a2) => (a2 ? d : d - Math.sin((x - j) * Math.PI) * 0.012)) as unknown as Vec; }];
      for (let k = 0; k < 3; k++) { const nu = n(7), nv = n(12), uv = sheetUV(nu, nv); rig.add("skin", sheet(nu, nv, (u, v) => { const a = lines[k](v), b = lines[k + 1](v), x = 0.5 + 0.5 * u, sag = Math.sin(x * Math.PI) * v, pull = 1 - 0.16 * Math.sin(x * Math.PI) * smooth(0.5, 1, v); return W([mix(a[0], b[0], x) - sag * 0.012 , mix(mix(a[1], b[1], x), 0.27, (1 - pull)), mix(mix(a[2], b[2], x), -0.03, 1 - pull)]).map((d, j) => d - [s * R0[0], R0[1], R0[2]][j]) as unknown as Vec; }), blend("#5f4238", ["#8a6248", (p) => smooth(-0.05, -0.16, p.z) * 0.45]), wrist[i], { kind: "web", ex: () => { const [u, v] = uv(); return [0.5 + 0.5 * u, v, 3, wobble(k + i * 5)]; } }); }
    });
  });
  const motes = new Motes(14), green = new Color("#17c65c"), hot = new Color("#4be08a");
  return {
    rig, motes, seat: "ground", stride: 9,
    update(_dt, t, go, step) {
      const busy = clamp01(go / 1), b = Math.sin(t * 1.8), look = glance(t, 2.9, 71), shut = blink(t), c = (t + 2.6) % 8.4, swell = smooth(4.6, 5.8, c) * smooth(5.98, 5.88, c), hic = smooth(5.86, 5.94, c) * Math.exp(-Math.max(0, c - 5.94) * 4.5), open = smooth(5.86, 5.93, c) * smooth(6.75, 6.3, c);
      hips.position.set(0, 0.13 + Math.abs(Math.sin(step)) * 0.008 * busy + hic * 0.008, -0.085); hips.rotation.set(-0.03 * (1 - busy), Math.sin(step) * 0.07 * busy, Math.sin(step) * 0.05 * busy); const sw = 1 + b * 0.014 + swell * 0.08; chest.scale.set(sw, 1 + swell * 0.03, sw); chest.rotation.set(-0.05 + hic * 0.12, Math.sin(step + 0.6) * -0.06 * busy, 0);
      neck.rotation.set(-swell * 0.25 + hic * 0.35 + b * 0.012, look * 0.25, 0); nape.rotation.set(-swell * 0.2 + hic * 0.12 + glance(t, 4.3, 5) * 0.08, look * 0.3, 0); head.rotation.set(swell * 0.32 - hic * 0.3 + 0.08, look * 0.35 * (1 - open), glance(t, 3.6, 12) * 0.22 * (1 - open)); jaw.rotation.x = 0.04 + open * 0.55 + smooth(0.96, 0.98, (t * 0.11) % 1) * 0.12;
      eyes.forEach((e, i) => { setLid(e, Math.max(0.36 + shut * 0.64, hic * 0.8, swell * 0.1), both[i] * -0.08); e.ball.rotation.y = look * 0.16; });
      both.forEach((s, i) => {
        const a = step + i * Math.PI, d = a + Math.PI, f = Math.sin(t * 1.4 + 0.3); arm[i].rotation.x = Math.sin(a) * 0.55 * busy; fore[i].rotation.x = -Math.max(0, Math.cos(a)) * 0.6 * busy; thigh[i].rotation.x = Math.sin(d) * 0.5 * busy; shin[i].rotation.x = Math.max(0, Math.cos(d)) * 0.45 * busy; foot[i].rotation.x = -Math.max(0, Math.cos(d)) * 0.4 * busy;
        const stretch = smooth(0.8, 0.86, (t * 0.06) % 1) * smooth(1, 0.93, (t * 0.06) % 1); wing[i].rotation.set(0, s * (0.05 - stretch * 0.5 - hic * 0.3), s * (0.03 * f + stretch * 0.25 + hic * 0.3 + busy * 0.1 * Math.sin(step * 2))); elbow[i].rotation.set(stretch * 0.2, s * -stretch * 0.35, s * (0.02 * f)); wrist[i].rotation.set(0, s * (0.03 * f - stretch * 0.35), s * (stretch * -0.25 + hic * 0.25));
      });
      tail.forEach((s, i) => { s.rotation.set(i > 3 ? 0.03 * Math.sin(t * 1.1 - i) : 0, 0.16 + Math.sin(t * 1.4 - i * 0.6) * (0.05 + i * 0.03) + Math.sin(step - i * 0.7) * 0.1 * busy, 0); });
      // The hiccup: a cough of green fire, a few sparks, and an embarrassed curl of smoke.
      for (let i = 0; i < 7; i++) { const l = clamp01((c - 5.92 - i * 0.03) / (0.36 + i * 0.03)), on = l > 0 && l < 1 ? 1 : 0; motes.set(i, FLAME, Math.sin(i * 2.4) * 0.028 * l, 0.283 - 0.012 + l * l * 0.06 + Math.cos(i * 1.7) * 0.016 * l, 0.2 + l * (0.07 + i * 0.013), (0.013 + 0.034 * Math.sin(Math.min(1, l * 1.2) * Math.PI)) * (1 - i * 0.05), i % 3 ? green : hot, on * (1 - l * l), -1.2 + Math.sin(i * 5) * 0.4); }
      motes.set(7, GLOW, 0, 0.283, 0.22, 0.16, green, open * 0.4); for (let i = 8; i < 11; i++) { const l = clamp01((c - 6.0 - (i - 8) * 0.05) / 0.8); motes.set(i, EMBER, Math.sin(i * 3) * 0.05 * l, 0.29 + l * 0.12, 0.22 + l * 0.07, 0.004, green, l > 0 && l < 1 ? 1 - l : 0); }
      for (let i = 11; i < 14; i++) { const l = clamp01((c - 6.15 - (i - 11) * 0.22) / 1.5); motes.set(i, SMOKE, both[i & 1] * 0.008 + Math.sin(l * 5) * 0.01, 0.31 + l * 0.12, 0.208 + l * 0.03, 0.012 + l * 0.03, "#2b2d30", l > 0 && l < 1 ? 0.4 * (1 - l) * smooth(0, 0.1, l) : 0, i + l); }
    },
  };
}
