/** Walking the Row: input, the third-person camera and the flights to shop doors. */
import { Box3, MathUtils, Matrix4, PerspectiveCamera, Ray, Raycaster, Vector2, Vector3 } from "three";
import { emit, getState, setState } from "@/lib/store";
import type { Building } from "./contracts";
import { beside, doorstep, LENGTH, PLACES, PLACE_BY_ID, streetAt, type PlaceId } from "./path";

const FIRST = -5, LAST = LENGTH - 15, LANE = 1.35;
export type Spot = { id: PlaceId; building: Building; inverse: Matrix4; bounds: Box3 };
/** Where my wizard is and what it should be doing. Filled in by the rig every frame. */
export type Stance = { x: number; z: number; yaw: number; speed: number };
export type Rig = {
  s: number; camera: PerspectiveCamera; stance: Stance;
  update(dt: number, t: number): void; resize(w: number, h: number): void;
  /** Jump straight to a point along the Row. */ jump(s: number): void;
  sync(): void; busy(): boolean; dispose(): void;
};
type Pose = { eye: Vector3; aim: Vector3 };
type Options = { reduced: boolean; spots: Spot[]; wake(): void; onVanish(x: number, z: number): void; onArrive(x: number, z: number): void; onPoke(): void };
const smooth = (a: number, b: number, x: number) => MathUtils.smoothstep(x, a, b);

export function makeRig(canvas: HTMLCanvasElement, o: Options): Rig {
  const camera = new PerspectiveCamera(58, 0.5, 0.25, 420), stance: Stance = { x: 0, z: 0, yaw: Math.PI, speed: 0 };
  let W = 390, H = 780, tall = 1, v = 0, goal: number | null = null, turn = 0, shift = 0, restYaw = Math.PI, clock = 0;
  let place: PlaceId | null = null, close = false;
  const flight = { on: false, u: 0, time: 1, s0: 0, s1: 0, lift: 0 };
  const from: Pose = { eye: new Vector3(), aim: new Vector3() }, now: Pose = { eye: new Vector3(), aim: new Vector3() }, lane: Pose = { eye: new Vector3(), aim: new Vector3() }, near: Pose = { eye: new Vector3(), aim: new Vector3() };
  const keys = new Set<string>(), ray = new Raycaster(), local = new Ray(), hit = new Vector3(), ndc = new Vector2();
  const drag = { id: -1, x: 0, y: 0, x0: 0, y0: 0, at: 0, moved: false, axis: 0 };
  let mouse = false, mx = 0, my = 0;

  const rig: Rig = { s: FIRST, camera, stance, update, resize, jump, sync, busy, dispose };

  function lanePose(s: number, p: Pose) {
    const intro = MathUtils.clamp((4 - s) / 9, 0, 1), back = 7.4 + intro * 4.8, a = streetAt(s + 10);
    // lean across the lane so the next shop front turns towards us
    let glance = 0;
    for (const k of PLACES) if (k.side) { const d = k.s - s; glance += k.side * smooth(-1.5, 3, d) * (1 - smooth(10, 17, d)); }
    // Aim along the lane, then turn a little towards the shop, keeping my wizard inside the frame.
    const me = beside(s, LANE), b = streetAt(s - 3); let fx = a.x - b.x, fz = a.z - b.z; const n = Math.hypot(fx, fz); fx /= n; fz /= n;
    const off = -0.2 - glance * 1.4, turnTo = glance * (1.4 + tall * (glance < 0 ? 2.2 : 1.3));
    p.eye.set(me.x - fx * back - fz * off, 3.0 + intro * 0.4, me.z - fz * back + fx * off);
    p.aim.set(me.x + fx * 11 - fz * turnTo, 2.2 + intro * 0.6 + tall * 1.15, me.z + fz * 11 + fx * turnTo);
  }
  function nearPose(p: Pose) {
    const builder = getState().builder, wide = 1 - tall;
    if (place) {
      const d = doorstep(PLACE_BY_ID[place]), b = o.spots.find((x) => x.id === place)?.building, room = PLACE_BY_ID[place].side ? 7.9 : 11 + tall * 3.8;
      const far = builder ? 4.6 + tall * 2.8 : MathUtils.clamp((b?.focus.distance ?? 9) * 0.78, 6.4, room), yaw = d.yaw + (PLACE_BY_ID[place].side || 1) * 0.16;
      const sx = d.x + Math.sin(d.yaw) * 1.1, sz = d.z + Math.cos(d.yaw) * 1.1;
      p.eye.set(sx + Math.sin(yaw) * far, 1.75 + far * 0.08, sz + Math.cos(yaw) * far);
      p.aim.set(sx, builder ? 1.05 + tall * 0.15 : 1.45 + far * 0.1 * wide + wide * 0.1 + tall * (PLACE_BY_ID[place].side ? -0.15 : 0.85), sz);
    } else {
      const c = streetAt(rig.s), far = 4.9 + tall * 2.5;
      p.eye.set(stance.x - c.tx * far + 0.3, 1.75, stance.z - c.tz * far); p.aim.set(stance.x, 1.05 + tall * 0.15, stance.z);
    }
  }
  function begin(s1: number) {
    const ds = Math.abs(s1 - rig.s); v = 0; goal = null; turn = 0;
    if (o.reduced) { rig.s = s1; flight.on = false; settle(); o.wake(); return; }
    from.eye.copy(now.eye); from.aim.copy(now.aim);
    Object.assign(flight, { on: true, u: 0, time: MathUtils.clamp(1.15 + ds * 0.028, 1.15, 3), s0: rig.s, s1, lift: Math.min(4.2, ds * 0.075) });
    if (ds > 14) emit({ type: "sound", name: "whoosh" });
    o.wake();
  }
  /** Follow the store. HTML and taps both go through here. */
  function sync() {
    const st = getState(), c = st.builder || st.place !== null;
    if (st.place === place && c === close) return;
    const was = place; place = st.place; close = c;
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
  function frame() {
    camera.position.copy(now.eye);
    if (!o.reduced && !flight.on) { camera.position.x += Math.sin(clock * 0.43) * 0.05; camera.position.y += Math.sin(clock * 0.61) * 0.04; }
    camera.lookAt(now.aim);
    // Slide the picture out from under the sheet (phones) or the side panel (wide screens).
    const k = shift, portrait = W < H;
    if (k > 0.001) camera.setViewOffset(W, H, portrait ? 0 : W * 0.2 * k, portrait ? H * 0.19 * k : 0, W, H); else if (camera.view?.enabled) camera.clearViewOffset();
    camera.updateMatrixWorld();
  }
  function settle() {
    placeMe(0); shift = close ? 1 : 0;
    const p = close ? near : lane; if (close) { nearPose(near); stance.yaw = place ? stance.yaw : Math.atan2(near.eye.x - stance.x, near.eye.z - stance.z); } else lanePose(rig.s, lane);
    now.eye.copy(p.eye); now.aim.copy(p.aim); frame();
  }
  function jump(s: number) { rig.s = MathUtils.clamp(s, FIRST, LAST); v = 0; goal = null; flight.on = false; settle(); o.wake(); }

  function update(dt: number, t: number) {
    clock = t;
    if (!close && !flight.on) {
      const push = (keys.has("on") ? 1 : 0) - (keys.has("back") ? 1 : 0);
      if (push) { goal = null; v += (push * (keys.has("shift") ? 11 : 6) - v) * Math.min(1, dt * 6); }
      else if (goal !== null) { const d = goal - rig.s; if (Math.abs(d) < 0.08) { goal = null; v = 0; } else v += (MathUtils.clamp(d * 2.2, -6, 6) - v) * Math.min(1, dt * 7); }
      else if (drag.id < 0 || !drag.moved) v *= Math.exp(-dt * (o.reduced ? 60 : 2.7));
      if (Math.abs(v) < 0.02) v = 0;
      if (drag.id < 0 || !drag.moved || push) rig.s += v * dt;
      if (rig.s < FIRST || rig.s > LAST) { rig.s = MathUtils.clamp(rig.s, FIRST, LAST); v = 0; }
    }
    if (flight.on) {
      flight.u = Math.min(1, flight.u + dt / flight.time);
      const u = flight.u, e = u * u * u * (u * (u * 6 - 15) + 10);
      rig.s = MathUtils.lerp(flight.s0, flight.s1, smooth(0, 1, Math.min(1, u * 1.12)));
      lanePose(rig.s, lane);
      const far = Math.abs(flight.s1 - flight.s0) > 6, leave = far ? smooth(0, 0.42, u) : 0;
      if (close) nearPose(near); else { near.eye.copy(lane.eye); near.aim.copy(lane.aim); }
      const land = far ? smooth(0.5, 1, u) : e;
      now.eye.lerpVectors(from.eye, lane.eye, leave).lerp(near.eye, land); now.aim.lerpVectors(from.aim, lane.aim, leave).lerp(near.aim, land);
      now.eye.y += Math.sin(Math.PI * u) * flight.lift;
      if (u >= 1) flight.on = false;
    } else {
      const p = close ? near : lane; if (close) nearPose(near); else lanePose(rig.s, lane);
      const k = o.reduced ? 1 : 1 - Math.exp(-dt * 7); now.eye.lerp(p.eye, k); now.aim.lerp(p.aim, k);
    }
    placeMe(dt);
    shift += ((close ? 1 : 0) - shift) * (o.reduced ? 1 : 1 - Math.exp(-dt * 3.6));
    frame();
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
    hit.set(stance.x, 0.95, stance.z); if (ray.ray.distanceToPoint(hit) < 0.75) { o.onPoke(); return; }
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
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y, dt = Math.max(4, e.timeStamp - drag.at) / 1000;
    drag.x = e.clientX; drag.y = e.clientY; drag.at = e.timeStamp;
    if (close) turn += dx * 0.012;
    else if (!flight.on) { const ds = -(drag.axis ? dx : dy) * (15 / Math.max(420, Math.min(H, 900))); rig.s = MathUtils.clamp(rig.s + ds, FIRST, LAST); v += (MathUtils.clamp(ds / dt, -16, 16) - v) * 0.35; }
    o.wake();
  };
  const up = (e: PointerEvent) => {
    if (e.pointerId !== drag.id) return;
    drag.id = -1;
    if (e.type === "pointercancel") v = 0;
    else if (!drag.moved) { if (e.timeStamp - drag.at < 600) tap(e.clientX, e.clientY); }
    else if (o.reduced || e.timeStamp - drag.at > 90) v = 0;
    o.wake();
  };
  const leave = () => { if (getState().hover) setState({ hover: null }); canvas.style.cursor = ""; };
  const wheel = (e: WheelEvent) => {
    e.preventDefault(); if (close || flight.on) return;
    const raw = (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * (e.deltaMode === 1 ? 30 : e.deltaMode === 2 ? 400 : 1), d = MathUtils.clamp(raw, -160, 160);
    goal = null; if (o.reduced) rig.s = MathUtils.clamp(rig.s + d * 0.016, FIRST, LAST); else v = MathUtils.clamp(v + d * 0.044, -14, 14);
    o.wake();
  };
  const KEY: Record<string, string> = { ArrowUp: "on", ArrowRight: "on", w: "on", d: "on", ArrowDown: "back", ArrowLeft: "back", s: "back", a: "back", Shift: "shift" };
  const typing = (n: EventTarget | null) => n instanceof HTMLElement && (n.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(n.tagName) || n.closest("[role=dialog],[role=radiogroup],[role=tablist],[role=slider],[role=listbox]") !== null);
  const keydown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || typing(e.target) || close || canvas.closest("[inert]")) return;
    if (e.key === "Enter" && e.target === canvas) { // the nearest door
      const d = PLACES.reduce((a, b) => (Math.abs(b.s - rig.s - 4) < Math.abs(a.s - rig.s - 4) ? b : a)); setState({ place: d.id }); return;
    }
    const k = KEY[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (!k) return;
    keys.add(k); if (k !== "shift") e.preventDefault(); o.wake();
  };
  const keyup = (e: KeyboardEvent) => { const k = KEY[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (k) keys.delete(k); };
  const blur = () => keys.clear();
  function resize(w: number, h: number) {
    W = w; H = h; const a = w / h; tall = 1 - smooth(0.6, 1.35, a);
    camera.aspect = a; camera.fov = MathUtils.lerp(45, 61, tall); camera.clearViewOffset(); camera.updateProjectionMatrix(); frame();
  }
  function busy() { return flight.on || keys.size > 0 || v !== 0 || goal !== null || stance.speed > 0; }
  canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move); canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("pointerleave", leave); canvas.addEventListener("wheel", wheel, { passive: false });
  window.addEventListener("keydown", keydown); window.addEventListener("keyup", keyup); window.addEventListener("blur", blur);
  function dispose() {
    canvas.removeEventListener("pointerdown", down); canvas.removeEventListener("pointermove", move); canvas.removeEventListener("pointerup", up); canvas.removeEventListener("pointercancel", up);
    canvas.removeEventListener("pointerleave", leave); canvas.removeEventListener("wheel", wheel);
    window.removeEventListener("keydown", keydown); window.removeEventListener("keyup", keyup); window.removeEventListener("blur", blur);
  }
  place = getState().place; close = getState().builder || place !== null;
  if (place) rig.s = Math.min(LAST, PLACE_BY_ID[place].s - 1.5);
  settle();
  return rig;
}
