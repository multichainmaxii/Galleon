import { confirmation } from "@/lib/ledger";
import { answer, refuse, route } from "@/lib/rpc";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
export const GET = (req: Request) => route(async () => {
  const signature = new URL(req.url).searchParams.get("signature") ?? "";
  if (!/^[1-9A-HJ-NP-Za-km-z]{80,90}$/.test(signature)) return refuse(400, "That is not a transaction signature.");
  return answer(await confirmation(signature));
});
