"use client";

import { useEffect, useRef } from "react";

/**
 * A painting that moves, as paintings in this bank do. The still is shown at once;
 * the film behind it loads and plays only while on screen, and never for visitors
 * who have asked for reduced motion.
 */
export function Painting({ name, className, still = false }: { name: string; className?: string; still?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) video.play().catch(() => {});
        else video.pause();
      },
      { rootMargin: "120px" },
    );
    watcher.observe(video);
    return () => watcher.disconnect();
  }, []);

  const cls = `painting${className ? ` ${className}` : ""}`;
  if (still) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className={cls} src={`/art/${name}.webp`} alt="" loading="lazy" />;
  }
  return (
    <video ref={ref} className={cls} poster={`/art/${name}.webp`} muted loop playsInline preload="none" aria-hidden="true" tabIndex={-1}>
      <source src={`/art/${name}.mp4`} type="video/mp4" />
    </video>
  );
}

/** A pen sketch from the bank's ledgers, drawn in sepia ink on nothing. */
export function Ink({ name, className }: { name: string; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={`ink${className ? ` ${className}` : ""}`} src={`/art/${name}.webp`} alt="" loading="lazy" aria-hidden="true" />;
}
