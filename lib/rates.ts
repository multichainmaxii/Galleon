import { GBP_PER_GALLEON } from "./currency";
import { WRAPPED_SOL } from "./address";
import { remember } from "./cache";

export type Rates = {
  solUsd: number;
  solGbp: number;
  gbpPerUsd: number;
  /** Galleons to one SOL. */
  galleonsPerSol: number;
  asOf: string;
};

async function getJson<T>(url: string, revalidate: number): Promise<T> {
  const response = await fetch(url, {
    headers: { accept: "application/json" },
    next: { revalidate },
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error(`${new URL(url).host} answered ${response.status}`);
  return response.json() as Promise<T>;
}

async function fromCoinGecko(): Promise<Rates> {
  const data = await getJson<{ solana?: { usd?: number; gbp?: number } }>(
    "https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd,gbp",
    60,
  );
  const usd = data.solana?.usd;
  const gbp = data.solana?.gbp;
  if (!usd || !gbp) throw new Error("CoinGecko returned no price");
  return build(usd, gbp / usd);
}

async function fromDexAndFx(): Promise<Rates> {
  const [pairs, fx] = await Promise.all([
    getJson<{ baseToken?: { address?: string }; priceUsd?: string; liquidity?: { usd?: number } }[]>(
      `https://api.dexscreener.com/tokens/v1/solana/${WRAPPED_SOL}`,
      60,
    ),
    getJson<{ rates?: { GBP?: number } }>("https://api.frankfurter.dev/v1/latest?base=USD&symbols=GBP", 3600),
  ]);
  const best = pairs
    .filter((p) => p.baseToken?.address === WRAPPED_SOL && p.priceUsd)
    .sort((a, b) => (b.liquidity?.usd ?? 0) - (a.liquidity?.usd ?? 0))[0];
  const usd = Number(best?.priceUsd);
  const gbpPerUsd = fx.rates?.GBP;
  if (!usd || !gbpPerUsd) throw new Error("No fallback price");
  return build(usd, gbpPerUsd);
}

function build(solUsd: number, gbpPerUsd: number): Rates {
  const solGbp = solUsd * gbpPerUsd;
  return { solUsd, solGbp, gbpPerUsd, galleonsPerSol: solGbp / GBP_PER_GALLEON, asOf: new Date().toISOString() };
}

/** Today's rates, or null if every source is silent. */
export function getRates(): Promise<Rates | null> {
  return remember(
    "rates",
    60_000,
    async () => {
      try {
        return await fromCoinGecko();
      } catch {
        try {
          return await fromDexAndFx();
        } catch {
          return null;
        }
      }
    },
    (rates) => rates !== null,
  );
}
