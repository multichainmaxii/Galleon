/**
 * Everything a wizard is made of. One material draws skin, hair, wool, leather, metal and eyes in a
 * single call: it is the street's own surface (three/surface.ts) with a little more for things that live.
 *
 * The vertex attribute aFx means, by material:
 *   fur           xyz the lie of the hair, w which strand
 *   glaze, w < 0  an eye: xyz direction from its middle, -w = floor(pupil * 100) + iris / 2
 *   all others    x metres along a seam, y metres across it (9 for no seam), z own light, w 2 for knitting
 */
import { AdditiveBlending, Color, ShaderMaterial, type MeshStandardMaterial } from "three";
import { toyOwn } from "../toy";

export type ClothId = "tide" | "aurum" | "aurora";
/** One clock for every enchanted cloth, so all wizards share materials. */
const clock = { value: 0 };
export const tick = (t: number) => { clock.value = t; };

const VERTEX: Record<ClothId, string> = {
  tide: `float rip = smoothstep(.15, 1.1, 1.5 - position.y);
transformed += objectNormal * (sin(position.y * 15. + uClock * 1.7 + sin(atan(position.x, position.z) * 3.) * 1.5) * .008 + sin(atan(position.x, position.z) * 7. - uClock * 1.2) * .005) * rip;`,
  aurum: `transformed += objectNormal * sin(position.y * 11. + uClock * .9 + position.x * 9.) * .003;`,
  aurora: `transformed += objectNormal * sin(position.y * 13. + uClock * 1.4) * .004;`,
};
const FRAGMENT: Record<ClothId, string> = {
  // Ink-dark silk; a tide line of silver thread climbs slowly through it.
  tide: `{ vec3 p = vSp; float a = atan(p.x, p.z);
float swell = p.y * 15. + sin(a * 3. + uClock * .35) * 1.3 + sin(a * 7. - uClock * .5) * .4 + uClock * .55 + toyNoise(p * 7.) * 1.1;
float w = sin(swell) * .5 + .5, broken = smoothstep(.35, .6, toyNoise(p * 26. + vec3(0., uClock * .2, 0.)));
float thread = wzLine(abs(fract(swell / 6.2832) - .5), swell / 6.2832, p, .0011) + .55 * wzLine(abs(fract(swell * .4138 + .2) - .5), swell * .4138, p, .0006) * smoothstep(.45, .65, toyNoise(p * 5.));
diffuseColor.rgb *= mix(vec3(.55, .62, .72), vec3(1.25, 1.3, 1.22), w * w);
totalEmissiveRadiance += vec3(.17, .27, .26) * thread * broken * (.75 + .25 * sin(uClock * .8 + p.y * 4.)); }`,
  // Black-brown cloth with metal still running in the seams of it, cooling to the hem.
  aurum: `{ vec3 p = vSp; float a = atan(p.x, p.z) / 6.2832, y = p.y + uClock * .035;
float w1 = toyNoise(vec3(p.x * 7., y * 5., p.z * 7.)), w2 = toyNoise(vec3(p.x * 19., y * 13., p.z * 19.) + 7.), low = smoothstep(1.2, .2, p.y);
float u = a * 13. + w1 * 1.9 + w2 * .32, v = a * 21. - w1 * 1.5 + w2 * .5 + 3.; float du = abs(fract(u) - .5), dv = abs(fract(v) - .5);
float run = smoothstep(.25, .75, toyNoise(vec3(floor(u) * 3.7, p.y * 4. + uClock * .22, 2.))), vein = wzLine(du, u, p, .0011), fine = wzLine(dv, v, p, .0005) * smoothstep(.45, .7, w1), bed = wzLine(du, u, p, .008);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.40, .23, .07), (vein + fine * .7) * .8);
totalEmissiveRadiance += (vec3(2.3, .86, .17) * vein * (.12 + run) + vec3(.9, .34, .07) * fine * .5 + vec3(.20, .05, .005) * bed * run) * (.18 + low * .9); }`,
  // Charcoal wool with northern light far down in the knit.
  aurora: `{ vec3 p = vSp; float a = atan(p.x, p.z), s = p.y * 3.4 + a * .7 - uClock * .22 + toyNoise(p * 4. + uClock * .12) * 1.5;
vec3 g = vec3(.10, .42, .30), b = vec3(.09, .24, .42), v = vec3(.24, .17, .38); float f = fract(s * .25) * 3.; vec3 c = f < 1. ? mix(g, b, f) : f < 2. ? mix(b, v, f - 1.) : mix(v, g, f - 2.);
float ray = smoothstep(.35, .85, toyNoise(vec3(a * 13. + p.x * 8., p.y * 1.6 + uClock * .25, uClock * .12)));
totalEmissiveRadiance += c * (.02 + ray * .15) * (.35 + .65 * wzKnit); }`,
};
const COMMON = `uniform float uClock; varying vec4 vFx; varying vec3 vFl; vec3 wzT; float wzStrand, wzEye, wzKnit, wzSoak;
/* a thread r metres thick wherever v crosses the line d measures from, however fast v changes */
float wzLine(float d, float v, vec3 p, float r){ float m = max(length(dFdx(p)), length(dFdy(p))) + 1e-6; vec2 g = vec2(dFdx(v), dFdy(v)); float s = min(length(g), .5) / m; float e = d / max(s, 2.5); return (1. - smoothstep(r * .4, r + m * 1.1, e)) * min(1., (r * 2. + m * .6) / (m * 1.6)); }
float wzN(float x){ float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(fract(sin(i * 91.7) * 4375.5), fract(sin((i + 1.) * 91.7) * 4375.5), f); }`;
const PAINT = `int wz = int(vMat + .5); wzT = normalize(vFl + 1e-5); wzStrand = .5; wzEye = 0.; wzKnit = 1.; wzSoak = 0.;
if (wz == 14) { float w = vFx.w, k = 1. - smoothstep(.25, 1.1, fwidth(w) * 3.); float fine = wzN(w * 3.1) * .6 + wzN(w * 7.3 + 3.) * .4, wide = wzN(w * .9 + 11.); wzStrand = mix(.5, fine, k);
  diffuseColor.rgb *= mix(1., .52 + fine * .78, k) * (.74 + wide * .5); }
else if (wz == 15 && vFx.w < 0.) { wzEye = 1.; vec3 e = normalize(vFx.xyz); float pu = floor(-vFx.w) * .01, ir = fract(-vFx.w) * 2., r = acos(clamp(e.z, -1., 1.)), an = atan(e.y, e.x), q = r / ir;
  float fib = wzN(an * 9. + 40.) * .5 + wzN(an * 23. + 90.) * .5; vec3 iris = vColor.rgb * (.55 + fib * .75) * (1. + .55 * smoothstep(.9, .45, q)); iris = mix(iris, iris * vec3(1.45, 1.1, .7), smoothstep(pu + .24, pu + .04, q) * .7);
  // lit from the far side, as a cup is
  iris *= .72 + .95 * smoothstep(.35, -.8, e.y / max(ir, .1)); iris *= 1. - .8 * smoothstep(.80, 1., q);
  float vein = smoothstep(.80, 1., wzN(an * 13. + r * 5.)) * smoothstep(.75, 1.3, r); vec3 white = mix(vec3(.70, .675, .63), vec3(.46, .22, .18), smoothstep(.7, 1.35, r) * .5 + vein * .25);
  diffuseColor.rgb = mix(iris, white, smoothstep(.97, 1.05, q)); diffuseColor.rgb = mix(vec3(.004), diffuseColor.rgb, smoothstep(pu - .03, pu + .03, q));
  diffuseColor.rgb *= 1. - .62 * smoothstep(.05, .62, e.y) ; }
else if (wz == 8 && vFx.w < 1.5) { // tweed: a broken twill of three yarns, soaked and muddy near the ground
  float a = atan(vSp.x, vSp.z) * .24; vec2 k = vec2(a, vSp.y) / .0125; float px = fwidth(vSp.y) + length(vec2(dFdx(vSp.x), dFdy(vSp.x))), f = 1. - smoothstep(.003, .009, px);
  float rib = abs(fract(k.y + abs(fract(k.x * .25) - .5) * 4.) - .5) * 2., slub = .5, felt = toyNoise(vSp * 13.) * .6 + toyNoise(vSp * 37.) * .4; if (f > 0.) slub = toyNoise(vSp * vec3(55., 160., 55.));
  diffuseColor.rgb *= (.80 + .40 * felt) * mix(1., .72 + .38 * rib + .24 * (slub - .5), f); }
if ((wz == 8 || wz == 9) && vSp.y < .62) { wzSoak = smoothstep(.50, .17, vSp.y + (toyNoise(vSp * vec3(9., 3., 9.)) - .5) * .22); diffuseColor.rgb *= 1. - .42 * wzSoak; }
if (wz == 14 || wzEye > .5) {}
else if (vFx.w > 1.5) { vec2 k = vFx.xy / vec2(.0125, .0115); float col = fract(k.y) - .5, v = sin((k.x + abs(col) * 1.5) * 6.2832) * .5 + .5, f = 1. - smoothstep(.2, .7, max(fwidth(k.x), fwidth(k.y))); wzKnit = mix(.75, smoothstep(.0, .75, v) * smoothstep(.5, .28, abs(col)), f); diffuseColor.rgb *= .42 + .85 * wzKnit; }
else if (vFx.y < 1.) { float px = fwidth(vFx.y), on = 1. - smoothstep(.0006, .0014 + px, abs(vFx.y)), sx = fract(vFx.x / .0105), dash = smoothstep(.1, .22, sx) * smoothstep(.76, .64, sx), f = 1. - smoothstep(.0012, .0045, px);
  float ditch = 1. - smoothstep(.001, .006, abs(vFx.y)); diffuseColor.rgb *= 1. - .3 * ditch * f; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.5 + vec3(.075, .06, .04), on * dash * f * .9); }`;
const NORMAL = `if (wz == 14) { vec3 wzX = normalize(cross(normal, wzT)); normal = normalize(normal + wzX * (wzStrand - .5) * .9); }
if (wzEye > .5) normal = normalize(vNormal);
if (vFx.w > 1.5) normal = normalize(normal + (wzKnit - .5) * .35 * normalize(vViewPosition));`;
/** Lamplight again, for the two things it treats differently: hair shines in a band, and skin lets it in. */
const LAMP = `if (wz == 13 || wzEye > .5) e = mix(e, vec3(dot(e, vec3(.42, .42, .16))), .5); if (wz == 14) { float th = dot(wzT, hv) + (wzStrand - .5) * .22, sn = sqrt(max(0., 1. - th * th)); sp = 0.; reflectedLight.directSpecular += e * (pow(sn, 120.) * .10 * wzStrand + pow(sn, 22.) * .45 * diffuseColor.rgb); }
if (wz == 13) { float wr = saturate((dot(normal, l) + .55) / 1.55); reflectedLight.directDiffuse += C * at * max(0., wr * wr - nl * .6) * vec3(.30, .14, .09) * .318 * material.diffuseContribution; }`;
const FINISH = `{ float nv = saturate(dot(normal, normalize(vViewPosition))), edge = pow(1. - nv, 3.); vec3 got = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
if (wz == 14) outgoingLight -= (vec3(.05, .075, .12) + diffuseColor.rgb * .12) * sfRim * uRim * .85;
if (wz == 13) outgoingLight += got * vec3(.42, .22, .15) * edge; else if (wz == 8) outgoingLight += got * edge * 1.1;
if (wzEye > .5) { vec3 rf = reflect(-normalize(vViewPosition), normal); float near = smoothstep(.02, .3, vFx.z); float win = smoothstep(.955, .975, dot(rf, normalize(vec3(-.42, .62, .66)))); outgoingLight += vec3(1., .93, .82) * win * 1.15 * near; } }`;

function alive(m: MeshStandardMaterial, key: string, id?: ClothId): MeshStandardMaterial {
  const dress = m.onBeforeCompile;
  m.onBeforeCompile = (s, renderer) => {
    dress.call(m, s, renderer);
    s.uniforms.uClock = clock;
    const swap = (from: string, to: string) => { s.fragmentShader = s.fragmentShader.replace(from, () => to); };
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float uClock; attribute vec4 aFx; varying vec4 vFx; varying vec3 vFl;")
      .replace("vSp = position;", `vSp = position; vFx = aFx;${id ? `\n${VERTEX[id]}` : ""}`)
      .replace("#include <skinning_vertex>", `#include <skinning_vertex>
#ifdef USE_SKINNING
vFl = mat3(modelViewMatrix) * (bindMatrixInverse * skinMatrix * bindMatrix * vec4(aFx.xyz, 0.)).xyz;
#else
vFl = mat3(modelViewMatrix) * aFx.xyz;
#endif`);
    swap("vec4 sfT; vec3 sfN;", `${COMMON}\nvec4 sfT; vec3 sfN;`);
    swap("#include <alphamap_fragment>", `${PAINT}\n#include <alphamap_fragment>`);
    swap("float metalnessFactor =", "if (wz == 14) roughnessFactor = .58; if (wz == 13) roughnessFactor = mix(.50, .70, toyNoise(vSp * 23.) * .6 + toyNoise(vSp * 71.) * .4); roughnessFactor = mix(roughnessFactor, .44, wzSoak * .8); if (wzEye > .5) roughnessFactor = .07;\nfloat metalnessFactor =");
    swap("#include <clearcoat_normal_fragment_begin>", `${NORMAL}\n#include <clearcoat_normal_fragment_begin>`);
    swap("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\nif (wz != 14 && wzEye < .5) totalEmissiveRadiance += vColor.rgb * vFx.z;${id ? `\n${FRAGMENT[id]}` : ""}`);
    swap("vec3 e = C * at * nl;", `vec3 e = C * at * nl; ${LAMP}`);
    swap("#include <opaque_fragment>", `${FINISH}\n#include <opaque_fragment>`);
  };
  const base = m.customProgramCacheKey();
  m.customProgramCacheKey = () => `avatar-${key}-${base}`;
  return m;
}
const made = new Map<string, MeshStandardMaterial>();
const once = (key: string, make: () => MeshStandardMaterial) => { let m = made.get(key); if (!m) made.set(key, (m = make())); return m; };
export const BODYWORK = () => once("body", () => alive(toyOwn("#ffffff", { vertex: true, paint: 0.3, rim: 2, wetness: 0.18 }), "body"));
export const cloth = (id: ClothId) => once(id, () => alive(toyOwn("#ffffff", { vertex: true, rough: id === "tide" ? 0.6 : undefined, paint: 0.2, rim: 1, wetness: 0.1 }), id, id));

/** Soft round glow that always faces the camera. Small and dim: the lens adds its own. */
export function glowMaterial(color: string, power: number): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { uColor: { value: new Color(color) }, uPower: { value: power } }, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `varying vec2 vP; void main(){ vP = position.xy * 2.; float s = length(modelMatrix[0].xyz); vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); c.xyz += normalize(-c.xyz) * .06; gl_Position = projectionMatrix * (c + vec4(position.xy * s, 0., 0.)); }`,
    fragmentShader: `varying vec2 vP; uniform vec3 uColor; uniform float uPower; void main(){ float d = max(0., 1. - length(vP)); gl_FragColor = vec4(uColor, (d * d * d * .75 + pow(d, 9.) * .9) * uPower); }`,
  });
}
/** Comet and tail in one: v runs from the head of the comet to the last spark. */
export function cometMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { uClock: clock }, transparent: true, depthWrite: false,
    vertexShader: `varying float vV; varying vec3 vN; varying vec3 vE; varying vec3 vP; void main(){ vV = uv.y; vP = position; vN = normalMatrix * normal; vec4 e = modelViewMatrix * vec4(position, 1.); vE = -e.xyz; gl_Position = projectionMatrix * e; }`,
    fragmentShader: `uniform float uClock; varying float vV; varying vec3 vN; varying vec3 vE; varying vec3 vP; void main(){
float f = abs(dot(normalize(vN), normalize(vE))); vec3 c = mix(vec3(4.2, 3.3, 2.1), vec3(1.5, .62, .16), smoothstep(.02, .28, vV)); c = mix(c, vec3(.20, .26, .36), smoothstep(.25, .8, vV));
float streak = .6 + .4 * sin(vV * 60. + uClock * 9. + vP.y * 90.); float a = mix(1., smoothstep(0., .9, f) * streak * pow(1. - vV, 1.2) * .8, smoothstep(.02, .14, vV));
gl_FragColor = vec4(c, a); }`,
  });
}
