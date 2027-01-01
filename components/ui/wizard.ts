"use client";
/** Who I am on this device: a look and an outfit for each wallet, or for a guest. */
import { load, save } from "@/lib/client/wire";
import { ITEM_BY_ID, type Slot } from "@/lib/items";
import { decodeLook, encodeLook, encodeOutfit, lookFor, nameFor, wearable, type Look, type Outfit, type Wizard } from "@/lib/look";
import { LIVE } from "@/lib/site";
import { getState, setState } from "@/lib/store";

type Saved = { look: string; outfit: Outfit };
const keyFor = (wallet: string | null) => `emberwick:wizard:${wallet ?? "guest"}`;
const SEED = "emberwick:guest";
let current: string | null = null;
/** What the wizard asked to wear, kept even while the owned list is still loading. */
let wish: Outfit = {};

function guestId(): string {
  const had = load(SEED);
  if (typeof had === "string" && /^guest-[a-z0-9]{4,12}$/.test(had)) return had;
  const id = `guest-${Math.random().toString(36).slice(2, 10).padEnd(6, "0")}`;
  save(SEED, id);
  return id;
}
function readSaved(wallet: string | null): Saved | null {
  const v = load(keyFor(wallet)) as Partial<Saved> | null;
  if (!v || typeof v.look !== "string" || !decodeLook(v.look)) return null;
  const outfit: Outfit = {};
  for (const id of Object.values(v.outfit ?? {})) {
    const item = typeof id === "string" ? ITEM_BY_ID.get(id) : undefined;
    if (item) outfit[item.slot] = item.id;
  }
  return { look: v.look, outfit };
}

/** The wizard a guest starts as: tall, brown curls, an easy smile and a slate blue coat that stands out against the lantern light. */
const GUEST: Look = { body: 1, skin: 2, hair: 2, hairColor: 1, face: 0, robe: 4 };

export function loadMe(wallet: string | null) {
  current = wallet;
  const id = wallet ?? guestId(), saved = readSaved(wallet);
  wish = saved?.outfit ?? {};
  setState({ me: {
    wallet: id, name: nameFor(id), look: decodeLook(saved?.look) ?? (wallet ? lookFor(id) : GUEST),
    outfit: wearable(wish, getState().owned), demo: !LIVE || !wallet,
  } });
}
/** Call when the owned list changes, so nothing unowned is ever worn. */
export function dressMe() {
  const { me, owned } = getState();
  if (!me) return;
  const outfit = wearable(wish, owned);
  if (encodeOutfit(outfit) !== encodeOutfit(me.outfit)) setState({ me: { ...me, outfit } });
}
/** Changes the look on show without saving it. */
export function previewLook(look: Look) {
  const { me } = getState();
  if (me) setState({ me: { ...me, look } });
}
export function saveMe() {
  const { me } = getState();
  if (me) save(keyFor(current), { look: encodeLook(me.look), outfit: wish } satisfies Saved);
}
/** Outfit changes keep the last saved look, so an unfinished builder session is not saved by accident. */
function saveOutfit() {
  const { me } = getState();
  if (me) save(keyFor(current), { look: readSaved(current)?.look ?? encodeLook(me.look), outfit: wish } satisfies Saved);
}
export function savedLook(): Look | null { return decodeLook(readSaved(current)?.look); }
export function wear(id: string) {
  const item = ITEM_BY_ID.get(id);
  if (!item || !getState().owned.includes(id)) return;
  wish = { ...wish, [item.slot]: id };
  dressMe(); saveOutfit();
}
export function takeOff(slot: Slot) {
  wish = { ...wish };
  delete wish[slot];
  dressMe(); saveOutfit();
}
/** The picture itself, and the page around it that shows the picture as its link preview. */
export function sharePaths(me: Wizard) {
  const base = `/wizard/${me.wallet}`, tail = `?look=${encodeLook(me.look)}&wear=${encodeOutfit(me.outfit)}`;
  return { card: `${base}/card${tail}`, page: base + tail };
}
