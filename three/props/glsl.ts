/** Billboard shapes shared by the props and the burning effect. Output is premultiplied. */
export const SHAPES_GLSL = `
vec4 moteShape(vec2 uv, vec4 tint, float kind, float seed){
  float d = length(uv); vec3 c = tint.rgb; float a = tint.a;
  if (kind < .5) { float g = max(0., 1. - d); g = g * g * (.55 + .9 * g * g); return vec4(c * g * a * 1.3, g * a * .55); }
  if (kind < 1.5) { // four-pointed star
    vec2 q = abs(uv); float s = max(0., 1. - pow(pow(q.x + .001, .5) + pow(q.y + .001, .5), 1.55)); float g = max(0., 1. - d); g *= g * g;
    float k = smoothstep(0., .14, s); return vec4(mix(c, vec3(1.), .55 + .4 * k) * k * a * 1.5 + c * g * a * .7, k * a * .8); }
  if (kind < 2.5) { // little teardrop flame: hot heart, coloured skirt
    vec2 p = vec2(uv.x * 1.35, uv.y * .92 + .12); float w = .52 * (1. - smoothstep(-.45, .95, p.y)) ; float base = length(vec2(p.x, min(0., p.y + .28)) );
    float e = p.y < -.28 ? .5 - base : w - abs(p.x + sin(p.y * 4. + seed) * .09 * (p.y + .3));
    float body = smoothstep(0., .07, e), heart = smoothstep(.2, .3, e);
    float g = max(0., 1. - d); return vec4((mix(c, mix(c, vec3(1.,1.,.25), .3) * 1.15, heart) * body * 1.05 + c * g * g * .35) * a, body * a * .8); }
  if (kind < 3.5) { float r = 1. - smoothstep(0., .13, abs(d - .8)); return vec4(c * r * r * a * 1.5, r * a * .1); }
  if (kind < 4.5) { // lightning
    float y = uv.y * 3.5 + 3.5, i = floor(y), f = fract(y);
    float x0 = fract(sin((i + seed) * 12.98) * 437.5) - .5, x1 = fract(sin((i + 1. + seed) * 12.98) * 437.5) - .5;
    float l = abs(uv.x - mix(x0, x1, f) * .7); float ends = smoothstep(1., .85, abs(uv.y));
    float k = smoothstep(.11, .05, l) * ends; float g = max(0., 1. - l * 2.2) * ends; return vec4((vec3(1.) * k * 1.6 + c * g * g * .8) * a, k * a); }
  float k = smoothstep(1., .55, d); return vec4(c * k * a * (1. + .5 * smoothstep(.6, .0, d)), k * a * .7);
}`;
