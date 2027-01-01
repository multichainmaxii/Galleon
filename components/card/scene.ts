import { EMBER, GILT, Ink, d, dot, patch, wire } from "./ink";

/** The bank's mark: a struck gold coin with a flame in it. Fits a 200 circle centred at (0, 10). */
export function coin(k: Ink): string {
  const reeds = Array.from({ length: 60 }, (_, i) => { const a = (i / 60) * Math.PI * 2; return d`M${Math.cos(a) * 88} ${10 + Math.sin(a) * 88}L${Math.cos(a) * 93} ${10 + Math.sin(a) * 93}`; }).join("");
  const beads = Array.from({ length: 36 }, (_, i) => { const a = (i / 36) * Math.PI * 2; return dot(Math.cos(a) * 78, 10 + Math.sin(a) * 78, 3, "#4a3114") + dot(Math.cos(a) * 78 + 0.800, 10 + Math.sin(a) * 78 - 0.800, 2, "#f0cf8c"); }).join("");
  const flame = "M4 -62C12 -38 42 -26 42 12C42 42 24 60 0 60C-24 60 -42 42 -42 14C-42 -6 -30 -16 -27 -34C-18 -30 -12 -22 -11 -12C2 -26 6 -44 4 -62Z";
  return dot(0, 10, 94, "#1a1008") + wire(reeds, "#c79a52", 3) + d`<circle cy="10" r="87" fill="${k.metal(GILT)}"/><circle cy="10" r="70" fill="${k.vol("#3a2a18")}" stroke="#2a1b0c" stroke-width="4"/>` + beads + k.glow(0, 12, 66, EMBER, 0.55)
    + `<path d="${flame}" fill="${k.lin([[0, "#eaffde"], [0.4, "#4fe898"], [1, "#0f5f38"]])}" stroke="#0b0f0a" stroke-width="5" stroke-linejoin="round"/>` + patch("M2 -10C12 6 22 14 20 32C18 46 -14 48 -18 32C-20 18 -4 10 2 -10Z", "#f2ffe4", 0.92) + wire("M4 -56C10 -34 36 -22 37 12", "#c9ffd9", 2.400, 0.7);
}
