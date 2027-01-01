import { stock } from "@/lib/ledger";
import { ITEMS } from "@/lib/items";
import { answer, route } from "@/lib/rpc";
import { LIVE } from "@/lib/site";
import type { Stock } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
/** Before real burns open nothing can have sold, so there is no need to ask the chain. */
const full = (): Stock => Object.fromEntries(ITEMS.flatMap((i) => (i.limit ? [[i.id, { sold: 0, limit: i.limit }]] : [])));
/** Limited items only. */
export const GET = () => route(async () => answer(LIVE ? await stock() : full(), 20));
