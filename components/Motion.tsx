"use client";

import { useEffect } from "react";

/**
 * Page-wide motion: fades sections in as they scroll into view and lets each
 * card's gold highlight follow the pointer. Mounted once in the layout.
 */
export function Motion() {
  useEffect(() => {
    const seen = new WeakSet<Element>();
    const reveal = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("in");
          reveal.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    const scan = () => {
      for (const element of document.querySelectorAll("[data-reveal]:not(.in)")) {
        if (seen.has(element)) continue;
        seen.add(element);
        reveal.observe(element);
      }
    };
    scan();
    // Pages stream in and change underfoot; pick up whatever arrives.
    const mutations = new MutationObserver(scan);
    mutations.observe(document.body, { childList: true, subtree: true });

    const onMove = (event: PointerEvent) => {
      const card = (event.target as Element | null)?.closest?.(".card") as HTMLElement | null;
      if (!card) return;
      const box = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${event.clientX - box.left}px`);
      card.style.setProperty("--my", `${event.clientY - box.top}px`);
    };
    document.addEventListener("pointermove", onMove, { passive: true });

    return () => {
      reveal.disconnect();
      mutations.disconnect();
      document.removeEventListener("pointermove", onMove);
    };
  }, []);
  return null;
}
