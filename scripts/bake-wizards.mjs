/**
 * Photographs the wizard in layers, for the fitting room and the small portraits: any face, hair, robe, hat and scarf can be laid together from a few strips.
 *   node scripts/bake-wizards.mjs [strip name or start of one...] [--draft]
 * Writes public/figures/*.webp. Needs playwright-core, found the same way as in bake-items.mjs, whose lamps and film these share.
 *   robe      heads and shoulders in the six starter robes, then the three on sale
 *   face-SC   skin S and hair colour C, one cell for each face. Brows and beards take the hair's colour
 *   hair-C    seven styles, each with the shade it throws on the face; tucked-C the same under a hat
 *   hat scarf what is worn over that. Hat cells are taller
 *   figure-R  robe R on the four builds, head missing
 *   hands     six skins of four builds
 *   scarves   both scarves on the four builds
 *   cloth lock pigment   swatches
 */
const HEAD = [192, 192], HAT = [192, 320], FIGURE = [240, 400], SWATCH = [120, 120];
const range = (n) => Array.from({ length: n }, (_, i) => i), ROBES = ["robe-plum", "robe-tidesilk", "robe-aurum"], HATS = ["hat-crumple", "hat-lantern", "hat-comet"], SCARVES = ["scarf-candy", "scarf-aurora"];
const look = (o = {}) => ({ body: 0, skin: 1, hair: 1, hairColor: 1, face: 0, robe: 5, ...o }), robed = (i) => (i < 6 ? [look({ robe: i }), {}] : [look(), { robe: ROBES[i - 6] }]);
/** Every strip: its cell size, its quality and what stands in each cell. `over` is a layer that also carries its own shade; `under` hides what is behind it. */
const STRIPS = {
  robe: [HEAD, 80, range(9).map((i) => ({ who: robed(i), show: ["robe"], cast: ["head"] }))],
  ...Object.fromEntries(range(48).map((n) => { const skin = Math.floor(n / 8), hairColor = n % 8; return [`face-${skin}${hairColor}`, [HEAD, 74, range(6).map((face) => ({ who: [look({ skin, hairColor, face }), {}], show: ["head"], under: ["robe"] }))]]; })),
  ...Object.fromEntries(range(8).map((hairColor) => [`hair-${hairColor}`, [HEAD, 74, range(7).map((hair) => ({ who: [look({ hairColor, hair }), {}], over: ["hair"], under: ["head", "robe"] }))]])),
  ...Object.fromEntries(range(8).map((hairColor) => [`tucked-${hairColor}`, [HEAD, 74, range(7).map((hair) => ({ who: [look({ hairColor, hair }), { hat: HATS[0] }], over: ["hair"], under: ["head", "robe"] }))]])),
  hat: [HAT, 78, HATS.map((hat) => ({ who: [look(), { hat }], over: ["top"], under: ["head", "robe"], glow: true }))],
  scarf: [HEAD, 78, SCARVES.map((scarf) => ({ who: [look(), { scarf }], over: ["top"], under: ["head", "robe"] }))],
  ...Object.fromEntries(range(9).map((r) => [`figure-${r}`, [FIGURE, 78, range(4).map((body) => { const [l, o] = robed(r); return { who: [{ ...l, body }, o], show: ["robe"], under: ["hand"], cast: ["head"] }; })]])),
  hands: [FIGURE, 78, range(24).map((n) => ({ who: [look({ skin: Math.floor(n / 4), body: n % 4 }), {}], show: ["hand"], under: ["robe"] }))],
  scarves: [FIGURE, 78, range(8).map((n) => ({ who: [look({ body: n % 4 }), { scarf: SCARVES[n >> 2] }], over: ["top"], under: ["head", "robe"] }))],
  cloth: [SWATCH, 82, range(6).map((i) => ({ swatch: "cloth", i }))],
  lock: [SWATCH, 82, range(8).map((i) => ({ swatch: "lock", i }))],
  pigment: [SWATCH, 82, range(6).map((i) => ({ swatch: "pigment", i }))],
};

if (typeof document === "undefined") await bake(); else window.__studio = studio();

async function bake() {
  const [{ createRequire }, fs, os, path, http, { fileURLToPath }] = await Promise.all(["node:module", "node:fs", "node:os", "node:path", "node:http", "node:url"].map((m) => import(/* @vite-ignore */ m)));
  const self = fileURLToPath(import.meta.url), repo = path.resolve(path.dirname(self), ".."), need = createRequire(repo + "/package.json"), sharp = need("sharp");
  const { chromium } = createRequire(process.env.PLAYWRIGHT ?? repo + "/package.json")("playwright-core");
  const args = process.argv.slice(2), draft = args.includes("--draft"), asked = args.filter((a) => !a.startsWith("--")), out = repo + "/public/figures/"; fs.mkdirSync(out, { recursive: true });
  const todo = Object.keys(STRIPS).filter((n) => !asked.length || asked.some((a) => n === a || (a.endsWith("-") && n.startsWith(a))));
  const built = await need("esbuild").build({ entryPoints: [self], bundle: true, write: false, format: "esm", platform: "browser", alias: { "@": repo }, define: { "process.env.NODE_ENV": '"production"' }, logLevel: "error" });
  const server = http.createServer((q, s) => { const js = q.url === "/a.js"; s.setHeader("content-type", js ? "text/javascript" : "text/html"); s.end(js ? Buffer.from(built.outputFiles[0].contents) : '<body><script type="module" src="/a.js"></script>'); }).listen(0);
  try { while (todo.length) await session(); } finally { server.close(); }

  /** Half a minute at a time, giving the machine back in between. */
  async function session() {
    const lock = path.join(os.tmpdir(), "galleon-browser.lock"); let browser;
    for (;;) { try { fs.mkdirSync(lock); break; } catch { try { if (Date.now() - fs.statSync(lock).mtimeMs > 90000) fs.rmdirSync(lock); } catch {} await new Promise((r) => setTimeout(r, 400)); } }
    try {
      browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
      const page = await browser.newPage(); page.on("console", (m) => { if (["error", "warning", "info"].includes(m.type())) console.log(m.text().slice(0, 900)); }); page.on("pageerror", (e) => console.log(String(e)));
      await page.goto(`http://localhost:${server.address().port}/`); await page.waitForFunction("window.__studio");
      for (const start = Date.now(); todo.length && Date.now() - start < 28000; ) {
        const id = todo[0], [[w, h], quality, cells] = STRIPS[id], t = Date.now(), parts = [];
        for (let i = 0; i < cells.length; i++) parts.push({ left: i * w, top: 0, raw: { width: w, height: h, channels: 4 }, input: Buffer.from(await page.evaluate(async ([id, i, rays]) => (await window.__studio).cell(id, i, rays), [id, i, draft ? 8 : 24]), "base64") });
        const b = await sharp({ create: { width: w * cells.length, height: h, channels: 4, background: "#0000" } }).composite(parts.map(({ raw, ...p }) => ({ ...p, raw }))).webp({ quality, alphaQuality: 85, effort: 6, smartSubsample: true }).toBuffer();
        fs.writeFileSync(`${out}${id}.webp`, b); todo.shift(); console.log(id, `${(b.length / 1024).toFixed(1)}KB`, `${Date.now() - t}ms`);
      }
    } finally { await browser?.close(); try { fs.rmdirSync(lock); } catch {} }
  }
}

async function studio() {
  const T = await import("three"), { forge, wet, lamps, trimLamps } = await import("@/three/surface"), { makeAvatar } = await import("@/three/avatar"), { Batch, grid, lock } = await import("@/three/avatar/sculpt"), { HEAD: SKULL } = await import("@/three/avatar/face");
  const { B, BODY, EYE_YAW, FACE, headY } = await import("@/three/avatar/rig"), { BODYWORK } = await import("@/three/avatar/cloth"), { dye } = await import("@/three/avatar/dye"), { BODIES, FACES, HAIR_COLORS, ROBE_COLORS, SKINS } = await import("@/lib/look");
  const V3 = (...a) => new T.Vector3(...a), SS = 2, HANDS = new Set(["handL", "curlL", "tipL", "handR", "curlR", "tipR"].map((n) => B[n]));

  // A wizard is baked into one mesh. Note which part of the body every vertex was added for, so parts can be hidden.
  const add = Batch.prototype.add, build = Batch.prototype.build; let phase = "robe";
  Batch.prototype.add = function (g, paint, bind, o = {}) {
    const from = this.pos.length / 3; add.call(this, g, paint, bind, o);
    if (phase === "robe" && bind === B.head) phase = "head"; // Beards are combed nine strands to the clump, and belong to the face.
    else if (phase === "head" && o.at === SKULL.at && o.mat === "fur" && o.strands !== 9) phase = "hair";
    else if (phase === "hair" && !(bind === B.head || (o.at === SKULL.at && o.mat === "fur"))) phase = "top";
    (this.tags ??= []).push([from, this.pos.length / 3, phase === "robe" && HANDS.has(this.si[from * 4]) ? "hand" : phase]);
  };
  Batch.prototype.build = function () { const g = build.call(this); if (g) g.userData.tags = this.tags; return g; };

  const gl = new T.WebGLRenderer({ antialias: false }); gl.setPixelRatio(1); gl.setSize(8, 8); gl.toneMapping = T.NoToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.shadowMap.autoUpdate = false;
  await forge(gl, 2); wet.value = 0; lamps.length = 0; trimLamps(0, 0, 1);

  // The room of bake-items.mjs, with whiter paper on the lantern: here the colours themselves are being chosen.
  const LANTERN = V3(-0.62, 0.62, 0.5).normalize(), DUSK = V3(0.8, 0.32, -0.55).normalize(), BACK = V3(-0.75, 0.25, -0.65).normalize(), TABLE = V3(0.15, -1, 0.35).normalize();
  const sky = (d, c) => { const k = (a, p) => Math.exp(-(1 - d.dot(a)) * p), l = k(LANTERN, 9), u = k(DUSK, 9), b = k(BACK, 14), t = k(TABLE, 3); return c.setRGB(0.1 + 2.1 * l + 0.5 * u + 0.5 * b + 0.2 * t, 0.095 + 1.75 * l + 0.85 * u + 0.6 * b + 0.12 * t, 0.1 + 1.3 * l + 1.45 * u + 0.75 * b + 0.06 * t); };
  const vec = (v) => `vec3(${v.toArray().map((x) => x.toFixed(4))})`;
  const room = new T.Scene(); room.add(new T.Mesh(new T.SphereGeometry(10, 64, 40), new T.ShaderMaterial({ side: T.BackSide, vertexShader: "varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec3 d; float k(vec3 a, float p){ return exp(-(1. - dot(normalize(d), a)) * p); } float box(vec3 a, float w){ return smoothstep(w, w + .03, dot(normalize(d), a)); }
void main(){ vec3 c = vec3(.05, .048, .055) + vec3(7.6, 6.3, 4.7) * box(${vec(LANTERN)}, .93) + vec3(1., .82, .6) * k(${vec(LANTERN)}, 8.) + vec3(2.4, 4., 6.6) * box(${vec(DUSK)}, .95) + vec3(1.6, 2., 2.6) * box(${vec(BACK)}, .965) + vec3(.20, .11, .05) * k(${vec(TABLE)}, 3.); gl_FragColor = vec4(c, 1.); }` })));
  const scene = new T.Scene(); scene.environment = new T.PMREMGenerator(gl).fromScene(room, 0).texture; scene.environmentIntensity = 0.55;
  const lamp = (size, soft) => { const l = new T.DirectionalLight("#fff", 1); l.castShadow = true; l.shadow.mapSize.set(size, size); l.shadow.radius = soft; scene.add(l, l.target); return l; };
  const key = lamp(1536, 1), rim = lamp(1024, 1), fill = lamp(768, 2), cam = new T.PerspectiveCamera(16, 1, 0.1, 60), warm = new T.Color("#ffe2c4"), cool = new T.Color("#8fb6e6"), black = new T.Color(0, 0, 0), white = new T.Color(1, 1, 1), c0 = new T.Color(), v0 = V3();

  const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), flat = new T.Scene(), eye = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; flat.add(quad);
  const pass = (body, uniforms, more = {}) => new T.ShaderMaterial({ vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: `varying vec2 vUv; ${body}`, uniforms, depthTest: false, depthWrite: false, blending: T.NoBlending, toneMapped: false, ...more });
  const draw = (m, to) => { quad.material = m; gl.autoClear = false; gl.setRenderTarget(to); gl.render(flat, eye); gl.autoClear = true; };
  gl.getContext().getExtension("EXT_float_blend"); gl.getContext().getExtension("OES_texture_float_linear");
  const sum = pass("uniform sampler2D a; uniform float k; void main(){ gl_FragColor = vec4(texture2D(a, vUv).rgb * k, 1.); }", { a: { value: null }, k: { value: 1 } }, { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor });
  const print = pass(`uniform sampler2D a, b; uniform vec2 px; uniform float ex;
vec3 film(vec3 c){ c *= ex; float lo = min(c.r, c.b); c.g += max(0., lo + (max(c.r, c.b) - lo) * .2 - c.g) * .85; c = c * .82; c = clamp((c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14), 0., 1.);
  float l = dot(c, vec3(.2126, .7152, .0722)), live = smoothstep(.05, .3, c.g - max(c.r, c.b)); c = mix(vec3(l), c, .92 + live * .24); c += mix(vec3(-.004, .001, .005), vec3(.018, .006, -.014), smoothstep(.06, .55, l)) * (1. - live) * smoothstep(0., .02, l); c = max(mix(c, c * c * (3. - 2. * c), .3), 0.);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
void main(){ vec4 s = vec4(0.); for (int y = 0; y < ${SS}; y++) for (int x = 0; x < ${SS}; x++){ vec2 u = vUv + (vec2(x, y) - ${((SS - 1) / 2).toFixed(1)}) * px; vec3 on = max(texture2D(a, u).rgb, 0.), w = texture2D(b, u).rgb - on; float hold = clamp(1. - (w.r + w.g + w.b) / 3., 0., 1.); if (hold < .004) hold = 0.;
    // The film is for whole colours: undo the cover, develop, lay it back.
    vec3 c = hold > 0. ? film(on / hold) * hold : film(on); s += vec4(c, max(hold, max(c.r, max(c.g, c.b)))); }
  gl_FragColor = s / ${(SS * SS).toFixed(1)}; }`, { a: { value: null }, b: { value: null }, px: { value: new T.Vector2() }, ex: { value: 1 } });
  const halton = (i, b) => { let f = 1, r = 0; for (; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r; };

  /** One exposure of whatever is in the scene: cover and colour, multiplied, top row first. */
  async function expose(w, h, mid, tall, R, yaw, rays) {
    const target = (o = {}) => new T.WebGLRenderTarget(w * SS, h * SS, { type: T.FloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false, ...o }), one = target({ depthBuffer: true, type: T.HalfFloatType }), on = target(), off = target(), last = new T.WebGLRenderTarget(w, h, { type: T.FloatType, depthBuffer: false });
    const dist = tall / 2 / Math.tan(T.MathUtils.degToRad(8)); cam.position.set(Math.sin(yaw) * dist, 0.05 * dist, Math.cos(yaw) * dist).add(mid); cam.near = Math.max(0.1, dist - 2); cam.far = dist + 2; cam.aspect = w / h; cam.lookAt(mid); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    for (const l of [key, rim, fill]) { Object.assign(l.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 0.1, far: R * 6 }); l.shadow.camera.updateProjectionMatrix(); l.shadow.bias = -0.0004; l.shadow.normalBias = R * 0.004; l.target.position.copy(mid); l.target.updateMatrixWorld(); }
    const turn = new T.Quaternion().setFromAxisAngle(V3(0, 1, 0), yaw), set = (l, d, i, c) => { l.position.copy(mid).addScaledVector(v0.copy(d).applyQuaternion(turn), R * 3); l.updateMatrixWorld(); l.color.copy(c); l.intensity = i; }; scene.environmentRotation.set(0, yaw, 0);
    gl.setClearColor(0, 0); for (const r of [on, off]) { gl.setRenderTarget(r); gl.clear(); }
    const spin = V3(), side = V3(); sum.uniforms.k.value = 1 / rays; sum.uniforms.a.value = one.texture;
    for (let i = 0; i < rays; i++) {
      const jog = (d, r, a, b) => { const t = Math.sqrt(halton(i + 1, a)) * r, p = halton(i + 1, b) * 6.2832; side.crossVectors(d, V3(0, 1, 0)).normalize(); return spin.crossVectors(side, d).multiplyScalar(Math.sin(p) * t).addScaledVector(side, Math.cos(p) * t).add(d).normalize(); };
      set(key, jog(LANTERN, 0.26, 2, 3), 4.6, warm); set(rim, jog(DUSK, 0.22, 3, 2), 3.2, cool);
      const y = halton(i + 1, 5) * 1.5 - 0.5, a = halton(i + 1, 7) * 6.2832, r = Math.sqrt(Math.max(0, 1 - y * y)), d = V3(Math.cos(a) * r, y, Math.sin(a) * r); set(fill, d, 3.4, sky(d, c0));
      gl.shadowMap.needsUpdate = true; cam.setViewOffset(w * SS, h * SS, halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5, w * SS, h * SS);
      for (const [bg, to] of [[black, on], [white, off]]) { scene.background = bg; gl.setRenderTarget(one); gl.render(scene, cam); draw(sum, to); }
    }
    cam.clearViewOffset(); print.uniforms.a.value = on.texture; print.uniforms.b.value = off.texture; print.uniforms.px.value.set(0.5 / w, 0.5 / h); print.uniforms.ex.value = 1.2; draw(print, last);
    const px = new Float32Array(w * h * 4), up = new Float32Array(w * h * 4); gl.readRenderTargetPixels(last, 0, 0, w, h, px); for (let y = 0; y < h; y++) up.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    for (const r of [one, on, off, last]) r.dispose(); return up;
  }

  const hide = new T.MeshBasicMaterial({ colorWrite: false }), ghost = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  /** Stands the wizard still and calm, and cuts it into parts. */
  function person([look, outfit]) {
    phase = "robe"; const who = makeAvatar(look, outfit, 2), o = who.object, bone = (n) => o.getObjectByName(n), body = BODY[BODIES[look.body]], face = FACE[FACES[look.face]];
    // Between two blinks.
    let lid = 9, calm = 0; for (let t = 1; t < 5; t += 0.1) { who.update(0, t); if (bone("lidL").rotation.x < lid) { lid = bone("lidL").rotation.x; calm = t; } } who.update(0, calm);
    for (const n of ["hips", "head", "hair", "hatMid", "hatTip"]) bone(n).rotation.set(0, 0, 0); bone("hips").position.x = 0; bone("chest").scale.set(1, 1, 1);
    for (const [n, e] of [["irisL", 1], ["irisR", -1]]) bone(n).rotation.set(-face.gaze[1], face.gaze[0] * 0.6 + 0.16 - e * EYE_YAW * 0.92, 0);
    bone("head").position.y -= 0.004 * Math.sin((calm) * 1.9); scene.add(o);
    const meshes = []; o.traverse((m) => { if (m.isSkinnedMesh) meshes.push(m); });
    const parts = {}, all = [...meshes]; for (const m of all) {
      const tags = m.geometry.userData.tags, ix = m.geometry.index.array, lists = {}, of = new Array(m.geometry.attributes.position.count); for (const [a, b, t] of tags) of.fill(t, a, b);
      for (let i = 0; i < ix.length; i += 3) (lists[of[ix[i]]] ??= []).push(ix[i], ix[i + 1], ix[i + 2]);
      for (const [t, list] of Object.entries(lists)) { const g = m.geometry.clone(); g.setIndex(list); const p = new T.SkinnedMesh(g, m.material); p.userData.paint = m.material; p.castShadow = p.receiveShadow = true; p.frustumCulled = false; p.bind(m.skeleton, new T.Matrix4()); m.parent.add(p); (parts[t] ??= []).push(p); }
      m.visible = false;
    }
    o.updateMatrixWorld(true);
    const extras = []; o.traverse((m) => { if (m.isMesh && !m.isSkinnedMesh) extras.push(m); });
    return { parts, scale: body.scale, hy: headY(body) * body.scale, head: body.head.h * body.scale,
      pose(show, under = [], cast = [], glow = false) { for (const [t, list] of Object.entries(parts)) for (const p of list) { const s = show.includes(t), u = under.includes(t), c = cast.includes(t); p.visible = s || u || c; p.material = s ? p.userData.paint : u ? hide : ghost; p.renderOrder = s ? 0 : -9; } for (const m of extras) m.visible = glow; },
      done() { o.removeFromParent(); for (const list of Object.values(parts)) for (const p of list) p.geometry.dispose(); who.dispose(); } };
  }

  /** Swatches are cut small, so that weave and strands show. */
  const SMALL = 0.22, wild = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
  /** What the tailor lays out: a pinked square of dyed wool, a tied lock of hair, a smear of ground pigment. */
  function swatch(kind, n) {
    const b = new Batch([new T.Matrix4()]);
    if (kind === "cloth") {
      const c = dye(ROBE_COLORS[n], "wool"), pale = c.clone().lerp(new T.Color("#b3a68d"), 0.16), teeth = 11, fold = (x, y) => { const a = Math.atan2(1.5 - y, x + 1.6), r = Math.hypot(1.5 - y, x + 1.6); return 0.03 * r * (Math.abs(Math.sin(a * 6.5 + n * 0.35 + 0.25 * Math.sin(r * 2))) ** 0.7 * 2 - 1) + 0.02 * Math.sin(x * 3 - y * 2); };
      b.add(grid(110, 110, (u, v, o) => { const x = u * 2 - 1, y = 1 - v * 2, zig = (t) => 0.055 * (1 - Math.abs(((t * teeth) % 1) * 2 - 1)), ex = 1 - zig(v), ey = 1 - zig(u); o.set(x * (Math.abs(x) > 0.9 ? ex : 1) * 0.86 + 0.02 * Math.sin(y * 3 + n), y * (Math.abs(y) > 0.9 ? ey : 1) * 0.86 + 0.02 * Math.sin(x * 3 + n), fold(x, y)); }), (o, p) => o.copy(c).multiplyScalar(1.5).lerp(pale, Math.max(0, 6 * p.z)), 0, { mat: "cloth" });
    } else if (kind === "lock") {
      const base = dye(HAIR_COLORS[n], "hair"), deep = base.clone().lerp(new T.Color("#0e0a08"), 0.55), light = base.clone().lerp(new T.Color("#b9a684"), 0.25);
      for (let i = 0; i < 46; i++) { const a = wild(i), q = wild(i + 60), z = 0.12 * wild(i + 120), tone = wild(i + 9) * 0.2, end = -0.82 + 0.16 * Math.abs(q);
        b.add(lock([[-0.32 + a * 0.13, 0.86 - 0.05 * Math.abs(a), z * 0.6], [-0.26 + a * 0.06, 0.56, z * 0.4], [-0.2 + a * 0.36, 0.2, z + 0.05], [0.02 + a * 0.42, -0.24, z + 0.1 * q], [0.26 + a * 0.32 + 0.05 * q, end, z]], (t) => 0.075 * (0.35 + 0.9 * Math.sin(Math.PI * Math.min(1, t + 0.12))) * (1 - 0.85 * t ** 3), { sides: 8, steps: 22, flat: 0.55 }), (o, _p, _u, v) => o.copy(deep).lerp(base, Math.min(1, 0.35 + v + tone)).lerp(light, Math.max(0, v * 0.5 + tone)), 0, { mat: "fur", strands: 10 }); }
      for (let i = 0; i < 4; i++) b.add(lock(Array.from({ length: 9 }, (_, j) => { const g = (j / 8) * 6.2832; return [-0.262 + Math.sin(g) * 0.115, 0.6 - i * 0.034 + 0.012 * Math.cos(g), Math.cos(g) * 0.1]; }), () => 0.018, { sides: 7, steps: 26 }), "#8a7f68", 0, { mat: "cloth" });
    } else {
      // Ground colour laid on with a palette knife: a thick lip where it stopped, thin where it began.
      const c = dye(SKINS[n], "skin").multiplyScalar(0.72), dark = c.clone().multiplyScalar(0.7), bristle = (y) => 0.005 * Math.sin(y * 19 + n) + 0.003 * Math.sin(y * 47 + n * 2) + 0.0025 * Math.sin(y * 83);
      b.add(grid(150, 90, (u, v, o) => { const x = u * 2 - 1, y = 1 - v * 2, edge = Math.sqrt(Math.max(0, 1 - Math.abs(y) ** 5)), w = 0.62 + 0.035 * Math.sin(x * 4 + n), left = -0.84 + 0.05 * Math.sin(y * 9 + n) + 0.03 * Math.sin(y * 27 + n * 2) + 0.08 * y * y, right = 0.86 - 0.14 * y * y + 0.02 * Math.sin(y * 11 + n), X = left + (right - left) * u, lip = 0.1 * Math.exp(-(((u - 0.93) / 0.055) ** 2));
        o.set(X, y * w + 0.1 * x, (0.05 + 0.05 * u + lip + bristle(y) + 0.045 * Math.exp(-(((Math.abs(y) - 0.86) / 0.07) ** 2))) * edge * Math.min(1, (1 - u) * 30) * Math.min(1, u * 12)); }), (o, p) => o.copy(dark).lerp(c, Math.min(1, 0.35 + p.z * 9)), 0, { mat: "plain" });
    }
    const m = new T.Mesh(b.build(), BODYWORK().clone()); m.material.onBeforeCompile = BODYWORK().onBeforeCompile; m.material.customProgramCacheKey = () => "swatch"; m.material.side = m.material.shadowSide = T.DoubleSide; m.castShadow = m.receiveShadow = true; m.scale.setScalar(SMALL); return m;
  }

  async function cell(id, i, rays) {
    const [[w, h], , cells] = STRIPS[id], c = cells[i]; let px;
    if (c.swatch) { const m = swatch(c.swatch, i); scene.add(m); px = await expose(w, h, V3(0, 0, 0), 2 * SMALL, 1.5 * SMALL, 0, rays); m.removeFromParent(); m.geometry.dispose(); }
    else {
      const it = person(c.who), figure = w === FIGURE[0], BUST = 0.64;
      // Heads: the cell is 0.64 m tall about the eyes. Hats keep the same scale and add height above. Figures: 2 m from the ground.
      const tall = figure ? 2 : BUST * h / HEAD[1], mid = figure ? V3(0, 0.95, 0) : V3(0, it.hy + 0.018 + (tall - BUST) / 2, 0), take = () => expose(w, h, mid, tall, figure ? 1.15 : 0.62, 0.26, rays);
      if (id === "figure-0") console.info(`build ${i}: head centre ${it.hy.toFixed(3)} m, head ${(it.head / (BODY.round.head.h * BODY.round.scale)).toFixed(3)} of a round one`);
      if (c.show) { it.pose(c.show, c.under, c.cast); px = await take(); }
      else {
        it.pose(c.over, c.under, [], c.glow); px = await take();
        // The same with and without it: whatever got darker and is not covered is its shade. A brim's is lifted, or small faces are lost under it.
        it.pose([...c.over, ...c.under, "hand"], [], [], c.glow); const full = await take(); it.pose([...c.under, "hand"]); const bare = await take();
        for (let j = 0; j < px.length; j += 4) { const a = px[j + 3], y = (p) => p[j] * 0.3 + p[j + 1] * 0.6 + p[j + 2] * 0.1, was = y(bare) * (1 - a); if (was < 0.012 || a > 0.98) continue; const s = Math.min(id === "hat" ? 0.42 : 0.75, Math.max(0, 1 - Math.max(0, y(full) - y(px)) / was)); px[j + 3] = 1 - (1 - a) * (1 - (s < 0.03 ? 0 : s)); }
      }
      it.done();
      // Shoulders go off into the dark.
      if (!figure) { const foot = HEAD[1]; for (let y = 0; y < h; y++) { const t = Math.min(1, Math.max(0, (h - 1 - y) / (foot * 0.2))), k = t * t * (3 - 2 * t); if (k < 1) for (let j = y * w * 4; j < (y + 1) * w * 4; j++) px[j] *= k; } }
    }
    const bytes = new Uint8Array(px.length); for (let j = 0; j < px.length; j += 4) { const a = Math.min(1, px[j + 3]); if (a < 0.006) continue; for (let k = 0; k < 3; k++) bytes[j + k] = Math.min(255, Math.max(0, Math.round((px[j + k] / a) * 255 + Math.random() - 0.5))); bytes[j + 3] = Math.round(a * 255); }
    let s = ""; for (let j = 0; j < bytes.length; j += 32768) s += String.fromCharCode(...bytes.subarray(j, j + 32768)); return btoa(s);
  }
  return { cell };
}
