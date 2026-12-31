/** Six companions. Each faces +Z with its feet at the origin. */
import type { Prop, Quality } from "../contracts";
import type { Pet } from "./kin";
import { cat } from "./pets/cat";
import { clinkling } from "./pets/clinkling";
import { dragon } from "./pets/dragon";
import { moonMoth } from "./pets/moth";
import { owl } from "./pets/owl";
import { toad } from "./pets/toad";

const MAKERS: Record<string, (q: Quality) => Pet> = { "pet-owl": owl, "pet-cat": cat, "pet-toad": toad, "pet-clinkling": clinkling, "pet-dragon": dragon, "pet-moonmoth": moonMoth };
export function makePet(id: string, q: Quality): Prop {
  const p = (MAKERS[id] ?? owl)(q), object = p.rig.object, offset = p.rig.phase;
  if (p.motes) object.add(p.motes.mesh);
  object.name = id;
  let want = 0, go = 0, step = 0;
  const update = (dt: number, t: number) => { go += (want - go) * Math.min(1, dt * 8); step += dt * p.stride * Math.min(1.7, 0.35 + go * 0.5) * (go > 0.03 ? 1 : 0); p.update(dt, t + offset, go, step); p.motes?.flush(); };
  update(0, 0);
  return { object, seat: p.seat, update, speed(v) { want = Math.max(0, v); }, dispose() { p.motes?.dispose(); p.rig.dispose(); } };
}
