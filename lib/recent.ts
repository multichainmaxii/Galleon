/**
 * The last few things the bank looked at, for the headline banner. Kept in memory only: each server
 * instance has its own short list and forgets it when it restarts. Nothing here is ever invented.
 */
export type Headline = { kind: "vault" | "assay"; href: string; text: string; at: number };

const LIMIT = 14;
// Pages and the API route are bundled apart, so the list hangs off the process, not the module.
const store = globalThis as unknown as { __galleonRecent?: Headline[] };
const recent: Headline[] = (store.__galleonRecent ??= []);
const plain = (text: string) => text.replace(/[^A-Za-z0-9 .$-]/g, "").trim().slice(0, 14);

function note(headline: Headline) {
  const at = recent.findIndex((h) => h.href === headline.href);
  if (at >= 0) recent.splice(at, 1);
  recent.unshift(headline);
  recent.length = Math.min(recent.length, LIMIT);
}

export function noteVault(address: string, standing: string, galleons: number) {
  note({ kind: "vault", href: `/vault/${address}`, text: `Vault ${address.slice(0, 4)}…${address.slice(-4)} weighed: ${galleons.toLocaleString("en-GB")} Galleons, ${standing}`, at: Date.now() });
}

export function noteAssay(mint: string, symbol: string, name: string, stamp: string, score: number) {
  const called = plain(symbol && symbol !== "—" ? `$${symbol}` : name);
  // Names come from the chain and anyone may write them, so anything unprintable or unwelcome is left out.
  if (!called || /bonk/i.test(called)) return;
  note({ kind: "assay", href: `/assay/${mint}`, text: `${called} brewed: ${stamp}, ${score} marks against`, at: Date.now() });
}

export const headlines = () => recent.slice();
