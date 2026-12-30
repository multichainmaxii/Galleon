"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { whenClear } from "@/lib/stage";
import { StandingBadge } from "./Badges";
import { onStage, Stage, tell } from "./Stage";

type Phase = "ready" | "armed" | "pouring" | "sorted";

/**
 * The Counting House show. The page arrives complete; once the script runs, the figures are held back,
 * counted up while the purse pours, and the standing is shouted when the Hat has made up its mind.
 */
export function Counting({ galleons, sickles, knuts, words, standing, index, note, children }: { galleons: number; sickles: number; knuts: number; words: string; standing: string; index: number; note: string; children?: React.ReactNode }) {
  const [phase, setPhase] = useState<Phase>("ready");
  const [shown, setShown] = useState(1);
  const frame = useRef(0);
  const coins = useMemo(() => ({ gold: galleons <= 0 ? 0 : Math.min(30, Math.max(1, Math.round(Math.log10(galleons + 1) * 5))), silver: sickles, bronze: knuts, standing: index }), [galleons, sickles, knuts, index]);

  useEffect(() => {
    let safety = 0;
    const done = () => {
      cancelAnimationFrame(frame.current);
      setShown(1);
      setPhase("sorted");
    };
    setPhase("armed");
    setShown(0);
    const offStage = onStage("counting", (name) => {
      if (name === "dead") return done();
      if (name === "pouring") {
        setPhase("pouring");
        // Timed from the first frame's own clock: a frame's timestamp can sit behind performance.now().
        let from = -1;
        const step = (now: number) => {
          if (from < 0) from = now;
          const k = Math.min(1, Math.max(0, (now - from) / 2600));
          setShown(1 - Math.pow(1 - k, 3));
          if (k < 1) frame.current = requestAnimationFrame(step);
        };
        cancelAnimationFrame(frame.current);
        frame.current = requestAnimationFrame(step);
      }
      if (name === "sorted") done();
    });
    const offClear = whenClear(() => {
      tell("counting", "start");
      // If the scene never answers, the page still finishes.
      safety = window.setTimeout(done, 11_000);
    });
    return () => {
      offStage();
      offClear();
      window.clearTimeout(safety);
      cancelAnimationFrame(frame.current);
    };
  }, []);

  const again = () => {
    setPhase("armed");
    setShown(0);
    tell("counting", "again");
  };
  const at = (value: number) => Math.round(value * shown).toLocaleString("en-GB");

  return (
    <section className="show counting" data-phase={phase} aria-label="Balance">
      <Stage id="counting" scene="counting" props={coins} className="show-stage" label="A purse pouring coins onto a big scale, watched by the Sorting Hat" />
      <div className="show-panel">
        <dl className={`gsk${galleons >= 10_000_000 ? " long" : ""}`} aria-label={words}>
          <div className="coin-tile gold major">
            <dt>Galleons</dt>
            <dd>{at(galleons)}</dd>
          </div>
          <div className="coin-tile silver">
            <dt>Sickles</dt>
            <dd>{at(sickles)}</dd>
          </div>
          <div className="coin-tile bronze">
            <dt>Knuts</dt>
            <dd>{at(knuts)}</dd>
          </div>
        </dl>
        {children}
        <div className="shout" aria-live="polite">
          <StandingBadge index={index} />
          <div>
            <p className="kicker">The Sorting Hat shouts</p>
            <p className="shout-word">{standing}!</p>
            <p className="shout-note">{note}</p>
          </div>
        </div>
        <button type="button" className="button ghost small again" onClick={again} disabled={phase !== "sorted"}>
          Pour it again
        </button>
      </div>
    </section>
  );
}
