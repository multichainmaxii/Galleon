"use client";

import { useEffect } from "react";
import { announceArrival } from "@/lib/stage";

/** Tells the cart that the page for this address has been drawn, so it can pull up at the door. */
export function Arrived({ id }: { id: string }) {
  useEffect(() => {
    announceArrival(id);
  }, [id]);
  return <i hidden data-arrived={id} />;
}
