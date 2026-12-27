import { describe, expect, it } from "vitest";
import { addressBytes, base58Decode, base58Encode, isAddress, isProgrammeAddress, metadataAddress } from "./address";

describe("addresses", () => {
  it("round-trips base58", () => {
    const system = "11111111111111111111111111111111";
    expect(addressBytes(system)).toEqual(new Uint8Array(32));
    expect(base58Encode(new Uint8Array(32))).toBe(system);
    const usdc = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
    expect(base58Encode(base58Decode(usdc)!)).toBe(usdc);
  });

  it("rejects what is not an address", () => {
    expect(isAddress("")).toBe(false);
    expect(isAddress("hello")).toBe(false);
    expect(isAddress("0OIl".repeat(10))).toBe(false);
    expect(isAddress("EPjFWdd5AufqSSqeM2qN1xzyb")).toBe(false);
    expect(isAddress("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1vEPjF")).toBe(false);
  });

  it("derives the well-known metadata account for USDC", () => {
    expect(metadataAddress("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v")).toBe("5x38Kp4hvdomTCnCrAny4UtMUt5rQBdB6px2K1Ui45Wq");
  });

  it("tells programme-held addresses from purses", () => {
    // Raydium's pool authority is a derived address; no key exists for it.
    expect(isProgrammeAddress("5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1")).toBe(true);
    // A mint address is an ordinary keypair.
    expect(isProgrammeAddress("EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v")).toBe(false);
  });
});
