import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh, PlaneGeometry, Points,
  Quaternion, ShaderMaterial, TorusGeometry, Vector3,
} from "three";
import { rng } from "@/lib/look";
import type { Actor, Quality } from "../contracts";
import { beside, LENGTH, PLACES, streetAt } from "../path";
import { LAMP_COUNT, lampAt, lamps, lampTint } from "../surface";
import { mergeToy, toy, type Part } from "../toy";
import { plainer } from "./afar";
import { ball, box, lathe, M, makeGlows, NOISE, sweep, time, tube, type Glow, type V3 } from "./kit";

const P = Math.PI, IRON = "#2b2d30", RUST = "#3d2e26";
const bar = (a: V3, b: V3, w: number, d = w): { geo: BufferGeometry; at: Matrix4 } => {
  const p = new Vector3(...a), v = new Vector3(...b).sub(p), l = v.length();
  return { geo: new BoxGeometry(w, l, d), at: new Matrix4().compose(p.addScaledVector(v, 0.5), new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), v.normalize()), new Vector3(1, 1, 1)) };
};
const link = () => new TorusGeometry(0.026, 0.008, 4, 8).scale(0.8, 1.35, 1);

/** A four-sided street lantern in riveted iron. The flame is at the origin; about 0.8 tall. */
export function lanternParts(at = M(), fine = true): Part[] {
  const out: Part[] = [], add = (geo: BufferGeometry, m = M(), color = IRON, mat: Part["mat"] = "iron") => out.push({ geo, color, mat, at: at.clone().multiply(m) });
  const lo = 0.135, hi = 0.215, y0 = -0.2, y1 = 0.3, c: [number, number][] = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
  const at4 = (i: number, y: number): V3 => { const k = lo + ((hi - lo) * (y - y0)) / (y1 - y0); return [c[i % 4][0] * k, y, c[i % 4][1] * k]; };
  for (let i = 0; i < 4; i++) {
    for (const [a, b, w] of [[at4(i, y0), at4(i, y1), 0.026], [at4(i, y0), at4(i + 1, y0), 0.032], [at4(i, y1), at4(i + 1, y1), 0.036]] as [V3, V3, number][]) { const s = bar(a, b, w); add(s.geo, s.at); }
    if (fine) { const s = bar(at4(i, 0.13), at4(i + 1, 0.13), 0.012); add(s.geo, s.at); const l = at4(i, y1), r = at4(i + 1, y1), mid: V3 = [(l[0] + r[0]) / 2, y1, (l[2] + r[2]) / 2], n = bar([mid[0] * 0.82, 0.13, mid[2] * 0.82], mid, 0.012); add(n.geo, n.at); }
    if (fine) add(ball(0.02, 5, 4), M(...at4(i, y1 + 0.025)), "#4a4038");
  }
  const roof = (pts: [number, number][]) => lathe(pts, 4).rotateY(P / 4);
  add(roof([[0.36, 0.3], [0.375, 0.315], [0.3, 0.36], [0.17, 0.47], [0.11, 0.5]]), M(), "#24272b");
  add(lathe([[0.085, 0.47], [0.085, 0.555], [0.125, 0.56], [0.12, 0.58], [0.045, 0.635], [0.02, 0.65], [0.022, 0.68], [0.034, 0.7], [0.012, 0.735], [0, 0.76]], fine ? 10 : 6), M(), "#211f1e");
  add(roof([[0, -0.255], [0.09, -0.25], [0.1, -0.225], [0.2, -0.215], [0.2, -0.19], [0, -0.185]]));
  add(lathe([[0, -0.33], [0.03, -0.31], [0.02, -0.28], [0.05, -0.25]], 7));
  // the burner, in worn brass
  add(lathe([[0.055, -0.19], [0.055, -0.13], [0.03, -0.11], [0.022, -0.07], [0, -0.065]], 8), M(), "#8a6636", "brass");
  return out;
}

/** Old glass around a flame at each matrix's origin: the light shifts behind it as you pass, and soot gathers under the lid. */
export function makePanes(geo: BufferGeometry, at: Matrix4[], soot = 1, tight = 1) {
  const m = new ShaderMaterial({
    uniforms: { uTime: time, uSoot: { value: soot }, uTight: { value: tight } }, transparent: true, depthWrite: false, premultipliedAlpha: true, side: 2,
    vertexShader: `varying vec3 vL, vP, vF, vN; varying float vS, vK; uniform float uTime; void main(){ vL = position; mat4 w = modelViewMatrix * instanceMatrix; vec4 mv = w * vec4(position, 1.); vP = mv.xyz; vF = w[3].xyz; vK = length(instanceMatrix[1].xyz); vN = normalMatrix * mat3(instanceMatrix) * normal; vS = dot(instanceMatrix[3].xyz, vec3(3.1, 1.7, 2.3)); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vL, vP, vF, vN; varying float vS, vK; uniform float uTime, uSoot, uTight; ${NOISE}
void main(){ vec3 v = normalize(vP), n = normalize(vN); float warp = vnoise(vL.xy * 21. + vL.z * 17. + vS) - .5; float d = length(cross(v + n * warp * .008, vF)) / vK * uTight;
  float fl = 1. + .09 * sin(uTime * 7.3 + vS) + .06 * sin(uTime * 13.1 + vS * 2.); float dirt = clamp(smoothstep(.02, .30, vL.y + (vnoise(vL.xz * 14. + vL.y * 9. + vS) - .5) * .22) * .75 + smoothstep(-.12, -.21, vL.y) * .5, 0., 1.) * uSoot;
  vec3 c = vec3(1., .46, .13) * (.95 * exp(-d * d * 95.) + .26 * exp(-d * 8.)) * fl * (1. - dirt * .8); float f = pow(1. - abs(dot(v, n)), 3.); c += vec3(.05, .07, .10) * (f + .12); gl_FragColor = vec4(c, .10 + dirt * .55); }`,
  });
  const mesh = new InstancedMesh(geo, m, at.length); at.forEach((x, i) => mesh.setMatrixAt(i, x)); mesh.frustumCulled = false; mesh.renderOrder = 5;
  return mesh;
}
export const lanternGlass = () => new CylinderGeometry(0.205 * Math.SQRT2, 0.13 * Math.SQRT2, 0.49, 4, 1, true).rotateY(P / 4).translate(0, 0.05, 0);

/** Teardrop flames, xyz and height. They stand upright and turn to face you. */
export function makeFlames(at: { x: number; y: number; z: number; size: number }[]) {
  const g = new InstancedBufferGeometry(), quad = new PlaneGeometry(2, 2); g.index = quad.index; g.setAttribute("position", quad.attributes.position);
  g.setAttribute("aAt", new InstancedBufferAttribute(new Float32Array(at.flatMap((l) => [l.x, l.y, l.z, l.size])), 4)); g.instanceCount = at.length;
  const m = new ShaderMaterial({
    uniforms: { uTime: time }, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `attribute vec4 aAt; varying vec2 vP; varying float vS; void main(){ vP = position.xy; vS = dot(aAt.xyz, vec3(3.1, 1.7, 2.3)); vec4 mv = modelViewMatrix * vec4(aAt.xyz + vec3(0., position.y * aAt.w, 0.), 1.); mv.x += position.x * aAt.w * .5; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vP; varying float vS; uniform float uTime; void main(){ float u = (vP.y + 1.) * .5; float x = vP.x + sin(uTime * 5.1 + vS + u * 3.) * .16 * u * u + sin(uTime * 11.3 + vS * 2.) * .07 * u; float hgt = u / (.84 + .12 * sin(uTime * 6.3 + vS));
  float w = .62 * sqrt(max(0., hgt)) * pow(max(0., 1. - hgt), .75) + .001; float k = 1. - abs(x) / w; float a = smoothstep(0., .45, k) * step(hgt, 1.); vec3 c = mix(vec3(2.4, .62, .10), vec3(5.4, 3.3, 1.35), smoothstep(.2, .95, k) * smoothstep(1., .45, hgt)); c = mix(vec3(.10, .22, .9), c, smoothstep(.02, .22, hgt)); gl_FragColor = vec4(c * a, 1.); }`,
  });
  const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 4; return mesh;
}

/** A cast-iron standard on a stone pad, lantern on top. */
function standard(q: Quality) {
  const seg = [7, 10, 14][q], parts: Part[] = [
    { geo: box(0.62, 0.2, 0.62, 0.03), color: "#6f6a60", mat: "rock", at: M(0, 0.08, 0, 0, 0.06, 0) }, { geo: lathe([[0.25, 0.16], [0.25, 0.24], [0.21, 0.27], [0.21, 0.52], [0.235, 0.55], [0.22, 0.6], [0.15, 0.66], [0.12, 0.8], [0.135, 0.83], [0.105, 0.87]], 8), color: IRON, mat: "iron" },
    { geo: lathe([[0.085, 0.86], [0.075, 1.7], [0.1, 1.72], [0.105, 1.77], [0.07, 1.81], [0.055, 2.75], [0.085, 2.78], [0.085, 2.84], [0.05, 2.88], [0.045, 2.98], [0.11, 3.04], [0.1, 3.07], [0.04, 3.09]], seg), color: IRON, mat: "iron" },
    { geo: tube([[-0.38, 2.7, 0], [0, 2.71, 0], [0.38, 2.7, 0]], 0.018, 4, 6), color: IRON, mat: "iron" }, { geo: ball(0.036, 7, 5), color: "#8a6636", mat: "brass", at: M(-0.39, 2.7, 0) }, { geo: ball(0.036, 7, 5), color: "#8a6636", mat: "brass", at: M(0.39, 2.7, 0) },
  ];
  // eight flutes, and four scrolled ribs that carry the cradle
  if (q) for (let i = 0; i < 8; i++) { const a = (i / 8) * P * 2; parts.push({ geo: new BoxGeometry(0.02, 0.82, 0.02), color: "#33353a", mat: "iron", at: M(Math.cos(a) * 0.08, 1.29, Math.sin(a) * 0.08, 0, -a, 0) }); }
  for (let i = 0; i < 4; i++) parts.push({ geo: tube([[0.05, 2.86, 0], [0.13, 2.9, 0], [0.18, 3.0, 0], [0.17, 3.12, 0], [0.19, 3.19, 0]], 0.014, q ? 10 : 5, 5), color: IRON, mat: "iron", at: M(0, 0, 0, 0, (i * P) / 2 + P / 4, 0) });
  parts.push(...lanternParts(M(0, 3.4, 0), q > 0));
  return parts;
}
/** An oak post set in the paving, with a smith's bracket and a lantern on a chain. */
function gallows(q: Quality) {
  const parts: Part[] = [
    { geo: box(0.5, 0.26, 0.46, 0.04), color: "#6f6a60", mat: "rock", at: M(0, 0.1, 0) }, { geo: box(0.2, 3.95, 0.2, 0.018), color: "#4a3324", mat: "timber", at: M(0, 1.98, 0, 0.012, 0.05, 0.01) },
    { geo: box(0.29, 0.07, 0.29, 0.02), color: "#3a4048", mat: "slate", at: M(0.03, 3.98, 0.03) }, { geo: box(0.13, 0.95, 0.12, 0.012), color: "#3b2a1f", mat: "timber", at: M(0, 3.28, 0.28, 0.62) },
    { geo: tube([[0, 3.72, 0.08], [0, 3.76, 0.5], [0, 3.86, 0.86], [0, 3.95, 1.0], [0, 4.02, 0.94], [0, 3.99, 0.88]], 0.026, [10, 18, 26][q], 6), color: IRON, mat: "iron" },
  ];
  for (const y of [0.6, 2.7, 3.72]) parts.push({ geo: new BoxGeometry(0.232, 0.055, 0.232), color: RUST, mat: "iron", at: M(0.02, y, 0.02, 0.012, 0.05, 0.01) });
  // the scroll below the arm
  const turns = q ? 16 : 9, curl = Array.from({ length: turns }, (_, i): V3 => { const t = i / (turns - 1), an = 0.4 + t * P * 3, r = 0.21 * (1 - t * 0.82); return [0, 3.54 - Math.cos(an) * r * 0.9, 0.42 + Math.sin(an) * r]; });
  parts.push({ geo: tube(curl, 0.014, [12, 26, 40][q], 5), color: IRON, mat: "iron" });
  if (q) for (const y of [0.6, 2.7]) for (const x of [-0.06, 0.06]) parts.push({ geo: ball(0.015, 5, 4), color: "#4a4038", mat: "iron", at: M(x + 0.02, y, 0.14) });
  for (let i = 0; i < 3; i++) parts.push({ geo: link(), color: IRON, mat: "iron", at: M(0, 3.82 - i * 0.055, 0.86, 0, (i % 2) * (P / 2), 0) });
  parts.push(...lanternParts(M(0, 2.94, 0.86), q > 0));
  return parts;
}

export function makeLamps(q: Quality, more: Glow[] = []): Actor & { /** Sets out only the lanterns a camera at this point of the lane can see, the further ones plainer. */ near(s: number): void } {
  const object = new Group(), r = rng("lamps"), glows: Glow[] = more.map((g) => ({ ...g, size: g.size * 0.6 })), pools: Glow[] = [], v = new Vector3(), own: { dispose(): void }[] = [], held: InstancedMesh[] = [];
  const flames: { x: number; y: number; z: number; size: number }[] = [], hearts: Matrix4[] = [], kinds: { at: number; m: Matrix4 }[][] = [[], []];
  let side = 1, k = 0;
  for (let s = -7.5; s < 86; s += 6.4, side = -side, k++) {
    let at = s; for (const p of PLACES) if (p.side === side && Math.abs(p.s - at) < 5) at = p.s + (at < p.s ? -5.1 : 5.1);
    // this one would stand in front of the Ember Vault board, seen from the bend
    if (at > 57 && at < 62) continue;
    // the gate has its own lamps
    if (Math.abs(at) < 2.6) at = at < 0 ? -2.8 : 2.8;
    const kind = k % 3 === 1 ? 1 : 0, p = beside(at, side * (kind ? 4.95 : 4.2)), m = streetAt(at), mat = M(p.x, 0, p.z, (r() - 0.5) * 0.025, Math.atan2(m.x - p.x, m.z - p.z) + (r() - 0.5) * 0.12, (r() - 0.5) * 0.045, 0.97 + r() * 0.08);
    kinds[kind].push({ at, m: mat }); const heart = mat.clone().multiply(kind ? M(0, 2.94, 0.86) : M(0, 3.4, 0)); hearts.push(heart); v.setFromMatrixPosition(heart);
    flames.push({ x: v.x, y: v.y + 0.02, z: v.z, size: 0.088 }); lamps.push({ x: v.x, y: v.y, z: v.z, color: "#ffa65c", power: 14 });
    glows.push({ x: v.x, y: v.y, z: v.z, size: 0.55, color: "#8a4715", flicker: 0.7 }); pools.push({ x: v.x, y: 0.14, z: v.z, size: 2.6, color: "#3a1c08", flicker: 0.5 });
  }
  const iron = toy("#ffffff", { vertex: true }), posts: InstancedMesh[][] = [];
  [standard(q), gallows(q)].forEach((parts, i) => {
    const whole = mergeToy(parts); parts.forEach((p) => p.geo.dispose());
    const pair = [q === 2 ? whole : plainer(whole, 0.014), plainer(whole, [0.07, 0.05, 0.035][q])].map((g, far) => { const mesh = new InstancedMesh(g, iron, kinds[i].length); mesh.frustumCulled = false; mesh.renderOrder = -2; mesh.castShadow = q === 2 && !far; mesh.receiveShadow = q === 2 && !far; mesh.count = 0; held.push(mesh); return mesh; });
    if (q < 2) whole.dispose(); posts.push(pair);
  });
  let stood = NaN;
  const near = (s: number) => {
    const mark = Math.round(s * 2); if (mark === stood) return; stood = mark;
    posts.forEach((pair, i) => { for (const m of pair) m.count = 0; for (const k of kinds[i]) { const d = k.at - s; if (d < -10) continue; const m = pair[d > [5, 9, 12][q] ? 1 : 0]; m.setMatrixAt(m.count++, k.m); } for (const m of pair) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; } });
  };
  const panes = makePanes(lanternGlass(), hearts); held.push(panes); own.push(panes.material);

  // A few strings of plain glass jars, hung on wire from wall to wall.
  const jars: Matrix4[] = [], line: Part[] = [], lanes: [number, number][] = [[8.5, 10.5], [20.5, 19], [34, 35.8], [47.8, 46.4], [61.5, 63.2], [76, 74.6]];
  const jar = lathe([[0.035, 0.085], [0.05, 0.07], [0.072, 0.04], [0.075, -0.04], [0.06, -0.075], [0, -0.08]], [6, 8, 12][q]);
  const cap = lathe([[0.036, 0.07], [0.045, 0.075], [0.045, 0.1], [0.03, 0.12], [0, 0.125]], q ? 8 : 5);
  lanes.forEach(([s0, s1], n) => {
    if (q === 0 && n % 2) return;
    const a = beside(s0, -5.2), b = beside(s1, 5.2), y0 = 5.7 + r() * 0.8, y1 = 5.7 + r() * 0.8, len = Math.hypot(b.x - a.x, b.z - a.z), at = M(a.x, 0, a.z, 0, Math.atan2(-(b.z - a.z), b.x - a.x)), sag = 0.75 + r() * 0.35;
    const h = (u: number) => y0 + (y1 - y0) * u - 4 * u * (1 - u) * sag;
    line.push({ geo: tube(Array.from({ length: 9 }, (_, i): V3 => [(i / 8) * len, h(i / 8), 0]), 0.008, q ? 24 : 12, 3), color: "#17181a", mat: "iron", at });
    for (let i = 0; i < 7; i++) {
      const u = (i + 0.75 + (r() - 0.5) * 0.35) / 7.5, drop = 0.16 + r() * 0.12, scale = 0.95 + r() * 0.3, m = at.clone().multiply(M(u * len, h(u) - drop, 0, 0, r() * 3, 0, scale));
      jars.push(m); v.setFromMatrixPosition(m); flames.push({ x: v.x, y: v.y, z: v.z, size: 0.034 }); glows.push({ x: v.x, y: v.y, z: v.z, size: 0.26, color: "#7a3d12", flicker: 0.6 });
      line.push({ geo: cap, color: "#6e5330", mat: "brass", at: m }, { geo: new BoxGeometry(0.006, drop, 0.006), color: "#17181a", mat: "iron", at: at.clone().multiply(M(u * len, h(u) - drop / 2 + 0.05, 0)) });
    }
  });
  const jarGlass = makePanes(jar, jars, 0.3, 3.2); held.push(jarGlass); own.push(jarGlass.material);
  const wire = new Mesh(mergeToy(line), iron); new Set(line.map((f) => f.geo)).forEach((g) => g.dispose());

  // Damp in the air, seen only where a lamp catches it, and a few sparks from the chimneys.
  const n = [90, 380, 900][q], pos = new Float32Array(n * 3), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) { const p = beside(-14 + r() * (LENGTH + 10), (r() - 0.5) * 10); pos.set([p.x, r() * 6, p.z], i * 3); seed[i] = r(); }
  const fg = new BufferGeometry(); fg.setAttribute("position", new BufferAttribute(pos, 3)); fg.setAttribute("aSeed", new BufferAttribute(seed, 1));
  const lit = `uniform vec3 uLamp[9]; uniform vec3 uLampC[9]; vec3 lampSum(vec3 p, float soft){ vec3 c = vec3(0.); for (int i = 0; i < ${LAMP_COUNT[q]}; i++){ vec3 l = uLamp[i] - p; c += uLampC[i] / (dot(l, l) + soft); } return c; }`;
  const air = { uTime: time, uLamp: lampAt, uLampC: lampTint };
  const fm = new ShaderMaterial({
    uniforms: air, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `attribute float aSeed; uniform float uTime; varying vec3 vC; ${lit}
void main(){ float s = aSeed * 60., spark = step(.965, aSeed); vec3 p = position; p.y = mod(p.y + uTime * mix(-.10 - fract(s) * .16, .42, spark), 6.); p += vec3(sin(uTime * .4 + s), 0., cos(uTime * .33 + s * 1.3)) * mix(.3, .5, spark);
  vec4 mv = modelViewMatrix * vec4(p, 1.); float d = -mv.z; vC = mix(min(lampSum(p, .25) * .05, vec3(.55)), vec3(2.2, .62, .12) * (.5 + .5 * sin(uTime * 9. + s)), spark) * smoothstep(1.2, 3.5, d) * smoothstep(34., 14., d) * smoothstep(0., .5, p.y) * smoothstep(6., 4.6, p.y);
  gl_PointSize = clamp(projectionMatrix[1][1] * ${[7, 14, 13][q]}. / d, 1., 6.); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vC; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * smoothstep(1., .1, d), 1.); }`,
  });
  const motes = new Points(fg, fm); motes.frustumCulled = false; motes.renderOrder = 7;

  // Ground mist: low cards that face you, thin near the eye, warmed by whichever lamps are near.
  const mg = new InstancedBufferGeometry(), quad = new PlaneGeometry(2, 1), count = [12, 26, 48][q], mist = new Float32Array(count * 4); mg.index = quad.index; mg.setAttribute("position", quad.attributes.position);
  for (let i = 0; i < count; i++) { const p = beside(-10 + ((i + r() * 0.6) / count) * (LENGTH + 4), (r() - 0.5) * 9); mist.set([p.x, 0.9 + r() * 0.8, p.z, r()], i * 4); }
  mg.setAttribute("aAt", new InstancedBufferAttribute(mist, 4)); mg.instanceCount = count;
  const mm = new ShaderMaterial({
    uniforms: air, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aAt; uniform float uTime; varying vec2 vP; varying vec3 vC; varying vec2 vK; ${lit}
void main(){ vP = vec2(position.x, position.y + .5); vec3 p = aAt.xyz; p.x += sin(uTime * .07 + aAt.w * 30.) * 1.3; float high = aAt.y; p.y = .06; vec4 mv = modelViewMatrix * vec4(p, 1.); vec3 right = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0]));
  vec3 w = p + right * position.x * (3.6 + aAt.w * 1.6) + vec3(0., vP.y * high, 0.); vC = vec3(.050, .062, .080) + min(lampSum(w + vec3(0., .3, 0.), 1.6) * .030, vec3(.30)); vK = vec2(aAt.w, smoothstep(6., 15., -mv.z) * smoothstep(60., 30., -mv.z)); gl_Position = vK.y < .003 ? vec4(2., 2., 2., 1.) : projectionMatrix * modelViewMatrix * vec4(w, 1.); }`,
    fragmentShader: `varying vec2 vP; varying vec3 vC; varying vec2 vK; uniform float uTime; ${NOISE}
void main(){ float k = (1. - vP.x * vP.x) * smoothstep(0., .5, vP.y) * pow(max(0., 1. - vP.y), 1.3) * vK.y; if (k < .004) discard; vec2 p = vec2(vP.x * 2.1 + vK.x * 40. - uTime * .05, vP.y * 1.5 - uTime * .025); float n = fbm(p + fbm(p * .7) * .8); float a = smoothstep(.30, .72, n) * k; gl_FragColor = vec4(vC, a * .55); }`,
  });
  const fogs = new Mesh(mg, mm); fogs.frustumCulled = false; fogs.renderOrder = 3;
  const fire = makeFlames(flames), g1 = makeGlows(glows, 0.35), g2 = makeGlows(pools, 0.35, true);
  own.push(fm, mm, fire.material, g1.material, g2.material);
  object.add(...held, wire, fire, g1, g2, motes, fogs);
  return { object, near, update() {}, dispose() { sweep(object, own); fg.dispose(); quad.dispose(); held.forEach((h) => h.dispose()); } };
}
