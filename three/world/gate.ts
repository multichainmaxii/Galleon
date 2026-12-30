import { CatmullRomCurve3, DoubleSide, Group, Mesh, PlaneGeometry, ShaderMaterial, Vector3, InstancedBufferAttribute, InstancedBufferGeometry } from "three";
import type { Actor, Quality } from "../contracts";
import { streetAt } from "../path";
import { mergeToy, PALETTE, toy, type Part } from "../toy";
import { ball, box, deform, lathe, M, makeGlows, NOISE, OUT, sweep, time, tube, type V3 } from "./kit";

/** Hand-bent brass letters, drawn as strokes on a 1 x 1.4 grid. */
const arcs = (cx: number, cy: number, rx: number, ry: number, a: number, b: number, n = 7): V3[] =>
  Array.from({ length: n }, (_, i) => { const t = a + ((b - a) * i) / (n - 1); return [cx + Math.cos(t) * rx, cy + Math.sin(t) * ry, 0]; });
const P = Math.PI;
const LETTERS: Record<string, V3[][]> = {
  E: [[[0.82, 1.36, 0], [0.12, 1.4, 0], [0.06, 0.7, 0], [0.1, 0.02, 0], [0.88, 0.06, 0]], [[0.1, 0.72, 0], [0.66, 0.78, 0]]],
  M: [[[0, 0, 0], [0.12, 1.36, 0]], [[0.12, 1.36, 0], [0.56, 0.5, 0]], [[0.56, 0.5, 0], [1.02, 1.42, 0]], [[1.02, 1.42, 0], [1.14, 0, 0]]],
  B: [[[0.08, 0, 0], [0.08, 1.4, 0]], [[0.08, 1.38, 0], ...arcs(0.42, 1.06, 0.34, 0.33, P / 2, -P / 2, 5), [0.1, 0.74, 0]], [[0.1, 0.74, 0], ...arcs(0.46, 0.37, 0.42, 0.37, P / 2, -P / 2, 5), [0.08, 0, 0]]],
  R: [[[0.08, 0, 0], [0.08, 1.4, 0]], [[0.08, 1.38, 0], ...arcs(0.44, 1.02, 0.38, 0.36, P / 2, -P / 2, 5), [0.1, 0.66, 0]], [[0.38, 0.66, 0], [0.6, 0.3, 0], [0.95, -0.06, 0]]],
  W: [[[0, 1.4, 0], [0.28, 0, 0]], [[0.28, 0, 0], [0.62, 0.95, 0]], [[0.62, 0.95, 0], [0.96, 0, 0]], [[0.96, 0, 0], [1.24, 1.42, 0]]],
  I: [[[0.14, 0, 0], [0.18, 1.38, 0]]],
  C: [arcs(0.52, 0.7, 0.48, 0.7, P * 0.27, P * 1.73, 9)],
  K: [[[0.08, 0, 0], [0.08, 1.4, 0]], [[0.82, 1.38, 0], [0.12, 0.62, 0]], [[0.34, 0.82, 0], [0.92, 0, 0]]],
  O: [[...arcs(0.55, 0.7, 0.52, 0.68, 0, P * 2, 13)]],
};
const WIDE: Record<string, number> = { M: 1.14, W: 1.24, I: 0.3, O: 1.1, C: 0.9, " ": 0.45 };

export function makeGate(q: Quality): Actor {
  const parts: Part[] = [], wax: Part[] = [], letters: Part[] = [], seg = q === 0 ? 9 : 14;
  // Two enormous candles lean together and share a flame.
  const curves = [-1, 1].map((s) => new CatmullRomCurve3([[4.75, 0.5, 0], [4.95, 2.4, 0], [4.55, 4.6, 0.1], [3.6, 6.5, 0], [s < 0 ? 1.7 : 1.35, 7.6 + (s < 0 ? 0.35 : 0), 0]].map(([x, y, z]) => new Vector3(s * x, y, z))));
  curves.forEach((curve, i) => {
    const s = i ? 1 : -1, pts = curve.getPoints(8).map((p) => [p.x, p.y, p.z] as V3), fat = (u: number) => 1.18 - u * 0.52 + Math.sin(u * 23 + i) * 0.035;
    wax.push({ geo: tube(pts, 0.72, q === 0 ? 14 : 26, seg, fat), color: i ? "#7d5fd6" : "#2fa79a" });
    const v = new Vector3(), tip = curve.getPoint(1), end = curve.getTangent(1);
    // a melted cup at the top, and a cream barley twist wound up the side
    wax.push({ geo: lathe([[0.4, -0.5], [0.52, -0.2], [0.72, -0.04], [0.76, 0.1], [0.66, 0.2], [0.5, 0.08], [0, 0.02]], seg), color: "#fff0d2", at: M(tip.x, tip.y, tip.z, 0, 0, Math.atan2(-end.x, end.y) * 0.6) });
    const turns = q === 0 ? 30 : 56, twist = Array.from({ length: turns + 1 }, (_, k): V3 => {
      const u = 0.03 + (k / turns) * 0.94, a = s * u * 30, d = curve.getTangent(u), at = curve.getPoint(u), rad = 0.72 * fat(u) * 0.99;
      return [at.x + d.y * Math.cos(a) * rad, at.y - d.x * Math.cos(a) * rad, at.z + Math.sin(a) * rad];
    });
    wax.push({ geo: tube(twist, 0.13, q === 0 ? 60 : 112, 5), color: i ? "#ffd9e6" : "#fff0d2" });
    // drips run down the underside and pool in the saucer
    for (let k = 0; k < (q === 0 ? 8 : 17); k++) {
      const u = 0.12 + (k / 17) * 0.82; curve.getPoint(u, v); const a = k * 2.4, rad = 0.7 * fat(u), l = 0.35 + ((k * 7) % 5) * 0.16;
      wax.push({ geo: lathe([[0, -l], [0.13, -l + 0.05], [0.17, -l + 0.17], [0.09, -l * 0.35], [0.12, 0.05], [0, 0.18]], 7), color: k % 3 ? "#fff0d2" : i ? "#a58bf0" : "#6fd6c4", at: M(v.x + Math.cos(a) * rad * 0.92, v.y, v.z + Math.sin(a) * rad * 0.95) });
    }
    parts.push({ geo: lathe([[0, 0], [1.25, 0], [1.6, 0.12], [1.78, 0.42], [1.66, 0.46], [1.4, 0.28], [1.0, 0.3], [0.95, 0.75], [0.8, 0.8]], seg + 4), color: PALETTE.brass, at: M(s * 4.75, 0, 0) });
    parts.push({ geo: tube([[1.6, 0.25, 0], [2.3, 0.35, 0], [2.45, 0.95, 0], [1.9, 1.15, 0], [1.6, 0.6, 0]], 0.13, 14, 7), color: PALETTE.gold, at: M(s * 4.75, 0, 0, 0, s > 0 ? -0.9 : P + 0.9) });
    parts.push({ geo: tube([[0, 0, 0], [-s * 0.06, 0.3, 0], [-s * 0.22, 0.52, 0]], 0.09, 5, 6), color: PALETTE.ink, at: M(tip.x, tip.y + 0.05, tip.z) });
    // ribbon bands with brass seals
    for (const u of [0.2, 0.5]) { curve.getPoint(u, v); parts.push({ geo: lathe([[0.7, -0.14], [0.86, -0.12], [0.88, 0.12], [0.7, 0.14]], seg), color: i ? PALETTE.teal : PALETTE.rose, at: M(v.x, v.y, v.z, 0, 0, s * u * 0.7, fat(u) * 0.98, 1.3, fat(u) * 0.98) }, { geo: lathe([[0, 0.12], [0.24, 0.1], [0.3, 0], [0, -0.02]], 9), color: PALETTE.gold, at: M(v.x, v.y, v.z + 0.82 * fat(u), P / 2) }); }
  });
  // The sign: a bowed plank ribbon on two chains, with a smaller plank for the second word.
  const bow = (x: number) => 0.36 * (1 - (x / 3.4) ** 2);
  const plank = (w: number, h: number, d: number, color: string, y: number, z: number) => {
    const n = 9; for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * (w / n); parts.push({ geo: box(w / n + 0.05, h + Math.sin(i * 2.1) * 0.05, d, 0.09), color, at: M(x, y + bow(x), z, 0, 0, -x * 0.063) }); }
  };
  plank(6.7, 1.72, 0.2, PALETTE.brass, 5.15, 0.36); plank(6.45, 1.46, 0.26, "#4b2a86", 5.15, 0.4);
  plank(3.0, 1.3, 0.2, PALETTE.brass, 3.82, 0.36); plank(2.76, 1.06, 0.26, "#8c2f63", 3.82, 0.4);
  for (const x of [-2.7, 2.7]) for (let i = 0; i < 4; i++) parts.push({ geo: tube([[0, 0.17, 0], [0.09, 0, 0], [0, -0.17, 0], [-0.09, 0, 0], [0, 0.17, 0]], 0.035, 8, 4), color: PALETTE.gold, at: M(x, 6.15 + i * 0.27, 0.4, 0, i % 2 ? P / 2 : 0) });
  const write = (text: string, size: number, y: number, width: number) => {
    const gap = 0.3, total = [...text].reduce((n, ch) => n + (WIDE[ch] ?? 0.92) + gap, -gap), k = width / total; let x = -width / 2;
    [...text].forEach((ch, n) => {
      const w = (WIDE[ch] ?? 0.92) * k, cx = x + w / 2, hop = Math.sin(n * 2.3) * 0.05;
      for (const [i, stroke] of (LETTERS[ch] ?? []).entries()) {
        const r = 0.135, at = M(cx, y + bow(cx) + hop, 0.6 + i * 0.012, 0, 0, -cx * 0.063 + Math.sin(n * 1.7) * 0.05).multiply(M(-w / 2, -size * 0.7, 0, 0, 0, 0, k, size, k * 0.9));
        letters.push({ geo: tube(stroke, r, stroke.length > 3 ? 12 : 4, 7), color: "#ffffff", at });
        for (const e of [stroke[0], stroke[stroke.length - 1]]) letters.push({ geo: ball(r * 1.08, 7, 5), color: "#ffffff", at: at.clone().multiply(M(...e)) });
      }
      x += w + gap * k;
    });
  };
  write("EMBERWICK", 0.72, 5.15, 5.75); write("ROW", 0.52, 3.82, 1.85);
  const object = new Group(), p = streetAt(0), toyMat = toy("#ffffff", { vertex: true, rough: 0.5 }), lit = toy("#ffd566", { glow: "#ff9a1f", glowPower: 0.75, rough: 0.35, paint: 0.2 }), waxy = toy("#ffffff", { vertex: true, rough: 0.35, rim: 0.9, paint: 0.35, glow: "#2a1a5a", glowPower: 0.35 });
  const meshes = [new Mesh(mergeToy(parts), toyMat), new Mesh(deform(mergeToy(wax), () => {}), waxy), new Mesh(mergeToy(letters), lit)];
  for (const l of [parts, wax, letters]) l.forEach((x) => x.geo.dispose());
  meshes[0].castShadow = meshes[1].castShadow = true;
  // Witchfire above the join, and a small flame on each wick.
  const fg = new InstancedBufferGeometry(), quad = new PlaneGeometry(2, 2); fg.index = quad.index; fg.setAttribute("position", quad.attributes.position);
  const tips = curves.map((c) => c.getPoint(1));
  fg.setAttribute("aAt", new InstancedBufferAttribute(new Float32Array([tips[0].x + 0.18, tips[0].y + 1.55, 0.1, 1.25, tips[1].x - 0.18, tips[1].y + 1.45, 0.1, 1.1, 0.1, 9.75, 0, 1.75]), 4)); fg.instanceCount = 3;
  const fire = new ShaderMaterial({
    uniforms: { uTime: time }, transparent: true, depthWrite: false, side: DoubleSide,
    vertexShader: `attribute vec4 aAt; varying vec2 vP; varying float vS; void main(){ vP = position.xy; vS = aAt.x; vec4 mv = modelViewMatrix * vec4(aAt.xyz, 1.); mv.xy += position.xy * aAt.w * vec2(.8, 1.); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vP; varying float vS; uniform float uTime; ${NOISE}
void main(){ vec2 p = vP; float up = (p.y + 1.) * .5; p.x += (vnoise(vec2(p.y * 1.8 - uTime * 2.1, vS)) - .5) * .9 * up; float w = .62 * pow(max(0., 1. - up), .62) * smoothstep(-.02, .2, up) + .02;
  float d = abs(p.x) / w + (vnoise(vec2(p.x * 4., p.y * 3. - uTime * 3.) + vS) - .5) * .55; float a = smoothstep(1., .8, d) * smoothstep(1., .9, up);
  vec3 c = mix(vec3(.0, .30, .12), vec3(.03, .85, .26), smoothstep(1., .6, d)); c = mix(c, vec3(.55, 1.6, .35), smoothstep(.55, .25, d + up * .4)); c = mix(c, vec3(1.9, 1.8, .8), smoothstep(.34, .1, d + up * .7));
  gl_FragColor = vec4(c, a); ${OUT} }`,
  });
  const flames = new Mesh(fg, fire); flames.frustumCulled = false; flames.renderOrder = 5;
  const glow = makeGlows([{ x: 0.1, y: 9.4, z: 0.2, size: 4.4, color: "#0b7a35", flicker: 0.7 }, { x: 0, y: 5.2, z: 1, size: 4.2, color: "#ff9a3c", flicker: 0.2 }], 0.6);
  object.add(...meshes, flames, glow);
  object.position.set(p.x, 0, p.z); object.rotation.y = Math.atan2(-p.tx, -p.tz);
  return { object, update() {}, dispose() { sweep(object, [fire, glow.material]); quad.dispose(); } };
}
