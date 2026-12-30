import { demoOwls } from "@/lib/demo";
import { recentOwls } from "@/lib/ledger";
import { answer, route } from "@/lib/rpc";
import { LIVE_OWLS } from "@/lib/site";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
/** Owl[], newest first: from the chain when public owls are on, otherwise the regulars' post. */
export const GET = () => route(async () => answer(LIVE_OWLS ? await recentOwls(40) : demoOwls(Date.now() / 1000), 20));
