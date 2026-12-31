import { describe, expect, it } from "vitest";
import { audition, CAP, ladder, makePace } from "./pace";

const run = (p: ReturnType<typeof makePace>, ms: number | (() => number), seconds: number) => { const out: number[] = []; let t = 0; while (t < seconds * 1000) { const d = typeof ms === "number" ? ms : ms(); t += d; const n = p.frame(d); if (n !== null) out.push(n); } return out; };

describe("quality ladder", () => {
  it("never draws sharper than the caps or the screen", () => {
    expect(CAP).toEqual([1, 1.5, 2]);
    for (const q of [0, 1, 2] as const) for (const dpr of [1, 1.5, 2, 3]) for (const r of ladder(q, dpr)) { expect(r.ratio).toBeLessThanOrEqual(CAP[q]); expect(r.ratio).toBeLessThanOrEqual(dpr); }
  });
  it("only gets cheaper on the way down, and the last rungs drop focus and volumetrics", () => {
    for (const q of [0, 1, 2] as const) { const l = ladder(q, 3); for (let i = 1; i < l.length; i++) { expect(l[i].plan).toBeLessThanOrEqual(l[i - 1].plan); expect(l[i].ratio).toBeLessThanOrEqual(l[i - 1].ratio); } expect(l[l.length - 1].plan).toBe(0); }
    expect(ladder(1, 3).every((r) => r.plan < 2)).toBe(true);
  });
  it("opens on the finest rung that fits the budget", () => {
    expect(audition(4, (i) => [30, 14, 9, 4][i], 11)).toBe(2);
    expect(audition(3, () => 99, 11)).toBe(2);
    expect(audition(3, () => 1, 11)).toBe(0);
  });
});
describe("live pace", () => {
  it("holds still at 60 frames, and at 120", () => { expect(run(makePace(5, 0), 16.7, 60)).toEqual([]); expect(run(makePace(5, 0), 8.3, 60)).toEqual([]); });
  it("steps down within two seconds when frames slow", () => { const p = makePace(5, 0); expect(run(p, 27, 2)[0]).toBe(1); });
  it("goes no lower than the last rung", () => { const p = makePace(3, 0); run(p, 60, 30); expect(p.rung()).toBe(2); });
  it("forgives a single hitch and a tab coming back", () => { const p = makePace(5, 0); run(p, 16.7, 3); p.frame(180); p.frame(4000); expect(run(p, 16.7, 5)).toEqual([]); });
  it("climbs back when things are easy, but stops trying a rung that keeps failing", () => {
    const p = makePace(3, 0); let moves = 0; for (let i = 0; i < 40; i++) moves += run(p, () => (p.rung() === 0 ? 28 : 16.7), 15).length;
    expect(p.rung()).toBe(1); expect(moves).toBeLessThanOrEqual(6);
  });
  it("gives the picture back when the browser is simply capped at 30", () => { const p = makePace(5, 0); run(p, 33.3, 20); expect(p.rung()).toBe(0); });
});
