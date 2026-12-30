import type { ShopId } from "@/lib/items";
import type { Building, Quality } from "../contracts";
import { makePets } from "./pets";
import { makeRobes } from "./robes";
import { makeWands } from "./wands";

export function makeShop(id: ShopId, q: Quality): Building {
  return id === "wands" ? makeWands(q) : id === "pets" ? makePets(q) : makeRobes(q);
}
