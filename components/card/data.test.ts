import { describe, expect, it, vi } from "vitest";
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
  it("reads again when the link asks for something the inventory lacks", async () => {
    const link = ask(WALLET, { wear: String(n("wand-tidebell")) });
    const asked: unknown[] = [];
    const read = (after: string[]) => async (_: string, how?: { fresh?: boolean }) => { asked.push(how?.fresh ?? false); return owns({ items: how?.fresh ? after : [] })(); };
    expect(await resolveCard(link, true, read(["wand-tidebell"]))).toMatchObject({ outfit: { wand: "wand-tidebell" }, missing: false });
    expect(asked).toEqual([false, true]);
    expect(await resolveCard(link, true, read([]))).toMatchObject({ outfit: {}, missing: true });
    asked.length = 0;
    expect((await resolveCard(ask(WALLET, { wear: String(n("pet-cat")) }), true, async (...a) => { asked.push(a[1]); return owns()(); })).missing).toBe(false);
    expect(asked).toEqual([undefined]);
  });
  it("answers no-store while something is missing", async () => {
    vi.resetModules();
    vi.doMock("@/lib/site", async (real) => ({ ...(await real<typeof import("@/lib/site")>()), LIVE: true }));
    vi.doMock("@/components/card/CardFace", () => ({ CARD_SIZE: { width: 1, height: 1 }, CardFace: () => null }));
    vi.doMock("@/components/card/fonts", () => ({ cardFonts: async () => [] }));
    vi.doMock("next/og", () => ({ ImageResponse: class { arrayBuffer = async () => new ArrayBuffer(1); } }));
    let items: string[] = [];
    vi.doMock("@/lib/ledger", () => ({ inventoryOf: async () => owns({ items })() }));
    const { GET } = await import("@/app/wizard/[wallet]/card/route");
    const card = () => GET(new Request(`http://x/?wear=${n("wand-tidebell")}`), { params: Promise.resolve({ wallet: WALLET }) });
    expect((await card()).headers.get("cache-control")).toBe("no-store");
    items = ["wand-tidebell"];
    expect((await card()).headers.get("cache-control")).toContain("s-maxage=120");
    vi.doUnmock("@/lib/site"); vi.doUnmock("@/lib/ledger");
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
