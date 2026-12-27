/** Market data from DexScreener's public API. */

export type DexPair = {
  dexId?: string;
  url?: string;
  pairAddress?: string;
  baseToken?: { address?: string; name?: string; symbol?: string };
  quoteToken?: { address?: string; name?: string; symbol?: string };
  priceNative?: string;
  priceUsd?: string;
  volume?: { h24?: number };
  liquidity?: { usd?: number };
  fdv?: number;
  marketCap?: number;
  pairCreatedAt?: number;
  info?: { imageUrl?: string };
};

export type Market = {
  mint: string;
  name?: string;
  symbol?: string;
  image?: string;
  priceUsd: number;
  /** Liquidity summed across every pool that quotes the token. */
  liquidityUsd: number;
  volume24hUsd: number;
  marketCapUsd?: number;
  /** Creation time of the oldest pool, in ms. */
  firstListedAt?: number;
  pools: number;
  url?: string;
};

const CHUNK = 30;

export async function getPairs(mints: string[]): Promise<DexPair[]> {
  const chunks: string[][] = [];
  for (let i = 0; i < mints.length; i += CHUNK) chunks.push(mints.slice(i, i + CHUNK));
  const results = await Promise.all(
    chunks.map(async (chunk) => {
      try {
        const response = await fetch(`https://api.dexscreener.com/tokens/v1/solana/${chunk.join(",")}`, {
          headers: { accept: "application/json" },
          next: { revalidate: 30 },
          signal: AbortSignal.timeout(8_000),
        });
        if (!response.ok) return [];
        const body = await response.json();
        return Array.isArray(body) ? (body as DexPair[]) : [];
      } catch {
        return [];
      }
    }),
  );
  return results.flat();
}

/** Every pool (up to DexScreener's limit of 30) that trades one token. */
export async function getTokenPools(mint: string): Promise<DexPair[]> {
  try {
    const response = await fetch(`https://api.dexscreener.com/token-pairs/v1/solana/${mint}`, {
      headers: { accept: "application/json" },
      next: { revalidate: 30 },
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) return getPairs([mint]);
    const body = await response.json();
    return Array.isArray(body) && body.length ? (body as DexPair[]) : getPairs([mint]);
  } catch {
    return getPairs([mint]);
  }
}

/** Fold a list of pools into one market summary per mint. */
export function marketsByMint(pairs: DexPair[], wanted: Iterable<string>): Map<string, Market> {
  const want = new Set(wanted);
  const out = new Map<string, Market>();
  const bestLiquidity = new Map<string, number>();

  for (const pair of pairs) {
    const liquidity = pair.liquidity?.usd ?? 0;
    const priceUsd = Number(pair.priceUsd);
    const priceNative = Number(pair.priceNative);
    const sides: { mint?: string; name?: string; symbol?: string; price: number; isBase: boolean }[] = [
      { mint: pair.baseToken?.address, name: pair.baseToken?.name, symbol: pair.baseToken?.symbol, price: priceUsd, isBase: true },
      {
        mint: pair.quoteToken?.address,
        name: pair.quoteToken?.name,
        symbol: pair.quoteToken?.symbol,
        price: priceNative > 0 ? priceUsd / priceNative : NaN,
        isBase: false,
      },
    ];
    for (const side of sides) {
      if (!side.mint || !want.has(side.mint) || !(side.price > 0)) continue;
      let market = out.get(side.mint);
      if (!market) {
        market = { mint: side.mint, priceUsd: side.price, liquidityUsd: 0, volume24hUsd: 0, pools: 0 };
        out.set(side.mint, market);
      }
      market.pools += 1;
      market.liquidityUsd += liquidity;
      market.volume24hUsd += pair.volume?.h24 ?? 0;
      if (pair.pairCreatedAt && (!market.firstListedAt || pair.pairCreatedAt < market.firstListedAt)) {
        market.firstListedAt = pair.pairCreatedAt;
      }
      // Take the headline figures from the deepest pool.
      if (liquidity >= (bestLiquidity.get(side.mint) ?? -1)) {
        bestLiquidity.set(side.mint, liquidity);
        market.priceUsd = side.price;
        market.name = side.name ?? market.name;
        market.symbol = side.symbol ?? market.symbol;
        if (side.isBase) {
          market.image = pair.info?.imageUrl ?? market.image;
          market.marketCapUsd = pair.marketCap ?? pair.fdv ?? market.marketCapUsd;
          market.url = pair.url ?? market.url;
        }
      }
    }
  }
  return out;
}
