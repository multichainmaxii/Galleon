"use client";

import { useEffect, useRef } from "react";
import { createRide } from "./ride-engine";
import { groan, rumble, screech, thud, tick } from "@/lib/sound";
import { clearStage, onArrival } from "@/lib/stage";

const SHORTEST = 1900; // long enough to enjoy, in milliseconds
const LONGEST = 14_000; // if the page never answers, stop the cart anyway

/** The cart ride that covers the screen between asking and answering. */
export default function RideOverlay({ id, settled, onDone }: { id: string; settled: boolean; onDone: () => void }) {
  const cover = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const depth = useRef<HTMLSpanElement>(null);
  const pullUp = useRef<() => void>(() => {});

  useEffect(() => {
    const ride = createRide(canvas.current!, cover.current!, (fathoms) => {
      if (depth.current) depth.current.textContent = fathoms.toLocaleString("en-GB");
    });
    const halt = rumble();
    const began = performance.now();
    let called = false;
    let wait = 0;

    pullUp.current = () => {
      if (called) return;
      called = true;
      wait = window.setTimeout(
        () => {
          const path = window.location.pathname;
          const where = path.startsWith("/assay") ? "The Assay Office" : path.startsWith("/vault") ? "The Counting House" : "The Goblin Bank";
          ride
            .arrive(where, {
              onBrake: () => {
                halt();
                screech();
              },
              onStop: () => thud(0.7),
              onBolt: () => tick(),
              onOpen: () => {
                groan();
                cover.current?.classList.add("opening");
                // The page behind may begin its own performance as the door swings.
                clearStage();
              },
            })
            .then(onDone);
        },
        Math.max(0, SHORTEST - (performance.now() - began)),
      );
    };

    const stopListening = onArrival((arrived) => {
      if (arrived === id) pullUp.current();
    });
    const giveUp = window.setTimeout(() => pullUp.current(), LONGEST);
    const scroll = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";

    return () => {
      stopListening();
      window.clearTimeout(giveUp);
      window.clearTimeout(wait);
      halt();
      ride.destroy();
      document.documentElement.style.overflow = scroll;
    };
  }, [id, onDone]);

  // Asking for the page already on screen draws nothing new, so nothing announces itself: check for it.
  useEffect(() => {
    if (!settled) return;
    const check = window.setTimeout(() => {
      if (document.querySelector(`[data-arrived="${CSS.escape(id)}"]`)) pullUp.current();
    }, 700);
    return () => window.clearTimeout(check);
  }, [settled, id]);

  return (
    <div className="ride" ref={cover} role="status" aria-label="Riding down to the vaults">
      <canvas ref={canvas} />
      <p className="ride-plate" aria-hidden="true">
        <span>Down to the vaults</span>
        <b>
          <span ref={depth}>0</span> fathoms
        </b>
      </p>
    </div>
  );
}
