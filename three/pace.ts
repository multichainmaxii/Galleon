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
/** A laptop on the phone's street has many more pixels to fill, so its steps are finer. The glowing fog costs little and is half the mood, so it goes last. Shares of the sharpest it is allowed. */
const ROOMY: Rung[] = [{ plan: 1, ratio: 1 }, { plan: 1, ratio: 0.84 }, { plan: 1, ratio: 0.75 }, { plan: 1, ratio: 0.66 }, { plan: 0, ratio: 0.66 }, { plan: 0, ratio: 0.58 }];
/** Rungs worth having on this screen: nothing is drawn sharper than the screen itself. */
export function ladder(q: Quality, screen: number, roomy = false): Rung[] {
  if (roomy) return ROOMY.map((r) => ({ plan: r.plan, ratio: r.ratio * screen }));
  const out: Rung[] = [];
  for (const r of LADDER[q]) { const ratio = Math.min(r.ratio, Math.max(0.5, screen)), was = out[out.length - 1]; if (!was || was.plan !== r.plan || was.ratio !== ratio) out.push({ plan: r.plan, ratio }); }
  return out;
}
/** The finest rung that draws inside the budget, trying from the top; the last one if none does. */
export function audition(count: number, cost: (rung: number) => number, budget: number): number {
  for (let i = 0; i < count - 1; i++) if (cost(i) <= budget) return i;
  return count - 1;
}

const WINDOW = 700, SLOW = 20.5, PATIENCE = [12e3, 90e3], LONG = 4000, HUSH = [60e3, 300e3, 1200e3];
export type Pace = { rung(): number; fps(): number; /** Feed every frame's length in milliseconds. Returns the new rung when it is time to change. */ frame(ms: number): number | null };
/** `top` is the finest rung it may ever climb to: the opening benchmark knows how much is in hand, a steady 60 does not say. */
export function makePace(count: number, start: number, top = 0): Pace {
  let at = start, mean = 16.7, sum = 0, frames = 0, slow = 0, easy = 0, skip = 400, held = false;
  /** How the first step down of a run began, to tell a slow machine from a browser that caps itself at 30. */
  let from: { rung: number; ms: number; charged: boolean } | null = null;
  // A few missed frames in every hundred never look slow on average, but they are what a stutter is.
  let long = 0, longFrames = 0, longSlow = 0, trial: { rung: number; share: number; charged: boolean } | null = null, hush = 0, vain = 0;
  // Only a rung that fails soon after being tried counts against itself; one that a passing burst of other work swept through does not.
  const FRESH = 30e3; let tried = 0;
  const blame = () => { const guilty = tried < FRESH; if (guilty) failed[at]++; return guilty; };
  const failed = new Array<number>(count).fill(0);
  const move = (to: number) => { tried = to < at ? 0 : FRESH; at = to; skip = 350; easy = 0; sum = frames = slow = long = longFrames = longSlow = 0; return at; };
  return {
    rung: () => at, fps: () => 1000 / mean,
    frame(ms) {
      // a long gap is a tab coming back or a page loading, not the street
      if (ms > 250 || ms <= 0) { sum = frames = slow = long = longFrames = longSlow = 0; skip = 350; return null; }
      mean += (ms - mean) * 0.06;
      if (skip > 0) { skip -= ms; return null; }
      sum += ms; frames++; if (ms > SLOW) slow++;
      if (sum < WINDOW) return null;
      const typical = sum / frames, share = slow / frames; easy = share < 0.03 && typical < 17.6 ? easy + sum : 0; long += sum; longFrames += frames; longSlow += slow; hush = Math.max(0, hush - sum); tried += sum; sum = frames = slow = 0;
      if (held) { long = longFrames = longSlow = 0; if (from && typical > from.ms * 1.3) held = false; else if (typical < 25) held = false; else return null; }
      if (share > 0.25) {
        const first = !from; from ??= { rung: at, ms: typical, charged: false };
        // Two rungs given up and still exactly 30 frames: the browser is saving power, so give them back.
        if (at >= from.rung + 2 && Math.abs(typical - 33.3) < 0.9 && Math.abs(from.ms - 33.3) < 0.9) { held = true; if (from.charged) failed[from.rung]--; return move(from.rung); }
        trial = null; if (at < count - 1) { const guilty = blame(); if (first) from.charged = guilty; return move(at + 1); }
        return null;
      }
      if (share < 0.05) from = null;
      if (long >= LONG) {
        const missed = longSlow / longFrames; long = longFrames = longSlow = 0;
        // A plainer picture that stutters just as much was not the cure: something else on the machine is, so give it back and stop asking for a while.
        if (trial && missed > 0.02 && missed > trial.share * 0.67) { const back = trial.rung; if (trial.charged) failed[back]--; trial = null; hush = HUSH[Math.min(vain++, HUSH.length - 1)]; return move(back); }
        trial = null;
        if (missed > 0.02 && hush <= 0 && at < count - 1) { trial = { rung: at, share: missed, charged: blame() }; return move(at + 1); }
      }
      if (at > top && failed[at - 1] < 2 && easy > PATIENCE[Math.min(1, failed[at - 1] ? 1 : 0)]) return move(at - 1);
      return null;
    },
  };
}
