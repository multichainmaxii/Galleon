/** Assembles the alley and runs it. The makers are passed in so scenery can be tried on its own. */
import {
  Box3, DirectionalLight, Frustum, DynamicDrawUsage, HemisphereLight, InstancedMesh, Matrix4, Mesh, NoToneMapping, PCFShadowMap, PlaneGeometry, Scene, ShaderMaterial, Vector3, WebGLRenderer, type Object3D, type Material,
} from "three";
import { ITEM_BY_ID } from "@/lib/items";
import type { Look, Outfit } from "@/lib/look";
import { STREET } from "@/lib/site";
import { getState, onStreet, setState, subscribe } from "@/lib/store";
import type { Actor, Building, Fx, Quality } from "../contracts";
import { makeRig, type Rig, type Spot } from "../controls";
import { dressed as attire, glanceAt, makeCrowd, makeMe, stature, type MakeAvatar, type Ready } from "../crowd";
import { makeResidents } from "../residents";
import { makeOwlflight } from "../owlflight";
import { doorstep, PLACES, PLACE_BY_ID, streetAt, type PlaceId } from "../path";
import { makeFilm } from "../film";
import { audition, CAP, ladder, makePace } from "../pace";
import { sitting } from "../avatar/cloth";
import { settleTags } from "../tags";
import { bakeLamps, BODY_COUNT, bodies, dropForge, forge, lamps, moonward, trimLamps, type Lamp } from "../surface";
import { burnAt, burnLight } from "../fx";
import type { VaultBuilding } from "../halls/vault";
import { disposeToys } from "../toy";
import { haste, makeAfar, type Afar } from "./afar";
import { makeDressing } from "./dressing";
import { makeFlock } from "./flock";
import { makeGate } from "./gate";
import { makeGround } from "./ground";
import { makeHouses } from "./houses";
import { FOG, sweep, time } from "./kit";
import { makeLamps } from "./lamps";
import { makeSky } from "./sky";
import { makeSmoke } from "./smoke";

export type StreetInfo = { calls: number; triangles: number; fps: number; quality: Quality; /** Pixels drawn per page pixel, and which chain of lens effects is on (0 plainest, 2 full). */ ratio: number; plan: Quality; /** Milliseconds a frame took in the opening benchmark. */ bench: number };
export type StreetHandle = { dispose(): void; step(dt: number, frames?: number): void; info(): StreetInfo; /** Jump to a point along the alley, in metres. */ go(s: number): void; /** Where my wizard is along the alley. */ at(): number; /** For measuring: holds one rung of the quality ladder. */ pin(rung: number): void };
export type Makers = { building(id: PlaceId, q: Quality): Building; avatar: MakeAvatar; /** Gets the parts of wizards ready while loading. */ rehearse?(look: Look, outfit: Outfit, q: Quality, rest: () => Promise<void>, everyBuild?: boolean): Promise<void>; fx(q: Quality): Fx };
type Later = { at: number; run(): void };

/** Soft pools of shade that keep everybody's feet on the ground. */
function footing(count: number) {
  const m = new ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position.x, 0., -position.y, 1.); }`,
    fragmentShader: `varying vec2 vP; void main(){ float a = max(0., 1. - length(vP)); gl_FragColor = vec4(.004, .005, .007, a * a * (3. - 2. * a) * .92); }`,
  });
  const mesh = new InstancedMesh(new PlaneGeometry(2, 2), m, count), at = new Matrix4();
  mesh.instanceMatrix.setUsage(DynamicDrawUsage); mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.count = 0;
  return {
    mesh, clear() { mesh.count = 0; },
    put(x: number, z: number, size: number) { if (mesh.count < count) mesh.setMatrixAt(mesh.count++, at.makeScale(size, 1, size).setPosition(x, 0.15, z)); mesh.instanceMatrix.needsUpdate = true; },
  };
}

export async function runStreet(canvas: HTMLCanvasElement, opts: { quality: Quality; reducedMotion: boolean; /** Called while loading, never later: the benchmark says this machine needs the plainer street. */ onSlow?: () => void }, make: Makers): Promise<StreetHandle> {
  const q = opts.quality, reduced = opts.reducedMotion, dpr = window.devicePixelRatio || 1, area = () => (canvas.clientWidth || window.innerWidth) * (canvas.clientHeight || window.innerHeight), roomy = q === 1 && Math.max(area(), screen.availWidth * screen.availHeight) > 6e5;
  /** How sharp the canvas is. A laptop on the plainer street fills about two million pixels and no more, whatever its screen. */
  const crisp = () => Math.min(CAP[q], dpr, roomy ? Math.max(1, Math.sqrt(1.9e6 / area())) : CAP[q]), sharp = crisp();
  // Nothing shows through the street, and the depth that matters is kept with the film.
  const plain = { alpha: false, depth: false, stencil: false, antialias: false, powerPreference: "high-performance" } as const, own = canvas.getContext("webgl2", plain) as unknown as WebGLRenderingContext | null;
  const renderer = new WebGLRenderer({ canvas, ...(own ? { context: own } : {}), ...plain });
  renderer.toneMapping = NoToneMapping;
  renderer.shadowMap.enabled = q === 2; renderer.shadowMap.type = PCFShadowMap;
  renderer.setClearColor(FOG.color);
  const pause = () => new Promise<void>((done) => setTimeout(done, 0));
  const scene = new Scene(), film = makeFilm(renderer, q);
  lamps.length = 0; scene.environment = await forge(renderer, q, pause); scene.environmentIntensity = 0.9;
  const key = new DirectionalLight("#a3bbe0", 0.9), rim = new DirectionalLight("#86a2cc", 0.9);
  scene.add(new HemisphereLight("#7a93bd", "#3d3027", 0.72), key, key.target, rim, rim.target);
  // Phones keep the painted shade under each wizard; a real shadow pass draws everybody twice.
  if (q === 2) { key.castShadow = true; key.shadow.mapSize.setScalar(1536); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03; Object.assign(key.shadow.camera, { left: -9, right: 9, top: 11, bottom: -9, near: 1, far: 46 }); }

  const world: Actor[] = [], spots: Spot[] = [], afar = new Map<PlaceId, { copy: Afar; box: Box3 }>(), sight = new Frustum(), view = new Matrix4(), later: Later[] = [];
  const add = <T extends Actor>(a: T): T => { world.push(a); scene.add(a.object); return a; };
  // Build in slices so the page stays responsive underneath.
  const breathe = () => new Promise<void>((done) => setTimeout(done, 0));
  const sky = add(makeSky(q)); await breathe();
  const ground = add(makeGround(q, roomy)); await breathe();
  const houses = add(makeHouses(q)); await breathe();
  const dressing = add(makeDressing(q)); await breathe();
  const posts = add(makeLamps(q, houses.glows)); add(makeSmoke(houses.pots, q)); await breathe();
  houses.object.traverse((n) => { if (n instanceof Mesh && n.renderOrder === 0 && ![n.material].flat().some((m: Material) => m.transparent)) n.renderOrder = -1; });
  const gate = add(makeGate(q)), arch = q < 2 ? makeAfar(gate.object, 0.025) : null; arch?.set(true); add(makeFlock(q)); await breathe();
  for (const p of PLACES) {
    let building: Building;
    try { building = make.building(p.id, q); } catch (e) { console.error(`${STREET}: ${p.name} would not open`, e); continue; }
    const d = doorstep(p); building.object.position.set(d.x, 0, d.z); building.object.rotation.y = d.yaw;
    building.object.updateMatrixWorld(true);
    // Shadows are for people; the shops carry their own painted shading.
    // Solid fronts are drawn early, so what stands behind them is never worked out.
    building.object.traverse((n) => { if (n instanceof Mesh) { n.castShadow = false; if (n.renderOrder === 0 && ![n.material].flat().some((m: Material) => m.transparent)) n.renderOrder = -1; } });
    const inverse = building.object.matrixWorld.clone().invert();
    spots.push({ id: p.id, building, inverse, bounds: new Box3(new Vector3(-4.7, 0, -7), new Vector3(4.7, p.side ? 8.5 : 13, 0.5)) });
    const box = new Box3().setFromObject(building.object).expandByScalar(0.6);
    scene.add(building.object); await breathe();
    afar.set(p.id, { copy: makeAfar(building.object, [0.06, 0.04, 0.05][q]), box }); await breathe();
  }
  // The lantern somebody is holding just out of frame: it finds the face at a shop door or in the builder.
  const face: Lamp = { x: 0, y: 2.2, z: 0, color: "#ffe2c4", power: 0, bare: true, live: true }; lamps.push(face);
  { // The market's lights are only for the bake: fog, puddles and mist go on choosing from the street lanterns.
    const n = lamps.length; lamps.push(...dressing.lamps); bakeLamps(renderer); lamps.length = n;
  }
  await breathe();
  const vault = spots.find((s) => s.id === "vault")?.building as VaultBuilding | undefined;
  const mine = attire(); await make.rehearse?.(mine.look, mine.outfit, q, breathe, true); await breathe();
  // Once the street is open, whoever turns up is modelled over several frames.
  let started = false;
  const ready: Ready = async (look, outfit, n) => make.rehearse?.(look, outfit, n, () => (started ? new Promise<void>((done) => setTimeout(done, 50)) : breathe()));
  const fx = add(make.fx(q)), me = makeMe(make.avatar, q, async (look, outfit, n) => make.rehearse?.(look, outfit, n, breathe)), crowd = makeCrowd(make.avatar, q, ready), folk = await makeResidents(make.avatar, q, ready, breathe), feet = footing(22);
  scene.add(me.object, crowd.object, folk.object, feet.mesh);

  let raf = 0, lost = false, gone = false, last = 0, t = reduced ? 3 : 0, idle = 0, bodyCount = 0, visited: PlaceId | null = null;
  const rungs = ladder(q, roomy ? sharp : dpr, roomy), spark = new Vector3(), tmp = new Vector3(), look = new Vector3(); let pace = makePace(rungs.length, 0), bench = 0, pinned = false;
  /** The canvas never changes size to save time, since that stalls the whole page: only what is drawn behind it does. */
  let on = 0;
  const ratioOf = (n: number) => rungs[n].ratio * (roomy ? crisp() / sharp : 1);
  const climb = (n: number) => { on = n; const r = ratioOf(n); haste.value = rungs[n].plan === 0 || (roomy && n > 0) ? 1.5 : 1; film.plan(rungs[n].plan); film.resize(wide * r, high * r); };
  const awake = () => started && !gone && !lost && !document.hidden;
  const wake = () => { idle = 0; if (!raf && awake()) { last = 0; raf = requestAnimationFrame(loop); } };
  const rig: Rig = makeRig(canvas, {
    reduced, spots, wake,
    onVanish(x, z) { if (!reduced) fx.sparkle(spark.set(x, 1, z), "#a8713a", 18); },
    onArrive(x, z) { if (!reduced) later.push({ at: t + 0.05, run: () => { fx.sparkle(spark.set(x, 1, z), "#d9a35a", 24); } }); },
    onPoke() { me.actor.play("wave"); },
    onTap: (ray, limit) => folk.tap(ray, limit), onTalk() { if (folk.talk()) wake(); },
  });
  const owl = add(makeOwlflight(q, fx, rig.camera));

  let wide = 0, high = 0;
  const fit = () => {
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    if (w === wide && h === high) return;
    wide = w; high = h; renderer.setPixelRatio(crisp()); renderer.setSize(w, h, false); climb(on); rig.resize(w, h);
    // Resizing wipes the picture, so draw again before the browser shows it.
    if (started) render();
    wake();
  };
  function advance(dt: number) {
    if (!reduced) t += dt;
    time.value = t;
    for (let i = later.length - 1; i >= 0; i--) if (later[i].at <= t) later.splice(i, 1)[0].run();
    rig.update(dt, t); me.place(rig); me.update(dt, t); crowd.step(dt, t, rig); folk.step(dt, t, rig); settleTags(reduced ? 1 : dt, rig.camera);
    feet.clear(); feet.put(rig.stance.x, rig.stance.z, 0.66); crowd.each(feet.put); folk.each(feet.put);
    bodies.value[0].set(rig.stance.x, stature(), rig.stance.z); bodyCount = 1; folk.each(shadow); crowd.each(shadow); for (let i = bodyCount; i < 4; i++) bodies.value[i].y = 0;
    sight.setFromProjectionMatrix(view.multiplyMatrices(rig.camera.projectionMatrix, rig.camera.matrixWorldInverse));
    const eye = rig.camera.position, near = [16, 30, 60][q], place = getState().place;
    if (place) visited = place; else if (rig.closeness() < 0.12) visited = null;
    for (const s of spots) {
      const p = PLACE_BY_ID[s.id], ahead = p.s - rig.s, on = s.id === place || (ahead > (place ? -13 : -10) && ahead < (s.id === "vault" ? [42, 53, 60][q] : near));
      const far = afar.get(s.id), seen = on && (!far || sight.intersectsBox(far.box));
      s.building.object.visible = seen; if (seen && ahead < 48) s.building.update(dt, t);
      // Phones keep the full model for the shop being visited; from the lane nobody can tell.
      const way = ahead * haste.value; far?.copy.set(s.id !== visited && (q < 2 || way > 7.5 || way < -4.5), way > [9, 14, 11][q], way > [14, 19, 16][q], way > [20, 30, 27][q]);
    }
    {
      const k = rig.closeness(), dx = eye.x - rig.stance.x, dz = eye.z - rig.stance.z, n = Math.hypot(dx, dz) || 1;
      // As in a painter's studio: one warm lamp, half way round to the side and well above the eyes, and the lane's own light let down.
      face.power = 4 * k; face.x = rig.stance.x + (dx * 0.95 + dz * 1.3) / n; face.z = rig.stance.z + (dz * 0.95 - dx * 1.3) / n; face.y = stature() + 1; sitting.value.set(rig.stance.x, rig.stance.z, Math.min(1, k * 1.15));
      me.object.userData.watch = k > 0.3 ? glanceAt(me.object, rig.stance.yaw, eye) : 0;
    }
    film.flare.value = burnLight.value; film.flareAt.copy(burnAt); film.focus(rig.lens.distance, rig.lens.depth);
    { // the lanterns worth burning are the ones ahead of the lens
      const c = streetAt(rig.s), k = (1 - rig.closeness()) * 5.5; trimLamps(rig.stance.x + c.tx * k, rig.stance.z + c.tz * k - 1.5, t);
    }
    gate.object.visible = eye.z > -1.0;
    sky.follow(eye.x, eye.z); ground.near(eye.z); houses.near(-eye.z); dressing.near(-eye.z); posts.near(-eye.z);
    for (const a of world) a.update(dt, t);
    // the lantern light walks with you, over your shoulder
    const c = streetAt(rig.s), yaw = place ? doorstep(PLACE_BY_ID[place]).yaw : Math.atan2(-c.tx, -c.tz);
    const tilt = place ? 0.62 : 0.95;
    look.set(rig.stance.x, 0.5, rig.stance.z); key.target.position.copy(look);
    tmp.set(Math.sin(yaw + tilt), 0, Math.cos(yaw + tilt)); key.position.copy(look).addScaledVector(tmp, 13); key.position.y = 13.5; moonward.value.subVectors(key.position, look).normalize();
    rim.target.position.copy(look); rim.position.copy(look).addScaledVector(tmp, -14); rim.position.y = 9;
  }
  function shadow(x: number, z: number) { if (bodyCount < BODY_COUNT[q]) bodies.value[bodyCount++].set(x, 1.7, z); }
  const render = () => { if (!lost && !gone) film.render(scene, rig.camera, t); };
  function loop(at: number) {
    raf = 0; if (!awake()) return;
    const raw = last ? (at - last) / 1000 : 1 / 60; last = at;
    advance(Math.min(0.05, raw)); render();
    const next = reduced || pinned ? null : pace.frame(raw * 1000); if (next !== null) climb(next);
    if (reduced) { idle = rig.busy() || crowd.pending() ? 0 : idle + 1; if (idle > 3) return; }
    raf = requestAnimationFrame(loop);
  }

  function burn(itemId: string, amount: number) {
    const id = getState().place ?? ITEM_BY_ID.get(itemId)?.shop ?? "vault";
    if (reduced) { wake(); return; }
    me.actor.play("cast");
    const d = doorstep(PLACE_BY_ID[id]), here = getState().place !== null, at = new Vector3();
    if (here) at.set(d.x + Math.sin(d.yaw) * 1.5 + Math.cos(d.yaw) * 0.98, 0.15, d.z + Math.cos(d.yaw) * 1.5 - Math.sin(d.yaw) * 0.98);
    else { const c = streetAt(rig.s); at.set(rig.stance.x + c.tx * 2 + c.tz * 1.1, 0.15, rig.stance.z + c.tz * 2 - c.tx * 1.1); }
    const power = Math.min(1.7, 0.75 + Math.log10(Math.max(1000, amount)) * 0.13);
    later.push({ at: t + 0.35, run: () => rig.punch(power) }, { at: t + 0.45, run: () => { fx.sparkle(me.actor.wandTip(tmp), "#4dff9a", 20); fx.burn(at, power); } }, { at: t + 1.95, run: () => { if (vault && id === "vault") vault.flare(power * 0.75); } }, { at: t + 1.9, run: () => { me.actor.play("cheer"); folk.cheer(id); } }, { at: t + 2.2, run: () => fx.sparkle(me.actor.crown(tmp), "#ffc53d", 30) });
    wake();
  }
  const offStreet = onStreet((e) => {
    if (e.type === "fly") { if (getState().place !== e.place) setState({ place: e.place }); rig.sync(); }
    else if (e.type === "burn") burn(e.itemId, e.amount);
    else if (e.type === "owl" && !reduced) {
      const to = e.owl.to, mine = to !== null && to === getState().me?.wallet, who = mine ? me.actor : to ? crowd.find(to) : null;
      const shop = getState().place !== null;
      // In a shop only my own doorstep is on screen, so every owl calls there first.
      if (shop) me.actor.crown(tmp); else if (who) who.crown(tmp); else { const c = streetAt(rig.s + 5); tmp.set(c.x, 2.4, c.z); }
      owl.send(tmp, shop); wake();
    }
  });
  let hover: PlaceId | null = null, dressed = getState();
  const follow = () => {
    const st = getState(), lit = st.hover ?? st.place;
    if (lit !== hover) { for (const s of spots) if (s.id === hover || s.id === lit) s.building.hover(s.id === lit); hover = lit; wake(); }
    if (st.me !== dressed.me || st.trying !== dressed.trying) { me.sync(wake); }
    if (st.crowd !== dressed.crowd) wake();
    dressed = st; rig.sync();
  };
  const offStore = subscribe(follow);
  const onHide = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else wake(); };
  const onLost = (e: Event) => { e.preventDefault(); lost = true; cancelAnimationFrame(raf); raf = 0; setState({ ready: false }); };
  const onBack = () => { lost = false; setState({ ready: true }); wake(); };
  document.addEventListener("visibilitychange", onHide); canvas.addEventListener("webglcontextlost", onLost); canvas.addEventListener("webglcontextrestored", onBack);
  const watcher = new ResizeObserver(fit); watcher.observe(canvas);
  fit(); me.sync(); follow(); advance(1 / 60);
  // Everybody already waiting in the lane is modelled now, not in the middle of a walk.
  for (let i = 0; i < 400 && crowd.pending(); i++) { crowd.step(0, t, rig); await breathe(); }
  scene.traverse((o) => { if (o instanceof Mesh) for (const m of [o.material].flat() as Material[]) m.forceSinglePass = true; });
  for (const o of [houses.object, ground.object, dressing.object]) { o.updateMatrixWorld(true); o.traverse((n) => { n.matrixAutoUpdate = n.matrixWorldAutoUpdate = false; }); }
  // Shaders depend on what they draw into, so they are prepared for the film, and then every corner of the street is drawn once out of sight.
  renderer.setRenderTarget(film.target); await renderer.compileAsync(scene, rig.camera).catch(() => undefined); renderer.setRenderTarget(null);
  const rehearse = (root: Object3D) => {
    const was: [Object3D, boolean, boolean][] = [], others: Object3D[] = scene.children.filter((o) => o !== root && o.visible && !("isLight" in o)); for (const o of others) o.visible = false;
    root.traverse((o) => { was.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; });
    film.target.scissorTest = true; film.target.scissor.set(0, 0, 2, 2); renderer.setRenderTarget(film.target); renderer.render(scene, rig.camera); renderer.setRenderTarget(null); film.target.scissorTest = false;
    for (const [o, v, f] of was) { o.visible = v; o.frustumCulled = f; } for (const o of others) o.visible = true;
  };
  for (const o of [...scene.children]) { if (gone) break; if (!("isLight" in o)) { rehearse(o); await breathe(); } }
  if (!reduced && !lost) {
    const gl = renderer.getContext(), pixel = new Uint8Array(4), draw = () => { film.render(scene, rig.camera, t); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); };
    for (const plan of new Set(rungs.map((r) => r.plan))) { film.plan(plan); draw(); await breathe(); }
    // Other programs can double these times from one second to the next, so this only picks a fair place to start: live frames settle it. A laptop's sharpest step has to be earned with room to spare, and only a slow one opens without its fog.
    // Timed in the thick of the lane as well as at the gate, since a rung is only as good as its worst view. The rest of the frame belongs to the page and whatever else is running.
    const from = rig.s, aloft = rig.high(), strolling = getState().place === null && !getState().builder, stops = strolling ? [27, 66] : [from], budget = roomy ? 13.5 : 12, RUN = 4, costs: number[] = [];
    const audit = async (n: number) => {
      const need = roomy ? [1.35, 1][n] ?? 0.75 : 1; let worst = 0;
      for (let again = true; again && !gone; ) {
        again = false; worst = 0; climb(n);
        const w = wide, h = high;
        for (const s of stops) {
          if (strolling) rig.jump(s); advance(1 / 60); draw(); let least = 1e3;
          // Several frames in one go, as in a walk, where the next one is begun while the last is still being painted.
          for (let i = 0; i < 2; i++) { const since = performance.now(); for (let k = 1; k < RUN; k++) film.render(scene, rig.camera, t); draw(); least = Math.min(least, ((performance.now() - since) / RUN) * need); await breathe(); if (least <= budget) break; }
          worst = Math.max(worst, least); if (w !== wide || h !== high) { again = true; break; } if (worst > budget) break;
        }
      }
      return (costs[n] = worst);
    };
    // A rung far over budget lets the next one be passed over, but nothing is chosen until the one above it has had its turn.
    for (let n = 0; n < rungs.length && !gone; ) {
      const c = await audit(n);
      if (c <= budget || n === rungs.length - 1) { if (n > 0 && costs[n - 1] === undefined) await audit(n - 1); break; }
      n = Math.min(rungs.length - 1, n + (c > budget * 1.4 ? 2 : 1));
    }
    if (strolling) { const went = getState().place; rig.rest(went ? PLACE_BY_ID[went].s - 1.5 : from, aloft); advance(1 / 60); }
    const best = audition(rungs.length, (n) => costs[n] ?? Infinity, budget); bench = costs[best] ?? Math.min(...costs.filter(Boolean));
    if (q === 2 && rungs[best].plan === 0) opts.onSlow?.();
    pace = makePace(rungs.length, best, roomy ? Math.min(best, 1) : 0); climb(best); await breathe();
  }
  started = true;
  render(); wake();

  const handle: StreetHandle = {
    step(dt, frames = 1) { fit(); const d = Math.min(0.05, dt); for (let i = 0; i < frames; i++) advance(d); render(); },
    info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, fps: Math.round(pace.fps()), quality: q, ratio: ratioOf(pace.rung()), plan: rungs[pace.rung()].plan, bench: Math.round(bench * 10) / 10 }),
    go(s) { rig.jump(s); },
    at: () => rig.s,
    pin(n) { pinned = true; pace = makePace(rungs.length, Math.min(n, rungs.length - 1)); climb(pace.rung()); },
    dispose() {
      if (gone) return; gone = true; cancelAnimationFrame(raf); raf = 0;
      offStore(); offStreet(); watcher.disconnect(); rig.dispose();
      document.removeEventListener("visibilitychange", onHide); canvas.removeEventListener("webglcontextlost", onLost); canvas.removeEventListener("webglcontextrestored", onBack);
      arch?.dispose(); for (const a of afar.values()) a.copy.dispose(); for (const s of spots) s.building.dispose(); for (const a of world) a.dispose(); me.dispose(); crowd.dispose(); folk.dispose(); sweep(feet.mesh, [feet.mesh.material]); feet.mesh.dispose();
      key.shadow.map?.dispose(); disposeToys(); film.dispose(); dropForge(); renderer.dispose();
      const w = window as Window & { __row?: StreetHandle }; if (w.__row === handle) delete w.__row;
    },
  };
  (window as Window & { __row?: StreetHandle }).__row = handle;
  return handle;
}
