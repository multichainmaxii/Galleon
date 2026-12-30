/** Enchanted surfaces: rippling silk, running gold, knitted aurora, lamp glow and comet fire. */
import { AdditiveBlending, Color, ShaderMaterial, type MeshStandardMaterial } from "three";
import { toy, toyOwn, type ToyOptions } from "../toy";

export type ClothId = "tide" | "aurum" | "aurora";
/** One clock for every enchanted cloth, so all wizards share materials. */
const clock = { value: 0 };
export const tick = (t: number) => { clock.value = t; };

const VERTEX: Record<ClothId, string> = {
  tide: `float rip = smoothstep(.15, 1.1, 1.5 - position.y);
transformed += objectNormal * (sin(position.y * 17. + uClock * 3.1 + sin(atan(position.x, position.z) * 3.) * 1.5) * .013 + sin(atan(position.x, position.z) * 7. - uClock * 2.2) * .008) * rip;`,
  aurum: `transformed += objectNormal * sin(position.y * 13. + uClock * 1.7 + position.x * 9.) * .006;`,
  aurora: `transformed.y += sin(position.x * 9. + uClock * 1.9 + position.y * 6.) * .008; transformed += objectNormal * sin(position.y * 15. + uClock * 2.6) * .007;`,
};
const FRAGMENT: Record<ClothId, string> = {
  tide: `{ vec3 p = vToy; float a = atan(p.x, p.z);
float swell = p.y * 19. + sin(a * 3. + uClock * .7) * 1.5 + sin(a * 7. - uClock) * .45 + uClock * 1.5;
float w = sin(swell) * .5 + .5, crest = smoothstep(.93, .975, w) * smoothstep(.34, .42, toyNoise(p * 9. + vec3(0., uClock * .5, 0.)));
float thread = smoothstep(.965, .99, sin(swell * 2. + 2.2 + toyNoise(p * 6.) * 2.) * .5 + .5);
vec3 c = mix(vec3(.004, .13, .24), vec3(.02, .48, .52), w); c = mix(c, vec3(.05, .72, .62), smoothstep(.55, .95, w) * .6); c = mix(c, vec3(.35, .95, .85), thread * .55); c = mix(c, vec3(.82, 1., .94), crest);
diffuseColor.rgb = c * diffuseColor.rgb; totalEmissiveRadiance += c * (.06 + crest * .15); }`,
  aurum: `{ vec3 p = vToy; vec3 q = p * vec3(8.5, 3.1, 8.5) + vec3(0., uClock * .42, 0.);
float n = toyNoise(q + toyNoise(q * 1.7 - vec3(0., uClock * .25, 0.)) * 1.9), m = toyNoise(q * 2.7 + n * 2.);
float vein = 1. - smoothstep(0., .055, abs(n - .5)), pool = smoothstep(.45, .75, n * .7 + m * .3);
vec3 c = mix(vec3(.78, .29, .02), vec3(1., .68, .12), pool); c = mix(c, vec3(1., .88, .42), vein * .8);
diffuseColor.rgb = c * diffuseColor.rgb; roughnessFactor = mix(.42, .16, pool);
float drip = smoothstep(.1, -.6, p.y - .9);
totalEmissiveRadiance += vec3(1., .42, .05) * (pool * .1 + drip * .05) + vec3(1., .74, .25) * vein * (.3 + .14 * sin(uClock * 1.3 + p.y * 5.)); }`,
  aurora: `{ vec3 p = vToy; float a = atan(p.x, p.z), s = p.y * 4.2 + a * .8 - uClock * .55 + toyNoise(p * 5. + uClock * .25) * 1.6;
vec3 g = vec3(.05, .95, .5), b = vec3(.06, .5, 1.), v = vec3(.55, .16, .98), k = vec3(1., .22, .62);
float f = fract(s * .25) * 4.; vec3 c = f < 1. ? mix(g, b, f) : f < 2. ? mix(b, v, f - 1.) : f < 3. ? mix(v, k, f - 2.) : mix(k, g, f - 3.);
float ray = .55 + .75 * toyNoise(vec3(a * 16., p.y * 1.4 + uClock * .6, uClock * .3)); float rib = .9 + .1 * sin(p.y * 95. + sin(a * 24.) * 1.5);
diffuseColor.rgb = c * c * .8 * rib; totalEmissiveRadiance += c * c * ray * rib * .5; }`,
};
const made = new Map<ClothId, MeshStandardMaterial>();
export function cloth(id: ClothId): MeshStandardMaterial {
  const hit = made.get(id);
  if (hit) return hit;
  const o: ToyOptions = { vertex: true, rough: id === "tide" ? 0.3 : id === "aurum" ? 0.25 : 0.85, paint: 0.25, rim: 0.8 };
  const m = toyOwn("#ffffff", o), dress = m.onBeforeCompile;
  m.onBeforeCompile = (shader, renderer) => {
    dress.call(m, shader, renderer);
    shader.uniforms.uClock = clock;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nuniform float uClock;").replace("vToy = position;", `vToy = position;\n${VERTEX[id]}`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uClock;").replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${FRAGMENT[id]}`);
  };
  m.customProgramCacheKey = () => `avatar-${id}`;
  made.set(id, m);
  return m;
}
export const MATTE = () => toy("#ffffff", { vertex: true, rough: 0.78, paint: 0.42, rim: 0.55 });
export const GLOSS = () => toy("#ffffff", { vertex: true, rough: 0.17, paint: 0.04, rim: 0.5 });

/** Soft round glow that always faces the camera. */
export function glowMaterial(color: string, power: number): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { uColor: { value: new Color(color) }, uPower: { value: power } }, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `varying vec2 vP; void main(){ vP = position.xy * 2.; float s = length(modelMatrix[0].xyz); vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); c.xyz += normalize(-c.xyz) * .06; gl_Position = projectionMatrix * (c + vec4(position.xy * s, 0., 0.)); }`,
    fragmentShader: `varying vec2 vP; uniform vec3 uColor; uniform float uPower; void main(){ float d = max(0., 1. - length(vP)); gl_FragColor = vec4(uColor, (d * d * d * .75 + pow(d, 9.) * .9) * uPower);\n#include <colorspace_fragment>\n}`,
  });
}
/** Comet and tail in one: v runs from the head of the comet to the last spark. */
export function cometMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { uClock: clock }, transparent: true, depthWrite: false,
    vertexShader: `varying float vV; varying vec3 vN; varying vec3 vE; varying vec3 vP; void main(){ vV = uv.y; vP = position; vN = normalMatrix * normal; vec4 e = modelViewMatrix * vec4(position, 1.); vE = -e.xyz; gl_Position = projectionMatrix * e; }`,
    fragmentShader: `uniform float uClock; varying float vV; varying vec3 vN; varying vec3 vE; varying vec3 vP; void main(){
float f = abs(dot(normalize(vN), normalize(vE))); vec3 c = mix(vec3(1.5, 1.35, .85), vec3(1.3, .62, .1), smoothstep(.03, .3, vV)); c = mix(c, vec3(.95, .22, .75), smoothstep(.25, .65, vV)); c = mix(c, vec3(.28, .45, 1.2), smoothstep(.6, 1., vV));
float streak = .72 + .28 * sin(vV * 70. + uClock * 16. + vP.y * 60.); float a = mix(1., smoothstep(0., .8, f) * streak * pow(1. - vV, .7), smoothstep(.02, .16, vV));
gl_FragColor = vec4(c, a);\n#include <colorspace_fragment>\n}`,
  });
}
