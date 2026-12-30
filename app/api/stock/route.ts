import { stock } from "@/lib/ledger";
import { answer, route } from "@/lib/rpc";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
/** Limited items only. */
export const GET = () => route(async () => answer(await stock(), 20));
