/**
 * Server side only. The chain is the shop's only record: a purchase is a burn of $GALLEON with a
 * memo naming the item, and this file decides which transactions count.
 */
import { BUY_PREFIX, MEMO_PROGRAM, OWL_MARKER, OWL_PREFIX, STREET_MARKER, itemMarker, toRaw, tokenAccountOf, walletKey } from "./burn";
import { ITEMS, ITEM_BY_ID } from "./items";
import { decodeLook, encodeLook, nameFor } from "./look";
import { clean } from "./owltext";
import { ChainError, cached, forever, peek, rpc } from "./rpc";
import { TOKEN } from "./site";
import type { Inventory, Owl, Purchase, Stock } from "./types";

/* ---------- Prices ---------- */

/**
 * Old prices, so changing one never voids a past purchase. When a price in items.ts changes, add
 * the OLD price here with `until` (unix seconds) set about ten minutes after the release, which
 * also covers anybody who was signing at that moment. Oldest first.
 */
export type PriceHistory = Readonly<Record<string, readonly { until: number; price: number }[]>>;
export const PRICE_HISTORY: PriceHistory = {};

/** Whole coins asked for an item at a block time. With no block time, the lowest price it ever had. */
export function priceAt(itemId: string, time: number | null, history: PriceHistory = PRICE_HISTORY): number | null {
  const item = ITEM_BY_ID.get(itemId);
  if (!item) return null;
  const past = history[itemId] ?? [];
  if (time === null) return Math.min(item.price, ...past.map((p) => p.price));
  return past.find((p) => time < p.until)?.price ?? item.price;
}

/* ---------- Reading one transaction ---------- */

export type RawInstruction = { programIdIndex: number; accounts: number[]; data: string };
/** The parts of a getTransaction answer (encoding "json") that matter here. */
export type RawTx = {
  slot: number; blockTime: number | null; transactionIndex?: number;
  meta: {
    err: unknown;
    innerInstructions?: { index: number; instructions: RawInstruction[] }[] | null;
    loadedAddresses?: { writable: string[]; readonly: string[] } | null;
  } | null;
  transaction: {
    signatures: string[];
    message: { header: { numRequiredSignatures: number }; accountKeys: string[]; instructions: RawInstruction[] };
  };
};

const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
export function fromBase58(text: string): Uint8Array | null {
  const out: number[] = [];
  for (const char of text) {
    let carry = B58.indexOf(char);
    if (carry < 0) return null;
    for (let i = 0; i < out.length; i++) {
      carry += out[i] * 58;
      out[i] = carry & 255;
      carry >>= 8;
    }
    for (; carry; carry >>= 8) out.push(carry & 255);
  }
  for (let i = 0; i < text.length && text[i] === "1"; i++) out.push(0);
  return Uint8Array.from(out.reverse());
}

const MEMO = MEMO_PROGRAM.toBase58();
const MEMO_V1 = "Memo1UhkJRfHyvLMcVucJwxXeuD728EqVDDwQDxFMNo";
const STREET = STREET_MARKER.toBase58();
const OWLS = OWL_MARKER.toBase58();

type Step = { program: string; accounts: string[]; data: string };
type Opened = { signers: Set<string>; keys: string[]; top: Step[]; inner: Step[] };

function open(tx: RawTx | null | undefined): Opened | null {
  if (!tx?.meta || tx.meta.err !== null || !tx.transaction?.signatures?.[0]) return null;
  const { header, accountKeys, instructions } = tx.transaction.message;
  const loaded = tx.meta.loadedAddresses;
  const keys = [...accountKeys, ...(loaded?.writable ?? []), ...(loaded?.readonly ?? [])];
  const step = (i: RawInstruction): Step => ({ program: keys[i.programIdIndex] ?? "", accounts: i.accounts.map((n) => keys[n] ?? ""), data: i.data });
  return {
    signers: new Set(accountKeys.slice(0, header.numRequiredSignatures)), keys,
    top: instructions.map(step), inner: (tx.meta.innerInstructions ?? []).flatMap((g) => g.instructions.map(step)),
  };
}

/** The single memo with this prefix, if there is exactly one anywhere and it is a direct, signed one. */
function soleMemo(tx: Opened, prefix: string): { text: string; by: string[] } | null {
  const read = (s: Step) => {
    if (s.program !== MEMO && s.program !== MEMO_V1) return null;
    const data = fromBase58(s.data);
    const text = data && new TextDecoder().decode(data);
    return text?.startsWith(prefix) ? text : null;
  };
  if (tx.inner.some((s) => read(s) !== null)) return null;
  const found = tx.top.filter((s) => read(s) !== null);
  if (found.length !== 1 || found[0].program !== MEMO) return null;
  return { text: read(found[0]) as string, by: found[0].accounts.filter((a) => tx.signers.has(a)) };
}

/**
 * Decides whether a transaction is a valid purchase. All of this must hold: it succeeded; it has
 * exactly one buy memo, called directly and signed by the wallet; it has exactly one direct burn
 * of $GALLEON, from that wallet's own token account and on that wallet's own authority; the burn
 * carries the street and item markers; and it burned at least the price at the time. Anything done
 * from inside another program is never counted as payment.
 */
export function parsePurchase(raw: RawTx | null | undefined, history: PriceHistory = PRICE_HISTORY): Purchase | null {
  const tx = open(raw);
  if (!raw || !tx) return null;
  const memo = soleMemo(tx, BUY_PREFIX);
  if (!memo) return null;
  const [itemId, code] = memo.text.slice(BUY_PREFIX.length).split(":");
  const price = priceAt(itemId, raw.blockTime ?? null, history);
  if (price === null) return null;

  const burns: { from: string; by: string; extra: string[]; amount: bigint }[] = [];
  for (const s of tx.top) {
    if (s.program !== TOKEN.program || s.accounts[1] !== TOKEN.mint) continue;
    const data = fromBase58(s.data);
    if (!data || !(data[0] === 8 || data[0] === 15)) continue;
    if (data.length !== (data[0] === 8 ? 9 : 10) || (data[0] === 15 && data[9] !== TOKEN.decimals)) return null;
    burns.push({ from: s.accounts[0], by: s.accounts[2], extra: s.accounts.slice(3), amount: new DataView(data.buffer).getBigUint64(1, true) });
  }
  if (burns.length !== 1) return null;
  const [burn] = burns;
  const key = walletKey(burn.by);
  if (!key || !tx.signers.has(burn.by) || !memo.by.includes(burn.by)) return null;
  if (burn.from !== tokenAccountOf(key).toBase58()) return null;
  if (!burn.extra.includes(STREET) || !burn.extra.includes(itemMarker(itemId).toBase58())) return null;
  if (burn.amount < toRaw(price)) return null;

  const look = decodeLook(code);
  return {
    signature: raw.transaction.signatures[0], slot: raw.slot, time: raw.blockTime ?? null, wallet: burn.by, itemId,
    burned: burn.amount.toString(), look: look && encodeLook(look),
  };
}

/** A public owl: one signed memo, our marker, and words that pass the same checks as when written. */
export function parseOwl(raw: RawTx | null | undefined): Owl | null {
  const tx = open(raw);
  if (!raw || !tx || !tx.keys.includes(OWLS)) return null;
  const memo = soleMemo(tx, OWL_PREFIX);
  if (!memo || memo.by.length !== 1) return null;
  const rest = memo.text.slice(OWL_PREFIX.length);
  const cut = rest.indexOf(":");
  const to = rest.slice(0, cut);
  if (cut < 1 || (to !== "street" && !walletKey(to))) return null;
  const words = clean(rest.slice(cut + 1));
  if (!words.ok) return null;
  const from = memo.by[0];
  return {
    id: raw.transaction.signatures[0], kind: to === "street" ? "street" : "wizard", from, fromName: nameFor(from),
    to: to === "street" ? null : to, text: words.text, time: raw.blockTime ?? 0, demo: false,
  };
}

/* ---------- Reading the chain ---------- */

type Signature = {
  signature: string; slot: number; err: unknown; memo: string | null; blockTime?: number | null;
  transactionIndex?: number; confirmationStatus?: string | null;
};
/** Only entries that could be ours are held. `cursor` is the newest finalized transaction seen. */
type History = { list: Signature[]; cursor?: string; complete: boolean };
const PAGE = 1000;
/** Ten thousand transactions per address. Past that, `complete` is false and nothing is hidden. */
const MAX_PAGES = 10;
const FRESH = 2_000;
const LISTS = 30_000;
const finalized = (s: Signature) => s.confirmationStatus === "finalized";

/** Every galleon transaction touching an address, newest first. Later reads fetch only what came after the cursor. */
function historyOf(address: string, maxAge = LISTS): Promise<History> {
  const key = `history:${address}`;
  return cached(key, maxAge, async () => {
    const last = peek<History>(key);
    const old = last?.complete ? last : undefined;
    const list: Signature[] = [];
    let cursor: string | undefined;
    let before: string | undefined;
    let complete = false;
    for (let page = 0; page < MAX_PAGES && !complete; page++) {
      const got = await rpc<Signature[]>("getSignaturesForAddress", [address, {
        limit: PAGE, commitment: "confirmed", ...(before && { before }), ...(old?.cursor && { until: old.cursor }),
      }]);
      list.push(...got.filter((s) => says(s, "galleon:")));
      cursor ??= got.find(finalized)?.signature;
      before = got.at(-1)?.signature;
      complete = got.length < PAGE;
    }
    const seen = new Set(list.map((s) => s.signature));
    const settled = (old?.list ?? []).filter((s) => finalized(s) && !seen.has(s.signature));
    return { list: [...list, ...settled], cursor: cursor ?? old?.cursor, complete };
  });
}

/** Keeps only what the parsers use, so the lasting cache stays small. */
function slim(tx: RawTx): RawTx {
  const step = ({ programIdIndex, accounts, data }: RawInstruction): RawInstruction => ({ programIdIndex, accounts, data });
  const { header, accountKeys, instructions } = tx.transaction.message;
  return {
    slot: tx.slot, blockTime: tx.blockTime ?? null, transactionIndex: tx.transactionIndex,
    meta: tx.meta && {
      err: tx.meta.err, loadedAddresses: tx.meta.loadedAddresses ?? null,
      innerInstructions: (tx.meta.innerInstructions ?? []).map((g) => ({ index: g.index, instructions: g.instructions.map(step) })),
    },
    transaction: {
      signatures: tx.transaction.signatures.slice(0, 1),
      message: { header: { numRequiredSignatures: header.numRequiredSignatures }, accountKeys, instructions: instructions.map(step) },
    },
  };
}

/** One transaction. Settled ones are kept for good; very new ones only briefly, in case of a fork. */
async function transaction(signature: string, settled: boolean): Promise<RawTx | null> {
  const read = async () => {
    const got = await rpc<RawTx | null>("getTransaction", [signature, { encoding: "json", commitment: "confirmed", maxSupportedTransactionVersion: 1 }]);
    if (!got) throw new ChainError("missing", 404);
    return slim(got);
  };
  try {
    return await (settled ? forever(`tx1:${signature}`, read) : cached(`tx-new:${signature}`, 20_000, read));
  } catch (e) {
    if (e instanceof ChainError && e.code === 404) return null;
    if (e instanceof ChainError && e.code === -32015) return UNREADABLE; // A newer format than our own shop ever makes.
    throw e;
  }
}
const UNREADABLE: RawTx = { slot: 0, blockTime: null, meta: null, transaction: { signatures: [], message: { header: { numRequiredSignatures: 0 }, accountKeys: [], instructions: [] } } };

type Read<T> = { found: (T & { order: number })[]; complete: boolean };
/** Fetches and parses the listed transactions. `order` is oldest first. Any that cannot be read make it incomplete. */
async function readAll<T>(list: Signature[], parse: (tx: RawTx) => T | null): Promise<Read<T>> {
  let complete = true;
  const oldest = [...list].reverse();
  const all = await Promise.all(oldest.map(async (s, order) => {
    try {
      const tx = await transaction(s.signature, s.confirmationStatus === "finalized");
      if (!tx) complete = false;
      const value = tx && parse(tx);
      return value && { ...value, order };
    } catch {
      complete = false;
      return null;
    }
  }));
  return { found: all.filter((v) => v !== null), complete };
}

const says = (s: Signature, text: string) => s.err === null && !!s.memo?.includes(text);

/* ---------- Stock ---------- */

export type Sold = { sold: number; limit: number | null; /** signatures that earned a piece */ winners: Set<string>; complete: boolean };

/** Chain order: slot, then place in the block, then the order the node listed them in. Input must be oldest first. */
export function inChainOrder<T extends { slot: number; index?: number }>(list: readonly T[]): T[] {
  return list.map((v, n) => ({ v, n })).sort((a, b) =>
    a.v.slot - b.v.slot || (a.v.index !== undefined && b.v.index !== undefined ? a.v.index - b.v.index : 0) || a.n - b.n).map((x) => x.v);
}

/**
 * How many of an item have been sold, and to whom. Only the first `limit` valid purchases count.
 *
 * The race: nothing on chain can refuse a burn because the shop is sold out, so if two people sign
 * for the last piece within seconds, both burns succeed and the later one earns nothing. The
 * window is kept small by /api/prepare, which reads the stock afresh just before the wallet opens,
 * and by the short life of a blockhash. The loser is told plainly by /api/confirm.
 */
export async function soldFor(itemId: string, maxAge = LISTS): Promise<Sold> {
  const item = ITEM_BY_ID.get(itemId);
  if (!item) throw new ChainError("Unknown item");
  const history = await historyOf(itemMarker(itemId).toBase58(), maxAge);
  const list = history.list.filter((s) => says(s, BUY_PREFIX + itemId));
  const index = new Map(list.map((s) => [s.signature, s.transactionIndex]));
  const { found, complete } = await readAll(list, parsePurchase);
  const valid = inChainOrder(found.filter((p) => p.itemId === itemId).map((p) => ({ ...p, index: index.get(p.signature) })));
  const won = item.limit ? valid.slice(0, item.limit) : valid;
  return { sold: won.length, limit: item.limit ?? null, winners: new Set(won.map((p) => p.signature)), complete: complete && history.complete };
}

const LIMITED = ITEMS.filter((i) => i.limit);
export async function stock(): Promise<Stock> {
  return cached("stock", 20_000, async () => {
    const rows = await Promise.all(LIMITED.map(async (i) => {
      const { sold, complete } = await soldFor(i.id);
      if (!complete) throw new ChainError("stock is incomplete");
      return [i.id, { sold, limit: i.limit as number }] as const;
    }));
    return Object.fromEntries(rows);
  }, true);
}

/* ---------- Wallets ---------- */

/**
 * Everything a wallet has bought. `after` is a signature the caller has just seen confirmed; it
 * skips the caches and is included even if the node's list has not caught up.
 */
export async function inventoryOf(wallet: string, after?: string): Promise<Inventory> {
  const key = walletKey(wallet);
  if (!key) throw new ChainError("Not a wallet");
  const history = await historyOf(tokenAccountOf(key).toBase58(), after ? FRESH : LISTS);
  const list = history.list.filter((s) => says(s, BUY_PREFIX));
  if (after && !history.list.some((s) => s.signature === after)) list.unshift({ signature: after, slot: 0, err: null, memo: null });
  const read = await readAll(list, parsePurchase);
  let complete = read.complete && history.complete;
  const purchases: Purchase[] = read.found.filter((p) => p.wallet === wallet)
    .sort((a, b) => b.order - a.order).map(({ order: _, ...p }) => p);

  const items = new Set<string>();
  const sold = new Map<string, Promise<Sold | null>>();
  for (const p of purchases) {
    if (!ITEM_BY_ID.get(p.itemId)?.limit) { items.add(p.itemId); continue; }
    if (!sold.has(p.itemId)) sold.set(p.itemId, soldFor(p.itemId, after ? FRESH : LISTS).catch(() => null));
    const s = await sold.get(p.itemId);
    if (s?.winners.has(p.signature) && s.complete) items.add(p.itemId);
    else if (!s?.complete || (after === p.signature && s.sold < (s.limit ?? Infinity))) complete = false;
  }
  return { wallet, items: [...items], look: purchases.find((p) => p.look)?.look ?? null, purchases, complete };
}

/** The balance a purchase can spend, in raw units: the wallet's main $GALLEON account. */
export async function balanceOf(wallet: string): Promise<string> {
  const key = walletKey(wallet);
  if (!key) throw new ChainError("Not a wallet");
  type Account = { value: { data: [string, string]; owner: string } | null };
  const { value } = await rpc<Account>("getAccountInfo", [tokenAccountOf(key).toBase58(), { encoding: "base64", commitment: "confirmed", dataSlice: { offset: 64, length: 8 } }]);
  if (!value || value.owner !== TOKEN.program) return "0";
  return Buffer.from(value.data[0], "base64").readBigUInt64LE(0).toString();
}

/* ---------- The street ---------- */

/** The newest matches from a marker's latest page, newest first. */
async function latest<T>(address: string, prefix: string, n: number, parse: (tx: RawTx) => T | null): Promise<T[]> {
  const list = await cached(`latest:${address}`, 20_000, () =>
    rpc<Signature[]>("getSignaturesForAddress", [address, { limit: 200, commitment: "confirmed" }]), true);
  const { found } = await readAll(list.filter((s) => says(s, prefix)).slice(0, n * 2), parse);
  return found.sort((a, b) => b.order - a.order).slice(0, n);
}
const bare = <T extends { order?: number }>({ order: _, ...rest }: T) => rest;
export const recentPurchases = async (n: number): Promise<Purchase[]> =>
  (await latest(STREET, BUY_PREFIX, n, parsePurchase)).map((p) => bare(p as Purchase & { order?: number }));
export const recentOwls = async (n: number): Promise<Owl[]> =>
  (await latest(OWLS, OWL_PREFIX, n, parseOwl)).map((o) => bare(o as Owl & { order?: number }));

/* ---------- Confirming ---------- */

export type Confirmation = {
  /** `pending` covers "not seen yet" and "seen, still being checked". */
  status: "pending" | "confirmed" | "failed";
  /** null once confirmed means it was not a valid purchase. */
  purchase: Purchase | null;
  /** False when a limited item had already sold out. */
  granted: boolean;
};
export async function confirmation(signature: string): Promise<Confirmation> {
  const pending: Confirmation = { status: "pending", purchase: null, granted: false };
  type Status = { err: unknown; confirmationStatus: string | null } | null;
  const { value: [seen] } = await rpc<{ value: Status[] }>("getSignatureStatuses", [[signature], { searchTransactionHistory: true }]);
  if (!seen || (seen.confirmationStatus !== "confirmed" && seen.confirmationStatus !== "finalized")) return pending;
  if (seen.err !== null) return { ...pending, status: "failed" };
  const raw = await transaction(signature, seen.confirmationStatus === "finalized");
  if (!raw) return pending;
  const purchase = parsePurchase(raw);
  if (!purchase || !ITEM_BY_ID.get(purchase.itemId)?.limit) return { status: "confirmed", purchase, granted: !!purchase };
  const s = await soldFor(purchase.itemId, FRESH);
  if (!s.complete) return { ...pending, purchase };
  if (s.winners.has(signature)) return { status: "confirmed", purchase, granted: true };
  // Still room but not listed yet: the node is catching up, so ask again rather than say no.
  return s.sold < (s.limit as number) ? { ...pending, purchase } : { status: "confirmed", purchase, granted: false };
}
