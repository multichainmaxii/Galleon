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
  it("gives a laptop on the plainer street finer steps, the fog for longer, and never more than it is allowed", () => {
    const l = ladder(1, 1.2, true); expect(l[0]).toEqual({ plan: 1, ratio: 1.2 }); expect(l.filter((r) => r.plan === 1).length).toBe(4);
    for (let i = 1; i < l.length; i++) { expect(l[i].ratio).toBeLessThanOrEqual(l[i - 1].ratio); expect(l[i].plan).toBeLessThanOrEqual(l[i - 1].plan); }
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
  /** One frame in `n` misses its turn, which averages out as nearly 60 and still stutters. */
  const every = (n: number, when: () => boolean = () => true) => { let k = 0; return () => (++k % n === 0 && when() ? 33.3 : 16.7); };
  it("does not settle for a few missed frames in every hundred", () => { const p = makePace(5, 0); expect(run(p, every(16, () => p.rung() === 0), 6)).toEqual([1]); });
  it("lets one odd frame in two hundred go", () => { expect(run(makePace(5, 0), every(200), 60)).toEqual([]); });
  it("gives the picture back when stepping down cures nothing", () => { const p = makePace(5, 0); run(p, every(16), 600); expect(p.rung()).toBe(0); expect(run(p, every(16), 200).length).toBeLessThanOrEqual(2); });
  it("never climbs past what the benchmark allowed", () => { const p = makePace(5, 2, 2); expect(run(p, 16.7, 300)).toEqual([]); expect(p.rung()).toBe(2); });
  it("is back at the top once a 30 frame cap is lifted", () => { const p = makePace(5, 0); run(p, 33.3, 20); expect(run(p, 16.7, 60)).toEqual([]); expect(p.rung()).toBe(0); });
  it("recovers fully from passing bursts of other work, however many", () => { const p = makePace(6, 1, 1); run(p, 16.7, 40); for (let i = 0; i < 4; i++) { run(p, 40, 5); expect(p.rung()).toBeGreaterThan(2); run(p, 16.7, 90); expect(p.rung()).toBe(1); } });
  it("finds the right rung on a slow machine and soon stops testing it", () => {
    const p = makePace(6, 2, 1), ms = () => [30, 26, 24, 22, 16.7, 16.7][p.rung()]; run(p, ms, 10); expect(p.rung()).toBe(4); run(p, ms, 200); expect(run(p, ms, 600)).toEqual([]); expect(p.rung()).toBe(4);
  });
});
