/**
 * Everything a wizard is made of. One material draws skin, hair, wool, leather, metal and eyes in a
 * single call: it is the street's own surface (three/surface.ts) with a little more for things that live.
 *
 * The vertex attribute aFx means, by material:
 *   fur           xyz the lie of the hair, w which strand; longer than 1, the extra length is how far along a cut lock we are, and its strands end one by one
 *   glaze, w < 0  an eye: xyz direction from its middle, -w = floor(pupil * 100) + iris / 2; below -100 the lens of a pair of glasses
 *   skin, w < 0   a face: x across and y up from the middle of the head (y + 20), z age, plus 2 for a shaven beard and 4 for freckles, -w - 1 how much of a lip it is, or -3 for a wet edge
 *   all others    x metres along a seam, y metres across it (9 for no seam), z own light, w 2 for knitting
 *   cloth, w > 2.5  the weave, by its whole number: 3 tweed, 5 felt, each one higher on a sleeve, the rest being how crumpled it is (0 to 0.9);
 *                 7 gold and 8 silver thread worked along a band, x along it and y across from its middle; 9 brocade; 10 fleece
 */
import { AdditiveBlending, Color, ShaderMaterial, Vector3, type MeshStandardMaterial } from "three";
import { toyOwn } from "../toy";

export type ClothId = "tide" | "aurum" | "aurora";
/** One clock for every enchanted cloth, so all wizards share materials. */
const clock = { value: 0 };
export const tick = (t: number) => { clock.value = t; };
/** Somebody having their portrait taken: where they stand, x and z, and how close the camera is, 0 to 1. The lane's own light falls back round them, so that one lamp shapes the face. */
export const sitting = { value: new Vector3() };

const VERTEX: Record<ClothId, string> = {
  tide: `float rip = smoothstep(.15, 1.1, 1.5 - position.y);
transformed += objectNormal * (sin(position.y * 15. + uClock * 1.7 + sin(atan(position.x, position.z) * 3.) * 1.5) * .008 + sin(atan(position.x, position.z) * 7. - uClock * 1.2) * .005) * rip;`,
  aurum: `transformed += objectNormal * sin(position.y * 11. + uClock * .9 + position.x * 9.) * .003;`,
  aurora: `transformed += objectNormal * sin(position.y * 13. + uClock * 1.4) * .004;`,
};
const FRAGMENT: Record<ClothId, string> = {
  // Ink-dark silk; a tide line of silver thread climbs slowly through it.
  tide: `if (vFx.w < 6.95) { vec3 p = vSp; float a = atan(p.x, p.z);
float swell = p.y * 13. + sin(a * 2. + uClock * .3) * 1.1 + sin(a * 5. - uClock * .45) * .35 + uClock * .5 + toyNoise(p * 4.5) * 1.3;
float w = sin(swell) * .5 + .5, show = smoothstep(.34, .62, toyNoise(p * vec3(6., 9., 6.) + vec3(0., uClock * .15, 0.)));
float thread = wzLine(abs(fract(swell / 6.2832) - .5), swell / 6.2832, p, .0008) + .5 * wzLine(abs(fract(swell / 3.1416 + .17) - .5), swell / 3.1416, p, .0004) * smoothstep(.4, .7, toyNoise(p * 5.));
diffuseColor.rgb *= mix(vec3(.55, .62, .72), vec3(1.25, 1.3, 1.22), w * w);
totalEmissiveRadiance += vec3(.13, .20, .20) * thread * show * (.75 + .25 * sin(uClock * .8 + p.y * 4.)); }`,
  // Umber cloth with threads of metal running down the weave of it, hottest near the hem and never still.
  aurum: `if (vFx.w < 6.95) { vec3 p = vSp; float side = sign(p.x), a = atan(abs(p.x), p.z) / 6.2832, y = p.y + uClock * .03;
float w1 = toyNoise(vec3(a * 9. + side * 5., y * 4., 3.)), w2 = toyNoise(vec3(a * 31. + side * 9., y * 12., 7.)), low = smoothstep(1.15, .15, p.y);
float u = a * 17. + w1 * 1.5 + w2 * .3 + .25, v = a * 43. - w1 * 1.1 + w2 * .5 + .1; float du = abs(fract(u) - .5), dv = abs(fract(v) - .5);
float run = smoothstep(.45, .85, toyNoise(vec3(floor(u) * 3.7 + side, p.y * 3.2 + uClock * .2, 2.))), show = mix(.35, 1., low) * smoothstep(.002, .016, abs(p.x)), vein = wzLine(du, u, p, .0007), fine = wzLine(dv, v, p, .0004) * smoothstep(.35, .6, w1);
float gilt = max(vein, fine * .7) * show; metalnessFactor = mix(metalnessFactor, .8, gilt); roughnessFactor = mix(roughnessFactor, .38, gilt); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.46, .27, .085), gilt);
totalEmissiveRadiance += (vec3(1.5, .62, .15) * vein * run + vec3(.5, .2, .045) * fine * run) * (.12 + low * .8) * smoothstep(.002, .016, abs(p.x)); }`,
  // Charcoal wool with northern light far down in the knit.
  aurora: `{ vec3 p = vSp; float a = atan(p.x, p.z), s = p.y * 3.4 + a * .7 - uClock * .22 + toyNoise(p * 4. + uClock * .12) * 1.5;
vec3 g = vec3(.10, .42, .30), b = vec3(.09, .24, .42), v = vec3(.24, .17, .38); float f = fract(s * .25) * 3.; vec3 c = f < 1. ? mix(g, b, f) : f < 2. ? mix(b, v, f - 1.) : mix(v, g, f - 2.);
float ray = smoothstep(.35, .85, toyNoise(vec3(a * 13. + p.x * 8., p.y * 1.6 + uClock * .25, uClock * .12)));
totalEmissiveRadiance += c * (.02 + ray * .15) * (.35 + .65 * wzKnit); }`,
};
const COMMON = `uniform float uClock; uniform vec3 uSit; varying vec4 vFx; varying vec3 vFl; vec3 wzT; float wzStrand, wzEye, wzKnit, wzSoak, wzLip, wzWet, wzUp, wzPore, wzOil, wzLens, wzThread, wzSatin, wzPx; int wzWeave;
float wzDither(){ return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); }
/* bends a normal by a height in metres */
vec3 wzBump(vec3 n, float h){ vec3 x = dFdx(-vViewPosition), y = dFdy(-vViewPosition), a = cross(y, n), b = cross(n, x); float d = dot(x, a); return normalize(abs(d) * n - sign(d) * (dFdx(h) * a + dFdy(h) * b)); }
/* a thread r metres thick wherever v crosses the line d measures from, however fast v changes */
float wzLine(float d, float v, vec3 p, float r){ float m = max(length(dFdx(p)), length(dFdy(p))) + 1e-6; vec2 g = vec2(dFdx(v), dFdy(v)); float s = min(length(g), .5) / m; float e = d / max(s, 2.5); return (1. - smoothstep(r * .4, r + m * 1.1, e)) * min(1., (r * 2. + m * .6) / (m * 1.6)); }
/* a vine with leaves and berries between two cords, x along and y across in metres: how much thread covers this point, and in y how high it stands */
vec2 wzVine(vec2 p, float px){ float c = floor(p.x / .036), s = mod(c, 2.) * 2. - 1., x = (fract(p.x / .036) - .5) * .036, w = 1. / max(px, 1e-4), y = p.y * s; vec2 l = mat2(.86, .5, -.5, .86) * vec2(x - .001, y - .0035), r = mat2(.8, -.6, .6, .8) * vec2(x + .010, y + .0115);
  float d = abs(y + .0095 * cos(x / .036 * 3.1416)) * .8 - .0009; d = min(d, abs(l.y) - .0052 * (1. - pow(min(1., abs(l.x) / .0105), 2.))); d = min(d, abs(r.y) - .0028 * (1. - pow(min(1., abs(r.x) / .006), 2.))); d = min(d, length(vec2(x - .009, y - .0135)) - .0021);
  d = min(d, abs(abs(p.y) - .0205) - .0011); d = min(d, abs(abs(p.y) - .0245) - .0006); if (abs(p.y) > .026) d = min(d, length(vec2((fract(p.x / .009) - .5) * .009, abs(p.y) - .0305)) - .0022);
  return vec2(smoothstep(.6, -.6, d * w), smoothstep(.0004, -.0014, d)); }
float wzN(float x){ float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(fract(sin(i * 91.7) * 4375.5), fract(sin((i + 1.) * 91.7) * 4375.5), f); }`;
const PAINT = `int wz = int(vMat + .5); if (wz == 13) diffuseColor.rgb *= mix(1., .98 / (sfT.z * 2.1 + .02), .8); wzT = normalize(vFl + 1e-5); wzStrand = .5; wzEye = 0.; wzKnit = 1.; wzSoak = wzLip = wzWet = wzUp = wzPore = wzOil = wzLens = wzThread = wzSatin = wzPx = 0.; wzWeave = 0;
if (wz == 14) { float w = vFx.w, k = 1. - smoothstep(.35, 1.3, fwidth(w) * 1.7), cut = length(vFx.xyz) - 1.; if (cut > .03) { float n = mix(wzN(w * 1.3 + 7.), wzN(w * 2.6 + 7.) * .6 + wzN(w * 5.7) * .4, k); diffuseColor.a = saturate((n - smoothstep(.12, 1., cut) * 1.25) / max(fwidth(n), .1) + .5); if (diffuseColor.a < .15) discard; } float fine = wzN(w * 1.7) * .62 + wzN(w * 4.3 + 3.) * .38, wide = wzN(w * .9 + 11.); wzStrand = mix(.5, fine, k);
  diffuseColor.rgb *= mix(1., .62 + fine * .74, k) * (.86 + wide * .28); }
else if (wz == 15 && vFx.w < -100.) { wzLens = 1.; vec3 v = normalize(vViewPosition), rf = reflect(-v, normalize(vNormal)); float fr = pow(1. - saturate(dot(v, normalize(vNormal))), 3.);
  wzUp = smoothstep(.985, .995, dot(rf, normalize(vec3(-.22, .36, .8)))) * .5; if (wzDither() > wzUp + smoothstep(.5, .95, fr) * .5) discard; diffuseColor.rgb = vec3(.01); }
else if (wz == 15 && vFx.w < 0.) { wzEye = 1.; vec3 e = normalize(vFx.xyz); float pu = floor(-vFx.w) * .01, ir = fract(-vFx.w) * 2., r = acos(clamp(e.z, -1., 1.)), an = atan(e.y, e.x);
  // The iris lies behind the clear front of the eye, so look for it along the bent ray, in the eye's own space.
  vec3 a1 = dFdx(wzT), a2 = dFdy(wzT), b1 = dFdx(e), b2 = dFdy(e), T = refract(-normalize(vViewPosition), wzT, .75); float g1 = dot(a1, a1), g2 = dot(a2, a2), g3 = dot(a1, a2), d = g1 * g2 - g3 * g3, r1 = dot(T, a1), r2 = dot(T, a2);
  vec3 L = dot(T, wzT) * e + (abs(d) < 1e-20 ? vec3(0.) : (b1 * (r1 * g2 - r2 * g3) + b2 * (r2 * g1 - r1 * g3)) / d); vec2 hit = e.xy * 1.05 + L.xy * max(0., e.z * 1.05 - cos(ir) * .97) / max(.25, -L.z); float q = length(hit) / sin(ir), ia = atan(hit.y, hit.x);
  float fib = wzN(ia * 11. + 40. + wzN(q * 7.) * .6) * .5 + wzN(ia * 29. + 90.) * .5, ruff = .52 + .07 * wzN(ia * 7. + 5.); vec3 iris = mix(vColor.rgb, vec3(dot(vColor.rgb, vec3(.33))), .25) * (.34 + fib * .72) * (1. + .5 * smoothstep(.95, .5, q)); iris = mix(iris, iris * vec3(1.3, 1.05, .74), smoothstep(ruff + .1, ruff - .12, q) * .75);
  // lit from the far side, as a cup is
  iris *= .7 + .9 * smoothstep(.4, -.9, hit.y / sin(ir)); iris *= 1. - .93 * smoothstep(.66, .98, q);
  float vein = smoothstep(.72, 1., wzN(an * 11. + r * 6. + wzN(r * 23.) * .8)) * smoothstep(.62, 1.2, r); vec3 white = mix(vec3(.205, .176, .148), vec3(.19, .095, .076), smoothstep(.62, 1.3, r) * .55 + vein * .22);
  float clear = smoothstep(ir + .05, ir - .035, r); diffuseColor.rgb = mix(white, mix(vec3(.003), iris, smoothstep(pu - .03, pu + .035, q * sin(ir))), clear);
  // The lids and lashes shade the ball.
  diffuseColor.rgb *= (1. - .84 * smoothstep(-.08, .34, e.y)) * (1. - .3 * smoothstep(-.3, -.5, e.y)) * (1. - .45 * smoothstep(.62, 1.05, abs(e.x))); }
else if (wz == 13 && vFx.w < -.5) { float x = abs(vFx.x), y = vFx.y - 20., age = fract(vFx.z), kin = floor(vFx.z + .002), px = max(fwidth(vFx.x), fwidth(vFx.y)), f = 1. - smoothstep(.0003, .0011, px), m = 1. - smoothstep(.0008, .003, px); wzWet = step(vFx.w, -2.5); wzLip = saturate(-vFx.w - 1.) * (1. - wzWet);
  float blotch = toyNoise(vSp * 62.) * .55 + toyNoise(vSp * 165.) * .45; diffuseColor.rgb *= vec3(1.) + (blotch - .5) * vec3(.17, .40, .46);
  // Blood near the surface in the cheeks, the nose and the chin; sallow round the eyes and along the jaw.
  float front = smoothstep(.1, .6, normalize(vSn).z), rose = (exp(-pow((x - .036) / .017, 2.) - pow((y + .030) / .017, 2.)) + exp(-pow(x / .014, 2.) - pow((y + .036) / .014, 2.)) + .5 * exp(-pow(x / .018, 2.) - pow((y + .098) / .012, 2.))) * front * (.55 + .9 * blotch), sallow = exp(-pow((x - .03) / .017, 2.) - pow((y + .006) / .013, 2.)) * front; diffuseColor.rgb *= 1. - rose * vec3(.02, .17, .19) - sallow * vec3(.13, .15, .08);
  if (kin > 3.5 && m > 0.) { float s1 = toyNoise(vSp * 520. + 3.), s2 = toyNoise(vSp * 290. + 8.), where = exp(-pow(x / .046, 4.) - pow((y + .022) / .022, 2.)) * smoothstep(.2, .6, normalize(vSn).z); diffuseColor.rgb *= 1. - vec3(.16, .27, .32) * m * where * (smoothstep(.70, .80, s1) * .7 + smoothstep(.74, .82, s2)); }
  // Hollows the light does not reach into: the eye sockets, under the nose, the lower lip and the chin.
  diffuseColor.rgb *= vec3(1.) - vec3(.30, .36, .40) * min(1., max(max(exp(-pow((x - .027) / .019, 2.) - pow((y - .010) / .011, 2.)), exp(-pow(x / .017, 2.) - pow((y + .050) / .0055, 2.))), max(.8 * exp(-pow(x / .017, 2.) - pow((y + .0835) / .0055, 2.)), smoothstep(-.15, -.75, normalize(vSn).y) * smoothstep(-.085, -.105, y)))) * (1. - wzLip);
  wzOil = exp(-pow(x / .017, 2.) - pow((y + .025) / .034, 2.)) + .6 * exp(-pow(x / .035, 2.) - pow((y - .045) / .02, 2.)) + .4 * exp(-pow((x - .042) / .016, 2.) - pow((y + .018) / .012, 2.));
  if (f > 0.) { float a = toyNoise(vSp * 950.), b = toyNoise(vSp * 2100.); wzPore = (a * .6 + b * .4); wzUp -= (wzPore - .5) * .00011 * f * (1. - wzLip) * (.6 + wzOil * .7); diffuseColor.rgb *= 1. - .07 * f * smoothstep(.66, .92, a);
    // Short dark ends of a beard shaved this morning.
    if (mod(kin, 4.) > 1.5) { float low = smoothstep(-.048, -.062, y + x * .25 - .012) * smoothstep(-.128, -.112, y) * (1. - wzLip); diffuseColor.rgb *= 1. - .24 * low * f * smoothstep(.5, .75, toyNoise(vSp * vec3(2600., 2100., 2600.) + 9.)); } }
  m *= smoothstep(.05, .3, normalize(vSn).z); if (m > 0.) { float wob = toyNoise(vec3(vFx.x * 40., y * 9., 1.)) * .007; float row = (y + wob + .006 * toyNoise(vec3(vFx.x * 22., y * 55., 7.)) - .034) / .0105; float line = exp(-pow((fract(row) - .5) / .15, 2.)) * smoothstep(-.1, .2, row) * smoothstep(3., 2.5, row) * smoothstep(.048, .018, x + .014 * toyNoise(vec3(floor(row) * 5., vFx.x * 60., 3.))) * smoothstep(.25, .6, toyNoise(vec3(vFx.x * 45., floor(row) * 9., 5.)));
    vec2 c = vec2(x - .0465, y - .001); float ca = atan(c.y, c.x), cr = length(c), crow = exp(-pow((fract(ca * 2.3 + .2 + wob * 20.) - .5) / .12, 2.)) * smoothstep(.002, .006, cr) * smoothstep(.019, .006, cr) * smoothstep(1., .5, abs(ca + .15));
    float under = exp(-pow((fract((y + .35 * pow(x - .032, 2.) * 60. + wob * .5) / .0036) - .5) / .2, 2.)) * smoothstep(-.021, -.016, y) * smoothstep(-.0075, -.0105, y) * smoothstep(.016, .006, abs(x - .033));
    float h = line * .00026 * smoothstep(.25, 1., age) + crow * .00015 * smoothstep(.25, .9, age) + under * .00013 * (.25 + age); wzUp -= h * m; diffuseColor.rgb *= 1. - vec3(380., 560., 600.) * h * m;
    wzUp -= wzLip * m * .00013 * wzN(vFx.x * 1150. + toyNoise(vSp * 130.) * 1.8); } }
else if (wz == 8 && (vFx.w < 1.5 || vFx.w > 2.5)) {
  wzPx = max(length(dFdx(vSp)), length(dFdy(vSp))); wzWeave = vFx.w > 2.5 ? int(vFx.w + .02) : 0; bool arm = wzWeave == 4 || wzWeave == 6; float near = 1. - smoothstep(.0007, .0019, wzPx), mid = 1. - smoothstep(.003, .009, wzPx);
  // Metres round the body or the sleeve, and up it.
  vec2 k = vec2(arm ? atan(abs(vSp.x) - .18, vSp.z) * .055 : atan(vSp.x, vSp.z) * .17, vSp.y); float felt = toyNoise(vSp * 13.) * .6 + toyNoise(vSp * 41.) * .4; diffuseColor.rgb *= .84 + .32 * felt;
  // The atlas weave is coarse for a coat, so it is mostly flattened here and drawn finer.
  diffuseColor.rgb *= mix(1., .98 / (sfT.z * 2.1 + .02), .85);
  if (wzWeave == 3 || wzWeave == 4) { float side = abs(fract(k.x / .019) - .5) * 2.; diffuseColor.rgb *= 1. + .07 * mid * smoothstep(.2, .8, side) - .035 * mid;
    if (near > 0.) { float rib = abs(fract((k.y + side * .0095) / .0030) - .5) * 2.; wzUp += rib * .00022 * near; diffuseColor.rgb *= mix(1., .74 + .5 * rib, near); } if (mid > 0.) { float fleck = toyNoise(vSp * vec3(210., 320., 210.)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.5 + vec3(.022, .018, .012), smoothstep(.82, .94, fleck) * mid * .4); } }
  else if (wzWeave == 7 || wzWeave == 8) { vec2 v = wzVine(vFx.xy, wzPx); wzThread = v.x; float satin = sin((vFx.x + vFx.y * .6) * 5200.) * .5 + .5; wzUp += v.y * .0009 * mid + satin * .00008 * near * v.x; diffuseColor.rgb = mix(diffuseColor.rgb * (1. - .35 * v.y), (wzWeave == 7 ? vec3(.50, .31, .105) : vec3(.37, .41, .42)) * (.62 + .38 * mix(.5, satin, near)) * (.8 + .4 * felt), v.x); }
  else if (wzWeave == 9) { vec2 q = k / vec2(.066, .098); q.x += .5 * mod(floor(q.y * 2.), 2.); vec2 g = vec2(fract(q.x) - .5, fract(q.y * 2.) - .5) * vec2(.066, .049); float an = atan(g.y, g.x), r = length(g), soft = wzPx + .0004, petal = r - .0125 * (.72 + .28 * cos(an * 6.)), vein = abs(abs(g.x / .033) + abs(g.y / .0245) - .93 + .06 * sin(an * 8.)) * .02 - .0011;
    wzSatin = smoothstep(soft, -soft, min(max(petal, .003 - r), vein)); diffuseColor.rgb *= mix(.78, 1.55, wzSatin); wzUp += wzSatin * .00025 * mid; }
  else if (wzWeave == 10) { // shearling: tight curls, dark between them
    vec3 q = vSp * 150. + toyNoise(vSp * 90.) * 2.; float c1 = toyNoise(q), c2 = toyNoise(q * 2.2 + 3.), curl = 1. - abs(c1 * 2. - 1.); curl = curl * .7 + c2 * .3; wzUp += curl * .0016 * mid; diffuseColor.rgb *= mix(.93, .5 + .75 * curl, mix(.12, 1., 1. - smoothstep(.0009, .0034, wzPx))) * (.8 + .4 * toyNoise(vSp * 30.)); }
  // Creases too small to model: gathers running down the body, rings round an arm.
  float crush = wzWeave > 2 && wzWeave < 7 ? saturate(fract(vFx.w + .02) * 1.1 - .02) : 0.; if (wzWeave > 2 && wzWeave < 7) { // the long soft drapes that still show across a street
    float far = 1. - smoothstep(.006, .018, wzPx); vec3 q = arm ? vec3(vSp.x * 8., vSp.y * 21. + vSp.z * 10., vSp.z * 8.) : vec3(vSp.x * 15., vSp.y * 2.4, vSp.z * 15.); float d = 1. - abs(toyNoise(q + toyNoise(vSp * 5.) * 1.2) * 2. - 1.); d *= d; wzUp += d * (.35 + .65 * crush) * .0085 * far; diffuseColor.rgb *= 1. - .2 * (1. - d) * (.3 + .7 * crush); }
  if (crush * mid > .02) { vec3 q = arm ? vec3(vSp.x * 15., vSp.y * 36. + vSp.z * 17., vSp.z * 15.) : vec3(vSp.x * 34., vSp.y * 7.5, vSp.z * 34.); float c1 = toyNoise(q + toyNoise(q * .6 + 5.) * 1.4), c2 = toyNoise(q * 2.1 + 9.); c1 = 1. - abs(c1 * 2. - 1.); float h = (c1 * c1 * .75 + c2 * .25) * crush; wzUp += h * .0042 * mid; diffuseColor.rgb *= 1. - .22 * crush * (1. - c1); } }
else if (wz == 9) { // hide: the atlas grain is too big for a belt, so this is finer: pores, soft creases, rubbed high places
  wzPx = max(length(dFdx(vSp)), length(dFdy(vSp))); float f = 1. - smoothstep(.0006, .002, wzPx), broad = toyNoise(vSp * 38.) * .6 + toyNoise(vSp * 90.) * .4; diffuseColor.rgb *= mix(1., .8 / (sfT.z * 2.1 + .02), .8) * (.72 + .5 * broad);
  if (f > 0.) { float g1 = toyNoise(vSp * 620.), g2 = toyNoise(vSp * 1400.), cr = abs(toyNoise(vSp * vec3(120., 300., 120.)) * 2. - 1.); wzUp += (g1 * .6 + g2 * .4) * .00012 * f + smoothstep(0., .14, cr) * .00012 * f; diffuseColor.rgb *= mix(1., .8 + .3 * g1, f); } }
if ((wz == 8 || wz == 9) && vSp.y < .62) { wzSoak = smoothstep(.50, .17, vSp.y + (toyNoise(vSp * vec3(9., 3., 9.)) - .5) * .22); diffuseColor.rgb *= 1. - .42 * wzSoak; }
if (wz == 13 || wz == 14 || wz == 15) {}
else if (vFx.w > 1.5 && vFx.w < 2.5) { vec2 k = vFx.xy / vec2(.0125, .0115); float col = fract(k.y) - .5, v = sin((k.x + abs(col) * 1.5) * 6.2832) * .5 + .5, f = 1. - smoothstep(.2, .7, max(fwidth(k.x), fwidth(k.y))); wzKnit = mix(.75, smoothstep(.0, .75, v) * smoothstep(.5, .28, abs(col)), f); diffuseColor.rgb *= .42 + .85 * wzKnit; }
else if (vFx.y < 1. && vFx.w < 6.95) { float px = fwidth(vFx.y), on = 1. - smoothstep(.0006, .0014 + px, abs(vFx.y)), sx = fract(vFx.x / .0105), dash = smoothstep(.1, .22, sx) * smoothstep(.76, .64, sx), f = 1. - smoothstep(.0012, .0045, px);
  float ditch = 1. - smoothstep(.001, .006, abs(vFx.y)); diffuseColor.rgb *= 1. - .3 * ditch * f; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.5 + vec3(.075, .06, .04), on * dash * f * .9); wzUp -= (ditch * .0011 - on * dash * .0005) * f; }`;
const NORMAL = `if (wz == 14) { normal = normalize(normal - sfN * faceDirection * .95); vec3 wzX = normalize(cross(normal, wzT)); normal = normalize(normal + wzX * (wzStrand - .5) * .9); }
if (wzEye > .5) normal = normalize(vNormal);
if (wz == 13) { normal = normalize(normal - sfN * faceDirection * .8); if (vFx.w < -.5) normal = wzBump(normal, wzUp); }
if (wz == 8 || wz == 9) { normal = normalize(normal - sfN * faceDirection * (wz == 9 ? .9 : .82)); if (wzPx < .018) normal = wzBump(normal, wzUp); }
if (vFx.w > 1.5 && (wz == 14 || vFx.w < 2.5)) normal = normalize(normal + (wzKnit - .5) * .35 * normalize(vViewPosition));`;
/** Lamplight again, for the two things it treats differently: hair shines in a band, and skin lets it in. */
const LAMP = `if (i == 0) { float s = uSit.z * smoothstep(1.3, .8, length(vSw.xz - uSit.xy)), k = 1. - (wz == 8 || wz == 9 ? .5 : .76) * s; e *= k; reflectedLight.directDiffuse *= k; reflectedLight.indirectDiffuse *= k; reflectedLight.indirectSpecular *= k; }
if (wz == 13 || wz == 14 || wzEye > .5) e = mix(e, vec3(dot(e, vec3(.42, .42, .16))), wz == 14 ? .55 : .66); if (wz == 14) { float th = dot(wzT, hv) + (wzStrand - .5) * .22, sn = sqrt(max(0., 1. - th * th)); sp = 0.; reflectedLight.directSpecular += e * (pow(sn, 90.) * .15 * wzStrand + pow(sn, 22.) * .45 * diffuseColor.rgb); }
/* light goes in, and the red of it comes out a little way round the corner */
if (wz == 13) { vec3 w = vec3(.40, .15, .08), t = saturate((dot(normal, l) + w) / (1. + w)); t *= mix(t, vec3(1.), .35); reflectedLight.directDiffuse += C * at * one * (t - saturate((dot(normal, l) + .12) / 1.12)) * .318 * material.diffuseContribution; }`;
const FINISH = `{ float nv = saturate(dot(normal, normalize(vViewPosition))), edge = pow(1. - nv, 3.); vec3 got = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
if (wz == 14) outgoingLight -= (vec3(.05, .075, .12) + diffuseColor.rgb * .12) * sfRim * uRim * .85;
if (wz == 13) outgoingLight += got * vec3(.26, .15, .11) * edge - (vec3(.05, .075, .12) + diffuseColor.rgb * .12) * sfRim * uRim * smoothstep(-.4, .3, sfFace) * (wzLip > .3 || wzWet > .5 ? 1. : .8); else if (wz == 8) outgoingLight += got * edge * .6 * smoothstep(-.35, -.05, dot(normal, normalize(vViewPosition))) - (vec3(.05, .075, .12) + diffuseColor.rgb * .12) * sfRim * uRim * smoothstep(-.4, .3, sfFace) * .55;
/* hair never flashes paler than hair is */
if (wz == 14) { float own = dot(material.diffuseContribution, vec3(.3, .59, .11)) + .004, r = dot(outgoingLight, vec3(.3, .59, .11)) / own; if (r > .9) outgoingLight *= (.9 + (r - .9) / (1. + (r - .9) * 1.3)) / r; }
/* the eye forgives a lamp its colour when it looks at a face */
if (wz == 13 || wz == 14) { const vec3 lu = vec3(.3, .59, .11); vec3 own = max(material.diffuseContribution, .002); outgoingLight = mix(outgoingLight, dot(outgoingLight, lu) * own / dot(own, lu), .5); }
/* the lens darkens deep complexions more than the eye does, so a portrait is exposed for the sitter; the shine comes down with it or skin looks varnished */
if (wz == 13) { float s = uSit.z * smoothstep(1.3, .8, length(vSw.xz - uSit.xy)), deep = smoothstep(.40, .05, dot(material.diffuseContribution, vec3(.3, .59, .11))); outgoingLight = max(outgoingLight - reflectedLight.directSpecular * .45 * s, 0.) * (1. + s * (.12 + 1.25 * deep)); }
if (wzLens > .5) outgoingLight += vec3(1., .93, .82) * wzUp * 1.5;
if (wzEye > .5) { vec3 rf = reflect(-normalize(vViewPosition), normal); float near = smoothstep(.02, .3, vFx.z); // A single small spark, and none at all once the eye is only a few dots across.
  float small = smoothstep(.09, .2, length(fwidth(vFx.xy))), win = smoothstep(.988, .995, dot(rf, normalize(vec3(-.36, .50, .70)))); outgoingLight += vec3(1., .93, .82) * win * .7 * near * (1. - small) - (reflectedLight.directSpecular + reflectedLight.indirectSpecular) * mix(.5, .95, small); } }`;

function alive(m: MeshStandardMaterial, key: string, id?: ClothId): MeshStandardMaterial {
  const dress = m.onBeforeCompile;
  m.onBeforeCompile = (s, renderer) => {
    dress.call(m, s, renderer);
    s.uniforms.uClock = clock; s.uniforms.uSit = sitting;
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
    swap("float metalnessFactor =", "if (wz == 14) roughnessFactor = .58; if (wz == 13) { roughnessFactor = mix(.56, .72, toyNoise(vSp * 23.) * .6 + toyNoise(vSp * 71.) * .4) - .19 * wzOil + (wzPore - .5) * .14 * step(.001, wzPore); roughnessFactor = mix(roughnessFactor, .38, wzLip); roughnessFactor = mix(roughnessFactor, .14, wzWet); } if (wzLens > .5) roughnessFactor = .1; roughnessFactor = mix(roughnessFactor, .44, wzSoak * .8); if (wzEye > .5) roughnessFactor = .07; roughnessFactor = mix(roughnessFactor, .40, wzThread); roughnessFactor -= .34 * wzSatin;\nfloat metalnessFactor = wzThread > 0. ? wzThread * .8 :");
    swap("#include <clearcoat_normal_fragment_begin>", `${NORMAL}\n#include <clearcoat_normal_fragment_begin>`);
    swap("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\nif (wz != 14 && vFx.w > -.5) totalEmissiveRadiance += vColor.rgb * vFx.z;${id ? `\n${FRAGMENT[id]}` : ""}`);
    swap("vec3 e = C * at * nl;", `vec3 e = C * at * nl; ${LAMP}`);
    swap("#include <opaque_fragment>", `${FINISH}\n#include <opaque_fragment>`);
  };
  const base = m.customProgramCacheKey();
  m.customProgramCacheKey = () => `avatar-${key}-${base}`;
  return m;
}
const made = new Map<string, MeshStandardMaterial>();
const once = (key: string, make: () => MeshStandardMaterial) => { let m = made.get(key); if (!m) made.set(key, (m = make())); return m; };
/** Ends of hair cover part of a pixel rather than all or none of it. */
const soft = (m: MeshStandardMaterial) => { m.alphaToCoverage = true; return m; };
export const BODYWORK = () => once("body", () => soft(alive(toyOwn("#ffffff", { vertex: true, paint: 0.3, rim: 2, wetness: 0.18 }), "body")));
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
