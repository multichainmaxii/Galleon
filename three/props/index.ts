import type { Prop, Quality } from "../contracts";
import { makePet } from "./pets";
import { makeWand } from "./wands";

export { makePet, makeWand };
export const propFor = (id: string, q: Quality): Prop => (id.startsWith("pet-") ? makePet(id, q) : makeWand(id, q));
