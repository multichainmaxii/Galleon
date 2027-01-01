import { walletKey } from "@/lib/burn";
import { ITEM_BY_ID } from "@/lib/items";
import { balanceOf, soldFor } from "@/lib/ledger";
import { answer, refuse, route, rpc } from "@/lib/rpc";
import { LIVE } from "@/lib/site";
import type { Prepared } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
/**
 * What a wallet needs just before signing. The item may be left out (for owls, or to read a
 * balance). A limited item gets a fresh stock check, and the blockhash is read after it, so as
 * little time as possible passes between "there is one left" and the wallet opening.
 *
 * With an item, `price` must be the whole coins the page is about to burn. A page left open across
 * a price change would otherwise burn an amount the shop no longer accepts. That answers 412.
 */
export const GET = (req: Request) => route(async () => {
  if (!LIVE) return refuse(403, "The Row is in demo mode, so nothing can be burned.");
  const query = new URL(req.url).searchParams;
  const wallet = query.get("wallet") ?? "";
  if (!walletKey(wallet)) return refuse(400, "That is not a wallet address.");
  const itemId = query.get("item");
  const item = itemId === null ? null : ITEM_BY_ID.get(itemId);
  if (item === undefined) return refuse(400, "The Row does not sell that.");
  if (item && query.get("price") !== String(item.price)) return refuse(412, "The price has changed, reload the page to see the new one. Nothing was burned.");
  const [balance, left] = await Promise.all([balanceOf(wallet), item?.limit ? soldFor(item.id, 2_000) : null]);
  if (left && left.sold >= (left.limit ?? Infinity)) return refuse(409, `${item?.name} has sold out.`);
  if (left && !left.complete) return refuse(503, "We could not count the last few pieces. Try again in a moment.");
  type Latest = { value: { blockhash: string; lastValidBlockHeight: number } };
  const { value } = await rpc<Latest>("getLatestBlockhash", [{ commitment: "confirmed" }]);
  return answer<Prepared>({ blockhash: value.blockhash, lastValidBlockHeight: value.lastValidBlockHeight, balance });
}, { req, lane: "buyer" });
