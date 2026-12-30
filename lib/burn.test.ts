import { createBurnCheckedInstruction, getAssociatedTokenAddressSync, TOKEN_2022_PROGRAM_ID } from "@solana/spl-token";
import { Keypair, PublicKey, SystemInstruction, SystemProgram } from "@solana/web3.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ITEMS } from "./items";

vi.mock("./site", async (real) => ({ ...(await real<typeof import("./site")>()), LIVE: true, LIVE_OWLS: true }));
const burn = await import("./burn");
const { MEMO_PROGRAM, MINT, OWL_MARKER, STREET_MARKER, buildOwl, buildPurchase, itemMarker, tokenAccountOf, walletKey } = burn;

const owner = Keypair.generate().publicKey;
const blockhash = PublicKey.default.toBase58();
const order = { owner: owner.toBase58(), itemId: "wand-bramble", lookCode: "012345", blockhash };

describe("buildPurchase", () => {
  it("matches the official Token-2022 encoder, plus two read-only markers", () => {
    for (const item of ITEMS) {
      const [ix] = buildPurchase({ ...order, itemId: item.id }).instructions;
      const theirs = createBurnCheckedInstruction(
        getAssociatedTokenAddressSync(MINT, owner, false, TOKEN_2022_PROGRAM_ID), MINT, owner, BigInt(item.price) * 1_000_000n, 6, [], TOKEN_2022_PROGRAM_ID);
      expect(ix.programId.equals(theirs.programId)).toBe(true);
      expect([...ix.data]).toEqual([...theirs.data]);
      const plain = (k: { pubkey: PublicKey; isSigner: boolean; isWritable: boolean }) => [k.pubkey.toBase58(), k.isSigner, k.isWritable];
      expect(ix.keys.slice(0, 3).map(plain)).toEqual(theirs.keys.map(plain));
      expect(ix.keys.slice(3).map(plain)).toEqual([[STREET_MARKER.toBase58(), false, false], [itemMarker(item.id).toBase58(), false, false]]);
    }
  });
  it("has exactly a burn and a signed memo, paid for by the owner, unsigned", () => {
    const tx = buildPurchase(order);
    expect(tx.instructions).toHaveLength(2);
    expect(tx.feePayer?.equals(owner)).toBe(true);
    expect(tx.instructions[1].programId.equals(MEMO_PROGRAM)).toBe(true);
    expect(tx.instructions[1].keys).toEqual([{ pubkey: owner, isSigner: true, isWritable: false }]);
    expect(new TextDecoder().decode(tx.instructions[1].data)).toBe("galleon:buy:wand-bramble:012345");
    expect(tx.signature).toBeNull();
    expect(tx.serialize({ requireAllSignatures: false }).length).toBeLessThan(600);
  });
  it("refuses unknown items, looks and wallets", () => {
    expect(() => buildPurchase({ ...order, itemId: "wand-nope" })).toThrow();
    expect(() => buildPurchase({ ...order, lookCode: "zzzzzz" })).toThrow();
    expect(() => buildPurchase({ ...order, owner: "nobody" })).toThrow();
    expect(() => buildPurchase({ ...order, owner: STREET_MARKER.toBase58() })).toThrow();
  });
});

describe("markers", () => {
  it("are fixed, distinct and off the curve", () => {
    const all = [STREET_MARKER, OWL_MARKER, ...ITEMS.map((i) => itemMarker(i.id))];
    expect(new Set(all.map(String)).size).toBe(ITEMS.length + 2);
    expect(all.some((m) => PublicKey.isOnCurve(m.toBytes()))).toBe(false);
    // Changing these would lose every past sale.
    expect(STREET_MARKER.toBase58()).toBe("7aScotEKJESfZPUGeGVgWyHCqmApzuSFU8WMemBFj9ti");
    expect(OWL_MARKER.toBase58()).toBe("3qHeFHCjCT7JZmoXED1u5qw8oUFNWhuTstS6ng4aHSMR");
    expect(() => itemMarker("nope")).toThrow();
  });
  it("wallet and token account helpers agree with spl-token", () => {
    expect(tokenAccountOf(owner).equals(getAssociatedTokenAddressSync(MINT, owner, false, TOKEN_2022_PROGRAM_ID))).toBe(true);
    expect(walletKey(owner.toBase58())?.equals(owner)).toBe(true);
    for (const bad of [null, 7, "", "demo-01", "0".repeat(40), "1".repeat(50)]) expect(walletKey(bad)).toBeNull();
  });
});

describe("buildOwl", () => {
  it("is a memo and a transfer of nothing to the marker", () => {
    const tx = buildOwl({ from: owner.toBase58(), to: null, text: "Good evening: Row!", blockhash });
    expect(new TextDecoder().decode(tx.instructions[0].data)).toBe("galleon:owl:street:Good evening: Row!");
    expect(tx.instructions[0].keys).toHaveLength(1);
    expect(tx.instructions[1].programId.equals(SystemProgram.programId)).toBe(true);
    const move = SystemInstruction.decodeTransfer(tx.instructions[1]);
    expect(BigInt(move.lamports)).toBe(0n);
    expect(move.toPubkey.equals(OWL_MARKER)).toBe(true);
  });
  it("fits in a transaction at full length and refuses bad words and addresses", () => {
    const full = buildOwl({ from: owner.toBase58(), to: owner.toBase58(), text: "🦉".repeat(140), blockhash });
    expect(full.serialize({ requireAllSignatures: false }).length).toBeLessThan(1232);
    expect(() => buildOwl({ from: owner.toBase58(), to: null, text: "see www.example.com", blockhash })).toThrow();
    expect(() => buildOwl({ from: owner.toBase58(), to: "demo-01", text: "hello", blockhash })).toThrow();
  });
});

describe("demo mode", () => {
  afterEach(() => void vi.doUnmock("./site"));
  it("cannot build anything", async () => {
    vi.resetModules();
    vi.doUnmock("./site");
    const demo = await import("./burn");
    expect((await import("./site")).LIVE).toBe(false);
    expect(() => demo.buildPurchase(order)).toThrow(/demo mode/);
    expect(() => demo.buildOwl({ from: owner.toBase58(), to: null, text: "hello", blockhash })).toThrow(/switched off/);
  });
});
