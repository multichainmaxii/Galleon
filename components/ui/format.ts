import { TOKEN } from "@/lib/site";

const whole = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });
export const coins = (n: number) => whole.format(Math.floor(n));
export const TICKER = `$${TOKEN.symbol}`;

/** Tiny prices keep three meaningful figures: $0.0000412. */
export function usd(n: number | null): string {
  if (n === null) return "Not known";
  if (n >= 1000) return `$${new Intl.NumberFormat("en-GB", { notation: "compact", maximumFractionDigits: 2 }).format(n)}`;
  if (n >= 1) return `$${n.toFixed(2)}`;
  if (n <= 0) return "$0";
  return `$${n.toFixed(Math.min(14, 2 - Math.floor(Math.log10(n))))}`;
}
export const percent = (n: number | null) => (n === null ? "Not known" : `${n > 0 ? "+" : n < 0 ? "\u2212" : ""}${Math.abs(n).toFixed(1)}%`);
export const short = (address: string) => (address.length > 12 ? `${address.slice(0, 4)}\u2026${address.slice(-4)}` : address);

/** `now` and `time` are unix seconds. */
export function ago(time: number, now: number): string {
  const s = Math.max(0, now - time);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* older browsers */ }
  const box = document.createElement("textarea");
  box.value = text;
  box.style.cssText = "position:fixed;top:0;opacity:0";
  // Inside an open dialog nothing outside it can take focus.
  (document.querySelector("dialog[open]") ?? document.body).append(box);
  box.select();
  let ok = false;
  try { ok = document.execCommand("copy"); } catch { /* no clipboard at all */ }
  box.remove();
  return ok;
}
