import { Color, Group, InstancedMesh, Matrix4, Mesh, Points, BufferGeometry, BufferAttribute, ShaderMaterial, AdditiveBlending, Shape, ExtrudeGeometry, Vector3 } from "three";
import { rng } from "@/lib/look";
import type { Actor, Quality } from "../contracts";
import { beside, PLACES, streetAt } from "../path";
import { lamps } from "../surface";
import { mergeToy, PALETTE, toy, type Part } from "../toy";
import { ball, box, FOG, lathe, living, M, makeGlows, OUT, sweep, time, tube, type Glow, type V3 } from "./kit";

/** Lit glass and paper: bright in the middle, coloured at the rim, never quite still. */
function lit() {
  return new ShaderMaterial({
    uniforms: { uTime: time, uFog: { value: new Color(FOG.color) } },
    vertexShader: `varying vec3 vN, vV, vC; varying float vY, vS; uniform float uTime;
void main(){ vec4 o = instanceMatrix * vec4(position, 1.); vS = dot(instanceMatrix[3].xyz, vec3(1.7, 2.1, .9)); vY = position.y;
  vec4 mv = modelViewMatrix * o; vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vV = normalize(-mv.xyz); vC = instanceColor; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vN, vV, vC; varying float vY, vS; uniform float uTime;
void main(){ float f = max(0., dot(normalize(vN), normalize(vV))); float fl = 1. + .1 * sin(uTime * 6. + vS) + .06 * sin(uTime * 14. + vS * 2.);
  vec3 c = mix(vC * vC * .8, vC * vC * 1.05 + vC * .25 + vec3(.16, .10, .03), pow(f, 1.5)) * fl; c *= .86 + .14 * smoothstep(-.4, .1, vY); gl_FragColor = vec4(c, 1.); ${OUT} }`,
  });
}

export function makeLamps(q: Quality, more: Glow[] = []): Actor {
  const object = new Group(), glows: Glow[] = [...more], pools: Glow[] = [], r = rng("lamps"), glass = lit(), c = new Color(), v = new Vector3();
  // A bent sapling of iron with a lantern like a sleeping bellflower.
  const post = mergeToy([
    { geo: lathe([[0, 0], [0.42, 0], [0.4, 0.16], [0.24, 0.3], [0.2, 0.5], [0.12, 0.62]], 9), color: "#5a3a8f" },
    { geo: tube([[0, 0.4, 0], [0.12, 1.4, -0.1], [-0.08, 2.5, -0.12], [0.02, 3.55, 0.1], [0, 4.0, 0.6], [0, 3.78, 1.05], [0, 3.55, 0.98]], 0.115, [8, 13, 18][q], 6, (u) => 1.25 - u * 0.6), color: "#4a2f86" },
    { geo: tube([[0, 2.6, -0.08], [0, 2.95, 0.35], [0, 3.35, 0.3], [0, 3.3, 0.12]], 0.06, 8, 5, (u) => 1.2 - u * 0.6), color: PALETTE.brass },
    { geo: ball(0.2, 8, 6), color: PALETTE.brass, at: M(0.0, 2.45, -0.12, 0, 0, 0, 1, 0.65) },
    { geo: lathe([[0, 0.42], [0.1, 0.36], [0.14, 0.22], [0.44, 0.02], [0.5, -0.1], [0.4, -0.06]], 10), color: PALETTE.brass, at: M(0, 3.18, 0.98) },
    { geo: ball(0.09, 7, 5), color: PALETTE.gold, at: M(0, 2.4, 0.98) },
  ]);
  const bulb = lathe([[0, -0.62], [0.16, -0.58], [0.33, -0.34], [0.36, -0.12], [0.3, 0.06], [0, 0.08]], [7, 9, 13][q]);
  const spots: Matrix4[] = [];
  let side = 1;
  for (let s = -7.5; s < 86; s += 6.4, side = -side) {
    let at = s; for (const p of PLACES) if (p.side === side && Math.abs(p.s - at) < 5) at = p.s + (at < p.s ? -5.1 : 5.1);
    const p = beside(at, side * 4.25), m = streetAt(at), mat = M(p.x, 0, p.z, 0, Math.atan2(m.x - p.x, m.z - p.z) + (r() - 0.5) * 0.4, (r() - 0.5) * 0.12, 0.9 + r() * 0.16);
    spots.push(mat); v.set(0, 2.92, 0.98).applyMatrix4(mat);
    lamps.push({ x: v.x, y: v.y, z: v.z, color: "#ff9440", power: 15 }); glows.push({ x: v.x, y: v.y, z: v.z, size: 1.1, color: "#ff9f3e", flicker: 0.8 }); pools.push({ x: v.x, y: 0.2, z: v.z, size: 3.6, color: "#ff8a30", flicker: 0.6 });
  }
  const posts = new InstancedMesh(post, toy("#ffffff", { vertex: true, rough: 0.45 }), spots.length);
  spots.forEach((m, i) => posts.setMatrixAt(i, m));
  posts.frustumCulled = false; posts.receiveShadow = false;

  const paper: { m: Matrix4; c: string }[] = [], flags: Part[] = [], tri = new Shape(), hues = [PALETTE.rose, PALETTE.gold, PALETTE.mint, PALETTE.sky, "#d58bff", PALETTE.peach];
  tri.moveTo(-0.24, 0); tri.lineTo(0.24, 0); tri.quadraticCurveTo(0.12, -0.3, 0, -0.62); tri.quadraticCurveTo(-0.12, -0.3, -0.24, 0);
  const flag = new ExtrudeGeometry(tri, { depth: 0.02, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.02, bevelSegments: 1, curveSegments: 2, steps: 1 }), ring = box(0.24, 0.1, 0.24, 0.04);
  const lanes: [number, number, number][] = [[4.5, 9.2, 0], [10.5, 8, 1], [17, 19.5, 0], [24, 24.8, 1], [30, 29, 0], [38, 36.6, 1], [44.5, 46, 0], [51.5, 53, 1], [58.5, 57.4, 0], [66, 67, 1], [72.5, 74, 0]];
  lanes.forEach(([s0, s1, kind], n) => {
    if (q === 0 && n % 2) return;
    const a = beside(s0, -5), b = beside(s1, 5), y0 = 7 + r() * 0.8, y1 = 7 + r() * 0.8, len = Math.hypot(b.x - a.x, b.z - a.z), yaw = Math.atan2(-(b.z - a.z), b.x - a.x), at = M(a.x, 0, a.z, 0, yaw);
    const h = (u: number) => y0 + (y1 - y0) * u - Math.sin(Math.PI * u) * 1.1;
    flags.push({ geo: tube([0, 0.17, 0.33, 0.5, 0.67, 0.83, 1].map((u) => [u * len, h(u), 0] as V3), 0.032, 14, 4), color: "#5b3560", at });
    const count = kind ? 13 : 6;
    for (let i = 0; i < count; i++) {
      const u = (i + 0.7) / (count + 0.4);
      if (kind) flags.push({ geo: flag, color: hues[i % 6], at: at.clone().multiply(M(u * len, h(u), 0, 0, 0, (r() - 0.5) * 0.15, 1.15)) });
      else {
        const k = 0.68 + r() * 0.42, m = at.clone().multiply(M(u * len, h(u) - 0.5 * k, 0, 0, r() * 3, (r() - 0.5) * 0.12, k, k * (0.8 + r() * 0.5), k)), hue = hues[(i + n) % 6];
        paper.push({ m, c: hue }); flags.push({ geo: ring, color: PALETTE.bark, at: at.clone().multiply(M(u * len, h(u) - 0.06, 0)) });
        v.setFromMatrixPosition(m); glows.push({ x: v.x, y: v.y, z: v.z, size: 1.35, color: hue, flicker: 0.5 });
      }
    }
  });
  const lamp = lathe([[0, -0.42], [0.2, -0.4], [0.33, -0.26], [0.36, -0.22], [0.42, -0.02], [0.4, 0.04], [0.36, 0.2], [0.33, 0.25], [0.18, 0.4], [0, 0.42]], [7, 9, 13][q]);
  const papers = new InstancedMesh(lamp, glass, paper.length), bulbs = new InstancedMesh(bulb, glass, spots.length);
  paper.forEach((p, i) => { papers.setMatrixAt(i, p.m); papers.setColorAt(i, c.set(p.c)); });
  const hang = M(0, 3.12, 0.98), m = new Matrix4();
  spots.forEach((s, i) => { bulbs.setMatrixAt(i, m.multiplyMatrices(s, hang)); bulbs.setColorAt(i, c.set("#ffb14a")); });
  papers.frustumCulled = bulbs.frustumCulled = false;
  const breeze = living("#ffffff", { vertex: true, side: 2 }, "bunting", `transformed.z += sin(uTime * 2.1 + position.x * 1.7 + position.z) * .07; transformed.x += sin(uTime * 1.4 + position.z * 2.) * .03;`);
  const line = new Mesh(mergeToy(flags), breeze); new Set(flags.map((f) => f.geo)).forEach((g) => g.dispose());

  // fireflies, half gold and half witchfire
  const n = [50, 120, 220][q], pos = new Float32Array(n * 3), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) { const p = beside(-12 + r() * 100, (r() - 0.5) * 9); pos.set([p.x, 0.5 + r() * r() * 5, p.z], i * 3); seed[i] = r(); }
  const fg = new BufferGeometry(); fg.setAttribute("position", new BufferAttribute(pos, 3)); fg.setAttribute("aSeed", new BufferAttribute(seed, 1));
  const fm = new ShaderMaterial({
    uniforms: { uTime: time }, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `attribute float aSeed; uniform float uTime; varying float vA, vH; void main(){ float s = aSeed * 60.; vec3 p = position + vec3(sin(uTime * .5 + s), sin(uTime * .7 + s * 2.) * .5, cos(uTime * .4 + s * 1.3)) * .8;
  vec4 mv = modelViewMatrix * vec4(p, 1.); vA = pow(.5 + .5 * sin(uTime * (1. + aSeed) + s * 3.), 2.) * smoothstep(1., 3., -mv.z); vH = step(.5, aSeed); gl_PointSize = clamp(projectionMatrix[1][1] * 95. / -mv.z, 2., 26.); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vA, vH; void main(){ float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard; float g = pow(1. - d, 3.) + smoothstep(.28, .12, d); gl_FragColor = vec4(mix(vec3(1., .72, .25), vec3(.3, 1., .58), vH) * g * vA, 1.); }`,
  });
  const flies = new Points(fg, fm); flies.frustumCulled = false; flies.renderOrder = 7;
  const g1 = makeGlows(glows, 0.55), g2 = makeGlows(pools, 0.95, true);
  object.add(posts, bulbs, papers, line, g1, g2, flies);
  return { object, update() {}, dispose() { sweep(object, [glass, breeze, g1.material, g2.material, fm]); fg.dispose(); posts.dispose(); bulbs.dispose(); papers.dispose(); } };
}
