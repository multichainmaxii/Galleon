/**
 * Real-looking surfaces made in code. One texture array holds a tiling relief for every material
 * (normal x, normal y, tone, roughness), drawn once on the GPU at start. A vertex says which layer
 * it uses, so a whole building of stone, oak, slate and iron is still one draw call.
 */
import {
  Color, GLSL3, ShaderChunk, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshStandardMaterial, OrthographicCamera, PlaneGeometry, PMREMGenerator, RawShaderMaterial,
  RepeatWrapping, Scene, ShaderMaterial, SphereGeometry, BackSide, UnsignedByteType, Vector3, WebGLArrayRenderTarget, WebGL3DRenderTarget, HalfFloatType, CustomBlending, OneFactor, type Texture, type WebGLRenderer,
} from "three";
import type { Quality } from "./contracts";

/** Layer order matters: it is baked into vertices. `tile` is metres per repeat; `metal` 0 to 1; `relief` scales the bumps. */
export const MATS = {
  plain: { tile: 1.2, metal: 0, relief: 0.35 }, ashlar: { tile: 2.4, metal: 0, relief: 1 }, rock: { tile: 1.4, metal: 0, relief: 1 }, timber: { tile: 1.1, metal: 0, relief: 1 },
  plaster: { tile: 2.6, metal: 0, relief: 0.8 }, slate: { tile: 1.6, metal: 0, relief: 1 }, iron: { tile: 0.7, metal: 0.75, relief: 0.8 }, brass: { tile: 0.6, metal: 0.95, relief: 0.55 },
  cloth: { tile: 0.16, metal: 0, relief: 0.8 }, leather: { tile: 0.3, metal: 0, relief: 0.8 }, paper: { tile: 0.6, metal: 0, relief: 0.4 }, brick: { tile: 1.5, metal: 0, relief: 1 },
  bark: { tile: 0.9, metal: 0, relief: 1 }, skin: { tile: 0.25, metal: 0, relief: 0.22 }, fur: { tile: 0.22, metal: 0, relief: 0.8 }, glaze: { tile: 0.8, metal: 0, relief: 0.12 },
} as const;
export type Mat = keyof typeof MATS;
const NAMES = Object.keys(MATS) as Mat[];
export const matIndex = (m: Mat) => NAMES.indexOf(m);

export const LAMP_COUNT = [3, 5, 9] as const;
const MAX = 9;
/** Shared by every surface and the fog: the nearest lanterns. xyz and reach; colour already multiplied by strength. */
export const lampAt = { value: Array.from({ length: MAX }, () => new Vector3(0, -99, 0)) };
export const lampTint = { value: Array.from({ length: MAX }, () => new Color(0, 0, 0)) };
/** The same lanterns as the fog sees them: a light with `bare` set brightens surfaces but leaves no halo in the air. */
export const airTint = { value: Array.from({ length: MAX }, () => new Color(0, 0, 0)) };
/** Whoever is standing in the light, as x, height, z. Every lantern throws their shadow; height 0 is nobody. */
export const BODY_COUNT = [1, 1, 2] as const;
export const bodies = { value: Array.from({ length: 4 }, () => new Vector3(0, 0, 0)) };
/** The way to the moon. Laptops use a real shadow map for it; phones work this one shadow out by hand. */
export const moonward = { value: new Vector3(0, 1, 0) };
/** 0 dry, 1 just rained. */
export const wet = { value: 0.8 };
const atlas: { value: Texture | null } = { value: null };
/** Every fixed lantern, worked out once into a coarse block of air: how much light, of what colour, and mostly from where. */
const glowC: { value: Texture | null } = { value: null }, glowD: { value: Texture | null } = { value: null }, clock = { value: 0 };
const AIR = { x: -15, y: -0.5, z: -104, w: 30, h: 12, d: 116, nx: 64, ny: 24, nz: 232 } as const;
/** The few lights that move or burn up: xyz, and colour already multiplied by strength. */
const LIVE = 3, liveAt = { value: Array.from({ length: LIVE }, () => new Vector3()) }, liveC = { value: Array.from({ length: LIVE }, () => new Color()) }, lives = { value: 0 };
let baked: WebGL3DRenderTarget[] = [];
let level: Quality = 2;
let target: WebGLArrayRenderTarget | null = null, dusk: Texture | null = null;

const VERT = `in vec3 position; out vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;
const FORGE = `precision highp float; precision highp int; in vec2 vUv; out vec4 o; uniform int uLayer; uniform float uPx;
float h1(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h2(vec2 p){ return vec2(h1(p), h1(p + 71.7)); }
float n(vec2 p, vec2 per){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(h1(mod(i,per)),h1(mod(i+vec2(1,0),per)),f.x),mix(h1(mod(i+vec2(0,1),per)),h1(mod(i+1.,per)),f.x),f.y); }
float fb(vec2 u, vec2 per){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n(u*per,per); per*=2.; a*=.5; } return s; }
/* x: nearest, y: second nearest, z: cell id */
vec3 cell(vec2 u, vec2 per){ vec2 p=u*per,i=floor(p),f=fract(p); vec3 r=vec3(9.,9.,0.); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),c=mod(i+g,per); float d=length(g+h2(c)*.8+.1-f); if(d<r.x){ r.y=r.x; r.x=d; r.z=h1(c+9.); } else if(d<r.y) r.y=d; } return r; }
/* running bond: x distance to joint, y block id */
vec2 bond(vec2 u, vec2 per, float wob){ u += (vec2(fb(u,vec2(6.)),fb(u+.37,vec2(6.)))-.5)*wob; vec2 p=u*per; float row=floor(p.y); float rr=h1(vec2(mod(row,per.y),3.)); p.x+=mod(row,2.)*.5+rr*.22+.34*sin(6.28318*(u.x*2.+rr*5.))*step(3.5,per.x); vec2 i=vec2(mod(floor(p.x),per.x),mod(row,per.y)),f=fract(p); vec2 e=min(f,1.-f)/per; return vec2(min(e.x,e.y),h1(i+17.)); }
/* height, tone, roughness */
vec3 S(vec2 u){ float a=fb(u,vec2(4.)),b=fb(u+.31,vec2(16.)),c=fb(u+.73,vec2(48.));
  if(uLayer==1||uLayer==11){ bool br=uLayer==11; vec2 k=bond(u,br?vec2(5.,14.):vec2(4.,10.),br?.012:.016); float e=smoothstep(0.,br?.012:.013,k.x-b*(br?.006:.010)-(br?0.:step(.86,k.y)*.012*smoothstep(.4,.6,a))); float pit=smoothstep(.62,.75,c)*.12;
    return vec3(e*(.55+k.y*.25)+b*.22*e+a*.1-pit, mix(br?.26:.315,.36+k.y*.24+a*.22-pit+(br?0.:step(.93,k.y)*.09-step(k.y,.06)*.05),e), .92-e*.14*k.y); }
  if(uLayer==2){ vec3 w=cell(u+(b-.5)*.05,vec2(5.)); float cr=smoothstep(0.,.06,w.y-w.x); return vec3(a*.5+b*.35+c*.12+cr*.06,.34+a*.26+b*.14-(1.-cr)*.06,.86-a*.18); }
  if(uLayer==3){ float board=floor(u.x*4.),fx=fract(u.x*4.),gap=smoothstep(0.,.035,min(fx,1.-fx)); vec2 q=vec2(u.x,u.y+h1(vec2(board,2.))); float warp=n(q*vec2(6.,2.),vec2(6.,2.))*.05;
    float g=n(vec2((q.x+warp)*64.,q.y*3.),vec2(64.,3.)),g2=n(vec2((q.x+warp)*160.,q.y*5.),vec2(160.,5.)); float crack=smoothstep(.80,.9,n(vec2((q.x+warp)*36.,q.y*2.),vec2(36.,2.)));
    return vec3((g*.42+g2*.2+a*.15)*gap+gap*.32-crack*.42, (.30+g*.2+g2*.1+a*.1+h1(vec2(board,5.))*.1)*mix(.45,1.,gap)-crack*.17, .8-g*.16+crack*.1); }
  if(uLayer==4){ vec3 w=cell(u+(a-.5)*.12,vec2(4.)); float cr=1.-smoothstep(0.,.022,w.y-w.x+smoothstep(.35,.6,a)*.2); float bare=smoothstep(.60,.66,fb(u+.5,vec2(3.))); 
    return vec3(a*.3+b*.22+c*.12-cr*.35-bare*.25, .52+a*.12-b*.1-cr*.24-bare*.2,.94-a*.08); }
  if(uLayer==5){ vec2 p=u*vec2(6.,8.); float row=floor(p.y); p.x+=mod(row,2.)*.5; vec2 id=vec2(mod(floor(p.x),6.),mod(row,8.)),f=fract(p); float chip=(n(u*48.,vec2(48.))-.5)*.16; float edge=smoothstep(0.,.05,min(f.x,1.-f.x)); float lip=smoothstep(.0,.10,f.y+chip); float r=h1(id+3.);
    return vec3((1.-f.y)*.55*lip*edge+b*.16+r*.14, (.28+r*.26+b*.16)*mix(.4,1.,edge*lip), .72-r*.22+b*.1); }
  if(uLayer==6){ float p=smoothstep(.55,.8,b); return vec3(a*.2+b*.25-p*.2+c*.1,.38+a*.2-p*.12,.52+p*.3+a*.12); }
  if(uLayer==7){ vec3 w=cell(u,vec2(9.)); float pat=smoothstep(.5,.72,a); return vec3(w.x*.35+c*.04,.62-pat*.26+w.z*.06,.24+pat*.38+b*.12); }
  if(uLayer==8){ vec2 p=u*32.; float over=mod(floor(p.x)+floor(p.y),2.); vec2 f=fract(p)-.5; float th=over>.5?cos(f.x*3.1)*(1.-f.y*f.y):cos(f.y*3.1)*(1.-f.x*f.x); return vec3(th*.6+c*.25,.36+th*.16+a*.1,.96); }
  if(uLayer==9){ vec3 w=cell(u,vec2(18.)); float e=smoothstep(0.,.22,w.y-w.x); return vec3(e*.4+a*.2,.36+e*.12+a*.16,.62-e*.12+a*.14); }
  if(uLayer==10){ float fib=n(vec2(u.x*90.,u.y*12.),vec2(90.,12.)); float st=smoothstep(.52,.7,a); return vec3(a*.3+fib*.1+c*.1,.54+a*.08-st*.12+fib*.04,.93); }
  if(uLayer==12){ float g=n(vec2(u.x*14.+a*2.,u.y*3.),vec2(14.,3.)); float r=abs(g-.5)*2.; return vec3(r*.7+b*.25,.26+r*.24+a*.12,.95-r*.08); }
  if(uLayer==13){ return vec3(c*.5+b*.25,.47+a*.07,.56+b*.12); }
  if(uLayer==14){ float g=n(vec2(u.x*70.+a*5.,u.y*6.),vec2(70.,6.)),g2=n(vec2(u.x*32.+b*3.,u.y*3.),vec2(32.,3.)); return vec3(g*.5+g2*.4,.32+g*.18+g2*.16,.74-g*.14); }
  if(uLayer==15){ return vec3(a*.3,.48+a*.05,.16+b*.1); }
  return vec3(a*.4+b*.25+c*.1,.44+a*.1+b*.05,.74+b*.12); }
void main(){ vec3 s=S(vUv); float e=uPx*1.5; float x=S(fract(vUv+vec2(e,0.))).x-S(fract(vUv-vec2(e,0.))).x,y=S(fract(vUv+vec2(0.,e))).x-S(fract(vUv-vec2(0.,e))).x; vec2 nn=vec2(-x,-y)*(uLayer==8||uLayer==14?1.4:3.2)*(512.*uPx); nn/=sqrt(1.+dot(nn,nn)); o=vec4(nn*.5+.5,clamp(s.y,0.,1.),clamp(s.z,.04,1.)); }`;

/** Draws the reliefs and the reflections. Call once, before the scene is shown; `breathe` lets the page respond in between. */
export async function forge(renderer: WebGLRenderer, q: Quality, breathe: () => Promise<void> = async () => {}) {
  level = q;
  const size = [256, 512, 1024][q], quad = new Mesh(new PlaneGeometry(2, 2)), scene = new Scene(), cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const m = new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: VERT, fragmentShader: FORGE, uniforms: { uLayer: { value: 0 }, uPx: { value: 1 / size } }, depthTest: false, depthWrite: false });
  quad.material = m; quad.frustumCulled = false; scene.add(quad);
  target?.dispose();
  target = new WebGLArrayRenderTarget(size, size, NAMES.length, { depthBuffer: false, type: UnsignedByteType, generateMipmaps: false, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping, anisotropy: [1, 4, 8][q] });
  const before = renderer.getRenderTarget();
  for (let i = 0; i < NAMES.length; i++) {
    m.uniforms.uLayer.value = i;
    // The chain of smaller sizes is made once, with the last layer.
    target.texture.generateMipmaps = i === NAMES.length - 1;
    renderer.setRenderTarget(target, i); renderer.render(scene, cam); renderer.setRenderTarget(before);
    if (i % 4 === 3) await breathe();
  }
  atlas.value = target.texture; m.dispose(); quad.geometry.dispose();

  // Dusk, for metal, glass and wet stone to reflect: cold sky, a dying ember of sunset, and windows.
  const room = new Scene(), dome = new Mesh(new SphereGeometry(10, 32, 20), new ShaderMaterial({ side: BackSide, vertexShader: `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec3 vD; void main(){ vec3 d = normalize(vD); float h = d.y; vec3 c = mix(vec3(.055,.075,.12), vec3(.018,.03,.07), smoothstep(0.,.8,h)); c += vec3(.42,.17,.06) * exp(-abs(h-.03)*9.) * pow(max(0.,-d.z*.5+.5),3.);
  c = mix(c, vec3(.012,.010,.010), smoothstep(.02,-.25,h)); float a = atan(d.x,d.z)*3.5; vec2 g = abs(fract(vec2(a,h*6.))-.5); float w = step(g.x,.13)*step(g.y,.2)*step(.0,h)*step(h,.42)*step(.52,fract(sin(floor(a)*12.9+floor(h*6.)*78.2)*43758.5)); c += vec3(2.6,1.25,.42)*w; gl_FragColor = vec4(c,1.); }` }));
  room.add(dome);
  const pm = new PMREMGenerator(renderer); dusk?.dispose(); dusk = pm.fromScene(room, 0.02).texture; pm.dispose(); dome.geometry.dispose(); dome.material.dispose();
  return dusk;
}
/** Call once every lantern is hung. Drawn a slice of air at a time, so nothing has to be added up per pixel later. */
export function bakeLamps(renderer: WebGLRenderer) {
  const still = lamps.filter((l) => !l.live && l.power > 0), BATCH = 24, quad = new Mesh(new PlaneGeometry(2, 2)), scene = new Scene(), cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1), before = renderer.getRenderTarget(), auto = renderer.autoClear;
  const at = Array.from({ length: BATCH }, () => new Vector3()), c = Array.from({ length: BATCH }, () => new Vector3());
  const m = new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: VERT, depthTest: false, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor, uniforms: { uAt: { value: at }, uC: { value: c }, uN: { value: 0 }, uY: { value: 0 }, uWay: { value: 0 } },
    fragmentShader: `precision highp float; in vec2 vUv; out vec4 o; uniform vec3 uAt[${BATCH}]; uniform vec3 uC[${BATCH}]; uniform int uN, uWay; uniform float uY;
void main(){ vec3 p = vec3(${AIR.x}. + vUv.x * ${AIR.w}., uY, ${AIR.z}. + vUv.y * ${AIR.d}.); o = vec4(0.); for (int i = 0; i < uN; i++) { vec3 l = uAt[i] - p; float d2 = dot(l, l), f = clamp(1. - d2 / 169., 0., 1.), a = f * f / (d2 + 1.4), k = dot(uC[i], vec3(.4, .5, .1)) * a; o += uWay == 0 ? vec4(uC[i] * a, 0.) : vec4(l * inversesqrt(d2 + .02) * k, k); } }` });
  quad.material = m; quad.frustumCulled = false; scene.add(quad); for (const b of baked) b.dispose(); renderer.autoClear = false;
  baked = [0, 1].map((way) => {
    const t = new WebGL3DRenderTarget(AIR.nx, AIR.nz, AIR.ny, { depthBuffer: false, type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false }); m.uniforms.uWay.value = way;
    for (let y = 0; y < AIR.ny; y++) {
      renderer.setRenderTarget(t, y); renderer.clear(true, false, false); m.uniforms.uY.value = AIR.y + ((y + 0.5) / AIR.ny) * AIR.h;
      for (let i = 0; i < still.length; i += BATCH) { const some = still.slice(i, i + BATCH); some.forEach((l, k) => { at[k].set(l.x, l.y, l.z); tint.set(l.color).multiplyScalar(l.power * BAKED[level]); c[k].set(tint.r, tint.g, tint.b); }); m.uniforms.uN.value = some.length; renderer.render(scene, cam); }
    }
    return t;
  });
  glowC.value = baked[0].texture; glowD.value = baked[1].texture; renderer.autoClear = auto; renderer.setRenderTarget(before); m.dispose(); quad.geometry.dispose();
}
export function dropForge() { for (const b of baked) b.dispose(); baked = []; glowC.value = glowD.value = null; target?.dispose(); dusk?.dispose(); target = null; dusk = null; atlas.value = null; }

const list = (f: (m: (typeof MATS)[Mat]) => number) => `float[16](${NAMES.map((n) => f(MATS[n]).toFixed(3)).join(",")})`;
export type SurfaceLook = { /** 0 to 1: soot, damp and wear. */ grime: number; rim: number; relief: number; mat: Mat; /** Colours and layers come from the vertices. */ vertex: boolean; rough: number | null; metal: number | null; wetness: number };

/** A light behind a surface adds nothing, so its highlight is not worked out either. */
const FACING = "vec3 irradiance = dotNL * directLight.color;", LIGHTS = ShaderChunk.lights_physical_pars_fragment.replace(FACING, `if (dotNL <= 0.) return;\n\t${FACING}`);
export function dress(m: MeshStandardMaterial, k: SurfaceLook) {
  const fine = level === 2;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uAtlas: atlas, uGlowC: glowC, uGlowD: glowD, uLive: liveAt, uLiveC: liveC, uLives: lives, uBeat: clock, uBody: bodies, uMoon: moonward, uWet: wet, uGrime: { value: k.grime }, uRim: { value: k.rim }, uRelief: { value: k.relief }, uMat: { value: matIndex(k.mat) }, uOwn: { value: [k.rough ?? -1, k.metal ?? -1, k.wetness] } });
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>
${k.vertex ? "attribute float aMat;" : "uniform float uMat;"}
uniform float uBeat; varying vec3 vSp, vSn, vSw; flat varying vec3 vAx, vAy, vAz; varying float vBeat; flat varying float vMat;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
vSp = position; vSn = normal; vMat = ${k.vertex ? "aMat" : "uMat"};
mat3 sfT = mat3(modelMatrix);
#ifdef USE_INSTANCING
sfT = sfT * mat3(instanceMatrix);
#endif
mat3 sfV = mat3(viewMatrix) * sfT; vAx = normalize(sfV[0]); vAy = normalize(sfV[1]); vAz = normalize(sfV[2]);`)
      .replace("#include <project_vertex>", `#include <project_vertex>
vec4 sfW = vec4(transformed, 1.);
#ifdef USE_INSTANCING
sfW = instanceMatrix * sfW;
#endif
vSw = (modelMatrix * sfW).xyz; { float s = floor(vSw.z / 6.4) * 2.3; s = mix(s, s + 2.3, smoothstep(.35, .65, fract(vSw.z / 6.4))); vBeat = 1. + .06 * sin(uBeat * 7.3 + s) + .04 * sin(uBeat * 13.1 + s * 2.) + .04 * sin(uBeat * 2.1 + s); }`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
precision highp sampler2DArray; precision highp sampler3D;
uniform sampler2DArray uAtlas; uniform sampler3D uGlowC, uGlowD; uniform vec3 uLive[${LIVE}]; uniform vec3 uLiveC[${LIVE}]; uniform int uLives; uniform vec3 uBody[4]; uniform vec3 uMoon; uniform float uWet, uGrime, uRim, uRelief; uniform float uOwn[3];
varying vec3 vSp, vSn, vSw; flat varying vec3 vAx, vAy, vAz; varying float vBeat; flat varying float vMat;
const float SF_TILE[16] = ${list((x) => 1 / x.tile)}; const float SF_METAL[16] = ${list((x) => x.metal)}; const float SF_RELIEF[16] = ${list((x) => x.relief)};
vec4 sfT; vec3 sfN; float sfDamp;
/* how much of a light at l reaches p past the people in the lane: each is an upright shape, sharp at the feet and soft far off */
float sfShade(vec3 p, vec3 l){ float k = 1.; vec2 d = l.xz - p.xz; float dd = dot(d, d) + 1e-4, len = sqrt(dd);
  for (int i = 0; i < ${BODY_COUNT[level]}; i++) { vec3 b = uBody[i]; if (b.y <= 0.) continue; vec2 c = b.xz - p.xz; if (dot(c, c) > 49.) continue; float u = clamp(dot(c, d) / dd, 0., 1.), y = mix(p.y, l.y, u), soft = .05 + .13 * len * u, r = mix(.36, .19, smoothstep(.3, 1.45, y));
    k *= 1. - .88 * (1. - smoothstep(r - soft * .7, r + soft, length(c - d * u))) * (1. - smoothstep(b.y - .12 - soft, b.y + soft, y)) * smoothstep(.34, .6, length(c)); }
  return k; }
#define vToy vSp
float toyHash(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float toyNoise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(toyHash(i),toyHash(i+vec3(1,0,0)),f.x),mix(toyHash(i+vec3(0,1,0)),toyHash(i+vec3(1,1,0)),f.x),f.y),mix(mix(toyHash(i+vec3(0,0,1)),toyHash(i+vec3(1,0,1)),f.x),mix(toyHash(i+vec3(0,1,1)),toyHash(i+vec3(1,1,1)),f.x),f.y),f.z); }
void sfRead(){ int id = int(vMat + .5); vec3 p = vSp * SF_TILE[id], an = abs(normalize(vSn)); vec3 sg = sign(vSn);
  float amt = SF_RELIEF[id] * uRelief;
${fine ? `  vec3 w = pow(an, vec3(6.)); w /= w.x + w.y + w.z; vec4 tx = texture(uAtlas, vec3(p.zy, vMat)), ty = texture(uAtlas, vec3(p.xz, vMat)), tz = texture(uAtlas, vec3(p.xy, vMat));
  sfT = tx * w.x + ty * w.y + tz * w.z; vec2 nx = (tx.xy * 2. - 1.) * w.x, ny = (ty.xy * 2. - 1.) * w.y, nz = (tz.xy * 2. - 1.) * w.z;
  sfN = vAx * (ny.x + nz.x) + vAy * (nx.y + nz.y) + vAz * (nx.x + ny.y); sfN *= amt;`
    : `  vec3 px = dFdx(p), py = dFdy(p); vec2 uv, gx, gy; vec3 a, b; if (an.x > an.y && an.x > an.z) { uv = p.zy; gx = px.zy; gy = py.zy; a = vAz; b = vAy; } else if (an.y > an.z) { uv = p.xz; gx = px.xz; gy = py.xz; a = vAx; b = vAz; } else { uv = p.xy; gx = px.xy; gy = py.xy; a = vAx; b = vAy; }
  sfT = textureGrad(uAtlas, vec3(uv, vMat), gx, gy); vec2 n = (sfT.xy * 2. - 1.) * amt; sfN = a * n.x + b * n.y;`}
}`)
      .replace("#include <lights_physical_pars_fragment>", () => LIGHTS)
      .replace("#include <color_fragment>", `#include <color_fragment>
sfRead();
diffuseColor.rgb *= sfT.z * 2.1;
vec3 sfUp = normalize(mat3(viewMatrix) * vec3(0., 1., 0.)); float sfFace = dot(normalize(vNormal), sfUp);
${level ? "float sfBig = texture(uAtlas, vec3(vSw.xz * .11 + vSw.y * vec2(.07, .13), 0.)).z * 2.; float sfRun = texture(uAtlas, vec3((vSw.x + vSw.z) * .32, vSw.y * .05, 2.)).z * 2.;" : "float sfBig = .9, sfRun = .8;"}
float sfStain = smoothstep(.75, 1.15, sfBig) * .5 + smoothstep(.7, 1.1, sfRun) * (1. - abs(sfFace)) * .5;
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.42, .40, .38), sfStain * uGrime);
sfDamp = uWet * uOwn[2] * smoothstep(.35, .9, sfFace) * (.55 + .45 * smoothstep(.6, 1.1, sfBig));
diffuseColor.rgb *= 1. - sfDamp * .38;`)
      .replace("#include <roughnessmap_fragment>", `float roughnessFactor = uOwn[0] < 0. ? sfT.w : clamp(uOwn[0] * (.55 + sfT.w * .6), .04, 1.); roughnessFactor = mix(roughnessFactor, .16 + sfT.w * .16, sfDamp);`)
      .replace("#include <metalnessmap_fragment>", `float metalnessFactor = uOwn[1] < 0. ? SF_METAL[int(vMat + .5)] : uOwn[1];`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
normal = normalize(normal + sfN * faceDirection * (1. - sfDamp * .55));`)
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
${level < 2 ? "reflectedLight.directDiffuse *= sfShade(vSw, vSw + uMoon * 12.);" : ""}
{ vec3 vp = -vViewPosition, vd = normalize(vViewPosition); float gl = exp2(10. * (1. - material.roughness) + 1.);
vec3 gp = (vSw - vec3(${AIR.x}., ${AIR.y}, ${AIR.z}.)) / vec3(${AIR.w}., ${AIR.h}., ${AIR.d}.); vec4 gd = texture(uGlowD, gp.xzy); float gs = length(gd.xyz), gk = gs / (gd.w + 1e-5); vec3 gw = gd.xyz / (gs + 1e-5);
for (int i = 0; i <= uLives; i++) { vec3 l, C; float at = 1., one = 1.;
  if (i == 0) { C = texture(uGlowC, gp.xzy).rgb * vBeat; one = gk; if (gd.w > .01) at = mix(1., sfShade(vSw, vSw + gw * 5.), gk); l = mat3(viewMatrix) * gw; }
  else { C = uLiveC[i - 1]; l = (viewMatrix * vec4(uLive[i - 1], 1.)).xyz - vp; float d2 = dot(l, l); l *= inversesqrt(d2 + 1e-4); float fade = saturate(1. - d2 / 196.); at = fade * fade / (d2 + .7); if (at > .01) at *= sfShade(vSw, uLive[i - 1]); }
  float nl = mix(.5, saturate((dot(normal, l) + .12) / 1.12), one); vec3 hv = normalize(l + vd); float sp = pow(saturate(dot(normal, hv)), gl) * (gl + 8.) * .04 * one; vec3 e = C * at * nl; if (i == 0) e *= 1. + .55 * smoothstep(.5, 1., sfFace);
  reflectedLight.directDiffuse += e * material.diffuseContribution * .318; reflectedLight.directSpecular += e * sp * (material.specularColorBlended + (1. - material.specularColorBlended) * pow(1. - saturate(dot(hv, vd)), 5.)); } }`)
      .replace("#include <opaque_fragment>", `// above the lamps only the sky is left: moonlight down one side of the lane, cold and thin
{ float high = smoothstep(2.4, 6.5, vSw.y); vec3 md = normalize(mat3(viewMatrix) * vec3(.70, .56, .44)); outgoingLight += diffuseColor.rgb * (vec3(.115, .165, .250) * saturate(dot(normal, md)) + vec3(.020, .029, .044)) * high * 1.25; }
float sfCav = smoothstep(.16, .46, sfT.z); outgoingLight *= mix(.72, 1., sfCav);
float sfRim = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 4.); outgoingLight += (vec3(.05, .075, .12) + diffuseColor.rgb * .12) * sfRim * uRim * smoothstep(-.4, .3, sfFace);
#include <opaque_fragment>`);
  };
  const key = `surface-${level}-${k.vertex ? 1 : 0}`;
  m.customProgramCacheKey = () => key;
}

/** Every flame that lights the street. Scenery adds its own; the engine keeps the nearest few burning in the shaders. */
export type Lamp = { x: number; y: number; z: number; color: string; power: number; /** Lights surfaces without a halo in the fog. */ bare?: boolean; /** Moves, or burns up and dies: worked out as it happens instead of baked. */ live?: boolean };
export const lamps: Lamp[] = [];
/** How strong each lantern burns, and how much of it hangs in the fog. More of them burn at once on bigger machines, so each does less. */
const GAIN = [1.7, 1.7, 0.95] as const, HAZE = [0.62, 0.62, 0.42] as const;
/** Every lantern counts in the baked air, not only the nearest few. */
const BAKED = [3.9, 3.9, 3.3] as const;
const tint = new Color(), nearest: (Lamp | null)[] = Array.from({ length: MAX + 1 }, () => null), howFar = new Float64Array(MAX + 1);
/** Picks the lanterns nearest a point, fading each in and out by rank so none ever pops. */
export function trimLamps(x: number, z: number, t: number) {
  clock.value = t; let k = 0;
  for (const l of lamps) if (l.live && l.power > 0.01 && k < LIVE) { liveAt.value[k].set(l.x, l.y, l.z); liveC.value[k++].copy(tint.set(l.color)).multiplyScalar(l.power * GAIN[level]); }
  lives.value = k;
  const n = LAMP_COUNT[level]; let found = 0;
  for (const l of lamps) {
    if (l.power <= 0) continue;
    const d = (l.x - x) ** 2 + (l.z - z) ** 2; let i = Math.min(found, n);
    if (found > n && d >= howFar[n]) continue;
    for (; i > 0 && howFar[i - 1] > d; i--) { howFar[i] = howFar[i - 1]; nearest[i] = nearest[i - 1]; }
    howFar[i] = d; nearest[i] = l; found = Math.min(found + 1, n + 1);
  }
  const edge = found > n ? Math.sqrt(howFar[n]) : 1e3;
  for (let i = 0; i < MAX; i++) {
    const l = i < Math.min(n, found) ? nearest[i] : null;
    if (!l) { lampAt.value[i].set(0, -99, 0); lampTint.value[i].setRGB(0, 0, 0); airTint.value[i].setRGB(0, 0, 0); continue; }
    const s = l.x * 3.1 + l.z * 2.3, flick = l.bare ? 1 : 1 + 0.07 * Math.sin(t * 7.3 + s) + 0.05 * Math.sin(t * 13.1 + s * 2) + 0.05 * Math.sin(t * 2.1 + s);
    const fade = Math.min(1, Math.max(0, (edge - Math.sqrt(howFar[i])) / 2.5));
    lampAt.value[i].set(l.x, l.y, l.z);
    lampTint.value[i].copy(tint.set(l.color)).multiplyScalar(l.power * flick * fade * GAIN[level]);
    if (l.bare) airTint.value[i].setRGB(0, 0, 0); else airTint.value[i].copy(lampTint.value[i]).multiplyScalar(HAZE[level]);
  }
}
