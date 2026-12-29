"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useTransition } from "react";
import { clearStage, onHail, reducedMotion, stage } from "@/lib/stage";

const RideOverlay = dynamic(() => import("./RideOverlay"), { ssr: false });

/**
 * Waits in the banking hall for anyone who asks to be taken down. The ride
 * itself is only fetched the first time someone does.
 */
export function Ride() {
  const router = useRouter();
  const [fare, setFare] = useState<{ id: string; n: number } | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(
    () =>
      onHail(({ href, id }, take) => {
        // Visitors who have asked for less motion walk down instead.
        if (reducedMotion() || stage.riding) return;
        take();
        stage.riding = true;
        setFare({ id, n: Date.now() });
        startTransition(() => router.push(href));
      }),
    [router],
  );

  const done = useCallback(() => {
    setFare(null);
    clearStage();
  }, []);

  if (!fare) return null;
  return <RideOverlay key={fare.n} id={fare.id} settled={!pending} onDone={done} />;
}

/** Fetch the ride ahead of time, once a visitor shows signs of wanting one. */
let warmed = false;
export function warmRide() {
  if (warmed || reducedMotion()) return;
  warmed = true;
  void import("./RideOverlay").then(({ rideFilm }) => {
    // Into the browser's cache, so the film is there the moment the door unlocks.
    const film = document.createElement("video");
    film.muted = true;
    film.preload = "auto";
    film.src = rideFilm();
    film.load();
    for (const part of ["door-frame", "door-disc", "door-hub"]) new Image().src = `/art/${part}.webp`;
  });
}
