import { describe, expect, it } from "vitest";
import { TOKEN } from "./site";
import { burnedFrom, candlesFrom, marketFrom } from "./stats";

describe("stats", () => {
  it("counts burns exactly", () => {
    expect(burnedFrom("999997831575607")).toEqual({ burned: 2168.424393, supply: 999997831.575607 });
    expect(burnedFrom("1000000000000000")).toEqual({ burned: 0, supply: 1e9 });
    for (const bad of [undefined, null, 5, "", "-1", "1.5", "1000000000000001"]) expect(burnedFrom(bad)).toBeNull();
  });
  it("picks the deepest pool of the right coin", () => {
    const pool = (address: string, usd: number | undefined, priceUsd: string, chainId = "solana") => ({
      chainId, baseToken: { address }, liquidity: usd === undefined ? undefined : { usd }, priceUsd, volume: { h24: 7 }, priceChange: { h24: -2 }, fdv: 9,
      pairAddress: "Z7PBcEj3u6jAtR9SB6aAow2VrdphsNQt33SLkiiPiRX",
    });
    expect(marketFrom([pool(TOKEN.mint, undefined, "1"), pool(TOKEN.mint, 50, "2"), pool("other", 999, "3"), pool(TOKEN.mint, 999, "4", "base")]))
      .toEqual({ priceUsd: 2, change24h: -2, volume24h: 7, marketCap: 9, pair: "Z7PBcEj3u6jAtR9SB6aAow2VrdphsNQt33SLkiiPiRX" });
    expect(marketFrom([{ chainId: "solana", baseToken: { address: TOKEN.mint }, pairAddress: "../x" }])).toEqual({ priceUsd: null, change24h: null, volume24h: null, marketCap: null, pair: null });
    for (const bad of [null, {}, [], [null], "x"]) expect(marketFrom(bad)).toBeNull();
  });
  it("sorts candles and drops broken ones", () => {
    const reply = (ohlcv_list: unknown) => ({ data: { attributes: { ohlcv_list } } });
    expect(candlesFrom(reply([[20, 1, 2, 1, 2, 5], [10, 1, 1, 1, 1, 5], [10, 1, 1, 1, 1, 5], [30, null, 1, 1, 1], "x"])))
      .toEqual([{ t: 10, o: 1, h: 1, l: 1, c: 1 }, { t: 20, o: 1, h: 2, l: 1, c: 2 }]);
    expect(candlesFrom(null)).toBeNull();
    expect(candlesFrom({ errors: [] })).toBeNull();
  });
});
