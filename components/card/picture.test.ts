import { describe, expect, it } from "vitest";
import list from "@/assets/card/layers.json";
import { ITEMS, type Slot } from "@/lib/items";
import { BODIES, FACES, HAIRS, HAIR_COLORS, ROBE_COLORS, SKINS, type Look, type Outfit } from "@/lib/look";
import { picture, piecesOf } from "./picture";

const layers = list.layers as Record<string, unknown>, missing = (look: Look, o: Outfit) => piecesOf(look, o).filter((p) => !layers[p.name]).map((p) => p.name);
const worn = (slot: Slot) => [undefined, ...ITEMS.filter((i) => i.slot === slot).map((i) => i.id)], up = (n: number) => Array.from({ length: n }, (_, i) => i);

describe("the card's picture", () => {
  it("has a piece for every face, hair and skin", () => {
    for (const body of up(BODIES.length)) for (const skin of up(SKINS.length)) for (const hair of up(HAIRS.length)) for (const hairColor of up(HAIR_COLORS.length)) for (const face of up(FACES.length))
      for (const hat of [undefined, "hat-crumple"]) expect(missing({ body, skin, hair, hairColor, face, robe: 0 }, { hat })).toEqual([]);
  });
  it("has a piece for everything in the catalogue, in any company", () => {
    for (const body of up(BODIES.length)) for (const robe of [...up(ROBE_COLORS.length), ...worn("robe").slice(1)]) for (const wand of worn("wand")) for (const pet of worn("pet")) for (const scarf of worn("scarf")) for (const guild of worn("guild")) {
      const o: Outfit = { wand, pet, scarf, guild, hat: "hat-comet", robe: typeof robe === "string" ? robe : undefined }, got = piecesOf({ body, skin: 0, hair: 0, hairColor: 0, face: 0, robe: typeof robe === "number" ? robe : 0 }, o);
      // A starter robe brings a belt of its own, or the trim of the guild.
      if (got.length !== (o.robe ? 5 : 6) + [wand, pet, scarf, guild].filter(Boolean).length || got.some((p) => !layers[p.name])) throw new Error(JSON.stringify(o));
    }
  });
  it("lays them together into one picture", async () => {
    expect(await picture({ body: 2, skin: 3, hair: 5, hairColor: 2, face: 4, robe: 1 }, { wand: "wand-firstlight", pet: "pet-owl", hat: "hat-lantern", guild: "guild-moonhare" })).toMatch(/^data:image\/png;base64,iVBOR/);
  });
});
