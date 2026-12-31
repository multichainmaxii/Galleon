/**
 * Keeps the street at full speed. A ladder of pictures runs from the finest to the plainest; the
 * opening benchmark picks a rung, and from then on real frame times decide. No three.js here.
 */
import type { Quality } from "./contracts";

export type Rung = { /** Which chain of lens effects, see three/film.ts. */ plan: Quality; /** Pixels drawn per page pixel. */ ratio: number };
/** The sharpest any screen is drawn: 1.5 on phones, 2 on laptops. */
export const CAP = [1, 1.5, 2] as const;
const LADDER: Record<Quality, Rung[]> = {
  2: [{ plan: 2, ratio: 2 }, { plan: 2, ratio: 1.5 }, { plan: 1, ratio: 1.5 }, { plan: 1, ratio: 1.25 }, { plan: 0, ratio: 1.25 }, { plan: 0, ratio: 1 }],
  1: [{ plan: 1, ratio: 1.5 }, { plan: 1, ratio: 1.25 }, { plan: 0, ratio: 1.25 }, { plan: 0, ratio: 1 }, { plan: 0, ratio: 0.8 }],
  0: [{ plan: 0, ratio: 1 }, { plan: 0, ratio: 0.8 }, { plan: 0, ratio: 0.65 }],
};
/** Rungs worth having on this screen: nothing is drawn sharper than the screen itself. */
export function ladder(q: Quality, screen: number): Rung[] {
  const out: Rung[] = [];
  for (const r of LADDER[q]) { const ratio = Math.min(r.ratio, Math.max(0.5, screen)), was = out[out.length - 1]; if (!was || was.plan !== r.plan || was.ratio !== ratio) out.push({ plan: r.plan, ratio }); }
  return out;
}
/** The finest rung that draws inside the budget, trying from the top; the last one if none does. */
export function audition(count: number, cost: (rung: number) => number, budget: number): number {
  for (let i = 0; i < count - 1; i++) if (cost(i) <= budget) return i;
  return count - 1;
}

const WINDOW = 700, SLOW = 20.5, PATIENCE = [5e3, 40e3];
export type Pace = { rung(): number; fps(): number; /** Feed every frame's length in milliseconds. Returns the new rung when it is time to change. */ frame(ms: number): number | null };
export function makePace(count: number, start: number): Pace {
  let at = start, mean = 16.7, sum = 0, frames = 0, slow = 0, easy = 0, skip = 400, held = false;
  /** How the first step down of a run began, to tell a slow machine from a browser that caps itself at 30. */
  let from: { rung: number; ms: number } | null = null;
  const failed = new Array<number>(count).fill(0);
  const move = (to: number) => { at = to; skip = 350; easy = 0; sum = frames = slow = 0; return at; };
  return {
    rung: () => at, fps: () => 1000 / mean,
    frame(ms) {
      // a long gap is a tab coming back or a page loading, not the street
      if (ms > 250 || ms <= 0) { sum = frames = slow = 0; skip = 350; return null; }
      mean += (ms - mean) * 0.06;
      if (skip > 0) { skip -= ms; return null; }
      sum += ms; frames++; if (ms > SLOW) slow++;
      if (sum < WINDOW) return null;
      const typical = sum / frames, share = slow / frames; easy = share < 0.03 && typical < 17.6 ? easy + sum : 0; sum = frames = slow = 0;
      if (held) { if (from && typical > from.ms * 1.3) held = false; else if (typical < 25) held = false; else return null; }
      if (share > 0.25) {
        from ??= { rung: at, ms: typical };
        // Two rungs given up and still exactly 30 frames: the browser is saving power, so give them back.
        if (at >= from.rung + 2 && Math.abs(typical - 33.3) < 0.9 && Math.abs(from.ms - 33.3) < 0.9) { held = true; return move(from.rung); }
        if (at < count - 1) { failed[at]++; return move(at + 1); }
        return null;
      }
      if (share < 0.05) from = null;
      if (at > 0 && failed[at - 1] < 3 && easy > PATIENCE[Math.min(1, failed[at - 1] ? 1 : 0)]) return move(at - 1);
      return null;
    },
  };
}
