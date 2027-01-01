/**
 * Builds the two kinds of transaction the Row can ask a wallet to sign. Works in the browser and
 * on the server, holds no keys, and sends nothing. Outside live mode both builders refuse to run.
 */
import { PublicKey, SystemProgram, Transaction, TransactionInstruction } from "@solana/web3.js";
import { ITEM_BY_ID } from "./items";
import { decodeLook } from "./look";
import { clean } from "./owltext";
import { LIVE, LIVE_OWLS, TOKEN } from "./site";

export const TOKEN_PROGRAM = new PublicKey(TOKEN.program);
export const MINT = new PublicKey(TOKEN.mint);
export const MEMO_PROGRAM = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");
const ATA_PROGRAM = new PublicKey("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL");
export const BUY_PREFIX = "galleon:buy:";
export const OWL_PREFIX = "galleon:owl:";

/**
 * Markers are program-derived addresses of the Memo program. They sit off the curve, so no private
 * key exists for them, and the Memo program is immutable and never signs for anything. They hold
 * nothing; they are only labels that getSignaturesForAddress can look up.
 */
const marker = (...seeds: string[]) =>
  PublicKey.findProgramAddressSync(seeds.map((s) => new TextEncoder().encode(s)), MEMO_PROGRAM)[0];
export const STREET_MARKER = marker("galleon:street");
export const OWL_MARKER = marker("galleon:owls");
const markers = new Map<string, PublicKey>();
export function itemMarker(itemId: string): PublicKey {
  if (!ITEM_BY_ID.has(itemId)) throw new Error("Unknown item");
  let found = markers.get(itemId);
  if (!found) markers.set(itemId, (found = marker("galleon:item", itemId)));
  return found;
}

export const tokenAccountOf = (owner: PublicKey) =>
  PublicKey.findProgramAddressSync([owner.toBytes(), TOKEN_PROGRAM.toBytes(), MINT.toBytes()], ATA_PROGRAM)[0];

/** Whole coins to raw units. */
export const toRaw = (whole: number) => BigInt(whole) * 10n ** BigInt(TOKEN.decimals);

const meta = (pubkey: PublicKey, isSigner: boolean, isWritable: boolean) => ({ pubkey, isSigner, isWritable });
const bytes = (data: Uint8Array) => data as Buffer;

function memo(owner: PublicKey, text: string) {
  return new TransactionInstruction({
    programId: MEMO_PROGRAM, keys: [meta(owner, true, false)], data: bytes(new TextEncoder().encode(text)),
  });
}

/** An address a person can sign with, or null. */
export function walletKey(text: unknown): PublicKey | null {
  if (typeof text !== "string" || !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(text)) return null;
  try {
    const key = new PublicKey(text);
    return PublicKey.isOnCurve(key.toBytes()) ? key : null;
  } catch {
    return null;
  }
}

function signer(address: string): PublicKey {
  const key = walletKey(address);
  if (!key) throw new Error("That is not a wallet address");
  return key;
}

export type PurchaseOrder = { owner: string; itemId: string; lookCode?: string | null; blockhash: string };

/**
 * BurnChecked plus a memo saying what it was for. The two markers ride as extra read-only accounts
 * on the burn: the token program only reads accounts past the authority when that authority is a
 * multisig, and a wallet is not one.
 */
export function buildPurchase({ owner, itemId, lookCode, blockhash }: PurchaseOrder): Transaction {
  if (!LIVE) throw new Error("Burning is switched off in demo mode");
  const item = ITEM_BY_ID.get(itemId);
  if (!item) throw new Error("Unknown item");
  if (lookCode && !decodeLook(lookCode)) throw new Error("Unknown look");
  const key = signer(owner);
  const data = new Uint8Array(10);
  const view = new DataView(data.buffer);
  view.setUint8(0, 15);
  view.setBigUint64(1, toRaw(item.price), true);
  view.setUint8(9, TOKEN.decimals);
  return new Transaction({ feePayer: key, recentBlockhash: blockhash }).add(
    new TransactionInstruction({
      programId: TOKEN_PROGRAM,
      keys: [
        meta(tokenAccountOf(key), false, true), meta(MINT, false, true), meta(key, true, false),
        meta(STREET_MARKER, false, false), meta(itemMarker(itemId), false, false),
      ],
      data: bytes(data),
    }),
    memo(key, `${BUY_PREFIX}${itemId}${lookCode ? `:${lookCode}` : ""}`),
  );
}

export type OwlOrder = { from: string; /** a wallet, or null for the whole street */ to: string | null; text: string; blockhash: string };

/**
 * A public note. Every account given to the Memo program has to sign, so the marker cannot go
 * there. It travels as the destination of a transfer of zero lamports instead: nothing moves, no
 * account is created, and the transaction still turns up in the marker's history.
 */
export function buildOwl({ from, to, text, blockhash }: OwlOrder): Transaction {
  if (!LIVE_OWLS) throw new Error("Public owls are switched off");
  const key = signer(from);
  const dest = to === null || to === "street" ? "street" : signer(to).toBase58();
  const checked = clean(text);
  if (!checked.ok) throw new Error(checked.reason);
  return new Transaction({ feePayer: key, recentBlockhash: blockhash }).add(
    memo(key, `${OWL_PREFIX}${dest}:${checked.text}`),
    SystemProgram.transfer({ fromPubkey: key, toPubkey: OWL_MARKER, lamports: 0 }),
  );
}
