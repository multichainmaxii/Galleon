"use client";
/** Quiet polling for the numbers and the crowd. Stops while the tab is hidden. */
import { useEffect } from "react";
import { get } from "@/lib/client/wire";
import { getState, setState } from "@/lib/store";
import type { Owl, Stats, Stock, StreetFeed } from "@/lib/types";
import { TOKEN } from "@/lib/site";
import { short } from "./format";
import { getUi, setUi, type Burn } from "./ui";

export async function refreshStats() {
  const got = await get<Stats>("/api/stats");
  setUi({ statsLost: !got.ok || got.data.burned === null });
  if (!got.ok) return;
  const had = getState().stats?.burned ?? null, now = got.data.burned;
  // Burned gold never comes back, so a cached answer cannot wind the counter down.
  setState({ stats: { ...got.data, burned: now === null ? had : Math.max(had ?? 0, now) } });
}
export async function refreshStock() {
  const got = await get<Stock>("/api/stock");
  if (got.ok) setState({ stock: got.data });
}
export function mergeOwls(more: Owl[]) {
  const all = new Map([...getState().owls, ...more].map((o) => [o.id, o]));
  setState({ owls: [...all.values()].sort((a, b) => b.time - a.time).slice(0, 80) });
}
async function refreshStreet() {
  const got = await get<StreetFeed>("/api/street");
  if (!got.ok) return;
  const mine = getState().me?.wallet;
  setState({ crowd: got.data.wizards.filter((w) => w.wallet !== mine) });
  mergeOwls(got.data.owls);
  // The chain's list takes over from our own note of a burn once it has one for the same piece.
  const seen = got.data.purchases.map((p): Burn => ({ id: p.signature, who: p.wallet === mine ? "You" : short(p.wallet), itemId: p.itemId, amount: Number(BigInt(p.burned) / 10n ** BigInt(TOKEN.decimals)), time: p.time, demo: false }));
  const kept = getUi().burns.filter((b) => b.id.startsWith("mine-") && !seen.some((s) => s.who === "You" && s.itemId === b.itemId));
  setUi({ burns: [...kept, ...seen].slice(0, 40) });
}

const JOBS: [run: () => Promise<void>, every: number][] = [[refreshStats, 30_000], [refreshStock, 45_000], [refreshStreet, 60_000]];
export function useStreetData() {
  useEffect(() => {
    const due = JOBS.map(() => 0);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      if (document.hidden) return;
      const now = Date.now();
      JOBS.forEach(([run, every], i) => { if (now >= due[i]) { due[i] = now + every; void run(); } });
      timer = setTimeout(tick, 5_000);
    };
    const wake = () => { clearTimeout(timer); tick(); };
    tick();
    document.addEventListener("visibilitychange", wake);
    return () => { clearTimeout(timer); document.removeEventListener("visibilitychange", wake); };
  }, []);
}
