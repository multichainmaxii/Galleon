/**
 * The camera and the lab. The street is drawn in linear light, then: fog with the lanterns glowing
 * through it, bloom from the brightest things, focus, and a film grade with grain. Every blur is
 * shared between bloom and focus, so the whole chain costs a phone only a few cheap passes.
 */
import {
  Color, DepthTexture, HalfFloatType, LinearFilter, Matrix4, Mesh, NoBlending, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, UnsignedIntType, Vector2, Vector3, WebGLRenderTarget,
  type PerspectiveCamera, type Texture, type WebGLRenderer,
} from "three";
import type { Quality } from "./contracts";
import { LAMP_COUNT, lampAt, lampTint } from "./surface";

export type Film = {
  render(scene: Scene, camera: PerspectiveCamera, t: number): void;
  resize(w: number, h: number): void;
  /** Focus distance in metres, and how shallow: 0 keeps everything sharp. */ focus(distance: number, depth: number): void;
  /** A burn throws green light through the fog. 0 to 1. */ flare: { value: number };
  flareAt: Vector3;
  mood: { fog: Color; far: Color; density: { value: number }; exposure: { value: number } };
  dispose(): void;
};
const V = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const HASH = `float hs(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }`;

export function makeFilm(renderer: WebGLRenderer, q: Quality): Film {
  const quad = new Mesh(new PlaneGeometry(2, 2)), stage = new Scene(), flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1), LEVELS = [3, 4, 5][q], own: ShaderMaterial[] = [];
  quad.frustumCulled = false; stage.add(quad);
  const pass = (fragmentShader: string, uniforms: Record<string, { value: unknown }>) => {
    const m = new ShaderMaterial({ vertexShader: V, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: NoBlending, toneMapped: false });
    own.push(m); return m;
  };
  const rt = () => new WebGLRenderTarget(4, 4, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
  const main = new WebGLRenderTarget(4, 4, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, samples: [0, 2, 4][q], depthTexture: new DepthTexture(4, 4, UnsignedIntType) });
  const haze = rt(), lit = rt(), down = Array.from({ length: LEVELS }, rt), up = Array.from({ length: LEVELS - 1 }, rt);
  const mood = { fog: new Color("#1b2532"), far: new Color("#2a3444"), density: { value: 0.017 }, exposure: { value: 1.25 } }, flare = { value: 0 }, flareAt = new Vector3(0, -99, 0), eye = new Vector3(), unproject = new Matrix4(), clock = { value: 0 }, lens = { value: new Vector2(8, 0) }, texel = { value: new Vector2() };

  const fog = pass(`varying vec2 vUv; uniform sampler2D tDepth; uniform mat4 uInv; uniform vec3 uEye, uFog, uFar, uFlareAt; uniform float uDensity, uTime, uFlare; uniform vec3 uLamp[9]; uniform vec3 uLampC[9]; ${HASH}
float vn(vec3 p){ vec2 i = floor(p.xz), f = fract(p.xz); f = f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y); }
/* light scattered towards the eye along a ray by a lamp: exact for even fog */
float glow(vec3 ro, vec3 rd, vec3 l, float d, float soft){ vec3 k = ro - l; float b = dot(rd, k), c = dot(k, k) + soft, s = inversesqrt(max(c - b * b, 1e-3)); return s * (atan((d + b) * s) - atan(b * s)); }
void main(){ float z = texture2D(tDepth, vUv).x; vec4 w = uInv * vec4(vec3(vUv, z) * 2. - 1., 1.); vec3 p = w.xyz / w.w, rd = p - uEye; float d = min(length(rd), 160.); rd = normalize(rd);
  float k = .24, a = rd.y * k; float h = exp(-max(uEye.y, 0.) * k) * (abs(a) < 1e-3 ? d : (1. - exp(-a * d)) / a); 
  float drift = 0.; vec3 s = uEye; float j = hs(gl_FragCoord.xy); for (int i = 0; i < 3; i++){ vec3 m = uEye + rd * min(d, 34.) * (float(i) + j) / 3.; drift += vn(m * .33 + vec3(uTime * .16, 0., uTime * .07)) * exp(-max(m.y, 0.) * .5); } drift /= 3.;
  float amount = uDensity * (h * (.8 + drift * 2.2) + d * .32); float T = exp(-amount);
  vec3 c = mix(uFog, uFar, smoothstep(20., 90., d)) * (1. - T);
  for (int i = 0; i < ${LAMP_COUNT[q]}; i++) c += uLampC[i] * glow(uEye, rd, uLamp[i], d, .05) * .0016 * (.6 + drift);
  c += vec3(.10, 1., .42) * glow(uEye, rd, uFlareAt, d, .4) * uFlare * .5;
  gl_FragColor = vec4(c, T); }`, { tDepth: { value: main.depthTexture }, uInv: { value: unproject }, uEye: { value: eye }, uFog: { value: mood.fog }, uFar: { value: mood.far }, uFlareAt: { value: flareAt }, uFlare: flare, uDensity: mood.density, uTime: clock, uLamp: lampAt, uLampC: lampTint });
  // alpha carries how far out of focus a pixel is
  const join = pass(`varying vec2 vUv; uniform sampler2D tMain, tHaze, tDepth; uniform vec2 uLens, uClip; void main(){ vec4 h = texture2D(tHaze, vUv); vec3 c = max(texture2D(tMain, vUv).rgb, 0.) * h.a + h.rgb; float z = texture2D(tDepth, vUv).x; float d = uClip.x * uClip.y / (uClip.y - z * (uClip.y - uClip.x));
  float coc = clamp((abs(d - uLens.x) - uLens.x * .16) / d * uLens.y, 0., 1.); gl_FragColor = vec4(min(c, 40.), coc); }`, { tMain: { value: main.texture }, tHaze: { value: haze.texture }, tDepth: { value: main.depthTexture }, uLens: lens, uClip: { value: new Vector2(0.1, 200) } });
  const shrink = pass(`varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uPx; uniform float uFirst; vec4 s(vec2 o){ vec4 c = texture2D(tSrc, vUv + o * uPx); if (uFirst > .5) c.rgb /= 1. + max(c.r, max(c.g, c.b)) * .22; return c; }
void main(){ vec4 c = s(vec2(0.)) * .25 + (s(vec2(1.)) + s(vec2(-1.)) + s(vec2(1.,-1.)) + s(vec2(-1.,1.))) * .125 + (s(vec2(2.,0.)) + s(vec2(-2.,0.)) + s(vec2(0.,2.)) + s(vec2(0.,-2.))) * .0625; gl_FragColor = c; }`, { tSrc: { value: null }, uPx: texel, uFirst: { value: 0 } });
  const grow = pass(`varying vec2 vUv; uniform sampler2D tSrc, tUp; uniform vec2 uPx; void main(){ vec3 c = vec3(0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += texture2D(tUp, vUv + vec2(x, y) * uPx).rgb * (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.); gl_FragColor = vec4(texture2D(tSrc, vUv).rgb * .55 + c / 16. * .75, 1.); }`, { tSrc: { value: null }, tUp: { value: null }, uPx: texel });
  const lab = pass(`varying vec2 vUv; uniform sampler2D tLit, tB0, tB1, tBloom; uniform vec2 uPx; uniform float uTime, uExposure; ${HASH}
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main(){ vec2 e = vUv - .5; float r2 = dot(e, e);
  vec4 base = texture2D(tLit, vUv); vec3 c = base.rgb;
  ${q === 2 ? "c.r = texture2D(tLit, vUv + e * r2 * .006).r; c.b = texture2D(tLit, vUv - e * r2 * .006).b;" : ""}
  vec4 s0 = texture2D(tB0, vUv), s1 = texture2D(tB1, vUv); float coc = max(base.a, min(s0.a, .9)); c = mix(c, s0.rgb * 1.12, smoothstep(.04, .45, coc)); c = mix(c, s1.rgb * 1.12, smoothstep(.45, 1., coc));
  vec3 b = texture2D(tBloom, vUv).rgb; c = c * .92 + b * vec3(.115, .10, .092);
  c *= uExposure * (1. - smoothstep(.12, .62, r2) * .62);
  c = aces(c * .82); float l = dot(c, vec3(.2126, .7152, .0722));
  float live = smoothstep(.05, .3, c.g - max(c.r, c.b));
  c = mix(vec3(l), c, .86 + live * .3);
  c += mix(vec3(-.006, .004, .016), vec3(.022, .006, -.020), smoothstep(.06, .55, l)) * (1. - live);
  c = mix(c, c * c * (3. - 2. * c), .28);
  c = mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c));
  float g = hs(gl_FragCoord.xy + fract(uTime * 7.) * 311.) + hs(gl_FragCoord.yx + fract(uTime * 5.) * 173.) - 1.; c += g * mix(.022, .008, l);
  gl_FragColor = vec4(c, 1.); }`, { tLit: { value: lit.texture }, tB0: { value: down[0].texture }, tB1: { value: down[1].texture }, tBloom: { value: up[0].texture }, uPx: texel, uTime: clock, uExposure: mood.exposure });

  const draw = (m: ShaderMaterial, to: WebGLRenderTarget | null) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(stage, flat); };
  const px = (w: { width: number; height: number }) => texel.value.set(1 / w.width, 1 / w.height);
  return {
    mood, flare, flareAt,
    focus(distance, depth) { lens.value.set(distance, depth); },
    resize(w, h) {
      w = Math.max(8, Math.floor(w)); h = Math.max(8, Math.floor(h));
      main.setSize(w, h); lit.setSize(w, h); const k = q === 2 ? 2 : 3; haze.setSize(Math.ceil(w / k), Math.ceil(h / k));
      down.forEach((d, i) => d.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)))); up.forEach((d, i) => d.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
    },
    render(scene, camera, t) {
      renderer.info.autoReset = false; renderer.info.reset();
      clock.value = t; eye.setFromMatrixPosition(camera.matrixWorld);
      renderer.setRenderTarget(main); renderer.render(scene, camera);
      eye.setFromMatrixPosition(camera.matrixWorld); unproject.copy(camera.matrixWorld).multiply(camera.projectionMatrixInverse);
      (join.uniforms.uClip.value as Vector2).set(camera.near, camera.far);
      draw(fog, haze); draw(join, lit);
      let src: Texture = lit.texture; let from: { width: number; height: number } = lit;
      down.forEach((d, i) => { shrink.uniforms.tSrc.value = src; shrink.uniforms.uFirst.value = i ? 0 : 1; px(from); draw(shrink, d); src = d.texture; from = d; });
      for (let i = LEVELS - 2; i >= 0; i--) { const low = i === LEVELS - 2 ? down[LEVELS - 1] : up[i + 1]; grow.uniforms.tSrc.value = down[i].texture; grow.uniforms.tUp.value = low.texture; px(low); draw(grow, up[i]); }
      px(lit); draw(lab, null);
    },
    dispose() { for (const m of own) m.dispose(); for (const r of [main, haze, lit, ...down, ...up]) r.dispose(); main.depthTexture?.dispose(); quad.geometry.dispose(); },
  };
}
