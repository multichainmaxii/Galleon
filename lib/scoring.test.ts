import { describe, expect, it } from "vitest";
import { scoreAssay, type AssayFacts, type Holder } from "./scoring";

const NOW = Date.UTC(2026, 11, 27);
const DAY = 86_400_000;
const purse = (percent: number, programme = false): Holder => ({ account: "a", owner: "o", percent, programme });

const sound: AssayFacts = {
  mintAuthority: null,
  freezeAuthority: null,
  token2022: false,
  enchantments: [],
  metadataMutable: false,
  holders: Array.from({ length: 20 }, () => purse(1)),
  hasMarket: true,
  liquidityUsd: 400_000,
  marketCapUsd: 5_000_000,
  firstListedAt: NOW - 200 * DAY,
  lpLockedPct: 100,
  now: NOW,
};

describe("the assay", () => {
  it("passes plain, well-spread, locked coin", () => {
    const result = scoreAssay(sound);
    expect(result.score).toBe(0);
    expect(result.verdict).toBe("goblin-minted");
    expect(result.tests).toHaveLength(8);
    expect(result.untested).toBe(0);
  });

  it("condemns a fresh coin with open keys and a thin, unlocked pool", () => {
    const result = scoreAssay({
      ...sound,
      mintAuthority: "Dev1111111111111111111111111111111111111111",
      freezeAuthority: "Dev1111111111111111111111111111111111111111",
      liquidityUsd: 3_000,
      lpLockedPct: 0,
      firstListedAt: NOW - DAY / 4,
      holders: [purse(40), purse(20), ...Array.from({ length: 8 }, () => purse(2))],
    });
    expect(result.verdict).toBe("leprechaun-gold");
    expect(result.score).toBe(100);
  });

  it("goes easier on a long-established issuer that keeps its keys", () => {
    const issued = { ...sound, mintAuthority: "Issuer", freezeAuthority: "Issuer", lpLockedPct: 10 };
    const young = scoreAssay({ ...issued, firstListedAt: NOW - 30 * DAY });
    const seasoned = scoreAssay({ ...issued, liquidityUsd: 50_000_000, firstListedAt: NOW - 900 * DAY });
    expect(young.verdict).toBe("leprechaun-gold");
    expect(seasoned.verdict).toBe("tarnished");
    expect(seasoned.tests.find((t) => t.id === "lock")?.mark).toBe("noted");
  });

  it("leaves pools and lockers out of the concentration count", () => {
    const pooled = scoreAssay({ ...sound, holders: [purse(70, true), ...Array.from({ length: 10 }, () => purse(1))] });
    expect(pooled.tests.find((t) => t.id === "hoard")?.mark).toBe("sound");
    const hoarded = scoreAssay({ ...sound, holders: [purse(70), ...Array.from({ length: 10 }, () => purse(1))] });
    expect(hoarded.tests.find((t) => t.id === "hoard")?.mark).toBe("fault");
  });

  it("treats a permanent delegate as grave on its own", () => {
    const result = scoreAssay({ ...sound, token2022: true, enchantments: [{ kind: "permanent-delegate", authority: "Delegate1111" }] });
    expect(result.tests.find((t) => t.id === "enchantments")?.mark).toBe("fault");
    expect(result.verdict).toBe("tarnished");
  });

  it("will not call unsaleable coin sound, and counts what it could not test", () => {
    const result = scoreAssay({
      ...sound,
      hasMarket: false,
      liquidityUsd: undefined,
      marketCapUsd: undefined,
      firstListedAt: undefined,
      lpLockedPct: undefined,
      holders: undefined,
      metadataMutable: undefined,
    });
    expect(result.verdict).toBe("tarnished");
    expect(result.untested).toBe(4);
  });
});
