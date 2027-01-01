/** Walking the alley: input, and a camera that behaves as if somebody were operating it. */
import { Box3, MathUtils, Matrix4, PerspectiveCamera, Ray, Raycaster, Vector2, Vector3 } from "three";
import { ITEM_BY_ID, type Slot } from "@/lib/items";
import type { Look } from "@/lib/look";
import { emit, getState, setState } from "@/lib/store";
import { hatRise, stature } from "./crowd";
import { sitter, type Sitting } from "./sitter";
import type { Building } from "./contracts";
import { beside, doorstep, LENGTH, PLACES, PLACE_BY_ID, streetAt, type PlaceId } from "./path";

/** A visit opens just inside the arch. The wizard keeps near the middle, and the camera never strays further than ROOM from it, clear of lamps, walls and stalls. */
const FIRST = 5.8, LAST = LENGTH - 15, LANE = 0.4, ROOM = 2.8, LOOK = 1;
export type Spot = { id: PlaceId; building: Building; inverse: Matrix4; bounds: Box3 };
/** Where my wizard is and what it should be doing. Filled in by the rig every frame. */
export type Stance = { x: number; z: number; yaw: number; speed: number };
export type Rig = {
  s: number; camera: PerspectiveCamera; stance: Stance;
  update(dt: number, t: number): void; resize(w: number, h: number): void;
  /** Jump straight to a point along the alley. */ jump(s: number): void; /** Back to how a visit opens, standing at this point. */ rest(s: number, high: boolean): void; /** Whether the view is still under the arch, or on its way in. */ high(): boolean;
  /** What the lens is looking at: metres away, and how shallow. */ lens: { distance: number; depth: number };
  /** 0 out in the lane, 1 at a shop door or in the wizard builder. */ closeness(): number;
  /** A burn: the camera leans in, then the pop jolts it. */ punch(power: number): void;
  sync(): void; busy(): boolean; dispose(): void;
};
type Pose = { eye: Vector3; aim: Vector3 };
type Options = { reduced: boolean; spots: Spot[]; wake(): void; onVanish(x: number, z: number): void; onArrive(x: number, z: number): void; onPoke(): void; /** Did the tap land on somebody nearer than `limit`? */ onTap(ray: Ray, limit: number): boolean; onTalk(): void };
/** How close a portrait comes, from 0 head to foot to 1 head and shoulders: by what is being tried on, and by the part of the wizard being chosen. */
const TRYING: Record<Slot, number> = { hat: 0.86, scarf: 0.74, guild: 0.6, wand: 0.38, robe: 0, pet: 0.12 }, OPENING = 0.42;
/** Never back into what stands along the far wall. */
const BACK = 6.7;
const CLOSE: Record<keyof Look, number> = { face: 1, skin: 0.96, hair: 0.92, hairColor: 0.92, robe: 0.1, body: 0 };
/** The same by the tab that is open, until something in it is chosen. */
const TAB: Record<Sitting, number> = { face: 1, hair: 0.92, shape: 0, clothes: 0.2 };
const smooth = (a: number, b: number, x: number) => MathUtils.smoothstep(x, a, b);
/** A hand that is never quite still: slow drift with a little life in it, -1 to 1. */
const sway = (t: number, n: number) => 0.55 * Math.sin(t * 0.47 + n * 2.4) + 0.3 * Math.sin(t * 1.13 + n * 5.1) + 0.15 * Math.sin(t * 2.71 + n * 9.7);

export function makeRig(canvas: HTMLCanvasElement, o: Options): Rig {
  const camera = new PerspectiveCamera(58, 0.5, 0.25, 420), stance: Stance = { x: 0, z: 0, yaw: Math.PI, speed: 0 };
  let W = 390, H = 780, tall = 1, v = 0, goal: number | null = null, turn = 0, shift = 0, restYaw = Math.PI, clock = 0;
  let place: PlaceId | null = null, close = false, trying: string | null = null;
  /** Until somebody steps in, the camera waits under the arch. */
  let perched = false, crane = false, trail = FIRST, pace = 0, roll = 0, /** Which way the camera faces, and how far round a drag or the arrow keys have turned it. */ head = Math.PI, looking = 0, /** 1 while walking back towards the gate. */ retreat = 0, /** Where a dragging finger wants the wizard. */ hand: number | null = null, held = 0, pull = 0, lean = 0, leanBy = 0, leanAt = 99, step = 0;
  const flight = { on: false, u: 0, time: 1, s0: 0, s1: 0, lift: 0, bow: 0 }, lens = { distance: 8, depth: 0.3 }, ahead = new Vector3();
  const from: Pose = { eye: new Vector3(), aim: new Vector3() }, now: Pose = { eye: new Vector3(), aim: new Vector3() }, lane: Pose = { eye: new Vector3(), aim: new Vector3() }, near: Pose = { eye: new Vector3(), aim: new Vector3() };
  const keys = new Set<string>(), ray = new Raycaster(), local = new Ray(), hit = new Vector3(), ndc = new Vector2();
  const drag = { id: -1, x: 0, y: 0, x0: 0, y0: 0, at: 0, moved: false, axis: 0 };
  let mouse = false, mx = 0, my = 0;
  /** The portrait: how close it is wanted and how close it is, and how much of it there is over the view of the shop. */
  let chosen = getState().me?.look, zoom = OPENING, near1 = OPENING, sitting = 0, /** How far the hat stands up, and whether it is what we are looking at. */ rise = hatRise(), hatted = 0;

  const rig: Rig = { s: FIRST, camera, stance, update, resize, jump, rest, high: () => perched || crane, sync, busy, dispose, lens, closeness: () => shift, punch };

  /** The way the lane runs from here, turned a little towards the next shop front so that it opens up as you come. */
  const leaning = (s: number) => { let g = 0; for (const k of PLACES) if (k.side) { const d = k.s - s; g += k.side * smooth(-1, 3.5, d) * (1 - smooth(8, 14, d)); } return g; };
  function facing(s: number) {
    const a = streetAt(s + 9), b = streetAt(s - 2);
    return Math.atan2(a.x - b.x, a.z - b.z) - leaning(s) * (0.1 + 0.16 * tall) - looking - retreat * 0.62;
  }
  /** Close behind my wizard and a little above the shoulder. */
  function lanePose(s: number, p: Pose) {
    const c = streetAt(s), me = beside(s, LANE), fx = Math.sin(head), fz = Math.cos(head), right = fz * c.tx - fx * c.tz;
    // Turned across the lane, the camera comes in close rather than back into a wall, and it leaves the shopkeepers more room still.
    let room = ROOM; for (const k of PLACES) if (k.side) room = Math.min(room, ROOM - 1 + Math.min(1, Math.abs(k.s - s + 2) / 3.5));
    const back = Math.min(MathUtils.lerp(4.4, 3.75, tall) + retreat * 1.5, (room + Math.sign(right) * LANE) / Math.max(0.05, Math.abs(right)), /* never back under the arch */ (s - 1.2) / Math.max(0.2, fx * c.tx + fz * c.tz)), off = leaning(s) * 0.26 + 0.1, y = MathUtils.lerp(1.95, 2.05, tall);
    p.eye.set(me.x - fx * back - fz * off, y, me.z - fz * back + fx * off);
    p.aim.set(p.eye.x + fx * 10, y + MathUtils.lerp(0, -0.85, tall), p.eye.z + fz * 10);
  }
  const board = new Vector3(), sat: Pose = { eye: new Vector3(), aim: new Vector3() };
  /** The part of the picture the page leaves clear, from the top, as shares of its height. Soot hangs a little way down from the top bar. */
  const clear = () => [MathUtils.lerp(0.13, Math.min(0.24, MathUtils.lerp(152, 138, near1) / H), tall), MathUtils.lerp(0.87, 0.435, tall)] as const;
  /** What a portrait shows, top and bottom in metres: everybody head to foot, hat and all, or a head with its eyes a little above the middle. */
  function subject(out: { top: number; low: number }) {
    const k = 1 - (1 - near1) ** 2, high = stature(), /** Room for arms thrown up after a burn. */ cheer = getState().builder ? 0 : 0.5 * Math.min(1, lean), eyes = high - 0.125, half = MathUtils.lerp(0.28, 0.216, tall);
    out.top = MathUtils.lerp(high + rise + 0.07, Math.max(eyes + half * 0.9, high + 0.05 + rise * hatted), k) + cheer; out.low = MathUtils.lerp(-0.04, eyes - half * 1.1, k);
    return out;
  }
  const show = { top: 2, low: 0 };
  /** Fills the clear part of the picture with it. Where there is no room to stand back any further, focal() has already widened the lens. */
  function portrait(p: Pose, x: number, z: number, yaw: number) {
    const [t, b] = clear(), { top, low } = subject(show), half = Math.tan(MathUtils.degToRad(camera.fov / 2)), far = Math.min(BACK, (top - low) / ((b - t) * 2 * half)), y = MathUtils.lerp(1.45, (top + low) / 2 + 0.05, smooth(0, 0.6, near1));
    p.eye.set(x + Math.sin(yaw) * far, y, z + Math.cos(yaw) * far);
    // Tilted so that the top lands on its line, whatever happens to the feet. The picture is slid up by 19% of its height on a phone, see frame().
    const up = Math.atan2(top - y, far), off = Math.atan((1 - 2 * (t + 0.19 * (W < H ? 1 : 0))) * half); p.aim.set(x, y + Math.tan(up - off) * far, z);
  }
  function nearPose(p: Pose) {
    const wide = 1 - tall;
    if (place) {
      const d = doorstep(PLACE_BY_ID[place]), b = o.spots.find((x) => x.id === place)?.building, side = PLACE_BY_ID[place].side, room = side ? MathUtils.lerp(7.9, 6.2, tall) : MathUtils.lerp(11, 9.5, tall), sign = b?.focus.sign;
      const back = MathUtils.clamp((b?.focus.distance ?? 9) * 0.78, 5.6, room) + (sign && side ? sign.back * 0.5 * tall : 0), /* The bank's sheet is the tallest: on a phone only head and shoulders fit above it, with the furnace behind. */ far = side ? back : MathUtils.lerp(back, 4.6, tall), yaw = d.yaw + (side || 1) * (sign ? MathUtils.lerp(0.16, sign.turn, tall) : 0.16);
      const sx = d.x + Math.sin(d.yaw) * 1.1, sz = d.z + Math.cos(d.yaw) * 1.1;
      // On a phone, half a pace towards the shopkeeper, or towards the fire while something burns, so that both are in the picture.
      const by = MathUtils.lerp(side * 0.5, 0.5, Math.min(1, lean)) * tall, bx = Math.cos(d.yaw) * by, bz = -Math.sin(d.yaw) * by;
      p.eye.set(sx + bx + Math.sin(yaw) * far, side ? 1.75 + far * 0.08 : MathUtils.lerp(1.75 + far * 0.08, 1.25, tall), sz + bz + Math.cos(yaw) * far);
      p.aim.set(sx + bx, 1.45 + far * 0.1 * wide + wide * 0.1 + tall * (side ? -0.15 : -0.05), sz + bz);
      if (sign && b) {
        // Solve for the tilt that sets the top of the name board just under the address bar. The picture is slid up by 19% of its height, see frame().
        b.object.updateWorldMatrix(true, false); b.object.localToWorld(board.set(sign.x, sign.y, sign.z));
        p.aim.x = MathUtils.lerp(p.aim.x, board.x, 0.3 * tall); p.aim.z = MathUtils.lerp(p.aim.z, board.z, 0.3 * tall);
        const line = (W < H ? Math.min(0.24, 142 / H) + 0.19 : Math.min(0.2, 108 / H)), up = Math.atan2(board.y - p.eye.y, Math.hypot(board.x - p.eye.x, board.z - p.eye.z)), off = Math.atan((1 - 2 * line) * Math.tan(MathUtils.degToRad(camera.fov / 2)));
        const y = p.eye.y + Math.tan(up - off) * Math.hypot(p.aim.x - p.eye.x, p.aim.z - p.eye.z); p.aim.y = Math.max(y, MathUtils.lerp(p.aim.y, y, tall));
        // A tall sign must never push my wizard down behind the sheet: keep their belt above its edge.
        if (W < H) { const flat = Math.hypot(p.aim.x - p.eye.x, p.aim.z - p.eye.z), belt = Math.atan2(0.62 - p.eye.y, Math.hypot(sx - p.eye.x, sz - p.eye.z)); p.aim.y = Math.min(p.aim.y, p.eye.y + Math.tan(belt + Math.atan(0.24 * Math.tan(MathUtils.degToRad(camera.fov / 2)))) * flat); }
      }
      // Something being tried on, the builder and a burn are about the person, not the shop.
      if (sitting > 0.001) { portrait(sat, sx, sz, d.yaw + (side || 1) * 0.24); const k = Math.min(1, lean) * 0.5 * tall, x = Math.cos(d.yaw) * k, z = -Math.sin(d.yaw) * k; sat.eye.x += x; sat.eye.z += z; sat.aim.x += x; sat.aim.z += z; p.eye.lerp(sat.eye, sitting); p.aim.lerp(sat.aim, sitting); }
    } else { const c = streetAt(rig.s); portrait(p, stance.x, stance.z, Math.atan2(-c.tx, -c.tz) + 0.14); }
    // The shot goes on breathing after it lands: a slow push in.
    if (!o.reduced) p.eye.lerp(p.aim, 0.05 * (1 - Math.exp(-held / 6)));
  }
  /** Eases the portrait towards what is being chosen. A burn draws the camera in as well. */
  function sit(dt: number) {
    const st = getState(), item = st.trying ? ITEM_BY_ID.get(st.trying) : undefined, want = st.builder ? zoom : item ? TRYING[item.slot] : lean > 0.01 ? 0.08 : near1, k = dt === 0 || o.reduced ? 1 : 1 - Math.exp(-dt * 3);
    near1 += (want - near1) * (dt === 0 || o.reduced ? 1 : 1 - Math.exp(-dt * 5)); rise += (hatRise() - rise) * k; hatted += ((item?.slot === "hat" ? 1 : 0) - hatted) * k; sitting += ((st.builder || item ? 1 : Math.min(0.85, lean * 0.8)) - sitting) * k;
  }
  /** The first view: from under the arch, with the lit lane running away ahead. */
  function perchPose(p: Pose) {
    const e = streetAt(-3.4), g = streetAt(18), drift = clock * 0.05;
    p.eye.set(e.x + Math.sin(drift) * 0.25, 2.7 + Math.sin(drift * 1.3) * 0.1, e.z); p.aim.set(g.x, 3 - tall * 0.6, g.z);
  }
  const waiting = () => !o.reduced && !close && canvas.closest("[inert]") !== null;
  function punch(power: number) { if (!o.reduced) { leanBy = Math.min(1.2, power); leanAt = 0; } }
  function begin(s1: number) {
    const ds = Math.abs(s1 - rig.s); v = 0; goal = hand = null; turn = looking = retreat = 0; crane = false; held = 0;
    if (o.reduced) { rig.s = s1; flight.on = false; settle(); o.wake(); return; }
    from.eye.copy(now.eye); from.aim.copy(now.aim); trail = s1;
    Object.assign(flight, { on: true, u: 0, time: MathUtils.clamp(1.45 + ds * 0.03, 1.45, 3.4), s0: rig.s, s1, lift: Math.min(3.4, ds * 0.06), bow: place && PLACE_BY_ID[place].side ? -PLACE_BY_ID[place].side * 0.8 : 0.5 });
    if (ds > 14) emit({ type: "sound", name: "whoosh" });
    o.wake();
  }
  const tabbed = () => { const part = sitter.part(); return part ? TAB[part] : OPENING; };
  sitter.listen(() => { if (getState().builder) { zoom = tabbed(); o.wake(); } });
  /** Follow the store. HTML and taps both go through here. */
  function sync() {
    const st = getState(), c = st.builder || st.place !== null;
    const look = st.me?.look;
    if (look && look !== chosen) {
      // Several parts at once is somebody else altogether, so look at them the way the open tab does.
      const parts = chosen && st.builder ? (Object.keys(CLOSE) as (keyof Look)[]).filter((k) => look[k] !== chosen?.[k]) : []; chosen = look;
      if (parts.length) zoom = parts.length > 1 ? tabbed() : CLOSE[parts[0]];
    }
    if (st.trying !== trying) { trying = st.trying; held = Math.max(held, 1.2); }
    if (st.place === place && c === close) return;
    const was = place; place = st.place; close = c; zoom = st.builder ? tabbed() : OPENING; if (st.builder) near1 = OPENING;
    begin(place ? Math.min(LAST, PLACE_BY_ID[place].s - (PLACE_BY_ID[place].side ? 1.5 : 0)) : was ? Math.min(LAST, PLACE_BY_ID[was].s - 1.5) : rig.s);
  }
  function placeMe(dt: number) {
    let gx: number, gz: number, rest: number;
    if (place) { const d = doorstep(PLACE_BY_ID[place]); gx = d.x + Math.sin(d.yaw) * 1.1; gz = d.z + Math.cos(d.yaw) * 1.1; rest = d.yaw + turn; }
    else {
      const p = beside(rig.s, LANE), c = streetAt(rig.s); gx = p.x; gz = p.z;
      if (flight.on && flight.s0 !== flight.s1) { gx = stance.x; gz = stance.z; }
      rest = close ? Math.atan2(now.eye.x - stance.x, now.eye.z - stance.z) + turn : v < -0.4 ? Math.atan2(-c.tx, -c.tz) : Math.atan2(c.tx, c.tz);
    }
    const dx = gx - stance.x, dz = gz - stance.z, d = Math.hypot(dx, dz);
    if (d > 8 || dt === 0 || o.reduced) {
      if (dt > 0 && d > 8) { o.onVanish(stance.x, stance.z); o.onArrive(gx, gz); }
      stance.x = gx; stance.z = gz; stance.speed = 0; restYaw = rest;
    } else {
      const step = Math.min(d, (Math.abs(v) * 1.2 + 3.4) * dt), moving = d > 0.02 ? step / dt : 0;
      if (d > 1e-4) { stance.x += (dx / d) * step; stance.z += (dz / d) * step; }
      stance.speed += (moving - stance.speed) * Math.min(1, dt * 12);
      if (stance.speed < 0.08) stance.speed = 0;
      if (d > 0.03 && moving > 0.5) restYaw = Math.atan2(dx, dz); else if (stance.speed < 0.5) restYaw = rest;
    }
    const turnBy = Math.atan2(Math.sin(restYaw - stance.yaw), Math.cos(restYaw - stance.yaw));
    stance.yaw += turnBy * (dt === 0 || o.reduced ? 1 : 1 - Math.exp(-dt * 9));
  }
  /** A wide lens out in the lane, a plainer one at a shop, and a long one for a portrait. A burn on a phone needs the plainer one, as there is no room to stand back. */
  function focal() {
    const [t, b] = clear(), { top, low } = subject(show), need = MathUtils.radToDeg(2 * Math.atan((top - low) / ((b - t) * 2 * (BACK - 0.02)))), sat = Math.max(MathUtils.lerp(32, 42, tall), need);
    const shop = MathUtils.lerp(MathUtils.lerp(45, 61, tall), sat, sitting), want = MathUtils.lerp(MathUtils.lerp(50, 66, tall), shop, shift);
    if (Math.abs(want - camera.fov) > 1e-3) { camera.fov = want; camera.updateProjectionMatrix(); }
  }
  /** Where the lens should be focused, eased there the way a focus puller would. */
  function pullFocus(dt: number) {
    const me = Math.hypot(now.eye.x - stance.x, now.eye.y - stature() + 0.15, now.eye.z - stance.z), look = getState().hover;
    let want = me, depth = 0.34;
    if (perched || crane) { want = MathUtils.lerp(me, 18, perched ? 1 : 1 - smooth(0.45, 0.95, flight.u)); depth = 0.4; }
    else if (close) {
      // Land on the shop front, then find the wizard.
      depth = MathUtils.lerp(0.8, place ? 0.95 : 0.8, 1 - sitting); if (place && held < 0.75 && sitting < 0.5) want = me + (PLACE_BY_ID[place].side ? 2.2 : 7);
      if (lean > 0.05) want = me - 0.2;
    } else if (look) { const p = PLACE_BY_ID[look], d = doorstep(p); want = Math.hypot(now.eye.x - d.x, now.eye.y - 2, now.eye.z - d.z); }
    const k = dt === 0 || o.reduced ? 1 : 1 - Math.exp(-dt * 3.2);
    pull = dt === 0 ? want : pull + (want - pull) * k; lens.distance = pull; lens.depth += (depth - lens.depth) * k;
  }
  function frame(dt = 0) {
    camera.position.copy(now.eye); ahead.copy(now.aim);
    if (!o.reduced) {
      // Handheld, a touch livelier on the move; footsteps come through the operator's arms.
      const life = perched || crane ? 0.4 : 0.8 + Math.min(1, Math.abs(pace) / 6) * 0.7, bob = Math.min(1, stance.speed / 5) * (close ? 0 : 1), far = now.eye.distanceTo(now.aim);
      step += dt * (4 + stance.speed * 1.1);
      camera.position.x += sway(clock, 1) * 0.045 * life; camera.position.y += sway(clock, 2) * 0.032 * life + Math.sin(step * 2) * 0.012 * bob;
      ahead.x += sway(clock * 1.2, 3) * 0.0042 * far * life; ahead.y += sway(clock * 1.1, 4) * 0.0036 * far * life;
      const jolt = Math.exp(-Math.max(0, leanAt - 1.55) * 7) * (leanAt > 1.55 ? 1 : 0) * leanBy;
      if (jolt > 0.004) { camera.position.y += Math.sin(leanAt * 71) * 0.022 * jolt; ahead.x += Math.sin(leanAt * 57) * 0.03 * jolt; }
    }
    camera.lookAt(ahead);
    if (!o.reduced) camera.rotateZ(roll + sway(clock * 0.8, 6) * 0.0028);
    pullFocus(dt);
    // Slide the picture out from under the sheet (phones) or the side panel (wide screens).
    const k = shift, portrait = W < H;
    if (k > 0.001) camera.setViewOffset(W, H, portrait ? 0 : W * 0.2 * k, portrait ? H * 0.19 * k : 0, W, H); else if (camera.view?.enabled) camera.clearViewOffset();
    camera.updateMatrixWorld();
  }
  function settle() {
    placeMe(0); sit(0); shift = close ? 1 : 0; trail = rig.s; pace = roll = looking = retreat = 0; head = facing(trail); hand = null; focal(); perched = waiting(); crane = false;
    const p = close ? near : lane; if (close) { nearPose(near); stance.yaw = place ? stance.yaw : Math.atan2(near.eye.x - stance.x, near.eye.z - stance.z); } else if (perched) perchPose(lane); else lanePose(rig.s, lane);
    now.eye.copy(p.eye); now.aim.copy(p.aim); frame();
  }
  function jump(s: number) { rig.s = MathUtils.clamp(s, FIRST, LAST); v = 0; goal = null; flight.on = false; settle(); if (perched) { perched = false; lanePose(rig.s, lane); now.eye.copy(lane.eye); now.aim.copy(lane.aim); held = -1; frame(); } o.wake(); }

  function rest(s: number, high: boolean) {
    rig.s = s; v = 0; goal = null; flight.on = false; held = 0; settle();
    // Somebody who stepped in meanwhile still gets the way in from the arch.
    if (high && !close && !perched) { perched = true; perchPose(lane); now.eye.copy(lane.eye); now.aim.copy(lane.aim); frame(); }
  }

  function update(dt: number, t: number) {
    clock = t; leanAt += dt;
    lean = leanAt < 9 ? leanBy * smooth(0, 1.5, leanAt) * (1 - smooth(3, 5.6, leanAt)) : 0; sit(dt); focal();
    const wait = waiting() && held >= 0;
    if (wait !== perched && !close) {
      perched = wait;
      from.eye.copy(now.eye); from.aim.copy(now.aim); trail = rig.s; crane = true; v = 0; goal = null;
      Object.assign(flight, { on: true, u: 0, time: wait ? 3.2 : 3.8, s0: rig.s, s1: rig.s, lift: 0, bow: 0 });
    } else if (close) perched = false;
    // Anybody who wants to walk already need not sit through the shot.
    if (crane && !perched && (keys.size > 0 || (drag.id >= 0 && drag.moved) || goal !== null)) flight.time = Math.max(0.9, flight.time - dt * 9);
    const speed = dt > 0 && !flight.on && !close ? v : 0; pace += (speed - pace) * (1 - Math.exp(-dt * 2.6));
    { const p = streetAt(trail), q = streetAt(trail + 5), bend = p.tx * q.tz - p.tz * q.tx; roll += ((close ? 0 : bend * pace * 0.012) - roll) * (1 - Math.exp(-dt * 2.2)); }
    if (!close && !flight.on && !perched) {
      const push = (keys.has("on") ? 1 : 0) - (keys.has("back") ? 1 : 0);
      if (push) { goal = null; v += (push * (keys.has("shift") ? 11 : 6) - v) * Math.min(1, dt * 6); }
      else if (goal !== null) { const d = goal - rig.s; if (Math.abs(d) < 0.08) { goal = null; v = 0; } else v += (MathUtils.clamp(d * 2.2, -6, 6) - v) * Math.min(1, dt * 7); }
      else if (hand !== null) v += (MathUtils.clamp((hand - rig.s) * 9, -8, 8) - v) * Math.min(1, dt * 12);
      else v *= Math.exp(-dt * (o.reduced ? 60 : 2.7));
      // A look around lasts until the walk goes on, and the camera swings wide of somebody coming back towards it.
      const round = (keys.has("right") ? 1 : 0) - (keys.has("left") ? 1 : 0);
      if (round) looking = MathUtils.clamp(looking + round * dt * 1.5, -LOOK, LOOK); else if (drag.id < 0 || !drag.axis) looking *= Math.exp(-dt * Math.min(1.1, Math.abs(v) * 0.4));
      if (!o.reduced) retreat += ((v < -0.8 ? 1 : 0) - retreat) * (1 - Math.exp(-dt * 1.7));
      if (Math.abs(v) < 0.02) v = 0;
      rig.s += v * dt;
      if (rig.s < FIRST || rig.s > LAST) { rig.s = MathUtils.clamp(rig.s, FIRST, LAST); v = 0; }
    }
    if (flight.on) {
      flight.u = Math.min(1, flight.u + dt / flight.time);
      const u = flight.u, e = u * u * u * (u * (u * 6 - 15) + 10);
      if (crane) {
        // In under the arch and down to my wizard's shoulder.
        if (perched) perchPose(lane); else lanePose(rig.s, lane);
        now.eye.lerpVectors(from.eye, lane.eye, smooth(0, 1, u)); now.aim.lerpVectors(from.aim, lane.aim, e);
        if (u >= 1) { flight.on = false; crane = false; }
      } else {
      rig.s = MathUtils.lerp(flight.s0, flight.s1, smooth(0, 1, Math.min(1, u * 1.12))); head = facing(rig.s);
      lanePose(rig.s, lane);
      const far = Math.abs(flight.s1 - flight.s0) > 6, leave = far ? smooth(0, 0.42, u) : 0;
      if (close) nearPose(near); else { near.eye.copy(lane.eye); near.aim.copy(lane.aim); }
      const land = far ? smooth(0.5, 1, u) : e;
      now.eye.lerpVectors(from.eye, lane.eye, leave).lerp(near.eye, land); now.aim.lerpVectors(from.aim, lane.aim, leave).lerp(near.aim, land);
      // Out to one side and up a little, so the shop turns into view instead of just growing.
      const arc = Math.sin(Math.PI * u) ** 2; now.eye.y += arc * flight.lift;
      if (close) { const c = streetAt(rig.s); now.eye.x -= c.tz * flight.bow * arc; now.eye.z += c.tx * flight.bow * arc; }
      if (u >= 1) { flight.on = false; held = 0; }
      }
    } else {
      // The operator walks a pace or two behind, and turns the head a little sooner than the feet.
      if (held >= 0 && close) held += dt;
      trail += (rig.s - trail) * (o.reduced ? 1 : 1 - Math.exp(-dt * 11)); trail = MathUtils.clamp(trail, rig.s - 0.55, rig.s + 0.4);
      const by = facing(trail) - head; head += Math.atan2(Math.sin(by), Math.cos(by)) * (o.reduced ? 1 : 1 - Math.exp(-dt * 9));
      const p = close ? near : lane; if (close) nearPose(near); else if (perched) perchPose(lane); else lanePose(trail, lane);
      const k = o.reduced ? 1 : 1 - Math.exp(-dt * (close ? 5 : 14)); now.eye.lerp(p.eye, k); now.aim.lerp(p.aim, k);
    }
    placeMe(dt);
    shift += ((close ? 1 : 0) - shift) * (o.reduced ? 1 : 1 - Math.exp(-dt * 2.8));
    frame(dt);
    if (mouse) { mouse = false; const id = pick(mx, my); if (id !== getState().hover) { setState({ hover: id }); canvas.style.cursor = id ? "pointer" : ""; } }
  }
  function aimAt(x: number, y: number) { const r = canvas.getBoundingClientRect(); ndc.set(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2); ray.setFromCamera(ndc, camera); }
  /** Distance along the ray to the paving, or Infinity. */
  const ground = () => { const { origin, direction } = ray.ray; return direction.y < -1e-3 ? -origin.y / direction.y : Infinity; };
  function pick(x: number, y: number): PlaceId | null {
    aimAt(x, y);
    let best = ground() - 0.4, id: PlaceId | null = null;
    for (const s of o.spots) {
      if (!s.building.object.visible) continue;
      local.copy(ray.ray).applyMatrix4(s.inverse);
      if (local.intersectBox(s.bounds, hit)) { const d = hit.distanceTo(local.origin); if (d < best && d < 60) { best = d; id = s.id; } }
    }
    return id;
  }
  function tap(x: number, y: number) {
    aimAt(x, y);
    // my own wizard first
    if (ray.ray.distanceSqToSegment(hit.set(stance.x, 0.3, stance.z), board.set(stance.x, stature(), stance.z)) < 0.14) { o.onPoke(); return; }
    if (o.onTap(ray.ray, ground())) { emit({ type: "sound", name: "tap" }); o.wake(); return; }
    const id = pick(x, y);
    if (id) { emit({ type: "sound", name: "tap" }); if (id !== place) setState({ place: id }); return; }
    if (close) return;
    aimAt(x, y); const d = ground(); if (d > 70) return;
    ray.ray.at(d, hit); goal = MathUtils.clamp(-hit.z, FIRST, LAST);
    if (o.reduced) { rig.s = goal; goal = null; }
  }
  const down = (e: PointerEvent) => {
    if (drag.id >= 0 || e.button > 0) return;
    Object.assign(drag, { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, at: e.timeStamp, moved: false, axis: 0 });
    canvas.setPointerCapture(e.pointerId); if (!close) { goal = null; v *= 0.3; } o.wake();
  };
  const move = (e: PointerEvent) => {
    if (e.pointerId !== drag.id) { if (e.pointerType === "mouse") { mouse = true; mx = e.clientX; my = e.clientY; o.wake(); } return; }
    const tx = e.clientX - drag.x0, ty = e.clientY - drag.y0;
    if (!drag.moved) { if (Math.hypot(tx, ty) < 9) return; drag.moved = true; drag.axis = Math.abs(tx) > Math.abs(ty) ? 1 : 0; drag.x = e.clientX; drag.y = e.clientY; drag.at = e.timeStamp; return; }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY; drag.at = e.timeStamp;
    if (close) turn += dx * 0.012;
    // Up and down walks, sideways looks round.
    else if (!flight.on) { if (drag.axis) looking = MathUtils.clamp(looking - dx * (1.7 / Math.min(W, 760)), -LOOK, LOOK); else { hand = MathUtils.clamp((hand ?? rig.s) - dy * (15 / Math.max(420, Math.min(H, 900))), FIRST, LAST); if (o.reduced) rig.s = hand; } }
    o.wake();
  };
  const up = (e: PointerEvent) => {
    if (e.pointerId !== drag.id) return;
    drag.id = -1; hand = null;
    if (e.type === "pointercancel") v = 0;
    else if (!drag.moved) { if (e.timeStamp - drag.at < 600) tap(e.clientX, e.clientY); }
    else if (o.reduced || e.timeStamp - drag.at > 90) v = 0;
    o.wake();
  };
  const leave = () => { if (getState().hover) setState({ hover: null }); canvas.style.cursor = ""; };
  const wheel = (e: WheelEvent) => {
    e.preventDefault(); if (crane && !perched) flight.time = Math.max(0.9, flight.time * 0.8); if (close || flight.on) return;
    const raw = (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * (e.deltaMode === 1 ? 30 : e.deltaMode === 2 ? 400 : 1), d = MathUtils.clamp(raw, -160, 160);
    goal = null; if (o.reduced) rig.s = MathUtils.clamp(rig.s + d * 0.016, FIRST, LAST); else v = MathUtils.clamp(v + d * 0.044, -14, 14);
    o.wake();
  };
  const KEY: Record<string, string> = { ArrowUp: "on", w: "on", ArrowDown: "back", s: "back", ArrowLeft: "left", a: "left", ArrowRight: "right", d: "right", Shift: "shift" };
  const typing = (n: EventTarget | null) => n instanceof HTMLElement && (n.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(n.tagName) || n.closest("[role=dialog],[role=radiogroup],[role=tablist],[role=slider],[role=listbox]") !== null);
  const keydown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || typing(e.target) || close || canvas.closest("[inert]")) return;
    if (e.key === "Enter" && e.target === canvas) { // the nearest door
      const d = PLACES.reduce((a, b) => (Math.abs(b.s - rig.s - 4) < Math.abs(a.s - rig.s - 4) ? b : a)); setState({ place: d.id }); return;
    }
    if (e.key.toLowerCase() === "t") { o.onTalk(); return; }
    const k = KEY[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (!k) return;
    keys.add(k); if (k !== "shift") e.preventDefault(); o.wake();
  };
  const keyup = (e: KeyboardEvent) => { const k = KEY[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (k) keys.delete(k); };
  const blur = () => keys.clear();
  function resize(w: number, h: number) {
    W = w; H = h; const a = w / h; tall = 1 - smooth(0.6, 1.35, a);
    camera.aspect = a; camera.clearViewOffset(); focal(); camera.updateProjectionMatrix(); frame();
  }
  function busy() { return flight.on || keys.size > 0 || v !== 0 || goal !== null || stance.speed > 0; }
  canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move); canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("pointerleave", leave); canvas.addEventListener("wheel", wheel, { passive: false });
  window.addEventListener("keydown", keydown); window.addEventListener("keyup", keyup); window.addEventListener("blur", blur);
  function dispose() {
    sitter.listen(null);
    canvas.removeEventListener("pointerdown", down); canvas.removeEventListener("pointermove", move); canvas.removeEventListener("pointerup", up); canvas.removeEventListener("pointercancel", up);
    canvas.removeEventListener("pointerleave", leave); canvas.removeEventListener("wheel", wheel);
    window.removeEventListener("keydown", keydown); window.removeEventListener("keyup", keyup); window.removeEventListener("blur", blur);
  }
  place = getState().place; close = getState().builder || place !== null;
  if (place) rig.s = Math.min(LAST, PLACE_BY_ID[place].s - 1.5);
  settle();
  return rig;
}
