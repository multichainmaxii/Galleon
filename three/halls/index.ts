import type { Building, Quality } from "../contracts";
import { makeNews } from "./news";
import { makeOwls } from "./owls";
import { makeVault, type VaultBuilding } from "./vault";

export type { VaultBuilding } from "./vault";

export function makeHall(id: "vault", q: Quality): VaultBuilding;
export function makeHall(id: "owls" | "news" | "vault", q: Quality): Building;
export function makeHall(id: "owls" | "news" | "vault", q: Quality): Building {
  return id === "vault" ? makeVault(q) : id === "owls" ? makeOwls(q) : makeNews(q);
}
