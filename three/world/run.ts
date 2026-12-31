/** Assembles the alley and runs it. The makers are passed in so scenery can be tried on its own. */
import {
  Box3, DirectionalLight, Frustum, DynamicDrawUsage, HemisphereLight, InstancedMesh, Matrix4, Mesh, NoToneMapping, PCFShadowMap, PlaneGeometry, Scene, ShaderMaterial, Vector3, WebGLRenderer,
} from "three";
import { ITEM_BY_ID } from "@/lib/items";
import { STREET } from "@/lib/site";
import { getState, onStreet, setState, subscribe } from "@/lib/store";
import type { Actor, Building, Fx, Quality } from "../contracts";
import { makeRig, type Rig, type Spot } from "../controls";
import { makeCrowd, makeMe, type MakeAvatar } from "../crowd";
import { makeOwlflight } from "../owlflight";
import { doorstep, PLACES, PLACE_BY_ID, streetAt, type PlaceId } from "../path";
import { makeFilm } from "../film";
import { BODY_COUNT, bodies, dropForge, forge, lamps, moonward, trimLamps, type Lamp } from "../surface";
import { burnAt, burnLight } from "../fx";
import type { VaultBuilding } from "../halls/vault";
import { disposeToys } from "../toy";
import { makeAfar, type Afar } from "./afar";
import { makeFlock } from "./flock";
import { makeGate } from "./gate";
import { makeGround } from "./ground";
import { makeHouses } from "./houses";
import { FOG, sweep, time } from "./kit";
import { makeLamps } from "./lamps";
import { makeSky } from "./sky";
import { makeSmoke } from "./smoke";

export type StreetInfo = { calls: number; triangles: number; fps: number; quality: Quality; /** Pixels drawn per page pixel, and how much of the lens has been given up to keep pace (0 to 3). */ ratio: number; thrift: number };
export type StreetHandle = { dispose(): void; step(dt: number, frames?: number): void; info(): StreetInfo; /** Jump to a point along the alley, in metres. */ go(s: number): void; /** Where my wizard is along the alley. */ at(): number };
export type Makers = { building(id: PlaceId, q: Quality): Building; avatar: MakeAvatar; fx(q: Quality): Fx };
type Later = { at: number; run(): void };

/** Soft pools of shade that keep everybody's feet on the ground. */
function footing(count: number) {
  const m = new ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position.x, 0., -position.y, 1.); }`,
    fragmentShader: `varying vec2 vP; void main(){ float a = max(0., 1. - length(vP)); gl_FragColor = vec4(.004, .005, .007, a * a * (3. - 2. * a) * .8); }`,
  });
  const mesh = new InstancedMesh(new PlaneGeometry(2, 2), m, count), at = new Matrix4();
  mesh.instanceMatrix.setUsage(DynamicDrawUsage); mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.count = 0;
  return {
    mesh, clear() { mesh.count = 0; },
    put(x: number, z: number, size: number) { if (mesh.count < count) mesh.setMatrixAt(mesh.count++, at.makeScale(size, 1, size).setPosition(x, 0.15, z)); mesh.instanceMatrix.needsUpdate = true; },
  };
}

export async function runStreet(canvas: HTMLCanvasElement, opts: { quality: Quality; reducedMotion: boolean; /** This machine cannot keep pace even with every saving made: start again one step plainer. */ onSlow?: () => void }, make: Makers): Promise<StreetHandle> {
  const q = opts.quality, reduced = opts.reducedMotion, cap = [1, 1.5, 2][q];
  const renderer = new WebGLRenderer({ canvas, antialias: q > 0, powerPreference: "high-performance", stencil: false });
  renderer.toneMapping = NoToneMapping;
  renderer.shadowMap.enabled = q === 2; renderer.shadowMap.type = PCFShadowMap;
  renderer.setClearColor(FOG.color);
  const pause = () => new Promise<void>((done) => setTimeout(done, 0));
  const scene = new Scene(), film = makeFilm(renderer, q);
  lamps.length = 0; scene.environment = await forge(renderer, q, pause); scene.environmentIntensity = 0.9;
  const key = new DirectionalLight("#9db4d6", 0.75), rim = new DirectionalLight("#5f7fae", 0.35);
  scene.add(new HemisphereLight("#6f86ac", "#2a211b", 0.52), key, key.target, rim, rim.target);
  // Phones keep the painted shade under each wizard; a real shadow pass draws everybody twice.
  if (q === 2) { key.castShadow = true; key.shadow.mapSize.setScalar(1536); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03; Object.assign(key.shadow.camera, { left: -9, right: 9, top: 11, bottom: -9, near: 1, far: 46 }); }

  const world: Actor[] = [], spots: Spot[] = [], afar = new Map<PlaceId, { copy: Afar; box: Box3 }>(), sight = new Frustum(), view = new Matrix4(), later: Later[] = [];
  const add = <T extends Actor>(a: T): T => { world.push(a); scene.add(a.object); return a; };
  // Build in slices so the page stays responsive underneath.
  const breathe = () => new Promise<void>((done) => setTimeout(done, 0));
  const sky = add(makeSky(q)); await breathe();
  const ground = add(makeGround(q)); await breathe();
  const houses = add(makeHouses(q)); await breathe();
  const posts = add(makeLamps(q, houses.glows)); add(makeSmoke(houses.pots, q)); await breathe();
  const gate = add(makeGate(q)), arch = q < 2 ? makeAfar(gate.object, 0.025) : null; arch?.set(true); add(makeFlock(q)); await breathe();
  for (const p of PLACES) {
    let building: Building;
    try { building = make.building(p.id, q); } catch (e) { console.error(`${STREET}: ${p.name} would not open`, e); continue; }
    const d = doorstep(p); building.object.position.set(d.x, 0, d.z); building.object.rotation.y = d.yaw;
    building.object.updateMatrixWorld(true);
    // Shadows are for people; the shops carry their own painted shading.
    building.object.traverse((n) => { if (n instanceof Mesh) n.castShadow = false; });
    const inverse = building.object.matrixWorld.clone().invert();
    spots.push({ id: p.id, building, inverse, bounds: new Box3(new Vector3(-4.7, 0, -7), new Vector3(4.7, p.side ? 8.5 : 13, 0.5)) });
    const box = new Box3().setFromObject(building.object).expandByScalar(0.6);
    scene.add(building.object); await breathe();
    afar.set(p.id, { copy: makeAfar(building.object, [0.06, 0.04, 0.05][q]), box }); await breathe();
  }
  // The lantern somebody is holding just out of frame: it finds the face at a shop door or in the builder.
  const face: Lamp = { x: 0, y: 2.2, z: 0, color: "#ffe2c4", power: 0, bare: true }; lamps.push(face);
  const vault = spots.find((s) => s.id === "vault")?.building as VaultBuilding | undefined;
  const fx = add(make.fx(q)), me = makeMe(make.avatar, q), crowd = makeCrowd(make.avatar, q), feet = footing(16);
  scene.add(me.object, crowd.object, feet.mesh);

  let raf = 0, lost = false, gone = false, last = 0, t = reduced ? 3 : 0, idle = 0, ratio = Math.min(cap, window.devicePixelRatio || 1), meter = 16, calm = 0, fps = 60, started = false, thrift = 0, bodyCount = 0, visited: PlaceId | null = null;
  /** The frame time and sharpness before the first cut, to tell a slow phone from a browser that is simply capped at 30 frames. */
  let first: { ms: number; ratio: number } | null = null, cuts = 0, late = 0, capped = false, ceiling = ratio;
  const top = ratio, floor = Math.min([0.75, 1.25, 1.6][q], top), leastEver = Math.min([0.62, 1, 1.6][q], top), spark = new Vector3(), tmp = new Vector3(), look = new Vector3();
  /** Too slow whatever is given up, and not merely a browser that holds itself to 30 frames. */
  let onSlow = q === 2 ? opts.onSlow : undefined;
  const struggle = () => { if (!onSlow || meter < 27 || Math.abs(meter - 33.3) < 0.8) return; const tell = onSlow; onSlow = undefined; tell(); };
  const awake = () => started && !gone && !lost && !document.hidden;
  const wake = () => { idle = 0; if (!raf && awake()) { last = 0; raf = requestAnimationFrame(loop); } };
  const rig: Rig = makeRig(canvas, {
    reduced, spots, wake,
    onVanish(x, z) { if (!reduced) fx.sparkle(spark.set(x, 1, z), "#a8713a", 18); },
    onArrive(x, z) { if (!reduced) later.push({ at: t + 0.05, run: () => { fx.sparkle(spark.set(x, 1, z), "#d9a35a", 24); } }); },
    onPoke() { me.actor.play("wave"); },
  });
  const owl = add(makeOwlflight(q, fx, rig.camera));

  let wide = 0, high = 0;
  const fit = () => {
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    if (w === wide && h === high) return;
    wide = w; high = h; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); film.resize(w * ratio, h * ratio); rig.resize(w, h);
    // Resizing wipes the picture, so draw again before the browser shows it.
    if (started) render();
    wake();
  };
  function advance(dt: number) {
    if (!reduced) t += dt;
    time.value = t;
    for (let i = later.length - 1; i >= 0; i--) if (later[i].at <= t) later.splice(i, 1)[0].run();
    rig.update(dt, t); me.place(rig); me.update(dt, t); crowd.step(dt, t, rig);
    feet.clear(); feet.put(rig.stance.x, rig.stance.z, 0.72); crowd.each(feet.put);
    bodies.value[0].set(rig.stance.x, 1.72, rig.stance.z); bodyCount = 1; crowd.each(shadow); for (let i = bodyCount; i < 4; i++) bodies.value[i].y = 0;
    sight.setFromProjectionMatrix(view.multiplyMatrices(rig.camera.projectionMatrix, rig.camera.matrixWorldInverse));
    const eye = rig.camera.position, near = [16, 30, 60][q], place = getState().place;
    if (place) visited = place; else if (rig.closeness() < 0.12) visited = null;
    for (const s of spots) {
      const p = PLACE_BY_ID[s.id], ahead = p.s - rig.s, on = s.id === place || (ahead > (place ? -13 : -10) && ahead < (s.id === "vault" ? [42, 53, 60][q] : near));
      const far = afar.get(s.id), seen = on && (!far || sight.intersectsBox(far.box));
      s.building.object.visible = seen; if (seen && ahead < 48) s.building.update(dt, t);
      // Phones keep the full model for the shop being visited; from the lane nobody can tell.
      far?.copy.set(s.id !== visited && (q < 2 || ahead > 7.5 || ahead < -4.5), ahead > [9, 14, 11][q], ahead > [14, 19, 16][q], ahead > [20, 30, 27][q]);
    }
    {
      const k = rig.closeness(), dx = eye.x - rig.stance.x, dz = eye.z - rig.stance.z, n = Math.hypot(dx, dz) || 1;
      face.power = 5.4 * k; face.x = rig.stance.x + (dx / n) * 1.9 + (dz / n) * 1.5; face.z = rig.stance.z + (dz / n) * 1.9 - (dx / n) * 1.5; face.y = 2.15;
    }
    film.flare.value = burnLight.value; film.flareAt.copy(burnAt); film.focus(rig.lens.distance, rig.lens.depth);
    { // the lanterns worth burning are the ones ahead of the lens
      const c = streetAt(rig.s), k = (1 - rig.closeness()) * 5.5; trimLamps(rig.stance.x + c.tx * k, rig.stance.z + c.tz * k - 1.5, t);
    }
    gate.object.visible = eye.z > -1.0;
    sky.follow(eye.x, eye.z); ground.near(eye.z); houses.near(-eye.z); posts.near(-eye.z);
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
    if (raw < 0.25) { meter += (raw * 1000 - meter) * 0.06; fps = 1000 / meter; }
    // To keep pace, let go of focus first, then the widest bloom, and only then a few pixels: a soft picture hides everything the street is made of.
    calm += raw;
    if (!reduced && calm > 1.6) {
      let next = ratio, eased = false;
      if (capped && first && meter > first.ms * 1.3) { capped = false; first = null; cuts = 0; }
      if (meter > 21 && !capped) {
        first ??= { ms: meter, ratio };
        if (thrift < 2) { film.ease(++thrift); eased = true; }
        // Two cuts without a faster frame means pixels were never the problem, so give everything back.
        else if (cuts >= 2 && meter > first.ms * 0.9) { next = ceiling = first.ratio; capped = true; struggle(); if (meter < 36) film.ease((thrift = 0)); }
        else { const least = meter > 30 ? leastEver : floor; if (ratio > least + 0.01) { ceiling = Math.min(ceiling, ratio * 0.97); next = Math.max(least, ratio * 0.86); cuts++; } else if (thrift < 3) film.ease(++thrift); else if (++late > 2) struggle(); }
      } else if (meter < 17.4 && calm > 6) { if (ratio < ceiling) next = Math.min(ceiling, ratio * 1.1); else if (thrift > 0 && meter < 17) film.ease(--thrift); }
      if (next !== ratio) { ratio = next; renderer.setPixelRatio(ratio); film.resize(wide * ratio, high * ratio); render(); meter = Math.min(meter, 20); }
      if (next !== ratio || eased || calm > 6 || meter > 21) calm = 0;
    }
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
    later.push({ at: t + 0.35, run: () => rig.punch(power) }, { at: t + 0.45, run: () => { fx.sparkle(me.actor.wandTip(tmp), "#4dff9a", 20); fx.burn(at, power); } }, { at: t + 1.95, run: () => { if (vault && id === "vault") vault.flare(power * 0.75); } }, { at: t + 1.9, run: () => me.actor.play("cheer") }, { at: t + 2.2, run: () => fx.sparkle(me.actor.crown(tmp), "#ffc53d", 30) });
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
    if (st.me !== dressed.me || st.trying !== dressed.trying) { if (me.sync()) wake(); }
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
  await renderer.compileAsync(scene, rig.camera).catch(() => undefined);
  started = true;
  render(); wake();

  const handle: StreetHandle = {
    step(dt, frames = 1) { fit(); const d = Math.min(0.05, dt); for (let i = 0; i < frames; i++) advance(d); render(); },
    info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, fps: Math.round(fps), quality: q, ratio: Math.round(ratio * 100) / 100, thrift }),
    go(s) { rig.jump(s); },
    at: () => rig.s,
    dispose() {
      if (gone) return; gone = true; cancelAnimationFrame(raf); raf = 0;
      offStore(); offStreet(); watcher.disconnect(); rig.dispose();
      document.removeEventListener("visibilitychange", onHide); canvas.removeEventListener("webglcontextlost", onLost); canvas.removeEventListener("webglcontextrestored", onBack);
      arch?.dispose(); for (const a of afar.values()) a.copy.dispose(); for (const s of spots) s.building.dispose(); for (const a of world) a.dispose(); me.dispose(); crowd.dispose(); sweep(feet.mesh, [feet.mesh.material]); feet.mesh.dispose();
      key.shadow.map?.dispose(); disposeToys(); film.dispose(); dropForge(); renderer.dispose();
      const w = window as Window & { __row?: StreetHandle }; if (w.__row === handle) delete w.__row;
    },
  };
  (window as Window & { __row?: StreetHandle }).__row = handle;
  return handle;
}
