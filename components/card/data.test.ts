import { describe, expect, it } from "vitest";
import { ITEMS } from "@/lib/items";
import type { Inventory } from "@/lib/types";
import { readRequest, resolveCard, type CardRequest } from "./data";

const WALLET = "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM";
const n = (id: string) => ITEMS.findIndex((i) => i.id === id);
const ask = (wallet: string, q: { look?: string; wear?: string } = {}) => readRequest(wallet, q) as CardRequest;
const buy = (itemId: string, burned: string) => ({ signature: itemId, slot: 1, time: 1, wallet: WALLET, itemId, burned, look: null });
const owns = (over: Partial<Inventory> = {}) => async (): Promise<Inventory> => ({
  wallet: WALLET, items: ["wand-toffee", "wand-bramble", "pet-cat"], look: "123401", complete: true,
  purchases: [buy("wand-toffee", "15000000000"), buy("pet-cat", "25000000000"), buy("wand-bramble", "10000000000")], ...over,
});

describe("live cards", () => {
  it("drops anything the wallet does not own, whatever the link says", async () => {
    const card = await resolveCard(ask(WALLET, { wear: [n("wand-firstlight"), n("pet-cat"), n("robe-aurum")].join(".") }), true, owns());
    expect(card.outfit).toEqual({ pet: "pet-cat" });
    expect(card.items.map((i) => i.id)).toEqual(["pet-cat"]);
    expect(card).toMatchObject({ rarity: "common", source: "chain", burned: 50_000 });
  });
  it("does not show a limited piece that was paid for too late", async () => {
    const card = await resolveCard(ask(WALLET), true, owns({ items: [], purchases: [buy("pet-moonmoth", "3000000000000")] }));
    expect(card.items).toEqual([]);
  });
  it("wears the newest of each kind when the link does not say", async () => {
    expect((await resolveCard(ask(WALLET), true, owns())).outfit).toEqual({ wand: "wand-toffee", pet: "pet-cat" });
  });
  it("claims nothing when the chain cannot be read", async () => {
    const card = await resolveCard(ask(WALLET, { wear: String(n("wand-firstlight")) }), true, async () => { throw new Error("away"); });
    expect(card).toMatchObject({ outfit: {}, items: [], burned: null, source: "unread" });
  });
  it("keeps demo ids labelled as demo", async () => {
    expect((await resolveCard(ask("demo-01"), true, owns())).source).toBe("demo");
    expect((await resolveCard(ask("guest-ab12cd34", { wear: "0" }), true, owns())).source).toBe("demo");
  });
});
describe("demo cards and links", () => {
  it("shows the link's outfit, marked as demo", async () => {
    const card = await resolveCard(ask(WALLET, { wear: String(n("wand-firstlight")) }), false, owns());
    expect(card).toMatchObject({ source: "demo", outfit: { wand: "wand-firstlight" } });
  });
  it("refuses bad links with words", () => {
    for (const [w, q] of [["nope", {}], ["demo-99", {}], ["guest", { look: "zz" }], ["guest", { wear: "99" }], ["guest", { wear: "<svg>" }], ["../x", {}]] as const) expect(typeof readRequest(w, q)).toBe("string");
  });
});
