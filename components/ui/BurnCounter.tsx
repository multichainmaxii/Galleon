"use client";
/** Total burned for good, read from the chain. Pretend burns sit on their own labelled line. */
import { useEffect, useRef, useState } from "react";
import { LIVE } from "@/lib/site";
import { useStore } from "@/lib/store";
import { coins } from "./format";
import { FlameIcon } from "./Icons";
import { useUi } from "./ui";

/** Rolls from the last number to the next one. */
export function useTicker(target: number): number {
  const [shown, setShown] = useState(target), at = useRef(target);
  useEffect(() => {
    const from = at.current, gap = target - from;
    if (!gap) return;
    const quick = from === 0 || matchMedia("(prefers-reduced-motion: reduce)").matches, start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const u = quick ? 1 : Math.min(1, (now - start) / 1100);
      at.current = Math.round(from + gap * (1 - (1 - u) ** 3));
      setShown(at.current);
      if (u < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return shown;
}

export function BurnCounter() {
  const burned = useStore((s) => s.stats?.burned ?? null), demo = useStore((s) => s.demoBurned), pop = useUi((u) => u.pop), lost = useUi((u) => u.statsLost);
  const real = useTicker(burned ?? 0), pretend = useTicker(demo);
  const total = burned === null ? (lost ? "Not known yet" : "Counting\u2026") : coins(real);
  return (
    <div className="burn-counter" title="$GALLEON burned" key={pop?.id ?? 0} data-pop={pop !== null}>
      <FlameIcon className="burn-flame" />
      <p>
        <span className="sr">$GALLEON: </span><strong>{total}</strong>
        <span>{!LIVE && demo > 0 ? <em>+{coins(pretend)} pretend</em> : <>burned for good</>}</span>
      </p>
    </div>
  );
}
