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
export function warmRide() {
  void import("./RideOverlay");
}
