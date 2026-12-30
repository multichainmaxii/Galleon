import { walletKey } from "@/lib/burn";
import { inventoryOf } from "@/lib/ledger";
import { answer, refuse, route } from "@/lib/rpc";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
/** ?after=<signature> asks for an answer that includes a purchase made a moment ago. */
export const GET = (req: Request, { params }: { params: Promise<{ wallet: string }> }) => route(async () => {
  const { wallet } = await params;
  if (!walletKey(wallet)) return refuse(400, "That is not a wallet address.");
  const after = new URL(req.url).searchParams.get("after");
  if (after !== null && !/^[1-9A-HJ-NP-Za-km-z]{80,90}$/.test(after)) return refuse(400, "That is not a transaction signature.");
  const inventory = await inventoryOf(wallet, after ?? undefined);
  return answer(inventory, after || !inventory.complete ? 0 : 15);
});
