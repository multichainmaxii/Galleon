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
