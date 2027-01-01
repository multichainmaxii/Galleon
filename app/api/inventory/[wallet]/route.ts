import { walletKey } from "@/lib/burn";
import { inventoryOf } from "@/lib/ledger";
import { answer, refuse, route } from "@/lib/rpc";
import { LIVE } from "@/lib/site";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
/**
 * ?after=<signature> asks for an answer that includes a purchase made a moment ago. ?fresh=1 asks
 * the chain again and is never stored; the shop uses it before every purchase.
 */
export const GET = (req: Request, { params }: { params: Promise<{ wallet: string }> }) => {
  const query = new URL(req.url).searchParams;
  const after = query.get("after"), fresh = query.get("fresh") === "1";
  return route(async () => {
    if (!LIVE) return refuse(403, "The Row is in demo mode, so trunks are kept on your own device.");
    const { wallet } = await params;
    if (!walletKey(wallet)) return refuse(400, "That is not a wallet address.");
    if (after !== null && !/^[1-9A-HJ-NP-Za-km-z]{80,90}$/.test(after)) return refuse(400, "That is not a transaction signature.");
    const inventory = await inventoryOf(wallet, { after: after ?? undefined, fresh });
    return answer(inventory, after || fresh || !inventory.complete ? 0 : 15);
  }, { req, lane: after || fresh ? "check" : "crowd" });
};
