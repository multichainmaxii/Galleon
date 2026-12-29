"use client";

import { useEffect, useRef, useState } from "react";
import { groan, rumble, screech, thud, tick } from "@/lib/sound";
import { clearStage, onArrival } from "@/lib/stage";

const UNLOCK = 380; // the door, before the cart moves off, in milliseconds
const LONGEST = 14_000; // if the page never answers, open up anyway

export const rideFilm = () => (window.matchMedia("(orientation: portrait)").matches ? "/art/ride-tall.mp4" : "/art/ride-wide.mp4");

/**
 * The ride that covers the screen between asking and answering: the vault door
 * unlocks, the cart drops down the tunnel and bursts into the hall of gold, and
 * the page appears through it. About two seconds, and a tap anywhere skips it.
 */
export default function RideOverlay({ id, settled, onDone }: { id: string; settled: boolean; onDone: () => void }) {
  const cover = useRef<HTMLDivElement>(null);
  const film = useRef<HTMLVideoElement>(null);
  const [rolling, setRolling] = useState(false);
  const pullUp = useRef<() => void>(() => {});

  useEffect(() => {
    const el = cover.current!;
    const video = film.current!;
    const timers: number[] = [];
    const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms));
    let arrived = false;
    let filmOver = false;
    let finished = false;
    let halt = () => {};

    const finish = (skipped: boolean) => {
      if (finished) return;
      finished = true;
      halt();
      if (!skipped) groan();
      el.classList.add(skipped ? "skipped" : "opening");
      // The page behind may begin its own performance as it comes into view.
      clearStage();
      later(onDone, skipped ? 200 : 520);
    };
    const maybe = () => {
      if (arrived && filmOver) finish(false);
    };
    const over = () => {
      if (filmOver) return;
      filmOver = true;
      halt();
      maybe();
    };

    const roll = () => {
      if (finished || filmOver) return;
      setRolling(true);
      halt = rumble();
      video.play().catch(over);
    };
    video.src = rideFilm();
    video.addEventListener("ended", () => {
      screech();
      over();
    });
    video.addEventListener("error", over);
    // The bolts draw back, then the cart moves off as soon as the film can play.
    tick();
    later(() => tick(), 110);
    later(() => thud(0.6), 230);
    later(() => {
      if (video.readyState >= 3) roll();
      else video.addEventListener("canplay", roll, { once: true });
    }, UNLOCK);
    // No film after a fair wait (a slow line, a browser that will not play it): carry on without.
    later(() => {
      if (video.currentTime === 0) over();
    }, 2600);

    pullUp.current = () => {
      arrived = true;
      maybe();
    };
    const stopListening = onArrival((who) => {
      if (who === id) pullUp.current();
    });
    later(() => finish(false), LONGEST);

    const skip = () => finish(true);
    later(() => el.addEventListener("pointerdown", skip), 250);
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape" || event.key === "Enter" || event.key === " ") skip();
    };
    window.addEventListener("keydown", key);

    const scroll = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      stopListening();
      timers.forEach((timer) => window.clearTimeout(timer));
      el.removeEventListener("pointerdown", skip);
      window.removeEventListener("keydown", key);
      halt();
      document.documentElement.style.overflow = scroll;
    };
  }, [id, onDone]);

  // Asking for the page already on screen draws nothing new, so nothing announces itself: check for it.
  useEffect(() => {
    if (!settled) return;
    const check = window.setTimeout(() => {
      if (document.querySelector(`[data-arrived="${CSS.escape(id)}"]`)) pullUp.current();
    }, 500);
    return () => window.clearTimeout(check);
  }, [settled, id]);

  return (
    <div className={`ride${rolling ? " rolling" : ""}`} ref={cover} role="status" aria-label="Riding down to the vaults. Tap to skip.">
      <div className="ride-door" aria-hidden="true">
        {/* eslint-disable @next/next/no-img-element */}
        <img className="door-frame" src="/art/door-frame.webp" alt="" />
        <i className="door-glow" />
        <img className="door-disc" src="/art/door-disc.webp" alt="" />
        <img className="door-hub" src="/art/door-hub.webp" alt="" />
        {/* eslint-enable @next/next/no-img-element */}
      </div>
      <video ref={film} muted playsInline preload="auto" aria-hidden="true" tabIndex={-1} />
      <p className="ride-plate" aria-hidden="true">
        Down to the vaults
      </p>
      <p className="ride-skip" aria-hidden="true">
        Tap to skip
      </p>
    </div>
  );
}
