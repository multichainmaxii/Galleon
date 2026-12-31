/** Billboard shapes shared by the props and the burning effect. Linear light, premultiplied. */
export const SHAPES_GLSL = `
float mh(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float mn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mh(i), mh(i + vec2(1, 0)), f.x), mix(mh(i + vec2(0, 1)), mh(i + 1.), f.x), f.y); }
vec4 moteShape(vec2 uv, vec4 tint, float kind, float seed){
  float d = length(uv), g = max(0., 1. - d); vec3 c = tint.rgb; float a = tint.a;
  if (kind < .5) { g = g * g * g; return vec4(c * g * a, 0.); }
  if (kind < 1.5) { float k = exp(-d * d * 60.) * 3. + exp(-abs(uv.x) * 26. - uv.y * uv.y * 5.) * .35 + exp(-abs(uv.y) * 26. - uv.x * uv.x * 5.) * .35; return vec4(c * k * a * smoothstep(0., .2, g), 0.); }
  if (kind < 2.5) { // a lick of flame: ragged, hollow, brightest low down
    float h = uv.y * .5 + .5; float n = mn(vec2(uv.x * 2.4 + seed, h * 3. - seed * 7.)) * .6 + mn(vec2(uv.x * 5. - seed, h * 6. - seed * 13.)) * .4;
    float w = .62 * sqrt(max(0., 1. - pow(1. - min(1., h * 3.5), 2.))) * pow(max(0., 1. - h), .7); float e = w - abs(uv.x + (n - .5) * .7 * h) + (n - .5) * .22; float k = smoothstep(0., .22, e), hot = smoothstep(.14, .42, e) * (1. - h);
    return vec4(mix(c * .45, c * 1.5 + vec3(.10, .22, .12) * hot, hot) * k * a * 1.3, k * a * .2); }
  if (kind < 3.5) { float r = exp(-pow((d - .82) * 16., 2.)); return vec4(c * r * a, 0.); }
  if (kind < 4.5) { // a thread of lightning
    float y = uv.y * 4. + 4., i = floor(y), f = fract(y); float x0 = mh(vec2(i, seed)) - .5, x1 = mh(vec2(i + 1., seed)) - .5; float l = abs(uv.x - mix(x0, x1, f) * .8), e = smoothstep(1., .8, abs(uv.y));
    return vec4((c * exp(-l * 9.) * .5 + mix(c, vec3(1.), .6) * smoothstep(.07, .0, l) * 6.) * e * a, 0.); }
  if (kind < 5.5) { float k = exp(-d * d * 9.) * smoothstep(0., .15, g); return vec4(c * k * a * 4., 0.); }
  float n = mn(uv * 1.7 + seed) * .6 + mn(uv * 4.1 - seed) * .4, k = smoothstep(.0, .55, g * (.45 + n)) * smoothstep(0., .3, g); return vec4(c * k * a * (.6 + .5 * uv.y + .5 * n), k * a);
}`;
/** The face of a coin, a ship under sail, and a way to light any relief. Needs vViewPosition. */
export const STRUCK_GLSL = `
float seg(vec2 p, vec2 a, vec2 b){ vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)); }
float ship(vec2 p){ p.y += .04; float hull = max(abs(p.y + .34) - .13, abs(p.x) - .46 - (p.y + .34) * .7); float mast = seg(p, vec2(0., -.25), vec2(0., .56)) - .03;
  float sail = 1.; for (int i = 0; i < 3; i++) { float x = float(i - 1) * .3, h = i == 1 ? .30 : .21; vec2 q = p - vec2(x, .06 + (i == 1 ? .05 : 0.)); sail = min(sail, max(abs(q.y) - h * .8, abs(q.x - .05 * cos(q.y * 5.)) - .115)); }
  return 1. - smoothstep(-.06, .07, min(min(hull, mast), sail)); }
float struck(vec2 p){ float r = length(p), rim = smoothstep(.78, .87, r), bead = smoothstep(.5, .2, abs(fract(atan(p.y, p.x) * 5.411) - .5)) * smoothstep(.06, .01, abs(r - .73)); return max(max(rim, bead * .6), ship(p / .66) * .8); }
vec3 bumpBy(vec3 n, float h){ vec3 a = dFdx(-vViewPosition), b = dFdy(-vViewPosition); vec3 r1 = cross(b, n), r2 = cross(n, a); float det = dot(a, r1); vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(det) * n - g); }
`;
