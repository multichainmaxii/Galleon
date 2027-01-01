import { Keypair, PublicKey } from "@solana/web3.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Confirmation } from "../ledger";
import type { Prepared } from "../types";

const owner = Keypair.generate().publicKey.toBase58();
const signature = "5".repeat(87);
const purchase = { signature, slot: 1, time: 1, wallet: owner, itemId: "wand-bramble", burned: "10000000000", look: null };
const good: Confirmation = { status: "confirmed", purchase, granted: true };

let shelf: Map<string, string>;
let hits: string[];
let world: { prepare: () => Response; confirm: () => Response; inventory: () => Response };
const prepared = (balance: string) => Response.json({ blockhash: PublicKey.default.toBase58(), lastValidBlockHeight: 1, balance } satisfies Prepared);

async function open(live: boolean) {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_LIVE_BURNS", live ? "true" : "false");
  vi.stubEnv("NEXT_PUBLIC_LIVE_OWLS", live ? "true" : "false");
  const [shop, owls, store, wire] = await Promise.all([import("./shop"), import("./owls"), import("../store"), import("./wire")]);
  wire.timing.every = 1;
  wire.timing.limit = 4;
  return { ...shop, ...owls, ...store };
}
beforeEach(() => {
  shelf = new Map();
  hits = [];
  world = { prepare: () => prepared("50000000000"), confirm: () => Response.json(good), inventory: () => Response.json({ wallet: owner, items: [], look: null, purchases: [], complete: true }) };
  vi.stubGlobal("localStorage", { getItem: (k: string) => shelf.get(k) ?? null, setItem: (k: string, v: string) => void shelf.set(k, v) });
  vi.stubGlobal("fetch", async (path: string) => {
    hits.push(path);
    const which = /^\/api\/(prepare|confirm|inventory)/.exec(path)?.[1] as keyof typeof world | undefined;
    return which ? world[which]() : Response.json([]);
  });
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
const wallet = (send = vi.fn(async () => signature)) => ({ publicKey: owner, sendTransaction: send });

describe("demo shop", () => {
  it("spends pretend coins, remembers, and touches neither network nor wallet", async () => {
    const s = await open(false);
    const w = wallet();
    await s.openPurse(null);
    expect(s.getState().balance).toBe(5_000_000);
    expect(await s.buy("wand-bramble", { wallet: w })).toMatchObject({ ok: true, mode: "demo", balance: 4_990_000, signature: null });
    expect(s.getState()).toMatchObject({ owned: ["wand-bramble"], balance: 4_990_000, demoBurned: 10_000 });
    expect(await s.buy("wand-bramble", { wallet: w })).toMatchObject({ ok: false, reason: "owned" });
    await s.buy("pet-moonmoth");
    expect(await s.buy("wand-firstlight")).toMatchObject({ ok: false, reason: "not-enough" });
    expect(await s.buy("nope")).toMatchObject({ ok: false, reason: "unknown-item" });
    const again = await open(false);
    await again.openPurse(owner);
    expect(again.getState().owned).toEqual(["wand-bramble", "pet-moonmoth"]);
    again.resetDemo();
    expect(again.getState()).toMatchObject({ owned: [], balance: 5_000_000, demoBurned: 0 });
    expect(hits).toEqual([]);
    expect(w.sendTransaction).not.toHaveBeenCalled();
  });
  it("respects real stock and survives damaged or blocked storage", async () => {
    shelf.set("emberwick:demo", '{"balance":"lots","owned":["nope",3,"pet-owl"]}');
    const s = await open(false);
    s.setState({ stock: { "robe-aurum": { sold: 40, limit: 40 } } });
    expect(await s.buy("robe-aurum")).toMatchObject({ ok: false, reason: "sold-out" });
    expect(await s.buy("pet-cat")).toMatchObject({ ok: true, owned: ["pet-owl", "pet-cat"] });
    vi.stubGlobal("localStorage", { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } });
    expect(await s.buy("pet-toad")).toMatchObject({ ok: true });
    expect(await s.buy("pet-toad")).toMatchObject({ ok: false, reason: "owned" });
  });
  it("keeps owls on this device", async () => {
    const s = await open(false);
    const w = wallet();
    expect(await s.sendOwl({ to: "demo-03", text: " Hello  you ", fromName: "Pip", wallet: w })).toMatchObject({ ok: true, mode: "demo", owl: { text: "Hello you", demo: true, kind: "wizard", fromName: "Pip" } });
    expect(await s.sendOwl({ to: null, text: "buy at evil.com" })).toMatchObject({ ok: false, reason: "words" });
    expect(await s.sendOwl({ to: "nobody", text: "hi" })).toMatchObject({ ok: false, reason: "recipient" });
    expect(s.localOwls()).toHaveLength(1);
    expect(s.getState().owls).toHaveLength(1);
    expect(hits).toEqual([]);
    expect(w.sendTransaction).not.toHaveBeenCalled();
  });
  it("inventory and confirm refuse with 403 and ask the chain nothing", async () => {
    await open(false);
    const { GET: inventory } = await import("@/app/api/inventory/[wallet]/route");
    const { GET: confirm } = await import("@/app/api/confirm/route");
    expect((await inventory(new Request("http://x/"), { params: Promise.resolve({ wallet: owner }) })).status).toBe(403);
    expect((await confirm(new Request(`http://x/?signature=${signature}`))).status).toBe(403);
    expect(hits).toEqual([]);
  });
  it("prepare refuses with 403", async () => {
    await open(false);
    const { GET } = await import("@/app/api/prepare/route");
    expect((await GET(new Request(`http://x/?wallet=${owner}&item=wand-bramble`))).status).toBe(403);
    expect(hits).toEqual([]);
  });
});

describe("live shop", () => {
  it("prepares, asks the wallet once, confirms and refreshes", async () => {
    const s = await open(true);
    const w = wallet();
    const stages: string[] = [];
    const got = await s.buy("wand-bramble", { wallet: w, lookCode: "012345", onStage: (x) => stages.push(x) });
    expect(got).toMatchObject({ ok: true, mode: "live", signature, owned: ["wand-bramble"] });
    expect(stages).toEqual(["checking", "signing", "confirming"]);
    expect(w.sendTransaction).toHaveBeenCalledTimes(1);
    expect(hits.some((h) => h.includes(`after=${signature}`))).toBe(true);
    expect(shelf.get("emberwick:pending")).toBe("[]");
    expect(hits[0]).toBe(`/api/inventory/${owner}?fresh=1`);
    expect(hits[1]).toBe(`/api/prepare?wallet=${owner}&item=wand-bramble&price=10000`);
  });
  it("keeps the wallet shut unless a full, fresh inventory says the item is not owned", async () => {
    const s = await open(true);
    const w = wallet();
    const inventory = (over: object) => () => Response.json({ wallet: owner, items: [], look: null, purchases: [], complete: true, ...over });
    world.inventory = () => Response.json({ error: "Slow" }, { status: 503 });
    expect(await s.buy("wand-bramble", { wallet: w })).toMatchObject({ reason: "network", message: expect.stringMatching(/nothing was burned.*try again/i) });
    world.inventory = inventory({ complete: false });
    expect(await s.buy("wand-bramble", { wallet: w })).toMatchObject({ reason: "network" });
    world.inventory = inventory({ purchases: [purchase] });
    expect(await s.buy("wand-bramble", { wallet: w })).toMatchObject({ reason: "too-late" });
    world.inventory = inventory({});
    s.setState({ owned: ["wand-bramble"] });
    expect(await s.buy("wand-bramble", { wallet: w })).toMatchObject({ reason: "owned" });
    expect(hits.some((h) => h.startsWith("/api/prepare"))).toBe(false);
    expect(w.sendTransaction).not.toHaveBeenCalled();
  });
  it("stops with its own reason when the price has changed", async () => {
    const s = await open(true);
    const w = wallet();
    world.prepare = () => Response.json({ error: "The price has changed, reload" }, { status: 412 });
    expect(await s.buy("wand-bramble", { wallet: w })).toMatchObject({ reason: "price-changed", message: "The price has changed, reload" });
    expect(w.sendTransaction).not.toHaveBeenCalled();
  });
  it("writes the payment down before the wallet opens, where another tab can see it", async () => {
    const records = () => JSON.parse(shelf.get("emberwick:pending") ?? "[]") as { signature: string | null }[];
    let answer: (signature: string) => void = () => {};
    let refuse: (e: Error) => void = () => {};
    const first = await open(true);
    const w = wallet(vi.fn(() => {
      expect(records()).toMatchObject([{ wallet: owner, itemId: "wand-bramble", signature: null }]);
      return new Promise<string>((yes, no) => { answer = yes; refuse = no; });
    }));
    const buying = first.buy("wand-bramble", { wallet: w });
    await vi.waitFor(() => expect(w.sendTransaction).toHaveBeenCalled());
    const second = await open(true);
    const other = wallet();
    expect(await second.buy("wand-bramble", { wallet: other })).toMatchObject({ reason: "timeout" });
    expect(other.sendTransaction).not.toHaveBeenCalled();
    refuse(new Error("User rejected the request."));
    expect(await buying).toMatchObject({ reason: "rejected" });
    expect(records()).toEqual([]);

    world.confirm = () => Response.json({ status: "pending", purchase: null, granted: false });
    const again = first.buy("wand-bramble", { wallet: w });
    await vi.waitFor(() => expect(w.sendTransaction).toHaveBeenCalledTimes(2));
    answer(signature);
    expect(await again).toMatchObject({ reason: "timeout", signature });
    expect(records()).toMatchObject([{ signature }]);
  });
  it("looks for another tab's payment at the last moment", async () => {
    const s = await open(true);
    const w = wallet();
    world.prepare = () => {
      shelf.set("emberwick:pending", JSON.stringify([{ wallet: owner, itemId: "wand-bramble", signature: null, at: Date.now() }]));
      return prepared("50000000000");
    };
    expect(await s.buy("wand-bramble", { wallet: w })).toMatchObject({ reason: "timeout" });
    expect(w.sendTransaction).not.toHaveBeenCalled();
  });
  it("does not take a lost connection for a change of heart", async () => {
    const s = await open(true);
    expect(await s.buy("wand-bramble", { wallet: wallet(vi.fn(async () => { throw new Error("Request cancelled: network timeout"); })) })).toMatchObject({ reason: "timeout" });
    expect(shelf.get("emberwick:pending")).toContain('"signature":null');
  });
  it("takes only a clear no from the user for a refusal", async () => {
    const { whyRefused } = await import("./wire");
    for (const text of ["User rejected the request.", "WalletSignTransactionError: User denied transaction", "User canceled", "The request was rejected by the user", "Cancelled by user"]) {
      expect(whyRefused(new Error(text)), text).toBe("rejected");
    }
    expect(whyRefused({ code: 4001, message: "" })).toBe("rejected");
    for (const text of ["Request cancelled: the connection was lost", "Request cancelled because the wallet disconnected", "The operation was canceled.",
      "Popup closed (WalletWindowClosedError)", "Transaction rejected", "User cancelled: connection lost"]) {
      const s = await open(true);
      shelf.clear();
      const w = wallet(vi.fn(async () => { throw new Error(text); }));
      expect(await s.buy("wand-bramble", { wallet: w }), text).toMatchObject({ reason: "timeout" });
      expect(await s.buy("wand-bramble", { wallet: w }), text).toMatchObject({ reason: "timeout" });
      expect(w.sendTransaction, text).toHaveBeenCalledTimes(1);
    }
  });
  it("keeps the wallet shut when the payment cannot be noted down", async () => {
    const s = await open(true);
    const w = wallet();
    const refusing = () => { throw new Error("QuotaExceededError"); };
    for (const getItem of [() => "[]", () => null, refusing]) {
      vi.stubGlobal("localStorage", { getItem, setItem: refusing });
      expect(await s.buy("wand-bramble", { wallet: w })).toMatchObject({ reason: "storage", message: expect.stringMatching(/nothing was burned/) });
    }
    // A write that is quietly dropped is no better.
    vi.stubGlobal("localStorage", { getItem: () => "[]", setItem: () => {} });
    expect(await s.buy("wand-bramble", { wallet: w })).toMatchObject({ reason: "storage" });
    expect(w.sendTransaction).not.toHaveBeenCalled();
  });
  it("needs no more storage for the signature than it had for the note, and prefers its own memory if that fails", async () => {
    const s = await open(true);
    world.confirm = () => Response.json({ status: "pending", purchase: null, granted: false });
    let room = Infinity;
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => shelf.get(k) ?? null,
      setItem: (k: string, v: string) => { if (v.length > room) throw new Error("QuotaExceededError"); shelf.set(k, v); },
    });
    const w = wallet(vi.fn(async () => { room = shelf.get("emberwick:pending")!.length; return signature; }));
    expect(await s.buy("wand-bramble", { wallet: w })).toMatchObject({ reason: "timeout", signature });
    expect(shelf.get("emberwick:pending")).toContain(signature);
    shelf.clear();
    room = Infinity;
    const other = wallet(vi.fn(async () => { room = 0; return signature; }));
    expect(await s.buy("wand-bramble", { wallet: other })).toMatchObject({ reason: "timeout", signature });
    expect(await s.buy("wand-bramble", { wallet: other })).toMatchObject({ reason: "timeout", signature });
    expect(other.sendTransaction).toHaveBeenCalledTimes(1);
  });
  it("stops before the wallet when it should", async () => {
    const s = await open(true);
    const w = wallet();
    expect(await s.buy("wand-bramble")).toMatchObject({ reason: "no-wallet" });
    world.prepare = () => prepared("9999999999");
    expect(await s.buy("wand-bramble", { wallet: w })).toMatchObject({ reason: "not-enough" });
    world.prepare = () => Response.json({ error: "Gone" }, { status: 409 });
    expect(await s.buy("wand-firstlight", { wallet: w })).toMatchObject({ reason: "sold-out", message: "Gone" });
    world.prepare = () => Response.json({ error: "Slow" }, { status: 503 });
    expect(await s.buy("wand-bramble", { wallet: w })).toMatchObject({ reason: "network" });
    world.inventory = () => Response.json({ wallet: owner, items: ["wand-bramble"], look: null, purchases: [], complete: true });
    expect(await s.buy("wand-bramble", { wallet: w })).toMatchObject({ reason: "owned" });
    expect(w.sendTransaction).not.toHaveBeenCalled();
  });
  it("tells a change of heart from a missing fee", async () => {
    const s = await open(true);
    expect(await s.buy("wand-bramble", { wallet: wallet(vi.fn(async () => { throw new Error("User rejected the request."); })) })).toMatchObject({ reason: "rejected" });
    expect(await s.buy("wand-bramble", { wallet: wallet(vi.fn(async () => { throw { error: { code: 4001 } }; })) })).toMatchObject({ reason: "rejected" });
    expect(await s.buy("wand-bramble", { wallet: wallet(vi.fn(async () => { throw new Error("Attempt to debit an account but found no record of a prior credit."); })) })).toMatchObject({ reason: "not-enough" });
  });
  it("never asks for a second payment while the first is unsettled, even after a reload", async () => {
    let s = await open(true);
    const w = wallet();
    world.confirm = () => Response.json({ status: "pending", purchase: null, granted: false });
    expect(await s.buy("wand-bramble", { wallet: w })).toMatchObject({ reason: "timeout", signature });
    s = await open(true);
    expect(await s.buy("wand-bramble", { wallet: w })).toMatchObject({ reason: "timeout", signature });
    world.confirm = () => new Response("oops", { status: 500 });
    expect(await s.buy("wand-bramble", { wallet: w })).toMatchObject({ reason: "timeout", signature });
    world.confirm = () => Response.json(good);
    expect(await s.buy("wand-bramble", { wallet: w })).toMatchObject({ ok: true, signature });
    expect(w.sendTransaction).toHaveBeenCalledTimes(1);
  });
  it("holds off when the wallet gives an unclear answer", async () => {
    const s = await open(true);
    const w = wallet(vi.fn(async () => { throw new Error("Unexpected error"); }));
    expect(await s.buy("wand-bramble", { wallet: w })).toMatchObject({ reason: "timeout" });
    expect(await s.buy("wand-bramble", { wallet: w })).toMatchObject({ reason: "timeout" });
    expect(w.sendTransaction).toHaveBeenCalledTimes(1);
  });
  it("reports a failed transaction and a piece lost to somebody quicker", async () => {
    const s = await open(true);
    world.confirm = () => Response.json({ status: "failed", purchase: null, granted: false });
    expect(await s.buy("wand-bramble", { wallet: wallet() })).toMatchObject({ reason: "failed", signature });
    world.confirm = () => Response.json({ ...good, granted: false });
    expect(await s.buy("wand-bramble", { wallet: wallet() })).toMatchObject({ reason: "too-late", signature });
  });
  it("sends a public owl", async () => {
    const s = await open(true);
    world.confirm = () => Response.json({ status: "confirmed", purchase: null, granted: false });
    expect(await s.sendOwl({ to: null, text: "Good evening", wallet: wallet() })).toMatchObject({ ok: true, mode: "live", owl: { id: signature, demo: false } });
    expect(await s.sendOwl({ to: "demo-01", text: "Good evening", wallet: wallet() })).toMatchObject({ reason: "recipient" });
  });
});
