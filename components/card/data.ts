/** Server side. Turns a share link into what the card may show. In live mode the chain has the last word, not the URL. */
import { walletKey } from "@/lib/burn";
import { DEMO_WIZARDS } from "@/lib/demo";
import { ITEMS, ITEM_BY_ID, type Item, type Rarity } from "@/lib/items";
import { inventoryOf } from "@/lib/ledger";
import { decodeLook, decodeOutfit, lookFor, nameFor, wearable, type Look, type Outfit } from "@/lib/look";
import { LIVE, TOKEN } from "@/lib/site";

export type CardRequest = { wallet: string; name: string; /** a real address, as opposed to a demo id */ real: boolean; look: Look | null; outfit: Outfit | null; demoLook: Look | null };
export type Card = {
  wallet: string; name: string; short: string; look: Look; outfit: Outfit; items: Item[]; rarity: Rarity;
  /** Whole coins; null when unknown. */ burned: number | null;
  /** "chain": checked. "demo": pretend. "unread": a real wallet whose history could not be read, so nothing is claimed. */
  source: "chain" | "demo" | "unread";
  /** False when older purchases may be missing. */ complete: boolean;
  /** The link asks for something the wallet does not seem to have. It may have been bought a moment ago, so do not store this card. */
  missing: boolean;
};
/** A visitor without a wallet: "guest", or the longer id the builder keeps on their device. */
const isGuest = (id: string) => /^(guest(-[a-z0-9]{4,12})?|me)$/.test(id);
type Query = { look?: string | null; wear?: string | null };

/** Checks the link without touching the chain. */
export function readRequest(wallet: string, { look, wear }: Query): CardRequest | string {
  const regular = DEMO_WIZARDS.find((w) => w.wallet === wallet), real = !regular && walletKey(wallet) !== null;
  if (!real && !regular && !isGuest(wallet)) return "No wizard by that name on the Row. Check the wallet address and knock again.";
  const chosen = look ? decodeLook(look) : null;
  if (look && !chosen) return "That face has smudged in the post. Open your wizard on the Row and share it afresh.";
  if (wear && !(/^\d{1,3}(\.\d{1,3}){0,5}$/.test(wear) && wear.split(".").every((n) => Number(n) < ITEMS.length))) return "That trunk will not open. Open your wizard on the Row and share it afresh.";
  return {
    wallet, real, name: regular?.name ?? nameFor(wallet), look: chosen, demoLook: regular?.look ?? null,
    outfit: wear === null || wear === undefined ? regular?.outfit ?? null : decodeOutfit(wear),
  };
}

const RANK: Record<Rarity, number> = { common: 0, rare: 1, legendary: 2 };
const listed = (outfit: Outfit) => ITEMS.filter((i) => outfit[i.slot] === i.id).sort((a, b) => RANK[b.rarity] - RANK[a.rarity] || b.price - a.price);

export async function resolveCard(r: CardRequest, live = LIVE, read: typeof inventoryOf = inventoryOf): Promise<Card> {
  const make = (look: Look, outfit: Outfit, rest: Pick<Card, "burned" | "source" | "complete"> & { missing?: boolean }): Card => {
    const items = listed(outfit);
    return { wallet: r.wallet, name: r.name, short: r.real ? `${r.wallet.slice(0, 4)}…${r.wallet.slice(-4)}` : isGuest(r.wallet) ? "Visiting wizard" : "Row regular", look, outfit, items, rarity: items[0]?.rarity ?? "common", missing: false, ...rest };
  };
  const fallback = r.look ?? r.demoLook ?? lookFor(r.wallet);
  if (!live || !r.real) {
    const outfit = r.outfit ?? {};
    return make(fallback, outfit, { burned: listed(outfit).reduce((sum, i) => sum + i.price, 0), source: "demo", complete: true });
  }
  const lacks = (items: string[]) => Object.values(r.outfit ?? {}).some((id) => !items.includes(id));
  let inventory = await read(r.wallet).catch(() => null);
  // A card shared straight after a purchase can arrive before our short-lived copy knows of it.
  if (inventory && lacks(inventory.items)) inventory = (await read(r.wallet, { fresh: true }).catch(() => null)) ?? inventory;
  if (!inventory) return make(fallback, {}, { burned: null, source: "unread", complete: false });
  let outfit: Outfit = {};
  if (r.outfit) outfit = wearable(r.outfit, inventory.items);
  else for (const { itemId } of inventory.purchases) {
    // Newest first, so the first of each slot wins.
    const item = ITEM_BY_ID.get(itemId);
    if (item && inventory.items.includes(itemId)) outfit[item.slot] ??= itemId;
  }
  const raw = inventory.purchases.reduce((sum, p) => sum + BigInt(p.burned), 0n);
  return make(r.look ?? decodeLook(inventory.look) ?? fallback, outfit, { burned: Number(raw / 10n ** BigInt(TOKEN.decimals)), source: "chain", complete: inventory.complete, missing: lacks(inventory.items) });
}
