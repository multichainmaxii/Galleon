import { afterEach, expect, it, vi } from "vitest";
import { ITEMS } from "./items";

afterEach(() => vi.unstubAllGlobals());
it("answers for the street and the shelves at once in demo mode, without asking the chain", async () => {
  const fetcher = vi.fn(() => Promise.reject(new Error("no network here")));
  vi.stubGlobal("fetch", fetcher);
  const [street, stock] = await Promise.all([import("@/app/api/street/route").then((r) => r.GET()), import("@/app/api/stock/route").then((r) => r.GET())]);
  const feed = await street.json(), shelves = await stock.json();
  expect(feed.wizards).toHaveLength(14);
  expect(feed.wizards.every((w: { demo: boolean }) => w.demo)).toBe(true);
  expect(Object.keys(shelves).sort()).toEqual(ITEMS.filter((i) => i.limit).map((i) => i.id).sort());
  expect(fetcher).not.toHaveBeenCalled();
});
