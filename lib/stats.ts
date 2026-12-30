/** Server side only. Numbers for the Vault, all from free public sources, all allowed to be missing. */
import { cached, rpc, webJson } from "./rpc";
import { TOKEN } from "./site";
import type { Candle, Stats } from "./types";

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
const num = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};

/** Counts in raw units, so nothing is lost to rounding, then turns the answer into whole coins. */
export function burnedFrom(rawSupply: unknown): { burned: number; supply: number } | null {
  if (typeof rawSupply !== "string" || !/^\d+$/.test(rawSupply)) return null;
  const unit = 10 ** TOKEN.decimals;
  const supply = BigInt(rawSupply);
  const burned = BigInt(TOKEN.struck) * BigInt(unit) - supply;
  return burned < 0n ? null : { burned: Number(burned) / unit, supply: Number(supply) / unit };
}

export type Market = Pick<Stats, "priceUsd" | "change24h" | "volume24h" | "marketCap" | "pair">;
const NO_MARKET: Market = { priceUsd: null, change24h: null, volume24h: null, marketCap: null, pair: null };
/** The deepest pool that sells $GALLEON itself. */
export function marketFrom(reply: unknown): Market | null {
  const pools = (Array.isArray(reply) ? reply : []).map(obj).filter((p) => p.chainId === "solana" && obj(p.baseToken).address === TOKEN.mint);
  const depth = (p: Record<string, unknown>) => [num(obj(p.liquidity).usd) ?? 0, num(obj(p.volume).h24) ?? 0];
  const [best] = pools.sort((a, b) => depth(b)[0] - depth(a)[0] || depth(b)[1] - depth(a)[1]);
  if (!best) return null;
  return {
    priceUsd: num(best.priceUsd), change24h: num(obj(best.priceChange).h24), volume24h: num(obj(best.volume).h24),
    marketCap: num(best.marketCap) ?? num(best.fdv),
    pair: typeof best.pairAddress === "string" && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(best.pairAddress) ? best.pairAddress : null,
  };
}

/** Oldest first, one per moment, broken rows dropped. */
export function candlesFrom(reply: unknown): Candle[] | null {
  const rows = obj(obj(obj(reply).data).attributes).ohlcv_list;
  if (!Array.isArray(rows)) return null;
  const byTime = new Map<number, Candle>();
  for (const row of rows) {
    if (!Array.isArray(row)) continue;
    const [t, o, h, l, c] = row.map(num);
    if (t && o && h && l && c) byTime.set(t, { t, o, h, l, c });
  }
  return [...byTime.values()].sort((a, b) => a.t - b.t);
}

/** Throws inside the cache when a source is down, so the last good answer is kept instead. */
const need = <T>(v: T | null): T => {
  if (v === null) throw new Error("No data");
  return v;
};
const supply = () => cached("supply", 20_000, async () =>
  need(burnedFrom(obj(obj(await rpc("getTokenSupply", [TOKEN.mint, { commitment: "confirmed" }])).value).amount)), true).catch(() => null);
const market = () => cached("market", 30_000, async () =>
  need(marketFrom(await webJson(`https://api.dexscreener.com/token-pairs/v1/solana/${TOKEN.mint}`))), true).catch(() => NO_MARKET);

export async function getStats(): Promise<Stats> {
  const [s, m] = await Promise.all([supply(), market()]);
  return { burned: s?.burned ?? null, supply: s?.supply ?? null, ...m, updatedAt: Date.now() };
}

export const RANGES = {
  day: { unit: "minute", step: 15, limit: 96 },
  week: { unit: "hour", step: 1, limit: 168 },
  all: { unit: "hour", step: 12, limit: 730 },
} as const;
export type Range = keyof typeof RANGES;

/** Price candles in US dollars, or null when the source has no answer. */
export async function getCandles(range: Range): Promise<Candle[] | null> {
  const { pair } = await market();
  if (!pair) return null;
  const { unit, step, limit } = RANGES[range];
  return cached(`candles:${pair}:${range}`, 60_000, async () => need(candlesFrom(await webJson(
    `https://api.geckoterminal.com/api/v2/networks/solana/pools/${pair}/ohlcv/${unit}?aggregate=${step}&limit=${limit}&currency=usd&token=base`))), true).catch(() => null);
}
