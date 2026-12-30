import { answer, refuse, route } from "@/lib/rpc";
import { RANGES, getCandles, type Range } from "@/lib/stats";

export const dynamic = "force-dynamic";
/** ?range=day|week|all (week by default). Answers Candle[], oldest first. */
export const GET = (req: Request) => route(async () => {
  const range = new URL(req.url).searchParams.get("range") ?? "week";
  if (!Object.hasOwn(RANGES, range)) return refuse(400, "Range must be day, week or all.");
  const candles = await getCandles(range as Range);
  return candles ? answer(candles, 60) : refuse(503, "The chart is having a rest. Try again in a moment.");
});
