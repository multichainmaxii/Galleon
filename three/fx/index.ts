/**
 * Burning gold. Two draws: a pool of billboards (fire, sparks, stars, rings) and a pool of
 * coins that fly in, glow, sag and drip. All motion is a function of time in the shaders,
 * so a burn costs the CPU one buffer write and nothing at all per frame.
 */
import {
  BufferAttribute, Color, CustomBlending, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor,
  ShaderMaterial, type Vector3,
} from "three";
import type { Fx, Quality } from "../contracts";
import { turned } from "../props/shapes";
import { SHAPES_GLSL } from "../props/glsl";

const LIFE = 2.6;
const PYRE = 0, LICK = 1, SPARK = 2, STAR = 3, RING = 4, SHOCK = 5, GROUND = 6, FLASH = 7, DRIP = 8, JOY = 9, HAZE = 10;

const PATH = `
uniform float uTime;
const float TAU = 6.2831853;
float rise(float a, float b, float x){ return smoothstep(a, b, x); }
// Where a coin is at age t. seed: angle, height, delay, spin.
vec3 coinPath(float t, vec4 seed, float power, float size){
  float d = seed.z * .55, k = clamp((t - d) / .8, 0., 1.), e = 1. - pow(1. - k, 2.6);
  float orbit = mix(.62, .84, seed.y) * size, r = mix(3.1 * size + .5, orbit, e);
  float melt = rise(1.25 + d * .5, 2.0 + d * .4, t); r *= 1. - .55 * melt;
  float a = seed.x * TAU + e * 2.4 + max(0., t - d) * 2.7 + melt * 1.6;
  float y = mix(.7 + seed.y * 2.1, .42 + seed.y * 1.55, e) * size + sin(k * 3.14159) * .55 * size + sin(t * 4. + seed.x * 9.) * .04 - melt * .16 * size;
  return vec3(cos(a) * r, y, sin(a) * r);
}`;

const quadVertex = `
attribute vec4 aFrom; attribute vec4 aSeed; attribute vec4 aTint; attribute vec3 aInfo; // kind, power, size
varying vec2 vUv; varying vec4 vTint; varying float vKind; varying float vAge; varying float vSeed; varying float vPower;
${PATH}
void hide(){ gl_Position = vec4(2., 2., 2., 1.); }
void main(){
  float age = uTime - aFrom.w; int kind = int(aInfo.x + .5); float S = aInfo.z;
  vUv = position.xy; vTint = aTint; vKind = 0.; vAge = age; vSeed = aSeed.x * 40.; vPower = aInfo.y;
  if (age < 0. || age > ${(LIFE + 0.6).toFixed(1)}) { hide(); return; }
  vec3 p = aFrom.xyz; vec2 wide = vec2(.1); float turn = 0.; vec4 s = aSeed; bool flat_ = false;
  if (kind == ${PYRE}) {
    float grow = rise(0., .42, age) * (1. - .55 * rise(1.75, 2.5, age)); if (age > 2.5) { hide(); return; }
    wide = vec2(1.02 - .12 * rise(1.3, 1.7, age), 1.62) * S; p.y += wide.y * 1.0 + .05 * S; vKind = 20.; vTint.a = grow;
  } else if (kind == ${LICK}) { // tongues of fire on a tightening helix
    float d = s.y * 1.55, l = (age - d) / (.55 + s.z * .4); if (l < 0. || l > 1.) { hide(); return; }
    float a = s.x * TAU + l * 3.6 + age * 2.2, r = mix(.95, .3, l) * S * (.75 + .4 * s.w);
    p += vec3(cos(a) * r, (.12 + pow(l, 1.25) * (1.7 + s.w)) * S, sin(a) * r);
    wide = vec2(.3, .42) * S * (.6 + .7 * s.z) * sin(min(1., l * 1.35) * 2.2 + .5) * (1. - l * .55); turn = -sin(a) * .5; vKind = 2.; vTint.a *= rise(0., .12, l) * (1. - rise(.7, 1., l));
  } else if (kind == ${SPARK}) {
    float d = s.y * 1.9, l = (age - d) / (.7 + s.z * .6); if (l < 0. || l > 1.) { hide(); return; }
    float a = s.x * TAU + l * (2. + s.w * 3.), r = (.2 + .75 * l * s.w + .25 * s.z) * S;
    p += vec3(cos(a) * r, (.3 + l * (1.6 + 1.7 * s.w)) * S, sin(a) * r); wide = vec2(.02 + .02 * s.z) * S * (1. - l * l) ; vKind = 5.;
  } else if (kind == ${STAR}) { // thrown out by the pop, then drifting up
    float d = 1.56 + s.y * .28, l = (age - d) / (.75 + s.z * .55); if (l < 0. || l > 1.) { hide(); return; }
    float a = s.x * TAU, o = 1. - pow(1. - l, 3.2), el = (s.w - .28) * 1.9;
    p += vec3(cos(a) * cos(el), sin(el), sin(a) * cos(el)) * o * (1. + 1. * s.z) * S * 1.15; p.y += (1.15 + l * l * .55) * S;
    wide = vec2(.07 + .12 * s.y * s.z) * S * (1. - l * l) * (.75 + .25 * sin(age * 22. + s.x * 40.)); turn = l * (s.x - .5) * 2.; vKind = 1.;
  } else if (kind == ${RING}) {
    float l = (age - 1.55) / .7; if (l < 0. || l > 1.) { hide(); return; }
    wide = vec2(mix(.2, 2.7, 1. - pow(1. - l, 2.6))) * S; p.y += (1.05 - s.x * .75) * S; flat_ = true; vKind = 21.; vTint.a *= 1. - l * l;
  } else if (kind == ${SHOCK}) {
    float l = (age - 1.55) / .45; if (l < 0. || l > 1.) { hide(); return; }
    wide = vec2(mix(.2, 1.9, 1. - pow(1. - l, 2.4))) * S; p.y += 1.1 * S; vKind = 21.; vTint.a *= (1. - l) * .36;
  } else if (kind == ${GROUND}) {
    wide = vec2(2.1 * S * (.9 + .06 * sin(age * 21.) + .04 * sin(age * 34.))); p.y += .03; flat_ = true; vKind = 22.; vTint.a *= rise(0., .3, age) * (1. - rise(1.8, 2.6, age));
  } else if (kind == ${FLASH}) {
    float hit = s.x < .5 ? exp(-age * 7.) : rise(1.47, 1.56, age) * exp(-max(0., age - 1.56) * 6.); if (hit < .01) { hide(); return; }
    wide = vec2(s.x < .5 ? 1.1 : 2.1) * S * (.6 + .4 * hit); p.y += (s.x < .5 ? .4 : 1.1) * S; vTint.a *= hit; vKind = 0.;
  } else if (kind == ${DRIP}) { // shares a coin's seed, so drops leave from the coin
    float d = 1.42 + s.z * .3 + floor(aTint.a) * .11, l = (age - d) / .62; if (l < 0. || l > 1.) { hide(); return; }
    vec3 c = coinPath(d, s, aInfo.y, S); float land = max(.03, c.y - 2.6 * l * l * .8); p += vec3(c.x * (1. + l * .16), land, c.z * (1. + l * .16));
    wide = vec2(.042, .06) * S * (1. - .75 * rise(.6, 1., l)); if (land <= .031) wide *= vec2(1.7, .4); vKind = 23.; vTint.a = 1.;
  } else if (kind == ${HAZE}) { // coloured glow around each hot coin
    float t = age; vec3 c = coinPath(t, s, aInfo.y, S); p += c; float hot = rise(.75, 1.4, t) * (1. - rise(1.95, 2.35, t)); if (hot < .01) { hide(); return; }
    wide = vec2(.3) * S; vTint.a *= hot; vKind = 0.;
  } else { // small joys
    float l = age / (.65 + s.z * .55); if (l > 1.) { hide(); return; }
    float a = s.x * TAU, el = s.y * 2.2 - .7, o = 1. - pow(1. - l, 3.);
    p += vec3(cos(a) * cos(el), sin(el), sin(a) * cos(el)) * o * (.3 + .5 * s.w); p.y += l * .22 - l * l * .1;
    wide = vec2(s.z > .45 ? .1 : .026) * (.6 + .6 * s.w) * (1. - l * l); turn = l * (s.x - .5) * 3.; vKind = s.z > .45 ? 1. : 5.;
  }
  float c = cos(turn), n = sin(turn); vec2 q = position.xy * wide;
  if (flat_) { gl_Position = projectionMatrix * viewMatrix * vec4(p + vec3(q.x, 0., q.y), 1.); return; }
  vec4 mv = viewMatrix * vec4(p, 1.); mv.xy += mat2(c, n, -n, c) * q; gl_Position = projectionMatrix * mv;
  // Big soft shapes borrow a nearer depth so the pavement does not slice them.
  mv.z += kind == 0 ? .25 : kind == 1 || kind > 4 ? min(wide.y * 1.2, 2.2) : 0.; mv.z = min(mv.z, -.2);
  vec4 near_ = projectionMatrix * mv; gl_Position.z = near_.z / near_.w * gl_Position.w;
}`;

const quadFragment = `
uniform float uTime; varying vec2 vUv; varying vec4 vTint; varying float vKind; varying float vAge; varying float vSeed; varying float vPower;
${SHAPES_GLSL}
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
// A turning column of fire: x is wrapped round a cylinder so the stripes travel behind it.
vec4 pyre(vec2 uv, float grow){
  float h = uv.y * .5 + .5, t = vAge;
  float x = uv.x - sin(h * 5. - t * 6.) * .09 * h;
  float foot = sqrt(clamp(1. - pow(1. - min(1., h / .13), 2.), 0., 1.));
  float w = (.66 - .36 * pow(h, .8) + .09 * sin(h * 9. - t * 7.) * (1. - h)) * foot * mix(.4, 1., grow);
  float q = x / max(w, .001), a = asin(clamp(q, -.999, .999));
  // Stripes climb and turn; the front of the cylinder moves faster than its edges.
  float swirl = noise(vec2(a * 2.1 + h * 7. - t * 6.5, h * 4.4 - t * 5.)) * .66 + noise(vec2(a * 3.8 + h * 9. - t * 10., h * 8. - t * 9.)) * .34;
  float tall = mix(.12, 1.04, grow), left = 1. - h / tall;
  float heat = (1. - q * q) * .62 + left * .62 + (swirl - .5) * (1.1 + h * 1.5) - .28 - smoothstep(.55, .97, h) * 1.05;
  heat *= step(abs(q), 1.);
  float skirt = smoothstep(.10, .14, heat), mid = smoothstep(.34, .39, heat), hot = smoothstep(.66, .72, heat), white = smoothstep(.98, 1.06, heat);
  vec3 c = mix(vec3(.0, .10, .09), vec3(.0, .34, .07), mid); c = mix(c, vec3(.05, .92, .10), hot); c = mix(c, vec3(.75, 1.7, .22), white);
  c *= .85 + .3 * swirl;
  float halo = exp(-pow(abs(x) / (.46 - .14 * h), 2.) * 1.6) * smoothstep(1., .35, h) * smoothstep(0., .16, h) * grow;
  return vec4(c * skirt + vec3(.0, .20, .05) * halo * (1. - skirt), max(skirt * mix(.7, .92, mid), halo * .34)) * smoothstep(0., .25, grow);
}
void main(){
  float d = length(vUv);
  if (vKind > 22.5) { float k = smoothstep(1., .8, d); vec3 c = mix(vec3(1.25, .27, .01), vec3(1.8, 1.0, .2), smoothstep(.55, .0, length(vUv - vec2(-.2, .25)))); gl_FragColor = vec4(c * k, k); }
  else if (vKind > 21.5) { float g = max(0., 1. - d); float a = atan(vUv.y, vUv.x); float star = .85 + .15 * sin(a * 9. + vAge * 6.); gl_FragColor = vec4(vTint.rgb * g * g * 1.1 * vTint.a * star, g * g * vTint.a * .5); }
  else if (vKind > 20.5) { float e = abs(d - .88), r = smoothstep(.1, .0, e), core = smoothstep(.022, .008, e); float in_ = pow(smoothstep(.3, .88, d), 3.) * step(d, .88) * .2;
    gl_FragColor = vec4((vTint.rgb * (r * r * 1.1 + in_) + mix(vTint.rgb, vec3(1., 1., .7), .6) * core) * vTint.a, (r * .4 + core * .5 + in_ * .5) * vTint.a); }
  else if (vKind > 19.5) gl_FragColor = pyre(vUv, vTint.a);
  else gl_FragColor = moteShape(vUv, vTint, vKind, vSeed);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const coinVertex = `
attribute vec3 aBall; attribute vec4 aFrom; attribute vec4 aSeed; attribute vec2 aInfo;
varying vec3 vN; varying vec3 vV; varying float vHot; varying float vMelt; varying float vFace;
${PATH}
mat3 axis(vec3 a, float r){ float s = sin(r), c = cos(r), k = 1. - c; return mat3(k*a.x*a.x+c, k*a.x*a.y+a.z*s, k*a.z*a.x-a.y*s, k*a.x*a.y-a.z*s, k*a.y*a.y+c, k*a.y*a.z+a.x*s, k*a.z*a.x+a.y*s, k*a.y*a.z-a.x*s, k*a.z*a.z+c); }
void main(){
  float t = uTime - aFrom.w, S = aInfo.y; float off = aSeed.z * .3;
  if (t < aSeed.z * .5 || t > 2.5) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float melt = rise(1.2 + off, 1.75 + off, t), gone = rise(1.85 + off, 2.3 + off * .5, t); vHot = rise(.8, 1.45, t); vMelt = melt; vFace = length(position.xz) / .13;
  vec3 c = coinPath(t, aSeed, aInfo.x, S);
  mat3 m = axis(normalize(vec3(sin(aSeed.x * 40.), .5, cos(aSeed.x * 31.))), t * (5. + 5. * aSeed.w) * (1. - .55 * melt) + aSeed.x * 20.);
  vec3 p = m * position, n = m * normal;
  // Sag: round off into a heavy drop with a tail.
  vec3 b = aBall; vec3 drop = b * .088; drop.y = b.y > 0. ? b.y * (.088 + .10 * b.y * b.y * melt) : b.y * .088;
  float jelly = sin(t * 17. + aSeed.x * 30.) * .16 * melt * (1. - gone); drop *= vec3(1. - jelly * .5, 1. + jelly, 1. - jelly * .5);
  p = mix(p, drop, melt); n = normalize(mix(n, b, melt));
  float s = (.85 + .5 * aSeed.w) * S * rise(aSeed.z * .5, aSeed.z * .5 + .15, t) * (1. - gone);
  vec4 mv = viewMatrix * vec4(aFrom.xyz + c + p * s, 1.); vN = mat3(viewMatrix) * n; vV = -mv.xyz; gl_Position = projectionMatrix * mv;
}`;
const coinFragment = `
varying vec3 vN; varying vec3 vV; varying float vHot; varying float vMelt; varying float vFace;
void main(){
  vec3 n = normalize(vN), v = normalize(vV); vec3 l = normalize(vec3(.4, .8, .55)); float d = dot(n, l) * .5 + .5;
  vec3 c = mix(vec3(.36, .06, .02), vec3(1., .36, .012), smoothstep(.15, .75, d)); c += vec3(1., .8, .35) * pow(max(0., dot(n, normalize(l + v))), 34.) * 1.3;
  float groove = smoothstep(.62, .7, vFace) * smoothstep(.8, .72, vFace) * (1. - vMelt); c *= 1. - groove * .45;
  float rim = pow(1. - max(0., dot(n, v)), 2.5); c += vec3(.05, .7, .15) * rim * .6;
  vec3 hot = mix(vec3(.95, .10, .003), vec3(1.7, .58, .02), smoothstep(.3, 1., dot(n, v) * .5 + d * .5)); hot += vec3(1., .9, .5) * pow(max(0., dot(n, normalize(l + v))), 70.) * .8; c = mix(c, hot, vHot * (.5 + .5 * vMelt));
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const SETUP = [{ quads: 420, coins: 48 }, { quads: 1100, coins: 110 }, { quads: 1800, coins: 160 }] as const;

/** A coin whose every point also knows its place on a ball, so it can melt into a drop. */
function softCoin(r: number, h: number, seg: number) {
  const line = [[0, -0.5], [0.7, -0.45], [1, -0.35], [1.02, 0], [0.97, 0.5], [0.8, 0.6], [0.7, 0.25], [0.35, 0.3], [0, 0.45]].map(([x, y]) => [x * r, y * h] as const);
  const g = turned(line, seg), n = line.length, count = g.attributes.position.count, ball = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const a = (Math.floor(i / n) / seg) * Math.PI * 2, lat = ((i % n) / (n - 1) - 0.5) * Math.PI;
    ball.set([Math.sin(a) * Math.cos(lat), Math.sin(lat), Math.cos(a) * Math.cos(lat)], i * 3);
  }
  g.setAttribute("aBall", new BufferAttribute(ball, 3));
  return g;
}

export function makeFx(q: Quality): Fx {
  const { quads, coins } = SETUP[q], object = new Group(), uTime = { value: 0 }, tint = new Color();
  const pool = (count: number, base: InstancedBufferGeometry, sizes: Record<string, number>) => {
    const at: Record<string, InstancedBufferAttribute> = {};
    for (const [name, size] of Object.entries(sizes)) { const a = new InstancedBufferAttribute(new Float32Array(count * size), size); at[name] = a; base.setAttribute(name, a); }
    for (let i = 0; i < count; i++) at.aFrom.setW(i, -99);
    base.instanceCount = count;
    return at;
  };
  const quad = new InstancedBufferGeometry();
  quad.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  quad.setIndex([0, 1, 2, 0, 2, 3]);
  const Q = pool(quads, quad, { aFrom: 4, aSeed: 4, aTint: 4, aInfo: 3 });
  const disc = new InstancedBufferGeometry(), shape = softCoin(0.13, 0.042, q === 0 ? 10 : 18);
  disc.index = shape.index; disc.setAttribute("position", shape.attributes.position); disc.setAttribute("normal", shape.attributes.normal); disc.setAttribute("aBall", shape.attributes.aBall);
  const C = pool(coins, disc, { aFrom: 4, aSeed: 4, aInfo: 2 });
  const fire = new ShaderMaterial({ uniforms: { uTime }, vertexShader: quadVertex, fragmentShader: quadFragment, transparent: true, depthWrite: false, side: 2, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: OneFactor, blendDstAlpha: OneMinusSrcAlphaFactor });
  const gold = new ShaderMaterial({ uniforms: { uTime }, vertexShader: coinVertex, fragmentShader: coinFragment });
  const fireMesh = new Mesh(quad, fire), coinMesh = new Mesh(disc, gold);
  fireMesh.frustumCulled = coinMesh.frustumCulled = false; fireMesh.renderOrder = 5;
  fireMesh.visible = coinMesh.visible = false;
  object.add(coinMesh, fireMesh);

  let now = 0, nextQuad = 0, nextCoin = 0, quadsUntil = -1, coinsUntil = -1;
  const rand = Math.random;
  const put = (at: Vector3, kind: number, power: number, size: number, color: string, alpha: number, a = rand(), b = rand(), c = rand(), d = rand()) => {
    const i = nextQuad; nextQuad = (nextQuad + 1) % quads;
    Q.aFrom.setXYZW(i, at.x, at.y, at.z, now); Q.aSeed.setXYZW(i, a, b, c, d);
    tint.set(color); Q.aTint.setXYZW(i, tint.r, tint.g, tint.b, alpha); Q.aInfo.setXYZ(i, kind, power, size);
  };
  const sent = (set: Record<string, InstancedBufferAttribute>) => { for (const a of Object.values(set)) a.needsUpdate = true; };
  const GREENS = ["#0be04a", "#38ff5c", "#a8ff3a", "#00b96a"], GEMS = ["#ffd23a", "#5dff7a", "#fff2a8", "#ff9ed8", "#7de8ff"];
  return {
    object,
    burn(at, power) {
      const p = Math.min(1, Math.max(0, power)), size = 0.62 + 0.55 * p, k = q === 0 ? 0.4 : q === 1 ? 0.75 : 1;
      // Keep one burn's sprites in painting order: ground and column first, stars last.
      const licks = Math.round((26 + 44 * p) * k), sparks = Math.round((50 + 120 * p) * k), stars = Math.round((28 + 80 * p) * k), n = Math.round((12 + 32 * p) * (q === 0 ? 0.6 : 1));
      if (nextQuad + licks + sparks + stars + n * 3 + 8 > quads) nextQuad = 0;
      if (nextCoin + n > coins) nextCoin = 0;
      put(at, GROUND, p, size, "#12d957", 0.9);
      put(at, PYRE, p, size, "#ffffff", 1);
      put(at, FLASH, p, size, "#4dff5a", 0.7, 0);
      for (let i = 0; i < licks; i++) put(at, LICK, p, size, GREENS[i % 4], 0.9);
      for (let i = 0; i < n; i++) {
        const a = (i + rand() * 0.7) / n, b = rand(), c = rand(), d = rand(), j = nextCoin; nextCoin = (nextCoin + 1) % coins;
        C.aFrom.setXYZW(j, at.x, at.y, at.z, now); C.aSeed.setXYZW(j, a, b, c, d); C.aInfo.setXY(j, p, size);
        put(at, HAZE, p, size, "#ff6a08", 0.2, a, b, c, d);
        for (let m = 0; m < (q === 0 ? 1 : 2); m++) put(at, DRIP, p, size, "#ffb020", m + 0.5, a, b, c, d);
      }
      for (let i = 0; i < sparks; i++) put(at, SPARK, p, size, i % 3 ? GREENS[i % 4] : "#ffd45a", 1);
      put(at, FLASH, p, size, "#7dff3a", 0.42, 1);
      put(at, RING, p, size, "#3dff6a", 1, 0); if (p > 0.35) put(at, RING, p, size * 0.72, "#ffc93a", 0.9, 0.9);
      put(at, SHOCK, p, size, "#b8ff6a", 0.9);
      for (let i = 0; i < stars; i++) put(at, STAR, p, size, GEMS[i % 5], 1);
      sent(Q); sent(C); quadsUntil = coinsUntil = now + LIFE + 0.7; fireMesh.visible = coinMesh.visible = true;
    },
    sparkle(at, color, count = 14) {
      const n = Math.min(count, q === 0 ? 24 : 60);
      for (let i = 0; i < n; i++) put(at, JOY, 0, 1, i % 4 === 3 ? "#fff6d0" : color, 1);
      sent(Q); quadsUntil = Math.max(quadsUntil, now + 1.4); fireMesh.visible = true;
    },
    update(_dt, t) { now = t; uTime.value = t; fireMesh.visible = t < quadsUntil; coinMesh.visible = t < coinsUntil; },
    dispose() { quad.dispose(); disc.dispose(); shape.dispose(); fire.dispose(); gold.dispose(); object.removeFromParent(); },
  };
}
