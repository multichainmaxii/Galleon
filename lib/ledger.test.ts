import { createBurnInstruction, createTransferCheckedInstruction, TOKEN_2022_PROGRAM_ID } from "@solana/spl-token";
import { Keypair, PublicKey, Transaction, TransactionInstruction } from "@solana/web3.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./site", async (real) => ({ ...(await real<typeof import("./site")>()), LIVE: true, LIVE_OWLS: true }));
const { MEMO_PROGRAM, MINT, STREET_MARKER, buildOwl, buildPurchase, itemMarker, tokenAccountOf } = await import("./burn");
const ledger = await import("./ledger");
const { fromBase58, inChainOrder, parseOwl, parsePurchase, priceAt } = ledger;
const { forgetAll } = await import("./rpc");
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
  chain = []; calls = []; down = false; forgetAll();
  vi.useFakeTimers({ toFake: ["setTimeout"] });
  vi.stubGlobal("fetch", async (_: string, init: { body: string }) => {
    if (down) throw new TypeError("secret-endpoint.example refused");
    const { method, params } = JSON.parse(init.body) as { method: string; params: unknown[] };
    calls.push(method);
    return Response.json({ jsonrpc: "2.0", id: 1, result: serve(method, params) });
  });
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
/** Runs a promise while skipping retry waits. */
async function soon<T>(p: Promise<T>): Promise<T> {
  let done = false;
  const end = () => { done = true; };
  p.then(end, end);
  while (!done) await vi.advanceTimersByTimeAsync(1000);
  return p;
}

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
    const res = await GET(new Request(`http://x/api/prepare?wallet=${alice.toBase58()}&item=pet-moonmoth`));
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
    expect(calls).toHaveLength(3);
  });
  it("does not credit a wallet for a purchase made by another", async () => {
    sell("wand-bramble", mallory, 10, 0, (tx) => tx.transaction.message.accountKeys.push(tokenAccountOf(alice).toBase58()));
    expect(await ledger.inventoryOf(alice.toBase58())).toMatchObject({ items: [], purchases: [], complete: true });
  });
  it("pages through long histories and says so when it gives up", async () => {
    sell("wand-bramble", alice, 1, 0);
    const filler = raw(of(createBurnInstruction(tokenAccountOf(alice), MINT, alice, 5n, [], TOKEN_2022_PROGRAM_ID)));
    const pad = (count: number) => { for (let i = 0; i < count; i++) chain.push({ tx: { ...filler, slot: 1000 + chain.length, transaction: { ...filler.transaction, signatures: [`pad${chain.length}`] } }, memo: null, index: 0 }); };
    pad(1500);
    expect(await ledger.inventoryOf(alice.toBase58())).toMatchObject({ items: ["wand-bramble"], complete: true });
    forgetAll();
    pad(9000);
    expect(await ledger.inventoryOf(alice.toBase58())).toMatchObject({ complete: false });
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
      import("@/app/api/prepare/route").then((r) => r.GET(at(`prepare?wallet=${wallet}&item=wand-bramble`))),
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
  it("prepare answers when all is well", async () => {
    const { GET } = await import("@/app/api/prepare/route");
    const res = await GET(new Request(`http://x/?wallet=${alice}&item=wand-firstlight`));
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
