import type { Object3D, Vector3 } from "three";
import type { Look, Outfit } from "@/lib/look";

/** 0: old phones and software GL. 1: phones. 2: laptops and up. */
export type Quality = 0 | 1 | 2;
export type Actor = { object: Object3D; /** t is seconds since start; dt is capped at 0.05 */ update(dt: number, t: number): void; dispose(): void };
/** Doorstep at the origin, front facing +Z, at most 9.5 wide and 8 deep (z from 0 back to -8). */
export type Building = Actor & {
  /** Springy sign, brighter windows. */
  hover(on: boolean): void;
  /** Roughly how high the camera should look, and how far back it should stand. */
  focus: { y: number; distance: number; /** Top of the name board in the building's own space. On tall screens it is kept just below the address bar, from `back` metres further off and `turn` radians round. */ sign?: { x: number; y: number; z: number; back: number; turn: number } };
};
export type AvatarActor = Actor & {
  set(look: Look, outfit: Outfit): void;
  /** Movement speed in m/s drives the walk; 0 is an idle. */
  speed(v: number): void;
  play(move: "wave" | "cheer" | "cast" | "admire"): void;
  /** World position of the wand tip, or the right hand without a wand. */
  wandTip(out: Vector3): Vector3;
  /** World position just above the head, for labels and landing owls. */
  crown(out: Vector3): Vector3;
};
/** Models that attach to an avatar or sit on a shop pedestal. */
export type Prop = Actor & {
  /** pets: "shoulder" rides, "ground" trots, "air" hovers. Other props: "none". */
  seat: "shoulder" | "ground" | "air" | "none";
  speed?(v: number): void;
};
export type Fx = Actor & {
  /** Green fire, melting coins and a pop of light at a world point. */
  burn(at: Vector3, power: number): void;
  sparkle(at: Vector3, color: string, count?: number): void;
};
