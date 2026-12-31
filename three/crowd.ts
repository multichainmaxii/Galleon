/** Everyone in the alley: my wizard, and the neighbours out for an evening stroll. */
import { CanvasTexture, Frustum, Group, Matrix4, Sphere, SRGBColorSpace, Sprite, SpriteMaterial, Vector3 } from "three";
import { ITEM_BY_ID } from "@/lib/items";
import { GUEST_LOOK, hash, rng, type Look, type Outfit, type Wizard } from "@/lib/look";
import { getState } from "@/lib/store";
import type { Actor, AvatarActor, Quality } from "./contracts";
import type { Rig } from "./controls";
import { beside, PLACES, streetAt } from "./path";
import { haste, makeAfar, type Afar } from "./world/afar";

export type MakeAvatar = (look: Look, outfit: Outfit, q: Quality) => AvatarActor;
export const FLOOR = 0.09;

function dressed(): { look: Look; outfit: Outfit } {
  const { me, trying } = getState(), item = trying ? ITEM_BY_ID.get(trying) : undefined;
  return { look: me?.look ?? GUEST_LOOK, outfit: { ...me?.outfit, ...(item ? { [item.slot]: item.id } : {}) } };
}
export type Me = Actor & { actor: AvatarActor; place(rig: Rig): void; /** true if the outfit changed */ sync(): boolean };
export function makeMe(make: MakeAvatar, q: Quality): Me {
  const d = dressed(), actor = make(d.look, d.outfit, q);
  let key = JSON.stringify(d);
  return {
    actor, object: actor.object,
    sync() {
      const n = dressed(), k = JSON.stringify(n);
      if (k === key) return false;
      const tried = getState().trying && !key.includes(getState().trying as string);
      key = k; actor.set(n.look, n.outfit); if (tried) actor.play("admire");
      return true;
    },
    place(rig) { actor.object.position.set(rig.stance.x, FLOOR, rig.stance.z); actor.object.rotation.y = rig.stance.yaw; actor.speed(rig.stance.speed); },
    update(dt, t) { actor.update(dt, t); },
    dispose() { actor.dispose(); },
  };
}

export function label(name: string, demo: boolean) {
  const c = document.createElement("canvas"); c.width = 384; c.height = 80;
  const g = c.getContext("2d");
  if (g) {
    const font = (px: number, w = 600) => `${w} ${px}px "Cormorant SC", "Palatino Linotype", Palatino, Georgia, serif`;
    g.font = font(36); g.textBaseline = "middle";
    const room = demo ? 250 : 330; let text = name; const full = g.measureText(text).width; if (full > room) g.font = font(Math.max(25, Math.floor((36 * room) / full)), 700); // long names are set smaller before they are cut
    while (g.measureText(text).width > room && text.length > 4) text = `${text.slice(0, -2).trimEnd()}…`;
    const tw = g.measureText(text).width, w = tw + 40 + (demo ? 82 : 0), x = (384 - w) / 2;
    // a slip of dark oak with a gilt line and two pins
    g.fillStyle = "#1d1510"; g.beginPath(); g.moveTo(x + 6, 12); g.lineTo(x + w - 6, 12); g.lineTo(x + w, 18); g.lineTo(x + w, 62); g.lineTo(x + w - 6, 68); g.lineTo(x + 6, 68); g.lineTo(x, 62); g.lineTo(x, 18); g.closePath(); g.fill();
    g.strokeStyle = "#8a683a"; g.lineWidth = 2; g.stroke(); g.fillStyle = "#a87b3c"; for (const px of [x + 9, x + w - 9]) { g.beginPath(); g.arc(px, 40, 2.4, 0, 7); g.fill(); }
    g.fillStyle = "#e2d3ad"; g.fillText(text, x + 20, 41);
    if (demo) { g.strokeStyle = "rgba(205,187,149,.5)"; g.lineWidth = 2; g.beginPath(); g.rect(x + tw + 30, 23, 72, 34); g.stroke(); g.fillStyle = "#b3a585"; g.font = font(26); g.textAlign = "center"; g.fillText("demo", x + tw + 66, 41); }
  }
  const map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace;
  const s = new Sprite(new SpriteMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, fog: false }));
  s.scale.set(1.75, 0.365, 1); s.renderOrder = 8;
  return s;
}
type Walker = { id: string; key: string; actor: AvatarActor; plain: Afar; tag: Sprite; s: number; lane: number; dir: 1 | -1; pace: number; still: number; yaw: number; greet: number; wait: number; show: number; rand: () => number };

export function makeCrowd(make: MakeAvatar, q: Quality): Actor & { step(dt: number, t: number, rig: Rig): void; find(wallet: string): AvatarActor | null; pending(): boolean; each(fn: (x: number, z: number, size: number) => void): void } {
  const object = new Group(), max = [3, 5, 8][q], sight = [20, 26, 38][q], walkers: Walker[] = [], crown = new Vector3();
  const LANES = [-3.3, 3.45, -2.95, 3.05];
  let seen: Wizard[] | null = null, mine: string | undefined, want: Wizard[] = [];
  const retire = (i: number) => { const w = walkers[i]; object.remove(w.actor.object, w.tag); w.plain.dispose(); w.actor.dispose(); w.tag.material.map?.dispose(); w.tag.material.dispose(); walkers.splice(i, 1); };
  /** At most one new wizard per frame, so a busy street never stutters. */
  function reconcile() {
    const st = getState();
    if (st.crowd !== seen || st.me?.wallet !== mine) {
      seen = st.crowd; mine = st.me?.wallet;
      const ids = new Set<string>(); want = st.crowd.filter((w) => w.wallet !== mine && !ids.has(w.wallet) && ids.add(w.wallet)).slice(0, max);
      for (let i = walkers.length - 1; i >= 0; i--) if (!ids.has(walkers[i].id) || !want.some((w) => w.wallet === walkers[i].id)) retire(i);
    }
    for (const w of want) {
      const key = `${w.name}|${w.demo}|${JSON.stringify([w.look, w.outfit])}`, old = walkers.find((x) => x.id === w.wallet);
      if (old && old.key === key) continue;
      if (old) { retire(walkers.indexOf(old)); }
      const rand = rng(`walk:${w.wallet}`), n = hash(w.wallet), actor = make(w.look, w.outfit, 0), tag = label(w.name, w.demo), slot = want.indexOf(w);
      const s = 5 + ((slot * 0.618 + 0.13) % 1) * 76, dir = n % 2 ? 1 : -1;
      walkers.push({ id: w.wallet, key, actor, plain: makeAfar(actor.object, [0.026, 0.02, 0.013][q], 1200, true), tag, s, lane: LANES[slot % 4], dir, pace: 0.75 + rand() * 0.55, still: rand() * 2, yaw: 0, greet: 4 + rand() * 6, wait: 5 + rand() * 9, show: 0, rand });
      // painted footing and lantern shadows are enough; only my wizard is drawn into the shadow map
      actor.object.traverse((o) => { o.castShadow = false; });
      object.add(actor.object, tag);
      break;
    }
  }
  /** The lane is never deserted: whoever has walked out of the picture is brought back, coming towards you out of the fog. */
  const spot = new Vector3(), NEAR = [9, 14, 11, 17, 7], FAR = [23, 21, 25, 19, 17], ACROSS = [2.75, -2.3, 3.2, -2.95, 2.2, -1.7]; let stood = NaN, arrived = 0;
  /** Where across the picture a walker would stand, -1 to 1. */
  const across = (rig: Rig, s: number, lane: number) => { const p = beside(s, lane); spot.set(p.x, 1, p.z).project(rig.camera); return spot.z < 1 ? spot.x : 9; };
  function company(rig: Rig) {
    // after a jump there is nobody to surprise, so they may simply be there
    if (!(Math.abs(rig.s - stood) < 3)) arrived = 6; stood = rig.s; if (arrived > 0) arrived--;
    let ahead = 0, idle: Walker | null = null, worst = 0;
    for (const w of walkers) {
      const a = w.s - rig.s, x = Math.abs(across(rig, w.s, w.lane)); if (a > 5 && a < 25 && x < 0.86) { ahead++; continue; }
      const away = a < -4 ? 10 - a : a > sight ? a : x > 1.25 && a > -1 && x < 9 ? 5 : a <= -1 ? 6 : 0; if (away > worst) { worst = away; idle = w; }
    }
    if (ahead >= (q ? 2 : 1) || !idle) return;
    for (const d of arrived ? NEAR : FAR) for (const lane of ACROSS) {
      const s = rig.s + d; if (s > 82 || Math.abs(across(rig, s, lane)) > 0.7 || walkers.some((w) => w !== idle && Math.abs(w.s - s) < 3.2 && Math.sign(w.lane) === Math.sign(lane))) continue;
      idle.s = s; idle.lane = lane; idle.dir = arrived && idle.rand() < 0.5 ? 1 : -1; idle.still = 0; idle.show = arrived ? 1 : 0; idle.wait = 4 + idle.rand() * 6; if (idle.greet < 1) idle.greet = 1;
      return;
    }
  }
  const eyes = new Frustum(), through = new Matrix4(), round = new Sphere(new Vector3(), 1.6); let beat = 0;
  function step(dt: number, t: number, rig: Rig) {
    reconcile(); beat++; eyes.setFromProjectionMatrix(through.multiplyMatrices(rig.camera.projectionMatrix, rig.camera.matrixWorldInverse));
    const { place, builder } = getState(); if (!place && !builder) company(rig); const shop = place ? PLACES.find((p) => p.id === place) : undefined;
    // only the nearest two are named, and never two in the same part of the picture
    const named: Walker[] = []; for (const w of walkers) { const a = w.s - rig.s; if (a < -2 || a > 11) continue; const i = named.findIndex((o) => a < o.s - rig.s); named.splice(i < 0 ? named.length : i, 0, w); }
    if (named[1] && Math.sign(named[1].lane) === Math.sign(named[0].lane)) named.length = 1; if (named.length > 2) named.length = 2;
    for (const [n, w] of walkers.entries()) {
      w.greet -= dt; w.wait -= dt;
      const c = streetAt(w.s), up = Math.atan2(c.tx, c.tz); let face = w.dir > 0 ? up : up + Math.PI, going = 0;
      const gap = Math.hypot(w.actor.object.position.x - rig.stance.x, w.actor.object.position.z - rig.stance.z);
      if (w.still > 0) {
        w.still -= dt;
        face = up - (Math.sign(w.lane) * Math.PI) / 2; // towards the shop fronts on their own side
        if (gap < 4.5) face = Math.atan2(rig.stance.x - w.actor.object.position.x, rig.stance.z - w.actor.object.position.z);
      } else { going = w.pace; w.s += w.dir * going * dt; if (w.s > 82) w.dir = -1; if (w.s < 2.5) w.dir = 1; }
      if (w.wait < 0) {
        const near = PLACES.some((p) => p.side === Math.sign(w.lane) && Math.abs(p.s - w.s) < 3);
        if (near || w.wait < -7) { w.still = 3 + w.rand() * 4; w.wait = w.still + 7 + w.rand() * 10; w.actor.play(near ? "admire" : "wave"); if (w.rand() < 0.35) w.dir = w.dir > 0 ? -1 : 1; }
      }
      if (gap < 4.2 && w.greet < 0) { w.greet = 14 + w.rand() * 10; w.still = Math.max(w.still, 2.4); w.actor.play("wave"); }
      const p = beside(w.s, w.lane), o = w.actor.object; o.position.set(p.x, FLOOR, p.z);
      w.yaw += Math.atan2(Math.sin(face - w.yaw), Math.cos(face - w.yaw)) * Math.min(1, dt * 5); o.rotation.y = w.yaw; w.actor.speed(going);
      const ahead = w.s - rig.s;
      // step out of the way of a doorstep portrait
      const there = ahead > -3.2 && ahead < sight && !(builder && ahead < 5) && !(shop && Math.abs(w.s - shop.s) < (shop.side ? 4.6 : 18));
      w.show = Math.min(1, Math.max(0, w.show + (there ? dt : -dt) * 3.5)); o.visible = w.show > 0.01; o.scale.setScalar(0.001 + w.show * (2 - w.show));
      w.plain.set(gap * haste.value > [2, 2.6, 3.6][q], false, gap * haste.value > [8, 9, 11][q]);
      w.tag.visible = there && !place && named.includes(w);
      // Out of the picture nobody needs to breathe, and far down the lane every other frame is plenty.
      round.center.set(p.x, 1, p.z); if (o.visible && !eyes.intersectsSphere(round)) o.visible = false;
      if (o.visible) { if (gap < 11) w.actor.update(dt, t); else if ((beat + n) % 2) w.actor.update(dt * 2, t); if (w.tag.visible) { w.actor.crown(crown); const k = Math.min(1.1, 0.42 + Math.max(0, ahead + 3) * 0.045); w.tag.scale.set(1.75 * k, 0.365 * k, 1); w.tag.position.set(crown.x, crown.y + 0.1 + 0.2 * k, crown.z); } }
    }
  }
  return {
    object, step, update() {},
    find(wallet) { const w = walkers.find((x) => x.id === wallet); return w && w.actor.object.visible ? w.actor : null; },
    each(fn) { for (const w of walkers) if (w.actor.object.visible) fn(w.actor.object.position.x, w.actor.object.position.z, 0.8); },
    pending: () => walkers.length < want.length || getState().crowd !== seen,
    dispose() { while (walkers.length) retire(walkers.length - 1); },
  };
}
