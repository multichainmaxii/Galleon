/** Small helpers shared by the shop and the owl post: our own API, this device's storage, wallet errors. */
import type { Transaction } from "@solana/web3.js";
import type { Confirmation } from "../ledger";

/**
 * The only two things the Row needs from a wallet. The page passes these in, for example
 * { publicKey: key.toBase58(), sendTransaction: (tx) => sendTransaction(tx, connection) }.
 * The player's own wallet signs and sends.
 */
export type RowWallet = { publicKey: string | null; sendTransaction: (tx: Transaction) => Promise<string> };

export type Got<T> = { ok: true; data: T } | { ok: false; status: number; message: string };
export const NETWORK = "The owls cannot get through just now. Check your connection and try again.";
export async function get<T>(path: string): Promise<Got<T>> {
  try {
    const res = await fetch(path, { signal: AbortSignal.timeout(30_000), cache: "no-store" });
    const data: unknown = await res.json();
    if (res.ok) return { ok: true, data: data as T };
    const error = data && typeof data === "object" && "error" in data && typeof data.error === "string" ? data.error : NETWORK;
    return { ok: false, status: res.status, message: error };
  } catch {
    return { ok: false, status: 0, message: NETWORK };
  }
}

/** This device's storage, with a stand-in for private windows that block it. */
const spare = new Map<string, string>();
export function load(key: string): unknown {
  let text = spare.get(key) ?? null;
  try { text = localStorage.getItem(key) ?? text; } catch { /* blocked */ }
  try { return text === null ? null : JSON.parse(text); } catch { return null; }
}
export function save(key: string, value: unknown) {
  const text = JSON.stringify(value);
  try { localStorage.setItem(key, text); spare.delete(key); } catch { spare.set(key, text); }
}

export type Refusal = "rejected" | "no-fee" | "unclear";
/** Wallets word these differently, so the code and the text are both checked, inner error included. */
export function whyRefused(error: unknown): Refusal {
  const parts: string[] = [];
  let e: unknown = error;
  for (let i = 0; i < 4 && e && typeof e === "object"; i++) {
    const { code, name, message, error: inner } = e as { code?: unknown; name?: unknown; message?: unknown; error?: unknown };
    if (code === 4001) return "rejected";
    parts.push(String(name ?? ""), String(message ?? ""));
    e = inner;
  }
  const text = parts.join(" ").toLowerCase();
  if (/reject|denied|declin|cancel|windowclosed/.test(text)) return "rejected";
  if (/insufficient (?:lamports|funds for (?:fee|rent))|no record of a prior credit/.test(text)) return "no-fee";
  return "unclear";
}

export const timing = { every: 2_000, limit: 90_000 };
export const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
export const confirmOnce = (signature: string) => get<Confirmation>(`/api/confirm?signature=${encodeURIComponent(signature)}`);
/** Asks until the chain has an answer. null means time ran out, not that it failed. */
export async function settle(signature: string): Promise<Confirmation | null> {
  for (let waited = 0; waited < timing.limit; waited += timing.every) {
    const got = await confirmOnce(signature);
    if (got.ok && got.data.status !== "pending") return got.data;
    await pause(timing.every);
  }
  return null;
}
