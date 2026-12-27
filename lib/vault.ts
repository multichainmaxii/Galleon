import { addressBytes, isAddress, TOKEN_2022_PROGRAM, TOKEN_PROGRAM, WRAPPED_SOL } from "./address";
import { remember } from "./cache";
import { purseFromGbp, standingFor, type Purse, type Standing } from "./currency";
import { getPairs, marketsByMint } from "./dex";
import { getRates, type Rates } from "./rates";
import { rpc, RpcError } from "./rpc";

/** Dollar tokens we take at face value rather than asking the market. */
const AT_PAR: Record<string, string> = {
  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: "USDC",
  Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB: "USDT",
};

/** Pools thinner than this are not trusted to price anything. */
const MIN_LIQUIDITY_USD = 1_000;
/** Pools at least this deep are taken at their quoted price without a ceiling. */
const DEEP_LIQUIDITY_USD = 250_000;
/** How many distinct tokens we will price for one wallet. */
const MAX_MINTS = 150;

export type Holding = {
  mint: string;
  symbol: string;
  name?: string;
  image?: string;
  quantity: number;
  usd: number;
  purse: Purse;
  /** True when the holding was marked down to what its market could actually pay. */
  capped?: boolean;
};

export type Vault = {
  address: string;
  vaultNumber: number;
  rates: Rates;
  holdings: Holding[];
  totalUsd: number;
  totalGbp: number;
  purse: Purse;
  standing: Standing;
  /** Tokens held for which no trustworthy market was found. */
  unpriced: number;
  /** Tokens beyond the pricing limit that were not looked at. */
  skipped: number;
};

export type VaultResult =
  | { ok: true; vault: Vault }
  | { ok: false; reason: "invalid" | "is-mint" | "rates" | "rate-limited" | "unreachable"; detail?: string };

type TokenAccounts = {
  value: {
    account: {
      data: { parsed?: { info?: { mint?: string; tokenAmount?: { uiAmountString?: string; decimals?: number; amount?: string } } } };
    };
  }[];
};

/** A stable three- or four-digit vault number for an address. */
export function vaultNumberFor(address: string): number {
  const bytes = addressBytes(address);
  if (!bytes) return 0;
  return 100 + ((bytes[0] << 16) | (bytes[1] << 8) | bytes[2]) % 9_900;
}

async function load(address: string): Promise<VaultResult> {
  if (!isAddress(address)) return { ok: false, reason: "invalid" };

  const ratesPromise = getRates();
  let lamports: number;
  let tokenAccounts: TokenAccounts["value"];
  try {
    const [info, classic, modern] = await Promise.all([
      rpc<{ value: { lamports: number; owner: string; data: unknown } | null }>("getAccountInfo", [
        address,
        { encoding: "jsonParsed", dataSlice: { offset: 0, length: 0 } },
      ]),
      rpc<TokenAccounts>("getTokenAccountsByOwner", [address, { programId: TOKEN_PROGRAM }, { encoding: "jsonParsed" }]),
      rpc<TokenAccounts>("getTokenAccountsByOwner", [address, { programId: TOKEN_2022_PROGRAM }, { encoding: "jsonParsed" }]),
    ]);
    const owner = info.value?.owner;
    if (owner === TOKEN_PROGRAM || owner === TOKEN_2022_PROGRAM) return { ok: false, reason: "is-mint" };
    lamports = info.value?.lamports ?? 0;
    tokenAccounts = [...classic.value, ...modern.value];
  } catch (error) {
    if (error instanceof RpcError && error.rateLimited) return { ok: false, reason: "rate-limited" };
    return { ok: false, reason: "unreachable", detail: error instanceof Error ? error.message : undefined };
  }

  const rates = await ratesPromise;
  if (!rates) return { ok: false, reason: "rates" };

  // Sum balances per mint, leaving out empty accounts and one-of-one collectibles.
  const balances = new Map<string, number>();
  for (const { account } of tokenAccounts) {
    const info = account.data.parsed?.info;
    const amount = info?.tokenAmount;
    if (!info?.mint || !amount) continue;
    const quantity = Number(amount.uiAmountString);
    if (!(quantity > 0)) continue;
    if (amount.decimals === 0 && quantity <= 1) continue;
    balances.set(info.mint, (balances.get(info.mint) ?? 0) + quantity);
  }

  const mints = [...balances.keys()];
  const toPrice = mints.filter((mint) => !(mint in AT_PAR) && mint !== WRAPPED_SOL).slice(0, MAX_MINTS);
  const skipped = mints.filter((mint) => !(mint in AT_PAR) && mint !== WRAPPED_SOL).length - toPrice.length;
  const markets = marketsByMint(await getPairs(toPrice), toPrice);

  const holdings: Holding[] = [];
  let unpriced = 0;
  const add = (mint: string, symbol: string, name: string | undefined, quantity: number, usd: number, capped = false, image?: string) => {
    holdings.push({ mint, symbol, name, image, quantity, usd, purse: purseFromGbp(usd * rates.gbpPerUsd), capped: capped || undefined });
  };

  const sol = lamports / 1e9 + (balances.get(WRAPPED_SOL) ?? 0);
  if (sol > 0) add(WRAPPED_SOL, "SOL", "Solana", sol, sol * rates.solUsd);

  for (const [mint, quantity] of balances) {
    if (mint === WRAPPED_SOL) continue;
    if (mint in AT_PAR) {
      add(mint, AT_PAR[mint], undefined, quantity, quantity);
      continue;
    }
    const market = markets.get(mint);
    if (!market || market.liquidityUsd < MIN_LIQUIDITY_USD) {
      unpriced += 1;
      continue;
    }
    // Worthless tokens are often airdropped with a thin pool and a grand quoted
    // price. Where the market is thin, a holding counts for no more than that
    // market could pay; an established market is taken at its price.
    const face = quantity * market.priceUsd;
    const usd = market.liquidityUsd >= DEEP_LIQUIDITY_USD ? face : Math.min(face, market.liquidityUsd);
    add(mint, market.symbol ?? "—", market.name, quantity, usd, usd < face, market.image);
  }

  holdings.sort((a, b) => b.usd - a.usd);
  const totalUsd = holdings.reduce((sum, h) => sum + h.usd, 0);
  const totalGbp = totalUsd * rates.gbpPerUsd;
  const purse = purseFromGbp(totalGbp);

  return {
    ok: true,
    vault: {
      address,
      vaultNumber: vaultNumberFor(address),
      rates,
      holdings,
      totalUsd,
      totalGbp,
      purse,
      standing: standingFor(purse.galleons),
      unpriced,
      skipped,
    },
  };
}

export function getVault(address: string): Promise<VaultResult> {
  return remember(`vault:${address}`, 45_000, () => load(address), (result) => result.ok);
}
