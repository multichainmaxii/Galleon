/** Corvina Pennyfeather, magpie, who keeps the ledgers at the end of the lane. Feet at the origin, facing +Z, about 1.45 m to the crown. */
import { CatmullRomCurve3, Group, Vector3 } from "three";
import type { Actor, Quality } from "../contracts";
import { at, Bag, ball, block, C, chain, clamp, disposeTree, fabric, lathe, patch, plume, ring, rod, segsFor, smooth, solid, Spring, stray, sweep, type P3 } from "./kit";

export type Corvina = Actor & { bow(): void; cheer(): void };
const BLACK = "#1b1d23", BLUE = "#1d222c", GREEN = "#1b2226", WHITE = "#d2cab8", CLOTH = "#2f2220", LINING = "#1f1614", BILL = "#8a7446";
/** The line of her body from the root of the tail, over the hips and breast, to the neck; with half-width and half-depth at each point. */
const SPINE: readonly P3[] = [[0, 0.5, -0.3], [0, 0.58, -0.16], [0, 0.74, 0.0], [0, 0.93, 0.055], [0, 1.09, 0.03], [0, 1.2, 0.015]];
const WIDE = [0.05, 0.165, 0.225, 0.215, 0.145, 0.095], DEEP = [0.045, 0.15, 0.205, 0.2, 0.14, 0.095];
const spine = new CatmullRomCurve3(SPINE.map((p) => new Vector3(...p)), false, "centripetal");
const along = (list: readonly number[], u: number) => { const k = clamp(u) * (list.length - 1), i = Math.min(list.length - 2, Math.floor(k)), f = k - i, s = f * f * (3 - 2 * f); return list[i] + (list[i + 1] - list[i]) * s; };
const c0 = new Vector3(), t0 = new Vector3(), f0 = new Vector3();
/** A point on her skin: u from tail to neck, a round from the front; `off` stands clear of it. */
function skin(u: number, a: number, off: number, out: Vector3) {
  spine.getPoint(clamp(u), c0); spine.getTangent(clamp(u), t0); f0.set(0, -t0.z, t0.y).normalize(); if (f0.z < 0) f0.negate();
  return out.copy(c0).addScaledVector(f0, Math.cos(a) * (along(DEEP, u) + off)).setX(Math.sin(a) * (along(WIDE, u) + off));
}
/** Where a feather sits on her, lying back towards the tail. */
const lie = (u: number, a: number, off: number, lift: number) => { const p = skin(u, a, off, new Vector3()), pitch = Math.atan2(t0.z, t0.y); return at(p.x, p.y, p.z, 0, 0, 0).multiply(at(0, 0, 0, pitch * Math.cos(a), a, 0)).multiply(at(0, 0, 0, -lift)); };

/** Folded wing, hung from the shoulder: small coverts, a white flash, then long secondaries and primaries, each a real feather. */
function wing(side: 1 | -1, q: Quality) {
  const b = new Bag(), n = segsFor(q), out = side * Math.PI / 2;
  b.add(sweep([[0, 0.02, 0.03], [side * 0.035, -0.12, 0.03], [side * 0.03, -0.3, -0.01], [side * 0.012, -0.44, -0.06]], (u) => 0.1 - u * 0.05, (u) => 0.045 - u * 0.02, { seg: n(8), rad: n(10, 6), up: [side, 0, 0] }), BLACK, null, "fur");
  const row = (count: number, y: number, z0: number, z1: number, len: number, w: number, color: (i: number) => string, layer: number, sweepBack: number) => { for (let i = 0; i < count; i++) { const k = count === 1 ? 0.5 : i / (count - 1); b.add(plume(len * (1 + k * 0.25), w, 0.6, q ? 5 : 3), color(i), at(side * (0.052 - k * 0.012 + layer * 0.006 + (count - i) * 0.0012), y - k * 0.05, z0 + (z1 - z0) * k, 0, out, 0).multiply(at(0, 0, 0, 0.05, 0, side * -(0.08 + k * sweepBack))), "fur"); } };
  row(6, -0.2, 0.06, -0.09, 0.44, 0.075, (i) => (i % 2 ? BLUE : BLACK), 0, 0.3);
  row(6, -0.16, 0.09, -0.08, 0.3, 0.075, (i) => (i % 2 ? GREEN : BLUE), 1, 0.24);
  row(5, -0.06, 0.09, -0.05, 0.2, 0.07, () => WHITE, 2, 0.18);
  for (let r = 0; r < (q ? 3 : 2); r++) row(6 - r, 0.02 - r * -0.035, 0.085 - r * 0.012, -0.06 + r * 0.02, 0.13 - r * 0.02, 0.06, (i) => ((i + r) % 3 ? BLACK : BLUE), 3 + r, 0.12);
  return b;
}

export function makeCorvina(q: Quality): Corvina {
  const n = segsFor(q), v = new Vector3(), legs = new Bag(), body = new Bag(), head = new Bag(), lids = new Bag();
  // ---- legs: scaled black shanks, four toes, claws
  for (const s of [-1, 1]) {
    legs.add(sweep([[s * 0.095, 0.62, -0.03], [s * 0.1, 0.44, -0.015], [s * 0.1, 0.33, -0.04]], (u) => 0.075 - u * 0.045, (u) => 0.085 - u * 0.05, { seg: 6, rad: n(10, 6) }), BLACK, null, "fur"); for (let i = 0; i < 7; i++) legs.add(plume(0.12, 0.06), i % 2 ? BLACK : BLUE, at(s * 0.1 + Math.sin(i * 0.9) * 0.045, 0.46, -0.02 + Math.cos(i * 0.9) * 0.05, -0.12, i * 0.9), "fur");
    legs.add(sweep([[s * 0.1, 0.36, -0.035], [s * 0.102, 0.2, -0.015], [s * 0.105, 0.035, 0.01]], 0.017, 0.02, { seg: 6, rad: 7 }), BILL, null, "leather", 1.5); for (let i = 0; i < (q ? 7 : 0); i++) legs.add(ring(0.0185, 0.0035, 8, 3), "#2b2a28", at(s * 0.102, 0.08 + i * 0.037, 0.003 - i * 0.004, Math.PI / 2), "leather", 1.4);
    for (const a of [-0.5, 0, 0.5, Math.PI]) { const l = a > 1 ? 0.085 : 0.13, X = s * 0.105 + Math.sin(a + s * 0.15), Z = Math.cos(a + s * 0.15), sx = X - s * 0.105; legs.add(sweep([[s * 0.105, 0.032, 0.01], [s * 0.105 + sx * l * 0.5, 0.03, 0.01 + Z * l * 0.5], [s * 0.105 + sx * l, 0.013, 0.01 + Z * l], [s * 0.105 + sx * (l + 0.035), 0.002, 0.01 + Z * (l + 0.035)]], (u) => 0.0155 * (1 - u * 0.75), (u) => 0.014 * (1 - u * 0.7), { seg: 6, rad: 6, up: [0, 1, 0.01] }), BILL, null, "leather", 1.5); }
  }
  // ---- body, then feathers over it: white belly, black breast and back
  for (const [a0, a1, c] of [[-1.45, 1.45, "#8f8a7e"], [1.45, Math.PI * 2 - 1.45, BLACK]] as const) body.add(patch((a, u, o) => { skin(u, a0 + a * (a1 - a0), 0, o); }, n(14, 8), n(18, 10), false), c, null, "fur");
  const rows = [8, 12, 16][q], round = [12, 16, 20][q], fl = plume(0.1, 0.066, 0.45, q === 2 ? 3 : 2);
  for (let r = 0; r < rows; r++) for (let i = 0; i < round; i++) {
    const u = 0.98 - (r / rows) * 0.9, a = ((i + (r % 2) * 0.5) / round) * Math.PI * 2, f = Math.abs(a > Math.PI ? a - Math.PI * 2 : a), white = f < 1.2 && u < 0.66; if (f < 1.5 && u > 0.3 && u < 0.74 && f > 0.35) continue; // the waistcoat covers these
    body.add(fl, white ? WHITE : [BLACK, BLUE, GREEN][(i * 7 + r) % 3], lie(u, a, 0.004, 0.13).multiply(at(0, 0, 0, 0, 0, stray(i + r * 31) * 0.12, (0.75 + along(WIDE, u) * 1.6) * (white ? 1.4 : 1.12))), "fur");
  }
  // ---- waistcoat: aged oxblood wool, open at the breast, brass buttons, watch-chain
  for (const s of [1, -1]) {
    const open = (k: number) => 0.03 + Math.pow(smooth(0.35, 1, k), 1.3) * 0.7, edge = (a: number, k: number, off: number, o: Vector3) => { const drop = 0.05 * (1 - smooth(0, 0.3, a)) * (1 - k); return skin(0.3 - drop + k * (0.5 + 0.06 * a), s * (open(k) + (1.72 - open(k)) * a), off + 0.02 + Math.sin(a * 21 + k * 3) * 0.0016, o); };
    body.add(patch((a, k, o) => { edge(a, k, 0, o); }, n(16, 9), n(14, 8), s < 0), CLOTH, null, "cloth"); body.add(patch((a, k, o) => { edge(a, k, -0.006, o); }, n(10, 6), n(8, 5), s > 0), LINING, null, "cloth");
    const line = (f: (k: number, o: Vector3) => void): P3[] => Array.from({ length: 9 }, (_, i): P3 => { f(i / 8, v); return [v.x, v.y, v.z]; }); for (const l of [line((k, o) => edge(0, k, 0.003, o)), line((k, o) => edge(k, 0, 0.003, o)), line((k, o) => edge(1, k, 0.003, o))]) body.add(sweep(l, 0.0065, 0.0065, { seg: n(14, 8), rad: 4 }), "#a07a48", null, "cloth");
    // Seams and darts, stitched; a second pocket lower down; braid round the hem.
    for (const a of [0.42, 0.74]) body.add(sweep(line((k, o) => edge(a + 0.05 * Math.sin(k * 3), k * (a < 0.5 ? 0.8 : 1), 0.0005, o)), 0.0028, 0.0028, { seg: n(12, 7), rad: 3 }), "#2a1413", null, "cloth");
    if (q) for (let i = 0; i < 16; i++) { edge(0.06 + i * 0.058, 0.035, 0.002, v); body.add(block(0.012, 0.0035, 0.004, 0), "#a07a48", at(v.x, v.y, v.z, 0, s * (0.1 + i * 0.095), 0.5), "cloth"); }
    // Lapels turned back over the breast, and a welted pocket.
    body.add(patch((a, k, o) => { edge(a * 0.42 * Math.sin(Math.PI * clamp(0.08 + k * 0.9)), 0.36 + k * 0.64, 0.012 + a * 0.007, o); }, 3, n(10, 6), s < 0), "#33181a", null, "cloth"); const p = at(0, 0, 0); edge(0.5, 0.2, 0.004, v); p.makeTranslation(v.x, v.y, v.z).multiply(at(0, 0, 0, 0.12, s * 0.85, s * 0.08)); body.add(block(0.105, 0.02, 0.008, 0.003), "#33191a", p, "cloth", 1.2);
  }
  for (let i = 0; i < 4; i++) { skin(0.3 + i * 0.075, 0.02, 0.028, v); body.add(lathe([[0, 0.008], [0.012, 0.007], [0.018, 0.012], [0.021, 0.006], [0.018, 0]], 14), C.brass, at(v.x, v.y, v.z, Math.PI / 2 - 0.1), "brass", 1.3); }
  const A = skin(0.41, 0.07, 0.034, new Vector3()), B = skin(0.4, 0.82, 0.03, new Vector3()), M = skin(0.32, 0.42, 0.045, new Vector3()); chain(body, [[A.x, A.y, A.z], [M.x, M.y, M.z], [B.x, B.y, B.z]], q === 2 ? 0.008 : 0.013, C.brass, "brass");
  // White stock at the throat, tied flat.
  for (let i = 0; i < 2; i++) body.add(sweep(Array.from({ length: 9 }, (_, k): P3 => { const a = (k / 8) * Math.PI * 2; skin(0.9 + i * 0.035, a, 0.02, v); return [v.x, v.y, v.z]; }).slice(0, 8), 0.022, 0.012, { seg: n(24, 12), rad: 6, closed: true, up: [0, 0, 1] }), "#a89f8c", null, "cloth"); skin(0.88, 0, 0.032, v); body.add(block(0.04, 0.035, 0.02, 0.008), "#a89f8c", at(v.x, v.y, v.z, 0.1), "cloth"); for (const s of [-1, 1]) body.add(patch((a, k, o) => o.set(s * (0.006 + a * 0.05 * (0.5 + k * 0.7)) + s * k * 0.02, -k * 0.13, 0.01 + Math.sin(a * 5) * 0.005 + k * 0.012), 3, 4, s < 0), "#a89f8c", at(v.x, v.y - 0.01, v.z, -0.08), "cloth");
  // ---- keys on an iron ring at the hip
  const hip = skin(0.33, -1.0, 0.05, new Vector3()), keys = new Group(), kb = new Bag(); kb.add(ring(0.052, 0.005, 20, 5), C.iron, null, "iron", 1.6);
  for (let i = 0; i < 5; i++) { const l = 0.1 + (i % 3) * 0.025; kb.in(at((i - 2) * 0.013, -0.045, (i - 2) * 0.004, 0.05 * i, 0.5 * (i - 2), (i - 2) * 0.2), () => { const c = i % 2 ? C.brass : "#77736a", m = i % 2 ? "brass" as const : "iron" as const; kb.add(ring(0.018, 0.005, 12, 4), c, at(0, -0.018, 0), m); kb.add(rod(0.0052, l, 6), c, at(0, -0.036 - l / 2, 0), m); kb.add(block(0.03, 0.009, 0.006, 0), c, at(0.014, -0.032 - l, 0), m); kb.add(block(0.022, 0.009, 0.006, 0), c, at(0.011, -0.012 - l, 0), m); }); }
  keys.position.copy(hip);
  // ---- tail: long, stepped, green-black, carried low
  const tail = new Group(), tb = new Bag(); for (let i = 0; i < 9; i++) { const f = i - 4; tb.add(plume(0.82 - Math.abs(f) * 0.085, 0.078, 0.55, q ? 7 : 4), Math.abs(f) % 2 ? GREEN : BLUE, at(f * 0.013, 0, -Math.abs(f) * 0.005, 0, Math.PI, f * 0.045), "fur"); } for (let i = 0; i < 6; i++) tb.add(plume(0.2, 0.085), i % 2 ? WHITE : BLACK, at((i - 2.5) * 0.02, 0.03, -0.012, 0.03, Math.PI, (i - 2.5) * 0.1), "fur"); tail.position.set(0, 0.55, -0.27); tail.rotation.x = 0.62;

  // ---- head: feathered skull, long flat-topped bill, monocle
  head.add(ball(0.105, 0.108, 0.122, n(20, 12)), BLACK, at(0, 0.075, 0.018), "fur"); head.add(sweep([[0, -0.07, -0.01], [0, 0.0, 0.0], [0, 0.07, 0.01]], (u) => 0.095 + u * 0.005, (u) => 0.095 + u * 0.01, { seg: 5, rad: n(14, 8) }), BLACK, null, "fur");
  const hf = plume(0.062, 0.042, 0.5, 2); for (let r = 0; r < [4, 6, 8][q]; r++) for (let i = 0; i < 14; i++) { const R = [4, 6, 8][q], k = (r + 0.4) / R, a = ((i + (r % 2) * 0.5) / 14) * Math.PI * 2, el = 1.25 - k * 2.3; if (Math.cos(a) * Math.cos(el) > 0.62) continue; head.add(hf, [BLACK, BLUE, BLACK, GREEN][(i * 5 + r) % 4], at(Math.sin(a) * Math.cos(el) * 0.106, 0.075 + Math.sin(el) * 0.108, 0.018 + Math.cos(a) * Math.cos(el) * 0.123, 0, a).multiply(at(0, 0, 0, -el * 0.9 - 0.12 + (el > 0.6 ? 0.1 : 0))), "fur"); }
  head.add(sweep([[0, 0.078, 0.115], [0, 0.082, 0.2], [0, 0.066, 0.285], [0, 0.036, 0.322]], (u) => 0.036 * (1 - Math.pow(u, 1.6) * 0.86), (u) => 0.03 * (1 - Math.pow(u, 2) * 0.8), { seg: n(12, 7), rad: n(12, 7), up: [0, 1, 0] }), BILL, null, "glaze"); head.add(sweep([[0, 0.044, 0.11], [0, 0.046, 0.19], [0, 0.046, 0.275]], (u) => 0.029 * (1 - u * 0.82), (u) => 0.016 * (1 - u * 0.6), { seg: n(8, 5), rad: n(10, 6), up: [0, 1, 0] }), "#141312", null, "glaze");
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) head.add(plume(0.07, 0.014, 0.8, 2), BLACK, at(s * (0.012 + i * 0.005), 0.1 - i * 0.012, 0.125, -Math.PI / 2 - 0.12, 0, s * -0.12), "fur");
  for (const s of [-1, 1]) { const m = at(s * 0.083, 0.1, 0.078, -0.05, s * 0.86, 0); head.in(m, () => { head.add(ball(0.023, 0.023, 0.014, n(14, 9)), "#1b0f08", at(0, 0, 0), "glaze"); head.add(ring(0.029, 0.008, n(18, 10), 5), "#d2cab8", at(0, 0, 0.003), "leather"); head.add(ball(0.0045, 0.0045, 0.003, 6), "#ffffff", at(0.007, 0.009, 0.0125), "glaze"); }); lids.add(ball(0.0255, 0.0255, 0.0165, 10), "#2a2a2c", m, "leather"); }
  // The monocle sits over her left eye, its cord looped to the waistcoat.
  const mono = at(0.094, 0.1, 0.092, -0.05, 0.86, 0); head.add(ring(0.036, 0.0048, n(26, 14), 6), C.brass, mono, "brass", 1.4); head.add(ring(0.008, 0.0025, 8, 4), C.brass, mono.clone().multiply(at(0.042, -0.012, 0)), "brass"); head.add(sweep([[0.124, 0.085, 0.058], [0.15, 0.0, 0.05], [0.14, -0.11, 0.09], [0.1, -0.2, 0.15]], 0.0028, 0.0028, { seg: n(12, 7), rad: 4 }), C.brass, null, "brass");

  // Black feathers that turn blue and bottle-green as she moves: thin-film colour, only where the feather is dark.
  const coat = fabric("corvina", "", { rim: 0.9, relief: 0.7, paint: 0.15, wetness: 0.15, side: 2 }, { uniforms: { uSheen: { value: 1 } }, light: `{ float dk = smoothstep(.09, .015, dot(diffuseColor.rgb, vec3(.33))) * step(12.5, vMat) * step(vMat, 14.5) * uSheen; float g = saturate(dot(normal, normalize(vViewPosition))); vec3 film = mix(vec3(.03, .10, .34), mix(vec3(.015, .20, .14), vec3(.045, .04, .17), smoothstep(.5, .95, g)), smoothstep(.15, .6, g)); outgoingLight += film * dk * (reflectedLight.directSpecular * 7. + reflectedLight.directDiffuse * 7. + .018 * (1. - g)); }` });
  const root = new Group(), bird = new Group(), torso = new Group(), skull = new Group(), lid = solid(lids, coat), left = new Group(), right = new Group();
  left.add(solid(wing(-1, q), coat)); right.add(solid(wing(1, q), coat)); keys.add(solid(kb, coat)); tail.add(solid(tb, coat)); skull.add(solid(head, coat), lid); torso.add(solid(body, coat), tail, skull, left, right, keys); bird.add(solid(legs, coat), torso); root.add(bird);
  skull.position.set(0, 1.23, 0.02); left.position.set(-0.17, 1.07, 0.0); right.position.set(0.17, 1.07, 0.0);
  root.scale.setScalar(1.3);

  const bend = new Spring(0, 26, 8.5), lift = new Spring(0, 30, 8), ruffle = new Spring(0, 90, 9), yaw = new Spring(0, 60, 11), tilt = new Spring(0, 45, 10), jingle = new Spring(0, 70, 3), CYCLE = 17; let bowFor = 0, cheerFor = 0, was = 0;
  return {
    object: root,
    bow() { bowFor = 1.7; }, cheer() { cheerFor = 2.2; ruffle.v += 2.2; },
    update(dt, t) {
      bowFor = Math.max(0, bowFor - dt); cheerFor = Math.max(0, cheerFor - dt); const c = (t + 3) % CYCLE, waving = (c > 1.5 && c < 4.3) || cheerFor > 0, bowing = !cheerFor && ((c > 8 && c < 10) || bowFor > 0);
      const b = bend.step(bowing ? 1 : 0, dt), w = lift.step(waving ? 1 : 0, dt), r = ruffle.step(0, dt), beat = Math.floor(t * 0.55), breath = Math.sin(t * 1.5);
      // Birds look in glances: a quick turn, then stillness.
      const look = yaw.step((Math.sin(beat * 2.7) * 0.6 + Math.sin(beat * 1.3) * 0.25) * (1 - b) * (waving ? 0.3 : 1), dt), cock = tilt.step(Math.sin(beat * 3.9) * 0.22, dt); jingle.v += (b - was) * 9; was = b; const j = jingle.step(0, dt);
      // Weight shifts to one hip; a bow folds at the hips and the tail lifts to balance it.
      bird.position.x = Math.sin(t * 0.33) * 0.012; bird.rotation.z = Math.sin(t * 0.33) * -0.012; const fold = b * 0.74 + breath * 0.004; torso.position.set(0, 0.55 * (1 - Math.cos(fold)), -0.55 * Math.sin(fold)); torso.rotation.set(fold, look * 0.12, w * -0.035); const puff = 1 + breath * 0.006 + Math.abs(r) * 0.05; torso.scale.set(puff, 1, puff);
      tail.rotation.x = 0.62 + b * 0.35 + r * 0.12 + Math.sin(t * 0.9) * 0.02 + (Math.sin(t * 0.55) > 0.96 ? Math.sin(t * 16) * 0.05 : 0); skull.rotation.set(b * 0.12 + 0.05 - w * 0.08, look, cock * (1 - b)); keys.rotation.set(j * 0.35 - b * 0.7, 0, Math.sin(t * 1.3) * 0.03 + j * 0.2);
      const blink = (t * 0.23) % 1, shut = blink > 0.975 ? 1 - Math.abs((blink - 0.9875) / 0.0125) : 0, k = Math.max(shut, b * 0.8); lid.position.set(0, (1 - k) * 0.012, (1 - k) * -0.022); lid.scale.set(1 - (1 - k) * 0.1, 1, 1);
      // Right wing raised from the shoulder, a slow, courteous wave from the wrist; both open a little in a cheer.
      const both = cheerFor > 0 ? w : 0; right.rotation.set(-b * 0.55 + w * -0.5, w * -0.35, w * (1.95 + Math.sin(t * 5.2) * 0.17) + r * 0.05); left.rotation.set(b * 0.1 - both * 0.4, both * 0.3, -both * (1.7 + Math.sin(t * 5.2 + 0.5) * 0.16) - b * 0.42);
    },
    dispose() { disposeTree(root, [coat]); },
  };
}
