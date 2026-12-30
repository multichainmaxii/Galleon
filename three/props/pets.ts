/** Six companions. Each faces +Z with its feet at the origin. */
import { Color, Object3D, Quaternion, Shape, ShapeGeometry, Vector2, Vector3, type Bone } from "three";
import type { Prop, Quality } from "../contracts";
import { DUST, FLAME, GLOW, Motes, Rig, STAR, TUCK, blink, eyeBones, eyeModel, glance, place, setLid, wobble, type Follow } from "./rig";
import { ball, clamp01, coin, cutout, fade, leaf, mix, ring, sculpt, smooth, taper, type Paint, type Vec } from "./shapes";

type Parts = { rig: Rig; seat: Prop["seat"]; motes?: Motes; /** go is the smoothed speed in m/s, step the distance-driven gait phase */ update(dt: number, t: number, go: number, step: number): void; stride: number };
const TAU = Math.PI * 2;
const both = [-1, 1] as const;
const up = new Vector3(0, 1, 0);
/** Rotation that lays a +Y-facing piece on a surface with this normal, as XYZ Euler angles. */
const probe = new Object3D(), turn = new Quaternion();
function facing(nx: number, ny: number, nz: number, spin = 0): Vec {
  probe.quaternion.setFromUnitVectors(up, new Vector3(nx, ny, nz).normalize());
  if (spin) probe.quaternion.multiply(turn.setFromAxisAngle(up, spin));
  return [probe.rotation.x, probe.rotation.y, probe.rotation.z];
}

function owl(q: Quality): Parts {
  const rig = new Rig("pet-owl", q), n = (x: number) => rig.n(x);
  const root = rig.bone(null, 0, 0, 0), body = rig.bone(root, 0, 0.03, 0), head = rig.bone(body, 0, 0.21, 0);
  const wings = both.map((s) => rig.bone(body, s * 0.142, 0.235, 0.0)), tufts = both.map((s) => rig.bone(head, s * 0.085, 0.345, 0.02));
  const eyes = both.map((s) => eyeBones(rig, head, s * 0.065, 0.263, 0.112)), curl = rig.bone(head, 0, 0.36, 0.02);
  const biscuit = "#e39a4e", toffee = "#7c3a2d", custard = "#ffdc85";
  rig.model(() => {
    const torso: Follow = { chain: [body, head], along: (p) => smooth(0.17, 0.25, p.y) };
    const pear = (p: Vector3) => { const v = clamp01((p.y + 0.17) / 0.34), k = 1.06 - 0.12 * v; p.x *= k * 1.03; p.z *= k * 0.95; p.y *= 0.99; };
    rig.add("matte", sculpt(ball(0.17, n(30)), pear), fade("#c4713a", biscuit, -0.16, 0.05), torso, { p: [0, 0.165, 0] });
    // Toffee sauce, still running.
    const run = (a: number) => 0.92 + 0.2 * Math.sin(a * 3 + 0.6) + 0.16 * Math.sin(a * 5 + 2) - 0.3 * smooth(0.55, 0.95, Math.cos(a)) * 1;
    rig.add("gloss", sculpt(ball(0.176, n(34)), (p) => {
      const a = Math.atan2(p.x, p.z), th = Math.acos(clamp01((p.y / 0.176 + 1) / 2) * 2 - 1), k = (th / Math.PI) * run(a), edge = smooth(0.8, 1, th / Math.PI);
      const r = 0.178 - edge * 0.012; p.set(Math.sin(k) * Math.sin(a) * r, Math.cos(k) * r, Math.sin(k) * Math.cos(a) * r); pear(p);
    }), fade("#5d2527", "#9a4a30", 0.03, 0.17), head, { p: [0, -0.045 + 0.003, 0] });
    // Custard bib with scalloped feathers.
    rig.add("matte", ball(0.125, n(22), 1, 0.95, 0.5), custard, body, { p: [0, 0.095, 0.105] });
    [[0.146, 4], [0.108, 5], [0.07, 4]].forEach(([y, c], row) => { for (let i = 0; i < c; i++) { const x = (i - (c - 1) / 2) * 0.042; rig.add("matte", ball(0.024, n(9), 0.95, 1, 0.4), row % 2 ? "#ffb443" : "#ffc65c", body, { p: [x, y - 0.03, 0.168 - x * x * 2.6 - (row === 2 ? 0.006 : 0)], r: [0.25, x * 4, 0] }); } });
    eyes.forEach((e, i) => {
      const s = both[i];
      rig.add("matte", ball(0.088, n(20), 1, 1.02, 0.34), fade("#ffbd5c", "#fff0c0", -0.08, 0.05), head, { p: [s * 0.068, 0.05, 0.107], r: [-0.06, s * 0.42, 0] });
      eyeModel(rig, e, 0.064, { iris: ["#e86a08", "#ffd02e"], irisSize: 1.02, pupilSize: 0.68, lid: biscuit, yaw: s * 0.1 });
    });
    rig.add("gloss", taper([[0, 0.02, 0.15], [0, 0.012, 0.19], [0, -0.016, 0.196]], [0.019, 0.021, 0.006], 8, n(10)), fade("#e8641b", "#ffb52e", -0.02, 0.02), head, { p: [0, 0, 0] });
    tufts.forEach((b, i) => { const s = both[i]; rig.add("matte", leaf(i ? 0.095 : 0.075, 0.032, 0.02, n(11), -0.1), fade(toffee, "#d98a45", 0.02, 0.09), b, { p: [0, -0.02, 0], r: [-0.25, 0, -s * 0.62] }); });
    rig.add("matte", taper([[0, -0.01, 0], [0.004, 0.028, 0.012], [0.024, 0.04, 0.02], [0.03, 0.022, 0.024]], [0.011, 0.012, 0.009, 0.004], 10, 7), "#d98a45", curl);
    wings.forEach((w, i) => {
      const s = both[i];
      rig.add("matte", sculpt(ball(1, n(16)), (p) => { const v = (1 - p.y) / 2; p.set(p.x * 0.03, -v * 0.165 + 0.02, p.z * 0.072 * (1.05 - v * 0.55) - v * 0.02); }), fade("#a4502f", biscuit, -0.13, 0), w, { p: [s * 0.018, 0, 0], r: [0, 0, s * 0.2] });
      for (let k = 0; k < 3; k++) rig.add("matte", leaf(0.075 - k * 0.008, 0.024, 0.012, n(8), 0), k % 2 ? "#ffd48a" : "#8b412f", w, { p: [s * (0.045 + k * 0.003), -0.07 - k * 0.006, 0.026 - k * 0.032], r: [Math.PI - 0.12 - k * 0.12, 0, -s * 0.2] });
    });
    for (const s of both) {
      for (let k = -1; k <= 1; k++) rig.add("gloss", taper([[0, 0.022, 0], [k * 0.02, 0.018, 0.032], [k * 0.03, 0.005, 0.055]], [0.014, 0.0145, 0.008], 6, n(7)), fade("#e8641b", "#ffb52e", 0, 0.03), root, { p: [s * 0.062, 0, 0.075] });
      rig.add("matte", leaf(0.1, 0.03, 0.014, n(8), 0.1), s > 0 ? "#8b412f" : "#a4502f", body, { p: [s * 0.022, 0.05, -0.145], r: [-2.2, 0, s * 0.2] });
    }
  });
  return {
    rig, seat: "shoulder", stride: 9,
    update(_dt, t, go, step) {
      const busy = clamp01(go / 1.5), breath = Math.sin(t * 2.2), flap = busy + smooth(0.9, 0.93, (t * 0.13) % 1) * smooth(1, 0.98, (t * 0.13) % 1);
      const look = glance(t, 2.6, 3), tilt = glance(t, 3.7, 9);
      body.scale.set(1 + breath * 0.012, 1 - breath * 0.014 + Math.abs(Math.sin(step)) * 0.04 * busy, 1 + breath * 0.016);
      body.position.y = 0.03 + Math.abs(Math.sin(step)) * 0.016 * busy; body.rotation.z = Math.sin(t * 1.1) * 0.035;
      head.rotation.set(-0.04 + breath * 0.012, look * 0.75, tilt * 0.3);
      const shut = blink(t);
      eyes.forEach((e, i) => { setLid(e, 0.02 + shut * 0.98, both[i] * 0.12); e.ball.rotation.y = look * 0.12; });
      wings.forEach((w, i) => { w.rotation.z = both[i] * (0.06 + breath * 0.02 + flap * (0.75 + Math.sin(t * 19) * 0.6)); });
      tufts.forEach((b, i) => { b.rotation.x = -shut * 0.25 + Math.sin(t * 3 + i) * 0.05; b.rotation.z = both[i] * -0.08 * Math.abs(look); });
      curl.rotation.z = Math.sin(t * 2.7) * 0.2;
    },
  };
}

function cat(q: Quality): Parts {
  const rig = new Rig("pet-cat", q), n = (x: number) => rig.n(x);
  const root = rig.bone(null, 0, 0, 0), hips = rig.bone(root, 0, 0.17, -0.1), chest = rig.bone(hips, 0, 0.19, 0.06), head = rig.bone(chest, 0, 0.285, 0.115);
  const front = both.map((s) => rig.bone(chest, s * 0.062, 0.165, 0.095)), back = both.map((s) => rig.bone(root, s * 0.068, 0.15, -0.115));
  const tail: Bone[] = []; for (let i = 0; i < 6; i++) tail.push(rig.bone(tail[i - 1] ?? hips, 0, 0.215 + i * 0.066, -0.17 - Math.sin(i * 0.6) * 0.055));
  const ears = both.map((s) => rig.bone(head, s * 0.098, 0.475, 0.105)), eyes = both.map((s) => eyeBones(rig, head, s * 0.071, 0.375, 0.215)), bell = rig.bone(chest, 0, 0.243, 0.215);
  const soot = "#3a2a63", coat = fade("#2c1d52", "#54419a", -0.13, 0.13), ash = "#b9a4e8";
  rig.model(() => {
    const spine: Follow = { chain: [hips, chest], along: (p) => smooth(-0.09, 0.08, p.z) };
    rig.add("matte", sculpt(ball(1, n(26)), (p) => { const v = (p.z + 1) / 2; p.set(p.x * (0.112 - 0.018 * v), p.y * (0.108 + 0.012 * v) + v * 0.014, p.z * 0.17); }), coat, spine, { p: [0, 0.02, 0.09] });
    // Big smug head with cheek ruffs.
    rig.add("matte", sculpt(ball(0.155, n(30)), (p) => { const cheek = Math.exp(-Math.pow((p.y + 0.05) / 0.06, 2)); p.x *= 1.12 + cheek * 0.12; p.y *= 0.88; p.z *= 0.92; }), fade("#33235c", "#5a479f", -0.12, 0.12), head, { p: [0, 0.088, 0.005] });
    for (const s of both) for (let k = 0; k < 2; k++) rig.add("matte", leaf(0.066, 0.034, 0.026, n(9), 0.05), "#46358a", head, { p: [s * 0.142, 0.062 - k * 0.034, 0.01], r: [0.1, 0, s * (-1.5 - k * 0.32)] });
    for (const s of both) rig.add("matte", ball(0.041, n(14), 1.08, 0.8, 0.8), fade("#a58ee6", "#d9c8ff", -0.03, 0.02), head, { p: [s * 0.03, 0.034, 0.138] });
    rig.add("matte", ball(0.027, n(10), 1, 0.7, 0.8), "#8f7ad0", head, { p: [0, 0.008, 0.136] });
    rig.add("gloss", sculpt(ball(0.02, n(12)), (p) => { p.x *= 1.15 * (1 + p.y * 14); p.y *= 0.72; p.z *= 0.7; }), fade("#e94f86", "#ff9dbb", -0.01, 0.012), head, { p: [0, 0.06, 0.168] });
    for (const s of both) for (let k = 0; k < 2; k++) rig.add("matte", taper([[0, 0, 0], [s * 0.07, 0.012 - k * 0.018, 0.0], [s * 0.135, 0.006 - k * 0.045, -0.02]], [0.0035, 0.003, 0.001], 7, 4), "#f4e9ff", head, { p: [s * 0.045, 0.035 - k * 0.012, 0.155] });
    eyes.forEach((e, i) => eyeModel(rig, e, 0.058, { white: "#e9ff9a", iris: ["#1fc45a", "#f4ff3d"], irisSize: 1.16, pupilSize: 0.78, slim: 0.5, lid: "#41317c", yaw: both[i] * 0.16 }));
    ears.forEach((b, i) => {
      const s = both[i], ear = (w: number, h: number, d: number) => { const sh = new Shape(); sh.moveTo(-w, 0); sh.quadraticCurveTo(-w * 0.75, h * 0.72, -w * 0.1, h); sh.quadraticCurveTo(w * 0.12, h * 1.04, w * 0.24, h * 0.86); sh.quadraticCurveTo(w * 0.95, h * 0.42, w, 0); sh.closePath(); return cutout(sh, d, 0.009, n(5)); };
      rig.add("matte", ear(0.058, 0.118, 0.012), fade("#3d2d6e", "#2c1d52", 0.02, 0.12), b, { p: [0, -0.03, 0], r: [-0.06, s * 0.35, -s * 0.24], s: [s, 1, 1] });
      rig.add("matte", ear(0.035, 0.078, 0.005), fade("#c9588f", "#ff9dbb", 0, 0.07), b, { p: [s * 0.004, -0.014, 0.0145], r: [-0.06, s * 0.35, -s * 0.24], s: [s, 1, 1] });
    });
    const leg = () => taper([[0, 0.02, 0], [0, -0.06, 0.002], [0, -0.125, 0.006]], [0.046, 0.037, 0.039], 8, n(12));
    front.forEach((b, i) => { rig.add("matte", leg(), soot, b); rig.add("matte", ball(0.047, n(13), 1, 0.72, 1.2), i ? ash : "#4a388a", b, { p: [0, -0.131, 0.018] }); });
    back.forEach((b, i) => { rig.add("matte", ball(0.07, n(14), 0.72, 1.05, 1.08), "#3f2f74", b, { p: [both[i] * 0.012, 0.004, 0.0] }); rig.add("matte", taper([[0, 0, 0], [0, -0.05, -0.012], [0, -0.108, 0]], [0.046, 0.036, 0.037], 7, n(11)), soot, b); rig.add("matte", ball(0.047, n(13), 1, 0.72, 1.25), "#4a388a", b, { p: [0, -0.116, 0.02] }); });
    const spots = tail.map((b) => { const v = new Vector3(); for (let o: Object3D | null = b; o && o !== hips; o = o.parent) v.add(o.position); return v; });
    const pts: Vec[] = [[0, 0.02, -0.03], ...spots.map((v) => [v.x, v.y, v.z] as const), [0, spots[5].y + 0.07, spots[5].z + 0.035]];
    rig.add("matte", taper(pts.map(([x, y, z]) => [x, y - 0.045, z + 0.07] as const), [0.03, 0.038, 0.047, 0.055, 0.046, 0.012], n(30), n(12)), (p, _nn, o) => { o.set(soot).lerp(new Color(ash), smooth(0.3, 0.37, p.y + Math.sin(Math.atan2(p.x, p.z + 0.1) * 5) * 0.012)); }, { chain: tail, along: (p) => ((p.y - 0.215) / 0.066) }, { p: [0, 0, 0] });
    // Velvet collar with a coin that is definitely his.
    rig.add("matte", ring(0.088, 0.019, n(24), 7), fade("#ff5d7e", "#ff8fa4", -0.02, 0.02, "z"), chest, { p: [0, 0.075, 0.068], r: [Math.PI / 2 - 0.42, 0, 0], s: [1.05, 1, 1] });
    rig.add("gloss", coin(0.035, 0.014, n(16)), "#ffa30f", bell, { p: [0, -0.024, 0], r: [Math.PI / 2 - 0.2, 0, 0] });
  });
  let sit = 1;
  return {
    rig, seat: "ground", stride: 13,
    update(dt, t, go, step) {
      const busy = clamp01(go / 1.2); sit += ((busy > 0.05 ? 0 : 1) - sit) * Math.min(1, dt * 7);
      const b = Math.sin(t * 2), look = glance(t, 2.9, 21), shut = blink(t);
      hips.position.set(0, 0.17 - sit * 0.045 + Math.abs(Math.sin(step)) * 0.022 * busy, -0.1 + sit * 0.02);
      hips.rotation.x = -sit * 0.62; hips.scale.set(1 + b * 0.01 + sit * 0.05, 1 + b * 0.012, 1);
      chest.rotation.set(sit * 0.2, Math.sin(step) * 0.06 * busy, 0);
      head.rotation.set(sit * 0.42 + b * 0.015 - busy * 0.06, look * 0.5 * (1 - busy * 0.6), glance(t, 4.1, 5) * 0.16); head.position.y = 0.095 + Math.sin(step * 2 + 1) * 0.008 * busy;
      front.forEach((l, i) => { l.rotation.x = sit * 0.42 + Math.sin(step + i * Math.PI) * 0.75 * busy; l.scale.y = 1 + sit * 0.4; });
      back.forEach((l, i) => { l.rotation.x = Math.sin(step + (1 - i) * Math.PI) * 0.75 * busy; l.position.set(both[i] * (0.068 + sit * 0.032), 0.15 - sit * 0.035 , -0.115 + sit * 0.055); l.scale.y = 1 - sit * 0.24; l.rotation.y = both[i] * sit * 0.35; });
      tail.forEach((s, i) => { s.rotation.z = Math.sin(t * 1.9 - i * 0.62) * (0.1 + i * 0.05); s.rotation.x = Math.sin(t * 1.3 - i * 0.5) * 0.06 + (i === 0 ? sit * 0.5 : sit * -0.02) - busy * 0.08; });
      ears.forEach((e, i) => { const tw = smooth(0.94, 0.96, (t * 0.31 + i * 0.37) % 1) * smooth(1, 0.98, (t * 0.31 + i * 0.37) % 1); e.rotation.z = both[i] * (-0.05 - tw * 0.35); e.rotation.x = Math.sin(t * 40) * tw * 0.15; });
      eyes.forEach((e, i) => { setLid(e, 0.16 + shut * 0.84, both[i] * 0.2); e.ball.rotation.y = look * 0.16; });
      bell.rotation.z = Math.sin(t * 2.2) * 0.08 + Math.sin(step * 2) * 0.3 * busy;
    },
  };
}

function toad(q: Quality): Parts {
  const rig = new Rig("pet-toad", q), n = (x: number) => rig.n(x);
  rig.detail = 0.9;
  const root = rig.bone(null, 0, 0, 0), body = rig.bone(root, 0, 0.05, 0), throat = rig.bone(body, 0, 0.17, 0.14), bow = rig.bone(body, 0, 0.135, 0.232);
  const eyes = both.map((s) => eyeBones(rig, body, s * 0.112, 0.415, 0.088)), legs = both.map((s) => rig.bone(root, s * 0.17, 0.1, -0.06)), arms = both.map((s) => rig.bone(body, s * 0.145, 0.15, 0.12)), chain = rig.bone(body, 0.175, 0.37, 0.14);
  const skin: Paint = (p, nn, o) => { o.set("#1f9a72").lerp(new Color("#9be34f"), smooth(-0.1, 0.16, p.y)).lerp(new Color("#fff0b8"), smooth(0.35, 0.8, nn.z) * smooth(0.04, -0.03, p.y)); };
  rig.model(() => {
    // A cushion with opinions.
    rig.add("matte", sculpt(ball(0.2, n(34)), (p) => { const v = (p.y + 0.2) / 0.4; p.x *= 1.24 - 0.2 * v * v; p.y *= 0.9; p.z *= 1.03 - 0.12 * v; if (p.z > 0) p.z += Math.exp(-Math.pow((p.y - 0.045) / 0.07, 2)) * 0.028; }), skin, body, { p: [0, 0.165, 0] });
    // The smile runs nearly all the way round.
    const lip = (h: number, off: number): Vec[] => Array.from({ length: 13 }, (_, i) => { const a = (i / 12 - 0.5) * 2.1, k = 1 - 0.08 * a * a; return [Math.sin(a) * (0.219 + off) * k, h + a * a * 0.028 - 0.014 * Math.cos(a * 3), (Math.cos(a) * (0.206 + off) + 0.006) * k] as const; });
    rig.add("gloss", taper(lip(0.195, 0.002), [0.004, 0.0105, 0.011, 0.0105, 0.004], n(34), 6), "#0d5a4b", body);
    rig.add("matte", taper(lip(0.214, -0.004), [0.006, 0.017, 0.02, 0.017, 0.006], n(34), 7), "#8fdc55", body);
    for (const s of both) {
      rig.add("matte", ball(0.032, n(10), 1, 0.75, 0.35), "#ff9a86", body, { p: [s * 0.185, 0.2, 0.128], r: [0, s * 0.95, 0] });
      rig.add("matte", ball(0.0075, 6), "#0d5a4b", body, { p: [s * 0.022, 0.262, 0.208] });
    }
    // Freckles in gold and plum.
    ([[-0.1, 0.33, -0.1, 0.034], [0.02, 0.352, -0.05, 0.026], [0.13, 0.29, -0.12, 0.03], [-0.19, 0.24, -0.06, 0.028], [0.215, 0.21, -0.03, 0.024], [-0.03, 0.29, -0.165, 0.03], [0.07, 0.21, -0.185, 0.024], [-0.13, 0.19, -0.17, 0.022], [0, 0.332, 0.075, 0.017], [0.035, 0.318, 0.11, 0.012]] as const).forEach(([x, y, z, r], i) => {
      const l = new Vector3(x / 1.2, (y - 0.165) / 0.95, z); rig.add("matte", ball(r, n(10), 1, 0.42, 1), i % 3 === 1 ? "#7a4bc9" : i % 3 ? "#ffd34f" : "#2fb27a", body, { p: [x, y - 0.045, z], r: facing(l.x, l.y, l.z) });
    });
    eyes.forEach((e, i) => {
      const s = both[i];
      rig.add("matte", ball(0.083, n(20), 1, 1, 0.96), fade("#4dbb5c", "#a8e855", -0.06, 0.06), body, { p: [s * 0.11, 0.355, 0.066] });
      eyeModel(rig, e, 0.073, { white: "#fff3cf", iris: ["#e0602a", "#ffd84a"], irisSize: 1.0, pupilSize: 0.66, lid: fade("#6fce57", "#b9f060", 0, 0.08, "z"), yaw: s * 0.1 });
    });
    rig.add("matte", ball(0.098, n(18), 1.15, 0.72, 0.8), fade("#ffe39a", "#fff6cf", -0.05, 0.04), throat);
    // Monocle, on a chain, for reading the room.
    rig.add("gloss", ring(0.079, 0.0085, n(30), 6), fade("#d97a10", "#ffcb30", -0.07, 0.07), body, { p: [0.119, 0.367, 0.133], r: [0, 0.12, 0] });
    for (let i = 0; i < 12; i++) { const v = i / 11, u = 1 - v, m = 2 * u * v, w = v * v; rig.add("gloss", ball(0.0085, 6), i % 2 ? "#ffb01c" : "#ffcb30", chain, { p: [0.17 * u * u + 0.2 * m + 0.07 * w - 0.175, 0.32 * u * u + 0.19 * m + 0.14 * w - 0.37, 0.15 * u * u + 0.19 * m + 0.25 * w - 0.14] }); }
    // Bow tie. His idea.
    const silk: Paint = (p, _nn, o) => { const k = Math.sin(p.x * 95) * Math.sin(p.y * 95 + 1); o.set(k > 0.55 ? "#ffd34f" : "#e8336d"); };
    for (const s of both) rig.add("matte", sculpt(ball(1, n(20)), (p) => { const v = (p.x + 1) / 2; const pinch = 0.24 + 0.76 * smooth(0, 0.75, v); p.set(s * (v * 0.115 - 0.004), p.y * 0.066 * pinch, p.z * 0.03 * pinch); }), silk, bow, { r: [0.05, s * -0.3, s * 0.08], s: 1 });
    rig.add("gloss", ball(0.024, n(12), 0.9, 1.1, 0.9), fade("#e08410", "#ffcb30", -0.02, 0.02), bow, { p: [0, 0, 0.018] });
    const pads = (b: Bone, y: number, z: number, k: number, s: number) => { for (let j = -1; j <= 1; j++) { rig.add("matte", taper([[0, 0.012, 0], [j * 0.03 * k + s * 0.006, 0.01, 0.045 * k]], [0.02 * k, 0.013 * k], 4, n(7)), "#6fce57", b, { p: [0, y, z] }); rig.add("matte", ball(0.018 * k, n(9), 1, 0.8, 1), "#ffb13d", b, { p: [j * 0.034 * k + s * 0.006, y + 0.012, z + 0.056 * k] }); } };
    legs.forEach((b, i) => { const s = both[i]; rig.add("matte", ball(0.098, n(18), 0.72, 0.95, 1.12), fade("#1f9a72", "#7fd653", -0.08, 0.08), b, { p: [s * 0.03, 0.008, 0], r: [-0.25, s * 0.35, s * -0.12] }); rig.add("matte", ball(0.026, n(9), 0.5, 1, 1), "#ffd34f", b, { p: [s * 0.1, 0.045, 0.008], r: [0, 0, s * 0.45] }); rig.add("matte", taper([[s * 0.02, -0.03, 0], [s * 0.02, -0.08, 0.02], [0, -0.088, 0.085]], [0.045, 0.034, 0.026], 6, n(9)), "#35ab69", b); pads(b, -0.1, 0.075, 1.25, s); });
    arms.forEach((b, i) => { const s = both[i]; rig.add("matte", taper([[0, 0.01, 0], [s * 0.035, -0.045, 0.03], [s * 0.012, -0.12, 0.052]], [0.04, 0.033, 0.027], 9, n(11)), fade("#7fd653", "#35ab69", -0.12, 0), b); pads(b, -0.148, 0.06, 1, s); });
  });
  let air = 0;
  return {
    rig, seat: "ground", stride: 6.5,
    update(dt, t, go, step) {
      const busy = clamp01(go / 1.2), cyc = (step / TAU) % 1, fly = clamp01((cyc - 0.28) / 0.6), up2 = Math.sin(fly * Math.PI) * busy;
      const crouch = (smooth(0, 0.14, cyc) * smooth(0.3, 0.2, cyc) + smooth(0.86, 0.92, cyc) * smooth(1, 0.95, cyc)) * busy; air += (up2 - air) * Math.min(1, dt * 30);
      const b = Math.sin(t * 1.7), look = glance(t, 3.3, 31), shut = blink(t);
      root.position.y = air * 0.2; root.rotation.x = Math.cos(fly * Math.PI) * -0.26 * (fly > 0 && fly < 1 ? busy : 0);
      const sq = b * 0.012 - crouch * 0.17 + air * 0.07; body.scale.set(1 - sq * 0.6, 1 + sq, 1 - sq * 0.5);
      body.rotation.set(b * 0.01, look * 0.14, glance(t, 4.7, 8) * 0.05);
      const croak = smooth(0.7, 0.76, (t * 0.24) % 1) * smooth(1, 0.9, (t * 0.24) % 1); throat.scale.setScalar(0.86 + b * 0.04 + croak * (0.36 + Math.sin(t * 26) * 0.06));
      bow.position.z = 0.232 + croak * 0.034; bow.rotation.set(-croak * 0.2, 0, Math.sin(t * 1.7) * 0.03 + croak * Math.sin(t * 26) * 0.1);
      legs.forEach((l, i) => { l.rotation.x = air * 0.95; l.scale.y = 1 + air * 0.25; l.rotation.z = both[i] * air * 0.2; });
      arms.forEach((a, i) => { a.rotation.x = -air * 0.8; a.rotation.z = both[i] * air * 0.45; });
      eyes.forEach((e, i) => { setLid(e, (i ? 0.05 : 0.2) + shut * 0.82 + croak * 0.15, both[i] * 0.1); e.ball.rotation.set(glance(t, 2.7, 4) * 0.08, look * 0.28, 0); });
      chain.rotation.x = Math.sin(t * 2.3) * 0.02 - air * 0.12;
    },
  };
}

function clinkling(q: Quality): Parts {
  const rig = new Rig("pet-clinkling", q, true), n = (x: number) => rig.n(x);
  rig.detail = 0.9;
  const root = rig.bone(null, 0, 0, 0), roll = rig.bone(root, TUCK.x, TUCK.y, TUCK.z), body = rig.bone(roll, 0, 0.05, 0), head = rig.bone(body, 0, 0.215, 0.02);
  const nose = rig.bone(head, 0, 0.262, 0.145), ears = both.map((s) => rig.bone(head, s * 0.083, 0.315, 0.03)), arms = both.map((s) => rig.bone(body, s * 0.085, 0.165, 0.075));
  const tail = [rig.bone(body, 0, 0.07, -0.1), rig.bone(body, 0.03, 0.045, -0.17)]; tail[0].add(tail[1]); tail[1].position.set(0.03, -0.025, -0.07);
  const eyes = both.map((s) => eyeBones(rig, head, s * 0.058, 0.288, 0.083));
  const cream: Paint = (_p, nn, o) => { o.set("#c9702c").lerp(new Color("#ffe6a8"), smooth(0.1, 0.55, nn.z)); }, seg = q === 0 ? 7 : q === 1 ? 10 : 13;
  rig.model(() => {
    const trunk: Follow = { chain: [body, head], along: (p) => smooth(0.18, 0.25, p.y) };
    rig.add("matte", sculpt(ball(1, n(24)), (p) => { const v = (p.y + 1) / 2; p.set(p.x * (0.112 - 0.03 * v), p.y * 0.115, p.z * (0.105 - 0.026 * v)); }), cream, trunk, { p: [0, 0.075, 0.006] });
    rig.add("matte", sculpt(ball(0.093, n(24)), (p) => { p.x *= 1.08; p.y *= 0.95; }), (_p, nn, o) => { o.set("#d17a31").lerp(new Color("#ffe6a8"), smooth(0.0, 0.5, nn.z - Math.max(0, nn.y) * 0.55)); }, head, { p: [0, 0.066, 0.008] });
    // The snout goes first and the rest of him follows.
    rig.add("matte", taper([[0, -0.012, -0.09], [0, -0.012, -0.04], [0, -0.006, 0.005], [0, 0.018, 0.036]], [0.062, 0.043, 0.027, 0.023], n(14), n(14)), fade("#ffe0a0", "#ffa06e", -0.05, 0.035, "z"), { chain: [head, nose], along: (p) => smooth(0.09, 0.15, p.z) }, { p: [0, 0.047, 0.125] });
    rig.add("gloss", ball(0.025, n(12), 1.12, 0.9, 0.9), fade("#e8457f", "#ff9fbe", -0.015, 0.015), nose, { p: [0, 0.02, 0.045] });
    for (const s of both) rig.add("matte", ball(0.02, n(8), 1, 0.7, 0.4), "#ff9f8c", head, { p: [s * 0.075, 0.032, 0.074], r: [0, s * 0.8, 0] });
    eyes.forEach((e, i) => eyeModel(rig, e, 0.038, { white: "#fff3da", iris: ["#3b1450", "#d0602a"], irisSize: 1.2, pupilSize: 0.8, lid: "#e39a4e", yaw: both[i] * 0.3, glint: 1.25 }));
    ears.forEach((b, i) => { const s = both[i]; rig.add("matte", ball(0.032, n(11), 1, 1.05, 0.42), "#c9702c", b, { p: [s * 0.012, 0.014, 0], r: [0, s * 0.5, 0] }); rig.add("matte", ball(0.02, n(9), 1, 1.05, 0.4), "#ff9fbe", b, { p: [s * 0.014, 0.012, 0.011], r: [0, s * 0.5, 0] }); });
    // Tiny paws, permanently about to receive something.
    arms.forEach((b, i) => { const s = both[i]; rig.add("matte", taper([[0, 0, 0], [s * 0.01, -0.028, 0.03], [-s * 0.034, -0.022, 0.056]], [0.024, 0.021, 0.018], 7, n(9)), "#d9843a", b); for (let k = -1; k <= 1; k++) rig.add("matte", ball(0.0085, 6), "#ff9fbe", b, { p: [-s * 0.044 + k * 0.004, -0.018 + k * 0.011, 0.066] }); });
    for (const s of both) { rig.add("matte", ball(0.044, n(12), 0.85, 0.6, 1.25), "#d9843a", body, { p: [s * 0.062, -0.026, 0.052], r: [0, s * 0.3, 0] }); for (let k = -1; k <= 1; k++) rig.add("matte", ball(0.0125, 6), "#ff9fbe", body, { p: [s * 0.078 + k * 0.017, -0.026, 0.104 - Math.abs(k) * 0.006] }); }
    rig.add("matte", taper([[0, 0, 0.05], [0, -0.006, -0.02], [0.03, -0.024, -0.075], [0.075, -0.014, -0.1]], [0.055, 0.044, 0.03, 0.012], n(14), n(11)), "#e39a4e", { chain: tail, along: (p) => smooth(-0.1, -0.18, p.z) });
    // Coin plates, laid like roof tiles from the tail up. Each has a second home on the ball.
    type Tile = { b: Follow; p: Vec; nn: Vec; r: number };
    const tiles: Tile[] = [];
    const spread = (b: Bone, cy: number, cz: number, rx: number, ry: number, rz: number, rows: readonly (readonly [number, number, number, number])[]) => rows.forEach(([lat, count, wide, r]) => {
      for (let i = 0; i < count; i++) { const a = Math.PI + ((i + 0.5) / count - 0.5) * wide, c = Math.cos(lat), nx = Math.sin(a) * c, nz = Math.cos(a) * c, ny = Math.sin(lat); tiles.push({ b, p: [nx * rx, cy + ny * ry, cz + nz * rz], nn: [nx, ny - 0.42, nz], r }); }
    });
    spread(body, 0.07, 0, 0.116, 0.125, 0.112, [[-0.42, 7, 3.7, 0.045], [-0.02, 8, 3.9, 0.046], [0.4, 7, 3.8, 0.045], [0.82, 6, 3.7, 0.042]]);
    spread(head, 0.066, 0.004, 0.104, 0.094, 0.1, [[0.1, 5, 3.0, 0.038], [0.62, 5, 3.5, 0.037], [1.06, 3, 3.6, 0.034]]);
    tiles.push({ b: head, p: [0, 0.162, 0.034], nn: [0, 1, 0.42], r: 0.034 });
    ([[0, 0.044, -0.004, 0.034], [0.012, 0.022, -0.05, 0.029], [0.045, 0.01, -0.085, 0.023]] as const).forEach(([x, y, z, r], i) => tiles.push({ b: tail[i ? 1 : 0], p: i ? [x - 0.03, y + 0.025, z + 0.07] : [x, y, z], nn: [0, 0.8, -0.75], r }));
    const golds = ["#ffa30f", "#ff960a", "#ffbe26", "#f08205"];
    tiles.forEach((c, i) => {
      const v = (i + 0.5) / tiles.length, y = 1 - 2 * v, h = Math.sqrt(1 - y * y), a = i * 2.39996;
      const nb: Vec = [Math.cos(a) * h, y, Math.sin(a) * h], rb = 0.128;
      const to = place([TUCK.x + nb[0] * rb, TUCK.y + nb[1] * rb, TUCK.z + nb[2] * rb], facing(nb[0], nb[1] - 0.3 * h, nb[2]), 1).scale(new Vector3().setScalar((0.04 / c.r) * 1.14));
      const g = golds[Math.floor(wobble(i) * 4)];
      rig.add("gloss", coin(c.r, 0.013, seg), (p, _n, o) => { const d = Math.hypot(p.x, p.z) / c.r; o.set(g); if (d > 0.66 && d < 0.7) o.multiplyScalar(0.8); else if (d < 0.1 || d > 0.76) o.lerp(new Color("#ffdf6a"), 0.45); }, c.b, { p: c.p, r: facing(...c.nn), to });
    });
  });
  const motes = new Motes(4);
  return {
    rig, motes, seat: "shoulder", stride: 8,
    update(_dt, t, go, step) {
      const c = (t + 5) % 11, ballUp = smooth(7.2, 7.6, c) * smooth(10.2, 9.75, c), busy = clamp01(go / 1.5), free = 1 - ballUp;
      rig.curl = ballUp;
      const b = Math.sin(t * 2.6), look = glance(t, 2.1, 51), shut = blink(t);
      roll.position.y = TUCK.y - ballUp * 0.012 + Math.abs(Math.sin(t * 9)) * 0.022 * ballUp + Math.abs(Math.sin(step)) * 0.012 * busy;
      roll.rotation.set(smooth(7.25, 9.7, c) * TAU * 2 * (c < 10.4 ? 1 : 0), 0, Math.sin(t * 23) * 0.09 * ballUp + b * 0.02 * free);
      body.scale.set(1 + b * 0.012 * free, 1 - b * 0.012 * free, 1 + b * 0.012 * free);
      const sniff = smooth(0.55, 0.6, (t * 0.4) % 1) * smooth(0.95, 0.88, (t * 0.4) % 1);
      head.rotation.set((-0.05 - sniff * 0.14 + b * 0.02) * free, look * 0.55 * free, glance(t, 3.1, 14) * 0.2 * free);
      nose.rotation.set((Math.sin(t * 17) * 0.14 * sniff - 0.1 * sniff) * free, Math.sin(t * 11) * 0.12 * sniff * free, 0);
      ears.forEach((e, i) => { e.rotation.z = both[i] * (-0.1 + Math.sin(t * 3 + i * 2) * 0.1 + Math.sin(t * 28) * 0.12 * sniff) * free; });
      arms.forEach((a, i) => { a.rotation.x = (Math.sin(t * 7 + i * 1.4) * 0.16 * (0.3 + sniff) + Math.sin(step + i * Math.PI) * 0.4 * busy) * free; });
      tail[0].rotation.y = (Math.sin(t * 2.4) * 0.25) * free; tail[1].rotation.y = Math.sin(t * 2.4 - 0.8) * 0.3 * free;
      eyes.forEach((e) => { setLid(e, shut * free, 0); e.lid.rotation.x *= free; e.ball.rotation.y = look * 0.14 * free; });
      for (let i = 0; i < 4; i++) { const l = (t * 0.55 + i * 0.25) % 1, a = Math.floor(t * 0.55 + i * 0.25) * 2.4 + i; motes.set(i, STAR, Math.sin(a) * 0.12, 0.09 + ((i * 0.37 + a) % 1) * 0.2, Math.cos(a) * 0.1 + 0.05, 0.055 * Math.sin(l * Math.PI), "#fff0b8", 0.55 + ballUp * 0.45, a); }
    },
  };
}

function dragon(q: Quality): Parts {
  const rig = new Rig("pet-dragon", q), n = (x: number) => rig.n(x);
  rig.detail = 0.9;
  const root = rig.bone(null, 0, 0, 0), body = rig.bone(root, 0, 0.07, -0.01), head = rig.bone(body, 0, 0.285, 0.02), jaw = rig.bone(head, 0, 0.318, 0.1);
  const eyes = both.map((s) => eyeBones(rig, head, s * 0.082, 0.405, 0.118)), wings = both.map((s) => rig.bone(body, s * 0.085, 0.235, -0.095)), arms = both.map((s) => rig.bone(body, s * 0.092, 0.222, 0.05)), legs = both.map((s) => rig.bone(root, s * 0.085, 0.09, 0.01)), fins = both.map((s) => rig.bone(head, s * 0.145, 0.385, -0.01));
  const tail: Bone[] = []; for (let i = 0; i < 4; i++) tail.push(rig.bone(tail[i - 1] ?? body, 0, 0.105 - i * 0.012 + (i === 3 ? 0.04 : 0), -0.11 - i * 0.07));
  const hide = fade("#e8443f", "#ff8f4a", -0.13, 0.13), belly = "#ffd76e", gold = fade("#e8912c", "#ffd45a", 0, 0.07);
  rig.model(() => {
    rig.add("matte", sculpt(ball(1, n(28)), (p) => { const v = (p.y + 1) / 2; p.set(p.x * (0.142 - 0.046 * v * v), p.y * 0.142, p.z * (0.138 - 0.05 * v)); }), hide, body, { p: [0, 0.092, 0] });
    // Warm belly plates, stacked like buttered toast.
    [[0.19, 0.056], [0.145, 0.074], [0.098, 0.086], [0.05, 0.08]].forEach(([y, w], i) => rig.add("matte", ball(1, n(15), w, 0.032, 0.036), i % 2 ? "#ffc14a" : belly, body, { p: [0, y - 0.012, [0.066, 0.092, 0.108, 0.104][i]], r: [0.12 - i * 0.12, 0, 0] }));
    rig.add("matte", sculpt(ball(0.155, n(30)), (p) => { p.x *= 1.1; p.y *= 0.92; if (p.z > 0) p.z *= 0.95; }), hide, head, { p: [0, 0.098, 0] });
    // Short round muzzle, two teapot nostrils.
    rig.add("matte", sculpt(ball(1, n(22)), (p) => { p.set(p.x * 0.096, p.y * 0.056 + (p.z > 0 ? p.z * 0.01 : 0), p.z * 0.09); }), fade("#ff7d48", "#ffb067", -0.04, 0.05), head, { p: [0, 0.058, 0.125] });
    for (const s of both) { rig.add("matte", ring(0.013, 0.0075, 10, 5), "#ffc07a", head, { p: [s * 0.036, 0.095, 0.187], r: [-0.55, s * 0.35, 0] }); rig.add("matte", ball(0.011, 7, 1, 1, 0.5), "#8f1f3d", head, { p: [s * 0.036, 0.095, 0.186], r: [-0.55, s * 0.35, 0] }); rig.add("matte", ball(0.031, n(10), 1, 0.7, 0.35), "#ff6f86", head, { p: [s * 0.135, 0.056, 0.092], r: [0, s * 0.95, 0] }); }
    rig.add("matte", ball(1, n(16), 0.074, 0.026, 0.074), fade("#ffc67a", "#ff8f4a", -0.02, 0.02), jaw, { p: [0, -0.012, 0.016] });
    rig.add("lit", ball(1, n(10), 0.052, 0.012, 0.052), "#3bff94", jaw, { p: [0, 0.01, 0.02] });
    for (const s of both) rig.add("gloss", taper([[0, 0, 0], [0, 0.02, 0.003]], [0.0085, 0.002], 3, 6), "#fff8e2", jaw, { p: [s * 0.045, 0.004, 0.066] });
    eyes.forEach((e, i) => { eyeModel(rig, e, 0.064, { white: "#fff6e0", iris: ["#0c8f6a", "#7dffb0"], irisSize: 1.06, pupilSize: 0.72, slim: 0.86, lid: "#ff8248", yaw: both[i] * 0.12 }); });
    // One horn came in late.
    for (const s of both) { const k = s > 0 ? 1 : 0.68; rig.add("gloss", taper([[0, 0, 0], [s * 0.012, 0.04, -0.012], [s * 0.004, 0.078, -0.04]], [0.029, 0.023, 0.009], 8, n(10)), gold, head, { p: [s * 0.068, 0.218, -0.028], s: k }); rig.add("gloss", ring(0.026 * k, 0.006, 12, 5), "#ffa30f", head, { p: [s * 0.07, 0.226, -0.03], r: [Math.PI / 2 - 0.2, 0, 0] }); }
    const membrane = (s: number, w: number, h: number) => { const sh = new Shape(); sh.moveTo(0, -0.02); sh.quadraticCurveTo(w * 0.2, h * 0.75, w * 0.62, h); sh.quadraticCurveTo(w * 0.72, h * 0.72, w, h * 0.6); sh.quadraticCurveTo(w * 0.78, h * 0.4, w * 0.92, h * 0.08); sh.quadraticCurveTo(w * 0.6, h * 0.14, w * 0.55, -h * 0.22); sh.quadraticCurveTo(w * 0.3, -h * 0.02, 0, -0.02); return cutout(sh, 0.006, 0.006, n(7), 1).scale(s, 1, 1); };
    const web = (s: number, w: number): Paint => { const a = new Color("#6a35d8"), b = new Color("#ff8fcf"); return (p, _nn, o) => { o.copy(a).lerp(b, smooth(0, w, p.x * s)); }; };
    wings.forEach((b, i) => {
      const s = both[i];
      rig.add("matte", s < 0 ? inward(membrane(s, 0.21, 0.17)) : membrane(s, 0.21, 0.17), web(s, 0.2), b);
      ([[0.13, 0.17], [0.21, 0.102], [0.193, 0.014]] as const).forEach(([x, y], k) => rig.add("matte", taper([[0, 0, 0], [s * x * 0.45, y * 0.65 + 0.012, 0.004], [s * x, y, 0]], [0.018 - k * 0.003, 0.011, 0.007], 8, n(7)), "#ff7446", b));
      rig.add("gloss", ball(0.012, 7), "#ffb01c", b, { p: [s * 0.13, 0.175, 0] });
    });
    fins.forEach((b, i) => { const s = both[i], g = membrane(s, 0.095, 0.075); rig.add("matte", s < 0 ? inward(g) : g, web(s, 0.09), b, { r: [0, s * 0.5, s * -0.12] }); });
    arms.forEach((b, i) => { const s = both[i]; rig.add("matte", taper([[0, 0, 0], [s * 0.03, -0.035, 0.03], [s * 0.012, -0.045, 0.07]], [0.03, 0.026, 0.024], 7, n(10)), "#ff7446", b); for (let k = -1; k <= 1; k++) rig.add("gloss", ball(0.0095, 6, 1, 1, 1.4), "#ffd45a", b, { p: [s * 0.012 + k * 0.014, -0.05, 0.092] }); });
    legs.forEach((b, i) => { const s = both[i]; rig.add("matte", ball(0.068, n(14), 0.9, 1, 1), "#f25c42", b, { p: [s * 0.01, -0.012, 0] }); rig.add("matte", ball(0.056, n(14), 1, 0.62, 1.4), "#ff8248", b, { p: [s * 0.018, -0.056, 0.05], r: [0, s * 0.28, 0] }); for (let k = -1; k <= 1; k++) rig.add("gloss", ball(0.0145, 7, 1, 1, 1.2), "#ffd45a", b, { p: [s * 0.04 + k * 0.03, -0.068, 0.118 - Math.abs(k) * 0.008] }); });
    const base: Vec[] = [[0, 0.0, 0.05], [0, -0.004, 0], [0, -0.018, -0.07], [0, -0.022, -0.145], [0, 0.01, -0.21], [0, 0.06, -0.235]];
    rig.add("matte", taper(base, [0.088, 0.078, 0.058, 0.04, 0.025, 0.014], n(24), n(13)), "#f25c42", { chain: tail, along: (p) => (-0.11 - p.z) / 0.07 });
    // The tail ends in a flame-shaped leaf, very nearly lit.
    rig.add("matte", leaf(0.125, 0.052, 0.022, n(13), 0.1), fade("#6a35d8", "#ff8fcf", 0, 0.12), tail[3], { p: [0, 0.012, -0.02], r: [-0.2, 0.0, 0] });
    // Plump back fins.
    ([[head, 0.243, -0.055, 0.8, -0.5], [head, 0.185, -0.125, 1, -1.1], [body, 0.19, -0.1, 0.95, -1.2], [body, 0.125, -0.135, 0.95, -1.45], [tail[1], 0.034, 0.0, 0.7, -0.8], [tail[2], 0.022, -0.01, 0.5, -0.6]] as const).forEach(([b, y, z, s, r]) => rig.add("matte", ball(0.044, n(10), 0.36, 1.3, 1), "#7f45e0", b, { p: [0, y, z], r: [r, 0, 0], s }));
  });
  const motes = new Motes(12), green = new Color("#12dc42"), pale = new Color("#7dff3a");
  return {
    rig, motes, seat: "ground", stride: 9,
    update(_dt, t, go, step) {
      const busy = clamp01(go / 1.2), b = Math.sin(t * 2.3), look = glance(t, 2.4, 71), shut = blink(t);
      const c = (t + 2.6) % 5.2, swell = smooth(3.0, 3.9, c) * smooth(4.02, 3.95, c), hic = smooth(3.95, 4.02, c) * Math.exp(-Math.max(0, c - 4.02) * 5), open = smooth(3.95, 4.0, c) * smooth(4.65, 4.35, c);
      root.position.y = hic * 0.035 + Math.abs(Math.sin(step)) * 0.018 * busy; root.rotation.z = Math.sin(step) * 0.09 * busy;
      const sw = 1 + b * 0.014 + swell * 0.09; body.scale.set(sw, 1 + hic * 0.09 - swell * 0.03, sw); body.rotation.x = -swell * 0.08 + hic * 0.05 + busy * 0.08;
      head.rotation.set(-swell * 0.2 - hic * 0.24 + b * 0.02, look * 0.45 * (1 - open), glance(t, 3.4, 12) * 0.2); jaw.rotation.x = 0.06 + open * 0.62;
      eyes.forEach((e, i) => { setLid(e, Math.max(shut, swell * 0.4) * (1 - open) - open * 0.2, both[i] * 0.1); e.ball.rotation.y = look * 0.16; });
      wings.forEach((w, i) => { const f = Math.sin(t * (busy > 0.1 ? 17 : 3.1)); w.rotation.set(0, both[i] * (0.42 - f * 0.12 - hic * 0.5), both[i] * (0.02 + f * (0.1 + busy * 0.32) + hic * 0.55)); });
      fins.forEach((f, i) => { f.rotation.z = both[i] * (Math.sin(t * 2.7 + i) * 0.08 + hic * 0.5 - swell * 0.35); });
      arms.forEach((a, i) => { a.rotation.x = Math.sin(t * 2.3 + i) * 0.08 - hic * 0.7 + Math.sin(step + i * Math.PI) * 0.3 * busy; });
      legs.forEach((l, i) => { l.rotation.x = Math.sin(step + i * Math.PI) * 0.6 * busy; l.position.y = 0.09 + Math.max(0, Math.cos(step + i * Math.PI)) * 0.03 * busy; });
      tail.forEach((s, i) => { s.rotation.y = 0.42 + Math.sin(t * 2 - i * 0.6) * (0.14 + i * 0.07); s.rotation.x = Math.sin(t * 1.4 - i) * 0.03 + hic * 0.12; });
      rig.lit.color.setScalar(0.5 + open * 1.3);
      // A hiccup: a fat curl of fire, then a few embers that got away.
      for (let i = 0; i < 9; i++) { const l = clamp01((c - 4 - i * 0.035) / (0.55 + i * 0.03)), on = l > 0 && l < 1 ? 1 : 0; motes.set(i, FLAME, Math.sin(i * 2.4) * 0.11 * l, 0.335 + hicRise(l) + Math.cos(i * 1.7) * 0.05 * l, 0.2 + l * (0.12 + i * 0.027), (0.035 + 0.07 * Math.sin(Math.min(1, l * 1.25) * Math.PI)) * (1 - i * 0.05), i % 3 ? green : pale, on * (1 - l * l), Math.sin(i * 5) * 0.4); }
      motes.set(9, GLOW, 0, 0.34, 0.24, 0.26, green, open * 0.32);
      for (let i = 10; i < 12; i++) { const l = (t * 0.35 + i * 0.5) % 1; motes.set(i, DUST, both[i - 10] * 0.036, 0.39 + l * 0.12, 0.205 + l * 0.05, 0.016 * Math.sin(l * Math.PI), "#d9c9ff", 0.35 * (1 - l)); }
    },
  };
}
const hicRise = (l: number) => l * l * 0.16;
/** Mirrored extrusions come out inside-out; turn them back. */
function inward(g: ReturnType<typeof cutout>) {
  const p = g.attributes.position, a = new Vector3(), b = new Vector3();
  for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i + 1); b.fromBufferAttribute(p, i + 2); p.setXYZ(i + 1, b.x, b.y, b.z); p.setXYZ(i + 2, a.x, a.y, a.z); }
  g.computeVertexNormals();
  return g;
}

function moonMoth(q: Quality): Parts {
  const rig = new Rig("pet-moonmoth", q), n = (x: number) => rig.n(x);
  const root = rig.bone(null, 0, 0, 0), body = rig.bone(root, 0, 0, 0), head = rig.bone(body, 0, 0.075, 0.02), belly = rig.bone(body, 0, -0.03, 0);
  const fore = both.map((s) => rig.bone(body, s * 0.032, 0.045, -0.012)), hind = both.map((s) => rig.bone(body, s * 0.03, -0.012, -0.02)), feel = both.map((s) => rig.bone(head, s * 0.024, 0.142, 0.03)), eyes = both.map((s) => eyeBones(rig, head, s * 0.041, 0.099, 0.062));
  // Panes are drawn on a fan of veins: [angle, reach] outlines, cut into bands.
  const wing = (b: Bone, s: number, from: number, to: number, reach: (v: number) => number, ribs: number, bands: readonly number[], colors: readonly string[]) => {
    const at = (v: number, k: number) => { const a = mix(from, to, v) + Math.sin(k * Math.PI) * 0.06, r = reach(v) * k; return new Vector2(Math.cos(a) * r, Math.sin(a) * r); };
    const outline: Vector2[] = [new Vector2(0, 0)]; const steps = n(30); for (let i = 0; i <= steps; i++) outline.push(at(i / steps, 1.045));
    const lead = cutout(new Shape(outline), 0.004, 0.0045, 1, 1);
    rig.add("matte", s < 0 ? inward(lead.scale(-1, 1, 1)) : lead, "#2a1766", b);
    for (let i = 0; i < ribs; i++) for (let j = 0; j < bands.length - 1; j++) {
      const k0 = bands[j], k1 = bands[j + 1], pad = 0.0052, cell: Vector2[] = [], m = q === 0 ? 2 : 4;
      const mid = at((i + 0.5) / ribs, (k0 + k1) / 2);
      const inset = (v: number, k: number) => { const r = reach(v) * k, dv = pad / Math.max(0.02, r * Math.abs(to - from)), dk = pad / reach(v); return at(Math.min((i + 1) / ribs - dv, Math.max(i / ribs + dv, v)), Math.min(k1 - dk, Math.max(k0 + dk, k))); };
      for (let e = 0; e <= m; e++) cell.push(inset((i + e / m) / ribs, k1 - (e === 0 || e === m ? 0.045 : 0)));
      for (let e = 0; e <= m; e++) cell.push(inset((i + 1 - e / m) / ribs, k0 + (e === 0 || e === m ? 0.03 : 0)));
      const face = new Shape(cell.reverse());
      const a = new Color(colors[j % colors.length]), c = new Color(colors[(j + 1) % colors.length]), lift = 0.82 + wobble(i * 7 + j * 3 + ribs) * 0.4;
      const glass: Paint = (p, _nn, o) => { const d = clamp01(Math.hypot(p.x, p.y) / reach(0.5)); o.copy(a).lerp(c, smooth(k0, k1, d)).multiplyScalar(lift * (1 + 0.35 * smooth(0.03, -0.03, Math.hypot(p.x * s - mid.x, p.y - mid.y) - 0.02))); };
      for (const side of both) { const g = new ShapeGeometry(face, 1); if (s * side < 0) g.scale(-1, 1, 1); if (side < 0) g.rotateY(Math.PI); g.translate(0, 0, side * 0.0075); rig.add("lit", s * side < 0 ? turnOver(g) : g, glass, b); }
    }
  };
  rig.model(() => {
    const fur: Paint = (p, nn, o) => { o.set("#a98cf2").lerp(new Color("#fff6ff"), smooth(-0.7, 0.6, nn.y + Math.sin(Math.atan2(p.x, p.z) * 9) * 0.15)); };
    fore.forEach((b, i) => wing(b, both[i], -0.1, 1.08, (v) => 0.345 + 0.05 * smooth(0.45, 0.85, v) - 0.075 * smooth(0.86, 1, v) - 0.03 * smooth(0.12, 0, v) + 0.011 * Math.abs(Math.sin(v * Math.PI * 5)), 5, [0.13, 0.44, 0.74, 1], ["#1238ff", "#00a8f0", "#6a35ff", "#ff3fb8"]));
    hind.forEach((b, i) => wing(b, both[i], -1.42, -0.26, (v) => 0.2 + 0.1 * Math.exp(-Math.pow((v - 0.22) / 0.16, 2)) + 0.012 * Math.abs(Math.sin(v * Math.PI * 4)), 4, [0.18, 0.6, 1], ["#5a1fff", "#00c9a0", "#ffb020"]));
    // A crescent moon leaded into each forewing.
    fore.forEach((b, i) => {
      const s = both[i], x = s * 0.225, y = 0.118;
      rig.add("matte", ball(0.054, n(20), 1, 1, 0.26), "#1d1050", b, { p: [x, y, 0] });
      for (const side of both) { const sh = new Shape(); sh.absarc(0, 0, 0.044, -1.9, 1.9, false); sh.absarc(0.021 * 1, 0, 0.0445, 2.02, -2.02, true); const g = new ShapeGeometry(sh, n(9)); if (side < 0) g.rotateY(Math.PI); rig.add("lit", g, fade("#ffb84a", "#fff3b8", -0.03, 0.03), b, { p: [x, y, side * 0.0152], r: [0, 0, s * side > 0 ? 2.6 : 0.5] }); }
    });
    // Body like a powder puff.
    rig.add("matte", sculpt(taper([[0, 0.03, 0], [0, -0.05, 0.002], [0, -0.12, 0.012], [0, -0.17, 0.03]], [0.046, 0.05, 0.036, 0.013], n(24), n(14)), (p) => { const k = 1 + 0.07 * Math.sin(p.y * 170); p.x *= k; p.z = (p.z - 0.01) * k + 0.01; }), (p, _nn, o) => { o.set(Math.sin(p.y * 85) > 0 ? "#ffe9b8" : "#b79bff"); }, belly, { p: [0, 0.02, 0] });
    rig.add("matte", sculpt(ball(0.062, n(20)), (p) => { const a = Math.atan2(p.x, p.z); const k = 1 + 0.07 * Math.sin(a * 9 + p.y * 40); p.x *= k * 1.12; p.z *= k; p.y *= 0.82; }), fur, body, { p: [0, 0.035, 0.008] });
    rig.add("matte", ball(0.068, n(22), 1.1, 0.95, 0.95), fade("#cdb4ff", "#fffaff", -0.05, 0.03), head, { p: [0, 0.024, 0.008] });
    eyes.forEach((e, i) => eyeModel(rig, e, 0.034, { white: "#241056", iris: ["#241056", "#6a5cff"], irisSize: 1.25, pupilSize: 0.7, lid: "#e6d6ff", yaw: both[i] * 0.35, glint: 1.35 }));
    for (const s of both) rig.add("matte", ball(0.013, 8, 1, 0.65, 0.4), "#ff9fd0", head, { p: [s * 0.045, -0.009, 0.064], r: [0, s * 0.6, 0] });
    feel.forEach((b, i) => {
      const s = both[i], stem: Vec[] = [[0, 0, 0], [s * 0.022, 0.046, 0.012], [s * 0.064, 0.077, 0.02], [s * 0.098, 0.067, 0.022]];
      rig.add("matte", taper(stem, [0.0065, 0.006, 0.0055, 0.004], 12, 5), "#ffd36b", b);
      ([[0.02, 0.043, 0.3], [0.038, 0.062, 0.1], [0.058, 0.073, -0.2], [0.078, 0.074, -0.5]] as const).forEach(([x, y, r], k) => { for (const d of both) rig.add("matte", taper([[0, 0, 0], [0, d * (0.03 - k * 0.003), 0.004]], [0.006, 0.003], 3, 5), "#fff0d2", b, { p: [s * x, y, 0.016], r: [0, 0, s * r] }); });
      rig.add("lit", ball(0.0105, 8), "#ffe9a0", b, { p: [s * 0.1, 0.064, 0.022] });
    });
    for (const s of both) for (let k = 0; k < 2; k++) rig.add("matte", taper([[0, 0, 0], [s * 0.012, -0.022, 0.018], [s * 0.004, -0.036, 0.022]], [0.0095, 0.0085, 0.008], 4, 6), "#7a5ae0", body, { p: [s * 0.026, 0.008 - k * 0.03, 0.05 - k * 0.008] });
  });
  const motes = new Motes(14), moon = new Color("#5f7dff");
  return {
    rig, motes, seat: "air", stride: 4,
    update(_dt, t, go) {
      const busy = clamp01(go / 1.5), w = t * 4.4, f = Math.sin(w), glide = smooth(0.62, 0.72, (t * 0.12) % 1) * smooth(0.98, 0.9, (t * 0.12) % 1) * (1 - busy);
      const flap = mix(0.5 - f * 0.44, 0.16 + Math.sin(t * 1.4) * 0.06, glide);
      root.position.set(Math.sin(t * 0.8) * 0.03, Math.sin(w + 1.1) * 0.018 * (1 - glide) + Math.sin(t * 1.1) * 0.03, 0); root.rotation.set(-0.1 + busy * 0.4, Math.sin(t * 0.6) * 0.12, Math.sin(t * 0.8) * 0.08);
      fore.forEach((b, i) => { b.rotation.set(-0.05, both[i] * flap, both[i] * (0.06 - f * 0.05 * (1 - glide))); });
      hind.forEach((b, i) => { b.rotation.set(0.04, both[i] * (mix(0.5 - Math.sin(w - 0.55) * 0.4, 0.2, glide)), both[i] * -Math.sin(w - 0.5) * 0.05); });
      belly.rotation.x = 0.1 + Math.sin(w + 2) * 0.09; head.rotation.set(Math.sin(t * 1.3) * 0.05, glance(t, 2.8, 91) * 0.35, glance(t, 3.9, 17) * 0.2);
      feel.forEach((b, i) => { b.rotation.set(Math.sin(t * 2.1 + i) * 0.12, 0, both[i] * Math.sin(t * 1.7 + i * 0.8) * 0.12); });
      const shut = blink(t); eyes.forEach((e) => setLid(e, shut));
      rig.lit.color.setScalar(0.92 + Math.sin(t * 1.8) * 0.14);
      motes.set(0, GLOW, -0.18, 0.06, -0.05, 0.28, moon, 0.2); motes.set(1, GLOW, 0.18, 0.06, -0.05, 0.28, moon, 0.2);
      for (let i = 2; i < 14; i++) { const l = (t * 0.3 + i / 12) % 1, a = i * 2.4 + Math.floor(t * 0.3 + i / 12) * 1.7; motes.set(i, i % 3 ? DUST : STAR, Math.sin(a) * (0.12 + 0.2 * wobble(i)), 0.02 - l * 0.34, Math.cos(a) * 0.1 - busy * l * 0.4, (i % 3 ? 0.0085 : 0.042) * Math.sin(l * Math.PI), i % 2 ? "#ffe9a0" : "#a8d8ff", 0.95); }
    },
  };
}
function turnOver(g: ShapeGeometry) {
  const ix = g.index;
  if (ix) for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); }
  g.computeVertexNormals();
  return g;
}


const MAKERS: Record<string, (q: Quality) => Parts> = { "pet-owl": owl, "pet-cat": cat, "pet-toad": toad, "pet-clinkling": clinkling, "pet-dragon": dragon, "pet-moonmoth": moonMoth };
export function makePet(id: string, q: Quality): Prop {
  const p = (MAKERS[id] ?? owl)(q), object = p.rig.object, offset = p.rig.phase;
  if (p.motes) object.add(p.motes.mesh);
  object.name = id;
  let want = 0, go = 0, step = 0;
  const update = (dt: number, t: number) => { go += (want - go) * Math.min(1, dt * 8); step += dt * p.stride * Math.min(1.7, 0.35 + go * 0.5) * (go > 0.03 ? 1 : 0); p.update(dt, t + offset, go, step); p.motes?.flush(); };
  update(0, 0);
  return { object, seat: p.seat, update, speed(v) { want = Math.max(0, v); }, dispose() { p.motes?.dispose(); p.rig.dispose(); } };
}
