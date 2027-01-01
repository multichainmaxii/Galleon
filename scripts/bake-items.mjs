/**
 * Photographs everything on sale from the game's own models, for the shop windows.
 *   node scripts/bake-items.mjs [id...] [--sheet file.png] [--draft]
 * One file, two halves: node bundles it, serves it to a browser and saves what comes back; in the browser it is the studio.
 * Needs playwright-core: set PLAYWRIGHT to a package.json that can reach it if this repo cannot.
 */
const WAND = [720, 300], SQUARE = [480, 480], THUMB = 160;

/**
 * How each piece sits. r: turn of the piece (x, y, z). roll: a wand turned about its own length. yaw, pitch: where the lens stands. t: the moment caught.
 * ex: exposure. bloom: how strongly its own light spreads, from brightness cut up. env, key, rim, fill: more or less of that light.
 * lamp: another colour for the lantern. room: air round the piece. up: how much higher it hangs in its picture, so that it rests where FOOT in ItemArt.tsx says. pile: length of fur, which must not shade itself. drop: motes left out (three/props/rig.ts).
 */
const POSES = {
  "wand-bramble": { r: [0, 0.35, -1.35], roll: 5.05, t: 1.6, drop: [5] },
  "wand-toffee": { r: [0, 0.4, -1.33], t: 1, drop: [5] },
  "wand-tidebell": { r: [0, -0.3, -1.35], t: 4.9 },
  "wand-stormfork": { r: [0, 0.5, -1.3], t: 3.6, bloom: 0.8, ex: 1.25 },
  "wand-emberheart": { r: [0, 0.4, -1.35], t: 0.9, bloom: 1.2, ex: 1.2, drop: [6] },
  "wand-firstlight": { r: [0, 0.4, -1.35], t: 4.8, bloom: 1.8, cut: 1.6, ex: 1.1 },
  "pet-owl": { yaw: 0.35, pitch: 0.1, t: 1 },
  "pet-cat": { pile: 0.014, yaw: -0.25, pitch: 0.12, t: 1, ex: 1.1 },
  "pet-toad": { yaw: 0.4, pitch: 0.12, t: 1 },
  "pet-clinkling": { pile: 0.012, yaw: 0.4, pitch: 0.12, t: 1, drop: [1] },
  "pet-dragon": { yaw: 0.42, pitch: 0.08, t: 3.48, bloom: 0.8, ex: 1.1, room: 0.08 },
  "pet-moonmoth": { yaw: 0.25, pitch: 0.1, t: 0.5, lamp: "#c9d8ff", key: 0.8, rim: 2, ex: 1.45, halo: 5, bloom: 1.2, cut: 0.8, room: 0.08 },
  "robe-plum": { yaw: -0.35, pitch: 0.05, t: 1, ex: 1.2, lamp: "#ffdcd0" },
  "robe-tidesilk": { yaw: -0.35, pitch: 0.05, t: 1, ex: 1.15 },
  "robe-aurum": { yaw: -0.35, pitch: 0.05, t: 1, bloom: 1, cut: 1.2 },
  "hat-crumple": { up: 0.085, yaw: 0.35, pitch: 0.08, t: 1 },
  "hat-lantern": { up: -0.044, yaw: 0.3, pitch: 0.08, t: 1, bloom: 0.8 },
  "hat-comet": { up: 0.064, yaw: -0.3, pitch: 0.35, t: 1.4, bloom: 1, key: 0.8, room: 0.1 },
  "scarf-candy": { yaw: -0.3, pitch: 0.15, t: 1 },
  "scarf-aurora": { yaw: -0.3, pitch: 0.15, t: 1, ex: 2.4, key: 0.4, rim: 0.5, fill: 0.4, env: 0.4, bloom: 0.7, cut: 0.4 },
  "guild-cinderfox": { r: [-0.1, 0.22, 0.05], fill: 1.4 },
  "guild-mossbear": { r: [-0.05, -0.2, -0.05], fill: 1.4 },
  "guild-moonhare": { r: [-0.1, 0.22, 0.05], fill: 1.4 },
  "guild-stormwhale": { r: [-0.05, -0.25, -0.05], fill: 1.4 },
};

if (typeof document === "undefined") await bake(); else window.__studio = studio();

async function bake() {
  const [{ createRequire }, fs, os, path, http, { fileURLToPath }] = await Promise.all(["node:module", "node:fs", "node:os", "node:path", "node:http", "node:url"].map((m) => import(/* @vite-ignore */ m)));
  const self = fileURLToPath(import.meta.url), repo = path.resolve(path.dirname(self), ".."), need = createRequire(repo + "/package.json"), sharp = need("sharp");
  const { chromium } = createRequire(process.env.PLAYWRIGHT ?? repo + "/package.json")("playwright-core");
  const args = process.argv.slice(2), draft = args.includes("--draft"), at = args.indexOf("--sheet"), sheet = at < 0 ? null : args[at + 1], named = args.filter((a) => a in POSES), ids = named.length ? named : Object.keys(POSES);
  const out = repo + "/public/items/"; fs.mkdirSync(out + "thumb", { recursive: true });
  const built = await need("esbuild").build({ entryPoints: [self], bundle: true, write: false, format: "esm", platform: "browser", alias: { "@": repo }, define: { "process.env.NODE_ENV": '"production"' }, logLevel: "error" });
  const server = http.createServer((q, s) => { const js = q.url === "/a.js"; s.setHeader("content-type", js ? "text/javascript" : "text/html"); s.end(js ? Buffer.from(built.outputFiles[0].contents) : '<body><script type="module" src="/a.js"></script>'); }).listen(0);
  try {
    // A few at a time, giving the machine back in between.
    for (let i = 0; i < ids.length; i += 6) await session(ids.slice(i, i + 6));
  } finally { server.close(); }
  if (sheet) await contact(sheet);

  async function session(some) {
    const own = path.join(os.tmpdir(), "galleon-browser.lock"), lock = process.env.BROWSER_LOCK ?? own; let browser;
    for (;;) { try { fs.mkdirSync(lock); break; } catch { try { if (lock === own && Date.now() - fs.statSync(lock).mtimeMs > 90000) fs.rmdirSync(lock); } catch {} await new Promise((r) => setTimeout(r, 400)); } }
    try {
      browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
      const page = await browser.newPage(); page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") console.log(m.text().slice(0, 900)); }); page.on("pageerror", (e) => console.log(String(e)));
      for (const id of some) {
        // A fresh page each time: pets and wands start their clocks by order of birth, and a pose must not depend on who was shot before.
        await page.goto(`http://localhost:${server.address().port}/`); await page.waitForFunction("window.__studio");
        const t = Date.now(), [w, h] = id.startsWith("wand-") ? WAND : SQUARE, b64 = await page.evaluate(async ([id, w, h, o]) => (await window.__studio).shoot(id, w, h, o), [id, w, h, { ...POSES[id], rays: draft ? 12 : 64 }]);
        const raw = Buffer.from(b64, "base64"), photo = () => sharp(raw, { raw: { width: w, height: h, channels: 4 } });
        const save = async (img, file, most) => { for (let q = 88; ; q -= 5) { const b = await img.clone().webp({ quality: q, alphaQuality: 90, effort: 6, smartSubsample: true }).toBuffer(); if (b.length <= most || q < 45) { fs.writeFileSync(out + file, b); return `${(b.length / 1024).toFixed(1)}KB q${q}`; } } };
        // On a thumbnail a wand lies corner to corner, or it would be a hairline.
        const small = id.startsWith("wand-") ? sharp(await photo().rotate(-32, { background: "#0000" }).png().toBuffer()).trim({ threshold: 6 }) : photo();
        console.log(id, await save(photo(), id + ".webp", 25 * 1024), await save(sharp(await small.png().toBuffer()).resize(THUMB, THUMB, { fit: "contain", background: "#0000", kernel: "lanczos3" }).sharpen({ sigma: 0.5 }), `thumb/${id}.webp`, 7 * 1024), `${Date.now() - t}ms`, "foot", foot(raw, w, h));
      }
    } finally { await browser?.close(); try { fs.rmdirSync(lock); } catch {} } // Time for anybody who waits for the lock to take it.
    await new Promise((r) => setTimeout(r, 4000));
  }
  /** Where the thing ends in its picture, for FOOT in components/ui/ItemArt.tsx: how far down, then from where to where across its lowest part. */
  function foot(raw, w, h) {
    const on = (x, y) => raw[(y * w + x) * 4 + 3] > 140, rows = [...Array(h).keys()].filter((y) => { for (let x = 0; x < w; x++) if (on(x, y)) return true; }), end = rows.at(-1); let l = w, r = 0;
    for (let y = end - Math.round(h * 0.15); y <= end; y++) for (let x = 0; x < w; x++) if (on(x, y)) { l = Math.min(l, x); r = Math.max(r, x); }
    return [end / h, l / w, r / w].map((v) => v.toFixed(3)).join(" ");
  }
  /** All of them at 1:1 on the colour of the vitrine. */
  async function contact(file) {
    const all = Object.keys(POSES), parts = []; let x = 0, y = 0; const W = 2160;
    for (const id of all) { const [w, h] = id.startsWith("wand-") ? WAND : SQUARE; if (x + w > W) { x = 0; y += parts.at(-1).h; } parts.push({ input: out + id + ".webp", left: x, top: y, h }); x += w; if (id === "wand-firstlight" ) { x = 0; y += h; } }
    y += SQUARE[1]; all.forEach((id, i) => parts.push({ input: `${out}thumb/${id}.webp`, left: (i % 13) * 166, top: y + Math.floor(i / 13) * 166 }));
    await sharp({ create: { width: W, height: y + 332, channels: 3, background: "#0e0d0c" } }).composite(parts.map(({ input, left, top }) => ({ input, left, top }))).png().toFile(file);
  }
}

async function studio() {
  const T = await import("three"), { forge, wet, lamps, trimLamps } = await import("@/three/surface"), { makePet, makeWand } = await import("@/three/props"), { wearableProp } = await import("@/three/avatar");
  const { Batch, grid, lock, mat } = await import("@/three/avatar/sculpt"), { badge } = await import("@/three/avatar/guild"), { BODYWORK } = await import("@/three/avatar/cloth"), { dye, STUFF } = await import("@/three/avatar/dye"), { GUILD_COLORS } = await import("@/lib/items");
  const V3 = (...a) => new T.Vector3(...a), SS = 2;
  const gl = new T.WebGLRenderer({ antialias: false }); gl.setPixelRatio(1); gl.setSize(8, 8); gl.toneMapping = T.NoToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.shadowMap.autoUpdate = false;
  await forge(gl, 2); wet.value = 0; lamps.length = 0; trimLamps(0, 0, 1);

  // The room: one big paper lantern above left, a slit of dusk behind on the right, a warm table below, dark elsewhere. GLSL and JS say the same thing.
  const LANTERN = V3(-0.62, 0.62, 0.5).normalize(), DUSK = V3(0.8, 0.32, -0.55).normalize(), BACK = V3(-0.75, 0.25, -0.65).normalize(), TABLE = V3(0.15, -1, 0.35).normalize();
  const sky = (d, c) => { const k = (a, p) => Math.exp(-(1 - d.dot(a)) * p), l = k(LANTERN, 9), u = k(DUSK, 9), b = k(BACK, 14), t = k(TABLE, 3); return c.setRGB(0.1 + 2.6 * l + 0.5 * u + 0.5 * b + 0.2 * t, 0.095 + 1.75 * l + 0.85 * u + 0.6 * b + 0.12 * t, 0.1 + 0.95 * l + 1.45 * u + 0.75 * b + 0.06 * t); };
  const vec = (v) => `vec3(${v.toArray().map((x) => x.toFixed(4))})`;
  const room = new T.Scene(), dome = new T.Mesh(new T.SphereGeometry(10, 64, 40), new T.ShaderMaterial({ side: T.BackSide, vertexShader: "varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec3 d; float k(vec3 a, float p){ return exp(-(1. - dot(normalize(d), a)) * p); } float box(vec3 a, float w){ return smoothstep(w, w + .03, dot(normalize(d), a)); }
void main(){ vec3 c = vec3(.05, .048, .055) + vec3(9., 5.9, 3.1) * box(${vec(LANTERN)}, .93) + vec3(1.2, .75, .4) * k(${vec(LANTERN)}, 8.) + vec3(2.4, 4., 6.6) * box(${vec(DUSK)}, .95) + vec3(1.6, 2., 2.6) * box(${vec(BACK)}, .965) + vec3(.20, .11, .05) * k(${vec(TABLE)}, 3.); gl_FragColor = vec4(c, 1.); }` }));
  room.add(dome); const pm = new T.PMREMGenerator(gl), env = pm.fromScene(room, 0).texture;

  const scene = new T.Scene(); scene.environment = env;
  const lamp = (size, soft) => { const l = new T.DirectionalLight("#fff", 1); l.castShadow = true; l.shadow.mapSize.set(size, size); l.shadow.radius = soft; scene.add(l, l.target); return l; };
  const key = lamp(2048, 1), rim = lamp(1024, 1), fill = lamp(1024, 2);
  const cam = new T.PerspectiveCamera(16, 1, 0.1, 60);

  const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), flat = new T.Scene(), eye = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; flat.add(quad);
  const pass = (body, uniforms, more = {}) => new T.ShaderMaterial({ vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: `varying vec2 vUv; ${body}`, uniforms, depthTest: false, depthWrite: false, blending: T.NoBlending, toneMapped: false, ...more });
  const draw = (m, to, clear = false) => { quad.material = m; gl.autoClear = clear; gl.setRenderTarget(to); gl.render(flat, eye); gl.autoClear = true; };
  const target = (w, h, o = {}) => new T.WebGLRenderTarget(w, h, { type: T.FloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, ...o });
  gl.extensions.get?.("EXT_float_blend"); gl.getContext().getExtension("OES_texture_float_linear");
  const add = pass("uniform sampler2D a; uniform float k; void main(){ gl_FragColor = vec4(texture2D(a, vUv).rgb * k, 1.); }", { a: { value: null }, k: { value: 1 } }, { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor });
  const spread = pass(`uniform sampler2D a; uniform vec2 px; uniform float cut; void main(){ vec3 s = vec3(0.); float w = 0.; for (int i = -24; i <= 24; i++){ float x = float(i) / 24., g = exp(-x * x * 4.5); vec3 c = min(texture2D(a, vUv + px * x).rgb, 12.); float m = max(c.r, max(c.g, c.b)); s += c * (cut > 0. ? smoothstep(cut, cut * 3., m) : 1.) * g; w += g; } gl_FragColor = vec4(s / w, 1.); }`, { a: { value: null }, px: { value: new T.Vector2() }, cut: { value: 0 } });
  // The street's own film stock (three/film.ts), then the picture is lifted off its dark ground so it lies on that ground exactly as it was seen.
  const print = pass(`uniform sampler2D a, b, g0, g1, g2; uniform vec2 px; uniform float ex, bloom;
vec3 film(vec3 c){ c *= ex; float lo = min(c.r, c.b); c.g += max(0., lo + (max(c.r, c.b) - lo) * .2 - c.g) * .85; c = c * .82; c = clamp((c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14), 0., 1.);
  float l = dot(c, vec3(.2126, .7152, .0722)), live = smoothstep(.05, .3, c.g - max(c.r, c.b)); c = mix(vec3(l), c, .92 + live * .24); c += mix(vec3(-.004, .001, .005), vec3(.018, .006, -.014), smoothstep(.06, .55, l)) * (1. - live) * smoothstep(0., .02, l); c = max(mix(c, c * c * (3. - 2. * c), .3), 0.);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
void main(){ vec4 s = vec4(0.); vec2 e = abs(vUv - .5) * 2.; float inside = smoothstep(1., .80, e.x) * smoothstep(1., .72, e.y); vec3 g = (texture2D(g0, vUv).rgb * .30 + texture2D(g1, vUv).rgb * .16 + texture2D(g2, vUv).rgb * .14) * bloom * inside; g.g = max(g.g, g.r * .56); // embers, not rust
  for (int y = 0; y < ${SS}; y++) for (int x = 0; x < ${SS}; x++){ vec2 u = vUv + (vec2(x, y) - ${((SS - 1) / 2).toFixed(1)}) * px; vec3 on = max(texture2D(a, u).rgb, 0.), w = texture2D(b, u).rgb - on; float hold = clamp(1. - (w.r + w.g + w.b) / 3., 0., 1.); if (hold < .004) hold = 0.; float rim = smoothstep(1., .94, max(e.x, e.y)); on *= rim; hold *= rim;
    vec3 c = film(on + g);
    float own = max(c.r, max(c.g, c.b)); s += vec4(c, max(hold, own)); }
  gl_FragColor = s / ${(SS * SS).toFixed(1)}; }`, { a: { value: null }, b: { value: null }, g0: { value: null }, g1: { value: null }, g2: { value: null }, px: { value: new T.Vector2() }, ex: { value: 1 }, bloom: { value: 0 } });

  /** Low-discrepancy points, so soft shadows come out smooth. */
  const halton = (i, b) => { let f = 1, r = 0; for (; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r; };
  const c0 = new T.Color(), v0 = V3(), black = new T.Color(0, 0, 0), white = new T.Color(1, 1, 1);

  /** Takes away the shop's stand: garments hang by themselves. */
  function unstand(o, id) {
    const oak = ["#4a3324", "#2e231c", "#6b5c45"].map((c) => new T.Color(c)), knob = new T.Color(STUFF.brass);
    // The stand pushed the scarf's tails apart; without it both hang in front, out of the loops.
    if (id.startsWith("scarf-")) for (const [name, by] of [["f0", -0.75], ["b0", -2.75]]) { const b = o.getObjectByName(name); b.position.applyAxisAngle(V3(0, 1, 0), by); b.position.y += 0.075; b.rotation.y += by; }
    o.traverse((m) => { if (!m.isSkinnedMesh) return; const g = m.geometry, C = g.attributes.color, ix = g.index.array, keep = []; const P = g.attributes.position, stand = (i) => (Math.hypot(P.getX(i), P.getZ(i) + 0.015) < 0.03 && Math.abs(C.getX(i) - knob.r) < 1e-4) || oak.some((c) => Math.abs(C.getX(i) - c.r) + Math.abs(C.getY(i) - c.g) + Math.abs(C.getZ(i) - c.b) < 1e-4);
      for (let i = 0; i < ix.length; i += 3) if (!(stand(ix[i]) && stand(ix[i + 1]) && stand(ix[i + 2]))) keep.push(ix[i], ix[i + 1], ix[i + 2]); g.setIndex(keep); });
  }
  /** Guild colours off the shoulder: a pleated rosette in both cloths, two cut ribbons, and the struck medal from the sash. */
  function rosette(id) {
    const [one, two] = GUILD_COLORS[id].map((c) => dye(c, "herald").lerp(new T.Color(c), id === "guild-mossbear" ? 0.12 : id === "guild-moonhare" ? 0.5 : 0.28)), b = new Batch([new T.Matrix4()]), group = new T.Group();
    const frill = (r0, r1, n, z, deep, c, edge) => b.add(grid(n * 12, 14, (u, v, o) => { const a = u * Math.PI * 2, f = u * n % 1, r = r0 + (r1 - r0) * v, k = Math.min(1, v * 2.2), wave = f < 0.72 ? f / 0.72 : 1 - (f - 0.72) / 0.28, a2 = a + (wave - f) * (Math.PI * 2 / n) * 0.55 * k; o.set(-Math.sin(a2) * r, Math.cos(a2) * r, z + deep * (wave - 0.5) * k - 0.02 * v * v + 0.004 * Math.sin(a * 5 + v * 3)); }, true), (o, _p, _u, v) => o.copy(v > 0.86 ? edge : c), 0, { mat: "cloth", fx: (o, _p, u, v) => { o.x = u * 6.3 * r1; o.y = (v - 0.82) * (r1 - r0); } });
    frill(0.05, 0.2, 30, 0, 0.015, one, two); frill(0.04, 0.148, 26, 0.022, 0.012, two, one);
    for (const [x, len, tilt, z] of [[-0.05, 0.36, -0.2, -0.03], [0.055, 0.4, 0.17, -0.018]]) b.add(grid(20, 40, (u, v, o) => { const s = u * 2 - 1, cut = 0.05 * (1 - Math.abs(s)), y = -v * (len - cut * v), w = 0.052 * (1 + 0.12 * v); o.set(x + s * w * Math.cos(tilt) - y * tilt * -1, y, z + 0.012 * Math.sin(v * 7 + x * 40 + s * 0.6) * v + 0.006 * s * Math.sin(v * 5)); }), (o, _p, u) => o.copy(Math.abs(u - 0.5) < 0.2 ? two : one), 0, { mat: "cloth", fx: (o, _p, u, v) => { o.x = v * len; o.y = (Math.abs(u - 0.5) - 0.42) * 0.094; } });
    badge({ matte: b, s: (n) => n * 3 }, id, mat([0, 0, 0.05]), 0, 0.82);
    const m = new T.Mesh(b.build(), BODYWORK().clone()); m.material.onBeforeCompile = BODYWORK().onBeforeCompile; m.material.customProgramCacheKey = () => "rosette"; m.material.side = m.material.shadowSide = T.DoubleSide; m.castShadow = m.receiveShadow = true; group.add(m);
    return { object: group, update() {}, dispose() { m.geometry.dispose(); } };
  }

  async function shoot(id, w, h, o) {
    const kind = id.split("-")[0], piece = kind === "wand" ? makeWand(id, 2) : kind === "pet" ? makePet(id, 2) : kind === "guild" ? rosette(id) : wearableProp(id, 2);
    const holder = new T.Group(); holder.add(piece.object); scene.add(holder); if (o.r) piece.object.rotation.set(...o.r, "YXZ"); if (o.roll) piece.object.rotateY(o.roll);
    if (kind === "robe" || kind === "hat" || kind === "scarf") unstand(piece.object, id);
    piece.object.traverse((m) => { if (m.isMesh && m.material.isMeshStandardMaterial) m.receiveShadow = true; });
    for (let t = 0; t < (o.t ?? 1); t += 1 / 60) piece.update(1 / 60, t);
    // Soft halos are drawn for a dim street; here they are turned down, and marks that read as dirt or stray dots are left out.
    piece.object.traverse((m) => { if (m.material?.uniforms?.uPower) m.material.uniforms.uPower.value *= 0.5; const k = m.geometry?.attributes.aKind, c = m.geometry?.attributes.aTint; if (k && c) for (let i = 0; i < k.count; i++) if (k.getX(i) === 0) c.setW(i, c.getW(i) * (o.halo ?? 0.4)); else if (o.drop?.includes(k.getX(i))) c.setW(i, 0); });
    // An empty coat is held out by its sleeves, so its cut can be seen.
    if (kind === "robe") for (const [s, e] of [["L", 1], ["R", -1]]) { const b = (n) => piece.object.getObjectByName(n + s); b("arm").rotation.set(0, 0, e * 0.72); b("fore").rotation.set(-0.12, 0, 0); b("cap").rotation.set(0, 0, e * 0.36); b("clav").rotation.set(0, 0, e * 0.06); b("sleeve").rotation.set(0, 0, e * -0.25); }
    if (kind === "scarf") for (const [name, z] of [["f0", 0.17], ["b0", -0.2]]) piece.object.getObjectByName(name).rotation.z += z;
    holder.updateMatrixWorld(true);
    const box = new T.Box3(); piece.object.traverse((m) => { if (m.isMesh && m.material.isMeshStandardMaterial) { m.skeleton?.update(); box.expandByObject(m, true); } });
    const mid = box.getCenter(V3()), R = box.getSize(V3()).length() / 2, yaw = o.yaw ?? 0, pitch = o.pitch ?? 0, dist = R / Math.sin(T.MathUtils.degToRad(8)) * 1.15;
    cam.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist).add(mid); cam.near = dist - R * 3; cam.far = dist + R * 3; cam.aspect = w / h; cam.lookAt(mid); cam.updateMatrixWorld();
    for (const l of [key, rim, fill]) { Object.assign(l.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 0.1, far: R * 6 }); l.shadow.camera.updateProjectionMatrix(); l.shadow.bias = -0.0004; l.shadow.normalBias = o.pile ?? R * 0.004; l.target.position.copy(mid); l.target.updateMatrixWorld(); }
    // The lamps hang with the camera, so left is always left.
    const turn = new T.Quaternion().setFromAxisAngle(V3(0, 1, 0), yaw), set = (l, d, i, c) => { l.position.copy(mid).addScaledVector(v0.copy(d).applyQuaternion(turn), R * 3); l.updateMatrixWorld(); l.color.copy(c); l.intensity = i; };
    scene.environmentRotation.set(0, yaw, 0); scene.environmentIntensity = 0.55 * (o.env ?? 1);
    const warm = new T.Color(o.lamp ?? "#ffc489"), cool = new T.Color("#8fb6e6"), W = w * SS, H = h * SS;

    // Frame it on what can be seen, not on its box: a quick look first.
    const look = target(256, 256, { depthBuffer: true }), seen = new Float32Array(256 * 256 * 4); let shot = { x: 0, y: 0, k: 1 };
    set(key, LANTERN, 3, warm); set(rim, DUSK, 2, cool); set(fill, TABLE, 0, cool); gl.shadowMap.needsUpdate = true;
    cam.aspect = 1; cam.clearViewOffset(); cam.updateProjectionMatrix();
    const read = (bg) => { scene.background = bg; gl.setRenderTarget(look); gl.render(scene, cam); gl.readRenderTargetPixels(look, 0, 0, 256, 256, seen); return seen.slice(); }, dark = read(black), pale = read(white); 
    // A stray spark does not count: a row or column needs a few lit points.
    const cols = new Uint16Array(256), rows = new Uint16Array(256); for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const i = (y * 256 + x) * 4; if (1 - (pale[i + 1] - dark[i + 1]) > 0.3 || dark[i + 1] > 0.3) { cols[x]++; rows[y]++; } }
    const span = (a) => { const on = [...a.keys()].filter((i) => a[i] > 2); return [on[0], on.at(-1) + 1]; }, [x0, x1] = span(cols), [y0, y1] = span(rows);
    look.dispose(); const room = o.room ?? 0.06, k = Math.max((x1 - x0) / w, (y1 - y0) / h) / (1 - room * 2) / 256, fx = ((x0 + x1) / 2 + (o.dx ?? 0) * 256) / 256, fy = 1 - (y0 + y1) / 2 / 256 + (o.up ?? 0) * h * k;
    const frame = (jx, jy) => { const full = 4096, ww = w * k * full, hh = h * k * full; cam.setViewOffset(full, full, fx * full - ww / 2 + jx * k * full / SS, fy * full - hh / 2 + jy * k * full / SS, ww, hh); };

    const one = target(W, H, { depthBuffer: true, type: T.HalfFloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter }), on = target(W, H, { minFilter: T.NearestFilter, magFilter: T.NearestFilter }), off = target(W, H, { minFilter: T.NearestFilter, magFilter: T.NearestFilter });
    gl.setClearColor(0, 0); for (const r of [on, off]) { gl.setRenderTarget(r); gl.clear(); }
    const n = o.rays, spin = V3(), side = V3(); add.uniforms.k.value = 1 / n; add.uniforms.a.value = one.texture;
    for (let i = 0; i < n; i++) {
      // Every exposure moves each lamp a little across its face, and the sky lights from one new direction.
      const jog = (d, r, a, b) => { const t = Math.sqrt(halton(i + 1, a)) * r, p = halton(i + 1, b) * 6.2832; side.crossVectors(d, V3(0, 1, 0)).normalize(); return spin.crossVectors(side, d).multiplyScalar(Math.sin(p) * t).addScaledVector(side, Math.cos(p) * t).add(d).normalize(); };
      set(key, jog(LANTERN, 0.26, 2, 3), 4.6 * (o.key ?? 1), warm); set(rim, jog(DUSK, 0.22, 3, 2), 3.2 * (o.rim ?? 1), cool);
      const y = halton(i + 1, 5) * 1.5 - 0.5, a = halton(i + 1, 7) * 6.2832, r = Math.sqrt(Math.max(0, 1 - y * y)), d = V3(Math.cos(a) * r, y, Math.sin(a) * r); set(fill, d, 3.4 * (o.fill ?? 1), sky(d, c0));
      gl.shadowMap.needsUpdate = true; frame(halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5);
      for (const [bg, to] of [[black, on], [white, off]]) { scene.background = bg; gl.setRenderTarget(one); gl.render(scene, cam); draw(add, to); }
      if (i % 8 === 7) await new Promise((r) => setTimeout(r));
    }
    cam.clearViewOffset();
    const small = () => target(w / 2, h / 2), g = [small(), small(), small(), small()], glow = o.bloom ?? 0;
    const blur = (from, tmp, to, r, cut) => { spread.uniforms.a.value = from.texture; spread.uniforms.cut.value = cut; spread.uniforms.px.value.set(r / w, 0); draw(spread, tmp); spread.uniforms.a.value = tmp.texture; spread.uniforms.cut.value = 0; spread.uniforms.px.value.set(0, r / h); draw(spread, to); };
    blur(on, g[0], g[1], 9, o.cut ?? 2.2); blur(on, g[0], g[2], 28, o.cut ?? 2.2); blur(on, g[0], g[3], 84, o.cut ?? 2.2);
    const u = print.uniforms, last = target(w, h); u.a.value = on.texture; u.b.value = off.texture; u.g0.value = g[1].texture; u.g1.value = g[2].texture; u.g2.value = g[3].texture; u.px.value.set(1 / W, 1 / H); u.ex.value = 1.15 * (o.ex ?? 1); u.bloom.value = glow; draw(print, last);
    const px = new Float32Array(w * h * 4), bytes = new Uint8Array(w * h * 4); gl.readRenderTargetPixels(last, 0, 0, w, h, px);
    // Upside down no longer, and colour no longer multiplied by cover.
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((h - 1 - y) * w + x) * 4, j = (y * w + x) * 4, a = px[i + 3], noise = Math.random() - 0.5; if (a < 0.004) continue; for (let c = 0; c < 3; c++) bytes[j + c] = Math.min(255, Math.max(0, Math.round(px[i + c] / a * 255 + noise * 0.6))); bytes[j + 3] = Math.min(255, Math.round(a * 255)); }
    for (const r of [one, on, off, last, ...g]) r.dispose(); holder.removeFromParent(); piece.dispose();
    let s = ""; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(s);
  }
  return { shoot };
}
