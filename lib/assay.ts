import { isAddress, isProgrammeAddress, metadataAddress, SYSTEM_PROGRAM, TOKEN_2022_PROGRAM, TOKEN_PROGRAM } from "./address";
import { remember } from "./cache";
import { getTokenPools, marketsByMint, type Market } from "./dex";
import { rpc, RpcError } from "./rpc";
import { scoreAssay, type AssayFacts, type Holder, type Scored } from "./scoring";

export type Assay = Scored & {
  mint: string;
  name: string;
  symbol: string;
  image?: string;
  supply: number;
  decimals: number;
  programme: "classic" | "token-2022";
  market?: Market;
  holders?: Holder[];
  holdersSource?: "chain" | "rugcheck";
  facts: AssayFacts;
  assayedAt: string;
};

export type AssayResult =
  | { ok: true; assay: Assay }
  | { ok: false; reason: "invalid" | "not-found" | "is-wallet" | "not-a-mint" | "rate-limited" | "unreachable"; detail?: string };

type Extension = { extension: string; state?: Record<string, any> };
type MintInfo = {
  decimals: number;
  supply: string;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  extensions?: Extension[];
};
type AccountValue = {
  owner: string;
  data: [string, string] | { parsed?: { type?: string; info?: any }; program?: string };
} | null;

/** Read name, symbol and mutability out of a Metaplex metadata account. */
export function parseMetadata(data: Uint8Array): { name: string; symbol: string; updateAuthority: Uint8Array; mutable: boolean } | null {
  try {
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    let offset = 1 + 32 + 32;
    const text = () => {
      const length = view.getUint32(offset, true);
      offset += 4;
      const value = new TextDecoder().decode(data.subarray(offset, offset + length)).replace(/\0+$/, "").trim();
      offset += length;
      return value;
    };
    const name = text();
    const symbol = text();
    text(); // uri
    offset += 2; // seller fee
    if (view.getUint8(offset++) === 1) {
      const creators = view.getUint32(offset, true);
      offset += 4 + creators * 34;
    }
    offset += 1; // primary sale happened
    const mutable = view.getUint8(offset) === 1;
    return { name, symbol, updateAuthority: data.subarray(1, 33), mutable };
  } catch {
    return null;
  }
}

function readExtensions(extensions: Extension[] | undefined): AssayFacts["enchantments"] {
  const out: AssayFacts["enchantments"] = [];
  for (const { extension, state } of extensions ?? []) {
    switch (extension) {
      case "permanentDelegate":
        if (state?.delegate) out.push({ kind: "permanent-delegate", authority: state.delegate });
        break;
      case "transferFeeConfig": {
        const bps = Number(state?.newerTransferFee?.transferFeeBasisPoints ?? state?.olderTransferFee?.transferFeeBasisPoints ?? 0);
        if (bps > 0 || state?.transferFeeConfigAuthority) {
          out.push({ kind: "transfer-fee", bps, authority: state?.transferFeeConfigAuthority ?? undefined });
        }
        break;
      }
      case "transferHook":
        if (state?.programId) out.push({ kind: "transfer-hook", authority: state.programId });
        break;
      case "defaultAccountState":
        if (state?.accountState === "frozen") out.push({ kind: "frozen-by-default" });
        break;
      case "nonTransferable":
        out.push({ kind: "non-transferable" });
        break;
      case "pausableConfig":
        if (state?.authority) out.push({ kind: "pausable", authority: state.authority });
        break;
    }
  }
  return out;
}

type RugCheckSummary = { lpLockedPct?: number };
type RugCheckReport = {
  topHolders?: { address?: string; owner?: string; pct?: number }[];
  knownAccounts?: Record<string, { name?: string; type?: string }>;
};

async function rugcheck<T>(mint: string, path: string): Promise<T | null> {
  try {
    const response = await fetch(`https://api.rugcheck.xyz/v1/tokens/${mint}/${path}`, {
      headers: { accept: "application/json" },
      // Full reports can run to megabytes, past what the data cache will hold;
      // the assay as a whole is memoised instead.
      cache: "no-store",
      signal: AbortSignal.timeout(9_000),
    });
    return response.ok ? ((await response.json()) as T) : null;
  } catch {
    return null;
  }
}

async function holdersFromChain(mint: string, supplyRaw: bigint): Promise<Holder[] | null> {
  try {
    const largest = await rpc<{ value: { address: string; amount: string }[] }>("getTokenLargestAccounts", [mint], { retry: false });
    const accounts = largest.value.filter((a) => a.amount !== "0");
    if (!accounts.length) return [];
    const owners = await rpc<{ value: AccountValue[] }>("getMultipleAccounts", [accounts.map((a) => a.address), { encoding: "jsonParsed" }]);
    return accounts.map((account, i) => {
      const data = owners.value[i]?.data;
      const owner: string | undefined = data && !Array.isArray(data) ? data.parsed?.info?.owner : undefined;
      const share = supplyRaw > 0n ? Number((BigInt(account.amount) * 1_000_000n) / supplyRaw) / 10_000 : 0;
      return { account: account.address, owner, percent: share, programme: owner ? isProgrammeAddress(owner) : false };
    });
  } catch {
    return null;
  }
}

async function holdersFromRugCheck(mint: string): Promise<Holder[] | null> {
  const report = await rugcheck<RugCheckReport>(mint, "report");
  if (!report?.topHolders) return null;
  return report.topHolders
    .filter((h) => h.address && typeof h.pct === "number")
    .map((h) => {
      const known = h.owner ? report.knownAccounts?.[h.owner] : undefined;
      return {
        account: h.address!,
        owner: h.owner,
        percent: h.pct!,
        programme: (h.owner ? isProgrammeAddress(h.owner) : false) || known?.type === "AMM" || known?.type === "LOCKER",
        label: known?.name,
      };
    });
}

async function load(mint: string): Promise<AssayResult> {
  if (!isAddress(mint)) return { ok: false, reason: "invalid" };

  const metadata = metadataAddress(mint);
  let accounts: AccountValue[];
  try {
    const result = await rpc<{ value: AccountValue[] }>("getMultipleAccounts", [
      metadata ? [mint, metadata] : [mint],
      { encoding: "jsonParsed" },
    ]);
    accounts = result.value;
  } catch (error) {
    if (error instanceof RpcError && error.rateLimited) return { ok: false, reason: "rate-limited" };
    return { ok: false, reason: "unreachable", detail: error instanceof Error ? error.message : undefined };
  }

  const account = accounts[0];
  if (!account) return { ok: false, reason: "not-found" };
  if (account.owner === SYSTEM_PROGRAM) return { ok: false, reason: "is-wallet" };
  const parsed = Array.isArray(account.data) ? undefined : account.data.parsed;
  if ((account.owner !== TOKEN_PROGRAM && account.owner !== TOKEN_2022_PROGRAM) || parsed?.type !== "mint") {
    return { ok: false, reason: "not-a-mint" };
  }
  const info = parsed.info as MintInfo;
  const supplyRaw = BigInt(info.supply);
  const supply = Number(supplyRaw) / 10 ** info.decimals;

  const [pairs, summary, chainHolders] = await Promise.all([
    getTokenPools(mint),
    rugcheck<RugCheckSummary>(mint, "report/summary"),
    holdersFromChain(mint, supplyRaw),
  ]);
  const market = marketsByMint(pairs, [mint]).get(mint);
  let holders = chainHolders;
  let holdersSource: Assay["holdersSource"] = chainHolders ? "chain" : undefined;
  if (!holders) {
    holders = await holdersFromRugCheck(mint);
    if (holders) holdersSource = "rugcheck";
  }

  // Name and mutability: Metaplex metadata first, then Token-2022's own metadata.
  const metaAccount = accounts[1];
  const metaplex =
    metaAccount && Array.isArray(metaAccount.data) ? parseMetadata(Buffer.from(metaAccount.data[0], "base64")) : null;
  const ownMeta = info.extensions?.find((e) => e.extension === "tokenMetadata")?.state;
  let metadataMutable: boolean | undefined;
  if (metaplex) metadataMutable = metaplex.mutable;
  else if (ownMeta) metadataMutable = Boolean(ownMeta.updateAuthority);

  const facts: AssayFacts = {
    mintAuthority: info.mintAuthority,
    freezeAuthority: info.freezeAuthority,
    token2022: account.owner === TOKEN_2022_PROGRAM,
    enchantments: readExtensions(info.extensions),
    metadataMutable,
    holders: holders ?? undefined,
    liquidityUsd: market?.liquidityUsd,
    marketCapUsd: market?.marketCapUsd,
    hasMarket: Boolean(market),
    firstListedAt: market?.firstListedAt,
    lpLockedPct: typeof summary?.lpLockedPct === "number" ? summary.lpLockedPct : undefined,
    now: Date.now(),
  };

  return {
    ok: true,
    assay: {
      ...scoreAssay(facts),
      mint,
      name: market?.name || metaplex?.name || ownMeta?.name || "Unnamed coin",
      symbol: market?.symbol || metaplex?.symbol || ownMeta?.symbol || "—",
      image: market?.image,
      supply,
      decimals: info.decimals,
      programme: facts.token2022 ? "token-2022" : "classic",
      market,
      holders: holders ?? undefined,
      holdersSource,
      facts,
      assayedAt: new Date(facts.now).toISOString(),
    },
  };
}

export function getAssay(mint: string): Promise<AssayResult> {
  return remember(`assay:${mint}`, 60_000, () => load(mint), (result) => result.ok);
}
