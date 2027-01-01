/** Green fire, hot gold, mist and embers. Everything is a function of age, in linear light, premultiplied. */
import { SHAPES_GLSL, STRUCK_GLSL } from "../props/glsl";

export const LIFE = 4.3, POP = 1.55;
export const SPARK = 2, BLAST = 3, PUFF = 4, FLASH = 5, RISE = 6, JOY = 7, SOOT = 8;
export const POOL = 0, WAVE = 1;

/** Fire, smoke and shimmer in one marched column. */
export const pyreVertex = `
attribute vec4 aFrom; attribute vec4 aInfo; uniform float uTime; varying vec3 vW; varying vec3 vBase; varying vec4 vI; varying float vAge;
void main(){ float age = uTime - aFrom.w; vAge = age; vI = aInfo; vBase = aFrom.xyz; if (age < 0. || age > 3.6) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float S = aInfo.x; vec3 c = aFrom.xyz + vec3(0., 1.62 * S, 0.); vec3 to = normalize(cameraPosition - c), side = normalize(cross(vec3(0., 1., 0.), to)), up = vec3(0., 1., 0.);
  vec3 p = c + side * position.x * 1.15 * S + up * (position.y * 2.35 - .45) * S; vW = p; vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; mv.z = min(mv.z + .95 * S, -.2); vec4 q = projectionMatrix * mv; gl_Position.z = q.z / q.w * gl_Position.w; }`;
export const pyreFragment = (steps: number) => `
precision highp sampler3D; uniform sampler3D uNoise; varying vec3 vW; varying vec3 vBase; varying vec4 vI; varying float vAge;
float hs(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main(){ float S = vI.x, t = vAge, seed = vI.z; vec3 ro = (cameraPosition - vBase) / S, rd = normalize(vW - cameraPosition);
  float grow = smoothstep(.05, .7, t), pop = smoothstep(${(POP - 0.1).toFixed(2)}, ${POP.toFixed(2)}, t) * exp(-max(0., t - ${POP.toFixed(2)}) * 4.2), die = smoothstep(1.75, 2.75, t); float H = mix(.35, 2.25, grow) * (1. + pop * .42) * (1. - die * .72), fire = (1. - smoothstep(2.1, 2.9, t)) * smoothstep(0., .18, t); float wide = mix(.55, 1., grow) * (1. + pop * .5) * (1. - die * .5);
  // the part of the ray inside a standing cylinder
  float a = dot(rd.xz, rd.xz), b = dot(ro.xz, rd.xz), c = dot(ro.xz, ro.xz) - 1.0; float disc = b * b - a * c; if (disc < 0.) discard; disc = sqrt(disc); float n0 = max((-b - disc) / a, 0.), n1 = (-b + disc) / a; float y0 = (0. - ro.y) / rd.y, y1 = (3.5 - ro.y) / rd.y; n0 = max(n0, min(y0, y1)); n1 = min(n1, max(y0, y1)); if (n1 <= n0) discard;
  float dt = (n1 - n0) / ${steps.toFixed(1)}, x = n0 + dt * hs(gl_FragCoord.xy + fract(t) * 91.); vec3 col = vec3(0.); float T = 1.;
  for (int i = 0; i < ${steps}; i++) { vec3 p = ro + rd * x; x += dt; float h = p.y / H, r = length(p.xz); 
    float an = p.y * 1.5 - t * 2.1 + seed * 6., cs = cos(an), sn = sin(an); vec2 q = mat2(cs, -sn, sn, cs) * p.xz; vec3 u = vec3(q.x, p.y * .46 - t * 1.35, q.y) + seed; u.xz += (texture(uNoise, u * .8 + .4).r - .5) * .42;
    float n = texture(uNoise, u * .62).r, n2 = texture(uNoise, u * vec3(1.9, 1.15, 1.9) + vec3(0., -t * .55, .3)).r; float fil = 1. - abs(2. * (n * .35 + n2 * .65) - 1.) * 2.6; fil = clamp(fil, 0., 1.); n = (n * .6 + n2 * .4 - .5) * 2.9;
    float w = (.46 - .30 * pow(clamp(h, 0., 1.), .75)) * wide * sqrt(clamp(h * 9. + .25, 0., 1.)); float lean = .10 * sin(p.y * 2.1 - t * 3.) * h; r = length(p.xz - vec2(lean, -lean * .6));
    float d = w - r + n * (.15 + .30 * clamp(h, 0., 1.4)) - smoothstep(.55, 1.15, h) * .34; float body = smoothstep(.0, .09, d) * fire * (.22 + .78 * fil * fil);
    float heat = smoothstep(.02, .40, d + (1. - h) * .08) * (1.10 - .60 * h) * (.35 + .75 * fil);
    // hollow at the foot, where the gold is; ragged and dark at the crown
    vec3 e = mix(vec3(.002, .055, .020), vec3(.008, .50, .145), smoothstep(.08, .5, heat)); e = mix(e, vec3(.24, 1.7, .55), smoothstep(.55, 1.05, heat)); e += vec3(.9, .36, .06) * smoothstep(.16, .0, h) * .4;
    float sm = smoothstep(-.42, .02, d + .12 * h) * (1. - body * .85) * smoothstep(.42, 1.0, h + n * .12) * (1. - smoothstep(2.4, 3.5, t)); sm *= smoothstep(3.45, 2.2, p.y) * smoothstep(.98, .7, length(p.xz));
    vec3 lit = vec3(.012, .015, .015) + vec3(.010, .16, .055) * exp(-max(0., h - .55) * 2.6) * fire * (.7 + n * .5) * (1. + pop * 2.);
    body *= mix(.16, 1., smoothstep(.02, .30, p.y)); float dens = body * 3.4 + sm * 4.2; float k = 1. - exp(-dens * dt); vec3 src = (e * body * 3.4 * (1.25 + .45 * pop) + lit * sm * 4.2) / max(dens, 1e-3); col += T * k * src; T *= 1. - k; if (T < .02) break; }
  gl_FragColor = vec4(col, 1. - T); }`;

/** Things that lie on the paving: the pool of gold with its scorch, and the wave that runs out through the mist. */
export const flatVertex = `
attribute vec4 aFrom; attribute vec4 aInfo; uniform float uTime; varying vec2 vUv; varying vec4 vI; varying float vAge;
void main(){ float age = uTime - aFrom.w; vAge = age; vI = aInfo; vUv = position.xy; float S = aInfo.x; bool wave = aInfo.y > .5; if (age < (wave ? ${(POP - 0.05).toFixed(2)} : .2) || age > (wave ? 3.2 : ${LIFE})) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec3 p = aFrom.xyz + vec3(position.x, wave ? .10 : .0, -position.y) * (wave ? 3.6 : 1.15) * S; if (wave) p.y = aFrom.y + .10; vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; mv.xyz *= 1. - min(.35, .22 / max(.5, -mv.z) * 1.4); vec4 q = projectionMatrix * mv; gl_Position.z = q.z / q.w * gl_Position.w; }`;
export const flatFragment = `
precision highp sampler3D; uniform sampler3D uNoise; varying vec2 vUv; varying vec4 vI; varying float vAge;
void main(){ float r = length(vUv), t = vAge, s = vI.z; if (r > 1.) discard;
  if (vI.y > .5) { // the wave
    float l = (t - ${(POP - 0.05).toFixed(2)}) / 1.6, R = 1. - pow(1. - clamp(l, 0., 1.), 2.7); float n = texture(uNoise, vec3(vUv * 1.7, t * .35 + s)).r * .6 + texture(uNoise, vec3(vUv * 4.6, t * .6 - s)).r * .4; float e = r - R * .93 + (n - .5) * .16;
    float crest = exp(-pow(e / .055, 2.)), wake = smoothstep(-.42, -.02, e) * smoothstep(.05, -.03, e); float fade = pow(1. - clamp(l, 0., 1.), 1.5) * smoothstep(1., .8, r);
    float mist = (crest * .75 + wake * .42 * smoothstep(.32, .68, n)) * fade; vec3 c = mix(vec3(.05, .085, .085), vec3(.05, .95, .32), clamp(fade * 1.15, 0., 1.)) * (.5 + n); gl_FragColor = vec4(c * mist * .6 + vec3(.05, 1.3, .42) * crest * fade * fade * .16, mist * .5); return; }
  float m = smoothstep(.75, 1.5, t), gone = smoothstep(${POP.toFixed(2)}, 2.25, t); vec3 q = vec3(vUv * 1.6, s + t * .05); float n = texture(uNoise, q).r * .65 + texture(uNoise, q * 3.1).r * .35, f = texture(uNoise, vec3(vUv * 2.3 + vec2(t * .10, -t * .07), t * .25)).r;
  float edge = mix(.10, .50, m) + (n - .5) * .55 * m - r; float gold = smoothstep(0., .035, edge) * m * (1. - smoothstep(n - .06, n + .02, gone * 1.25 - .1)); 
  // liquid metal: a dull skin that keeps tearing, brightest along the tears, with the fire lying on it in ripples
  float f2 = texture(uNoise, vec3(vUv * 5.2 - vec2(t * .09, t * .12), t * .4 + s)).r; float tear = smoothstep(.16, .0, abs(f - .5)) * .75 + smoothstep(.09, .0, abs(f2 - .5)) * .4; vec2 slope = vec2(dFdx(f * .6 + f2 * .4), dFdy(f * .6 + f2 * .4)) / max(length(vec2(dFdx(vUv.x), dFdy(vUv.y))), 1e-5);
  float shine = pow(clamp(1. - abs(slope.y * .55 + slope.x * .3 - .55), 0., 1.), 7.); vec3 hot = mix(vec3(.17, .020, .002), vec3(1.15, .34, .035), clamp(tear + smoothstep(.5, .75, f) * .35, 0., 1.)) + vec3(1.0, .52, .12) * pow(tear, 3.) * .55; hot *= mix(.35, 1., smoothstep(0., .09, edge)); hot += vec3(.12, .85, .33) * shine * .55;
  hot = mix(hot, vec3(.05, 1.1, .36) * (.25 + tear), smoothstep(${(POP - 0.12).toFixed(2)}, ${(POP + 0.1).toFixed(2)}, t));
  float char = smoothstep(.98, .25, r + (n - .5) * .8) * smoothstep(.6, 1.6, t) * (1. - smoothstep(3.2, ${LIFE}, t)); float n3 = texture(uNoise, vec3(vUv * 3.3, s + .7)).r; float crack = (smoothstep(.030, .0, abs(n - .5)) + .6 * smoothstep(.022, .0, abs(n3 - .5))) * smoothstep(.72, .15, r + (n3 - .5) * .5) * gone * (1. - smoothstep(1.9, 3.5, t));
  float halo = exp(-r * r * 7.) * m * (1. - gone);
  vec3 c = hot * gold + vec3(.03, 1.1, .34) * crack * (1. - gold) + vec3(.55, .20, .03) * halo * (1. - gold) * .35; gl_FragColor = vec4(c, max(gold, char * .72)); }`;

export const quadVertex = `
attribute vec4 aFrom; attribute vec4 aSeed; attribute vec4 aTint; attribute vec3 aInfo; uniform float uTime;
varying vec2 vUv; varying vec4 vTint; varying float vKind; varying float vSeed;
const float TAU = 6.2831853; float rise(float a, float b, float x){ return smoothstep(a, b, x); } void hide(){ gl_Position = vec4(2., 2., 2., 1.); }
vec3 thrown(float x, vec4 s, float S){ float a = s.x * TAU, el = s.w * 1.25 + .12, v = (2.1 + 3.4 * s.z) * S; float o = (1. - exp(-x * 1.9)) / 1.9; vec3 p = vec3(cos(a) * cos(el), sin(el) * 1.25, sin(a) * cos(el)) * v * o; p.y += .35 * S - 2.9 * x * x; return p; }
void main(){ float age = uTime - aFrom.w; int kind = int(aInfo.x + .5); float S = aInfo.z; vUv = position.xy; vTint = aTint; vKind = 5.; vSeed = aSeed.x * 40.; vec4 s = aSeed; vec3 p = aFrom.xyz, vel = vec3(0.); vec2 wide = vec2(.1); float turn = 0., pull = 0.; bool streak = false;
  if (age < 0. || age > ${LIFE}) { hide(); return; }
  if (kind == ${SPARK}) { float d = .1 + s.y * 2.2, l = (age - d) / (.6 + s.z * .7); if (l < 0. || l > 1.) { hide(); return; }
    float a = s.x * TAU + l * (1.5 + s.w * 3.), r = (.12 + .5 * l * s.w + .2 * s.z) * S; vec3 o = vec3(cos(a) * r + sin(age * 5. + s.x * 30.) * .06 * l, (.2 + l * (1.5 + 1.9 * s.w)) * S, sin(a) * r); p += o; vel = vec3(-sin(a) * .4, 1.6 + s.w, cos(a) * .4); streak = true; wide = vec2(.0065 + .006 * s.z, .022 + .03 * s.w) * S * (1. - l * l);
  } else if (kind == ${BLAST}) { float x = age - ${POP.toFixed(2)} - s.y * .05, L = .55 + s.z * 1.1; if (x < 0. || x > L) { hide(); return; }
    vec3 o = thrown(x, s, S), o2 = thrown(x + .02, s, S); vel = (o2 - o) * 50.; if (o.y < .02) { o.y = .02; vel = vec3(.01, 0., 0.); } p += o; streak = true; float l = x / L; wide = vec2(.0085 + .006 * s.y, .016 + min(.10, length(vel) * .014)) * S * (1. - l * l); vTint.rgb *= 1.6 * (1. - l * .6);
  } else if (kind == ${PUFF}) { float x = age - ${POP.toFixed(2)}, l = x / (1.2 + s.z * .7); if (l < 0. || l > 1.) { hide(); return; }
    float a = s.x * TAU, r = (.35 + 2.7 * (1. - pow(1. - l, 2.6)) * (.75 + .25 * s.w)) * S; p += vec3(cos(a) * r, (.10 + .30 * l * s.y) * S, sin(a) * r); wide = vec2(.34, .20) * S * (.6 + 1.1 * l) * (.7 + .6 * s.w); turn = l * (s.y - .5); vKind = 6.; float k = 1. - l; vTint.rgb = mix(vec3(.045, .058, .062), vTint.rgb, k * k); vTint.a *= rise(0., .06, l) * k * k * .5; pull = .5;
  } else if (kind == ${FLASH}) { float h = s.x < .5 ? exp(-age * 9.) * .5 : rise(${(POP - 0.07).toFixed(2)}, ${POP.toFixed(2)}, age) * exp(-max(0., age - ${POP.toFixed(2)}) * 7.); if (h < .01) { hide(); return; } wide = vec2(s.x < .5 ? .9 : 2.4) * S * (.6 + .4 * h); p.y += (s.x < .5 ? .2 : .75) * S; vTint.a *= h; vKind = 0.; pull = 3.5;
  } else if (kind == ${RISE}) { float d = 1.45 + s.y * 1.1, l = (age - d) / (1.2 + s.z * 1.3); if (l < 0. || l > 1.) { hide(); return; }
    float a = s.x * TAU, r = (.08 + .5 * s.w) * S; vec3 o = vec3(cos(a) * r, .05, sin(a) * r); o.y += (l * (1.1 + 2.2 * s.z)) * S; o.x += (sin(l * 5. + s.x * 30.) * .16 + sin(l * 13. + s.y * 30.) * .04) * l * S; o.z += cos(l * 4.3 + s.w * 30.) * .16 * l * S; p += o; wide = vec2(.010 + .012 * s.w * s.w) * S * (1. - l * .6); vTint.a *= rise(0., .08, l) * (1. - l) * (.55 + .45 * sin(age * (9. + 9. * s.y) + s.x * 50.));
  } else if (kind == ${SOOT}) { float d = 1.0 + s.y * 1.3, l = (age - d) / (1.5 + s.z * .5); if (l < 0. || l > 1.) { hide(); return; } float a = s.x * TAU; p += vec3(cos(a) * (.12 + .38 * l), 1.15 + l * 1.75, sin(a) * (.12 + .38 * l)) * S; wide = vec2(.30 + .55 * l) * S * (.7 + .5 * s.w); turn = l * (s.x - .5) * 2.; vKind = 6.; vTint.a *= rise(0., .25, l) * (1. - rise(.4, 1., l)) * .55;
  } else { float l = age / (.75 + s.z * .9); if (l > 1.) { hide(); return; } float a = s.x * TAU, el = s.y * 2.0 - .5, o = 1. - pow(1. - l, 3.4); vec3 q = vec3(cos(a) * cos(el), sin(el), sin(a) * cos(el)) * o * (.10 + .34 * s.w); q.y += l * .16 - l * l * .10; q.x += sin(l * 7. + s.x * 40.) * .03 * l; p += q; vKind = s.w > .93 ? 1. : 5.; wide = vec2(vKind < 2. ? .035 : .0055 + .0055 * s.y) * (1. - l * .7); vTint.a *= (1. - l * l) * (.7 + .3 * sin(age * 21. + s.x * 60.)); }
  vec4 mv = viewMatrix * vec4(p, 1.); vec2 q = position.xy * wide; if (streak) { vec2 v = (viewMatrix * vec4(vel, 0.)).xy; v = normalize(v + 1e-4); mv.xy += v * q.y + vec2(v.y, -v.x) * q.x; } else { float c = cos(turn), n = sin(turn); mv.xy += mat2(c, n, -n, c) * q; }
  gl_Position = projectionMatrix * mv; if (pull > 0.) { mv.z = min(mv.z + pull, -.2); vec4 k = projectionMatrix * mv; gl_Position.z = k.z / k.w * gl_Position.w; } }`;
export const quadFragment = `
varying vec2 vUv; varying vec4 vTint; varying float vKind; varying float vSeed;
${SHAPES_GLSL}
void main(){ gl_FragColor = moteShape(vUv, vTint, vKind, vSeed); }`;

/** Coins fall, clatter into a heap, take the heat, sag into each other and run. */
export const coinVertex = `
attribute vec3 aBall; attribute vec4 aFrom; attribute vec4 aSeed; attribute vec4 aSlot; attribute vec2 aInfo; uniform float uTime;
varying vec3 vN; varying vec3 vViewPosition; varying vec3 vWN; varying vec3 vW; varying vec2 vFace; varying float vHot; varying float vMelt; varying float vDeep; varying float vSeed;
mat3 axis(vec3 a, float r){ float s = sin(r), c = cos(r), k = 1. - c; return mat3(k*a.x*a.x+c, k*a.x*a.y+a.z*s, k*a.z*a.x-a.y*s, k*a.x*a.y-a.z*s, k*a.y*a.y+c, k*a.y*a.z+a.x*s, k*a.z*a.x+a.y*s, k*a.y*a.z-a.x*s, k*a.z*a.z+c); }
void main(){ float t = uTime - aFrom.w, S = aInfo.y, d = aSeed.z, x = t - d; if (x < 0. || t > 1.75) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float T = .40, k = min(x / T, 1.), b = clamp((x - T) / .15, 0., 1.), b2 = clamp((x - T - .15) / .09, 0., 1.); vec3 slot = aSlot.xyz * S; float a = aSeed.x * 6.2831853;
  float melt = smoothstep(.95 + .22 * aSeed.y, 1.5, t); vHot = smoothstep(.42 + .22 * aSlot.w, 1.12 + .15 * aSlot.w, t); vMelt = melt; vDeep = aSlot.w; vSeed = aSeed.x; vFace = position.xz / .075;
  vec3 c = slot; c.y += 2.3 * S * (1. - k * k) + .075 * S * 4. * b * (1. - b) + .018 * S * 4. * b2 * (1. - b2); c.xz += vec2(cos(a), sin(a)) * .32 * S * (1. - k); 
  // the heap loses its spine, then spreads
  c.y = mix(c.y, .012 * S, melt * .93); c.xz *= 1. + melt * .42; 
  float loose = (1. - k) + .16 * sin(b * 3.14) ; mat3 m = axis(normalize(vec3(sin(aSeed.x * 40.), .25, cos(aSeed.x * 31.))), loose * (7. + 9. * aSeed.w)) ; vec3 lean = normalize(vec3(cos(aSeed.w * 6.28), 0., sin(aSeed.w * 6.28))); m = m * axis(lean, (.12 + .62 * aSeed.y) * (1. - melt)); m = m * axis(vec3(0., 1., 0.), aSeed.x * 50.);
  vec3 p = m * position, n = m * normal; float wob = 1. + .18 * sin(t * 15. + aSeed.x * 40.) * melt * (1. - melt) * 2.; vec3 drop = aBall * vec3(.098, .030 * wob, .098); drop.y *= aBall.y < 0. ? .4 : 1.; vec3 dn = normalize(aBall * vec3(1., 2.6, 1.));
  // the edge goes first, and hangs
  float soft = smoothstep(0., .6, melt); p.y -= soft * (1. - melt) * dot(position.xz, position.xz) * 3.2; p = mix(p, drop, melt); n = normalize(mix(n, dn, melt)); float s = S * (.92 + .22 * aSeed.w) * (1. - smoothstep(1.5, 1.72, t));
  vec3 w = aFrom.xyz + c + p * s; vW = w; vWN = n; vec4 mv = viewMatrix * vec4(w, 1.); vN = mat3(viewMatrix) * n; vViewPosition = -mv.xyz; gl_Position = projectionMatrix * mv; mv.z = min(mv.z + .10, -.2); vec4 q = projectionMatrix * mv; gl_Position.z = q.z / q.w * gl_Position.w; }`;
export const coinFragment = (lamps: number) => `
varying vec3 vN; varying vec3 vViewPosition; varying vec3 vWN; varying vec3 vW; varying vec2 vFace; varying float vHot; varying float vMelt; varying float vDeep; varying float vSeed;
uniform vec3 uLamp[9]; uniform vec3 uLampC[9]; uniform float uFire;
#define sat(x) clamp(x, 0., 1.)
vec3 wd(vec3 d){ return normalize((vec4(d, 0.) * viewMatrix).xyz); }
float hs(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y); }
${STRUCK_GLSL}
void main(){ float r = length(vFace), h = struck(vFace) * (1. - vMelt), wear = vn(vFace * 3. + vSeed * 90.) * .6 + vn(vFace * 9. - vSeed * 50.) * .4; vec3 n = normalize(vN); n = r < .97 ? bumpBy(n, h * .0022 + wear * .0006 * (1. - vMelt)) : n; vec3 v = normalize(vViewPosition);
  if (r > .97) { float reed = sin(atan(vFace.y, vFace.x) * 70.); n = normalize(n + vec3(.0, .0, reed * .12)); h = .6; }
  vec3 wn = wd(n), wr = reflect(-wd(v), wn); vec3 f0 = mix(vec3(.42, .24, .085), vec3(.86, .56, .24), clamp(h * .7 + wear * .45, 0., 1.)); float grime = smoothstep(.55, .8, wear) * (1. - h) * .7; f0 *= 1. - grime * .75; float gl = mix(60., 16., grime);
  vec3 env = mix(vec3(.030, .040, .065), vec3(.012, .020, .045), clamp(wr.y, 0., 1.)); env += vec3(.34, .15, .06) * exp(-abs(wr.y - .05) * 8.) * .5; env = mix(env, vec3(.012), smoothstep(0., -.4, wr.y)); env += vec3(.02, .17, .055) * uFire * (.15 + .85 * smoothstep(-.2, .8, wr.y));
  vec3 c = f0 * env * 1.6; for (int i = 0; i < ${lamps}; i++) { vec3 l = uLamp[i] - vW; float d2 = dot(l, l); l *= inversesqrt(d2 + 1e-4); float at = 1. / (d2 + .7); c += f0 * uLampC[i] * at * (sat(dot(wn, l)) * .14 + pow(sat(dot(reflect(-l, wn), wd(v))), gl) * gl * .055); }
  c *= mix(.45, 1., smoothstep(.0, .22, vW.y - .0) * .5 + .5) * (1. - vDeep * .35);
  // heat climbs through red and orange; thin edges get there first, thick middles hold a dark crust
  float hot = clamp(vHot * 1.15 - .22 * h * (1. - vMelt) + .16 * smoothstep(.7, 1., r) * vHot, 0., 1.2); vec3 bb = vec3(.34, .012, .001) * smoothstep(.12, .5, hot) + vec3(.85, .21, .012) * smoothstep(.45, .9, hot) + vec3(1.3, .72, .16) * smoothstep(.9, 1.2, hot + vMelt * .12); float crust = smoothstep(.48, .66, vn(vW.xz * 34. + vSeed * 20. + vMelt * 2.)) * .85 * smoothstep(.2, .9, vMelt); bb *= 1. - crust; bb *= mix(.28, 1., pow(abs(dot(n, v)), .8)) * (1. - .5 * vDeep * (1. - vMelt)) * .8; bb += vec3(.10, .70, .27) * pow(sat(dot(reflect(-v, n), normalize(vec3(.1, .8, -.5)))), 10.) * vMelt * uFire * .5;
  gl_FragColor = vec4(c * (1. - hot * .55) + bb, 1.); }`;
