import { describe, expect, it } from "vitest";
import { knutsFromGbp, purseFromGbp, purseFromKnuts, purseInWords, standingFor } from "./currency";

describe("denominations", () => {
  it("breaks a sum into Galleons, Sickles and Knuts", () => {
    expect(purseFromKnuts(493)).toMatchObject({ galleons: 1, sickles: 0, knuts: 0 });
    expect(purseFromKnuts(492)).toMatchObject({ galleons: 0, sickles: 16, knuts: 28 });
    expect(purseFromKnuts(493 * 3 + 29 * 5 + 7)).toMatchObject({ galleons: 3, sickles: 5, knuts: 7 });
  });

  it("pegs the Galleon at five pounds", () => {
    expect(knutsFromGbp(5)).toBe(493);
    expect(purseFromGbp(47.65)).toMatchObject({ galleons: 9, sickles: 9, knuts: 0 });
  });

  it("treats nonsense as an empty purse", () => {
    expect(purseFromGbp(-3).totalKnuts).toBe(0);
    expect(purseFromGbp(Number.NaN).totalKnuts).toBe(0);
    expect(purseFromKnuts(Number.POSITIVE_INFINITY).totalKnuts).toBe(0);
  });

  it("writes sums out in words with correct plurals", () => {
    expect(purseInWords(purseFromKnuts(493 + 29 + 1))).toBe("1 Galleon, 1 Sickle and 1 Knut");
    expect(purseInWords(purseFromKnuts(493 * 1204))).toBe("1,204 Galleons, 0 Sickles and 0 Knuts");
  });

  it("ranks customers by Galleons held", () => {
    expect(standingFor(0).title).toBe("Empty Purse");
    expect(standingFor(1).title).toBe("Counter Customer");
    expect(standingFor(999).title).toBe("Passbook Holder");
    expect(standingFor(100_000).title).toBe("Dragon-Guarded");
  });
});
