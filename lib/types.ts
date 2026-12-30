/** Shapes that cross the wire between the API routes and the page. */
import type { Wizard } from "./look";

export type Purchase = { signature: string; slot: number; time: number | null; wallet: string; itemId: string; /** raw units, as a string */ burned: string; look: string | null };
export type Inventory = { wallet: string; items: string[]; look: string | null; purchases: Purchase[]; /** false when the chain could not be read in full */ complete: boolean };
export type Stats = {
  burned: number | null; supply: number | null; priceUsd: number | null; change24h: number | null;
  volume24h: number | null; marketCap: number | null; pair: string | null; updatedAt: number;
};
export type Candle = { t: number; o: number; h: number; l: number; c: number };
export type Stock = Record<string, { sold: number; limit: number }>;
export type Owl = {
  id: string; kind: "wizard" | "street" | "house";
  from: string; fromName: string; /** null means the whole street */ to: string | null;
  text: string; time: number; url?: string; demo: boolean;
};
export type StreetFeed = { wizards: Wizard[]; purchases: Purchase[]; owls: Owl[] };
export type Prepared = { blockhash: string; lastValidBlockHeight: number; balance: string };
export type ApiError = { error: string };
