/** Everyone on the Row: my wizard, and the neighbours out for an evening stroll. */
import { CanvasTexture, Group, SRGBColorSpace, Sprite, SpriteMaterial, Vector3 } from "three";
import { ITEM_BY_ID } from "@/lib/items";
import { hash, rng, type Look, type Outfit, type Wizard } from "@/lib/look";
import { getState } from "@/lib/store";
import type { Actor, AvatarActor, Quality } from "./contracts";
import type { Rig } from "./controls";
import { beside, PLACES, streetAt } from "./path";

export type MakeAvatar = (look: Look, outfit: Outfit, q: Quality) => AvatarActor;
export const FLOOR = 0.09;
const GUEST: Look = { body: 0, skin: 1, hair: 6, hairColor: 2, face: 0, robe: 0 };

function dressed(): { look: Look; outfit: Outfit } {
  const { me, trying } = getState(), item = trying ? ITEM_BY_ID.get(trying) : undefined;
  return { look: me?.look ?? GUEST, outfit: { ...me?.outfit, ...(item ? { [item.slot]: item.id } : {}) } };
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

function label(name: string, demo: boolean) {
  const c = document.createElement("canvas"); c.width = 384; c.height = 80;
  const g = c.getContext("2d");
  if (g) {
    const font = (px: number, w = 700) => `${w} ${px}px ui-rounded, "Baloo 2", "Trebuchet MS", system-ui, sans-serif`;
    g.font = font(30); g.textBaseline = "middle";
    let text = name; while (g.measureText(text).width > (demo ? 250 : 330) && text.length > 4) text = `${text.slice(0, -2).trimEnd()}…`;
    const tw = g.measureText(text).width, w = tw + 40 + (demo ? 82 : 0), x = (384 - w) / 2;
    g.fillStyle = "rgba(42,23,70,.86)"; g.beginPath(); g.roundRect(x, 12, w, 56, 28); g.fill();
    g.strokeStyle = "rgba(255,197,61,.75)"; g.lineWidth = 3; g.stroke();
    g.fillStyle = "#fff0d2"; g.fillText(text, x + 20, 41);
    if (demo) { g.fillStyle = "#8ff0c4"; g.beginPath(); g.roundRect(x + tw + 30, 23, 72, 34, 17); g.fill(); g.fillStyle = "#1d3a45"; g.font = font(22, 800); g.textAlign = "center"; g.fillText("demo", x + tw + 66, 41); }
  }
  const map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace;
  const s = new Sprite(new SpriteMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, fog: false }));
  s.scale.set(1.75, 0.365, 1); s.renderOrder = 8;
  return s;
}
type Walker = { id: string; key: string; actor: AvatarActor; tag: Sprite; s: number; lane: number; dir: 1 | -1; pace: number; still: number; yaw: number; greet: number; wait: number; show: number; rand: () => number };

export function makeCrowd(make: MakeAvatar, q: Quality): Actor & { step(dt: number, t: number, rig: Rig): void; find(wallet: string): AvatarActor | null; pending(): boolean; each(fn: (x: number, z: number, size: number) => void): void } {
  const object = new Group(), max = [2, 4, 14][q], sight = [14, 20, 60][q], walkers: Walker[] = [], crown = new Vector3();
  const LANES = [-3.15, 3.35, -2.35, 2.85];
  let seen: Wizard[] | null = null, mine: string | undefined, want: Wizard[] = [];
  const retire = (i: number) => { const w = walkers[i]; object.remove(w.actor.object, w.tag); w.actor.dispose(); w.tag.material.map?.dispose(); w.tag.material.dispose(); walkers.splice(i, 1); };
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
      const rand = rng(`walk:${w.wallet}`), n = hash(w.wallet), actor = make(w.look, w.outfit, q === 2 ? 1 : 0), tag = label(w.name, w.demo), slot = want.indexOf(w);
      const s = 5 + ((slot * 0.618 + 0.13) % 1) * 78, dir = n % 2 ? 1 : -1;
      walkers.push({ id: w.wallet, key, actor, tag, s, lane: LANES[slot % 4], dir, pace: 0.75 + rand() * 0.55, still: rand() * 2, yaw: 0, greet: 4 + rand() * 6, wait: 5 + rand() * 9, show: 0, rand });
      // their painted footing is enough; only my wizard casts a real shadow
      actor.object.traverse((o) => { o.castShadow = false; });
      object.add(actor.object, tag);
      break;
    }
  }
  function step(dt: number, t: number, rig: Rig) {
    reconcile();
    const { place, builder } = getState(), shop = place ? PLACES.find((p) => p.id === place) : undefined;
    for (const w of walkers) {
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
      w.tag.visible = there && ahead < 14 && !place;
      if (o.visible) { w.actor.update(dt, t); if (w.tag.visible) { w.actor.crown(crown); const k = Math.min(1.1, 0.42 + Math.max(0, ahead + 3) * 0.045); w.tag.scale.set(1.75 * k, 0.365 * k, 1); w.tag.position.set(crown.x, crown.y + 0.1 + 0.2 * k, crown.z); } }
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
