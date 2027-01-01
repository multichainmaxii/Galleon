"use client";
/** What a resident says when tapped: a slab of dark glass above their head. */
import { useLayoutEffect, useRef } from "react";
import { bubble } from "@/lib/speech";
import { useStore } from "@/lib/store";

export function Speech() {
  const says = useStore((s) => s.says), ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { bubble.el = says ? ref.current : null; if (says) bubble.move(bubble.x, bubble.y); return () => { bubble.el = null; }; }, [says]);
  return (
    <div role="status" aria-live="polite">
      {says && <div ref={ref} key={says.n} className="speech"><strong>{says.who}</strong><p>{says.line}</p></div>}
    </div>
  );
}
