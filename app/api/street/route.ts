import { DEMO_WIZARDS, demoOwls } from "@/lib/demo";
import { inventoryOf, recentOwls, recentPurchases } from "@/lib/ledger";
import { ITEM_BY_ID } from "@/lib/items";
import { decodeLook, lookFor, nameFor, type Outfit, type Wizard } from "@/lib/look";
import { answer, cached, route } from "@/lib/rpc";
import { LIVE_OWLS } from "@/lib/site";
import type { Purchase, StreetFeed } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
const CROWD = 14;

/** Dresses a buyer in their newest item for each slot. */
async function wizardFor(wallet: string, recent: Purchase[]): Promise<Wizard> {
  const mine = recent.filter((p) => p.wallet === wallet);
  const inv = await inventoryOf(wallet).catch(() => null);
  // Without an inventory, show only what needs no stock check.
  const owned = new Set(inv?.items ?? mine.filter((p) => !ITEM_BY_ID.get(p.itemId)?.limit).map((p) => p.itemId));
  const outfit: Outfit = {};
  for (const { itemId } of inv?.purchases ?? mine) {
    const item = ITEM_BY_ID.get(itemId);
    if (item && owned.has(itemId)) outfit[item.slot] ??= itemId;
  }
  const code = inv?.look ?? mine.find((p) => p.look)?.look;
  return { wallet, name: nameFor(wallet), look: decodeLook(code) ?? lookFor(wallet), outfit, demo: false };
}

/** Real buyers first, then labelled regulars. If the chain is quiet or away, the regulars hold the street. */
const feed = () => cached("street", 25_000, async (): Promise<StreetFeed> => {
  const [purchases, posted] = await Promise.all([
    recentPurchases(40).catch(() => []), LIVE_OWLS ? recentOwls(20).catch(() => []) : [],
  ]);
  const buyers = [...new Set(purchases.map((p) => p.wallet))].slice(0, CROWD);
  const real = await Promise.all(buyers.map((w) => wizardFor(w, purchases)));
  return {
    wizards: [...real, ...DEMO_WIZARDS.slice(0, CROWD - real.length)],
    purchases, owls: LIVE_OWLS ? posted : demoOwls(Date.now() / 1000),
  };
});
export const GET = () => route(async () => answer(await feed(), 20));
