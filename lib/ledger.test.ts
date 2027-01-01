import { createBurnInstruction, createTransferCheckedInstruction, TOKEN_2022_PROGRAM_ID } from "@solana/spl-token";
import { Keypair, PublicKey, Transaction, TransactionInstruction } from "@solana/web3.js";
import { AsyncLocalStorage } from "node:async_hooks";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The Next server sets this before anything loads; its data cache needs it.
Object.assign(globalThis, { AsyncLocalStorage });
vi.mock("./site", async (real) => ({ ...(await real<typeof import("./site")>()), LIVE: true, LIVE_OWLS: true }));
const { MEMO_PROGRAM, MINT, STREET_MARKER, buildOwl, buildPurchase, itemMarker, tokenAccountOf } = await import("./burn");
const ledger = await import("./ledger");
const { fromBase58, inChainOrder, parseOwl, parsePurchase, priceAt } = ledger;
const { forgetAll, limiter, tooMany, inLane, rpc, ChainError, FULL, QUEUE, VISITS } = await import("./rpc");
type RawTx = import("./ledger").RawTx;

/* ---------- Fixtures: real compiled messages, shaped like getTransaction answers ---------- */

const alice = Keypair.generate().publicKey;
const mallory = Keypair.generate().publicKey;
const blockhash = PublicKey.default.toBase58();
const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const sig = (n: number) => `${"5".repeat(80)}${[...String(n).padStart(6, "0")].map((d) => B58[Number(d)]).join("")}`;
const buy = (itemId = "wand-bramble", owner = alice, lookCode: string | null = "012345") => buildPurchase({ owner: owner.toBase58(), itemId, lookCode, blockhash });
const memo = (text: string, by = alice, programId = MEMO_PROGRAM) =>
  new TransactionInstruction({ programId, keys: [{ pubkey: by, isSigner: true, isWritable: false }], data: Buffer.from(text) });
const of = (...ix: TransactionInstruction[]) => new Transaction({ feePayer: alice, recentBlockhash: blockhash }).add(...ix);

function raw(tx: Transaction, extra: Partial<RawTx> = {}, n = 1): RawTx {
  const m = tx.compileMessage();
  return {
    slot: 100, blockTime: 1_800_000_000, meta: { err: null, innerInstructions: [], loadedAddresses: { writable: [], readonly: [] } },
    transaction: { signatures: [sig(n)], message: { header: m.header, accountKeys: m.accountKeys.map(String), instructions: m.instructions.map((i) => ({ ...i })) } },
    ...extra,
  };
}
/** Swaps one instruction for a changed copy. */
function change(tx: Transaction, at: number, edit: (ix: TransactionInstruction) => void) {
  edit(tx.instructions[at]);
  return raw(tx);
}

describe("parsePurchase", () => {
  it("reads a good purchase", () => {
    expect(parsePurchase(raw(buy()))).toEqual({
      signature: sig(1), slot: 100, time: 1_800_000_000, wallet: alice.toBase58(), itemId: "wand-bramble", burned: "10000000000", look: "012345",
    });
  });
  it("lets the look be missing or nonsense, and allows a plain burn, tips and extra instructions", () => {
    expect(parsePurchase(raw(buy("wand-bramble", alice, null)))?.look).toBeNull();
    const [burn] = buy().instructions;
    expect(parsePurchase(raw(of(burn, memo("galleon:buy:wand-bramble:zzzzzz"))))).toMatchObject({ look: null });
    const plain = createBurnInstruction(tokenAccountOf(alice), MINT, alice, 11_000_000_000n, [], TOKEN_2022_PROGRAM_ID);
    plain.keys.push(...burn.keys.slice(3));
    expect(parsePurchase(raw(of(memo("a note"), plain, memo("galleon:buy:wand-bramble"))))?.burned).toBe("11000000000");
  });
  it("works when keys come from a lookup table", () => {
    const tx = raw(buy());
    const msg = tx.transaction.message;
    const at = msg.accountKeys.length;
    const marker = msg.accountKeys.indexOf(STREET_MARKER.toBase58());
    msg.instructions[0].accounts = msg.instructions[0].accounts.map((a) => (a === marker ? at : a));
    tx.meta!.loadedAddresses = { writable: [], readonly: [STREET_MARKER.toBase58()] };
    expect(parsePurchase(tx)).not.toBeNull();
  });

  const forged: Record<string, () => RawTx | null> = {
    "nothing": () => null,
    "no metadata": () => raw(buy(), { meta: null }),
    "a failed transaction": () => raw(buy(), { meta: { err: { InstructionError: [0, { Custom: 1 }] } } }),
    "another mint": () => change(buy(), 0, (ix) => { ix.keys[1].pubkey = Keypair.generate().publicKey; }),
    "another token program": () => change(buy(), 0, (ix) => { ix.programId = new PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"); }),
    "a burn by somebody else": () => { const t = of(buy("wand-bramble", mallory).instructions[0], memo("galleon:buy:wand-bramble")); return raw(t); },
    "a delegate burning from another wallet": () => change(buy(), 0, (ix) => { ix.keys[0].pubkey = tokenAccountOf(mallory); }),
    "an authority that did not sign": () => { const t = buy(); const r = raw(t); r.transaction.message.header = { ...r.transaction.message.header, numRequiredSignatures: 0 }; return r; },
    "one unit short": () => change(buy(), 0, (ix) => { const d = Buffer.from(ix.data); d.writeBigUInt64LE(9_999_999_999n, 1); ix.data = d; }),
    "a cheap burn for a dear item": () => { const [burn] = buy("scarf-candy").instructions; burn.keys[4].pubkey = itemMarker("wand-emberheart"); return raw(of(burn, memo("galleon:buy:wand-emberheart"))); },
    "wrong decimals": () => change(buy(), 0, (ix) => { const d = Buffer.from(ix.data); d[9] = 9; ix.data = d; }),
    "a memo with no burn": () => raw(of(memo("galleon:buy:wand-bramble:012345"))),
    "a burn with no memo": () => raw(of(buy().instructions[0])),
    "two buy memos and one burn": () => raw(of(...buy().instructions, memo("galleon:buy:wand-toffee"))),
    "the same memo twice": () => raw(of(...buy().instructions, memo("galleon:buy:wand-bramble"))),
    "two burns": () => raw(of(...buy().instructions, buy().instructions[0])),
    "a second memo through the old memo program": () => raw(of(...buy().instructions, memo("galleon:buy:wand-toffee", alice, new PublicKey("Memo1UhkJRfHyvLMcVucJwxXeuD728EqVDDwQDxFMNo")))),
    "an unsigned old-style memo": () => raw(of(buy().instructions[0], new TransactionInstruction({ programId: new PublicKey("Memo1UhkJRfHyvLMcVucJwxXeuD728EqVDDwQDxFMNo"), keys: [], data: Buffer.from("galleon:buy:wand-bramble") }))),
    "a memo naming no signer": () => change(buy(), 1, (ix) => { ix.keys = []; }),
    "a transfer instead of a burn": () => {
      const move = createTransferCheckedInstruction(tokenAccountOf(alice), MINT, tokenAccountOf(mallory), alice, 10_000_000_000n, 6, [], TOKEN_2022_PROGRAM_ID);
      move.keys.push(...buy().instructions[0].keys.slice(3));
      return raw(of(move, memo("galleon:buy:wand-bramble")));
    },
    "no markers": () => change(buy(), 0, (ix) => { ix.keys.length = 3; }),
    "no street marker": () => change(buy(), 0, (ix) => { ix.keys.splice(3, 1); }),
    "another item's marker": () => change(buy(), 0, (ix) => { ix.keys[4].pubkey = itemMarker("wand-toffee"); }),
    "an unknown item": () => raw(of(buy().instructions[0], memo("galleon:buy:wand-imaginary"))),
    "a prototype name as the item": () => raw(of(buy().instructions[0], memo("galleon:buy:__proto__"))),
    "a burn hidden inside another program": () => {
      const r = raw(buy());
      const msg = r.transaction.message;
      const [burn] = msg.instructions.splice(0, 1);
      r.meta!.innerInstructions = [{ index: 0, instructions: [burn] }];
      return r;
    },
    "a memo hidden inside another program": () => {
      const r = raw(buy());
      const [, hidden] = r.transaction.message.instructions.splice(0, 2, r.transaction.message.instructions[0]);
      r.meta!.innerInstructions = [{ index: 0, instructions: [hidden] }];
      return r;
    },
    "an extra buy memo hidden inside another program": () => {
      const r = raw(buy());
      r.meta!.innerInstructions = [{ index: 0, instructions: [r.transaction.message.instructions[1]] }];
      return r;
    },
  };
  for (const [name, make] of Object.entries(forged)) it(`rejects ${name}`, () => expect(parsePurchase(make())).toBeNull());

  it("honours the price at the time", () => {
    const history = { "wand-toffee": [{ until: 1_700_000_000, price: 5_000 }, { until: 1_800_000_000, price: 10_000 }] };
    expect(priceAt("wand-toffee", 1_699_999_999, history)).toBe(5_000);
    expect(priceAt("wand-toffee", 1_700_000_000, history)).toBe(10_000);
    expect(priceAt("wand-toffee", 1_800_000_000, history)).toBe(15_000);
    expect(priceAt("wand-toffee", null, history)).toBe(5_000);
    expect(priceAt("nope", 1, history)).toBeNull();
    const tx = buy("wand-toffee");
    const d = Buffer.from(tx.instructions[0].data);
    d.writeBigUInt64LE(10_000_000_000n, 1);
    tx.instructions[0].data = d;
    expect(parsePurchase(raw(tx, { blockTime: 1_750_000_000 }), history)).not.toBeNull();
    expect(parsePurchase(raw(tx, { blockTime: 1_800_000_001 }), history)).toBeNull();
  });
  it("takes either price in the grace window, for a cut and for a rise, and only there", () => {
    const until = 1_800_000_000, start = until - ledger.GRACE;
    expect(ledger.GRACE).toBe(600);
    const pay = (whole: bigint, blockTime: number, was: number) => {
      const tx = buy("wand-toffee"); // 15,000 today
      const d = Buffer.from(tx.instructions[0].data);
      d.writeBigUInt64LE(whole * 1_000_000n, 1);
      tx.instructions[0].data = d;
      return parsePurchase(raw(tx, { blockTime }), { "wand-toffee": [{ until, price: was }] }) !== null;
    };
    // A cut from 20,000.
    expect([start - 1, start, until - 1, until].map((t) => pay(15_000n, t, 20_000))).toEqual([false, true, true, true]);
    expect(pay(14_999n, start, 20_000)).toBe(false);
    // A rise from 10,000.
    expect([start - 1, start, until - 1, until].map((t) => pay(10_000n, t, 10_000))).toEqual([true, true, true, false]);
    // Two changes close together.
    const twice = { "wand-toffee": [{ until: until - 100, price: 30_000 }, { until, price: 20_000 }] };
    expect(priceAt("wand-toffee", start - 101, twice)).toBe(30_000);
    expect(priceAt("wand-toffee", start - 50, twice)).toBe(20_000);
    expect(priceAt("wand-toffee", start + 1, twice)).toBe(15_000);
  });
});

describe("parseOwl", () => {
  const owl = (text: string, to: string | null = null) => buildOwl({ from: alice.toBase58(), to, text, blockhash });
  it("reads owls to the street and to a wallet", () => {
    expect(parseOwl(raw(owl("Hello: Row")))).toMatchObject({ kind: "street", to: null, text: "Hello: Row", from: alice.toBase58(), demo: false });
    expect(parseOwl(raw(owl("Hello", mallory.toBase58())))).toMatchObject({ kind: "wizard", to: mallory.toBase58() });
  });
  it("rejects owls with no marker, bad words, bad addresses or a failure", () => {
    const [, tail] = owl("x").instructions;
    expect(parseOwl(raw(of(memo("galleon:owl:street:hi"))))).toBeNull();
    expect(parseOwl(raw(of(memo("galleon:owl:street:go to evil.com"), tail)))).toBeNull();
    expect(parseOwl(raw(of(memo("galleon:owl:nobody:hi"), tail)))).toBeNull();
    expect(parseOwl(raw(owl("hi"), { meta: { err: "x" } }))).toBeNull();
  });
});

it("orders by slot, then place in the block, then listing", () => {
  const list = [{ slot: 2, id: "d" }, { slot: 1, index: 9, id: "b" }, { slot: 1, index: 3, id: "a" }, { slot: 2, id: "e" }];
  expect(inChainOrder(list).map((x) => x.id).join("")).toBe("abde");
});
it("reads base58", () => {
  expect(fromBase58("11")).toEqual(new Uint8Array(2));
  expect(Buffer.from(fromBase58(alice.toBase58())!)).toEqual(Buffer.from(alice.toBytes()));
  expect(fromBase58("0OIl")).toBeNull();
});

/* ---------- A pretend chain behind fetch ---------- */

type Entry = { tx: RawTx; memo: string | null; index: number };
let chain: Entry[] = [];
let down = false;
let calls: string[] = [];
/** Lets a test change or withhold an answer. */
let meddle: ((method: string, params: unknown[]) => void) | null = null;
let ahead = 0;
const clock = Date.now.bind(Date);
/** Moves time on, so memory counts as old. */
const later = (ms: number) => { ahead += ms; };
function serve(method: string, params: unknown[]): unknown {
  if (method === "getSignaturesForAddress") {
    const [address, opts] = params as [string, { limit: number; before?: string; until?: string }];
    let list = chain.filter((e) => e.tx.transaction.message.accountKeys.includes(address))
      .sort((a, b) => b.tx.slot - a.tx.slot || b.index - a.index)
      .map((e) => ({ signature: e.tx.transaction.signatures[0], slot: e.tx.slot, err: e.tx.meta?.err ?? null, memo: e.memo, blockTime: e.tx.blockTime, transactionIndex: e.index, confirmationStatus: "finalized" }));
    if (opts.before) list = list.slice(list.findIndex((s) => s.signature === opts.before) + 1);
    const until = list.findIndex((s) => s.signature === opts.until);
    if (until >= 0) list = list.slice(0, until);
    return list.slice(0, opts.limit);
  }
  if (method === "getTransaction") return chain.find((e) => e.tx.transaction.signatures[0] === params[0])?.tx ?? null;
  if (method === "getSignatureStatuses") {
    const e = chain.find((c) => c.tx.transaction.signatures[0] === (params[0] as string[])[0]);
    return { value: [e ? { err: e.tx.meta?.err ?? null, confirmationStatus: "finalized" } : null] };
  }
  if (method === "getAccountInfo") return { value: null };
  if (method === "getLatestBlockhash") return { value: { blockhash, lastValidBlockHeight: 9 } };
  throw new Error(method);
}
let n = 100;
function sell(itemId: string, owner: PublicKey, slot: number, index: number, edit?: (tx: RawTx) => void) {
  const tx = raw(buy(itemId, owner), { slot }, ++n);
  edit?.(tx);
  chain.push({ tx, memo: `[31] galleon:buy:${itemId}:012345`, index });
  return tx.transaction.signatures[0];
}
beforeEach(() => {
  chain = []; calls = []; down = false; meddle = null; ahead = 0; forgetAll();
  vi.spyOn(Date, "now").mockImplementation(() => clock() + ahead);
  vi.useFakeTimers({ toFake: ["setTimeout"] });
  vi.stubGlobal("fetch", async (_: string, init: { body: string }) => {
    if (down) throw new TypeError("secret-endpoint.example refused");
    const { method, params } = JSON.parse(init.body) as { method: string; params: unknown[] };
    calls.push(method);
    meddle?.(method, params);
    return Response.json({ jsonrpc: "2.0", id: 1, result: serve(method, params) });
  });
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); vi.restoreAllMocks(); });
/** Runs a promise while skipping retry waits. */
async function soon<T>(p: Promise<T>): Promise<T> {
  let done = false;
  const end = () => { done = true; };
  p.then(end, end);
  while (!done) await vi.advanceTimersByTimeAsync(1000);
  return p;
}

const pages = () => calls.filter((c) => c === "getSignaturesForAddress").length;
/** Transactions that mention an address and are nothing to do with us. */
function pad(address: PublicKey, count: number, memo: string | null = null, from = 1000) {
  const junk = raw(of(new TransactionInstruction({ programId: MEMO_PROGRAM, keys: [{ pubkey: address, isSigner: false, isWritable: false }], data: Buffer.from("junk") })));
  for (let i = 0; i < count; i++) chain.push({ tx: { ...junk, slot: from + chain.length, transaction: { ...junk.transaction, signatures: [`pad${chain.length}`] } }, memo, index: 0 });
}
type Listed = { signature: string; slot: number; memo: string | null; err: unknown; confirmationStatus: string };
type Asked = { limit: number; before?: string; until?: string; minContextSlot?: number };
/** Puts another node behind the same address: it answers lists its own way. Returns a way back to the good one. */
function node(answer: (real: Listed[], asked: Asked, address: string) => Listed[] | { error: { code: number } }) {
  const good = globalThis.fetch;
  vi.stubGlobal("fetch", async (url: string, init: { body: string }) => {
    const { method, params } = JSON.parse(init.body) as { method: string; params: [string, Asked] };
    if (method !== "getSignaturesForAddress") return good(url, init);
    calls.push(method);
    const got = answer(serve(method, params) as Listed[], params[1], params[0]);
    return Response.json({ jsonrpc: "2.0", id: 1, ...("error" in got ? got : { result: got }) });
  });
  return () => vi.stubGlobal("fetch", good);
}
const fresh = { fresh: true };
/** Next's data cache, as unstable_cache finds it, kept across `forgetAll` like a real one across servers. */
function dataCache() {
  const saved = new Map<string, { at: number; value: { data: { body: string } } }>();
  vi.stubGlobal("__incrementalCache", {
    generateSimpleCacheKey: async (key: string) => key,
    get: async (key: string, { revalidate }: { revalidate: number }) => {
      const hit = saved.get(key);
      return hit ? { isStale: Date.now() - hit.at > revalidate * 1000, value: hit.value } : null;
    },
    set: async (key: string, value: { data: { body: string } }) => void saved.set(key, { at: Date.now(), value }),
  });
  return saved;
}

describe("junk on the markers", () => {
  const moth = itemMarker("pet-moonmoth");
  it("is read past a piece at a time, and a known winner keeps its piece meanwhile", async () => {
    const mine = sell("pet-moonmoth", alice, 10, 0);
    expect((await ledger.soldFor("pet-moonmoth")).winners.has(mine)).toBe(true);
    pad(moth, 12_500);
    later(60_000);
    const busy = await ledger.soldFor("pet-moonmoth");
    expect(busy).toMatchObject({ sold: 1, complete: false });
    expect(busy.winners.has(mine)).toBe(true);
    expect(await ledger.inventoryOf(alice.toBase58())).toMatchObject({ items: ["pet-moonmoth"], complete: true });
    expect(await ledger.confirmation(mine)).toMatchObject({ status: "confirmed", granted: true });
    later(3_000);
    expect(await ledger.soldFor("pet-moonmoth")).toMatchObject({ sold: 1, complete: true });
  });
  it("does not promise a place while older history is unread", async () => {
    const people = Array.from({ length: 15 }, () => Keypair.generate().publicKey);
    people.forEach((p, i) => sell("pet-moonmoth", p, 10 + i, 0));
    pad(moth, 10_500);
    const mine = sell("pet-moonmoth", alice, 90_000, 0);
    const early = await ledger.soldFor("pet-moonmoth");
    expect(early.complete).toBe(false);
    expect(early.winners.size).toBe(0);
    expect(await ledger.confirmation(mine)).toMatchObject({ status: "pending" });
    later(3_000);
    expect(await ledger.confirmation(mine)).toMatchObject({ status: "confirmed", granted: false });
  });
  it("keeps what was read when the node fails half way", async () => {
    sell("pet-moonmoth", alice, 10, 0);
    pad(moth, 4_500);
    let asked = 0;
    meddle = (method) => { if (method === "getSignaturesForAddress" && ++asked > 3) throw new TypeError("gone"); };
    expect(await soon(ledger.soldFor("pet-moonmoth"))).toMatchObject({ sold: 0, complete: false });
    meddle = null;
    later(3_000);
    calls = [];
    expect(await ledger.soldFor("pet-moonmoth")).toMatchObject({ sold: 1, complete: true });
    expect(pages()).toBe(4); // The newest page, the two that were left, and one to prove the end.
  });
  it("a new server goes on from the saved history", async () => {
    const saved = dataCache();
    const mine = sell("pet-moonmoth", alice, 10, 0);
    pad(moth, 7_500);
    await ledger.soldFor("pet-moonmoth");
    expect(pages()).toBe(9); // The last one proves that nothing is left.
    // Only what could be ours is saved.
    expect([...saved.values()].some((v) => v.value.data.body.includes(mine))).toBe(true);
    expect([...saved.values()].reduce((sum, v) => sum + v.value.data.body.length, 0)).toBeLessThan(5_000);
    forgetAll();
    calls = [];
    const next = await ledger.soldFor("pet-moonmoth");
    expect(next).toMatchObject({ sold: 1, complete: true });
    expect(next.winners.has(mine)).toBe(true);
    expect(calls).toEqual(["getSignaturesForAddress"]);
  });
  it("the street reads past junk and keeps the last good ones", async () => {
    sell("wand-bramble", alice, 10, 0);
    pad(STREET_MARKER, 2_500);
    expect((await ledger.recentPurchases(5)).map((p) => p.itemId)).toEqual(["wand-bramble"]);
    // More junk than one look can cross, with memos that pass for ours.
    pad(STREET_MARKER, 300, "[9] galleon:buy:wand-bramble", 50_000);
    later(60_000);
    expect((await ledger.recentPurchases(5)).map((p) => p.itemId)).toEqual(["wand-bramble"]);
    sell("wand-toffee", alice, 99_000, 0);
    later(60_000);
    expect((await ledger.recentPurchases(5)).map((p) => p.itemId)).toEqual(["wand-toffee", "wand-bramble"]);
  });
});

describe("nodes that lag or have forgotten", () => {
  const W = alice.toBase58();
  const slow = (list: Listed[]) => list.map((s) => ({ ...s, confirmationStatus: "confirmed" }));
  it("an empty page is not the end of history, and is never saved as one", async () => {
    dataCache();
    sell("wand-bramble", alice, 1, 0);
    pad(tokenAccountOf(alice), 1500);
    const heal = node((real, { before }) => (before ? [] : real));
    expect(await ledger.inventoryOf(W, fresh)).toMatchObject({ items: [], complete: false });
    forgetAll();
    later(3_000);
    expect(await ledger.inventoryOf(W, fresh)).toMatchObject({ complete: false });
    heal();
    forgetAll();
    later(3_600_000);
    expect(await ledger.inventoryOf(W, fresh)).toMatchObject({ items: ["wand-bramble"], complete: true });
  });
  it("a history cut short by one node is finished by the next", async () => {
    sell("wand-bramble", alice, 1, 0);
    pad(tokenAccountOf(alice), 20);
    let asked = 0;
    node((real) => (asked++ ? real : real.slice(0, 5)));
    expect(await ledger.inventoryOf(W, fresh)).toMatchObject({ items: ["wand-bramble"], complete: true });
    forgetAll();
    asked = 0;
    node((real) => (asked++ ? real : []));
    expect(await ledger.inventoryOf(W, fresh)).toMatchObject({ items: ["wand-bramble"], complete: true });
  });
  it("a hole closes only when the head below it turns up", async () => {
    pad(tokenAccountOf(alice), 5);
    expect(await ledger.inventoryOf(W, fresh)).toMatchObject({ complete: true });
    sell("wand-bramble", alice, 50_000, 0);
    pad(tokenAccountOf(alice), 1200, null, 60_000);
    later(3_000);
    const heal = node((real, { before }) => (before ? [] : real));
    expect(await ledger.inventoryOf(W, fresh)).toMatchObject({ items: [], complete: false });
    heal();
    later(3_000);
    expect(await ledger.inventoryOf(W, fresh)).toMatchObject({ items: ["wand-bramble"], complete: true });
  });
  it("tells the node how new it must be, and tries again when it is not", async () => {
    sell("wand-bramble", alice, 1000, 0);
    await ledger.inventoryOf(W, fresh);
    later(3_000);
    const asked: (number | undefined)[] = [];
    node((real, { minContextSlot }) => (asked.push(minContextSlot) === 1 ? { error: { code: -32016 } } : real));
    expect(await soon(ledger.inventoryOf(W, fresh))).toMatchObject({ items: ["wand-bramble"], complete: true });
    expect(asked).toEqual([1000, 1000]);
  });
  it("remembers a confirmed purchase that the next node does not list", async () => {
    const mine = sell("wand-bramble", alice, 1000, 0);
    node(slow);
    expect(await ledger.inventoryOf(W, fresh)).toMatchObject({ items: ["wand-bramble"], complete: true });
    const heal = node(() => []);
    for (let i = 0; i < 3; i++) {
      later(5_000);
      expect(await ledger.inventoryOf(W, fresh)).toMatchObject({ items: ["wand-bramble"], complete: false });
    }
    heal();
    later(5_000);
    const now = await ledger.inventoryOf(W, fresh);
    expect(now).toMatchObject({ items: ["wand-bramble"], complete: true });
    expect(now.purchases.map((p) => p.signature)).toEqual([mine]);
  });
  it("lets go of a purchase only when the chain has moved past the time it could land", async () => {
    sell("wand-bramble", alice, 1000, 0);
    node(slow);
    await ledger.inventoryOf(W, fresh);
    chain = [];
    let slot = 1100;
    const plain = globalThis.fetch;
    vi.stubGlobal("fetch", async (url: string, init: { body: string }) =>
      init.body.includes("getSignatureStatuses") ? Response.json({ result: { context: { slot }, value: [null] } }) : plain(url, init));
    later(21_000);
    expect(await ledger.inventoryOf(W, fresh)).toMatchObject({ complete: false });
    slot = 2000;
    later(21_000);
    expect(await ledger.inventoryOf(W, fresh)).toMatchObject({ items: [], purchases: [], complete: true });
  });
  it("puts back a finalized purchase that a node left out of the middle", async () => {
    pad(tokenAccountOf(alice), 3);
    const mine = sell("wand-bramble", alice, 5000, 0);
    node(slow);
    await ledger.inventoryOf(W, fresh);
    pad(tokenAccountOf(alice), 3, null, 6000);
    node((real) => real.filter((s) => s.signature !== mine));
    later(3_000);
    expect(await ledger.inventoryOf(W, fresh)).toMatchObject({ items: ["wand-bramble"], complete: false });
    later(3_000);
    expect(await ledger.inventoryOf(W, fresh)).toMatchObject({ items: ["wand-bramble"], complete: true });
  });
  it("counts a sale once when a node lists it again as only confirmed", async () => {
    for (let i = 0; i < 14; i++) sell("pet-moonmoth", Keypair.generate().publicKey, 100 + i, 0);
    pad(itemMarker("pet-moonmoth"), 1, null, 200);
    expect(await ledger.soldFor("pet-moonmoth")).toMatchObject({ sold: 14, complete: true });
    later(5_000);
    const heal = node((_, asked, address) => (serve("getSignaturesForAddress", [address, { ...asked, until: undefined }]) as Listed[])
      .filter((s) => s.slot <= 113).map((s) => ({ ...s, confirmationStatus: s.slot >= 110 ? "confirmed" : "finalized" })));
    expect(await ledger.soldFor("pet-moonmoth", 2_000)).toMatchObject({ sold: 14, complete: false });
    const { GET } = await import("@/app/api/prepare/route");
    const ask = async () => (await GET(new Request(`http://x/?wallet=${W}&item=pet-moonmoth&price=3000000`))).status;
    expect(await ask()).toBe(503); // Unsure, which is not the same as sold out.
    heal();
    later(5_000);
    expect(await ask()).toBe(200);
  });
});

describe("fakes on the street", () => {
  it("hide a real purchase for a few looks at most, also on a new server", async () => {
    dataCache();
    sell("wand-bramble", alice, 10, 0);
    pad(STREET_MARKER, 1_250, "[9] galleon:buy:wand-bramble", 50_000);
    const shown: number[] = [];
    for (let i = 0; i < 8; i++) {
      shown.push((await ledger.recentPurchases(5)).length);
      later(60_000);
      if (i === 3) forgetAll();
    }
    expect(shown[0]).toBe(0);
    expect(shown.slice(-1)).toEqual([1]);
    // Everything has been judged, so another look costs one short list.
    calls = [];
    expect(await ledger.recentPurchases(5)).toHaveLength(1);
    expect(calls).toEqual(["getSignaturesForAddress"]);
  });
  it("keeps the newest forty real ones, in order", async () => {
    for (let i = 0; i < 60; i++) { sell("wand-bramble", alice, 100 + i * 10, 0); }
    pad(STREET_MARKER, 30, "[9] galleon:buy:wand-bramble", 90_000);
    for (let i = 0; i < 2; i++) { await ledger.recentPurchases(40); later(60_000); }
    const got = await ledger.recentPurchases(40);
    expect(got.map((p) => p.slot)).toEqual(Array.from({ length: 40 }, (_, i) => 690 - i * 10));
  });
});

describe("a crowd at the door", () => {
  it("shares a lane between addresses, and a full line gives up a hoarder's place first", async () => {
    const run = limiter({ buyer: 9, check: 3, crowd: 1 }, 4, { buyer: 9, check: 1, crowd: 1 });
    const began: string[] = [];
    const gates = new Map<string, () => void>();
    const go = (who: string, name: string) => run("check", () => { began.push(name); return new Promise<void>((done) => gates.set(name, done)); }, who);
    const all = [go("a", "a1"), go("a", "a2"), go("a", "a3"), go("a", "a4"), go("a", "a5")].map((p) => p.catch((e: { code: number }) => e.code));
    await Promise.resolve();
    expect(began).toEqual(["a1"]);
    await expect(go("a", "a6")).rejects.toMatchObject({ code: FULL });
    all.push(go("b", "b1").then(() => undefined));
    await Promise.resolve();
    expect(began).toEqual(["a1", "b1"]);
    expect(await all[4]).toBe(FULL);
    all.push(go("b", "b2").then(() => undefined));
    gates.get("a1")?.();
    await vi.waitFor(() => expect(began).toEqual(["a1", "b1", "a2"]));
    for (const name of ["b1", "a2", "b2", "a3", "a4"]) { await vi.waitFor(() => expect(began).toContain(name)); gates.get(name)?.(); }
    await Promise.all(all);
    expect(began.sort()).toEqual(["a1", "a2", "a3", "a4", "b1", "b2"]);
  });
  it("lets a buyer check what they own while three addresses flood that check", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    let open = () => {};
    const gate = new Promise<void>((go) => { open = go; });
    const good = globalThis.fetch, mine = tokenAccountOf(alice).toBase58();
    let victim = 0;
    // The node hangs for the flood, and for the first look at the buyer's wallet, which is the flood's too.
    vi.stubGlobal("fetch", async (url: string, init: { body: string }) => {
      if (init.body.includes("getSignaturesForAddress") && (!init.body.includes(mine) || !victim++)) await gate;
      return good(url, init);
    });
    const { GET } = await import("@/app/api/inventory/[wallet]/route");
    const ask = (wallet: string, ip: string) => GET(new Request("http://x/?fresh=1", { headers: { "x-real-ip": ip } }), { params: Promise.resolve({ wallet }) });
    const flood = [ask(alice.toBase58(), "203.0.113.0"), ...Array.from({ length: 119 }, (_, i) => ask(Keypair.generate().publicKey.toBase58(), `203.0.113.${(i + 1) % 3}`))];
    await vi.waitFor(() => expect(victim).toBe(1));
    const buyer = await ask(alice.toBase58(), "198.51.100.1");
    expect(buyer.status).toBe(200);
    expect(await buyer.json()).toMatchObject({ complete: true });
    open();
    await soon(Promise.all(flood));
  });
  it("keeps places for buyers and turns the rest away when the line is full", async () => {
    const run = limiter({ buyer: 3, check: 2, crowd: 1 }, 2);
    const began: string[] = [];
    let open = () => {};
    const gate = new Promise<void>((go) => { open = go; });
    const job = (name: string) => async () => { began.push(name); await gate; };
    const all = [run("crowd", job("c1")), run("crowd", job("c2")), run("crowd", job("c3"))];
    await expect(run("crowd", job("c4"))).rejects.toMatchObject({ code: FULL });
    all.push(run("check", job("k1")), run("buyer", job("b1")), run("buyer", job("b2")));
    await Promise.resolve();
    expect(began).toEqual(["c1", "k1", "b1"]);
    open();
    await Promise.all(all);
    expect(began).toEqual(["c1", "k1", "b1", "b2", "c2", "c3"]);
  });
  it("lets a buyer through while inventory reads hang, and answers 503 past the queue", async () => {
    let open = () => {};
    const gate = new Promise<void>((go) => { open = go; });
    const inner = globalThis.fetch;
    vi.stubGlobal("fetch", async (url: string, init: { body: string }) => { if (init.body.includes("crowded")) await gate; return inner(url, { ...init, body: init.body.replace(/crowded\d+/, "x") }); });
    const flood = Array.from({ length: QUEUE + 3 }, (_, i) => inLane("crowd", () => rpc("getSignaturesForAddress", [`crowded${i}`, { limit: 1 }])));
    await expect(inLane("crowd", () => rpc("getAccountInfo", ["one more"]))).rejects.toBeInstanceOf(ChainError);
    const { GET: inventory } = await import("@/app/api/inventory/[wallet]/route");
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await inventory(new Request("http://x/"), { params: Promise.resolve({ wallet: alice.toBase58() }) })).status).toBe(503);
    const { GET: prepare } = await import("@/app/api/prepare/route");
    expect((await prepare(new Request(`http://x/?wallet=${alice}`))).status).toBe(200);
    open();
    await Promise.all(flood);
  });
  it("counts visits by address, lane and minute", async () => {
    const from = (ip: string) => new Request("http://x/", { headers: { "x-forwarded-for": `${ip}, 10.0.0.1` } });
    const knock = (ip: string, times: number) => Array.from({ length: times }, () => tooMany(from(ip), "crowd")).filter(Boolean).length;
    expect(knock("203.0.113.5", VISITS.crowd + 2)).toBe(2);
    expect(knock("203.0.113.6", 1)).toBe(0);
    expect(tooMany(from("203.0.113.5"), "buyer")).toBe(false);
    expect(knock("2001:db8:1:2::1", VISITS.crowd)).toBe(0);
    expect(knock("2001:db8:1:2:9:9:9:9", 1)).toBe(1);
    later(61_000);
    expect(knock("203.0.113.5", 1)).toBe(0);
    const { GET } = await import("@/app/api/confirm/route");
    const ask = () => GET(new Request("http://x/?signature=abc", { headers: { "x-forwarded-for": "203.0.113.9" } }));
    for (let i = 0; i < VISITS.buyer; i++) await ask();
    expect((await ask()).status).toBe(429);
  });
});

describe("limited items", () => {
  it("only the first pieces count, in chain order, and forgeries take no place", async () => {
    const people = Array.from({ length: 17 }, () => Keypair.generate().publicKey);
    // The two latest share a slot; listed out of order on purpose.
    const late = sell("pet-moonmoth", people[16], 500, 7);
    const last = sell("pet-moonmoth", people[15], 500, 2);
    for (let i = 0; i < 14; i++) sell("pet-moonmoth", people[i], 200 + i, 0);
    const fake = sell("pet-moonmoth", mallory, 100, 0, (tx) => { tx.transaction.message.instructions.splice(0, 1); });
    const sold = await ledger.soldFor("pet-moonmoth");
    expect(sold).toMatchObject({ sold: 15, limit: 15, complete: true });
    expect(sold.winners.has(last)).toBe(true);
    expect(sold.winners.has(late)).toBe(false);
    expect(sold.winners.has(fake)).toBe(false);

    expect((await ledger.inventoryOf(people[15].toBase58())).items).toEqual(["pet-moonmoth"]);
    const loser = await ledger.inventoryOf(people[16].toBase58());
    expect(loser).toMatchObject({ items: [], complete: true });
    expect(loser.purchases).toHaveLength(1);
    expect(await ledger.confirmation(late)).toMatchObject({ status: "confirmed", granted: false });
    expect(await ledger.confirmation(last)).toMatchObject({ status: "confirmed", granted: true });
    expect(await ledger.stock()).toMatchObject({ "pet-moonmoth": { sold: 15, limit: 15 }, "robe-aurum": { sold: 0, limit: 40 } });

    const { GET } = await import("@/app/api/prepare/route");
    const res = await GET(new Request(`http://x/api/prepare?wallet=${alice.toBase58()}&item=pet-moonmoth&price=3000000`));
    expect(res.status).toBe(409);
  });
});

describe("inventoryOf", () => {
  it("fetches only our transactions, newest first, and reads them once", async () => {
    sell("wand-bramble", alice, 10, 0);
    sell("pet-owl", alice, 20, 0);
    chain.push({ tx: raw(of(createBurnInstruction(tokenAccountOf(alice), MINT, alice, 5n, [], TOKEN_2022_PROGRAM_ID)), { slot: 30 }, ++n), memo: null, index: 0 });
    const inv = await ledger.inventoryOf(alice.toBase58());
    expect(inv).toMatchObject({ items: ["pet-owl", "wand-bramble"], look: "012345", complete: true });
    expect(calls.filter((c) => c === "getTransaction")).toHaveLength(2);
    await ledger.inventoryOf(alice.toBase58());
    expect(pages()).toBe(2); // The second proves that nothing older is missing.
    expect(calls).toHaveLength(4);
  });
  it("does not credit a wallet for a purchase made by another", async () => {
    sell("wand-bramble", mallory, 10, 0, (tx) => tx.transaction.message.accountKeys.push(tokenAccountOf(alice).toBase58()));
    expect(await ledger.inventoryOf(alice.toBase58())).toMatchObject({ items: [], purchases: [], complete: true });
  });
  it("pages through long histories and says so when it gives up", async () => {
    sell("wand-bramble", alice, 1, 0);
    pad(tokenAccountOf(alice), 1500);
    expect(await ledger.inventoryOf(alice.toBase58())).toMatchObject({ items: ["wand-bramble"], complete: true });
    forgetAll();
    pad(tokenAccountOf(alice), 9000);
    expect(await ledger.inventoryOf(alice.toBase58())).toMatchObject({ complete: false });
    // The next look goes on from there instead of starting again.
    later(3_000);
    calls = [];
    expect(await ledger.inventoryOf(alice.toBase58())).toMatchObject({ items: ["wand-bramble"], complete: true });
    expect(pages()).toBe(3);
  });
  it("looks again when a limited purchase is newer than the count", async () => {
    await ledger.soldFor("pet-moonmoth");
    later(10_000);
    sell("pet-moonmoth", alice, 50, 0);
    expect(await ledger.inventoryOf(alice.toBase58())).toMatchObject({ items: ["pet-moonmoth"], complete: true });
  });
  it("says it is unsure when the count still lacks the purchase, with or without `after`", async () => {
    const mine = sell("pet-moonmoth", alice, 50, 0);
    // The node lists it for the wallet but not yet for the item.
    const marker = itemMarker("pet-moonmoth").toBase58();
    const real = chain[0].tx.transaction.message.accountKeys;
    meddle = (method, [address]) => { if (method === "getSignaturesForAddress") chain[0].tx.transaction.message.accountKeys = address === marker ? [] : real; else chain[0].tx.transaction.message.accountKeys = real; };
    for (const how of [undefined, { fresh: true }, { after: mine }]) {
      forgetAll();
      const got = await ledger.inventoryOf(alice.toBase58(), how);
      expect(got).toMatchObject({ items: [], complete: false });
      expect(got.purchases).toHaveLength(1);
    }
  });
  it("reads again for ?fresh=1 and never lets that answer be stored", async () => {
    const { GET } = await import("@/app/api/inventory/[wallet]/route");
    const ask = async (query: string) => GET(new Request(`http://x/${query}`), { params: Promise.resolve({ wallet: alice.toBase58() }) });
    expect((await ask("")).headers.get("cache-control")).toContain("s-maxage");
    sell("wand-bramble", alice, 10, 0);
    later(5_000);
    expect(await (await ask("")).json()).toMatchObject({ items: [] });
    const fresh = await ask("?fresh=1");
    expect(fresh.headers.get("cache-control")).toBe("no-store");
    expect(await fresh.json()).toMatchObject({ items: ["wand-bramble"], complete: true });
  });
});

describe("routes when the chain is away", () => {
  it("never throw and never name the endpoint", async () => {
    down = true;
    const wallet = alice.toBase58();
    const at = (path: string) => new Request(`http://x/api/${path}`);
    const answers = await soon(Promise.all([
      import("@/app/api/stats/route").then((r) => r.GET()),
      import("@/app/api/chart/route").then((r) => r.GET(at("chart"))),
      import("@/app/api/stock/route").then((r) => r.GET()),
      import("@/app/api/street/route").then((r) => r.GET()),
      import("@/app/api/owls/route").then((r) => r.GET()),
      import("@/app/api/prepare/route").then((r) => r.GET(at(`prepare?wallet=${wallet}&item=wand-bramble&price=10000`))),
      import("@/app/api/confirm/route").then((r) => r.GET(at(`confirm?signature=${sig(5)}`))),
      import("@/app/api/inventory/[wallet]/route").then((r) => r.GET(at("inventory"), { params: Promise.resolve({ wallet }) })),
    ]));
    const bodies = await Promise.all(answers.map((a) => a.json() as Promise<Record<string, unknown>>));
    expect(answers.map((a) => a.status)).toEqual([200, 503, 503, 200, 503, 503, 503, 503]);
    expect(bodies[0]).toMatchObject({ burned: null, priceUsd: null });
    expect(bodies[3].wizards).toHaveLength(14);
    for (const b of [1, 2, 4, 5, 6, 7]) expect(typeof bodies[b].error).toBe("string");
    expect(JSON.stringify(bodies)).not.toMatch(/secret|solana\.com/);
  });
  it("check their input", async () => {
    const { GET: confirm } = await import("@/app/api/confirm/route");
    const { GET: prepare } = await import("@/app/api/prepare/route");
    const { GET: inventory } = await import("@/app/api/inventory/[wallet]/route");
    const { GET: chart } = await import("@/app/api/chart/route");
    const status = async (r: Promise<Response>) => (await r).status;
    expect(await status(confirm(new Request("http://x/?signature=abc")))).toBe(400);
    expect(await status(prepare(new Request("http://x/?wallet=abc")))).toBe(400);
    expect(await status(prepare(new Request(`http://x/?wallet=${alice}&item=nope`)))).toBe(400);
    expect(await status(chart(new Request("http://x/?range=constructor")))).toBe(400);
    expect(await status(inventory(new Request("http://x/"), { params: Promise.resolve({ wallet: "../x" }) }))).toBe(400);
    expect(calls).toHaveLength(0);
  });
  it("prepare refuses a price that is missing or out of date, before asking the chain", async () => {
    const { GET } = await import("@/app/api/prepare/route");
    for (const price of ["", "&price=", "&price=9999", "&price=10000.0"]) {
      const res = await GET(new Request(`http://x/?wallet=${alice}&item=wand-bramble${price}`));
      expect(res.status).toBe(412);
      expect((await res.json() as { error: string }).error).toMatch(/price has changed, reload/);
    }
    expect(calls).toEqual([]);
    expect((await GET(new Request(`http://x/?wallet=${alice}&item=wand-bramble&price=10000`))).status).toBe(200);
    expect((await GET(new Request(`http://x/?wallet=${alice}`))).status).toBe(200);
  });
  it("prepare answers when all is well", async () => {
    const { GET } = await import("@/app/api/prepare/route");
    const res = await GET(new Request(`http://x/?wallet=${alice}&item=wand-firstlight&price=2500000`));
    expect(await res.json()).toEqual({ blockhash, lastValidBlockHeight: 9, balance: "0" });
    expect(res.headers.get("cache-control")).toBe("no-store");
  });
  it("the street puts real buyers first, dressed in what they own", async () => {
    sell("wand-bramble", alice, 10, 0);
    sell("wand-toffee", alice, 11, 0);
    const { GET } = await import("@/app/api/street/route");
    const feed = (await (await GET()).json()) as import("./types").StreetFeed;
    expect(feed.wizards).toHaveLength(14);
    expect(feed.wizards[0]).toMatchObject({ wallet: alice.toBase58(), outfit: { wand: "wand-toffee" }, look: { body: 0, robe: 5 }, demo: false });
    expect(feed.wizards.slice(1).every((w) => w.demo)).toBe(true);
    expect(feed.purchases[0]).not.toHaveProperty("order");
  });
});
