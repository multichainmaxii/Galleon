"use client";

import { useEffect, useMemo, useState } from "react";
import { whenClear } from "@/lib/stage";
import { onStage, Stage, tell } from "./Stage";

type Phase = "ready" | "armed" | "brewing" | "stamped";

/**
 * The Assay Office show. The token goes in the cauldron, each of the eight tests lights its card as its
 * bottle answers, and the verdict is held back until the stamp lands.
 */
export function Brewing({ marks, verdict, stamp, score, children }: { marks: string[]; verdict: string; stamp: string; score: number; children?: React.ReactNode }) {
  const [phase, setPhase] = useState<Phase>("ready");
  const [count, setCount] = useState(score);
  const props = useMemo(() => ({ marks, verdict, score }), [marks, verdict, score]);

  useEffect(() => {
    let safety = 0;
    const list = document.querySelector(".checks");
    const cards = () => Array.from(document.querySelectorAll<HTMLElement>("[data-test]"));
    const arm = () => {
      list?.setAttribute("data-armed", "");
      for (const card of cards()) card.classList.remove("lit");
      setPhase("armed");
      setCount(0);
    };
    const done = () => {
      list?.removeAttribute("data-armed");
      for (const card of cards()) card.classList.add("lit");
      setCount(score);
      setPhase("stamped");
    };
    arm();
    const offStage = onStage("potions", (name, detail) => {
      if (name === "dead") return done();
      if (name === "test") {
        setPhase("brewing");
        document.querySelector(`[data-test="${detail}"]`)?.classList.add("lit");
        setCount(Math.round((score * (Number(detail) + 1)) / 8));
      }
      if (name === "stamped") done();
    });
    const offClear = whenClear(() => {
      tell("potions", "start");
      safety = window.setTimeout(done, 11_000);
    });
    (window as unknown as { __brewAgain?: () => void }).__brewAgain = () => {
      arm();
      tell("potions", "again");
    };
    return () => {
      offStage();
      offClear();
      window.clearTimeout(safety);
      list?.removeAttribute("data-armed");
    };
  }, [score]);

  return (
    <section className={`show brewing ${verdict}`} data-phase={phase} aria-label="Verdict">
      <Stage id="potions" scene="potions" props={props} className="show-stage" label="A potions lab: a bubbling cauldron, eight bottles on a shelf and a big rubber stamp" />
      <div className="show-panel">
        <p className="kicker">The Assay Office finds</p>
        <div className="verdict-reveal" aria-live="polite">
          <p className="verdict-word">{stamp}</p>
        </div>
        <p className="score">
          <b>{count}</b> marks against, of 100
        </p>
        <div className="verdict-reveal">{children}</div>
        <button type="button" className="button ghost small again" onClick={() => (window as unknown as { __brewAgain?: () => void }).__brewAgain?.()} disabled={phase !== "stamped"}>
          Brew it again
        </button>
      </div>
    </section>
  );
}
