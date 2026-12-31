/**
 * The surface of wands and pets: the street's own materials (three/surface.ts) plus things only
 * small, close objects need. `aEx` means something different for each `kind`; see KIND.
 */
import type { MeshStandardMaterial } from "three";
import { toyOwn } from "../toy";
import { STRUCK_GLSL } from "./glsl";

/**
 * plain: x roughness (0 keeps the material's own), y self-light
 * feather: u -1..1, v 0..1, bars (whole part count, fraction strength), seed
 * scale: u, v, -, seed        fur: strand coordinate xyz, height 0..1
 * eye*: direction on the eyeball xyz, iris size       web: u, v, ribs, seed
 * moth: angle 0..1, reach 0..1, fore 1 or hind 0, seed        coin: face x, y, side, seed
 * glass: x depth of colour, y self-light
 */
export const KIND = { plain: 0, feather: 1, scale: 2, fur: 3, eye: 4, eyeSlit: 5, eyeBar: 6, web: 7, moth: 8, coin: 9, glass: 10 } as const;
export type Kind = keyof typeof KIND;

const HEAD = `
varying vec4 vEx; flat varying float vKind; float pHt = 0., pRough = -1.; vec3 pGlow = vec3(0.);
float ph(float n){ return fract(sin(n * 91.345) * 47453.545); }
float lay(vec2 p){ return textureLod(uAtlas, vec3(p, 0.), 1.5).z * 2.1; }
${STRUCK_GLSL}
`;
const COLOR = `
if (vKind > .5) {
  if (vKind < 1.5) { // feather: a vane of barbs either side of a pale shaft
    float u = vEx.x, v = vEx.y, a = abs(u); float w = pow(sin(3.1416 * clamp(v * .80 + .13, 0., 1.)), .55);
    float b = v * 34. - a * 9. + ph(vEx.w) * 9.; float barb = ph(floor(b) + floor(vEx.w * 51.) + step(0., u) * 7.);
    if (a > w * (.98 - .16 * barb * smoothstep(.35, 1., v)) || (v > .82 && fract(b * .5) > 1.45 - (v - .82) * 3.4)) discard;
    float bars = floor(vEx.z), str = fract(vEx.z); float bar = bars > .5 && bars < 9.5 ? smoothstep(-.15, .35, sin(v * bars * 6.2832 + a * 1.3 + ph(vEx.w + 3.) * .8)) : 0.;
    diffuseColor.rgb *= mix(1., .30, bar * str * smoothstep(.16, .3, v)); if (bars > 9.5) diffuseColor.rgb *= 1. - str * smoothstep(.34 - .2 * v, .10, a + (barb - .5) * .12) * smoothstep(.2, .45, v);
    float fine = 1. - smoothstep(.25, .8, fwidth(b)); diffuseColor.rgb *= mix(.95, .80 + .34 * abs(fract(b) - .5) + .16 * barb, fine) * mix(.34, 1.08, smoothstep(.05, .72, v));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.5 + .02, smoothstep(.075, .02, a) * (1. - v) * .7); diffuseColor.rgb *= 1. - .28 * smoothstep(.72, 1., a / w);
    pHt = (1. - a) * .0016 + abs(fract(b) - .5) * .0005; pRough = .74;
  } else if (vKind < 2.5) { // scale
    float u = vEx.x, v = vEx.y, a = abs(u), w = sqrt(max(0., 1. - pow(max(0., v * 1.75 - .75), 2.))) * (.72 + .28 * smoothstep(0., .5, v)); if (a > w) discard;
    float e = min(w - a, 1. - v); diffuseColor.rgb *= mix(.30, 1.1, smoothstep(.1, .75, v)) * (.86 + .28 * ph(vEx.w)) * mix(.55, 1., smoothstep(0., .14, e)); diffuseColor.rgb += diffuseColor.rgb * .5 * smoothstep(.12, .0, a) * smoothstep(.95, .5, v);
    pHt = smoothstep(0., .4, e) * .0012 + smoothstep(.2, 0., a) * .0010; pRough = .40 + .15 * ph(vEx.w + 5.);
  } else if (vKind < 3.5) { // a slice through fur
    float h = vEx.w, s = toyNoise(vEx.xyz), s2 = toyNoise(vEx.xyz * .23 + 9.); if (s < mix(.18, .70, h) - .10 * s2) discard;
    diffuseColor.rgb *= mix(.42, 1.30, h) * (.74 + .5 * s2); pRough = .72;
  } else if (vKind < 6.5) { // a living eye
    vec3 d = normalize(vEx.xyz); float R = vEx.w, r = length(d.xy) / R + step(d.z, 0.) * 9., an = atan(d.y, d.x);
    float pw = vKind < 4.5 ? length(d.xy) / (R * .47) : vKind < 5.5 ? length(d.xy / vec2(.30, .92)) / R : length(d.xy / vec2(.80, .34)) / R;
    float fib = lay(vec2(an * .9, r * .10)) * .55 + lay(vec2(an * 2.7, r * .05)) * .45; vec3 iris = diffuseColor.rgb * (.42 + .75 * fib) * mix(1.25, .75, smoothstep(.35, .95, r));
    iris *= .72 + .62 * smoothstep(.5, -.9, d.y / R); iris = mix(iris, diffuseColor.rgb * vec3(1.5, 1.15, .7), .30 * smoothstep(.75, .45, r));
    vec3 c = mix(iris, vec3(.012, .010, .010), smoothstep(.84, 1.0, r)); c = mix(vec3(.004), c, smoothstep(.93, 1.08, pw)); diffuseColor.rgb = c; pRough = .035; pGlow = c * .10;
  } else if (vKind < 7.5) { // wing skin, veins and all
    float r = fract(vEx.x * vEx.z), v = vEx.y; float ve = smoothstep(.10, .0, abs(fract(vEx.y * 7. + lay(vEx.xy * .4) * 1.2 + r * 1.4) - .5) * 2. * .5) * .4; float t = lay(vEx.xy * vec2(.7, .5) + 3.);
    diffuseColor.rgb *= (.62 + .5 * t) * (1. - ve * .6) * (1. - .35 * smoothstep(.75, 1., v)); pHt = ve * .0004; pRough = .5; pGlow = diffuseColor.rgb * vec3(1., .55, .3) * .06;
  } else if (vKind < 8.5) { // moth wing: dusted panes between dark veins
    float a = vEx.x, k = vEx.y, fore = vEx.z; vec2 sp = vec2(a * 3.2, k * 1.3); float dust = lay(sp * 2.3) * .5 + lay(sp * 7.) * .5, ribs = fore > .5 ? 7. : 6.; float ra = a * ribs + sin(k * 5.) * .10;
    float vein = smoothstep(.055 / max(.25, k), .012 / max(.25, k), abs(fract(ra) - .5)); float edge = k + .03 * sin(a * ribs * 6.2832) + (dust - 1.) * .05;
    vec3 ash = vec3(.105, .115, .155), ink = vec3(.018, .020, .034), ivory = vec3(.46, .43, .36), blue = vec3(.105, .120, .130); vec3 c = mix(ink, ash, smoothstep(.10, .42, k + (dust - 1.) * .2));
    c = mix(c, ivory * .8, smoothstep(.035, .0, abs(edge - .56 - .03 * sin(a * 21.))) * .8); c = mix(c, ink, smoothstep(.70, .80, edge) * .8); c = mix(c, ivory, smoothstep(.022, .0, abs(edge - .875)) * .85); c = mix(c, ash * 1.5, smoothstep(.93, .97, edge));
    float pane = smoothstep(.10, .18, abs(fract(ra + .5) - .5)) * smoothstep(.60, .635, edge) * smoothstep(.85, .815, edge); c = mix(c, blue, pane * .85); pGlow = blue * pane * (.16 + .16 * dust);
    vec2 ey = vec2((a - (fore > .5 ? .60 : .42)) * (fore > .5 ? 1.15 : 1.5) * max(k, .3), k - (fore > .5 ? .50 : .46)); float er = length(ey) + (dust - 1.) * .008;
    c = mix(c, ink * .6, smoothstep(.135, .125, er)); c = mix(c, vec3(.27, .20, .12), smoothstep(.112, .10, er) * smoothstep(.066, .08, er)); float moon = smoothstep(.066, .058, er) * smoothstep(.052, .064, length(ey - vec2(.030, .012))); c = mix(c, vec3(.75, .73, .62), moon); pGlow += vec3(.62, .66, .60) * moon * .32;
    c *= mix(1., .28, vein) * (.62 + .42 * dust); if (k > .965 && fract(a * 90.) > .62 + (1. - k) * 9.) discard; diffuseColor.rgb = c * (.75 + .5 * diffuseColor.r); pRough = .82; pHt = vein * .0008;
  } else if (vKind < 9.5) { // struck brass, rubbed bright on the high parts
    vec2 p = vEx.xy; float h = struck(p);
    float wear = lay(p * .3 + vEx.w); h *= .55 + .45 * wear; diffuseColor.rgb *= mix(.58, 1.35, clamp(h + wear * .22, 0., 1.)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.09, .15, .115), smoothstep(.95, 1.25, lay(p * .5 + vEx.w * 3.)) * (1. - h) * .6); pHt = h * .0016; pRough = mix(.62, .34, h);
  } else { float nv = saturate(dot(normalize(vNormal), normalize(vViewPosition))); diffuseColor.rgb *= mix(1.5, .55, nv); pGlow = diffuseColor.rgb * vEx.y * (.35 + .65 * pow(nv, 1.5)) * (.7 + .5 * lay(vSp.xy + vSp.z)); pRough = .20 + .25 * lay(vSp.xz * 2. + vSp.y); }
} else { if (vEx.x > 0.) pRough = vEx.x; pGlow = diffuseColor.rgb * vEx.y; }`;

export type SkinLook = { rim?: number; damp?: number; grime?: number; /** a little light from the lens side, so small things read at dusk */ fill?: number };
export function propSkin(o: SkinLook = {}): MeshStandardMaterial {
  const m = toyOwn("#ffffff", { vertex: true, rim: o.rim ?? 0.8, paint: o.grime ?? 0.25, wetness: o.damp ?? 0.1, side: 2 }), base = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 aEx; attribute vec2 aGr; varying vec4 vEx; flat varying float vKind;")
      .replace("#include <morphtarget_vertex>", "vSp *= aGr.x; vEx = aEx; vKind = aGr.y;\n#include <morphtarget_vertex>");
    s.fragmentShader = s.fragmentShader.replace("void main() {", `${HEAD}\nvoid main() {`)
      .replace("#include <alphamap_fragment>", `${COLOR}\n#include <alphamap_fragment>`)
      .replace("#include <normal_fragment_begin>", "if (pRough >= 0.) roughnessFactor = pRough;\n#include <normal_fragment_begin>")
      .replace("#include <clearcoat_normal_fragment_begin>", `if (vKind > .5) { if (vKind > 3.5 && vKind < 6.5) normal = normalize(vNormal) * faceDirection; else if (pHt != 0.) normal = bumpBy(normal, pHt); }\n#include <clearcoat_normal_fragment_begin>`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
totalEmissiveRadiance += pGlow + diffuseColor.rgb * ${(o.fill ?? 0.17).toFixed(3)} * (.35 + .65 * saturate(dot(normal, normalize(vViewPosition))));
if (vKind > 3.5 && vKind < 6.5) { vec3 en = normalize(vNormal); totalEmissiveRadiance += vec3(1., .86, .66) * (smoothstep(.980, .992, dot(en, normalize(vec3(-.36, .52, .77)))) * 1.05 + smoothstep(.992, .997, dot(en, normalize(vec3(.42, -.30, .86)))) * .28); }`);
  };
  m.customProgramCacheKey = () => `prop-${o.fill ?? 0.17}-${key}`;
  return m;
}
