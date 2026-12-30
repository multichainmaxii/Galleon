/**
 * Server side only. The chain is the shop's only record: a purchase is a burn of $GALLEON with a
 * memo naming the item, and this file decides which transactions count.
 */
import { BUY_PREFIX, MEMO_PROGRAM, OWL_MARKER, OWL_PREFIX, STREET_MARKER, itemMarker, toRaw, tokenAccountOf, walletKey } from "./burn";
import { ITEMS, ITEM_BY_ID } from "./items";
import { decodeLook, encodeLook, nameFor } from "./look";
import { clean } from "./owltext";
import { ChainError, cached, deadline, forever, peek, recall, rpc, store } from "./rpc";
import { TOKEN } from "./site";
import type { Inventory, Owl, Purchase, Stock } from "./types";

/* ---------- Prices ---------- */

/**
 * Old prices, so changing one never voids a past purchase. When a price in items.ts changes, add
 * the OLD price here with `until` (unix seconds) set to the moment the release goes live plus
 * GRACE. Oldest first.
 *
 * A page opened before the release still asks the old price and one opened after it asks the new
 * price, and block times are only roughly right. So for the last GRACE seconds before `until`,
 * either price is enough: the lower of the two is accepted. That covers a rise and a cut alike.
 * Before that window the old price is required, and from `until` on the new one is.
 *
 * If the release went live earlier or later than planned, correct `until`. Purchases are worked
 * out from the chain every time, so burns that fell outside the window then count again.
 */
export type PriceHistory = Readonly<Record<string, readonly { until: number; price: number }[]>>;
export const PRICE_HISTORY: PriceHistory = {};
/** Seconds during which both the old and the new price are honoured. */
export const GRACE = 600;

/** The least whole coins that buy an item at a block time. With no block time, the lowest price it ever had. */
export function priceAt(itemId: string, time: number | null, history: PriceHistory = PRICE_HISTORY): number | null {
  const item = ITEM_BY_ID.get(itemId);
  if (!item) return null;
  const past = history[itemId] ?? [];
  if (time === null) return Math.min(item.price, ...past.map((p) => p.price));
  let i = past.findIndex((p) => time < p.until);
  if (i < 0) return item.price;
  let least = past[i].price;
  for (; i < past.length && time >= past[i].until - GRACE; i++) least = Math.min(least, past[i + 1]?.price ?? item.price);
  return least;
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
  signature: string; slot: number; err: unknown; memo: string | null;
  transactionIndex?: number; confirmationStatus?: string | null;
};
/** One transaction whose memo could be ours. `settled` means finalized, so it cannot be undone. */
type Entry = { signature: string; slot: number; index?: number; settled: boolean };
/** A transaction a node must show us before we believe the rest of its answer. */
type Point = { signature: string; slot: number };
/**
 * A stretch of finalized history read without a hole, newest first. `head` is the newest
 * transaction read and `tail` the oldest, whether or not they are ours; `tail` is null once the
 * stretch is known to reach the very first one. `neck` is the one after the head and `prior` the
 * one before the tail: asking from there makes a node show the head or tail again, which proves it
 * holds that part of the history. Between two spans lies history nobody has read yet.
 */
type Span = { head: Point; neck: string | null; prior: string | null; tail: Point | null; list: Entry[] };
type History = {
  /** Newest first, each transaction once. */ list: Entry[];
  /** How many at the end of `list` have nothing unread behind them, so their place is known for good. */
  certain: number;
  complete: boolean; spans: Span[];
  /** Seen, but not yet part of a span. The next reading must account for every one. */ loose: Entry[];
};
const PAGE = 1000;
/** Pages one reading may fetch. The next reading goes on from there, so this limits a visit, not a history. */
const MAX_PAGES = 10;
/** Of those, how many may go on the newest pages while older ones are still unread. */
const HEAD_PAGES = 6;
/** Next refuses entries over 2 MB. This many fit with room to spare. */
const SAVE = 10_000;
const FRESH = 2_000;
const LISTS = 30_000;
/** Slots after which a transaction nobody has can no longer land: twice the life of a blockhash. */
const GONE = 300;
const says = (s: Signature, text: string) => s.err === null && !!s.memo?.includes(text);

type Plan = {
  pages: number;
  /** For lists that only show the newest: newest holes first, stopping at this many matches... */ want?: number;
  /** ...or once below this slot. */ floor?: number;
};
type Base = { spans: readonly Span[]; loose: readonly Entry[] };

/**
 * Reads on from `base`: first whatever is newer, then the holes left by earlier readings. Junk can
 * make this slow but never makes it start again. If the node fails part of the way, what was read
 * is kept and the answer is marked incomplete.
 *
 * Nodes behind one address differ: some lag, some have thrown old history away, and both answer
 * with a short or empty page and no error. So a short page proves nothing. Every page starts one
 * transaction early and has to show it again; a hole is closed only when the head below it turns
 * up; and history ends only when a further page, asked for separately, brings nothing more.
 * `latest` is the newest reading by anybody, looked at last, so nothing seen meanwhile is lost.
 */
async function readOn(address: string, prefix: string, base: Base, { pages, want, floor = 0 }: Plan, latest?: () => History | undefined): Promise<History> {
  const spans = base.spans.map((s) => ({ ...s, list: [...s.list] }));
  const loose: Entry[] = [];
  const listed = new Set<string>();
  const stop = deadline();
  let left = pages;
  let newest = Math.max(0, spans[0]?.head.slot ?? 0, ...base.loose.map((s) => s.slot));
  const more = () => left > 0 && Date.now() < stop;
  const ours = (got: Signature[], settled: (s: Signature) => boolean): Entry[] => got.filter((s) => says(s, prefix))
    .map((s) => ({ signature: s.signature, slot: s.slot, ...(s.transactionIndex !== undefined && { index: s.transactionIndex }), settled: settled(s) }));
  const final = (s: Signature) => s.confirmationStatus === "finalized";

  /** What follows `last`, down to the head of `under` if there is one. A node that cannot show both gets one more try. */
  const follow = async (last: Point | null, prior: string | null, under?: Span): Promise<{ fresh: Signature[]; met: boolean }> => {
    for (let again = false; ; again = true) {
      left--;
      const got = await rpc<Signature[]>("getSignaturesForAddress", [address, {
        limit: PAGE, commitment: "confirmed", ...(prior && { before: prior }), ...(under?.neck && { until: under.neck }), ...(newest && { minContextSlot: newest }),
      }]);
      for (const s of got) { listed.add(s.signature); newest = Math.max(newest, s.slot); }
      const from = last ? got.findIndex((s) => s.signature === last.signature) : -1;
      const to = under ? got.findIndex((s) => s.signature === under.head.signature) : -1;
      const fresh = got.slice(from + 1, to < 0 ? undefined : to);
      const reaches = !under || to >= 0 || (fresh.length > 0 && fresh[fresh.length - 1].slot >= under.head.slot);
      if ((!last || from >= 0) && reaches) return { fresh, met: to >= 0 };
      if (again || !more()) {
        loose.push(...ours(got, final)); // Real, but no proof of what is missing around them.
        throw new ChainError("The node does not hold this history");
      }
    }
  };
  const extend = (span: Span, got: Signature[]) => {
    for (const { signature, slot } of got) {
      if (signature === span.head.signature) continue;
      span.neck ??= signature;
      span.prior = span.tail?.signature ?? null;
      span.tail = { signature, slot };
    }
    span.list.push(...ours(got, () => true));
  };
  /** Closes the hole under spans[i], or marks the end of history. */
  const join = (i: number) => {
    const [span, under] = [spans[i], spans[i + 1]];
    if (!under) { span.tail = span.prior = null; return; }
    const seen = new Set(span.list.map((s) => s.signature));
    spans.splice(i, 2, {
      head: span.head, neck: span.neck ?? under.head.signature, prior: under.prior, tail: under.tail,
      list: [...span.list, ...under.list.filter((s) => !seen.has(s.signature))],
    });
  };

  const hole = spans.some((s) => s.tail !== null);
  const under = spans[0] as Span | undefined;
  const plenty = () => want !== undefined && loose.length + (spans[0]?.list.length ?? 0) >= want;
  let top: Span | undefined, last: Point | null = null, prior: string | null = null, current = false, failed = false;
  try {
    for (let n = 0; !current && n < (hole && !want ? HEAD_PAGES : pages) && more(); n++) {
      const { fresh, met }: { fresh: Signature[]; met: boolean } = await follow(last, prior, under);
      // Whatever lies below a finalized transaction is finalized too.
      const cut = top ? 0 : fresh.findIndex(final);
      const firm = cut < 0 ? [] : fresh.slice(cut);
      loose.push(...ours(cut < 0 ? fresh : fresh.slice(0, cut), () => false));
      if (firm.length) {
        const { signature, slot } = firm[0];
        if (!top) spans.unshift(top = { head: { signature, slot }, neck: null, prior: null, tail: { signature, slot }, list: [] });
        extend(top, firm);
      }
      for (const { signature, slot } of fresh.slice(-2)) { prior = last?.signature ?? null; last = { signature, slot }; }
      current = met || (!fresh.length && n > 0); // The very first page being empty proves nothing either.
      if (plenty() || (last && last.slot < floor)) break;
    }
    if (current && top) join(0);
    // The oldest hole first: who was first is what decides a limited piece. Lists of news want the opposite.
    const open = (s: Span) => s.tail !== null && s.tail.slot >= floor;
    while (more() && !plenty()) {
      const i = want ? spans.findIndex(open) : spans.findLastIndex(open);
      if (i < 0) break;
      const { fresh, met } = await follow(spans[i].tail, spans[i].prior, spans[i + 1]);
      extend(spans[i], fresh);
      if (met || !fresh.length) join(i);
    }
  } catch (e) {
    if (!spans.length && !loose.length && !base.loose.length) throw e;
    failed = true;
  }
  // One transaction on its own cannot be asked for again with proof, so it waits for the next reading.
  if (top && spans[0] === top && top.tail && !top.prior) loose.push(...(spans.shift() as Span).list);

  // Everything seen before has to be here still, or be shown to have dropped off the chain.
  const have = new Set(spans.flatMap((s) => s.list.map((e) => e.signature)));
  const missing = new Map<string, Entry>();
  for (const e of [...base.loose, ...(latest?.()?.list ?? [])]) {
    if (!have.has(e.signature) && !listed.has(e.signature) && !(missing.get(e.signature)?.settled)) missing.set(e.signature, e);
  }
  if (!failed && Date.now() < stop) await recheck(missing);
  const unsure = missing.size > 0;
  for (const e of missing.values()) {
    // Finalized, and this stretch was read without it: a node left it out, so put it in its place.
    const span = e.settled && spans.find((s) => s.head.slot >= e.slot && (s.tail === null || s.tail.slot <= e.slot));
    if (!span) { loose.push(e); continue; }
    const at = span.list.findIndex((s) => s.slot <= e.slot);
    span.list.splice(at < 0 ? span.list.length : at, 0, e);
    have.add(e.signature);
  }

  const apart = new Map<string, Entry>();
  for (const e of loose) if (!have.has(e.signature) && !apart.get(e.signature)?.settled) apart.set(e.signature, e);
  const rest = [...apart.values()].sort((a, b) => b.slot - a.slot);
  const bottom = spans.at(-1);
  const complete = current && !unsure && spans.length < 2 && (bottom?.tail ?? null) === null;
  const list = [...rest, ...spans.flatMap((s) => s.list)];
  return {
    list, spans, complete, loose: rest.filter((e) => !e.settled || missing.has(e.signature)),
    certain: complete ? list.length : bottom?.tail === null ? bottom.list.length : 0,
  };
}
/**
 * Asks what became of transactions a list left out. Drops those that failed, or that no longer
 * exist although the node is well past the moment they could still land. The rest stay.
 */
async function recheck(missing: Map<string, Entry>): Promise<void> {
  const open = [...missing.values()].filter((e) => !e.settled).slice(0, 256);
  if (!open.length) return;
  type Statuses = { context?: { slot: number }; value: ({ err: unknown; confirmationStatus: string | null } | null)[] };
  const got = await rpc<Statuses>("getSignatureStatuses", [open.map((e) => e.signature), { searchTransactionHistory: true }]).catch(() => null);
  if (!got) return;
  open.forEach((e, i) => {
    const now = got.value[i];
    if (now ? now.err !== null : (got.context?.slot ?? 0) > e.slot + GONE) missing.delete(e.signature);
    else if (now?.confirmationStatus === "finalized") missing.set(e.signature, { ...e, settled: true });
  });
}
/** What to save. If there is too much, the oldest part, which is the part that settles who was first. */
function portable(spans: Span[]): Span[] {
  const last = spans.at(-1);
  if (!last || spans.reduce((sum, s) => sum + s.list.length, 0) <= SAVE) return spans;
  if (last.list.length <= SAVE) return [last];
  const list = last.list.slice(-SAVE);
  return [{ ...last, head: { signature: list[0].signature, slot: list[0].slot }, neck: list[1].signature, list }];
}
const mark = (spans: readonly Span[]) => spans.map((s) => `${s.head.signature}>${s.tail?.signature}:${s.list.length}`).join();

/**
 * Every transaction touching an address whose memo contains `prefix`, newest first. The finalized
 * part is held in memory and saved in Next's data cache, so a new server normally reads only what
 * came after. That cache may be emptied at any time; then the history is read again from the chain.
 */
async function historyOf(address: string, prefix: string, maxAge = LISTS): Promise<History> {
  const key = `spans2:${prefix}:${address}`;
  const latest = () => peek<History>(key);
  // An unfinished reading is worth going on with at once.
  const age = latest()?.complete === false ? Math.min(maxAge, FRESH) : maxAge;
  return cached(key, age, async () => {
    const base: Base = latest() ?? { spans: (await recall<Span[]>(key)) ?? [], loose: [] };
    const now = await readOn(address, prefix, base, { pages: MAX_PAGES }, latest);
    if (now.spans.length && mark(now.spans) !== mark(base.spans)) await store(key, portable(now.spans), now.complete ? 300 : 20);
    return now;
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

type Judged<T> = Entry & { /** false when the transaction could not be fetched */ read: boolean; value: T | null };
/** At once, per list. The shared line in rpc.ts limits the total. */
const HANDS = 3;
/**
 * Fetches and parses the listed transactions, in the order given. Past the request's deadline, or
 * once the node keeps failing, the rest are left unread; the ones already read are kept, so asking
 * again gets further.
 */
async function judge<T>(list: readonly Entry[], parse: (tx: RawTx) => T | null, enough = Infinity): Promise<Judged<T>[]> {
  const out: Judged<T>[] = list.map((s) => ({ ...s, read: false, value: null }));
  const stop = deadline();
  let next = 0, found = 0, failed = 0;
  const work = async () => {
    while (next < out.length && found < enough && failed < 5 && Date.now() < stop) {
      const at = out[next++];
      try {
        const tx = await transaction(at.signature, at.settled);
        if (!tx) continue;
        at.value = parse(tx);
        at.read = true;
        if (at.value) found++;
      } catch {
        failed++;
      }
    }
  };
  await Promise.all(Array.from({ length: HANDS }, work));
  return out;
}

/* ---------- Stock ---------- */

export type Sold = {
  /** Valid purchases seen, up to the limit. */ sold: number; limit: number | null;
  /** Signatures that earned a piece, and cannot lose it to anything still unread. */ winners: Set<string>;
  /** Signatures that came after the last piece. */ late: Set<string>;
  /** True when the count is certain. */ complete: boolean;
};

/** Chain order: slot, then place in the block, then the order the node listed them in. Input must be oldest first. */
export function inChainOrder<T extends { slot: number; index?: number }>(list: readonly T[]): T[] {
  return list.map((v, n) => ({ v, n })).sort((a, b) =>
    a.v.slot - b.v.slot || (a.v.index !== undefined && b.v.index !== undefined ? a.v.index - b.v.index : 0) || a.n - b.n).map((x) => x.v);
}

/**
 * How many of an item have been sold, and to whom. Only the first `limit` valid purchases count.
 *
 * The race: nothing on chain can refuse a burn because the shop is sold out, so if two people sign
 * for the last piece within moments of each other, both burns succeed and the later one earns
 * nothing. /api/prepare reads the stock again just before the wallet opens, which makes that
 * unlikely but cannot rule it out: the wallet may stay open for as long as the blockhash lives.
 * The loser is told plainly by /api/confirm.
 *
 * Anybody can mention a marker in junk transactions. While some of that is unread, a purchase
 * with nothing unread before it keeps its piece, because later burns cannot overtake it.
 */
export async function soldFor(itemId: string, maxAge = LISTS): Promise<Sold> {
  const item = ITEM_BY_ID.get(itemId);
  if (!item) throw new ChainError("Unknown item");
  const history = await historyOf(itemMarker(itemId).toBase58(), BUY_PREFIX + itemId, maxAge);
  const oldest = [...history.list].reverse(); // Each transaction is in the list once, so none is counted twice.
  const seen = await judge(oldest, parsePurchase);
  // Beyond the first unread transaction, places are only provisional.
  const unread = seen.findIndex((s) => !s.read);
  const firm = new Set(seen.slice(0, Math.min(history.certain, unread < 0 ? Infinity : unread))
    .filter((s) => unread < 0 || s.slot < seen[unread].slot).map((s) => s.signature));
  const valid = inChainOrder(seen.filter((s) => s.value?.itemId === itemId));
  const limit = item.limit ?? Infinity;
  const winners = new Set(valid.slice(0, limit).filter((s) => firm.has(s.signature)).map((s) => s.signature));
  return {
    sold: Math.min(valid.length, limit), limit: item.limit ?? null, winners, late: new Set(valid.slice(limit).map((s) => s.signature)),
    complete: winners.size >= limit || (history.complete && unread < 0),
  };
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
 * Everything a wallet has bought. `after` is a signature the caller has just seen confirmed: it is
 * included even if the node's list has not caught up. `after` and `fresh` both accept only answers
 * read within the last two seconds. `complete` is false whenever something could not be settled.
 */
export async function inventoryOf(wallet: string, { after, fresh = false }: { after?: string; fresh?: boolean } = {}): Promise<Inventory> {
  const key = walletKey(wallet);
  if (!key) throw new ChainError("Not a wallet");
  const maxAge = after || fresh ? FRESH : LISTS;
  const history = await historyOf(tokenAccountOf(key).toBase58(), BUY_PREFIX, maxAge);
  const list = [...history.list];
  if (after && !list.some((s) => s.signature === after)) list.unshift({ signature: after, slot: 0, settled: false });
  const seen = await judge(list, parsePurchase);
  let complete = history.complete && seen.every((s) => s.read);
  const purchases = seen.flatMap((s) => (s.value?.wallet === wallet ? [s.value] : []));

  const items = new Set<string>();
  const counts = new Map<string, Promise<Sold | null>>();
  const count = (itemId: string, age: number) => {
    const name = `${itemId}:${age}`;
    if (!counts.has(name)) counts.set(name, soldFor(itemId, age).catch(() => null));
    return counts.get(name) as Promise<Sold | null>;
  };
  for (const { itemId, signature } of purchases) {
    if (!ITEM_BY_ID.get(itemId)?.limit) { items.add(itemId); continue; }
    const settled = (s: Sold | null) => !!s && (s.winners.has(signature) || s.late.has(signature));
    let s = await count(itemId, maxAge);
    // A real purchase that is neither in nor out: the count is older than the purchase, so look again.
    if (!settled(s) && maxAge !== FRESH) s = await count(itemId, FRESH);
    if (s?.winners.has(signature)) items.add(itemId);
    else if (!settled(s)) complete = false;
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

/** The most the street or the owl post ever shows. */
const NEWEST = 40;
/** Matching memos looked at in one go. */
const LOOK_AT = NEWEST * 5;
type Good<T> = { signature: string; slot: number; settled: boolean; value: T };
type Feed<T> = {
  /** Newest first. */ good: Good<T>[];
  /** What has been read. Here a span's `list` holds only the matches nobody has checked yet. */ spans: Span[];
  /** Not real, but too new to be part of a span. */ fakes: string[];
};

/**
 * The newest real entries on a marker, newest first. Only real ones count towards the number
 * wanted. Each look checks a limited number of matches and the next goes on below them, so junk
 * with a copied memo delays a real entry but cannot hide it for good. Finalized real entries are kept.
 */
async function latest<T>(address: string, prefix: string, n: number, parse: (tx: RawTx) => T | null): Promise<T[]> {
  const key = `feed1:${address}`;
  const { good } = await cached(key, 20_000, async (): Promise<Feed<T>> => {
    const last = peek<Feed<T>>(key) ?? (await recall<Feed<T>>(key)) ?? { good: [], spans: [], fakes: [] };
    const kept = last.good.filter((g) => g.settled);
    /** Nothing older than this could be shown. */
    const floorOf = (list: Good<T>[]) => (list.length < NEWEST ? 0 : list[NEWEST - 1].slot);
    const read = await readOn(address, prefix, { spans: last.spans, loose: [] }, { pages: 5, want: LOOK_AT, floor: floorOf(kept) });
    const known = new Set([...last.fakes, ...kept.map((g) => g.signature)]);
    const seen = await judge(read.list.filter((e) => !known.has(e.signature)).slice(0, LOOK_AT), parse, NEWEST);
    for (const s of seen) if (s.read && (s.settled || !s.value)) known.add(s.signature);

    const now = seen.flatMap(({ signature, slot, settled, value }) => (value ? [{ signature, slot, settled, value }] : []));
    const byAge = (list: Good<T>[]) => list.sort((a, b) => b.slot - a.slot).slice(0, NEWEST);
    const firm = byAge([...now.filter((g) => g.settled), ...kept]);
    const floor = floorOf(firm);
    let spans = read.spans.filter((s, i) => i === 0 || s.head.slot >= floor)
      .map((s) => ({ ...s, list: s.list.filter((e) => e.slot >= floor && !known.has(e.signature)) }));
    const waiting = spans.reduce((sum, s) => sum + s.list.length, 0);
    // Too much to hold: begin again from the newest. What was checked is remembered by `transaction`.
    if (waiting > SAVE) spans = [];
    if (mark(spans) !== mark(last.spans)) await store(key, { good: firm, spans, fakes: [] }, waiting || !read.complete ? 20 : 300);
    return { good: byAge([...now.filter((g) => !g.settled), ...firm]), spans, fakes: read.loose.map((e) => e.signature).filter((s) => known.has(s)) };
  }, true);
  return good.slice(0, n).map((g) => g.value);
}
export const recentPurchases = (n: number): Promise<Purchase[]> => latest(STREET, BUY_PREFIX, n, parsePurchase);
export const recentOwls = (n: number): Promise<Owl[]> => latest(OWLS, OWL_PREFIX, n, parseOwl);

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
  if (s.winners.has(signature)) return { status: "confirmed", purchase, granted: true };
  // Neither in nor out: the node is catching up or junk is still being read, so ask again rather than say no.
  return s.late.has(signature) ? { status: "confirmed", purchase, granted: false } : { ...pending, purchase };
}
