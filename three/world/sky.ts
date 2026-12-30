import { BackSide, Group, Mesh, ShaderMaterial, SphereGeometry, Shape, ExtrudeGeometry } from "three";
import type { Actor, Quality } from "../contracts";
import { mergeToy, type Part } from "../toy";
import { ball, deform, lathe, living, M, makeGlows, NOISE, OUT, sweep, time, tube, type Glow, type V3 } from "./kit";

/** The dome: dusk bands, brushed clouds, stars, and a crescent far too large to be polite. */
function dome(q: Quality) {
  const m = new ShaderMaterial({
    side: BackSide, depthWrite: false, depthTest: false, uniforms: { uTime: time }, defines: { FINE: q > 0 ? 1 : 0 },
    vertexShader: `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec3 vD; uniform float uTime; ${NOISE}
vec3 hex(float r, float g, float b){ return pow(vec3(r, g, b) / 255., vec3(2.2)); }
void main(){
  vec3 d = normalize(vD); float e = d.y; float az = atan(d.x, -d.z);
  float wob = (vnoise(vec2(az * 5., e * 14.)) - .5) * .05;
  float k = e + wob;
  vec3 col = mix(hex(255.,168.,92.), hex(244.,98.,124.), smoothstep(.02, .15, k));
  col = mix(col, hex(158.,58.,168.), smoothstep(.12, .26, k));
  col = mix(col, hex(78.,40.,158.), smoothstep(.22, .40, k));
  col = mix(col, hex(30.,18.,92.), smoothstep(.36, .75, k));
  // stars
  vec2 sp = vec2(az * 26., e * 30.); vec2 id = floor(sp), f = fract(sp) - .5; float r1 = h21(id);
  vec2 off = (vec2(h21(id + 3.), h21(id + 9.)) - .5) * .6; vec2 p = f - off;
  float tw = .55 + .45 * sin(uTime * (1. + r1 * 2.5) + r1 * 40.);
  float big = step(.9, r1); float star = step(.62, r1) * smoothstep(.10 + big * .06, .0, length(p));
  star += big * smoothstep(.34, 0., abs(p.x)) * smoothstep(.34, 0., abs(p.y)) * smoothstep(.035, 0., min(abs(p.x), abs(p.y)));
  float sky = smoothstep(.22, .5, e); vec3 stars = mix(vec3(1., .86, .7), vec3(.8, .95, 1.), h21(id + 5.)) * star * tw * sky * 1.6;
  // moon
  vec3 md = normalize(vec3(.115, .40, -1.)); vec3 mr = normalize(cross(md, vec3(0., 1., 0.))); vec3 mu = cross(mr, md);
  vec2 mp = vec2(dot(d, mr), dot(d, mu)) / .135; float front = step(0., dot(d, md)); float ml = length(mp);
  float disc = smoothstep(1., .975, ml) * front;
  float bite = smoothstep(.83, .86, length(mp - vec2(.42, .26)));
  float cres = disc * bite; float halo = front * exp(-ml * 1.35) * .75;
  float crater = smoothstep(.13, .10, length(mp - vec2(-.62, -.02))) + smoothstep(.09, .065, length(mp - vec2(-.48, -.52))) + smoothstep(.06, .04, length(mp - vec2(-.72, .3))) + smoothstep(.075, .05, length(mp - vec2(-.05, -.8)));
  col += vec3(1., .62, .46) * halo + vec3(1., .5, .6) * front * smoothstep(1.62, 1.5, ml) * .05 + vec3(1., .5, .6) * front * smoothstep(2.3, 2.15, ml) * .04;
  col = mix(col, col * .82 + vec3(.05, .03, .10), disc * (1. - bite) * .8);
  col += stars * (1. - disc);
  vec3 mc = mix(vec3(2.0, 1.25, .6), vec3(2.6, 2.2, 1.5), smoothstep(-.9, .5, mp.y) + (vnoise(mp * 5.) - .5) * .4);
  col = mix(col, mc * (1. - crater * .16), cres);
  // brushed clouds in two layers, lit from below by the town
  for (int i = 0; i < 1 + FINE; i++){ float fi = float(i);
    vec2 c = vec2(az * (3.4 + fi * 2.) + uTime * (.006 + fi * .004) + fi * 11., e * (13. + fi * 5.) - fi * 2.);
    float n = fbm(c + vec2(fbm(c * 1.7) * .9, 0.)); float band = smoothstep(.02, .14, e) * (1. - smoothstep(.36 + fi * .22, .62 + fi * .22, e));
    float a = smoothstep(.55, .62, n) * band * (1. - cres * .85); float lit = smoothstep(.0, .13, fbm(c + vec2(0., .55)) - n + .1);
    vec3 cc = mix(mix(hex(255.,170.,130.), hex(196.,92.,176.), smoothstep(.1, .4, e)), hex(92.,48.,154.), lit);
    col = mix(col, cc, a * (.8 - fi * .35)); }
  // far rooftops
  float cell = floor(az * 34.), cf = fract(az * 34.) - .5, hr = h21(vec2(cell, 2.)); float hgt = .035 + hr * .07 + max(0., .5 - abs(cf) * (1. + hr)) * .07;
  float roof = smoothstep(.003, -.003, e - hgt); col = mix(col, mix(hex(150.,74.,160.), hex(96.,50.,150.), hr), roof);
  col += vec3(1., .6, .2) * roof * step(.55, h21(vec2(cell, floor(e * 90.)))) * smoothstep(.12, .06, abs(cf)) * step(.25, fract(e * 90.)) * step(0., e) * .8;
  gl_FragColor = vec4(col * 1.06, 1.); ${OUT} }`,
  });
  const mesh = new Mesh(new SphereGeometry(200, 32, 20), m);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}

/** Swim shared by the body, the lanterns and their glows. Nose at +x, tail at -x. */
const swim = (v: string) => `{ float u = (8. - ${v}.x) / 26.; float a = u * u * 2.6;
  ${v}.y += sin(uTime * .85 - ${v}.x * .19) * (.35 + a); ${v}.z += sin(uTime * .42 - ${v}.x * .12) * a * .6; }`;

/** An old cloud that turned out to be a whale. It carries the Row's spare lanterns. */
function whale(q: Quality) {
  const parts: Part[] = [], lamps: Part[] = [], glows: Glow[] = [];
  const seg = q === 0 ? 14 : q === 1 ? 22 : 30;
  const girth = (x: number) => { const u = (x + 13) / 26; return 0.35 + 4.7 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.pow(Math.max(0, u), 1.25))), 0.72); };
  const body = deform(new SphereGeometry(1, seg, Math.round(seg * 0.7)).rotateZ(Math.PI / 2), (v) => {
    const x = v.x * 13, r = Math.hypot(v.y, v.z) || 1, g = r < 0.02 ? 0 : girth(x), y = v.y / r, z = v.z / r;
    const groove = y < -0.2 ? 1 - 0.045 * (1 + Math.cos(Math.atan2(z, -y) * 14)) * Math.min(1, Math.max(0, (x + 3) / 5)) : 1;
    v.set(x, y * g * (y < 0 ? 0.82 : 0.74) * groove + (x < -4 ? (x + 4) * (x + 4) * 0.022 : 0), z * g * 0.95 * groove);
  }, true);
  const back = body.clone(), bi = body.index!;
  const top: number[] = [], under: number[] = [], pos = body.attributes.position;
  for (let i = 0; i < bi.count; i += 3) {
    const a = bi.getX(i), b = bi.getX(i + 1), c = bi.getX(i + 2);
    const x = (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3, y = (pos.getY(a) + pos.getY(b) + pos.getY(c)) / 3;
    (y > -0.95 + Math.sin(x * 0.4) * 0.4 + (x < -4 ? (x + 4) * (x + 4) * 0.022 : 0) ? top : under).push(a, b, c);
  }
  back.setIndex(top); body.setIndex(under);
  parts.push({ geo: back, color: "#6f7be0" }, { geo: body, color: "#ffd9c4" });
  // cumulus along the spine
  let seed = 3; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < (q === 0 ? 10 : 24); i++) {
    const x = 9 - (i / (q === 0 ? 10 : 24)) * 19, g = girth(x), a = (rnd() - 0.5) * 1.9, r = 0.8 + rnd() * 1.15;
    parts.push({ geo: ball(1, q === 0 ? 8 : 12, q === 0 ? 6 : 8), color: ["#ffe9f0", "#ffd0dd", "#f3c3ef"][i % 3], at: M(x, Math.cos(a) * g * 0.7, Math.sin(a) * g * 0.9, 0, rnd(), 0, r * 1.35, r * 0.72, r * 1.15) });
  }
  const paddle = (w: number, l: number) => {
    const s = new Shape(); s.moveTo(0, -w * 0.35); s.bezierCurveTo(l * 0.4, -w * 0.9, l * 0.95, -w * 0.5, l, w * 0.25); s.bezierCurveTo(l * 0.75, w * 0.25, l * 0.4, w * 0.8, 0, w * 0.4);
    return new ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelSize: 0.22, bevelThickness: 0.18, bevelSegments: 2, curveSegments: 7, steps: 1 });
  };
  for (const side of [1, -1]) {
    parts.push({ geo: paddle(2.2, 5), color: "#5a62cf", at: M(4.2, -1.6, side * 3.6, side > 0 ? Math.PI / 2 : -Math.PI / 2, 0, -2.2 - 0.1 * side, 1).multiply(M(0, 0, 0, side * 0.35)) });
    parts.push({ geo: paddle(2.1, 4.6), color: "#6f7be0", at: M(-12.2, 1.75, 0, Math.PI / 2 * side, 0, 0).multiply(M(0, 0, 0, 0, 0, Math.PI * 0.68)) });
    // content, closed eye and a long smile
    parts.push({ geo: tube([[8.4, 0.25, side * 3.02], [8.9, -0.12, side * 3.0], [9.5, 0.18, side * 2.72]], 0.13, 8, 5), color: "#2a1746" });
    parts.push({ geo: tube([[12.4, -0.75, side * 0.95], [10.6, -1.25, side * 2.45], [8.2, -1.2, side * 3.45], [6.9, -0.55, side * 3.98]], 0.12, 12, 5), color: "#4a3a9c" });
    parts.push({ geo: ball(0.55, 10, 7), color: "#ff9fb4", at: M(8.5, -0.62, side * 3.12, 0, 0, 0, 1.2, 0.7, 0.4) });
    const rope: V3[] = [];
    for (let i = 0; i <= 7; i++) {
      const x = 10.5 - i * 3, g = girth(x) * 0.97, hang = i % 2 ? -0.15 : 0.32;
      rope.push([x, g * hang + (x < -4 ? (x + 4) * (x + 4) * 0.022 : 0), side * g * 1.02]);
    }
    parts.push({ geo: tube(rope, 0.09, q === 0 ? 20 : 40, 4), color: "#d9943a" });
    for (let i = 0; i < 7; i++) {
      const p = rope[i], y = p[1] - 1.05, z = p[2] + side * 0.35, hue = ["#ffc53d", "#ff7f9c", "#4dff9a", "#ffb37e"][i % 4];
      lamps.push({ geo: lathe([[0, -0.62], [0.3, -0.55], [0.56, -0.1], [0.42, 0.38], [0.16, 0.55], [0, 0.6]], 9), color: hue, at: M(p[0], y, z) });
      parts.push({ geo: lathe([[0, 0.3], [0.3, 0.1], [0.24, 0], [0, 0]], 8), color: "#7a4732", at: M(p[0], y + 0.5, z) });
      glows.push({ x: p[0], y, z, size: 2.6, color: hue, flicker: 0.6 });
    }
  }
  // a brass lamp on a long stalk leads the way
  parts.push({ geo: tube([[10.6, 1.5, 0], [12.2, 4, 0], [14.4, 4.4, 0], [15.3, 3.4, 0]], 0.13, 14, 5), color: "#d9943a" });
  lamps.push({ geo: ball(0.75, 12, 9), color: "#ffe08a", at: M(15.3, 2.7, 0) });
  glows.push({ x: 15.3, y: 2.7, z: 0, size: 5, color: "#ffc766", flicker: 0.5 });
  const skin = living("#ffffff", { vertex: true, rim: 0.9, glow: "#5b3ab0", glowPower: 0.26 }, "whale", swim("transformed"));
  const paper = living("#ffffff", { vertex: true, paint: 0.1 }, "whale-lamp", swim("transformed"));
  paper.emissive.set("#ff9c4a"); paper.emissiveIntensity = 0.9;
  skin.fog = paper.fog = false;
  const g = new Group(), glow = makeGlows(glows, 0.85, false, swim("at"));
  for (const [geo, mat] of [[mergeToy(parts), skin], [mergeToy(lamps), paper]] as const) {
    const m = new Mesh(geo, mat); m.frustumCulled = false; g.add(m);
  }
  for (const p of [...parts, ...lamps]) p.geo.dispose();
  g.add(glow);
  return { object: g, own: [skin, paper, glow.material] };
}

export function makeSky(q: Quality): Actor & { follow(x: number, z: number): void } {
  const object = new Group(), d = dome(q), w = whale(q);
  object.add(d, w.object);
  w.object.scale.setScalar(0.92);
  return {
    object,
    follow(x, z) { object.position.set(x * 0.8, 0, z); },
    update(_dt, t) {
      // a lazy oval above the lane, broadside to visitors at first
      const a = t * 0.045 + 0.1, dx = Math.cos(a) * 17, dz = -Math.sin(a) * 11;
      w.object.position.set(Math.sin(a) * 17 - 3, 34 + Math.sin(t * 0.2) * 1.2, -82 + Math.cos(a) * 11);
      w.object.rotation.set(0, Math.atan2(-dz, dx), Math.sin(t * 0.33) * 0.05);
    },
    dispose() { sweep(object, [d.material, ...w.own]); },
  };
}
