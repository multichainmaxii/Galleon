/** The people who work here. Each keeps to a doorstep, has a trade instead of a name, and has something to say when tapped. */
import { Frustum, Group, Matrix4, Sphere, Vector3, type Ray } from "three";
import type { Look, Outfit } from "@/lib/look";
import { getState, setState } from "@/lib/store";
import { bubble } from "@/lib/speech";
import type { Actor, AvatarActor, Quality } from "./contracts";
import type { Rig } from "./controls";
import { FLOOR, glanceAt, label, stature, type MakeAvatar, type Ready } from "./crowd";
import type { Folk } from "./avatar/dye";
import { addTag, dropTag, type Tag } from "./tags";
import { doorstep, PLACE_BY_ID, type PlaceId } from "./path";
import { haste, makeAfar, type Afar } from "./world/afar";

type Trade = { place: PlaceId; role: string; look: Look & Folk; outfit: Outfit; /** Metres right of the door and out from it, and the paving's height there. */ at: [number, number, number?]; size?: number; lines: string[] };
const L = (body: number, skin: number, hair: number, hairColor: number, face: number, robe: number): Look => ({ body, skin, hair, hairColor, face, robe });
export const TRADES: readonly Trade[] = [
  { place: "wands", role: "Wandmaker", look: L(3, 3, 6, 4, 4, 3), outfit: { wand: "wand-bramble" }, at: [-2.0, 1.75], lines: ["Hold it like you already own the street.", "Every wand in there was turned for a winner. Which one is humming at you?", "Oak for patience, briar for nerve. You strike me as both.", "Good wood remembers a steady hand. Yours will do nicely."] },
  { place: "pets", role: "Pet keeper", look: L(0, 1, 2, 2, 0, 5), outfit: { pet: "pet-cat" }, at: [2.0, 1.7], lines: ["Careful, the small dragon likes shiny pockets. Yours are very shiny.", "They choose you, you know. That one has been staring since you turned the corner.", "Fed on the finest, brushed twice a day. Naturally.", "A good companion makes a rich evening richer."] },
  { place: "robes", role: "Tailor", look: L(1, 4, 6, 0, 1, 0), outfit: { scarf: "scarf-aurora" }, at: [-2.0, 1.75], lines: ["Shoulders back. There, you are dressed for a vault of your own.", "Gold thread is not showing off. It is accuracy.", "I cut for people who are going places. Do hold still.", "That robe has turned heads from the gate to the vault."] },
  { place: "owls", role: "Post clerk", look: L(2, 2, 2, 4, 5, 4), outfit: { pet: "pet-owl" }, at: [2.0, 1.7], lines: ["One letter, one owl, no dawdling. That is the promise.", "Somebody out there is waiting to hear how well you are doing.", "Seal it properly. The birds do read over your shoulder.", "Fastest wings on the street, and they know it."] },
  { place: "news", role: "Newsvendor", look: { ...L(1, 1, 3, 3, 3, 1), trade: "printer" }, outfit: {}, at: [-2.0, 1.75], lines: ["Read all about it! Supply down, spirits up!", "Tonight's headline has room for your name.", "Hot off the press and still smoking. Mind your sleeves!", "Good news travels fast. Better news burns green."] },
  { place: "vault", role: "Furnace keeper", look: { ...L(3, 3, 4, 1, 0, 4), trade: "keeper" }, outfit: {}, at: [-2.1, 2.9], lines: ["Counted twice, burned once, gone for good. Beautiful work.", "Every coin that goes in there makes the rest rarer. I do adore arithmetic.", "Your account is in splendid order. I checked. I always check.", "Mind the furnace. It only eats gold, but it eats it quickly."] },
];

type Person = { t: Trade; actor: AvatarActor; plain: Afar; tag: Tag; yaw: number; home: number; facing: number; next: number; wave: number; s: number };
export type Residents = Actor & { step(dt: number, t: number, rig: Rig): void; /** Somebody under this ray, nearer than `limit` metres, speaks. */ tap(ray: Ray, limit: number): boolean; /** The nearest one to my wizard speaks. */ talk(): boolean; cheer(place: PlaceId): void; each(fn: (x: number, z: number, size: number) => void): void };

export async function makeResidents(make: MakeAvatar, q: Quality, ready: Ready, breathe: () => Promise<void>): Promise<Residents> {
  const object = new Group(), people: Person[] = [], eyes = new Frustum(), through = new Matrix4(), round = new Sphere(new Vector3(), 1.5), v = new Vector3(), me = new Vector3(), feet = new Vector3(), crown = new Vector3();
  let speaking: Person | null = null, until = 0, now = 0, count = 0, beat = 0;
  for (const t of TRADES) {
    await ready(t.look, t.outfit, q === 2 ? 1 : 0); await breathe();
    const p = PLACE_BY_ID[t.place], d = doorstep(p), actor = make(t.look, t.outfit, q === 2 ? 1 : 0), o = actor.object, c = Math.cos(d.yaw), s = Math.sin(d.yaw), [x, z, y = FLOOR] = t.at;
    o.position.set(d.x + x * c + z * s, y, d.z - x * s + z * c); o.scale.setScalar(t.size ?? 1); const home = d.yaw - Math.sign(x) * 0.35; o.rotation.y = home; o.traverse((n) => { n.castShadow = false; });
    const sign = label(t.role, false); object.add(o, sign);
    people.push({ t, actor, plain: makeAfar(o, [0.016, 0.011, 0.01][q], 1200, stature(t.look) - 0.25), tag: addTag(sign), yaw: home, home, facing: 0, next: Math.abs(x * 7) % 1 > 0.5 ? 1 : 0, wave: 3 + people.length * 2.3, s: -o.position.z });
    await breathe();
  }
  const hush = () => { if (!speaking) return; speaking.actor.object.userData.talking = false; speaking = null; setState({ says: null }); };
  const say = (p: Person) => { hush(); speaking = p; p.actor.object.userData.talking = true; until = now + 5.5; p.facing = 7; if (!(p.next % 2)) p.actor.play("wave"); setState({ says: { who: p.t.role, line: p.t.lines[p.next++ % p.t.lines.length], n: ++count } }); return true; };
  return {
    object, update() {},
    step(dt, t, rig) {
      now += dt; beat++; me.set(rig.stance.x, 0, rig.stance.z); const { place, builder } = getState();
      eyes.setFromProjectionMatrix(through.multiplyMatrices(rig.camera.projectionMatrix, rig.camera.matrixWorldInverse));
      for (const [i, p] of people.entries()) {
        const o = p.actor.object, ahead = p.s - rig.s, gap = Math.hypot(o.position.x - me.x, o.position.z - me.z); round.center.copy(o.position).setY(0.9);
        o.visible = !builder && ahead > -7 && ahead < [20, 28, 40][q] && eyes.intersectsSphere(round); p.tag.asks = o.visible && !place && gap < 9 && speaking !== p; if (!o.visible) continue;
        p.facing = Math.max(0, p.facing - dt); p.wave -= dt; if (p.wave < 0 && gap < 8) { p.wave = 24 + (i * 5) % 9; if (speaking !== p) p.actor.play("wave"); }
        // In the shop they stand open to the picture and turn only the head to their customer.
        const mine = place === p.t.place ? 0.6 : 0, to = rig.camera.position, want = p.facing > 0 || gap < 5 ? Math.atan2(me.x + (to.x - me.x) * mine - o.position.x, me.z + (to.z - me.z) * mine - o.position.z) : p.home + Math.sin(now * 0.23 + i * 2) * 0.35;
        p.yaw += Math.atan2(Math.sin(want - p.yaw), Math.cos(want - p.yaw)) * Math.min(1, dt * 2.4); o.rotation.y = p.yaw; o.userData.watch = gap < 7 ? glanceAt(o, p.yaw, me) : 0;
        p.plain.set(gap * haste.value > [3, 5.5, 6][q], false, gap * haste.value > [8, 11, 13][q]); if (gap < 11) p.actor.update(dt, t); else if ((beat + i) % 2) p.actor.update(dt * 2, t);
        if (p.tag.asks) p.actor.crown(p.tag.crown);
      }
      if (speaking) {
        if (now > until || !speaking.actor.object.visible) { hush(); return; }
        speaking.actor.crown(v); v.y += 0.12; v.project(rig.camera); bubble.move((v.x * 0.5 + 0.5) * window.innerWidth, (0.5 - v.y * 0.5) * window.innerHeight);
      }
    },
    tap(ray, limit) {
      let best: Person | null = null, near = limit;
      for (const p of people) { const o = p.actor.object; if (!o.visible) continue; if (ray.distanceSqToSegment(feet.copy(o.position).setY(o.position.y + 0.3), crown.copy(o.position).setY(o.position.y + 1.65), undefined, v) > 0.25) continue; const d = v.distanceTo(ray.origin); if (d < near && d < 24) { near = d; best = p; } }
      return best ? say(best) : false;
    },
    talk() { let best: Person | null = null, near = 14; for (const p of people) { const d = Math.hypot(p.actor.object.position.x - me.x, p.actor.object.position.z - me.z); if (p.actor.object.visible && d < near) { near = d; best = p; } } return best ? say(best) : false; },
    cheer(place) { for (const p of people) if (p.t.place === place) { p.facing = 5; p.actor.play("cheer"); } },
    each(fn) { for (const p of people) if (p.actor.object.visible) fn(p.actor.object.position.x, p.actor.object.position.z, 0.64); },
    dispose() { hush(); for (const p of people) { p.plain.dispose(); p.actor.dispose(); dropTag(p.tag); } people.length = 0; },
  };
}
