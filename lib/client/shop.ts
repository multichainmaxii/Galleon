"use client";
/**
 * Buying things. In demo mode everything happens on this device with pretend coins and the live
 * path cannot be reached; web3.js is not even downloaded. In live mode the player's own wallet
 * signs and sends one burn. Both keep owned, balance and demoBurned in the store up to date; the
 * caller plays the celebration by emitting a "burn" event when `ok` is true.
 */
import { ITEM_BY_ID, type Item } from "../items";
import { LIVE, TOKEN } from "../site";
import { getState, setState } from "../store";
import type { Inventory, Prepared } from "../types";
import { NETWORK, confirmOnce, get, keep, load, save, settle, whyRefused, type RowWallet } from "./wire";

export type { RowWallet } from "./wire";
export const DEMO_BALANCE = 5_000_000;

export type BuyFailure =
  | "unknown-item" | "owned" | "busy" | "no-wallet" | "rejected" | "not-enough" | "sold-out" | "network"
  /** This page shows an old price. Only a reload helps. */
  | "price-changed"
  /** The payment could not be written down on this device, so the wallet stayed shut. */
  | "storage"
  /** The transaction ran and failed, so nothing was burned. */
  | "failed"
  /** Sent, or possibly sent, but not confirmed yet. Do not offer a second payment. */
  | "timeout"
  /** The burn went through just after the last piece was claimed. */
  | "too-late";
export type BuyResult =
  | { ok: true; mode: "demo" | "live"; item: Item; owned: string[]; /** whole coins, null while unknown */ balance: number | null; signature: string | null }
  | { ok: false; reason: BuyFailure; message: string; signature?: string };
/** For the button label: checking, then the wallet is open, then waiting for the chain. */
export type BuyStage = "checking" | "signing" | "confirming";
export type BuyOptions = { wallet?: RowWallet | null; /** from encodeLook() */ lookCode?: string | null; onStage?: (stage: BuyStage) => void };

const no = (reason: BuyFailure, message: string, signature?: string): BuyResult => ({ ok: false, reason, message, ...(signature && { signature }) });
const whole = (raw: string) => Number(BigInt(raw)) / 10 ** TOKEN.decimals;
const amount = (n: number) => n.toLocaleString("en-GB");

let busy = false;
export async function buy(itemId: string, options: BuyOptions = {}): Promise<BuyResult> {
  const item = ITEM_BY_ID.get(itemId);
  if (!item) return no("unknown-item", "The Row does not sell that.");
  if (busy) return no("busy", "One purchase at a time. The shopkeeper only has two hands.");
  busy = true;
  try {
    return LIVE ? await buyLive(item, options) : buyDemo(item);
  } catch {
    return no("network", NETWORK);
  } finally {
    busy = false;
  }
}

/** Fills the store when the page opens or the wallet changes. */
export async function openPurse(wallet: string | null): Promise<void> {
  if (!LIVE) return showDemo(readDemo());
  opened = wallet;
  setState({ owned: [], balance: null });
  if (!wallet) return;
  await Promise.all([refreshInventory(wallet), refreshBalance(wallet)]);
}
/** The wallet on show: null once disconnected, undefined if openPurse was never called. */
let opened: string | null | undefined;

/* ---------- Demo ---------- */

type Demo = { balance: number; owned: string[]; burned: number };
const DEMO_KEY = "emberwick:demo";
function readDemo(): Demo {
  const v = load(DEMO_KEY) as Partial<Demo> | null;
  const sum = (n: unknown, fallback: number) => (typeof n === "number" && Number.isFinite(n) && n >= 0 ? n : fallback);
  return {
    balance: Math.min(sum(v?.balance, DEMO_BALANCE), DEMO_BALANCE), burned: sum(v?.burned, 0),
    owned: Array.isArray(v?.owned) ? [...new Set(v.owned.filter((id) => ITEM_BY_ID.has(id)))] : [],
  };
}
const showDemo = (d: Demo) => setState({ owned: d.owned, balance: d.balance, demoBurned: d.burned });
/** Hands back the pretend coins and empties the trunk. */
export function resetDemo() {
  if (LIVE) return;
  save(DEMO_KEY, { balance: DEMO_BALANCE, owned: [], burned: 0 } satisfies Demo);
  showDemo(readDemo());
}

function buyDemo(item: Item): BuyResult {
  const purse = readDemo();
  if (purse.owned.includes(item.id)) return no("owned", `${item.name} is already yours.`);
  const left = getState().stock[item.id];
  if (left && left.sold >= left.limit) return no("sold-out", `${item.name} has sold out.`);
  if (purse.balance < item.price) return no("not-enough", `${item.name} takes ${amount(item.price)} $${TOKEN.symbol}, and your demo purse holds ${amount(purse.balance)}.`);
  const next: Demo = { balance: purse.balance - item.price, burned: purse.burned + item.price, owned: [...purse.owned, item.id] };
  save(DEMO_KEY, next);
  showDemo(next);
  return { ok: true, mode: "demo", item, owned: next.owned, balance: next.balance, signature: null };
}

/* ---------- Live ---------- */

/** A payment that was sent, or may have been, and is not settled. Survives a reload so nobody pays twice. */
type Pending = { wallet: string; itemId: string; signature: string | null; at: number; /** holds the signature's place */ room?: string };
/** As long as a signature, so writing the real one down later never needs more storage than was found at first. */
const ROOM = "-".repeat(88);
const PENDING_KEY = "emberwick:pending";
/** Longer than any blockhash lives. A payment unseen after this can never land. */
const EXPIRES = 180_000;
const pendings = () => {
  const v = load(PENDING_KEY);
  return Array.isArray(v) ? (v as Pending[]).filter((p) => p && typeof p.at === "number" && typeof p.wallet === "string") : [];
};
const same = (p: Pending, wallet: string, itemId: string) => p.wallet === wallet && p.itemId === itemId;
const mine = (p: Pending, q: Pending) => same(p, q.wallet, q.itemId) && p.at === q.at && p.signature === q.signature;
const settlePending = (wallet: string, itemId: string) => save(PENDING_KEY, pendings().filter((p) => !same(p, wallet, itemId)));
/** Swaps one record for another, or for nothing. Records made by other tabs are left alone. */
const swapPending = (old: Pending | null, now: Pending | null) =>
  save(PENDING_KEY, [...pendings().filter((p) => !old || !mine(p, old)), ...(now ? [now] : [])]);
/** Writes down a payment about to be asked for. False if this device would not remember it. */
const notePending = (p: Pending) => keep(PENDING_KEY, [...pendings(), p]);
/** One already sent matters more than one that may have been. */
const findPending = (wallet: string, itemId: string) => {
  const found = pendings().filter((p) => same(p, wallet, itemId));
  return found.find((p) => p.signature) ?? found.at(-1);
};

const waiting = (signature?: string) => no("timeout",
  signature ? "Your payment has been sent and the chain is still thinking. Do not pay again; look the signature up or check back in a few minutes."
    : "Your wallet did not say whether that was sent. Check its activity, then try again in a few minutes.", signature);

const FULL = "This browser's storage is full or blocked, so the payment could not be noted down and nothing was burned. Free some space or leave private browsing, then try again.";
const UNSURE = "We could not check what this wallet already owns, so nothing was burned. Give it a moment and try again.";

async function buyLive(item: Item, { wallet, lookCode, onStage }: BuyOptions): Promise<BuyResult> {
  const owner = wallet?.publicKey;
  if (!wallet || !owner) return no("no-wallet", "Connect a wallet to buy this.");
  onStage?.("checking");

  const earlier = findPending(owner, item.id);
  if (earlier?.signature) {
    const got = await confirmOnce(earlier.signature);
    if (!got.ok) return waiting(earlier.signature);
    if (got.data.status === "confirmed") return finish(item, owner, earlier.signature, got.data);
    if (got.data.status === "pending" && (got.data.purchase || Date.now() - earlier.at < EXPIRES)) return waiting(earlier.signature);
    swapPending(earlier, null);
  }
  if ((opened === undefined || opened === owner) && getState().owned.includes(item.id)) return no("owned", `${item.name} is already yours.`);
  const inventory = await get<Inventory>(`/api/inventory/${owner}?fresh=1`);
  if (inventory.ok && inventory.data.items.includes(item.id)) {
    settlePending(owner, item.id);
    showOwned(owner, inventory.data.complete ? inventory.data.items : [...new Set([...getState().owned, ...inventory.data.items])]);
    return no("owned", `${item.name} is already yours.`);
  }
  if (earlier && !earlier.signature && Date.now() - earlier.at < EXPIRES) return waiting();
  // Anything short of a full, fresh "you do not have this" keeps the wallet shut.
  if (!inventory.ok || inventory.data.complete !== true) return no("network", UNSURE);
  const paid = inventory.data.purchases.find((p) => p.itemId === item.id);
  if (paid) return no("too-late", `This wallet has already burned for ${item.name}, but the last piece had gone. Another burn would not earn one.`, paid.signature);
  if (earlier) swapPending(earlier, null);

  // Everything slow is loaded first, so the stock check is the last thing before the wallet opens.
  const { buildPurchase } = await import("../burn");
  const ready = await get<Prepared>(`/api/prepare?wallet=${owner}&item=${item.id}&price=${item.price}`);
  if (!ready.ok) return no(ready.status === 409 ? "sold-out" : ready.status === 412 ? "price-changed" : "network", ready.message);
  const { blockhash, balance } = ready.data;
  if (opened === owner) setState({ balance: whole(balance) });
  if (BigInt(balance) < BigInt(item.price) * 10n ** BigInt(TOKEN.decimals)) {
    return no("not-enough", `${item.name} takes ${amount(item.price)} $${TOKEN.symbol}, and this wallet holds ${amount(Math.floor(whole(balance)))}.`);
  }
  const tx = buildPurchase({ owner, itemId: item.id, lookCode, blockhash });

  onStage?.("signing");
  // Written down before the wallet opens, with nothing awaited in between, so a reload, a crash or
  // another tab finds it even if this page never hears back.
  const clash = findPending(owner, item.id);
  if (clash) return waiting(clash.signature ?? undefined);
  const asked: Pending = { wallet: owner, itemId: item.id, signature: null, at: Date.now(), room: ROOM };
  if (!notePending(asked)) return no("storage", FULL);
  let signature: string;
  try {
    signature = await wallet.sendTransaction(tx);
  } catch (e) {
    const why = whyRefused(e);
    if (why !== "unclear") swapPending(asked, null);
    if (why === "rejected") return no("rejected", "No harm done. Nothing was burned.");
    if (why === "no-fee") return no("not-enough", "This wallet needs a little SOL for the network fee.");
    swapPending(asked, { ...asked, at: Date.now() });
    return waiting();
  }
  swapPending(asked, { ...asked, signature, at: Date.now(), room: undefined });
  onStage?.("confirming");
  const done = await settle(signature);
  return done ? finish(item, owner, signature, done) : waiting(signature);
}

async function finish(item: Item, owner: string, signature: string, done: { status: string; purchase: { itemId: string; wallet: string } | null; granted: boolean }): Promise<BuyResult> {
  settlePending(owner, item.id);
  if (done.status === "failed") return no("failed", "The chain turned that one down, so nothing was burned. Try again when you are ready.", signature);
  if (done.purchase?.itemId !== item.id || done.purchase.wallet !== owner) {
    return no("failed", "That transaction went through but is not a purchase the shop can read. Keep the signature.", signature);
  }
  const [items] = await Promise.all([refreshInventory(owner, signature), refreshBalance(owner)]);
  if (!done.granted) return no("too-late", `Somebody claimed the last ${item.name} moments before you. Your burn is on the chain, but it did not earn a piece.`, signature);
  const owned = [...new Set([...(items ?? getState().owned), item.id])];
  showOwned(owner, owned);
  return { ok: true, mode: "live", item, owned, balance: getState().balance, signature };
}

/** The wallet may have been switched while an answer was on its way. */
function showOwned(wallet: string, owned: string[]) {
  if (opened === undefined) opened = wallet;
  if (opened === wallet) setState({ owned });
}
/** Reads a wallet's things from the chain into the store. null when that did not work. */
export async function refreshInventory(wallet: string, after?: string): Promise<string[] | null> {
  if (!LIVE) return getState().owned;
  const got = await get<Inventory>(`/api/inventory/${wallet}${after ? `?after=${after}` : ""}`);
  if (!got.ok) return null;
  // A partial read never takes away something already on show.
  const items = got.data.complete || opened !== wallet ? got.data.items : [...new Set([...getState().owned, ...got.data.items])];
  showOwned(wallet, items);
  return items;
}
export async function refreshBalance(wallet: string): Promise<void> {
  if (!LIVE) return;
  const got = await get<Prepared>(`/api/prepare?wallet=${wallet}`);
  if (got.ok && (opened === undefined || opened === wallet)) setState({ balance: whole(got.data.balance) });
}
