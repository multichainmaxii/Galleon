/** Assembles the Row and runs it. The makers are passed in so scenery can be tried on its own. */
import {
  ACESFilmicToneMapping, Box3, Color, DirectionalLight, DynamicDrawUsage, Fog, HemisphereLight, InstancedMesh, Matrix4, Mesh, PCFShadowMap, PlaneGeometry, Scene, ShaderMaterial, Vector3, WebGLRenderer,
} from "three";
import { ITEM_BY_ID } from "@/lib/items";
import { getState, onStreet, setState, subscribe } from "@/lib/store";
import type { Actor, Building, Fx, Quality } from "../contracts";
import { makeRig, type Rig, type Spot } from "../controls";
import { makeCrowd, makeMe, type MakeAvatar } from "../crowd";
import { makeOwlflight } from "../owlflight";
import { doorstep, PLACES, PLACE_BY_ID, streetAt, type PlaceId } from "../path";
import { disposeToys } from "../toy";
import { makeFlock } from "./flock";
import { makeGate } from "./gate";
import { makeGround } from "./ground";
import { makeHouses } from "./houses";
import { FOG, sweep, time } from "./kit";
import { makeLamps } from "./lamps";
import { makeSky } from "./sky";
import { makeSmoke } from "./smoke";

export type StreetInfo = { calls: number; triangles: number; fps: number; quality: Quality };
export type StreetHandle = { dispose(): void; step(dt: number, frames?: number): void; info(): StreetInfo; /** Jump to a point along the Row, in metres. */ go(s: number): void; /** Where my wizard is along the Row. */ at(): number };
export type Makers = { building(id: PlaceId, q: Quality): Building; avatar: MakeAvatar; fx(q: Quality): Fx };
type Later = { at: number; run(): void };

/** Deep violet corners, drawn over the finished picture. */
function vignette() {
  const m = new ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: `varying vec2 vP; void main(){ float d = dot(vP * vec2(.72, .78), vP * vec2(.72, .78)); gl_FragColor = vec4(.09, .03, .20, smoothstep(.45, 1.35, d) * .55); }`,
  });
  const q = new Mesh(new PlaneGeometry(2, 2), m); q.frustumCulled = false; q.renderOrder = 99;
  return q;
}

/** Soft pools of shade that keep everybody's feet on the ground. */
function footing(count: number) {
  const m = new ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position.x, 0., -position.y, 1.); }`,
    fragmentShader: `varying vec2 vP; void main(){ float a = max(0., 1. - length(vP)); gl_FragColor = vec4(.09, .03, .20, a * a * (3. - 2. * a) * .78); }`,
  });
  const mesh = new InstancedMesh(new PlaneGeometry(2, 2), m, count), at = new Matrix4();
  mesh.instanceMatrix.setUsage(DynamicDrawUsage); mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.count = 0;
  return {
    mesh, clear() { mesh.count = 0; },
    put(x: number, z: number, size: number) { if (mesh.count < count) mesh.setMatrixAt(mesh.count++, at.makeScale(size, 1, size).setPosition(x, 0.15, z)); mesh.instanceMatrix.needsUpdate = true; },
  };
}

export async function runStreet(canvas: HTMLCanvasElement, opts: { quality: Quality; reducedMotion: boolean }, make: Makers): Promise<StreetHandle> {
  const q = opts.quality, reduced = opts.reducedMotion, cap = [1, 1.5, 2][q];
  const renderer = new WebGLRenderer({ canvas, antialias: q > 0, powerPreference: "high-performance", stencil: false });
  renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = q === 2; renderer.shadowMap.type = PCFShadowMap;
  renderer.setClearColor(FOG.color);
  const scene = new Scene(); scene.fog = new Fog(new Color(FOG.color), FOG.near, FOG.far);
  const key = new DirectionalLight("#ffc08a", 2.4), rim = new DirectionalLight("#86a0ff", 1.2);
  scene.add(new HemisphereLight("#b9a0ff", "#5a2456", 1.2), key, key.target, rim, rim.target);
  // Phones keep the painted shade under each wizard; a real shadow pass draws everybody twice.
  if (q === 2) { key.castShadow = true; key.shadow.mapSize.setScalar(1536); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03; Object.assign(key.shadow.camera, { left: -9, right: 9, top: 11, bottom: -9, near: 1, far: 46 }); }

  const world: Actor[] = [], spots: Spot[] = [], later: Later[] = [];
  const add = <T extends Actor>(a: T): T => { world.push(a); scene.add(a.object); return a; };
  // Build in slices so the page stays responsive underneath.
  const breathe = () => new Promise<void>((done) => setTimeout(done, 0));
  const sky = add(makeSky(q)); await breathe();
  const ground = add(makeGround(q)); await breathe();
  const houses = add(makeHouses(q)); await breathe();
  add(makeLamps(q, houses.glows)); add(makeSmoke(houses.pots, q)); await breathe();
  add(makeGate(q)); add(makeFlock(q)); await breathe();
  for (const p of PLACES) {
    let building: Building;
    try { building = make.building(p.id, q); } catch (e) { console.error(`The Row: ${p.name} would not open`, e); continue; }
    const d = doorstep(p); building.object.position.set(d.x, 0, d.z); building.object.rotation.y = d.yaw;
    building.object.updateMatrixWorld(true);
    // Shadows are for people; the shops carry their own painted shading.
    building.object.traverse((n) => { if (n instanceof Mesh) n.castShadow = false; });
    const inverse = building.object.matrixWorld.clone().invert();
    spots.push({ id: p.id, building, inverse, bounds: new Box3(new Vector3(-4.7, 0, -7), new Vector3(4.7, p.side ? 8.5 : 13, 0.5)) });
    scene.add(building.object); await breathe();
  }
  const fx = add(make.fx(q)), me = makeMe(make.avatar, q), crowd = makeCrowd(make.avatar, q), veil = vignette(), feet = footing(16);
  scene.add(me.object, crowd.object, feet.mesh, veil);

  let raf = 0, lost = false, gone = false, last = 0, t = reduced ? 3 : 0, idle = 0, ratio = Math.min(cap, window.devicePixelRatio || 1), meter = 16, calm = 0, fps = 60, started = false;
  /** The frame time and sharpness before the first cut, to tell a slow phone from a browser that is simply capped at 30 frames. */
  let first: { ms: number; ratio: number } | null = null, cuts = 0, capped = false, ceiling = ratio;
  const top = ratio, spark = new Vector3(), tmp = new Vector3(), look = new Vector3();
  const awake = () => started && !gone && !lost && !document.hidden;
  const wake = () => { idle = 0; if (!raf && awake()) { last = 0; raf = requestAnimationFrame(loop); } };
  const rig: Rig = makeRig(canvas, {
    reduced, spots, wake,
    onVanish(x, z) { if (!reduced) fx.sparkle(spark.set(x, 1, z), "#c79bff", 22); },
    onArrive(x, z) { if (!reduced) later.push({ at: t + 0.05, run: () => { fx.sparkle(spark.set(x, 1, z), "#8ff0c4", 26); } }); },
    onPoke() { me.actor.play("wave"); },
  });
  const owl = add(makeOwlflight(q, fx, rig.camera));

  let wide = 0, high = 0;
  const fit = () => {
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    if (w === wide && h === high) return;
    wide = w; high = h; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); rig.resize(w, h);
    // Resizing wipes the picture, so draw again before the browser shows it.
    if (started) render();
    wake();
  };
  function advance(dt: number) {
    if (!reduced) t += dt;
    time.value = t;
    for (let i = later.length - 1; i >= 0; i--) if (later[i].at <= t) later.splice(i, 1)[0].run();
    rig.update(dt, t); me.place(rig); me.update(dt, t); crowd.step(dt, t, rig);
    feet.clear(); feet.put(rig.stance.x, rig.stance.z, 0.85); crowd.each(feet.put);
    const eye = rig.camera.position, near = [18, 30, 200][q], place = getState().place;
    for (const s of spots) {
      const p = PLACE_BY_ID[s.id], ahead = p.s - rig.s, on = s.id === place || (ahead > (place ? -13 : -10) && ahead < near);
      s.building.object.visible = on; if (on && ahead < 48) s.building.update(dt, t);
    }
    sky.follow(eye.x, eye.z); ground.near(eye.z); houses.near(-eye.z);
    for (const a of world) a.update(dt, t);
    // the lantern light walks with you, over your shoulder
    const c = streetAt(rig.s), yaw = place ? doorstep(PLACE_BY_ID[place]).yaw : Math.atan2(-c.tx, -c.tz);
    const tilt = place ? 0.62 : 0.95;
    look.set(rig.stance.x, 0.5, rig.stance.z); key.target.position.copy(look);
    tmp.set(Math.sin(yaw + tilt), 0, Math.cos(yaw + tilt)); key.position.copy(look).addScaledVector(tmp, 13); key.position.y = 13.5;
    rim.target.position.copy(look); rim.position.copy(look).addScaledVector(tmp, -14); rim.position.y = 9;
  }
  const render = () => { if (!lost && !gone) renderer.render(scene, rig.camera); };
  function loop(at: number) {
    raf = 0; if (!awake()) return;
    const raw = last ? (at - last) / 1000 : 1 / 60; last = at;
    advance(Math.min(0.05, raw)); render();
    if (raw < 0.25) { meter += (raw * 1000 - meter) * 0.06; fps = 1000 / meter; }
    // Give up pixels before giving up frames, and win them back slowly.
    calm += raw;
    if (!reduced && calm > 1.6) {
      let next = ratio;
      if (capped && first && meter > first.ms * 1.3) { capped = false; first = null; cuts = 0; }
      if (meter > 21 && !capped) {
        first ??= { ms: meter, ratio };
        // Three cuts without a faster frame means pixels were never the problem.
        if (cuts >= 3 && meter > first.ms * 0.9) { next = ceiling = first.ratio; capped = true; }
        else { ceiling = Math.min(ceiling, ratio * 0.97); next = Math.max(Math.min(0.62, top), ratio * 0.86); cuts++; }
      } else if (meter < 17.4 && ratio < ceiling && calm > 6) next = Math.min(ceiling, ratio * 1.1);
      if (next !== ratio) { ratio = next; renderer.setPixelRatio(ratio); render(); meter = Math.min(meter, 20); }
      if (next !== ratio || calm > 6 || meter > 21) calm = 0;
    }
    if (reduced) { idle = rig.busy() || crowd.pending() ? 0 : idle + 1; if (idle > 3) return; }
    raf = requestAnimationFrame(loop);
  }

  function burn(itemId: string, amount: number) {
    const id = getState().place ?? ITEM_BY_ID.get(itemId)?.shop ?? "vault";
    if (reduced) { wake(); return; }
    me.actor.play("cast");
    const d = doorstep(PLACE_BY_ID[id]), here = getState().place !== null, at = new Vector3();
    if (here) at.set(d.x + Math.sin(d.yaw) * 1.5 + Math.cos(d.yaw) * 1.25, 0.15, d.z + Math.cos(d.yaw) * 1.5 - Math.sin(d.yaw) * 1.25);
    else { const c = streetAt(rig.s); at.set(rig.stance.x + c.tx * 2 + c.tz * 1.1, 0.15, rig.stance.z + c.tz * 2 - c.tx * 1.1); }
    const power = Math.min(1.7, 0.75 + Math.log10(Math.max(1000, amount)) * 0.13);
    later.push({ at: t + 0.45, run: () => { fx.sparkle(me.actor.wandTip(tmp), "#4dff9a", 20); fx.burn(at, power); } }, { at: t + 1.9, run: () => me.actor.play("cheer") }, { at: t + 2.2, run: () => fx.sparkle(me.actor.crown(tmp), "#ffc53d", 30) });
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
    info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, fps: Math.round(fps), quality: q }),
    go(s) { rig.jump(s); },
    at: () => rig.s,
    dispose() {
      if (gone) return; gone = true; cancelAnimationFrame(raf); raf = 0;
      offStore(); offStreet(); watcher.disconnect(); rig.dispose();
      document.removeEventListener("visibilitychange", onHide); canvas.removeEventListener("webglcontextlost", onLost); canvas.removeEventListener("webglcontextrestored", onBack);
      for (const s of spots) s.building.dispose(); for (const a of world) a.dispose(); me.dispose(); crowd.dispose(); sweep(veil, [veil.material]); sweep(feet.mesh, [feet.mesh.material]); feet.mesh.dispose();
      key.shadow.map?.dispose(); disposeToys(); renderer.dispose();
      const w = window as Window & { __row?: StreetHandle }; if (w.__row === handle) delete w.__row;
    },
  };
  (window as Window & { __row?: StreetHandle }).__row = handle;
  return handle;
}
