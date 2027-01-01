import { describe, expect, it } from "vitest";
import { ITEMS, ITEM_BY_ID } from "./items";
import { DEMO_WIZARDS, demoOwls } from "./demo";
import { decodeLook, decodeOutfit, encodeLook, encodeOutfit, lookFor, nameFor, wearable } from "./look";

describe("looks and outfits", () => {
  it("survive a round trip", () => {
    for (let i = 0; i < 50; i++) expect(decodeLook(encodeLook(lookFor(`w${i}`)))).toEqual(lookFor(`w${i}`));
    for (const w of DEMO_WIZARDS) expect(decodeOutfit(encodeOutfit(w.outfit))).toEqual(w.outfit);
  });
  it("reject nonsense", () => {
    for (const bad of [null, "", "01234", "0123456", "zzzzzz", "-12345", "      "]) expect(decodeLook(bad)).toBeNull();
    expect(decodeOutfit("999.x.-1.")).toEqual({});
  });
  it("are the same every time for a wallet", () => {
    expect(nameFor("abc")).toBe(nameFor("abc"));
    expect(lookFor("abc")).toEqual(lookFor("abc"));
  });
  it("only what is owned can be worn", () => {
    expect(wearable({ wand: "wand-toffee", pet: "pet-owl" }, ["pet-owl"])).toEqual({ pet: "pet-owl" });
  });
});

describe("demo wizards", () => {
  it("are fourteen, labelled, varied and properly dressed", () => {
    expect(DEMO_WIZARDS).toHaveLength(14);
    expect(new Set(DEMO_WIZARDS.map((w) => w.wallet)).size).toBe(14);
    expect(new Set(DEMO_WIZARDS.map((w) => encodeLook(w.look))).size).toBe(14);
    for (const w of DEMO_WIZARDS) {
      expect(w.demo).toBe(true);
      expect(w.wallet).toMatch(/^demo-\d\d$/);
      expect(decodeLook(encodeLook(w.look))).toEqual(w.look);
      for (const [slot, id] of Object.entries(w.outfit)) expect(ITEM_BY_ID.get(id)?.slot).toBe(slot);
    }
    expect(demoOwls(1000).every((o) => o.demo)).toBe(true);
  });
  it("item ids fit in a marker seed", () => expect(ITEMS.every((i) => i.id.length <= 32)).toBe(true));
});
