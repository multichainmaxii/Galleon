"use client";
/** State only the HTML needs. Everything the 3D street shares lives in lib/store.ts. */
import { useSyncExternalStore } from "react";
import type { RowWallet } from "@/lib/client/wire";
import { LIVE } from "@/lib/site";
import { emit, getState, setState } from "@/lib/store";
import type { PlaceId } from "@/three/path";

/** "street" is the 3D lane; "plain" shows the shops as ordinary cards, with no 3D at all. */
export type View = "street" | "plain";
export type Pop = { id: number; itemId: string; amount: number };
/** `time` is unix seconds, or null when the chain did not say. */
export type Burn = { id: string; who: string; itemId: string; amount: number; time: number | null; demo: boolean };
export type Ui = {
  /** Newest first. */ burns: Burn[];
  /** False until the browser has taken over from the server's HTML. */ awake: boolean;
  entered: boolean; view: View; plainReason: "choice" | "calm" | "webgl" | null;
  wallet: RowWallet | null;
  /** Wallet code is downloaded the first time this is true. */ walletWanted: boolean;
  walletOpen: boolean; pop: Pop | null; toast: { id: number; text: string } | null;
  /** The last stats request did not work. */ statsLost: boolean;
};
let ui: Ui = {
  burns: [],
  awake: false, entered: false, view: "street", plainReason: null, wallet: null, walletWanted: false,
  walletOpen: false, pop: null, toast: null, statsLost: false,
};
const listeners = new Set<() => void>();
export const getUi = () => ui;
export function setUi(patch: Partial<Ui>) {
  ui = { ...ui, ...patch };
  for (const l of listeners) l();
}
const subscribe = (l: () => void) => { listeners.add(l); return () => void listeners.delete(l); };
export const useUi = <T,>(pick: (u: Ui) => T): T => useSyncExternalStore(subscribe, () => pick(ui), () => pick(ui));

export const tapSound = () => emit({ type: "sound", name: "tap" });

/** Opens a shop. The camera follows the store, and so do the panels. */
export function goTo(place: PlaceId) {
  tapSound();
  setUi({ entered: true });
  setState({ place, builder: false, trying: null });
}
export function leave() { setState({ place: null, builder: false, trying: null }); }
export function openBuilder() {
  tapSound();
  setUi({ entered: true });
  setState({ builder: true, place: null, trying: null });
}
export function stepIn() { tapSound(); setUi({ entered: true }); }
export function backToGate() { leave(); setUi({ entered: false }); }
export const openWallet = () => setUi({ walletWanted: true, walletOpen: true });
export const setView = (view: View) => setUi({ view, plainReason: view === "plain" ? "choice" : null });

let count = 0;
export const toast = (text: string) => setUi({ toast: { id: ++count, text } });
export const popItem = (itemId: string, amount: number) => setUi({
  toast: null, // An older message, such as "Your wallet stayed shut", would contradict the prize.
  pop: { id: ++count, itemId, amount },
  burns: [{ id: `mine-${count}`, who: "You", itemId, amount, time: Date.now() / 1000, demo: !LIVE }, ...ui.burns],
});

export const tryOn = (id: string | null) => {
  if (id && getState().trying !== id) emit({ type: "sound", name: "sparkle" });
  setState({ trying: id });
};
