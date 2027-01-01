import { confirmation } from "@/lib/ledger";
import { answer, refuse, route } from "@/lib/rpc";
import { LIVE } from "@/lib/site";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
export const GET = (req: Request) => route(async () => {
  if (!LIVE) return refuse(403, "The Row is in demo mode, so there is nothing to confirm.");
  const signature = new URL(req.url).searchParams.get("signature") ?? "";
  if (!/^[1-9A-HJ-NP-Za-km-z]{80,90}$/.test(signature)) return refuse(400, "That is not a transaction signature.");
  return answer(await confirmation(signature));
}, { req, lane: "buyer" });
