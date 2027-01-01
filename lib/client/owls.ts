"use client";
/**
 * Owl post. Unless public owls are switched on, a note never leaves this device. When they are,
 * the player's own wallet signs and sends a memo that anybody can read, for good.
 */
import { nameFor } from "../look";
import { clean } from "../owltext";
import { LIVE_OWLS } from "../site";
import { getState, setState } from "../store";
import type { Owl, Prepared } from "../types";
import { NETWORK, get, load, save, settle, whyRefused, type RowWallet } from "./wire";

export type OwlFailure = "words" | "recipient" | "busy" | "no-wallet" | "rejected" | "no-fee" | "network" | "failed" | "timeout";
export type OwlResult =
  | { ok: true; mode: "demo" | "live"; owl: Owl; signature: string | null }
  | { ok: false; reason: OwlFailure; message: string; signature?: string };
export type OwlNote = {
  /** A wallet, a demo wizard's id, or null for the whole street. */
  to: string | null; text: string; fromName?: string; wallet?: RowWallet | null;
};

const KEY = "emberwick:owls";
const MOST = 40;
const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const no = (reason: OwlFailure, message: string, signature?: string): OwlResult => ({ ok: false, reason, message, ...(signature && { signature }) });

/** Owls kept on this device, newest first. The words are checked again on the way in. */
export function localOwls(): Owl[] {
  const v = load(KEY);
  if (!Array.isArray(v)) return [];
  return (v as Partial<Owl>[]).flatMap((o) => {
    const words = clean(o?.text);
    if (!words.ok || typeof o.id !== "string" || typeof o.from !== "string" || typeof o.fromName !== "string" || typeof o.time !== "number") return [];
    const to = typeof o.to === "string" ? o.to : null;
    return [{ id: o.id, kind: to ? "wizard" : "street", from: o.from, fromName: o.fromName, to, text: words.text, time: o.time, demo: true } satisfies Owl];
  }).slice(0, MOST);
}
/** Everything worth reading: the street's post plus this device's, newest first, into the store. */
export async function loadOwls(): Promise<Owl[]> {
  const got = await get<Owl[]>("/api/owls");
  return show([...(got.ok ? got.data : []), ...(LIVE_OWLS ? [] : localOwls())]);
}
function show(more: Owl[]): Owl[] {
  const all = new Map([...getState().owls, ...more].map((o) => [o.id, o]));
  const owls = [...all.values()].sort((a, b) => b.time - a.time);
  setState({ owls });
  return owls;
}

let busy = false;
/** Sends a note. The caller lets the owl fly by emitting an "owl" event when `ok` is true. */
export async function sendOwl(note: OwlNote): Promise<OwlResult> {
  const words = clean(note.text);
  if (!words.ok) return no("words", words.reason);
  if (busy) return no("busy", "One owl at a time, please. They queue beautifully.");
  busy = true;
  try {
    return LIVE_OWLS ? await sendLive(note, words.text) : sendLocal(note, words.text);
  } catch {
    return no("network", NETWORK);
  } finally {
    busy = false;
  }
}

function sendLocal({ to, fromName, wallet }: OwlNote, text: string): OwlResult {
  if (to !== null && !ADDRESS.test(to) && !/^demo-\d{2}$/.test(to)) return no("recipient", "The owl does not know that address.");
  const now = Date.now();
  const from = wallet?.publicKey ?? "me";
  const name = clean(fromName);
  const owl: Owl = {
    id: `local-${now.toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`, kind: to ? "wizard" : "street",
    from, fromName: name.ok ? name.text.slice(0, 40) : nameFor(from), to, text, time: Math.floor(now / 1000), demo: true,
  };
  save(KEY, [owl, ...localOwls()].slice(0, MOST));
  show([owl]);
  return { ok: true, mode: "demo", owl, signature: null };
}

async function sendLive({ to, wallet }: OwlNote, text: string): Promise<OwlResult> {
  const from = wallet?.publicKey;
  if (!wallet || !from) return no("no-wallet", "Connect a wallet to send a public owl.");
  const { buildOwl, walletKey } = await import("../burn");
  if (to !== null && !walletKey(to)) return no("recipient", "Public owls need a real wallet address, or the whole street.");
  const ready = await get<Prepared>(`/api/prepare?wallet=${from}`);
  if (!ready.ok) return no("network", ready.message);
  const tx = buildOwl({ from, to, text, blockhash: ready.data.blockhash });
  let signature: string;
  try {
    signature = await wallet.sendTransaction(tx);
  } catch (e) {
    const why = whyRefused(e);
    if (why === "rejected") return no("rejected", "The owl has gone back to its perch. Nothing was sent.");
    if (why === "no-fee") return no("no-fee", "This wallet needs a little SOL for the network fee.");
    return no("timeout", "Your wallet did not say whether that was sent. Check its activity before trying again.");
  }
  const done = await settle(signature);
  if (!done) return no("timeout", "Your owl is still in the air. Give it a few minutes before sending another.", signature);
  if (done.status === "failed") return no("failed", "The wind turned your owl back. Nothing was posted.", signature);
  const owl: Owl = { id: signature, kind: to ? "wizard" : "street", from, fromName: nameFor(from), to, text, time: Math.floor(Date.now() / 1000), demo: false };
  show([owl]);
  return { ok: true, mode: "live", owl, signature };
}
