import { answer, route } from "@/lib/rpc";
import { getStats } from "@/lib/stats";

export const dynamic = "force-dynamic";
export const GET = () => route(async () => answer(await getStats(), 20));
