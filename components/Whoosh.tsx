"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { clearStage, onArrival, onHail, reducedMotion, stage } from "@/lib/stage";
import { whoosh } from "@/lib/sound";
import { onStage, Stage, tell } from "./Stage";

const SHORTEST = 1300;
const LONGEST = 12_000;

/** The trip between pages: a rush through green flame that covers the wait while the next page is worked out. */
export function Whoosh() {
  const router = useRouter();
  const [riding, setRiding] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const state = useRef({ id: "", since: 0, arrived: false, timers: [] as number[] });

  useEffect(() => {
    const s = state.current;
    const end = () => {
      for (const timer of s.timers) window.clearTimeout(timer);
      s.timers = [];
      setLeaving(true);
      s.timers.push(window.setTimeout(() => {
        setRiding(false);
        setLeaving(false);
        clearStage();
      }, 320));
    };
    const land = () => {
      if (!stage.riding || !s.arrived) return;
      const wait = Math.max(0, SHORTEST - (performance.now() - s.since));
      s.timers.push(window.setTimeout(() => tell("whoosh", "arrive"), wait));
      // If the scene never loaded there is nobody to say "done".
      s.timers.push(window.setTimeout(end, wait + 900));
    };
    const offHail = onHail((fare, take) => {
      if (reducedMotion() || stage.riding) return;
      take();
      stage.riding = true;
      Object.assign(s, { id: fare.id, since: performance.now(), arrived: false });
      setLeaving(false);
      setRiding(true);
      whoosh();
      router.push(fare.href);
      s.timers.push(window.setTimeout(end, LONGEST));
    });
    const offArrival = onArrival((id) => {
      if (id !== s.id) return;
      s.arrived = true;
      land();
    });
    const offStage = onStage("whoosh", (name) => {
      if (name === "done" || name === "dead") end();
    });
    const skip = (event: KeyboardEvent) => {
      if (stage.riding && (event.key === "Escape" || event.key === "Enter")) end();
    };
    window.addEventListener("keydown", skip);
    (window as unknown as { __endWhoosh?: () => void }).__endWhoosh = end;
    return () => {
      offHail();
      offArrival();
      offStage();
      window.removeEventListener("keydown", skip);
    };
  }, [router]);

  if (!riding) return null;
  return (
    <div className={leaving ? "whoosh leaving" : "whoosh"} onClick={() => (window as unknown as { __endWhoosh?: () => void }).__endWhoosh?.()} role="status">
      <Stage id="whoosh" scene="whoosh" priority={9} eager className="whoosh-stage" />
      <p className="whoosh-words">
        <b>Whoosh!</b>
        <span>Riding the green flames&hellip; tap to skip</span>
      </p>
    </div>
  );
}
