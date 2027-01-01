import { ITEMS, ITEM_BY_ID, type Slot } from "./items";

export const SKINS = ["#ffd9bd", "#f3b98f", "#d8935f", "#a8653c", "#70402a", "#9fd6b4"] as const;
export const HAIR_COLORS = ["#3b2440", "#8a4a2b", "#e8933a", "#f6d977", "#e9e4f5", "#e2557f", "#35a7a0", "#6d4be0"] as const;
export const ROBE_COLORS = ["#6b4bc9", "#1f8f8a", "#d9527a", "#e08a2c", "#3a6fd1", "#4c9a45"] as const;
export const BODIES = ["round", "tall", "tiny", "sturdy"] as const;
export const HAIRS = ["none", "bob", "curls", "spikes", "bun", "long", "swoop"] as const;
export const FACES = ["beaming", "sly", "dreamy", "gobsmacked", "bearded", "spectacled"] as const;

/** Indexes into the lists above. This is the free part of an avatar. */
export type Look = { body: number; skin: number; hair: number; hairColor: number; face: number; robe: number };
/** The wizard a guest starts as: silver hair pinned up in a bun, a broad smile and a moss green robe with pale braid. */
export const GUEST_LOOK: Readonly<Look> = { body: 0, skin: 1, hair: 4, hairColor: 4, face: 0, robe: 5 };
/** What is worn, by slot. Only owned items may be here. */
export type Outfit = Partial<Record<Slot, string>>;
export type Wizard = { wallet: string; name: string; look: Look; outfit: Outfit; demo: boolean };

const SIZES: [keyof Look, number][] = [
  ["body", BODIES.length], ["skin", SKINS.length], ["hair", HAIRS.length],
  ["hairColor", HAIR_COLORS.length], ["face", FACES.length], ["robe", ROBE_COLORS.length],
];

/** Six characters, one digit per choice, e.g. "012345". Safe in a memo and a URL. */
export const encodeLook = (look: Look) => SIZES.map(([k]) => look[k].toString(36)).join("");
export function decodeLook(code: string | null | undefined): Look | null {
  if (!code || code.length !== SIZES.length) return null;
  const out = {} as Look;
  for (let i = 0; i < SIZES.length; i++) {
    const n = parseInt(code[i], 36);
    if (!(n >= 0 && n < SIZES[i][1])) return null;
    out[SIZES[i][0]] = n;
  }
  return out;
}

export function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
/** A small seeded random source; the same seed always gives the same street. */
export function rng(seed: number | string) {
  let a = typeof seed === "string" ? hash(seed) : seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Everybody has a face, even before they choose one. */
export function lookFor(wallet: string): Look {
  const r = rng(wallet);
  const out = {} as Look;
  for (const [k, n] of SIZES) out[k] = Math.floor(r() * n);
  return out;
}
const FIRST = ["Bramble", "Pip", "Juniper", "Fennel", "Marzipan", "Tansy", "Bartleby", "Clementine", "Figgy", "Ottoline", "Quill", "Saffron", "Tumble", "Wisp", "Biscuit", "Peregrine"];
const LAST = ["Thunderpocket", "Goldwhistle", "Moonbutton", "Sparkwell", "Nettlecrown", "Coppertoe", "Starkettle", "Fizzlewick", "Honeycomet", "Brightcauldron", "Velvetbeard", "Candlemere"];
export function nameFor(wallet: string): string {
  const r = rng(`name:${wallet}`);
  return `${FIRST[Math.floor(r() * FIRST.length)]} ${LAST[Math.floor(r() * LAST.length)]}`;
}

/** Outfit as dot-separated item numbers in catalogue order, for share links. Append only to ITEMS or old links break. */
export const encodeOutfit = (o: Outfit) =>
  Object.values(o).map((id) => ITEMS.findIndex((i) => i.id === id)).filter((n) => n >= 0).sort((a, b) => a - b).join(".");
export function decodeOutfit(code: string | null | undefined): Outfit {
  const out: Outfit = {};
  for (const part of (code ?? "").split(".").slice(0, 6)) {
    const found = /^\d{1,3}$/.test(part) ? ITEMS[Number(part)] : undefined;
    if (found) out[found.slot] = found.id;
  }
  return out;
}
/** Drops anything the wallet does not own. */
export function wearable(outfit: Outfit, owned: Iterable<string>): Outfit {
  const have = new Set(owned);
  const out: Outfit = {};
  for (const id of Object.values(outfit)) {
    const found = id ? ITEM_BY_ID.get(id) : undefined;
    if (found && have.has(found.id)) out[found.slot] = found.id;
  }
  return out;
}
