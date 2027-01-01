/**
 * Photographs everything the share card at /wizard/<wallet>/card is laid together from: the lane at night, and the wizard in layers, standing under its lantern.
 *   PLAYWRIGHT=<package.json that can find playwright-core> node scripts/bake-card.mjs [name or start of one...] [--draft]
 * Writes assets/card/lane.webp and assets/card/layers.bin with its list, layers.json. The server reads these; the browser never does.
 * The layers are those of bake-wizards.mjs, larger, lit by the street and cut from one fixed camera, so every piece knows its place from the middle of the head.
 *   body/R.B.P    robe R (six starters, three on sale) on build B in pose P: 1 holds a wand, 2 holds up a pet, 3 does both
 *   hand/S.B.P    skin S                 sash/G.B.P   guild colours      scarf/N.B.P
 *   face/S.C.F    skin, hair colour, face     hair/C.H     and tuck/C.H under a hat      hat/N
 *   wand/N.B      in the hand of build B      pet/N        on the hand, on a stone post, or in the air
 */
/** Pixels to the metre on the card. */
const M = 520, FULL = 1248, DROP = 0.3;
const range = (n) => Array.from({ length: n }, (_, i) => i), cross = (...n) => n.reduce((all, k) => all.flatMap((a) => range(k).map((i) => [...a, i])), [[]]);
const ROBES = ["robe-plum", "robe-tidesilk", "robe-aurum"], HATS = ["hat-crumple", "hat-lantern", "hat-comet"], SCARVES = ["scarf-candy", "scarf-aurora"], GUILDS = ["guild-cinderfox", "guild-mossbear", "guild-moonhare", "guild-stormwhale"];
const WANDS = ["wand-bramble", "wand-toffee", "wand-tidebell", "wand-stormfork", "wand-emberheart", "wand-firstlight"], PETS = ["pet-owl", "pet-cat", "pet-toad", "pet-clinkling", "pet-dragon", "pet-moonmoth"];
const look = (o = {}) => ({ body: 0, skin: 1, hair: 1, hairColor: 1, face: 0, robe: 5, ...o }), robed = (i) => (i < 6 ? [{ robe: i }, {}] : [{}, { robe: ROBES[i - 6] }]), pose = (p) => ({ ...(p & 1 ? { wand: WANDS[1] } : {}), ...(p & 2 ? { pet: PETS[0] } : {}) });
/** Windows on the picture in pixels from the middle of the head: left, top, width, height. */
const BODY_BOX = [-440, -190, 880, 720], HEAD_BOX = [-190, -190, 380, 420], HAT_BOX = [-270, -330, 540, 520], WAND_BOX = [-560, -460, 620, 800];
/** `over` is a layer that also carries its own shade; `under` hides what is behind it; `cast` only throws a shadow. */
const CELLS = {
  ...Object.fromEntries(cross(9, 4, 4).map(([r, body, p]) => { const [l, o] = robed(r); return [`body/${r}.${body}.${p}`, { box: BODY_BOX, who: [look({ ...l, body }), { ...o, ...pose(p) }], show: ["robe"], under: ["hand"], cast: ["head", "hair"] }]; })),
  ...Object.fromEntries(cross(6, 4, 4).map(([skin, body, p]) => [`hand/${skin}.${body}.${p}`, { box: BODY_BOX, who: [look({ skin, body }), pose(p)], show: ["hand"], under: ["robe"] }])),
  ...Object.fromEntries(cross(4, 4, 4).map(([g, body, p]) => [`sash/${g}.${body}.${p}`, { box: BODY_BOX, who: [look({ body }), { guild: GUILDS[g], ...pose(p) }], over: ["sash"], under: ["robe", "hand"] }])),
  ...Object.fromEntries(cross(2, 4, 4).map(([n, body, p]) => [`scarf/${n}.${body}.${p}`, { box: BODY_BOX, who: [look({ body }), { scarf: SCARVES[n], ...pose(p) }], over: ["top"], under: ["head", "robe", "hand"] }])),
  ...Object.fromEntries(cross(6, 8, 6).map(([skin, hairColor, face]) => [`face/${skin}.${hairColor}.${face}`, { box: HEAD_BOX, who: [look({ skin, hairColor, face }), {}], show: ["head"], under: ["robe"], cast: ["hair"] }])),
  ...Object.fromEntries(cross(8, 7).map(([hairColor, hair]) => [`hair/${hairColor}.${hair}`, { box: HEAD_BOX, who: [look({ hairColor, hair }), {}], over: ["hair"], under: ["head", "robe"] }])),
  ...Object.fromEntries(cross(8, 7).map(([hairColor, hair]) => [`tuck/${hairColor}.${hair}`, { box: HEAD_BOX, who: [look({ hairColor, hair }), { hat: HATS[0] }], over: ["hair"], under: ["head", "robe"] }])),
  ...Object.fromEntries(HATS.map((hat, n) => [`hat/${n}`, { box: HAT_BOX, who: [look(), { hat }], over: ["top"], under: ["head", "robe"], extra: "hat" }])),
  ...Object.fromEntries(cross(6, 4).map(([n, body]) => [`wand/${n}.${body}`, { box: WAND_BOX, who: [look({ body }), { wand: WANDS[n] }], show: [], under: ["robe", "hand"], extra: "wand" }])),
  ...Object.fromEntries(PETS.map((pet, n) => [`pet/${n}`, { pet }])),
};

if (typeof document === "undefined") await bake(); else window.__studio = studio();

async function bake() {
  const [{ createRequire }, fs, os, path, http, { fileURLToPath }] = await Promise.all(["node:module", "node:fs", "node:os", "node:path", "node:http", "node:url"].map((m) => import(/* @vite-ignore */ m)));
  const self = fileURLToPath(import.meta.url), repo = path.resolve(path.dirname(self), ".."), need = createRequire(repo + "/package.json"), sharp = need("sharp"), dir = process.env.OUT ?? repo + "/assets/card/";
  const { chromium } = createRequire(process.env.PLAYWRIGHT ?? repo + "/package.json")("playwright-core");
  const args = process.argv.slice(2), draft = args.includes("--draft"), asked = args.filter((a) => !a.startsWith("--")); fs.mkdirSync(dir, { recursive: true });
  const todo = ["lane", ...Object.keys(CELLS)].filter((n) => !asked.length || asked.some((a) => n === a || (/[/.]$/.test(a) && n.startsWith(a))));
  // What was baked before is kept unless it is asked for again.
  const have = new Map(), lists = { crowns: {}, perch: {} };
  try { const j = JSON.parse(fs.readFileSync(dir + "layers.json")), b = fs.readFileSync(dir + "layers.bin"); for (const [k, [at, len, ...box]] of Object.entries(j.layers)) have.set(k, [b.subarray(at, at + len), box]); Object.assign(lists.crowns, j.crowns); Object.assign(lists.perch, j.perch); } catch {}
  const save = () => { let at = 0; const layers = {}, all = []; for (const k of Object.keys(CELLS)) { const h = have.get(k); if (!h) continue; layers[k] = [at, h[0].length, ...h[1]]; all.push(h[0]); at += h[0].length; } fs.writeFileSync(dir + "layers.bin", Buffer.concat(all)); fs.writeFileSync(dir + "layers.json", JSON.stringify({ ...lists, layers }).replaceAll('],"', '],\n"')); return at; };
  const built = await need("esbuild").build({ entryPoints: [self], bundle: true, write: false, format: "esm", platform: "browser", alias: { "@": repo }, define: { "process.env.NODE_ENV": '"production"' }, logLevel: "error" });
  const server = http.createServer((q, s) => { const js = q.url === "/a.js"; s.setHeader("content-type", js ? "text/javascript" : "text/html"); s.end(js ? Buffer.from(built.outputFiles[0].contents) : '<body><script type="module" src="/a.js"></script>'); }).listen(0);
  try { while (todo.length) { await session(); console.log(`${have.size} layers, ${(save() / 1e6).toFixed(2)} MB, ${todo.length} to go`); } } finally { server.close(); }

  /** Half a minute at a time, giving the machine back in between. */
  async function session() {
    const lock = path.join(os.tmpdir(), "galleon-browser.lock"); let browser;
    for (;;) { try { fs.mkdirSync(lock); break; } catch { try { if (Date.now() - fs.statSync(lock).mtimeMs > 90000) fs.rmdirSync(lock); } catch {} await new Promise((r) => setTimeout(r, 400)); } }
    try {
      browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
      const page = await browser.newPage(); page.on("console", (m) => { if (["error", "warning", "info"].includes(m.type())) console.log(m.text().slice(0, 900)); }); page.on("pageerror", (e) => console.log(String(e)));
      await page.goto(`http://localhost:${server.address().port}/`); await page.waitForFunction("window.__studio");
      for (const start = Date.now(); todo.length && Date.now() - start < 24000; ) {
        const id = todo[0];
        if (id === "lane") { await sharp(Buffer.from((await page.evaluate(async () => (await window.__studio).lane())).split(",")[1], "base64")).resize(1200, 675).webp({ quality: 92, effort: 6, smartSubsample: true }).toFile(dir + "lane.webp"); todo.shift(); break; }
        const got = await page.evaluate(async ([id, rays]) => (await window.__studio).cell(id, rays), [id, draft ? 6 : 20]), px = Buffer.from(got.px, "base64"), [x, y, w, h] = got.box;
        // Only what is there is kept, with its place.
        let l = w, t = h, r = -1, b = -1; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (px[(j * w + i) * 4 + 3] > 2) { if (i < l) l = i; if (i > r) r = i; if (j < t) t = j; if (j > b) b = j; }
        if (r < 0) { l = t = 0; r = b = 0; }
        const W = r - l + 1, H = b - t + 1, image = await sharp(px, { raw: { width: w, height: h, channels: 4 } }).extract({ left: l, top: t, width: W, height: H }).webp({ quality: 84, alphaQuality: 90, effort: 5, smartSubsample: true }).toBuffer();
        have.set(id, [image, [x + l, y + t, W, H]]); if (got.crown) lists.crowns[id.split(".")[1]] = got.crown; if (got.perch) lists.perch[id.split(".")[1]] = got.perch; todo.shift();
      }
    } finally { await browser?.close(); try { fs.rmdirSync(lock); } catch {} }
  }
}

async function studio() {
  const T = await import("three"), { forge, wet, lamps, trimLamps, bakeLamps } = await import("@/three/surface"), { makeAvatar } = await import("@/three/avatar"), { Batch } = await import("@/three/avatar/sculpt"), { HEAD: SKULL } = await import("@/three/avatar/face");
  const { B, BODY, EYE_YAW, FACE, headY } = await import("@/three/avatar/rig"), { BODIES, FACES } = await import("@/lib/look"), { makePet } = await import("@/three/props");
  const V3 = (...a) => new T.Vector3(...a), SS = 2, YAW = 0.3, HANDS = new Set(["handL", "curlL", "tipL", "handR", "curlR", "tipR"].map((n) => B[n]));

  // A wizard is baked into one mesh. Note which part of the body every vertex was added for, so parts can be hidden.
  const add = Batch.prototype.add, build = Batch.prototype.build; let phase = "robe";
  Batch.prototype.add = function (g, paint, bind, o = {}) {
    const from = this.pos.length / 3; add.call(this, g, paint, bind, o);
    if (phase === "robe" && bind === B.head) phase = "head"; // Beards are combed nine strands to the clump, and belong to the face.
    else if (phase === "head" && o.at === SKULL.at && o.mat === "fur" && o.strands !== 9) phase = "hair";
    else if (phase === "hair" && !(bind === B.head || (o.at === SKULL.at && o.mat === "fur"))) phase = "top";
    (this.tags ??= []).push([from, this.pos.length / 3, phase === "robe" && HANDS.has(this.si[from * 4]) ? "hand" : phase === "robe" && /\bguild\d* \(/.test(new Error().stack) ? "sash" : phase]);
  };
  Batch.prototype.build = function () { const g = build.call(this); if (g) g.userData.tags = this.tags; return g; };

  const gl = new T.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }); gl.setPixelRatio(1); gl.setSize(8, 8); gl.toneMapping = T.NoToneMapping; gl.shadowMap.type = T.PCFShadowMap;

  /** The lane by the Moonthread bend, seen from low down through a long lens that is focused on somebody who is not there yet. */
  async function lane() {
    const { makeFilm } = await import("@/three/film"), { makeSky } = await import("@/three/world/sky"), { makeGround } = await import("@/three/world/ground"), { makeHouses } = await import("@/three/world/houses"), { makeLamps } = await import("@/three/world/lamps"), { makeShop } = await import("@/three/shops"), { makeHall } = await import("@/three/halls"), { PLACES, doorstep, streetAt, beside } = await import("@/three/path"), { time } = await import("@/three/world/kit");
    wet.value = 0.8; lamps.length = 0; const street = new T.Scene(), film = makeFilm(gl, 2); street.environment = await forge(gl, 2); street.environmentIntensity = 0.9;
    const key = new T.DirectionalLight("#9db4d6", 0.75), rim = new T.DirectionalLight("#5f7fae", 0.35), s = 21, t = 6, w = 2400, h = 1350; street.add(new T.HemisphereLight("#6f86ac", "#2a211b", 0.52), key, key.target, rim, rim.target);
    const sky = makeSky(2), ground = makeGround(2), houses = makeHouses(2), all = [sky, ground, houses, makeLamps(2, houses.glows)];
    for (const p of PLACES) { const b = ["wands", "pets", "robes"].includes(p.id) ? makeShop(p.id, 2) : makeHall(p.id, 2), d = doorstep(p); b.object.position.set(d.x, 0, d.z); b.object.rotation.y = d.yaw; all.push(b); }
    for (const a of all) street.add(a.object); bakeLamps(gl); time.value = t;
    const cam = new T.PerspectiveCamera(24, w / h, 0.1, 200), from = beside(s, -2.5), to = beside(s + 20, 4), c = streetAt(s); cam.position.set(from.x, 1, from.z); cam.lookAt(to.x, 2.5, to.z); cam.updateMatrixWorld();
    trimLamps(c.x + c.tx * 6, c.z + c.tz * 6, t); key.target.position.set(c.x, 0.5, c.z); key.position.set(c.x + 7, 13.5, c.z + 9); rim.target.position.copy(key.target.position); rim.position.set(c.x - 7, 9, c.z - 9);
    sky.follow(from.x, from.z); ground.near(from.z); houses.near(s - 2); all[3].near(s - 2); for (const a of all) a.update(0.016, t);
    gl.shadowMap.enabled = false; gl.setSize(w, h, false); film.resize(w, h); film.focus(3.2, 3); film.render(street, cam, t); film.render(street, cam, t); return gl.domElement.toDataURL("image/png");
  }

  let ready = null;
  const open = async () => { gl.shadowMap.enabled = true; gl.shadowMap.autoUpdate = false; await forge(gl, 2); wet.value = 0; lamps.length = 0; trimLamps(0, 0, 1); scene.environment = new T.PMREMGenerator(gl).fromScene(room, 0).texture; };
  // The street lamp stands to the right and a little in front, the moon is behind on the left, and the lamp's wall glows at the wizard's back.
  const LANTERN = V3(0.72, 0.52, 0.55).normalize(), MOON = V3(-0.85, 0.4, -0.5).normalize(), WALL = V3(0.8, 0.2, -0.6).normalize(), LANE = V3(-0.5, 0.1, 0.85).normalize();
  const sky = (d, c) => { const k = (a, p) => Math.exp(-(1 - d.dot(a)) * p), l = k(LANTERN, 7), u = k(MOON, 7), b = k(WALL, 8), n = k(LANE, 3); return c.setRGB(0.07 + 1.9 * l + 0.25 * u + 0.8 * b + 0.16 * n, 0.08 + 1.3 * l + 0.45 * u + 0.45 * b + 0.18 * n, 0.11 + 0.75 * l + 0.9 * u + 0.2 * b + 0.24 * n); };
  const vec = (v) => `vec3(${v.toArray().map((x) => x.toFixed(4))})`;
  const room = new T.Scene(); room.add(new T.Mesh(new T.SphereGeometry(10, 64, 40), new T.ShaderMaterial({ side: T.BackSide, vertexShader: "varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec3 d; float k(vec3 a, float p){ return exp(-(1. - dot(normalize(d), a)) * p); } float box(vec3 a, float w){ return smoothstep(w, w + .03, dot(normalize(d), a)); }
void main(){ vec3 c = vec3(.035, .04, .055) + vec3(9., 5.6, 2.8) * box(${vec(LANTERN)}, .955) + vec3(.9, .5, .24) * k(${vec(LANTERN)}, 7.) + vec3(1.5, 2.6, 4.6) * box(${vec(MOON)}, .95) + vec3(1.1, .6, .28) * k(${vec(WALL)}, 6.) + vec3(.07, .09, .13) * k(${vec(LANE)}, 2.); gl_FragColor = vec4(c, 1.); }` })));
  const scene = new T.Scene(); scene.environmentIntensity = 0.5;
  const lamp = (size, soft) => { const l = new T.DirectionalLight("#fff", 1); l.castShadow = true; l.shadow.mapSize.set(size, size); l.shadow.radius = soft; scene.add(l, l.target); return l; };
  const key = lamp(1536, 1), rim = lamp(1024, 1), fill = lamp(768, 2), cam = new T.PerspectiveCamera(16, 1, 0.1, 60), warm = new T.Color("#ffc78a"), cool = new T.Color("#7ea6e0"), black = new T.Color(0, 0, 0), white = new T.Color(1, 1, 1), c0 = new T.Color(), v0 = V3();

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

  /** One exposure of whatever is in the scene through a window [left, top, width, height] in pixels from `mid`: cover and colour, multiplied, top row first. */
  async function expose([x, y, w, h], mid, yaw, rays, R = 1.3) {
    const target = (o = {}) => new T.WebGLRenderTarget(w * SS, h * SS, { type: T.FloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false, ...o }), one = target({ depthBuffer: true, type: T.HalfFloatType }), on = target(), off = target(), last = new T.WebGLRenderTarget(w, h, { type: T.FloatType, depthBuffer: false });
    const at = aim(mid, yaw);
    for (const l of [key, rim, fill]) { Object.assign(l.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 0.1, far: R * 6 }); l.shadow.camera.updateProjectionMatrix(); l.shadow.bias = -0.0004; l.shadow.normalBias = R * 0.004; l.target.position.copy(at); l.target.updateMatrixWorld(); }
    const turn = new T.Quaternion().setFromAxisAngle(V3(0, 1, 0), yaw), set = (l, d, i, c) => { l.position.copy(at).addScaledVector(v0.copy(d).applyQuaternion(turn), R * 3); l.updateMatrixWorld(); l.color.copy(c); l.intensity = i; }; scene.environmentRotation.set(0, yaw, 0);
    gl.setClearColor(0, 0); for (const r of [on, off]) { gl.setRenderTarget(r); gl.clear(); }
    const spin = V3(), side = V3(); sum.uniforms.k.value = 1 / rays; sum.uniforms.a.value = one.texture;
    for (let i = 0; i < rays; i++) {
      const jog = (d, r, a, b) => { const t = Math.sqrt(halton(i + 1, a)) * r, p = halton(i + 1, b) * 6.2832; side.crossVectors(d, V3(0, 1, 0)).normalize(); return spin.crossVectors(side, d).multiplyScalar(Math.sin(p) * t).addScaledVector(side, Math.cos(p) * t).add(d).normalize(); };
      set(key, jog(LANTERN, 0.2, 2, 3), 5.4, warm); set(rim, jog(MOON, 0.2, 3, 2), 4.6, cool);
      const b = halton(i + 1, 5) * 1.5 - 0.5, a = halton(i + 1, 7) * 6.2832, r = Math.sqrt(Math.max(0, 1 - b * b)), d = V3(Math.cos(a) * r, b, Math.sin(a) * r); set(fill, d, 2.1, sky(d, c0));
      gl.shadowMap.needsUpdate = true; cam.setViewOffset(FULL * SS, FULL * SS, (FULL / 2 + x) * SS + halton(i + 1, 2) - 0.5, (FULL / 2 - DROP * M + y) * SS + halton(i + 1, 3) - 0.5, w * SS, h * SS);
      for (const [bg, to] of [[black, on], [white, off]]) { scene.background = bg; gl.setRenderTarget(one); gl.render(scene, cam); draw(sum, to); }
    }
    cam.clearViewOffset(); print.uniforms.a.value = on.texture; print.uniforms.b.value = off.texture; print.uniforms.px.value.set(0.5 / w, 0.5 / h); print.uniforms.ex.value = 1.1; draw(print, last);
    const px = new Float32Array(w * h * 4), up = new Float32Array(w * h * 4); gl.readRenderTargetPixels(last, 0, 0, w, h, px); for (let y = 0; y < h; y++) up.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    for (const r of [one, on, off, last]) r.dispose(); return up;
  }
  /** The camera never moves between layers; only the window does. Returns where it looks. */
  function aim(mid, yaw) {
    const tall = FULL / M, dist = tall / 2 / Math.tan(T.MathUtils.degToRad(8)), at = mid.clone(); at.y -= DROP; cam.position.set(Math.sin(yaw) * dist, -0.02 * dist, Math.cos(yaw) * dist).add(at); cam.near = dist - 3; cam.far = dist + 3; cam.aspect = 1; cam.lookAt(at); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); return at;
  }
  /** Where a point falls, in pixels from the middle of the head. */
  const spot = (p) => { const q = p.clone().project(cam); return [Math.round(q.x * FULL / 2), Math.round(-q.y * FULL / 2 + DROP * M)]; };

  const hide = new T.MeshBasicMaterial({ colorWrite: false }), ghost = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), back = new T.MeshBasicMaterial({ colorWrite: false });
  // A sash lies over the cape in the picture: the robe only hides what goes round behind.
  back.onBeforeCompile = (m) => { m.vertexShader = m.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\nvec4 deep = projectionMatrix * (mvPosition - vec4(0., 0., .16, 0.)); gl_Position.z = deep.z / deep.w * gl_Position.w;"); };
  /** Stands the wizard still and calm, and cuts it into parts. */
  function person([look, outfit]) {
    phase = "robe"; const who = makeAvatar(look, outfit, 2), o = who.object, bone = (n) => o.getObjectByName(n), body = BODY[BODIES[look.body]], face = FACE[FACES[look.face]];
    // Between two blinks.
    let lid = 9, calm = 0; for (let t = 1; t < 5; t += 0.1) { who.update(0, t); if (bone("lidL").rotation.x < lid) { lid = bone("lidL").rotation.x; calm = t; } } who.update(0, calm);
    for (const n of ["hips", "head", "hair", "hatMid", "hatTip"]) bone(n).rotation.set(0, 0, 0); bone("hips").position.x = 0; bone("chest").scale.set(1, 1, 1);
    for (const [n, e] of [["irisL", 1], ["irisR", -1]]) bone(n).rotation.set(-face.gaze[1], face.gaze[0] * 0.6 + 0.16 - e * EYE_YAW * 0.92, 0);
    bone("head").position.y -= 0.004 * Math.sin(calm * 1.9);
    const wand = outfit.wand ? bone("handR").children.find((c) => c.isGroup && !c.isBone) : null, perch = bone("handL").children.find((c) => c.isGroup && !c.isBone);
    // The wand is held upright beside the face, clear of the words.
    if (wand) { const [a, b, g] = [[-0.15, 0, -0.34], [-2.0, 0, -0.12], 2.5]; bone("armR").rotation.set(...a); bone("foreR").rotation.set(...b); wand.rotation.x = g; }
    // The comet is caught passing behind, high enough to show its whole tail.
    const comet = bone("hat").children.find((c) => c.isGroup && !c.isBone); if (comet) comet.rotation.set(0.62, 4.45, 0);
    // A pet is carried close, where the lantern finds it.
    if (outfit.pet) { bone("armL").rotation.set(-0.35, 0, 0.45); bone("foreL").rotation.set(-1.3, 0, 0.85); }
    scene.add(o);
    const meshes = []; o.traverse((m) => { if (m.isSkinnedMesh && m.geometry.userData.tags) meshes.push(m); });
    const parts = {}; for (const m of meshes) {
      const tags = m.geometry.userData.tags, ix = m.geometry.index.array, lists = {}, of = new Array(m.geometry.attributes.position.count); for (const [a, b, t] of tags) of.fill(t, a, b);
      for (let i = 0; i < ix.length; i += 3) (lists[of[ix[i]]] ??= []).push(ix[i], ix[i + 1], ix[i + 2]);
      for (const [t, list] of Object.entries(lists)) { const g = m.geometry.clone(); g.setIndex(list); const p = new T.SkinnedMesh(g, m.material); p.userData.paint = m.material; p.castShadow = p.receiveShadow = true; p.frustumCulled = false; p.bind(m.skeleton, new T.Matrix4()); m.parent.add(p); (parts[t] ??= []).push(p); }
      m.visible = false;
    }
    o.updateMatrixWorld(true);
    const mine = new Set(Object.values(parts).flat()), extras = []; o.traverse((m) => { if ((m.isMesh || m.isPoints) && !mine.has(m) && !meshes.includes(m)) { let kind = "hat"; for (let p = m; p; p = p.parent) { if (p === wand) kind = "wand"; if (p === perch) kind = "pet"; } extras.push([m, kind, m.visible]); } });
    return { parts, body, hy: headY(body) * body.scale, perch: outfit.pet ? perch.getWorldPosition(V3()) : null,
      pose(show, under = [], cast = [], extra = "") { for (const [t, list] of Object.entries(parts)) for (const p of list) { const s = show.includes(t), u = under.includes(t), c = cast.includes(t); p.visible = s || u || c; p.material = s ? p.userData.paint : u ? (show[0] === "sash" && t === "robe" ? back : hide) : ghost; p.renderOrder = s ? 0 : -9; } for (const [m, kind, was] of extras) m.visible = was && kind === extra; },
      done() { o.removeFromParent(); for (const list of Object.values(parts)) for (const p of list) p.geometry.dispose(); who.dispose(); } };
  }
  const PET = {
    "pet-owl": { yaw: 0.25, t: 1 }, "pet-clinkling": { yaw: 0.25, t: 1 }, "pet-cat": { yaw: -0.1, t: 1, post: 1.15 }, "pet-toad": { yaw: 0.05, t: 1, post: 1.5 }, "pet-dragon": { yaw: -0.2, t: 3.48, post: 1.4 }, "pet-moonmoth": { yaw: 0.2, t: 0.5 },
  };
  const { toy, mergeToy } = await import("@/three/toy"), { box: slab, M: at } = await import("@/three/world/kit");
  /** An old stone gatepost with a worn cap. Its top is the ground a pet sits on. */
  const post = () => new T.Mesh(mergeToy([{ geo: slab(0.66, 0.1, 0.6, 0.03, 3), color: "#5c564c", mat: "stone", at: at(0, -0.05, 0) }, { geo: slab(0.56, 0.06, 0.5, 0.02, 2), color: "#48433b", mat: "stone", at: at(0, -0.125, 0) }, { geo: slab(0.48, 1, 0.42, 0.02, 2), color: "#4a453d", mat: "stone", at: at(0, -0.64, 0) }]), toy("#ffffff", { vertex: true, wetness: 0.3 }));

  async function cell(id, rays) {
    await (ready ??= open()); const c = CELLS[id]; let px, box = c.box, crown, perch;
    if (c.pet) {
      const o = PET[c.pet], it = makePet(c.pet, 2), stone = o.post ? post() : null; box = [-420, -420, 840, 840]; it.object.rotation.y = o.yaw; if (o.post) it.object.scale.setScalar(o.post); for (let t = 0; t < o.t; t += 0.03) it.update(0.03, t); scene.add(it.object); it.object.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = !m.material.transparent; });
      if (stone) { stone.rotation.y = -0.1; stone.castShadow = stone.receiveShadow = true; scene.add(stone); } scene.updateMatrixWorld(true);
      px = await expose(box, V3(0, 0, 0), YAW, rays, 1); it.object.removeFromParent(); stone?.removeFromParent(); it.dispose();
    } else {
      const it = person(c.who), mid = V3(0, it.hy, 0), take = () => expose(box, mid, YAW, rays);
      if (c.show) {
        it.pose(c.show, c.under, c.cast, c.extra); px = await take(); aim(mid, YAW); if (id.startsWith("body/0")) { crown = [it.body.head.h * it.body.scale / (BODY.round.head.h * BODY.round.scale), Math.round((it.hy * M))]; if (it.perch) perch = spot(it.perch); }
      } else {
        it.pose(c.over, c.under, [], c.extra); px = await take();
        // The same with and without it: whatever got darker and is not covered is its shade. A brim's is lifted, or small faces are lost under it.
        it.pose([...c.over, ...c.under, "hand"], [], [], c.extra); const full = await take(); it.pose([...c.under, "hand"]); const bare = await take();
        for (let j = 0; j < px.length; j += 4) { const a = px[j + 3], y = (p) => p[j] * 0.3 + p[j + 1] * 0.6 + p[j + 2] * 0.1, was = y(bare) * (1 - a); if (was < 0.012 || a > 0.98) continue; const s = Math.min(c.extra ? 0.42 : 0.75, Math.max(0, 1 - Math.max(0, y(full) - y(px)) / was)); px[j + 3] = 1 - (1 - a) * (1 - (s < 0.05 ? 0 : s)); }
      }
      it.done();
    }
    const bytes = new Uint8Array(px.length); for (let j = 0; j < px.length; j += 4) { const a = Math.min(1, px[j + 3]); if (a < 0.006) continue; for (let k = 0; k < 3; k++) bytes[j + k] = Math.min(255, Math.max(0, Math.round((px[j + k] / a) * 255 + Math.random() - 0.5))); bytes[j + 3] = Math.round(a * 255); }
    let s = ""; for (let j = 0; j < bytes.length; j += 32768) s += String.fromCharCode(...bytes.subarray(j, j + 32768)); return { px: btoa(s), box, crown, perch };
  }
  return { cell, lane };
}
