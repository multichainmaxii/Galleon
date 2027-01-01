"use client";
/** The one piece of shared state between the HTML and the 3D street. */
import { useSyncExternalStore } from "react";
import type { Wizard } from "./look";
import type { Owl, Stats, Stock } from "./types";
import type { PlaceId } from "@/three/path";

export type State = {
  place: PlaceId | null; hover: PlaceId | null; ready: boolean;
  me: Wizard | null; owned: string[]; /** whole $GALLEON; null while unknown */ balance: number | null;
  /** Item being tried on in a shop, shown on the avatar but not owned. */
  trying: string | null;
  stats: Stats | null; stock: Stock; crowd: Wizard[]; owls: Owl[];
  /** Amount burned on this device in demo mode, added to the counter and labelled. */
  demoBurned: number;
  sound: boolean; builder: boolean;
  /** Whoever has just been tapped, and what they said. */
  says: { who: string; line: string; n: number } | null;
};
let state: State = {
  place: null, hover: null, ready: false, me: null, owned: [], balance: null, trying: null,
  stats: null, stock: {}, crowd: [], owls: [], demoBurned: 0, sound: false, builder: false, says: null,
};
const listeners = new Set<() => void>();
export const getState = () => state;
export function setState(patch: Partial<State>) {
  state = { ...state, ...patch };
  for (const l of listeners) l();
}
export function subscribe(l: () => void) {
  listeners.add(l);
  return () => void listeners.delete(l);
}
export const useStore = <T,>(pick: (s: State) => T): T => useSyncExternalStore(subscribe, () => pick(state), () => pick(state));

/** One-off happenings the street acts out. */
export type StreetEvent =
  | { type: "burn"; itemId: string; amount: number }
  | { type: "owl"; owl: Owl }
  | { type: "fly"; place: PlaceId | null }
  | { type: "sound"; name: "coin" | "sparkle" | "hoot" | "whoosh" | "tap" };
const hearers = new Set<(e: StreetEvent) => void>();
export const emit = (e: StreetEvent) => { for (const h of hearers) h(e); };
export function onStreet(h: (e: StreetEvent) => void) {
  hearers.add(h);
  return () => void hearers.delete(h);
}
